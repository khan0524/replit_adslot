import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isToday,
  addMonths,
  subMonths,
  getDay,
  parseISO,
} from "date-fns";
import { ko } from "date-fns/locale";
import { ChevronLeft, ChevronRight, LayoutGrid, Plus, X, Edit2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import { slotTypeLabels, slotTypes, getSlotPolicy, type PromoSlot, type SlotType } from "@shared/schema";
import { Calendar as CalendarIcon } from "lucide-react";

const slotTypeColors: Record<SlotType, string> = {
  weekly_main_promo: "bg-blue-500",
  app_main_popup: "bg-purple-500",
  app_push: "bg-green-500",
  coming_soon_list: "bg-orange-500",
  home_list: "bg-pink-500",
  sns_twitter: "bg-sky-500",
};

const slotTypeBorderColors: Record<SlotType, string> = {
  weekly_main_promo: "border-blue-300 dark:border-blue-700",
  app_main_popup: "border-purple-300 dark:border-purple-700",
  app_push: "border-green-300 dark:border-green-700",
  coming_soon_list: "border-orange-300 dark:border-orange-700",
  home_list: "border-pink-300 dark:border-pink-700",
  sns_twitter: "border-sky-300 dark:border-sky-700",
};

export default function AdminCalendarPage() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [addSlotType, setAddSlotType] = useState<SlotType | "">("");
  const [editingSlot, setEditingSlot] = useState<PromoSlot | null>(null);
  const [editSlotType, setEditSlotType] = useState<SlotType | "">("");
  const [editDate, setEditDate] = useState<Date | undefined>(undefined);
  const { toast } = useToast();

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const startDateStr = format(monthStart, "yyyy-MM-dd");
  const endDateStr = format(monthEnd, "yyyy-MM-dd");

  const { data: slots, isLoading } = useQuery<PromoSlot[]>({
    queryKey: [`/api/slots?startDate=${startDateStr}&endDate=${endDateStr}`],
  });

  const createAdditionalMutation = useMutation({
    mutationFn: async ({ slotType, date }: { slotType: SlotType; date: string }) => {
      return apiRequest("POST", "/api/slots/additional", { slotType, date });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        predicate: (q) => typeof q.queryKey[0] === "string" && q.queryKey[0].startsWith("/api/slots"),
      });
      setAddDialogOpen(false);
      setAddSlotType("");
      toast({ title: "추가구좌 생성 완료", description: "추가구좌가 생성되었습니다." });
    },
    onError: () => {
      toast({ title: "생성 실패", description: "추가구좌 생성에 실패했습니다.", variant: "destructive" });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (slotId: string) => {
      return apiRequest("POST", `/api/slots/${slotId}/cancel`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        predicate: (q) => typeof q.queryKey[0] === "string" && q.queryKey[0].startsWith("/api/slots"),
      });
      toast({ title: "취소 완료", description: "예약이 취소되었습니다." });
    },
    onError: () => {
      toast({ title: "취소 실패", description: "예약 취소에 실패했습니다.", variant: "destructive" });
    },
  });

  const updateSlotMutation = useMutation({
    mutationFn: async ({ slotId, slotType, date }: { slotId: string; slotType: SlotType; date: string }) => {
      return apiRequest("PATCH", `/api/slots/${slotId}`, { slotType, date });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        predicate: (q) => typeof q.queryKey[0] === "string" && q.queryKey[0].startsWith("/api/slots"),
      });
      setEditingSlot(null);
      toast({ title: "수정 완료", description: "슬롯이 수정되었습니다." });
    },
    onError: () => {
      toast({ title: "수정 실패", description: "슬롯 수정에 실패했습니다.", variant: "destructive" });
    },
  });

  const calendarDays = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const firstDayOfWeek = getDay(monthStart);
  const paddingDays = Array(firstDayOfWeek).fill(null);

  const getSlotsForDate = (date: Date): PromoSlot[] => {
    if (!slots) return [];
    const dateStr = format(date, "yyyy-MM-dd");
    return slots.filter((s) => s.date === dateStr);
  };

  const getSelectedDateSlots = (): PromoSlot[] => {
    if (!selectedDate) return [];
    return getSlotsForDate(selectedDate);
  };

  const handleOpenAddDialog = () => {
    setAddSlotType("");
    setAddDialogOpen(true);
  };

  const handleCreateAdditional = () => {
    if (!selectedDate || !addSlotType) return;
    createAdditionalMutation.mutate({
      slotType: addSlotType,
      date: format(selectedDate, "yyyy-MM-dd"),
    });
  };

  const handleOpenEditSlot = (slot: PromoSlot) => {
    setEditingSlot(slot);
    setEditSlotType(slot.slotType as SlotType);
    setEditDate(parseISO(slot.date));
  };

  const handleSaveEdit = () => {
    if (!editingSlot || !editSlotType || !editDate) return;
    updateSlotMutation.mutate({
      slotId: editingSlot.id,
      slotType: editSlotType as SlotType,
      date: format(editDate, "yyyy-MM-dd"),
    });
  };

  const selectedDateSlots = getSelectedDateSlots();
  const reservedSlots = selectedDateSlots.filter((s) => s.status === "reserved");
  const availableSlots = selectedDateSlots.filter((s) => s.status === "available");

  return (
    <div className="flex h-full">
      {/* Calendar panel */}
      <div className="flex-1 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <LayoutGrid className="h-6 w-6" />
            슬롯 캘린더 관리
          </h1>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-base font-semibold min-w-[120px] text-center">
              {format(currentMonth, "yyyy년 M월", { locale: ko })}
            </span>
            <Button variant="outline" size="icon" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Day of week header */}
        <div className="grid grid-cols-7 gap-1">
          {["일", "월", "화", "수", "목", "금", "토"].map((day) => (
            <div key={day} className="text-center text-xs font-medium text-muted-foreground py-2">
              {day}
            </div>
          ))}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-7 gap-1">
            {Array(35).fill(null).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-1">
            {paddingDays.map((_, i) => (
              <div key={`pad-${i}`} />
            ))}
            {calendarDays.map((day) => {
              const daySlots = getSlotsForDate(day);
              const reserved = daySlots.filter((s) => s.status === "reserved");
              const available = daySlots.filter((s) => s.status === "available");
              const isSelected = selectedDate && format(selectedDate, "yyyy-MM-dd") === format(day, "yyyy-MM-dd");

              // Group by slotType for dots
              const slotTypeSet = new Set(daySlots.map((s) => s.slotType as SlotType));

              return (
                <button
                  key={day.toISOString()}
                  onClick={() => setSelectedDate(day)}
                  className={cn(
                    "min-h-[80px] p-1.5 rounded-lg border text-left transition-colors hover:bg-accent",
                    isToday(day) && "border-primary",
                    isSelected && "bg-accent border-primary ring-1 ring-primary",
                    !isSameMonth(day, currentMonth) && "opacity-30",
                  )}
                >
                  <span className={cn(
                    "text-xs font-medium",
                    isToday(day) && "text-primary font-bold",
                  )}>
                    {format(day, "d")}
                  </span>
                  <div className="mt-1 flex flex-wrap gap-0.5">
                    {Array.from(slotTypeSet).map((type) => (
                      <span
                        key={type}
                        className={cn("w-2 h-2 rounded-full inline-block", slotTypeColors[type])}
                        title={slotTypeLabels[type]}
                      />
                    ))}
                  </div>
                  {(reserved.length > 0 || available.length > 0) && (
                    <div className="mt-1 text-[10px] text-muted-foreground space-y-0.5">
                      {reserved.length > 0 && <div>예약 {reserved.length}</div>}
                      {available.length > 0 && <div className="text-green-600 dark:text-green-400">잔여 {available.length}</div>}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Legend */}
        <div className="flex flex-wrap gap-3 pt-2">
          {slotTypes.map((type) => (
            <div key={type} className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className={cn("w-2.5 h-2.5 rounded-full inline-block", slotTypeColors[type])} />
              {slotTypeLabels[type]}
            </div>
          ))}
        </div>
      </div>

      {/* Side panel */}
      <div className="w-80 border-l bg-muted/20 flex flex-col">
        {selectedDate ? (
          <>
            <div className="p-4 border-b flex items-center justify-between">
              <div>
                <p className="font-semibold">
                  {format(selectedDate, "M월 d일 (E)", { locale: ko })}
                </p>
                <p className="text-xs text-muted-foreground">
                  전체 {selectedDateSlots.length}개 슬롯
                </p>
              </div>
              <Button size="sm" onClick={handleOpenAddDialog}>
                <Plus className="h-4 w-4 mr-1" />
                추가구좌
              </Button>
            </div>

            <ScrollArea className="flex-1 p-4">
              <div className="space-y-4">
                {reservedSlots.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      예약됨 ({reservedSlots.length})
                    </h4>
                    {reservedSlots.map((slot) => (
                      <div
                        key={slot.id}
                        className={cn(
                          "p-3 rounded-lg border bg-background space-y-1",
                          slotTypeBorderColors[slot.slotType as SlotType],
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="outline" className="text-xs shrink-0">
                            {slotTypeLabels[slot.slotType as SlotType] || slot.slotType}
                          </Badge>
                          <div className="flex gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-6 w-6"
                              onClick={() => handleOpenEditSlot(slot)}
                            >
                              <Edit2 className="h-3 w-3" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-6 w-6 text-destructive hover:text-destructive"
                              onClick={() => cancelMutation.mutate(slot.id)}
                              disabled={cancelMutation.isPending}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                        {slot.pid && (
                          <p className="text-xs font-medium truncate">{slot.pid}</p>
                        )}
                        {slot.isAdditional && (
                          <Badge variant="secondary" className="text-[10px] h-4">추가구좌</Badge>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {availableSlots.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      예약 가능 ({availableSlots.length})
                    </h4>
                    {availableSlots.map((slot) => (
                      <div
                        key={slot.id}
                        className={cn(
                          "p-3 rounded-lg border bg-background opacity-60",
                          slotTypeBorderColors[slot.slotType as SlotType],
                        )}
                      >
                        <Badge variant="outline" className="text-xs">
                          {slotTypeLabels[slot.slotType as SlotType] || slot.slotType}
                        </Badge>
                        {slot.isAdditional && (
                          <Badge variant="secondary" className="text-[10px] h-4 ml-1">추가구좌</Badge>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {selectedDateSlots.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    이 날짜에 슬롯이 없습니다.
                  </p>
                )}
              </div>
            </ScrollArea>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground p-8 text-center">
            날짜를 클릭하면 슬롯 목록과 관리 기능을 확인할 수 있습니다.
          </div>
        )}
      </div>

      {/* Add additional slot dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>추가구좌 생성</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-muted-foreground">
              {selectedDate && format(selectedDate, "yyyy년 M월 d일 (E)", { locale: ko })}에 추가구좌를 직접 생성합니다.
            </p>
            <div className="space-y-2">
              <Label>슬롯 타입</Label>
              <Select value={addSlotType} onValueChange={(v) => setAddSlotType(v as SlotType)}>
                <SelectTrigger>
                  <SelectValue placeholder="슬롯 타입 선택" />
                </SelectTrigger>
                <SelectContent>
                  {slotTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {slotTypeLabels[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialogOpen(false)}>
              취소
            </Button>
            <Button
              onClick={handleCreateAdditional}
              disabled={!addSlotType || createAdditionalMutation.isPending}
            >
              {createAdditionalMutation.isPending ? "생성 중..." : "생성"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit slot dialog */}
      <Dialog open={!!editingSlot} onOpenChange={(open) => !open && setEditingSlot(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>슬롯 수정</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>슬롯 타입</Label>
              <Select value={editSlotType} onValueChange={(v) => setEditSlotType(v as SlotType)}>
                <SelectTrigger>
                  <SelectValue placeholder="슬롯 타입 선택" />
                </SelectTrigger>
                <SelectContent>
                  {slotTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {slotTypeLabels[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>날짜</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("w-full justify-start text-left font-normal", !editDate && "text-muted-foreground")}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {editDate ? format(editDate, "yyyy년 M월 d일", { locale: ko }) : "날짜 선택"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={editDate}
                    onSelect={setEditDate}
                    disabled={(date) => {
                      if (date < new Date()) return true;
                      if (editSlotType) {
                        return getSlotPolicy(editSlotType as SlotType, getDay(date)) === 0;
                      }
                      return false;
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingSlot(null)}>취소</Button>
            <Button
              onClick={handleSaveEdit}
              disabled={updateSlotMutation.isPending || !editSlotType || !editDate}
            >
              {updateSlotMutation.isPending ? "저장 중..." : "저장"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
