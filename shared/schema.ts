import { pgTable, text, varchar, boolean, integer, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Slot Types
export const slotTypes = [
  "weekly_main_promo",    // 주만프
  "app_main_popup",       // 앱 메인 팝업
  "app_push",             // 앱 푸시
  "coming_soon_list",     // 공개예정 리스트
  "home_list",            // 홈리스트
  "sns_twitter",          // SNS 트위터
] as const;

export type SlotType = typeof slotTypes[number];

export const slotTypeLabels: Record<SlotType, string> = {
  weekly_main_promo: "주만프",
  app_main_popup: "앱 메인 팝업",
  app_push: "앱 푸시",
  coming_soon_list: "공개예정 리스트",
  home_list: "홈리스트",
  sns_twitter: "SNS 트위터",
};

// Categories (카테고리)
export const categories = [
  "ip_webtoon",           // IP / 웹툰 · 만화
  "boardgame_trpg",       // 보드게임 · TRPG / 디지털 게임
  "home_living_tech",     // 홈 · 리빙 / 테크 · 가전
  "fashion_beauty",       // 의류 / 잡화 / 주얼리 / 향수 · 뷰티
  "design_character",     // 디자인 문구 / 캐릭터 · 굿즈
  "etc",                  // 기타
  "publishing",           // 출판
  "webtoon_resource",     // 웹툰 리소스 / 디자인
  "food",                 // 푸드
] as const;

export type Category = typeof categories[number];

export const categoryLabels: Record<Category, string> = {
  ip_webtoon: "IP / 웹툰 · 만화",
  boardgame_trpg: "보드게임 · TRPG / 디지털 게임",
  home_living_tech: "홈 · 리빙 / 테크 · 가전",
  fashion_beauty: "의류 / 잡화 / 주얼리 / 향수 · 뷰티",
  design_character: "디자인 문구 / 캐릭터 · 굿즈",
  etc: "기타",
  publishing: "출판",
  webtoon_resource: "웹툰 리소스 / 디자인",
  food: "푸드",
};

// Pricing Plans (요금제)
export const pricingPlans = ["START", "RUN", "BOOST", "MOU"] as const;
export type PricingPlan = typeof pricingPlans[number];

// Outreach Packages (아웃리치 패키지)
export const outreachPackages = ["FULL", "FOCUS", "GROWTH"] as const;
export type OutreachPackage = typeof outreachPackages[number];

// Days of week helper
export const dayOfWeekKorean = ["일", "월", "화", "수", "목", "금", "토"];

// Slot policy per day
export function getSlotPolicy(slotType: SlotType, dayOfWeek: number): number {
  switch (slotType) {
    case "weekly_main_promo":
      if (dayOfWeek === 1 || dayOfWeek === 5) return 4;
      return 0;
    case "app_main_popup":
      if (dayOfWeek === 3) return 0;
      return 1;
    case "app_push":
      if (dayOfWeek === 0) return 0;
      return 1;
    case "coming_soon_list":
      if (dayOfWeek === 1 || dayOfWeek === 3 || dayOfWeek === 5) return 2;
      return 0;
    case "home_list":
      if (dayOfWeek === 5) return 5;
      return 0;
    case "sns_twitter":
      if (dayOfWeek >= 1 && dayOfWeek <= 5) return 1;
      return 0;
    default:
      return 0;
  }
}

// ==================== Drizzle Tables ====================

// Requesters table (요청자)
export const requesters = pgTable("requesters", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: text("name").notNull(),
  active: boolean("active").notNull().default(true),
});

export const insertRequesterSchema = createInsertSchema(requesters).omit({ id: true });
export type InsertRequester = z.infer<typeof insertRequesterSchema>;
export type Requester = typeof requesters.$inferSelect;

// Managers table (담당자)
export const managers = pgTable("managers", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: text("name").notNull(),
  active: boolean("active").notNull().default(true),
});

export const insertManagerSchema = createInsertSchema(managers).omit({ id: true });
export type InsertManager = z.infer<typeof insertManagerSchema>;
export type Manager = typeof managers.$inferSelect;

// Promo Slots table (홍보 슬롯)
export const promoSlots = pgTable("promo_slots", {
  id: varchar("id", { length: 36 }).primaryKey(),
  slotType: text("slot_type").notNull(),
  date: text("date").notNull(),
  slotNumber: integer("slot_number").notNull(),
  isAdditional: boolean("is_additional").notNull().default(false),
  status: text("status").notNull().default("available"),
  reservedBy: text("reserved_by"),
  reservedAt: text("reserved_at"),
  campaignName: text("campaign_name"),
  teamName: text("team_name"),
  pid: text("pid"),
  projectLink: text("project_link"),
  category: text("category"),
  pricingPlan: text("pricing_plan"),
  outreachPackage: text("outreach_package"),
  requesterId: text("requester_id"),
  managerId: text("manager_id"),
  scheduledOpenDate: text("scheduled_open_date"),
  fundingStartDate: text("funding_start_date"),
  fundingEndDate: text("funding_end_date"),
}, (table) => [
  index("idx_promo_slots_date_slot_type").on(table.date, table.slotType),
  index("idx_promo_slots_status").on(table.status),
  index("idx_promo_slots_pid").on(table.pid),
]);

export const insertPromoSlotSchema = createInsertSchema(promoSlots).omit({ id: true });
export type InsertPromoSlot = z.infer<typeof insertPromoSlotSchema>;
export type PromoSlot = typeof promoSlots.$inferSelect;

// Additional Slot Requests table (추가구좌 신청)
export const additionalSlotRequests = pgTable("additional_slot_requests", {
  id: varchar("id", { length: 36 }).primaryKey(),
  slotType: text("slot_type").notNull(),
  requestedDate: text("requested_date").notNull(),
  desiredDate: text("desired_date"),
  requestedBy: text("requested_by").notNull(),
  reason: text("reason").default(""),
  status: text("status").notNull().default("pending"),
  createdAt: text("created_at").notNull(),
  pid: text("pid"),
  projectLink: text("project_link"),
  category: text("category"),
  outreachPackage: text("outreach_package"),
  requesterId: text("requester_id"),
  pricingPlan: text("pricing_plan"),
  scheduledOpenDate: text("scheduled_open_date"),
  fundingStartDate: text("funding_start_date"),
  fundingEndDate: text("funding_end_date"),
  teamName: text("team_name"),
  campaignName: text("campaign_name"),
}, (table) => [
  index("idx_additional_requests_status").on(table.status),
  index("idx_additional_requests_created_at").on(table.createdAt),
]);

export const insertAdditionalSlotRequestSchema = createInsertSchema(additionalSlotRequests).omit({ id: true, createdAt: true, status: true });
export type InsertAdditionalSlotRequest = z.infer<typeof insertAdditionalSlotRequestSchema>;
export type AdditionalSlotRequest = typeof additionalSlotRequests.$inferSelect;

// Slot Change Requests table (날짜 변경 요청)
export const slotChangeRequests = pgTable("slot_change_requests", {
  id: varchar("id", { length: 36 }).primaryKey(),
  slotId: varchar("slot_id", { length: 36 }).notNull(),
  slotType: text("slot_type").notNull(),
  originalDate: text("original_date").notNull(),
  desiredDate: text("desired_date").notNull(),
  reason: text("reason").default(""),
  status: text("status").notNull().default("pending"),
  requestedBy: text("requested_by").notNull(),
  pid: text("pid"),
  campaignName: text("campaign_name"),
  createdAt: text("created_at").notNull(),
}, (table) => [
  index("idx_slot_change_requests_status").on(table.status),
  index("idx_slot_change_requests_slot_id").on(table.slotId),
]);

export const insertSlotChangeRequestSchema = createInsertSchema(slotChangeRequests).omit({ id: true, createdAt: true, status: true });
export type InsertSlotChangeRequest = z.infer<typeof insertSlotChangeRequestSchema>;
export type SlotChangeRequest = typeof slotChangeRequests.$inferSelect;

export const slotChangeRequestValidationSchema = z.object({
  slotId: z.string().min(1),
  slotType: z.enum(slotTypes),
  originalDate: z.string(),
  desiredDate: z.string(),
  reason: z.string().optional(),
  requestedBy: z.string().min(1, "신청자를 입력해주세요"),
  pid: z.string().optional(),
  campaignName: z.string().optional(),
});

// URL safety validation - blocks javascript: protocol and other dangerous schemes
export function isSafeUrl(url: string): boolean {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return ["http:", "https:"].includes(parsed.protocol);
  } catch {
    return !url.trim().toLowerCase().startsWith("javascript:");
  }
}

const safeUrlString = z.string().refine(
  (val) => !val || isSafeUrl(val),
  { message: "Invalid URL. Only http and https URLs are allowed." }
);

// Reservation Request schema (for API validation)
export const reservationRequestSchema = z.object({
  slotId: z.string(),
  pid: z.string().optional(),
  projectLink: safeUrlString.optional(),
  category: z.enum(categories).optional(),
  outreachPackage: z.enum(outreachPackages).optional(),
  requesterId: z.string().optional(),
  scheduledOpenDate: z.string().optional(),
  fundingStartDate: z.string().optional(),
  fundingEndDate: z.string().optional(),
});

export type ReservationRequestInput = z.infer<typeof reservationRequestSchema>;

// PID Info (fetched from external API)
export interface PidInfo {
  pid: string;
  pricingPlan?: PricingPlan;
  scheduledOpenDate?: string;
  fundingStartDate?: string;
  fundingEndDate?: string;
}

// SlotStatus type for API
export type SlotStatus = "available" | "reserved" | "pending_additional";

// Additional validation schemas
export const additionalSlotRequestValidationSchema = z.object({
  slotType: z.enum(slotTypes),
  requestedDate: z.string(),
  desiredDate: z.string().optional(),
  requestedBy: z.string().min(1, "신청자를 입력해주세요"),
  reason: z.string().optional(),
  pid: z.string().optional(),
  projectLink: safeUrlString.optional(),
  category: z.enum(categories).optional(),
  outreachPackage: z.enum(outreachPackages).optional(),
  requesterId: z.string().optional(),
  teamName: z.string().optional(),
  campaignName: z.string().optional(),
});
