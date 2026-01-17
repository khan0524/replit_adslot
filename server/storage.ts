import { randomUUID } from "crypto";
import {
  type PromoSlot,
  type InsertPromoSlot,
  type AdditionalSlotRequest,
  type InsertAdditionalSlotRequest,
  type SlotType,
  getSlotPolicy,
} from "@shared/schema";
import {
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  format,
  getDay,
  parseISO,
  addMonths,
} from "date-fns";

export interface IStorage {
  getSlots(startDate: string, endDate: string): Promise<PromoSlot[]>;
  getSlotById(id: string): Promise<PromoSlot | undefined>;
  createSlot(slot: InsertPromoSlot): Promise<PromoSlot>;
  updateSlot(id: string, updates: Partial<PromoSlot>): Promise<PromoSlot | undefined>;
  deleteSlot(id: string): Promise<boolean>;
  generateSlotsForMonth(yearMonth: string): Promise<PromoSlot[]>;
  
  getAdditionalRequests(): Promise<AdditionalSlotRequest[]>;
  getAllAdditionalRequests(): Promise<AdditionalSlotRequest[]>;
  getAdditionalRequestById(id: string): Promise<AdditionalSlotRequest | undefined>;
  createAdditionalRequest(request: InsertAdditionalSlotRequest): Promise<AdditionalSlotRequest>;
  updateAdditionalRequest(id: string, updates: Partial<AdditionalSlotRequest>): Promise<AdditionalSlotRequest | undefined>;
}

export class MemStorage implements IStorage {
  private slots: Map<string, PromoSlot>;
  private additionalRequests: Map<string, AdditionalSlotRequest>;

  constructor() {
    this.slots = new Map();
    this.additionalRequests = new Map();
  }

  async getSlots(startDate: string, endDate: string): Promise<PromoSlot[]> {
    const slots = Array.from(this.slots.values());
    return slots.filter((slot) => {
      return slot.date >= startDate && slot.date <= endDate;
    });
  }

  async getSlotById(id: string): Promise<PromoSlot | undefined> {
    return this.slots.get(id);
  }

  async createSlot(insertSlot: InsertPromoSlot): Promise<PromoSlot> {
    const id = randomUUID();
    const slot: PromoSlot = {
      id,
      slotType: insertSlot.slotType,
      date: insertSlot.date,
      slotNumber: insertSlot.slotNumber,
      isAdditional: insertSlot.isAdditional || false,
      status: insertSlot.status || "available",
      reservedBy: insertSlot.reservedBy,
      reservedAt: insertSlot.reservedAt,
      campaignName: insertSlot.campaignName,
      teamName: insertSlot.teamName,
    };
    this.slots.set(id, slot);
    return slot;
  }

  async updateSlot(id: string, updates: Partial<PromoSlot>): Promise<PromoSlot | undefined> {
    const slot = this.slots.get(id);
    if (!slot) return undefined;
    
    const updatedSlot = { ...slot, ...updates };
    this.slots.set(id, updatedSlot);
    return updatedSlot;
  }

  async deleteSlot(id: string): Promise<boolean> {
    return this.slots.delete(id);
  }

  async generateSlotsForMonth(yearMonth: string): Promise<PromoSlot[]> {
    const [year, month] = yearMonth.split("-").map(Number);
    const monthStart = startOfMonth(new Date(year, month - 1));
    const monthEnd = endOfMonth(monthStart);
    const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

    const slotTypes: SlotType[] = [
      "weekly_main_promo",
      "app_main_popup",
      "app_push",
      "coming_soon_list",
      "home_list",
      "sns_instagram",
      "sns_twitter",
    ];

    const createdSlots: PromoSlot[] = [];

    for (const day of days) {
      const dateStr = format(day, "yyyy-MM-dd");
      const dayOfWeek = getDay(day);

      for (const slotType of slotTypes) {
        const count = getSlotPolicy(slotType, dayOfWeek);
        
        for (let i = 1; i <= count; i++) {
          const existingSlots = await this.getSlots(dateStr, dateStr);
          const exists = existingSlots.some(
            (s) => s.slotType === slotType && s.slotNumber === i && !s.isAdditional
          );

          if (!exists) {
            const slot = await this.createSlot({
              slotType,
              date: dateStr,
              slotNumber: i,
              isAdditional: false,
              status: "available",
            });
            createdSlots.push(slot);
          }
        }
      }
    }

    return createdSlots;
  }

  async getAdditionalRequests(): Promise<AdditionalSlotRequest[]> {
    return Array.from(this.additionalRequests.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async getAllAdditionalRequests(): Promise<AdditionalSlotRequest[]> {
    return this.getAdditionalRequests();
  }

  async getAdditionalRequestById(id: string): Promise<AdditionalSlotRequest | undefined> {
    return this.additionalRequests.get(id);
  }

  async createAdditionalRequest(insertRequest: InsertAdditionalSlotRequest): Promise<AdditionalSlotRequest> {
    const id = randomUUID();
    const request: AdditionalSlotRequest = {
      id,
      slotType: insertRequest.slotType,
      requestedDate: insertRequest.requestedDate,
      requestedBy: insertRequest.requestedBy,
      teamName: insertRequest.teamName,
      campaignName: insertRequest.campaignName,
      reason: insertRequest.reason,
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    this.additionalRequests.set(id, request);
    return request;
  }

  async updateAdditionalRequest(
    id: string,
    updates: Partial<AdditionalSlotRequest>
  ): Promise<AdditionalSlotRequest | undefined> {
    const request = this.additionalRequests.get(id);
    if (!request) return undefined;
    
    const updatedRequest = { ...request, ...updates };
    this.additionalRequests.set(id, updatedRequest);
    return updatedRequest;
  }
}

export const storage = new MemStorage();

// Auto-generate slots for current and next month on startup
async function initializeDefaultSlots() {
  const now = new Date();
  const currentMonth = format(now, "yyyy-MM");
  const nextMonth = format(addMonths(now, 1), "yyyy-MM");
  
  await storage.generateSlotsForMonth(currentMonth);
  await storage.generateSlotsForMonth(nextMonth);
  console.log(`[storage] Default slots generated for ${currentMonth} and ${nextMonth}`);
}

initializeDefaultSlots().catch(console.error);
