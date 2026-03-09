import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isToday, addMonths, subMonths, getDay, parseISO } from "date-fns";
import { ko } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { sanitizeUrl } from "@/lib/utils";
import type { PromoSlot, SlotType, Category, OutreachPackage, PricingPlan, Requester } from "@shared/schema";
import { slotTypeLabels, slotTypes, categoryLabels, categories, outreachPackages, pricingPlans } from "@shared/schema";

const slotTypeColors: Record<SlotType, string> = {
  weekly_main_promo: "bg-blue-500 dark:bg-blue-600",
  app_main_popup: "bg-purple-500 dark:bg-purple-600",
  app_push: "bg-green-500 dark:bg-green-600",
  coming_soon_list: "bg-orange-500 dark:bg-orange-600",
  home_list: "bg-pink-500 dark:bg-pink-600",
  sns_twitter: "bg-sky-500 dark:bg-sky-600",
};

export default function Home() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<PromoSlot | null>(null);
  const [reservationDialogOpen, setReservationDialogOpen] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [projectLink, setProjectLink] = useState("");
  const [category, setCategory] = useState<Category | "">("");
  const [pricingPlan, setPricingPlan] = useState<PricingPlan | "">("");
  const [outreachPackage, setOutreachPackage] = useState<OutreachPackage | "">("");
  const [requesterId, setRequesterId] = useState("");
  const [filterType, setFilterType] = useState<SlotType | "all">("all");
  const [scheduledOpenDate, setScheduledOpenDate] = useState("");
  const [fundingStartDate, setFundingStartDate] = useState("");
  const [fundingEndDate, setFundingEndDate] = useState("");
  const { toast } = useToast();

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);

  const startDateStr = format(monthStart, "yyyy-MM-dd");
  const endDateStr = format(monthEnd, "yyyy-MM-dd");

  const { data: slots, isLoading } = useQuery<PromoSlot[]>({
    queryKey: [`/api/slots?startDate=${startDateStr}&endDate=${endDateStr}`],
  });

  const { data: requesters } = useQuery<Requester[]>({
    queryKey: ["/api/requesters"],
  });

  const reserveMutation = useMutation({
    mutationFn: async (data: {
      slotId: string;
      pid?: string;
      projectLink?: string;
      category?: Category;
      pricingPlan?: PricingPlan;
      outreachPackage?: OutreachPackage;
      requesterId?: string;
      scheduledOpenDate?: string;
      fundingStartDate?: string;
      fundingEndDate?: string;
    }) => {
      return apiRequest("POST", "/api/slots/reserve", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ predicate: (query) => 
        typeof query.queryKey[0] === 'string' && query.queryKey[0].startsWith('/api/slots')
      });
      resetReservationForm();
      toast({
        title: "예약 완료",
        description: "슬롯이 성공적으로 예약되었습니다.",
      });
    },
    onError: () => {
      toast({
        title: "예약 실패",
        description: "슬롯 예약에 실패했습니다. 다시 시도해주세요.",
        variant: "destructive",
      });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (slotId: string) => {
      return apiRequest("POST", `/api/slots/${slotId}/cancel`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ predicate: (query) => 
        typeof query.queryKey[0] === 'string' && query.queryKey[0].startsWith('/api/slots')
      });
      setSelectedSlot(null);
      toast({
        title: "예약 취소 완료",
        description: "슬롯 예약이 취소되었습니다.",
      });
    },
    onError: () => {
      toast({
        title: "취소 실패",
        description: "슬롯 예약 취소에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const resetReservationForm = () => {
    setReservationDialogOpen(false);
    setSelectedSlot(null);
    setProjectName("");
    setProjectLink("");
    setCategory("");
    setPricingPlan("");
    setOutreachPackage("");
    setRequesterId("");
    setScheduledOpenDate("");
    setFundingStartDate("");
    setFundingEndDate("");
  };

  const days = useMemo(() => {
    const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });
    const startPadding = getDay(monthStart);
    const paddedDays: (Date | null)[] = Array(startPadding).fill(null);
    return [...paddedDays, ...daysInMonth];
  }, [monthStart, monthEnd]);

  const getSlotsByDate = (date: Date) => {
    if (!slots) return [];
    const dateStr = format(date, "yyyy-MM-dd");
    return slots.filter((slot) => {
      if (slot.date !== dateStr) return false;
      if (filterType !== "all" && slot.slotType !== filterType) return false;
      return true;
    });
  };

  const handleReserve = () => {
    if (!selectedSlot || !projectName) return;
    reserveMutation.mutate({
      slotId: selectedSlot.id,
      pid: projectName || undefined,
      projectLink: projectLink || undefined,
      category: category || undefined,
      pricingPlan: pricingPlan || undefined,
      outreachPackage: outreachPackage || undefined,
      requesterId: requesterId || undefined,
      scheduledOpenDate: scheduledOpenDate || undefined,
      fundingStartDate: fundingStartDate || undefined,
      fundingEndDate: fundingEndDate || undefined,
    });
  };

  const dayNames = ["일", "월", "화", "수", "목", "금", "토"];

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-4 p-4 border-b flex-wrap">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
            data-testid="button-prev-month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h2 className="text-lg font-semibold min-w-[140px] text-center">
            {format(currentMonth, "yyyy년 M월", { locale: ko })}
          </h2>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
            data-testid="button-next-month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentMonth(new Date())}
            data-testid="button-today"
          >
            오늘
          </Button>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm text-muted-foreground">필터:</span>
          <Button
            variant={filterType === "all" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilterType("all")}
            data-testid="filter-all"
          >
            전체
          </Button>
          {slotTypes.map((type) => (
            <Button
              key={type}
              variant={filterType === type ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterType(type)}
              data-testid={`filter-${type}`}
            >
              {slotTypeLabels[type]}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex-1 p-4 overflow-auto">
        {isLoading ? (
          <div className="grid grid-cols-7 gap-2">
            {Array(35).fill(0).map((_, i) => (
              <Skeleton key={i} className="h-32 rounded-md" />
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-7 gap-1 mb-2 sticky top-0 bg-background z-10 border-b pb-2">
              {dayNames.map((day, i) => (
                <div
                  key={day}
                  className={`text-center text-sm font-semibold py-2 ${
                    i === 0 ? "text-red-500" : i === 6 ? "text-blue-500" : "text-foreground"
                  }`}
                >
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {days.map((day, index) => {
                if (!day) {
                  return <div key={`empty-${index}`} className="min-h-[120px]" />;
                }
                const daySlots = getSlotsByDate(day);
                const availableSlots = daySlots.filter((s) => s.status === "available");
                const reservedSlots = daySlots.filter((s) => s.status === "reserved");
                const dayOfWeek = getDay(day);

                return (
                  <div
                    key={format(day, "yyyy-MM-dd")}
                    className={`min-h-[120px] border rounded-md p-2 cursor-pointer transition-colors hover-elevate ${
                      !isSameMonth(day, currentMonth)
                        ? "bg-muted/50"
                        : "bg-card"
                    } ${isToday(day) ? "ring-2 ring-primary" : ""}`}
                    onClick={() => setSelectedDate(day)}
                    data-testid={`calendar-day-${format(day, "yyyy-MM-dd")}`}
                  >
                    <div
                      className={`text-sm font-medium mb-1 ${
                        dayOfWeek === 0
                          ? "text-red-500"
                          : dayOfWeek === 6
                          ? "text-blue-500"
                          : ""
                      }`}
                    >
                      {format(day, "d")}
                    </div>
                    {daySlots.length > 0 && (
                      <div className="space-y-1">
                        {availableSlots.length > 0 && (
                          <div className="text-xs text-green-600 dark:text-green-400">
                            예약가능 {availableSlots.length}
                          </div>
                        )}
                        {reservedSlots.length > 0 && (
                          <div className="text-xs text-muted-foreground">
                            예약됨 {reservedSlots.length}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-0.5">
                          {daySlots.slice(0, 4).map((slot) => (
                            <div
                              key={slot.id}
                              className={`w-2 h-2 rounded-full ${slotTypeColors[slot.slotType as SlotType] || "bg-gray-400"} ${
                                slot.status === "reserved" ? "opacity-50" : ""
                              }`}
                              title={slotTypeLabels[slot.slotType as SlotType] || slot.slotType}
                            />
                          ))}
                          {daySlots.length > 4 && (
                            <span className="text-xs text-muted-foreground">
                              +{daySlots.length - 4}
                            </span>
                          )}
                        </div>
                        {reservedSlots.slice(0, 2).map((slot) => (
                          <div key={slot.id} className="text-[10px] leading-tight text-muted-foreground truncate">
                            <span className="font-medium">{slot.pid?.slice(0, 8)}</span>
                            {(slot.scheduledOpenDate || slot.fundingStartDate) && (
                              <span className="ml-1 opacity-75">
                                {slot.scheduledOpenDate && `공${format(parseISO(slot.scheduledOpenDate), "M/d")}`}
                                {slot.fundingStartDate && ` 본${format(parseISO(slot.fundingStartDate), "M/d")}`}
                                {slot.fundingEndDate && `~${format(parseISO(slot.fundingEndDate), "M/d")}`}
                              </span>
                            )}
                          </div>
                        ))}
                        {reservedSlots.length > 2 && (
                          <div className="text-[10px] text-muted-foreground">+{reservedSlots.length - 2}건</div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      <Dialog open={!!selectedDate} onOpenChange={() => setSelectedDate(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarIcon className="h-5 w-5" />
              {selectedDate && format(selectedDate, "yyyy년 M월 d일 (E)", { locale: ko })}
            </DialogTitle>
            <DialogDescription>
              이 날짜의 홍보구좌 슬롯을 확인하고 예약할 수 있습니다.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[400px]">
            {selectedDate && (
              <div className="space-y-3 pr-4">
                {getSlotsByDate(selectedDate).length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">
                    이 날짜에는 사용 가능한 슬롯이 없습니다.
                  </p>
                ) : (
                  getSlotsByDate(selectedDate).map((slot) => (
                    <Card
                      key={slot.id}
                      className={`cursor-pointer transition-colors hover-elevate ${
                        slot.status === "reserved" ? "opacity-70" : ""
                      }`}
                      onClick={() => {
                        setSelectedSlot(slot);
                        if (slot.status === "available") {
                          setReservationDialogOpen(true);
                        }
                      }}
                      data-testid={`slot-card-${slot.id}`}
                    >
                      <CardHeader className="py-3 px-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div
                              className={`w-3 h-3 rounded-full ${slotTypeColors[slot.slotType as SlotType] || "bg-gray-400"}`}
                            />
                            <CardTitle className="text-base">
                              {slotTypeLabels[slot.slotType as SlotType] || slot.slotType}
                              {slot.isAdditional && (
                                <Badge variant="outline" className="ml-2 text-xs">
                                  추가
                                </Badge>
                              )}
                            </CardTitle>
                          </div>
                          <Badge
                            variant={slot.status === "available" ? "default" : "secondary"}
                          >
                            {slot.status === "available" ? "예약가능" : "예약됨"}
                          </Badge>
                        </div>
                      </CardHeader>
                      {slot.status === "reserved" && (
                        <CardContent className="py-2 px-4 pt-0">
                          <div className="text-sm text-muted-foreground space-y-1">
                            {slot.pid && <p>프로젝트: {slot.pid}</p>}
                            {slot.projectLink && (
                              <p>
                                <a 
                                  href={sanitizeUrl(slot.projectLink)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-primary hover:underline"
                                  data-testid={`link-slot-project-${slot.id}`}
                                >
                                  {slot.projectLink}
                                </a>
                              </p>
                            )}
                            {slot.category && <p>카테고리: {categoryLabels[slot.category as Category]}</p>}
                            {(slot.scheduledOpenDate || slot.fundingStartDate || slot.fundingEndDate) && (
                              <p className="text-xs flex items-center gap-1">
                                <CalendarIcon className="h-3 w-3" />
                                {slot.scheduledOpenDate && `공개예정: ${format(parseISO(slot.scheduledOpenDate), "M/d")}`}
                                {slot.scheduledOpenDate && slot.fundingStartDate && " / "}
                                {slot.fundingStartDate && `본펀딩: ${format(parseISO(slot.fundingStartDate), "M/d")}`}
                                {slot.fundingEndDate && `~${format(parseISO(slot.fundingEndDate), "M/d")}`}
                              </p>
                            )}
                            {slot.requesterId && (
                              <p className="text-xs">
                                요청자: {requesters?.find(r => r.id === slot.requesterId)?.name || "-"}
                              </p>
                            )}
                          </div>
                        </CardContent>
                      )}
                    </Card>
                  ))
                )}
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      <Dialog open={reservationDialogOpen} onOpenChange={(open) => {
        if (!open) resetReservationForm();
        else setReservationDialogOpen(open);
      }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>슬롯 예약</DialogTitle>
            <DialogDescription>
              {selectedSlot && (
                <>
                  {slotTypeLabels[selectedSlot.slotType as SlotType] || selectedSlot.slotType} 슬롯을 예약합니다.
                  <br />
                  날짜: {format(parseISO(selectedSlot.date), "yyyy년 M월 d일", { locale: ko })}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="projectName">프로젝트 이름 *</Label>
              <Input
                id="projectName"
                placeholder="예: 신년 보드게임 프로젝트"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                data-testid="input-project-name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="projectLink">프로젝트 링크</Label>
              <Input
                id="projectLink"
                placeholder="프로젝트 URL을 입력해주세요 (예: https://...)"
                value={projectLink}
                onChange={(e) => setProjectLink(e.target.value)}
                data-testid="input-project-link"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>카테고리</Label>
                <Select value={category} onValueChange={(v) => setCategory(v as Category)}>
                  <SelectTrigger data-testid="select-category">
                    <SelectValue placeholder="카테고리 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {categoryLabels[cat]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>요금제</Label>
                <Select value={pricingPlan} onValueChange={(v) => setPricingPlan(v as PricingPlan)}>
                  <SelectTrigger data-testid="select-pricing-plan">
                    <SelectValue placeholder="요금제 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {pricingPlans.map((plan) => (
                      <SelectItem key={plan} value={plan}>
                        {plan}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>아웃리치 패키지</Label>
                <Select value={outreachPackage} onValueChange={(v) => setOutreachPackage(v as OutreachPackage)}>
                  <SelectTrigger data-testid="select-outreach">
                    <SelectValue placeholder="패키지 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {outreachPackages.map((pkg) => (
                      <SelectItem key={pkg} value={pkg}>
                        {pkg}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>요청자</Label>
              <Select value={requesterId} onValueChange={setRequesterId}>
                <SelectTrigger data-testid="select-requester">
                  <SelectValue placeholder="요청자 선택" />
                </SelectTrigger>
                <SelectContent>
                  {requesters?.map((req) => (
                    <SelectItem key={req.id} value={req.id}>
                      {req.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 pt-2 border-t">
              <Label className="text-sm font-medium">프로젝트 일정</Label>
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="scheduledOpenDate" className="text-xs text-muted-foreground">공개예정일</Label>
                  <Input
                    id="scheduledOpenDate"
                    type="date"
                    value={scheduledOpenDate}
                    onChange={(e) => setScheduledOpenDate(e.target.value)}
                    data-testid="input-scheduled-open-date"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="fundingStartDate" className="text-xs text-muted-foreground">본펀딩 시작일</Label>
                  <Input
                    id="fundingStartDate"
                    type="date"
                    value={fundingStartDate}
                    onChange={(e) => setFundingStartDate(e.target.value)}
                    data-testid="input-funding-start-date"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="fundingEndDate" className="text-xs text-muted-foreground">펀딩 종료일</Label>
                  <Input
                    id="fundingEndDate"
                    type="date"
                    value={fundingEndDate}
                    onChange={(e) => setFundingEndDate(e.target.value)}
                    data-testid="input-funding-end-date"
                  />
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={resetReservationForm}
              data-testid="button-cancel-reservation"
            >
              취소
            </Button>
            <Button
              onClick={handleReserve}
              disabled={!projectName || reserveMutation.isPending}
              data-testid="button-confirm-reservation"
            >
              {reserveMutation.isPending ? "예약 중..." : "예약하기"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedSlot && !reservationDialogOpen} onOpenChange={() => setSelectedSlot(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>슬롯 상세정보</DialogTitle>
          </DialogHeader>
          {selectedSlot && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">슬롯 유형</Label>
                  <p className="font-medium">{slotTypeLabels[selectedSlot.slotType as SlotType] || selectedSlot.slotType}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">상태</Label>
                  <p className="font-medium">
                    {selectedSlot.status === "available" ? "예약 가능" : "예약됨"}
                  </p>
                </div>
                {selectedSlot.status === "reserved" && (
                  <>
                    {selectedSlot.pid && (
                      <div>
                        <Label className="text-muted-foreground">프로젝트</Label>
                        <p className="font-medium">{selectedSlot.pid}</p>
                      </div>
                    )}
                    {selectedSlot.projectLink && (
                      <div>
                        <Label className="text-muted-foreground">프로젝트 링크</Label>
                        <p className="font-medium">
                          <a 
                            href={sanitizeUrl(selectedSlot.projectLink)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline"
                            data-testid="link-detail-project"
                          >
                            {selectedSlot.projectLink}
                          </a>
                        </p>
                      </div>
                    )}
                    {selectedSlot.category && (
                      <div>
                        <Label className="text-muted-foreground">카테고리</Label>
                        <p className="font-medium">{categoryLabels[selectedSlot.category as Category]}</p>
                      </div>
                    )}
                    {selectedSlot.outreachPackage && (
                      <div>
                        <Label className="text-muted-foreground">아웃리치 패키지</Label>
                        <p className="font-medium">{selectedSlot.outreachPackage}</p>
                      </div>
                    )}
                    {selectedSlot.pricingPlan && (
                      <div>
                        <Label className="text-muted-foreground">요금제</Label>
                        <p className="font-medium">{selectedSlot.pricingPlan}</p>
                      </div>
                    )}
                    {selectedSlot.requesterId && (
                      <div>
                        <Label className="text-muted-foreground">요청자</Label>
                        <p className="font-medium">{requesters?.find(r => r.id === selectedSlot.requesterId)?.name || "-"}</p>
                      </div>
                    )}
                    {(selectedSlot.scheduledOpenDate || selectedSlot.fundingStartDate || selectedSlot.fundingEndDate) && (
                      <div className="col-span-2">
                        <Label className="text-muted-foreground">프로젝트 일정</Label>
                        <p className="font-medium">
                          {selectedSlot.scheduledOpenDate && (
                            <span>공개예정: {format(parseISO(selectedSlot.scheduledOpenDate), "M월 d일", { locale: ko })}</span>
                          )}
                          {selectedSlot.scheduledOpenDate && selectedSlot.fundingStartDate && <span> / </span>}
                          {selectedSlot.fundingStartDate && (
                            <span>본펀딩: {format(parseISO(selectedSlot.fundingStartDate), "M월 d일", { locale: ko })}</span>
                          )}
                          {selectedSlot.fundingEndDate && (
                            <span>~{format(parseISO(selectedSlot.fundingEndDate), "M월 d일", { locale: ko })}</span>
                          )}
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
              {selectedSlot.status === "reserved" && (
                <DialogFooter>
                  <Button
                    variant="destructive"
                    onClick={() => cancelMutation.mutate(selectedSlot.id)}
                    disabled={cancelMutation.isPending}
                    data-testid="button-cancel-slot"
                  >
                    {cancelMutation.isPending ? "취소 중..." : "예약 취소"}
                  </Button>
                </DialogFooter>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
