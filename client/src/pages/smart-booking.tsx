import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useSearch } from "wouter";
import { format, addDays, isMonday, isFriday, isWednesday, isSunday, getDay, startOfWeek, endOfWeek, addWeeks, isBefore, isAfter, isSameDay, parseISO } from "date-fns";
import { ko } from "date-fns/locale";
import { CalendarIcon, Sparkles, AlertTriangle, CheckCircle, Clock, ChevronRight, Plus, Trash2, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import type { PromoSlot, SlotType, Category, PricingPlan, Requester } from "@shared/schema";
import { slotTypeLabels, slotTypes, categoryLabels, categories, outreachPackages, pricingPlans, getSlotPolicy } from "@shared/schema";

interface AdditionalSlotRequest {
  id: string;
  slotType: SlotType | "";
  date: Date | undefined;
}

interface RecommendedSlot {
  slotType: SlotType;
  date: string;
  slot?: PromoSlot;
  reason: string;
  status: "available" | "unavailable" | "conflict" | "warning";
  conflictInfo?: string;
}

interface EditableRecommendation {
  id: string;
  slotType: SlotType;
  date: Date;
  reason: string;
  isSelected: boolean;
  isDeleted: boolean;
}

function getNextThursday(): Date {
  const today = new Date();
  const dayOfWeek = today.getDay();
  const daysUntilThursday = dayOfWeek <= 4 ? 4 - dayOfWeek : 11 - dayOfWeek;
  return addDays(today, daysUntilThursday);
}

function getBookableStartDate(): Date {
  return addDays(startOfWeek(addWeeks(new Date(), 1), { weekStartsOn: 1 }), 0);
}

export default function SmartBookingPage() {
  const searchString = useSearch();
  const [step, setStep] = useState(1);
  const [projectName, setProjectName] = useState("");
  const [projectLink, setProjectLink] = useState("");
  const [comingSoonDate, setComingSoonDate] = useState<Date>();
  const [fundingStartDate, setFundingStartDate] = useState<Date>();
  const [fundingEndDate, setFundingEndDate] = useState<Date>();
  const [category, setCategory] = useState<Category | "">("");
  const [outreachPackage, setOutreachPackage] = useState("");
  const [pricingPlan, setPricingPlan] = useState<PricingPlan | "">("");
  const [requesterId, setRequesterId] = useState("");
  const [additionalRequests, setAdditionalRequests] = useState<AdditionalSlotRequest[]>([]);
  const [editableRecommendations, setEditableRecommendations] = useState<EditableRecommendation[]>([]);
  const [recommendationsInitialized, setRecommendationsInitialized] = useState(false);
  const [completedBookings, setCompletedBookings] = useState<{reservations: Array<{slotType: SlotType; date: string}>; additionalRequests: Array<{slotType: SlotType; date: string}>; projectName: string} | null>(null);
  const [copied, setCopied] = useState(false);
  const [urlParamsLoaded, setUrlParamsLoaded] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (urlParamsLoaded) return;
    const params = new URLSearchParams(searchString);
    const projectParam = params.get("project");
    const linkParam = params.get("link");
    const categoryParam = params.get("category");
    const pricingPlanParam = params.get("pricingPlan");
    const comingSoonParam = params.get("comingSoon");
    const fundingStartParam = params.get("fundingStart");
    const fundingEndParam = params.get("fundingEnd");

    if (projectParam) {
      setProjectName(projectParam);
      if (linkParam) setProjectLink(linkParam);
      if (categoryParam && categories.includes(categoryParam as Category)) {
        setCategory(categoryParam as Category);
      }
      if (pricingPlanParam && pricingPlans.includes(pricingPlanParam as PricingPlan)) {
        setPricingPlan(pricingPlanParam as PricingPlan);
      }
      if (comingSoonParam) {
        setComingSoonDate(parseISO(comingSoonParam));
      }
      if (fundingStartParam) {
        setFundingStartDate(parseISO(fundingStartParam));
      }
      if (fundingEndParam) {
        setFundingEndDate(parseISO(fundingEndParam));
      }
      setUrlParamsLoaded(true);
    }
  }, [searchString, urlParamsLoaded]);

  const nextThursday = getNextThursday();
  const bookableStart = getBookableStartDate();

  const startDate = comingSoonDate ? addDays(comingSoonDate, -7) : (fundingStartDate ? addDays(fundingStartDate, -7) : null);
  const startDateStr = startDate ? format(startDate, "yyyy-MM-dd") : "";
  const effectiveEndDate = fundingEndDate || (fundingStartDate ? addDays(fundingStartDate, 30) : null);
  const endDateStr = effectiveEndDate ? format(addDays(effectiveEndDate, 7), "yyyy-MM-dd") : "";

  const { data: slots } = useQuery<PromoSlot[]>({
    queryKey: [`/api/slots?startDate=${startDateStr}&endDate=${endDateStr}`],
    enabled: !!startDateStr && !!endDateStr && !!fundingStartDate,
  });

  const dateValidationError = useMemo(() => {
    if (comingSoonDate && fundingStartDate && isBefore(fundingStartDate, comingSoonDate)) {
      return "본펀딩 시작일은 공개예정 시작일 이후여야 합니다.";
    }
    if (fundingStartDate && fundingEndDate && isBefore(fundingEndDate, fundingStartDate)) {
      return "펀딩 종료일은 본펀딩 시작일 이후여야 합니다.";
    }
    return null;
  }, [comingSoonDate, fundingStartDate, fundingEndDate]);

  const { data: requesters } = useQuery<Requester[]>({
    queryKey: ["/api/requesters"],
  });

  const reserveMutation = useMutation({
    mutationFn: async (data: { slotId: string; pid?: string; projectLink?: string; category?: Category; pricingPlan?: PricingPlan; outreachPackage?: string; requesterId?: string }) => {
      return apiRequest("POST", "/api/slots/reserve", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ predicate: (query) => 
        typeof query.queryKey[0] === 'string' && query.queryKey[0].startsWith('/api/slots')
      });
    },
  });

  const recommendations = useMemo<RecommendedSlot[]>(() => {
    if (!fundingStartDate || !slots) return [];

    const result: RecommendedSlot[] = [];

    const findAvailableSlot = (type: SlotType, startDate: Date, endDate: Date, preferredDays?: number[]): { slot?: PromoSlot; date: string; status: "available" | "unavailable" | "conflict" | "warning"; conflictInfo?: string } => {
      let currentDate = new Date(startDate);
      while (isBefore(currentDate, endDate) || isSameDay(currentDate, endDate)) {
        if (isBefore(currentDate, bookableStart)) {
          currentDate = addDays(currentDate, 1);
          continue;
        }

        const dayOfWeek = getDay(currentDate);
        if (preferredDays && !preferredDays.includes(dayOfWeek)) {
          currentDate = addDays(currentDate, 1);
          continue;
        }

        const dateStr = format(currentDate, "yyyy-MM-dd");
        const daySlots = slots.filter(s => s.date === dateStr && s.slotType === type);
        const availableSlot = daySlots.find(s => s.status === "available");

        if (availableSlot) {
          const sameTypeReserved = daySlots.filter(s => s.status === "reserved");
          const sameCategoryConflict = category && sameTypeReserved.some(s => s.category === category);

          if (sameCategoryConflict) {
            return { slot: availableSlot, date: dateStr, status: "warning", conflictInfo: `동일 카테고리(${categoryLabels[category]}) 프로젝트가 이미 예약됨` };
          }
          return { slot: availableSlot, date: dateStr, status: "available" };
        }

        currentDate = addDays(currentDate, 1);
      }

      return { date: "", status: "unavailable" };
    };

    if (comingSoonDate) {
      const comingSoonEnd = addDays(fundingStartDate, -1);
      const comingSoonResult = findAvailableSlot("coming_soon_list", comingSoonDate, comingSoonEnd, [1, 3, 5]);
      result.push({
        slotType: "coming_soon_list",
        date: comingSoonResult.date,
        slot: comingSoonResult.slot,
        reason: "공개예정 기간 중 추천",
        status: comingSoonResult.status,
        conflictInfo: comingSoonResult.conflictInfo,
      });
    }

    let weeklyPromoDate = new Date(fundingStartDate);
    while (!isMonday(weeklyPromoDate) && !isFriday(weeklyPromoDate)) {
      weeklyPromoDate = addDays(weeklyPromoDate, -1);
    }
    if (isBefore(weeklyPromoDate, bookableStart)) {
      weeklyPromoDate = bookableStart;
      while (!isMonday(weeklyPromoDate) && !isFriday(weeklyPromoDate)) {
        weeklyPromoDate = addDays(weeklyPromoDate, 1);
      }
    }
    const weeklyPromoResult = findAvailableSlot("weekly_main_promo", weeklyPromoDate, addDays(fundingStartDate, 7), [1, 5]);
    result.push({
      slotType: "weekly_main_promo",
      date: weeklyPromoResult.date,
      slot: weeklyPromoResult.slot,
      reason: "본펀딩 시작일에 가장 가까운 월/금",
      status: weeklyPromoResult.status,
      conflictInfo: weeklyPromoResult.conflictInfo,
    });

    const pushEndDate = fundingEndDate || addDays(fundingStartDate, 30);
    const pushStartDate = comingSoonDate || fundingStartDate;
    const pushResult = findAvailableSlot("app_push", pushStartDate, pushEndDate);
    result.push({
      slotType: "app_push",
      date: pushResult.date,
      slot: pushResult.slot,
      reason: comingSoonDate ? "공개예정 또는 본펀딩 기간 중 1회" : "본펀딩 기간 중 1회",
      status: pushResult.status,
      conflictInfo: pushResult.conflictInfo,
    });

    return result;
  }, [comingSoonDate, fundingStartDate, fundingEndDate, slots, category, bookableStart]);

  const initializeEditableRecommendations = () => {
    if (recommendations.length > 0 && !recommendationsInitialized) {
      const editable = recommendations.map((rec, idx) => ({
        id: `rec-${idx}`,
        slotType: rec.slotType,
        date: rec.date ? parseISO(rec.date) : new Date(),
        reason: rec.reason,
        isSelected: rec.status === "available" || rec.status === "warning",
        isDeleted: false,
      }));
      setEditableRecommendations(editable);
      setRecommendationsInitialized(true);
    }
  };

  const handleUpdateEditableRecommendation = (id: string, field: "slotType" | "date", value: SlotType | Date) => {
    setEditableRecommendations(prev => prev.map(r =>
      r.id === id ? { ...r, [field]: value } : r
    ));
  };

  const handleToggleEditableRecommendation = (id: string) => {
    setEditableRecommendations(prev => prev.map(r =>
      r.id === id ? { ...r, isSelected: !r.isSelected } : r
    ));
  };

  const handleDeleteEditableRecommendation = (id: string) => {
    setEditableRecommendations(prev => prev.map(r =>
      r.id === id ? { ...r, isDeleted: true, isSelected: false } : r
    ));
  };

  const activeEditableRecommendations = editableRecommendations.filter(r => !r.isDeleted);
  const selectedEditableCount = activeEditableRecommendations.filter(r => r.isSelected).length;

  const handleAddAdditionalRequest = () => {
    setAdditionalRequests(prev => [
      ...prev,
      { id: crypto.randomUUID(), slotType: "", date: undefined }
    ]);
  };

  const handleRemoveAdditionalRequest = (id: string) => {
    setAdditionalRequests(prev => prev.filter(r => r.id !== id));
  };

  const handleUpdateAdditionalRequest = (id: string, field: "slotType" | "date", value: SlotType | "" | Date | undefined) => {
    setAdditionalRequests(prev => prev.map(r => 
      r.id === id ? { ...r, [field]: value } : r
    ));
  };

  const validAdditionalRequests = additionalRequests.filter(r => r.slotType && r.date);

  const additionalRequestMutation = useMutation({
    mutationFn: async (data: {
      slotType: SlotType;
      requestedDate: string;
      requestedBy: string;
      reason?: string;
      pid?: string;
      projectLink?: string;
      category?: Category;
      pricingPlan?: PricingPlan;
      outreachPackage?: string;
      requesterId?: string;
    }) => {
      return apiRequest("POST", "/api/additional-requests", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/additional-requests"] });
    },
  });

  const findSlotForRecommendation = (rec: EditableRecommendation): PromoSlot | undefined => {
    if (!slots) return undefined;
    const dateStr = format(rec.date, "yyyy-MM-dd");
    return slots.find(s => s.date === dateStr && s.slotType === rec.slotType && s.status === "available");
  };

  const getAvailableSlotCount = (slotType: SlotType | "", date: Date): number => {
    if (!slots || !slotType) return 0;
    const dateStr = format(date, "yyyy-MM-dd");
    return slots.filter(s => s.date === dateStr && s.slotType === slotType && s.status === "available").length;
  };

  const getSlotAvailabilityInfo = (slotType: SlotType | "", date: Date | undefined): string => {
    if (!date || !slotType) return "";
    const count = getAvailableSlotCount(slotType, date);
    if (count > 0) {
      return `(잔여 ${count}개)`;
    }
    return "(구좌 없음)";
  };

  const handleBatchReserve = async () => {
    const selectedEditableRecs = activeEditableRecommendations.filter(r => r.isSelected);
    
    let reserveSuccessCount = 0;
    let reserveFailCount = 0;
    let additionalSuccessCount = 0;
    let additionalFailCount = 0;

    for (const rec of selectedEditableRecs) {
      const slot = findSlotForRecommendation(rec);
      if (!slot) {
        reserveFailCount++;
        continue;
      }
      try {
        await reserveMutation.mutateAsync({
          slotId: slot.id,
          pid: projectName || undefined,
          projectLink: projectLink || undefined,
          category: category || undefined,
          pricingPlan: pricingPlan || undefined,
          outreachPackage: outreachPackage || undefined,
          requesterId: requesterId || undefined,
        });
        reserveSuccessCount++;
      } catch (e) {
        reserveFailCount++;
      }
    }

    const requesterName = requesters?.find(r => r.id.toString() === requesterId)?.name || "스마트 예약";
    for (const req of validAdditionalRequests) {
      if (!req.slotType || !req.date) continue;
      try {
        await additionalRequestMutation.mutateAsync({
          slotType: req.slotType as SlotType,
          requestedDate: format(req.date, "yyyy-MM-dd"),
          requestedBy: requesterName,
          reason: "스마트 예약에서 추가구좌 신청",
          pid: projectName || undefined,
          projectLink: projectLink || undefined,
          category: category || undefined,
          pricingPlan: pricingPlan || undefined,
          outreachPackage: outreachPackage || undefined,
          requesterId: requesterId || undefined,
        });
        additionalSuccessCount++;
      } catch (e) {
        additionalFailCount++;
      }
    }

    const totalSuccess = reserveSuccessCount + additionalSuccessCount;
    const totalFail = reserveFailCount + additionalFailCount;

    if (totalSuccess > 0) {
      const successfulReservations = selectedEditableRecs.map(rec => ({
        slotType: rec.slotType,
        date: format(rec.date, "yyyy-MM-dd"),
      }));
      const successfulAdditionalRequests = validAdditionalRequests
        .filter(r => r.slotType && r.date)
        .map(r => ({
          slotType: r.slotType as SlotType,
          date: format(r.date!, "yyyy-MM-dd"),
        }));
      
      setCompletedBookings({
        reservations: successfulReservations,
        additionalRequests: successfulAdditionalRequests,
        projectName: projectName || "(프로젝트명 없음)",
      });
      setStep(4);
      setAdditionalRequests([]);
      setEditableRecommendations([]);
      setRecommendationsInitialized(false);
    } else {
      toast({
        title: "처리 실패",
        description: "예약/신청에 실패했습니다.",
        variant: "destructive",
      });
    }
  };

  const canProceedToStep2 = fundingStartDate && !dateValidationError;
  const canProceedToStep3 = selectedEditableCount > 0 || validAdditionalRequests.length > 0;

  const getStatusBadge = (status: RecommendedSlot["status"]) => {
    switch (status) {
      case "available":
        return <Badge variant="default"><CheckCircle className="h-3 w-3 mr-1" />예약 가능</Badge>;
      case "warning":
        return <Badge variant="outline"><AlertTriangle className="h-3 w-3 mr-1" />협의 필요</Badge>;
      case "unavailable":
        return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" />슬롯 없음</Badge>;
      default:
        return null;
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Sparkles className="h-6 w-6" />
          스마트 예약
        </h1>
        <p className="text-muted-foreground">
          프로젝트 일정을 입력하면 최적의 홍보구좌를 자동으로 추천해드립니다.
        </p>
      </div>

      <Alert>
        <Clock className="h-4 w-4" />
        <AlertTitle>예약 마감 안내</AlertTitle>
        <AlertDescription>
          <strong>{format(nextThursday, "M월 d일 (E)", { locale: ko })} 목요일</strong>까지 
          <strong> {format(bookableStart, "M월 d일", { locale: ko })}</strong> 이후 홍보를 예약해야 합니다.
        </AlertDescription>
      </Alert>

      <div className="flex items-center gap-2 mb-6">
        {[1, 2, 3].map((s) => (
          <div key={s} className="flex items-center">
            <div className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium",
              step >= s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
            )}>
              {s}
            </div>
            {s < 3 && <ChevronRight className="h-4 w-4 text-muted-foreground mx-2" />}
          </div>
        ))}
        <span className="ml-4 text-sm text-muted-foreground">
          {step === 1 && "프로젝트 일정 입력"}
          {step === 2 && "추천 슬롯 확인"}
          {step === 3 && "예약 정보 입력"}
        </span>
      </div>

      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>프로젝트 일정 입력</CardTitle>
            <CardDescription>
              창작자와 협의한 프로젝트 일정을 입력해주세요.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label>프로젝트 이름</Label>
              <Input
                placeholder="프로젝트 이름을 입력해주세요"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                data-testid="input-project-name"
              />
            </div>

            <div className="space-y-2">
              <Label>프로젝트 링크</Label>
              <Input
                placeholder="프로젝트 URL을 입력해주세요 (예: https://...)"
                value={projectLink}
                onChange={(e) => setProjectLink(e.target.value)}
                data-testid="input-project-link"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>공개예정 시작일</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn("w-full justify-start text-left font-normal", !comingSoonDate && "text-muted-foreground")}
                      data-testid="button-coming-soon-date"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {comingSoonDate ? format(comingSoonDate, "yyyy-MM-dd") : "날짜 선택"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar 
                      mode="single" 
                      selected={comingSoonDate} 
                      onSelect={setComingSoonDate} 
                      initialFocus 
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-2">
                <Label>본펀딩 시작일 *</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn("w-full justify-start text-left font-normal", !fundingStartDate && "text-muted-foreground")}
                      data-testid="button-funding-start-date"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {fundingStartDate ? format(fundingStartDate, "yyyy-MM-dd") : "날짜 선택"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar 
                      mode="single" 
                      selected={fundingStartDate} 
                      onSelect={setFundingStartDate}
                      disabled={(date) => comingSoonDate ? isBefore(date, comingSoonDate) : false}
                      initialFocus 
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-2">
                <Label>펀딩 종료일</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn("w-full justify-start text-left font-normal", !fundingEndDate && "text-muted-foreground")}
                      data-testid="button-funding-end-date"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {fundingEndDate ? format(fundingEndDate, "yyyy-MM-dd") : "날짜 선택"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar 
                      mode="single" 
                      selected={fundingEndDate} 
                      onSelect={setFundingEndDate}
                      disabled={(date) => fundingStartDate ? isBefore(date, fundingStartDate) : false}
                      initialFocus 
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            <div className="space-y-2">
              <Label>카테고리</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as Category)}>
                <SelectTrigger data-testid="select-smart-category">
                  <SelectValue placeholder="카테고리 선택 (동일 카테고리 충돌 확인용)" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat} value={cat}>{categoryLabels[cat]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {dateValidationError && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{dateValidationError}</AlertDescription>
              </Alert>
            )}

            <div className="flex justify-end">
              <Button
                onClick={() => {
                  initializeEditableRecommendations();
                  setStep(2);
                }}
                disabled={!canProceedToStep2}
                data-testid="button-next-step-2"
              >
                추천 슬롯 확인 <ChevronRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <div className="space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Badge variant="default" className="text-xs">기본구좌</Badge>
              <CardTitle>추천 슬롯</CardTitle>
            </div>
            <CardDescription>
              입력한 일정을 기반으로 추천된 슬롯입니다. 잔여 구좌가 있으면 <strong>바로 예약</strong>됩니다.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-muted/50 rounded-md p-3 text-sm flex flex-wrap gap-x-4 gap-y-1">
              <span className="font-medium text-foreground">프로젝트 일정:</span>
              {comingSoonDate && (
                <span className="text-muted-foreground">공개예정 {format(comingSoonDate, "M/d")}</span>
              )}
              {fundingStartDate && (
                <span className="text-muted-foreground">
                  본펀딩 {format(fundingStartDate, "M/d")}
                  {fundingEndDate && `~${format(fundingEndDate, "M/d")}`}
                </span>
              )}
            </div>
            {activeEditableRecommendations.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">
                추천 슬롯을 계산 중입니다...
              </p>
            ) : (
              <>
                {activeEditableRecommendations.map((rec) => (
                  <div 
                    key={rec.id} 
                    className={cn(
                      "border rounded-md p-4",
                      rec.isSelected && "ring-2 ring-primary bg-muted/50"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <Checkbox
                        checked={rec.isSelected}
                        onCheckedChange={() => handleToggleEditableRecommendation(rec.id)}
                        data-testid={`checkbox-rec-${rec.id}`}
                      />
                      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                        <Select
                          value={rec.slotType}
                          onValueChange={(v) => handleUpdateEditableRecommendation(rec.id, "slotType", v as SlotType)}
                        >
                          <SelectTrigger data-testid={`select-rec-slot-type-${rec.id}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {slotTypes.map((type) => (
                              <SelectItem key={type} value={type}>{slotTypeLabels[type]}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              className="w-full justify-start text-left font-normal"
                              data-testid={`button-rec-date-${rec.id}`}
                            >
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              <span className="flex items-center gap-2">
                                {format(rec.date, "yyyy-MM-dd")}
                                <span className={cn(
                                  "text-xs",
                                  getAvailableSlotCount(rec.slotType, rec.date) > 0 
                                    ? "text-green-600 dark:text-green-400" 
                                    : "text-orange-600 dark:text-orange-400"
                                )}>
                                  {getSlotAvailabilityInfo(rec.slotType, rec.date)}
                                </span>
                              </span>
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0">
                            <Calendar
                              mode="single"
                              selected={rec.date}
                              onSelect={(d) => d && handleUpdateEditableRecommendation(rec.id, "date", d)}
                              disabled={(date) => {
                                if (isBefore(date, bookableStart)) return true;
                                const dayOfWeek = getDay(date);
                                return getSlotPolicy(rec.slotType, dayOfWeek) === 0;
                              }}
                              initialFocus
                              components={{
                                DayContent: ({ date }) => {
                                  const count = getAvailableSlotCount(rec.slotType, date);
                                  return (
                                    <div className="flex flex-col items-center">
                                      <span>{date.getDate()}</span>
                                      <span className={cn(
                                        "text-[10px] leading-none",
                                        count > 0 ? "text-green-600 dark:text-green-400" : "text-muted-foreground"
                                      )}>
                                        {count > 0 ? count : "-"}
                                      </span>
                                    </div>
                                  );
                                }
                              }}
                            />
                          </PopoverContent>
                        </Popover>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteEditableRecommendation(rec.id)}
                        data-testid={`button-delete-rec-${rec.id}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                    <div className="ml-7 mt-2 text-sm text-muted-foreground">{rec.reason}</div>
                  </div>
                ))}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs">추가구좌</Badge>
              <CardTitle>추가구좌 신청</CardTitle>
            </div>
            <CardDescription>
              기본구좌 외에 추가로 필요한 구좌를 신청하세요. <strong>마케팅팀 승인 후</strong> 예약이 확정됩니다.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                추가구좌는 잔여 구좌와 관계없이 신청 가능합니다. 신청 후 마케팅팀에서 검토하여 승인/거절합니다.
              </AlertDescription>
            </Alert>
            
            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={handleAddAdditionalRequest}
                data-testid="button-add-additional-request"
              >
                <Plus className="h-4 w-4 mr-1" />
                추가구좌 신청 추가
              </Button>
            </div>
              
            {additionalRequests.length > 0 && (
              <div className="space-y-3">
                {additionalRequests.map((req) => (
                  <div key={req.id} className="border rounded-md p-3 flex items-center gap-3">
                    <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                      <Select
                        value={req.slotType}
                        onValueChange={(v) => handleUpdateAdditionalRequest(req.id, "slotType", v as SlotType)}
                      >
                        <SelectTrigger data-testid={`select-additional-slot-type-${req.id}`}>
                          <SelectValue placeholder="구좌 선택" />
                        </SelectTrigger>
                        <SelectContent>
                          {slotTypes.map((type) => (
                            <SelectItem key={type} value={type}>{slotTypeLabels[type]}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn("w-full justify-start text-left font-normal", !req.date && "text-muted-foreground")}
                            data-testid={`button-additional-date-${req.id}`}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {req.date ? (
                              <span className="flex items-center gap-2">
                                {format(req.date, "yyyy-MM-dd")}
                                {req.slotType && (
                                  <span className={cn(
                                    "text-xs",
                                    getAvailableSlotCount(req.slotType, req.date) > 0 
                                      ? "text-green-600 dark:text-green-400" 
                                      : "text-orange-600 dark:text-orange-400"
                                  )}>
                                    {getSlotAvailabilityInfo(req.slotType, req.date)}
                                  </span>
                                )}
                              </span>
                            ) : "날짜 선택"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                          <Calendar
                            mode="single"
                            selected={req.date}
                            onSelect={(d) => handleUpdateAdditionalRequest(req.id, "date", d)}
                            disabled={(date) => {
                              if (isBefore(date, bookableStart)) return true;
                              if (req.slotType) {
                                const dayOfWeek = getDay(date);
                                return getSlotPolicy(req.slotType as SlotType, dayOfWeek) === 0;
                              }
                              return false;
                            }}
                            initialFocus
                            components={{
                              DayContent: ({ date }) => {
                                const count = req.slotType ? getAvailableSlotCount(req.slotType, date) : -1;
                                return (
                                  <div className="flex flex-col items-center">
                                    <span>{date.getDate()}</span>
                                    {count >= 0 && (
                                      <span className={cn(
                                        "text-[10px] leading-none",
                                        count > 0 ? "text-green-600 dark:text-green-400" : "text-muted-foreground"
                                      )}>
                                        {count > 0 ? count : "-"}
                                      </span>
                                    )}
                                  </div>
                                );
                              }
                            }}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveAdditionalRequest(req.id)}
                      data-testid={`button-remove-additional-${req.id}`}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {additionalRequests.length === 0 && (
              <p className="text-center py-4 text-muted-foreground">
                추가구좌 신청이 없습니다. 필요하면 위 버튼을 눌러 추가하세요.
              </p>
            )}
          </CardContent>
        </Card>

        <div className="flex justify-between">
          <Button variant="outline" onClick={() => setStep(1)} data-testid="button-back-step-1">
            이전
          </Button>
          <Button
            onClick={() => setStep(3)}
            disabled={!canProceedToStep3}
            data-testid="button-next-step-3"
          >
            예약 정보 입력 <ChevronRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
        </div>
      )}

      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>예약 정보 입력</CardTitle>
            <CardDescription>
              {selectedEditableCount > 0 && `${selectedEditableCount}개 슬롯 예약`}
              {selectedEditableCount > 0 && validAdditionalRequests.length > 0 && " + "}
              {validAdditionalRequests.length > 0 && `${validAdditionalRequests.length}개 추가구좌 신청`}
              을 한 번에 처리합니다.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* 프로젝트명 표시 */}
            <div className="border rounded-md p-4 bg-primary/5">
              <div className="flex items-center gap-2">
                <Label className="text-muted-foreground">프로젝트명:</Label>
                <span className="font-medium" data-testid="text-project-name">{projectName || "(미입력)"}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>요금제</Label>
                <Select value={pricingPlan} onValueChange={(v) => setPricingPlan(v as PricingPlan)}>
                  <SelectTrigger data-testid="select-smart-pricing-plan">
                    <SelectValue placeholder="요금제 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {pricingPlans.map((plan) => (
                      <SelectItem key={plan} value={plan}>{plan}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>아웃리치 패키지</Label>
                <Select value={outreachPackage} onValueChange={setOutreachPackage}>
                  <SelectTrigger data-testid="select-smart-outreach">
                    <SelectValue placeholder="패키지 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {outreachPackages.map((pkg) => (
                      <SelectItem key={pkg} value={pkg}>{pkg}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>요청자</Label>
                <Select value={requesterId} onValueChange={setRequesterId}>
                  <SelectTrigger data-testid="select-smart-requester">
                    <SelectValue placeholder="요청자 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {requesters?.map((req) => (
                      <SelectItem key={req.id} value={req.id}>{req.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {selectedEditableCount > 0 && (
              <div className="border rounded-md p-4 bg-primary/5">
                <div className="flex items-center gap-2 mb-3">
                  <Badge variant="default" className="text-xs">기본구좌</Badge>
                  <h4 className="font-medium">바로 예약</h4>
                </div>
                <div className="space-y-2">
                  {activeEditableRecommendations.filter(r => r.isSelected).map((rec) => (
                    <div key={rec.id} className="flex items-center justify-between text-sm">
                      <span>{slotTypeLabels[rec.slotType]}</span>
                      <span className="text-muted-foreground">{format(rec.date, "M월 d일 (E)", { locale: ko })}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {validAdditionalRequests.length > 0 && (
              <div className="border rounded-md p-4 bg-orange-50 dark:bg-orange-950/20">
                <div className="flex items-center gap-2 mb-3">
                  <Badge variant="outline" className="text-xs">추가구좌</Badge>
                  <h4 className="font-medium">승인 대기</h4>
                </div>
                <p className="text-xs text-muted-foreground mb-2">마케팅팀 승인 후 예약이 확정됩니다.</p>
                <div className="space-y-2">
                  {validAdditionalRequests.map((req) => (
                    <div key={req.id} className="flex items-center justify-between text-sm">
                      <span>{slotTypeLabels[req.slotType as SlotType]}</span>
                      <span className="text-muted-foreground">{format(req.date!, "M월 d일 (E)", { locale: ko })}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(2)} data-testid="button-back-step-2">
                이전
              </Button>
              <Button
                onClick={handleBatchReserve}
                disabled={reserveMutation.isPending || additionalRequestMutation.isPending}
                data-testid="button-batch-reserve"
              >
                {(reserveMutation.isPending || additionalRequestMutation.isPending) ? "처리 중..." : (() => {
                  const parts = [];
                  if (selectedEditableCount > 0) parts.push(`${selectedEditableCount}개 예약`);
                  if (validAdditionalRequests.length > 0) parts.push(`${validAdditionalRequests.length}개 신청`);
                  return parts.join(" + ") + " 하기";
                })()}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 4 && completedBookings && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              예약 완료
            </CardTitle>
            <CardDescription>
              예약/신청이 완료되었습니다. 아래 내용을 복사하여 공유할 수 있습니다.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="border rounded-md p-4 bg-muted/50">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-medium">{completedBookings.projectName}</h4>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const lines = [`[홍보구좌 예약 안내]`, `프로젝트: ${completedBookings.projectName}`, ...(pricingPlan ? [`요금제: ${pricingPlan}`] : []), ``];
                    
                    if (completedBookings.reservations.length > 0) {
                      lines.push(`[예약된 슬롯]`);
                      completedBookings.reservations.forEach(r => {
                        const d = parseISO(r.date);
                        lines.push(`- ${slotTypeLabels[r.slotType]}: ${format(d, "M월 d일 (E)", { locale: ko })}`);
                      });
                      lines.push(``);
                    }
                    
                    if (completedBookings.additionalRequests.length > 0) {
                      lines.push(`[추가구좌 신청 (승인 대기)]`);
                      completedBookings.additionalRequests.forEach(r => {
                        const d = parseISO(r.date);
                        lines.push(`- ${slotTypeLabels[r.slotType]}: ${format(d, "M월 d일 (E)", { locale: ko })}`);
                      });
                    }
                    
                    navigator.clipboard.writeText(lines.join("\n"));
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                    toast({
                      title: "복사 완료",
                      description: "예약 내용이 클립보드에 복사되었습니다.",
                    });
                  }}
                  data-testid="button-copy-booking"
                >
                  {copied ? <Check className="h-4 w-4 mr-1" /> : <Copy className="h-4 w-4 mr-1" />}
                  {copied ? "복사됨" : "복사하기"}
                </Button>
              </div>

              {completedBookings.reservations.length > 0 && (
                <div className="mb-4">
                  <h5 className="text-sm font-medium text-muted-foreground mb-2">예약된 슬롯</h5>
                  <div className="space-y-1">
                    {completedBookings.reservations.map((r, idx) => (
                      <div key={idx} className="flex items-center justify-between text-sm">
                        <span>{slotTypeLabels[r.slotType]}</span>
                        <span className="text-muted-foreground">{format(parseISO(r.date), "M월 d일 (E)", { locale: ko })}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {completedBookings.additionalRequests.length > 0 && (
                <div>
                  <h5 className="text-sm font-medium text-muted-foreground mb-2">추가구좌 신청 (승인 대기)</h5>
                  <div className="space-y-1">
                    {completedBookings.additionalRequests.map((r, idx) => (
                      <div key={idx} className="flex items-center justify-between text-sm">
                        <span>{slotTypeLabels[r.slotType]}</span>
                        <span className="text-muted-foreground">{format(parseISO(r.date), "M월 d일 (E)", { locale: ko })}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-center">
              <Button
                onClick={() => {
                  setStep(1);
                  setCompletedBookings(null);
                  setComingSoonDate(undefined);
                  setFundingStartDate(undefined);
                  setFundingEndDate(undefined);
                  setProjectName("");
                  setProjectLink("");
                  setCategory("");
                  setOutreachPackage("");
                  setPricingPlan("");
                  setRequesterId("");
                }}
                data-testid="button-new-booking"
              >
                새 예약 시작하기
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
