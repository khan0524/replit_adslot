import { z } from "zod";

// Slot Types
export const slotTypes = [
  "weekly_main_promo",    // 주만프
  "app_main_popup",       // 앱 메인 팝업
  "app_push",             // 앱 푸시
  "coming_soon_list",     // 공개예정 리스트
  "home_list",            // 홈리스트
  "sns_instagram",        // SNS 인스타그램
  "sns_twitter",          // SNS 트위터
] as const;

export type SlotType = typeof slotTypes[number];

export const slotTypeLabels: Record<SlotType, string> = {
  weekly_main_promo: "주만프",
  app_main_popup: "앱 메인 팝업",
  app_push: "앱 푸시",
  coming_soon_list: "공개예정 리스트",
  home_list: "홈리스트",
  sns_instagram: "SNS 인스타그램",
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

// Requester (요청자) - manageable list
export interface Requester {
  id: string;
  name: string;
  active: boolean;
}

export const insertRequesterSchema = z.object({
  name: z.string().min(1, "이름을 입력해주세요"),
});

export type InsertRequester = z.infer<typeof insertRequesterSchema>;

// Manager/Marketer (담당자) - manageable list
export interface Manager {
  id: string;
  name: string;
  active: boolean;
}

export const insertManagerSchema = z.object({
  name: z.string().min(1, "이름을 입력해주세요"),
});

export type InsertManager = z.infer<typeof insertManagerSchema>;

// Slot status
export type SlotStatus = "available" | "reserved" | "pending_additional";

// PID Info (fetched from external API)
export interface PidInfo {
  pid: string;
  pricingPlan?: PricingPlan;
  scheduledOpenDate?: string;  // 공개예정 오픈일
  fundingStartDate?: string;   // 펀딩 시작일
  fundingEndDate?: string;     // 펀딩 종료일
}

// Promo Slot
export interface PromoSlot {
  id: string;
  slotType: SlotType;
  date: string; // YYYY-MM-DD
  slotNumber: number;
  isAdditional: boolean;
  status: SlotStatus;
  reservedBy?: string;
  reservedAt?: string;
  campaignName?: string;
  teamName?: string;
  // New extended fields
  pid?: string;
  category?: Category;
  pricingPlan?: PricingPlan;
  outreachPackage?: OutreachPackage;
  requesterId?: string;
  managerId?: string;
  scheduledOpenDate?: string;
  fundingStartDate?: string;
  fundingEndDate?: string;
}

export const insertPromoSlotSchema = z.object({
  slotType: z.enum(slotTypes),
  date: z.string(),
  slotNumber: z.number(),
  isAdditional: z.boolean().default(false),
  status: z.enum(["available", "reserved", "pending_additional"]).default("available"),
  reservedBy: z.string().optional(),
  reservedAt: z.string().optional(),
  campaignName: z.string().optional(),
  teamName: z.string().optional(),
  pid: z.string().optional(),
  category: z.enum(categories).optional(),
  pricingPlan: z.enum(pricingPlans).optional(),
  outreachPackage: z.enum(outreachPackages).optional(),
  requesterId: z.string().optional(),
  managerId: z.string().optional(),
  scheduledOpenDate: z.string().optional(),
  fundingStartDate: z.string().optional(),
  fundingEndDate: z.string().optional(),
});

export type InsertPromoSlot = z.infer<typeof insertPromoSlotSchema>;

// Reservation Request with extended fields
export interface ReservationRequest {
  slotId: string;
  teamName: string;
  campaignName: string;
  pid?: string;
  category?: Category;
  outreachPackage?: OutreachPackage;
  requesterId?: string;
  managerId?: string;
}

export const reservationRequestSchema = z.object({
  slotId: z.string(),
  teamName: z.string().min(1, "팀명을 입력해주세요"),
  campaignName: z.string().min(1, "캠페인명을 입력해주세요"),
  pid: z.string().optional(),
  category: z.enum(categories).optional(),
  outreachPackage: z.enum(outreachPackages).optional(),
  requesterId: z.string().optional(),
  managerId: z.string().optional(),
});

export type ReservationRequestInput = z.infer<typeof reservationRequestSchema>;

// Additional Slot Request with extended fields
export interface AdditionalSlotRequest {
  id: string;
  slotType: SlotType;
  requestedDate: string;
  desiredDate?: string;        // 희망날짜 (추가구좌 배치 희망일)
  requestedBy: string;
  teamName: string;
  campaignName: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  // Extended fields
  pid?: string;
  category?: Category;
  outreachPackage?: OutreachPackage;
  requesterId?: string;
  managerId?: string;
  pricingPlan?: PricingPlan;
  scheduledOpenDate?: string;
  fundingStartDate?: string;
  fundingEndDate?: string;
}

export const additionalSlotRequestSchema = z.object({
  slotType: z.enum(slotTypes),
  requestedDate: z.string(),
  desiredDate: z.string().optional(),
  requestedBy: z.string().min(1, "신청자를 입력해주세요"),
  teamName: z.string().min(1, "팀명을 입력해주세요"),
  campaignName: z.string().min(1, "캠페인명을 입력해주세요"),
  reason: z.string().min(1, "신청 사유를 입력해주세요"),
  pid: z.string().optional(),
  category: z.enum(categories).optional(),
  outreachPackage: z.enum(outreachPackages).optional(),
  requesterId: z.string().optional(),
  managerId: z.string().optional(),
});

export type InsertAdditionalSlotRequest = z.infer<typeof additionalSlotRequestSchema>;

// User types (simplified)
export interface User {
  id: string;
  username: string;
  password: string;
  role: "marketing" | "team";
}

export const insertUserSchema = z.object({
  username: z.string(),
  password: z.string(),
});

export type InsertUser = z.infer<typeof insertUserSchema>;

// Days of week helper
export const dayOfWeekKorean = ["일", "월", "화", "수", "목", "금", "토"];

// Slot policy per day
export function getSlotPolicy(slotType: SlotType, dayOfWeek: number): number {
  switch (slotType) {
    case "weekly_main_promo":
      // 월 4개, 금 4개
      if (dayOfWeek === 1 || dayOfWeek === 5) return 4;
      return 0;
    case "app_main_popup":
      // 수요일 제외 일 1개씩
      if (dayOfWeek === 3) return 0;
      return 1;
    case "app_push":
      // 일요일 제외 일 1개씩
      if (dayOfWeek === 0) return 0;
      return 1;
    case "coming_soon_list":
      // 월, 수, 금 일 2개씩
      if (dayOfWeek === 1 || dayOfWeek === 3 || dayOfWeek === 5) return 2;
      return 0;
    case "home_list":
      // 금요일만 5개
      if (dayOfWeek === 5) return 5;
      return 0;
    case "sns_instagram":
    case "sns_twitter":
      // 월~금 일 1개씩
      if (dayOfWeek >= 1 && dayOfWeek <= 5) return 1;
      return 0;
    default:
      return 0;
  }
}
