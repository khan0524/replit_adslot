import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isToday, addMonths, subMonths, getDay } from "date-fns";
import { ko } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Search, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { PromoSlot, SlotType, Category, OutreachPackage, Requester, Manager } from "@shared/schema";
import { slotTypeLabels, slotTypes, categoryLabels, categories, outreachPackages } from "@shared/schema";

const slotTypeColors: Record<SlotType, string> = {
  weekly_main_promo: "bg-blue-500 dark:bg-blue-600",
  app_main_popup: "bg-purple-500 dark:bg-purple-600",
  app_push: "bg-green-500 dark:bg-green-600",
  coming_soon_list: "bg-orange-500 dark:bg-orange-600",
  home_list: "bg-pink-500 dark:bg-pink-600",
  sns_instagram: "bg-rose-500 dark:bg-rose-600",
  sns_twitter: "bg-sky-500 dark:bg-sky-600",
};

interface PidInfoResponse {
  pid: string;
  connected: boolean;
  message?: string;
  pricingPlan?: string;
  scheduledOpenDate?: string;
  fundingStartDate?: string;
  fundingEndDate?: string;
}

export default function Home() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<PromoSlot | null>(null);
  const [reservationDialogOpen, setReservationDialogOpen] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [campaignName, setCampaignName] = useState("");
  const [pid, setPid] = useState("");
  const [category, setCategory] = useState<Category | "">("");
  const [outreachPackage, setOutreachPackage] = useState<OutreachPackage | "">("");
  const [requesterId, setRequesterId] = useState("");
  const [managerId, setManagerId] = useState("");
  const [pidInfo, setPidInfo] = useState<PidInfoResponse | null>(null);
  const [pidLoading, setPidLoading] = useState(false);
  const [filterType, setFilterType] = useState<SlotType | "all">("all");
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

  const { data: managers } = useQuery<Manager[]>({
    queryKey: ["/api/managers"],
  });

  const reserveMutation = useMutation({
    mutationFn: async (data: {
      slotId: string;
      teamName: string;
      campaignName: string;
      pid?: string;
      category?: Category;
      outreachPackage?: OutreachPackage;
      requesterId?: string;
      managerId?: string;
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
    setTeamName("");
    setCampaignName("");
    setPid("");
    setCategory("");
    setOutreachPackage("");
    setRequesterId("");
    setManagerId("");
    setPidInfo(null);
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

  const handlePidLookup = async () => {
    if (!pid.trim()) return;
    setPidLoading(true);
    try {
      const res = await fetch(`/api/pid/${pid.trim()}`);
      const data = await res.json();
      setPidInfo(data);
    } catch (error) {
      toast({
        title: "PID 조회 실패",
        description: "PID 정보를 가져오는데 실패했습니다.",
        variant: "destructive",
      });
    } finally {
      setPidLoading(false);
    }
  };

  const handleReserve = () => {
    if (!selectedSlot || !teamName || !campaignName) return;
    reserveMutation.mutate({
      slotId: selectedSlot.id,
      teamName,
      campaignName,
      pid: pid || undefined,
      category: category || undefined,
      outreachPackage: outreachPackage || undefined,
      requesterId: requesterId || undefined,
      managerId: managerId || undefined,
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
            <div className="grid grid-cols-7 gap-1 mb-2">
              {dayNames.map((day, i) => (
                <div
                  key={day}
                  className={`text-center text-sm font-medium py-2 ${
                    i === 0 ? "text-red-500" : i === 6 ? "text-blue-500" : "text-muted-foreground"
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
                              className={`w-2 h-2 rounded-full ${slotTypeColors[slot.slotType]} ${
                                slot.status === "reserved" ? "opacity-50" : ""
                              }`}
                              title={slotTypeLabels[slot.slotType]}
                            />
                          ))}
                          {daySlots.length > 4 && (
                            <span className="text-xs text-muted-foreground">
                              +{daySlots.length - 4}
                            </span>
                          )}
                        </div>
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
                              className={`w-3 h-3 rounded-full ${slotTypeColors[slot.slotType]}`}
                            />
                            <CardTitle className="text-base">
                              {slotTypeLabels[slot.slotType]}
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
                          <div className="text-sm text-muted-foreground">
                            <p>팀: {slot.teamName}</p>
                            <p>캠페인: {slot.campaignName}</p>
                            {slot.category && <p>카테고리: {categoryLabels[slot.category]}</p>}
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
                  {slotTypeLabels[selectedSlot.slotType]} 슬롯을 예약합니다.
                  <br />
                  날짜: {format(new Date(selectedSlot.date), "yyyy년 M월 d일", { locale: ko })}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="teamName">팀명 *</Label>
                <Input
                  id="teamName"
                  placeholder="예: 콘텐츠팀"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  data-testid="input-team-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="campaignName">캠페인명 *</Label>
                <Input
                  id="campaignName"
                  placeholder="예: 신년 이벤트"
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  data-testid="input-campaign-name"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="pid">PID (프로젝트 ID)</Label>
              <div className="flex gap-2">
                <Input
                  id="pid"
                  placeholder="PID 입력"
                  value={pid}
                  onChange={(e) => setPid(e.target.value)}
                  data-testid="input-pid"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handlePidLookup}
                  disabled={pidLoading || !pid.trim()}
                  data-testid="button-lookup-pid"
                >
                  <Search className="h-4 w-4" />
                </Button>
              </div>
              {pidInfo && (
                <Alert className="mt-2">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {pidInfo.connected ? (
                      <div className="space-y-1 text-sm">
                        <p>요금제: {pidInfo.pricingPlan || "-"}</p>
                        <p>공개예정일: {pidInfo.scheduledOpenDate || "-"}</p>
                        <p>펀딩시작일: {pidInfo.fundingStartDate || "-"}</p>
                        <p>펀딩종료일: {pidInfo.fundingEndDate || "-"}</p>
                      </div>
                    ) : (
                      pidInfo.message
                    )}
                  </AlertDescription>
                </Alert>
              )}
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

            <div className="grid grid-cols-2 gap-4">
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
              <div className="space-y-2">
                <Label>담당자 (마케터)</Label>
                <Select value={managerId} onValueChange={setManagerId}>
                  <SelectTrigger data-testid="select-manager">
                    <SelectValue placeholder="담당자 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {managers?.map((mgr) => (
                      <SelectItem key={mgr.id} value={mgr.id}>
                        {mgr.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
              disabled={!teamName || !campaignName || reserveMutation.isPending}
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
                  <p className="font-medium">{slotTypeLabels[selectedSlot.slotType]}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">상태</Label>
                  <p className="font-medium">
                    {selectedSlot.status === "available" ? "예약 가능" : "예약됨"}
                  </p>
                </div>
                {selectedSlot.status === "reserved" && (
                  <>
                    <div>
                      <Label className="text-muted-foreground">예약팀</Label>
                      <p className="font-medium">{selectedSlot.teamName}</p>
                    </div>
                    <div>
                      <Label className="text-muted-foreground">캠페인</Label>
                      <p className="font-medium">{selectedSlot.campaignName}</p>
                    </div>
                    {selectedSlot.category && (
                      <div>
                        <Label className="text-muted-foreground">카테고리</Label>
                        <p className="font-medium">{categoryLabels[selectedSlot.category]}</p>
                      </div>
                    )}
                    {selectedSlot.outreachPackage && (
                      <div>
                        <Label className="text-muted-foreground">아웃리치 패키지</Label>
                        <p className="font-medium">{selectedSlot.outreachPackage}</p>
                      </div>
                    )}
                    {selectedSlot.pid && (
                      <div>
                        <Label className="text-muted-foreground">PID</Label>
                        <p className="font-medium">{selectedSlot.pid}</p>
                      </div>
                    )}
                    {selectedSlot.pricingPlan && (
                      <div>
                        <Label className="text-muted-foreground">요금제</Label>
                        <p className="font-medium">{selectedSlot.pricingPlan}</p>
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
