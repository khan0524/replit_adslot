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

// Slot status
export type SlotStatus = "available" | "reserved" | "pending_additional";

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
});

export type InsertPromoSlot = z.infer<typeof insertPromoSlotSchema>;

// Reservation Request
export interface ReservationRequest {
  slotId: string;
  teamName: string;
  campaignName: string;
}

export const reservationRequestSchema = z.object({
  slotId: z.string(),
  teamName: z.string().min(1, "팀명을 입력해주세요"),
  campaignName: z.string().min(1, "캠페인명을 입력해주세요"),
});

export type ReservationRequestInput = z.infer<typeof reservationRequestSchema>;

// Additional Slot Request
export interface AdditionalSlotRequest {
  id: string;
  slotType: SlotType;
  requestedDate: string;
  requestedBy: string;
  teamName: string;
  campaignName: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

export const additionalSlotRequestSchema = z.object({
  slotType: z.enum(slotTypes),
  requestedDate: z.string(),
  requestedBy: z.string().min(1, "신청자를 입력해주세요"),
  teamName: z.string().min(1, "팀명을 입력해주세요"),
  campaignName: z.string().min(1, "캠페인명을 입력해주세요"),
  reason: z.string().min(1, "신청 사유를 입력해주세요"),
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
