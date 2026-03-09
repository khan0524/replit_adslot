import { randomUUID } from "crypto";
import { eq, and, gte, lte, ilike, desc } from "drizzle-orm";
import { db, pool } from "./db";
import {
  promoSlots,
  additionalSlotRequests,
  slotChangeRequests,
  requesters,
  managers,
  type PromoSlot,
  type InsertPromoSlot,
  type AdditionalSlotRequest,
  type InsertAdditionalSlotRequest,
  type SlotChangeRequest,
  type InsertSlotChangeRequest,
  type SlotType,
  type Requester,
  type InsertRequester,
  type Manager,
  type InsertManager,
  type PidInfo,
  getSlotPolicy,
} from "@shared/schema";
import {
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  format,
  getDay,
  addMonths,
} from "date-fns";

export interface IStorage {
  getSlots(startDate: string, endDate: string): Promise<PromoSlot[]>;
  getSlotsByProject(projectName: string): Promise<PromoSlot[]>;
  getSlotById(id: string): Promise<PromoSlot | undefined>;
  createSlot(slot: InsertPromoSlot): Promise<PromoSlot>;
  updateSlot(id: string, updates: Partial<PromoSlot>): Promise<PromoSlot | undefined>;
  reserveSlotAtomically(id: string, updates: Partial<PromoSlot>): Promise<PromoSlot | undefined>;
  deleteSlot(id: string): Promise<boolean>;
  generateSlotsForMonth(yearMonth: string): Promise<PromoSlot[]>;
  
  getAdditionalRequests(): Promise<AdditionalSlotRequest[]>;
  getAllAdditionalRequests(): Promise<AdditionalSlotRequest[]>;
  getAdditionalRequestById(id: string): Promise<AdditionalSlotRequest | undefined>;
  createAdditionalRequest(request: InsertAdditionalSlotRequest): Promise<AdditionalSlotRequest>;
  updateAdditionalRequest(id: string, updates: Partial<AdditionalSlotRequest>): Promise<AdditionalSlotRequest | undefined>;
  deleteAdditionalRequest(id: string): Promise<boolean>;

  getRequesters(): Promise<Requester[]>;
  getRequesterById(id: string): Promise<Requester | undefined>;
  createRequester(requester: InsertRequester): Promise<Requester>;
  updateRequester(id: string, updates: Partial<Requester>): Promise<Requester | undefined>;
  deleteRequester(id: string): Promise<boolean>;

  getManagers(): Promise<Manager[]>;
  getManagerById(id: string): Promise<Manager | undefined>;
  createManager(manager: InsertManager): Promise<Manager>;
  updateManager(id: string, updates: Partial<Manager>): Promise<Manager | undefined>;
  deleteManager(id: string): Promise<boolean>;

  getSlotChangeRequests(): Promise<SlotChangeRequest[]>;
  getAllSlotChangeRequests(): Promise<SlotChangeRequest[]>;
  getSlotChangeRequestById(id: string): Promise<SlotChangeRequest | undefined>;
  createSlotChangeRequest(request: InsertSlotChangeRequest): Promise<SlotChangeRequest>;
  updateSlotChangeRequest(id: string, updates: Partial<SlotChangeRequest>): Promise<SlotChangeRequest | undefined>;
  deleteSlotChangeRequest(id: string): Promise<boolean>;

  getPidInfo(pid: string): Promise<PidInfo | null>;

  initializeDefaults(): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getSlots(startDate: string, endDate: string): Promise<PromoSlot[]> {
    return await db.select().from(promoSlots)
      .where(and(
        gte(promoSlots.date, startDate),
        lte(promoSlots.date, endDate),
      ));
  }

  async getSlotsByProject(projectName: string): Promise<PromoSlot[]> {
    return await db.select().from(promoSlots)
      .where(and(
        eq(promoSlots.status, "reserved"),
        ilike(promoSlots.pid, `%${projectName}%`),
      ));
  }

  async getSlotById(id: string): Promise<PromoSlot | undefined> {
    const [slot] = await db.select().from(promoSlots).where(eq(promoSlots.id, id));
    return slot || undefined;
  }

  async createSlot(insertSlot: InsertPromoSlot): Promise<PromoSlot> {
    const id = randomUUID();
    const [slot] = await db.insert(promoSlots).values({
      id,
      ...insertSlot,
    }).returning();
    return slot;
  }

  async updateSlot(id: string, updates: Partial<PromoSlot>): Promise<PromoSlot | undefined> {
    const [slot] = await db.update(promoSlots)
      .set(updates)
      .where(eq(promoSlots.id, id))
      .returning();
    return slot || undefined;
  }

  async reserveSlotAtomically(id: string, updates: Partial<PromoSlot>): Promise<PromoSlot | undefined> {
    const [slot] = await db.update(promoSlots)
      .set(updates)
      .where(and(
        eq(promoSlots.id, id),
        eq(promoSlots.status, "available")
      ))
      .returning();
    return slot || undefined;
  }

  async deleteSlot(id: string): Promise<boolean> {
    const result = await db.delete(promoSlots).where(eq(promoSlots.id, id));
    return true;
  }

  async generateSlotsForMonth(yearMonth: string): Promise<PromoSlot[]> {
    const [year, month] = yearMonth.split("-").map(Number);
    const monthStart = startOfMonth(new Date(year, month - 1));
    const monthEnd = endOfMonth(monthStart);
    const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

    const slotTypesList: SlotType[] = [
      "weekly_main_promo",
      "app_main_popup",
      "app_push",
      "coming_soon_list",
      "home_list",
      "sns_twitter",
    ];

    // Query all existing slots for the month once
    const startDateStr = format(monthStart, "yyyy-MM-dd");
    const endDateStr = format(monthEnd, "yyyy-MM-dd");
    const existingSlots = await db.select().from(promoSlots)
      .where(and(
        gte(promoSlots.date, startDateStr),
        lte(promoSlots.date, endDateStr),
      ));

    const existingSet = new Set(
      existingSlots
        .filter(s => !s.isAdditional)
        .map(s => `${s.date}|${s.slotType}|${s.slotNumber}`)
    );

    // Collect all slots to insert
    const slotsToInsert: Array<{ id: string } & InsertPromoSlot> = [];

    for (const day of days) {
      const dateStr = format(day, "yyyy-MM-dd");
      const dayOfWeek = getDay(day);

      for (const slotType of slotTypesList) {
        const count = getSlotPolicy(slotType, dayOfWeek);

        for (let i = 1; i <= count; i++) {
          const key = `${dateStr}|${slotType}|${i}`;
          if (!existingSet.has(key)) {
            slotsToInsert.push({
              id: randomUUID(),
              slotType,
              date: dateStr,
              slotNumber: i,
              isAdditional: false,
              status: "available",
            });
          }
        }
      }
    }

    if (slotsToInsert.length === 0) return [];

    // Batch insert all at once
    const createdSlots = await db.insert(promoSlots)
      .values(slotsToInsert)
      .returning();

    return createdSlots;
  }

  async getAdditionalRequests(): Promise<AdditionalSlotRequest[]> {
    return await db.select().from(additionalSlotRequests)
      .orderBy(desc(additionalSlotRequests.createdAt));
  }

  async getAllAdditionalRequests(): Promise<AdditionalSlotRequest[]> {
    return this.getAdditionalRequests();
  }

  async getAdditionalRequestById(id: string): Promise<AdditionalSlotRequest | undefined> {
    const [request] = await db.select().from(additionalSlotRequests).where(eq(additionalSlotRequests.id, id));
    return request || undefined;
  }

  async createAdditionalRequest(insertRequest: InsertAdditionalSlotRequest): Promise<AdditionalSlotRequest> {
    const id = randomUUID();
    const [request] = await db.insert(additionalSlotRequests).values({
      id,
      ...insertRequest,
      status: "pending",
      createdAt: new Date().toISOString(),
    }).returning();
    return request;
  }

  async updateAdditionalRequest(
    id: string,
    updates: Partial<AdditionalSlotRequest>
  ): Promise<AdditionalSlotRequest | undefined> {
    const [request] = await db.update(additionalSlotRequests)
      .set(updates)
      .where(eq(additionalSlotRequests.id, id))
      .returning();
    return request || undefined;
  }

  async deleteAdditionalRequest(id: string): Promise<boolean> {
    await db.delete(additionalSlotRequests).where(eq(additionalSlotRequests.id, id));
    return true;
  }

  async getRequesters(): Promise<Requester[]> {
    return await db.select().from(requesters).where(eq(requesters.active, true));
  }

  async getRequesterById(id: string): Promise<Requester | undefined> {
    const [requester] = await db.select().from(requesters).where(eq(requesters.id, id));
    return requester || undefined;
  }

  async createRequester(insertRequester: InsertRequester): Promise<Requester> {
    const id = randomUUID();
    const [requester] = await db.insert(requesters).values({
      id,
      ...insertRequester,
      active: true,
    }).returning();
    return requester;
  }

  async updateRequester(id: string, updates: Partial<Requester>): Promise<Requester | undefined> {
    const [requester] = await db.update(requesters)
      .set(updates)
      .where(eq(requesters.id, id))
      .returning();
    return requester || undefined;
  }

  async deleteRequester(id: string): Promise<boolean> {
    await db.update(requesters).set({ active: false }).where(eq(requesters.id, id));
    return true;
  }

  async getManagers(): Promise<Manager[]> {
    return await db.select().from(managers).where(eq(managers.active, true));
  }

  async getManagerById(id: string): Promise<Manager | undefined> {
    const [manager] = await db.select().from(managers).where(eq(managers.id, id));
    return manager || undefined;
  }

  async createManager(insertManager: InsertManager): Promise<Manager> {
    const id = randomUUID();
    const [manager] = await db.insert(managers).values({
      id,
      ...insertManager,
      active: true,
    }).returning();
    return manager;
  }

  async updateManager(id: string, updates: Partial<Manager>): Promise<Manager | undefined> {
    const [manager] = await db.update(managers)
      .set(updates)
      .where(eq(managers.id, id))
      .returning();
    return manager || undefined;
  }

  async deleteManager(id: string): Promise<boolean> {
    await db.update(managers).set({ active: false }).where(eq(managers.id, id));
    return true;
  }

  async getSlotChangeRequests(): Promise<SlotChangeRequest[]> {
    return await db.select().from(slotChangeRequests)
      .where(eq(slotChangeRequests.status, "pending"))
      .orderBy(desc(slotChangeRequests.createdAt));
  }

  async getAllSlotChangeRequests(): Promise<SlotChangeRequest[]> {
    return await db.select().from(slotChangeRequests)
      .orderBy(desc(slotChangeRequests.createdAt));
  }

  async getSlotChangeRequestById(id: string): Promise<SlotChangeRequest | undefined> {
    const [request] = await db.select().from(slotChangeRequests).where(eq(slotChangeRequests.id, id));
    return request || undefined;
  }

  async createSlotChangeRequest(insertRequest: InsertSlotChangeRequest): Promise<SlotChangeRequest> {
    const id = randomUUID();
    const [request] = await db.insert(slotChangeRequests).values({
      id,
      ...insertRequest,
      status: "pending",
      createdAt: new Date().toISOString(),
    }).returning();
    return request;
  }

  async updateSlotChangeRequest(id: string, updates: Partial<SlotChangeRequest>): Promise<SlotChangeRequest | undefined> {
    const [request] = await db.update(slotChangeRequests)
      .set(updates)
      .where(eq(slotChangeRequests.id, id))
      .returning();
    return request || undefined;
  }

  async deleteSlotChangeRequest(id: string): Promise<boolean> {
    await db.delete(slotChangeRequests).where(eq(slotChangeRequests.id, id));
    return true;
  }

  async getPidInfo(pid: string): Promise<PidInfo | null> {
    return null;
  }

  async initializeDefaults(): Promise<void> {
    // Ensure slot_change_requests table exists (safe migration)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS slot_change_requests (
        id VARCHAR(36) PRIMARY KEY,
        slot_id VARCHAR(36) NOT NULL,
        slot_type TEXT NOT NULL,
        original_date TEXT NOT NULL,
        desired_date TEXT NOT NULL,
        reason TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        requested_by TEXT NOT NULL,
        pid TEXT,
        campaign_name TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_slot_change_requests_status ON slot_change_requests(status);
      CREATE INDEX IF NOT EXISTS idx_slot_change_requests_slot_id ON slot_change_requests(slot_id);
    `);

    const existingRequesters = await db.select().from(requesters);
    if (existingRequesters.length === 0) {
      const defaultRequesters = ["한진주", "신장훈", "이도경", "임경은", "박수은"];
      for (const name of defaultRequesters) {
        await this.createRequester({ name });
      }
      console.log("[storage] Default requesters initialized");
    }

    const existingManagers = await db.select().from(managers);
    if (existingManagers.length === 0) {
      const defaultManagers = ["정현중", "정지혜"];
      for (const name of defaultManagers) {
        await this.createManager({ name });
      }
      console.log("[storage] Default managers initialized");
    }

    const now = new Date();
    const months: string[] = [];
    
    for (let i = 0; i < 6; i++) {
      const month = format(addMonths(now, i), "yyyy-MM");
      months.push(month);
      await this.generateSlotsForMonth(month);
    }
    
    console.log(`[storage] Default slots generated for ${months.join(", ")}`);
  }
}

export const storage = new DatabaseStorage();
