import { randomUUID } from "crypto";
import {
  type PromoSlot,
  type InsertPromoSlot,
  type AdditionalSlotRequest,
  type InsertAdditionalSlotRequest,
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
  parseISO,
  addMonths,
} from "date-fns";

export interface IStorage {
  getSlots(startDate: string, endDate: string): Promise<PromoSlot[]>;
  getSlotsByProject(projectName: string): Promise<PromoSlot[]>;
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
  deleteAdditionalRequest(id: string): Promise<boolean>;

  // Requester management
  getRequesters(): Promise<Requester[]>;
  getRequesterById(id: string): Promise<Requester | undefined>;
  createRequester(requester: InsertRequester): Promise<Requester>;
  updateRequester(id: string, updates: Partial<Requester>): Promise<Requester | undefined>;
  deleteRequester(id: string): Promise<boolean>;

  // Manager management
  getManagers(): Promise<Manager[]>;
  getManagerById(id: string): Promise<Manager | undefined>;
  createManager(manager: InsertManager): Promise<Manager>;
  updateManager(id: string, updates: Partial<Manager>): Promise<Manager | undefined>;
  deleteManager(id: string): Promise<boolean>;

  // PID lookup (placeholder for external API)
  getPidInfo(pid: string): Promise<PidInfo | null>;
}

export class MemStorage implements IStorage {
  private slots: Map<string, PromoSlot>;
  private additionalRequests: Map<string, AdditionalSlotRequest>;
  private requesters: Map<string, Requester>;
  private managers: Map<string, Manager>;

  constructor() {
    this.slots = new Map();
    this.additionalRequests = new Map();
    this.requesters = new Map();
    this.managers = new Map();
    
    // Initialize default requesters
    const defaultRequesters = ["한진주", "신장훈", "이도경", "임경은", "박수은"];
    defaultRequesters.forEach(name => {
      const id = randomUUID();
      this.requesters.set(id, { id, name, active: true });
    });

    // Initialize default managers
    const defaultManagers = ["정현중", "정지혜"];
    defaultManagers.forEach(name => {
      const id = randomUUID();
      this.managers.set(id, { id, name, active: true });
    });
  }

  async getSlots(startDate: string, endDate: string): Promise<PromoSlot[]> {
    const slots = Array.from(this.slots.values());
    return slots.filter((slot) => {
      return slot.date >= startDate && slot.date <= endDate;
    });
  }

  async getSlotsByProject(projectName: string): Promise<PromoSlot[]> {
    const slots = Array.from(this.slots.values());
    const searchTerm = projectName.toLowerCase();
    return slots.filter((slot) => {
      return slot.status === "reserved" && slot.pid && slot.pid.toLowerCase().includes(searchTerm);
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
      pid: insertSlot.pid,
      category: insertSlot.category,
      pricingPlan: insertSlot.pricingPlan,
      outreachPackage: insertSlot.outreachPackage,
      requesterId: insertSlot.requesterId,
      managerId: insertSlot.managerId,
      scheduledOpenDate: insertSlot.scheduledOpenDate,
      fundingStartDate: insertSlot.fundingStartDate,
      fundingEndDate: insertSlot.fundingEndDate,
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
      desiredDate: insertRequest.desiredDate,
      requestedBy: insertRequest.requestedBy,
      reason: insertRequest.reason || "",
      status: "pending",
      createdAt: new Date().toISOString(),
      pid: insertRequest.pid,
      category: insertRequest.category,
      outreachPackage: insertRequest.outreachPackage,
      requesterId: insertRequest.requesterId,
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

  async deleteAdditionalRequest(id: string): Promise<boolean> {
    return this.additionalRequests.delete(id);
  }

  // Requester management
  async getRequesters(): Promise<Requester[]> {
    return Array.from(this.requesters.values()).filter(r => r.active);
  }

  async getRequesterById(id: string): Promise<Requester | undefined> {
    return this.requesters.get(id);
  }

  async createRequester(insertRequester: InsertRequester): Promise<Requester> {
    const id = randomUUID();
    const requester: Requester = {
      id,
      name: insertRequester.name,
      active: true,
    };
    this.requesters.set(id, requester);
    return requester;
  }

  async updateRequester(id: string, updates: Partial<Requester>): Promise<Requester | undefined> {
    const requester = this.requesters.get(id);
    if (!requester) return undefined;
    
    const updatedRequester = { ...requester, ...updates };
    this.requesters.set(id, updatedRequester);
    return updatedRequester;
  }

  async deleteRequester(id: string): Promise<boolean> {
    const requester = this.requesters.get(id);
    if (!requester) return false;
    requester.active = false;
    this.requesters.set(id, requester);
    return true;
  }

  // Manager management
  async getManagers(): Promise<Manager[]> {
    return Array.from(this.managers.values()).filter(m => m.active);
  }

  async getManagerById(id: string): Promise<Manager | undefined> {
    return this.managers.get(id);
  }

  async createManager(insertManager: InsertManager): Promise<Manager> {
    const id = randomUUID();
    const manager: Manager = {
      id,
      name: insertManager.name,
      active: true,
    };
    this.managers.set(id, manager);
    return manager;
  }

  async updateManager(id: string, updates: Partial<Manager>): Promise<Manager | undefined> {
    const manager = this.managers.get(id);
    if (!manager) return undefined;
    
    const updatedManager = { ...manager, ...updates };
    this.managers.set(id, updatedManager);
    return updatedManager;
  }

  async deleteManager(id: string): Promise<boolean> {
    const manager = this.managers.get(id);
    if (!manager) return false;
    manager.active = false;
    this.managers.set(id, manager);
    return true;
  }

  // PID lookup - placeholder for external API integration
  async getPidInfo(pid: string): Promise<PidInfo | null> {
    // TODO: Integrate with external API
    // This is a placeholder that returns mock data
    // When the actual API endpoint is available, replace this with a fetch call
    
    // For now, return null to indicate API is not connected
    // When connected, this will return:
    // {
    //   pid,
    //   pricingPlan: "START" | "RUN" | "BOOST" | "MOU",
    //   scheduledOpenDate: "YYYY-MM-DD",
    //   fundingStartDate: "YYYY-MM-DD",
    //   fundingEndDate: "YYYY-MM-DD",
    // }
    return null;
  }
}

export const storage = new MemStorage();

// Auto-generate slots for current month + 5 more months (6 months total) on startup
async function initializeDefaultSlots() {
  const now = new Date();
  const months: string[] = [];
  
  for (let i = 0; i < 6; i++) {
    const month = format(addMonths(now, i), "yyyy-MM");
    months.push(month);
    await storage.generateSlotsForMonth(month);
  }
  
  console.log(`[storage] Default slots generated for ${months.join(", ")}`);
}

initializeDefaultSlots().catch(console.error);
