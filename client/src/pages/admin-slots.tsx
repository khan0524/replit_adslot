import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { format, startOfMonth, endOfMonth, addMonths, subMonths, parseISO } from "date-fns";
import { ko } from "date-fns/locale";
import { Settings, ChevronLeft, ChevronRight, Pencil, X, CalendarIcon, ExternalLink, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { cn, sanitizeUrl } from "@/lib/utils";
import { slotTypeLabels, slotTypes, categoryLabels, type PromoSlot, type SlotType, getSlotPolicy, type Category, type Requester, type Manager } from "@shared/schema";

export default function AdminSlotsPage() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState("");
  const [slotTypeFilter, setSlotTypeFilter] = useState<SlotType | "">("");
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [slotToCancel, setSlotToCancel] = useState<PromoSlot | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [slotToEdit, setSlotToEdit] = useState<PromoSlot | null>(null);
  const [editSlotType, setEditSlotType] = useState<SlotType | "">("");
  const [editDate, setEditDate] = useState<Date | undefined>();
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

  const getRequesterName = (id?: string) => {
    if (!id) return "-";
    return requesters?.find(r => r.id === id)?.name || "-";
  };

  const getManagerName = (id?: string) => {
    if (!id) return "-";
    return managers?.find(m => m.id === id)?.name || "-";
  };

  const cancelReservationMutation = useMutation({
    mutationFn: async (slotId: string) => {
      return apiRequest("POST", `/api/slots/${slotId}/cancel`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ predicate: (query) => 
        typeof query.queryKey[0] === 'string' && query.queryKey[0].startsWith('/api/slots')
      });
      setCancelConfirmOpen(false);
      setSlotToCancel(null);
      toast({
        title: "예약 취소 완료",
        description: "슬롯 예약이 취소되었습니다.",
      });
    },
    onError: () => {
      toast({
        title: "취소 실패",
        description: "예약 취소에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const updateSlotMutation = useMutation({
    mutationFn: async (data: { slotId: string; slotType?: SlotType; date?: string }) => {
      return apiRequest("PATCH", `/api/slots/${data.slotId}`, {
        slotType: data.slotType,
        date: data.date,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ predicate: (query) => 
        typeof query.queryKey[0] === 'string' && query.queryKey[0].startsWith('/api/slots')
      });
      setEditDialogOpen(false);
      setSlotToEdit(null);
      setEditSlotType("");
      setEditDate(undefined);
      toast({
        title: "수정 완료",
        description: "슬롯 정보가 수정되었습니다.",
      });
    },
    onError: () => {
      toast({
        title: "수정 실패",
        description: "슬롯 수정에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const handleEditClick = (slot: PromoSlot) => {
    setSlotToEdit(slot);
    setEditSlotType(slot.slotType as SlotType);
    setEditDate(parseISO(slot.date));
    setEditDialogOpen(true);
  };

  const handleEditSave = () => {
    if (!slotToEdit || !editSlotType || !editDate) return;
    updateSlotMutation.mutate({
      slotId: slotToEdit.id,
      slotType: editSlotType as SlotType,
      date: format(editDate, "yyyy-MM-dd"),
    });
  };

  const getSlotTypeStats = () => {
    return slotTypes.map(type => {
      const typeSlots = slots?.filter(s => s.slotType === type) || [];
      const reserved = typeSlots.filter(s => s.status === "reserved").length;
      const available = typeSlots.filter(s => s.status === "available").length;
      const total = typeSlots.length;
      return { type, total, reserved, available };
    });
  };

  const reservedSlots = slots?.filter(s => s.status === "reserved") || [];
  const availableSlots = slots?.filter(s => s.status === "available") || [];
  
  const filteredSlots = reservedSlots.filter(slot => {
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      if (!slot.pid?.toLowerCase().includes(query)) return false;
    }
    if (slotTypeFilter && slot.slotType !== slotTypeFilter) return false;
    return true;
  }).sort((a, b) => {
    const dateCompare = a.date.localeCompare(b.date);
    if (dateCompare !== 0) return dateCompare;
    return a.slotType.localeCompare(b.slotType);
  });

  const totalReserved = reservedSlots.length;
  const totalAvailable = availableSlots.length;
  const totalSlots = slots?.length || 0;

  const slotTypeStats = getSlotTypeStats();

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Settings className="h-6 w-6" />
            슬롯 관리
          </h1>
          <p className="text-muted-foreground">
            예약된 슬롯을 조회하고 수정할 수 있습니다.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
            data-testid="button-admin-prev-month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-lg font-semibold min-w-[120px] text-center">
            {format(currentMonth, "yyyy년 M월", { locale: ko })}
          </span>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
            data-testid="button-admin-next-month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">월별 통계</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-6 mb-4">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">예약:</span>
              <span className="font-semibold text-lg">{totalReserved}</span>
              <span className="text-muted-foreground">/ {totalSlots}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">잔여:</span>
              <Badge variant={totalAvailable > 0 ? "default" : "secondary"}>
                {totalAvailable}개
              </Badge>
            </div>
          </div>
          
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {slotTypeStats.map(({ type, total, reserved, available }) => (
              <Button
                key={type}
                variant={slotTypeFilter === type ? "default" : "outline"}
                className="h-auto p-3 flex flex-col items-start justify-start"
                onClick={() => setSlotTypeFilter(slotTypeFilter === type ? "" : type)}
                data-testid={`button-stat-${type}`}
              >
                <div className="text-sm font-medium truncate w-full text-left">{slotTypeLabels[type]}</div>
                <div className="flex items-center justify-between w-full mt-1">
                  <span className="text-xs opacity-70">
                    {reserved} / {total}
                  </span>
                  <Badge 
                    variant={available > 0 ? "outline" : "secondary"} 
                    className="text-xs"
                  >
                    잔여 {available}
                    </Badge>
                  </div>
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <CardTitle className="text-base">예약된 슬롯 ({filteredSlots.length})</CardTitle>
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="프로젝트명 검색..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 w-[200px]"
                  data-testid="input-search-project"
                />
              </div>
              <Select value={slotTypeFilter || "__all__"} onValueChange={(v) => setSlotTypeFilter(v === "__all__" ? "" : v as SlotType)}>
                <SelectTrigger className="w-[150px]" data-testid="select-slot-type-filter">
                  <SelectValue placeholder="슬롯 유형" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">전체 유형</SelectItem>
                  {slotTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {slotTypeLabels[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {(searchQuery || slotTypeFilter) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setSlotTypeFilter("");
                  }}
                  data-testid="button-clear-filters"
                >
                  초기화
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filteredSlots.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              예약된 슬롯이 없습니다.
            </div>
          ) : (
            <div className="border rounded-md overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[100px]">날짜</TableHead>
                    <TableHead className="w-[130px]">슬롯 유형</TableHead>
                    <TableHead>프로젝트</TableHead>
                    <TableHead className="w-[180px]">프로젝트 일정</TableHead>
                    <TableHead className="w-[100px]">카테고리</TableHead>
                    <TableHead className="w-[80px]">요금제</TableHead>
                    <TableHead className="w-[80px]">요청자</TableHead>
                    <TableHead className="w-[80px]">담당자</TableHead>
                    <TableHead className="w-[80px] text-right">액션</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSlots.map((slot) => (
                    <TableRow key={slot.id} data-testid={`slot-row-${slot.id}`}>
                      <TableCell className="font-medium">
                        {format(parseISO(slot.date), "M/d (E)", { locale: ko })}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <span className="truncate">{slotTypeLabels[slot.slotType as SlotType] || slot.slotType}</span>
                          {slot.isAdditional && (
                            <Badge variant="outline" className="text-xs shrink-0">추가</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          {slot.pid ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="truncate max-w-[200px] cursor-default">{slot.pid}</span>
                              </TooltipTrigger>
                              <TooltipContent>{slot.pid}</TooltipContent>
                            </Tooltip>
                          ) : (
                            <span>-</span>
                          )}
                          {slot.projectLink && (
                            <a 
                              href={sanitizeUrl(slot.projectLink)}
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="text-primary hover:underline shrink-0"
                              data-testid={`link-project-${slot.id}`}
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {(slot.scheduledOpenDate || slot.fundingStartDate || slot.fundingEndDate) ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="text-xs cursor-default">
                                {slot.scheduledOpenDate && `공개: ${format(parseISO(slot.scheduledOpenDate), "M/d", { locale: ko })}`}
                                {slot.scheduledOpenDate && slot.fundingStartDate && " / "}
                                {slot.fundingStartDate && `${format(parseISO(slot.fundingStartDate), "M/d", { locale: ko })}`}
                                {slot.fundingEndDate && `~${format(parseISO(slot.fundingEndDate), "M/d", { locale: ko })}`}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              <div className="text-xs space-y-1">
                                {slot.scheduledOpenDate && <p>공개예정: {format(parseISO(slot.scheduledOpenDate), "yyyy년 M월 d일", { locale: ko })}</p>}
                                {slot.fundingStartDate && <p>본펀딩 시작: {format(parseISO(slot.fundingStartDate), "yyyy년 M월 d일", { locale: ko })}</p>}
                                {slot.fundingEndDate && <p>펀딩 마감: {format(parseISO(slot.fundingEndDate), "yyyy년 M월 d일", { locale: ko })}</p>}
                              </div>
                            </TooltipContent>
                          </Tooltip>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {slot.category ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="truncate max-w-[120px] block cursor-default">
                                {categoryLabels[slot.category as Category]}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>{categoryLabels[slot.category as Category]}</TooltipContent>
                          </Tooltip>
                        ) : (
                          <span>-</span>
                        )}
                      </TableCell>
                      <TableCell>{slot.pricingPlan || "-"}</TableCell>
                      <TableCell>{getRequesterName(slot.requesterId ?? undefined)}</TableCell>
                      <TableCell>{getManagerName(slot.managerId ?? undefined)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEditClick(slot)}
                            data-testid={`button-edit-slot-${slot.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setSlotToCancel(slot);
                              setCancelConfirmOpen(true);
                            }}
                            data-testid={`button-cancel-slot-${slot.id}`}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={cancelConfirmOpen} onOpenChange={setCancelConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>예약 취소</DialogTitle>
            <DialogDescription>
              이 슬롯의 예약을 취소하시겠습니까?
            </DialogDescription>
          </DialogHeader>
          {slotToCancel && (
            <div className="py-4 space-y-2">
              <p>
                <span className="text-muted-foreground">유형:</span>{" "}
                {slotTypeLabels[slotToCancel.slotType as SlotType]}
              </p>
              <p>
                <span className="text-muted-foreground">날짜:</span>{" "}
                {format(parseISO(slotToCancel.date), "yyyy년 M월 d일", { locale: ko })}
              </p>
              {slotToCancel.pid && (
                <p>
                  <span className="text-muted-foreground">프로젝트:</span>{" "}
                  {slotToCancel.pid}
                </p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCancelConfirmOpen(false)}
              data-testid="button-cancel-cancel"
            >
              닫기
            </Button>
            <Button
              variant="destructive"
              onClick={() => slotToCancel && cancelReservationMutation.mutate(slotToCancel.id)}
              disabled={cancelReservationMutation.isPending}
              data-testid="button-confirm-cancel"
            >
              {cancelReservationMutation.isPending ? "취소 중..." : "예약 취소"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>슬롯 수정</DialogTitle>
            <DialogDescription>
              슬롯 유형과 날짜를 변경할 수 있습니다.
            </DialogDescription>
          </DialogHeader>
          {slotToEdit && (
            <div className="py-4 space-y-4">
              <div className="space-y-2">
                <Label>프로젝트</Label>
                <p className="text-sm font-medium">{slotToEdit.pid || "-"}</p>
              </div>
              <div className="space-y-2">
                <Label>슬롯 유형</Label>
                <Select value={editSlotType} onValueChange={(v) => setEditSlotType(v as SlotType)}>
                  <SelectTrigger data-testid="select-edit-slot-type">
                    <SelectValue placeholder="슬롯 유형 선택" />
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
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !editDate && "text-muted-foreground"
                      )}
                      data-testid="button-edit-date"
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
                        if (!editSlotType) return false;
                        const dayOfWeek = date.getDay();
                        const policy = getSlotPolicy(editSlotType as SlotType, dayOfWeek);
                        return policy === 0;
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditDialogOpen(false)}
              data-testid="button-cancel-edit"
            >
              취소
            </Button>
            <Button
              onClick={handleEditSave}
              disabled={updateSlotMutation.isPending || !editSlotType || !editDate}
              data-testid="button-confirm-edit"
            >
              {updateSlotMutation.isPending ? "저장 중..." : "저장"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
