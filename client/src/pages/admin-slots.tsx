import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { format, startOfMonth, endOfMonth, addMonths, subMonths } from "date-fns";
import { ko } from "date-fns/locale";
import { Settings, ChevronLeft, ChevronRight, Trash2, Pencil, X, CalendarIcon, ExternalLink, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import { slotTypeLabels, slotTypes, categoryLabels, categories, type PromoSlot, type SlotType, getSlotPolicy, type Category, type Requester, type Manager } from "@shared/schema";

type FilterType = "all" | "reserved" | "available";

export default function AdminSlotsPage() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [filterType, setFilterType] = useState<FilterType>("reserved");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<Category | "">("");
  const [slotTypeFilter, setSlotTypeFilter] = useState<SlotType | "">("");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [slotToDelete, setSlotToDelete] = useState<PromoSlot | null>(null);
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

  const deleteSlotMutation = useMutation({
    mutationFn: async (slotId: string) => {
      return apiRequest("DELETE", `/api/slots/${slotId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ predicate: (query) => 
        typeof query.queryKey[0] === 'string' && query.queryKey[0].startsWith('/api/slots')
      });
      setDeleteConfirmOpen(false);
      setSlotToDelete(null);
      toast({
        title: "삭제 완료",
        description: "슬롯이 삭제되었습니다.",
      });
    },
    onError: () => {
      toast({
        title: "삭제 실패",
        description: "슬롯 삭제에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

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
    setEditSlotType(slot.slotType);
    setEditDate(new Date(slot.date));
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

  const getRemainingSlots = (slotType: SlotType, date: Date): number => {
    const dateStr = format(date, "yyyy-MM-dd");
    const dayOfWeek = date.getDay();
    const policy = getSlotPolicy(slotType, dayOfWeek);
    const reserved = slots?.filter(
      s => s.date === dateStr && s.slotType === slotType && !s.isAdditional
    ).length || 0;
    return Math.max(0, policy - reserved);
  };

  // Filter slots
  const filteredSlots = slots?.filter(slot => {
    // Status filter
    if (filterType === "reserved" && slot.status !== "reserved") return false;
    if (filterType === "available" && slot.status !== "available") return false;
    
    // Project name search
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesPid = slot.pid?.toLowerCase().includes(query);
      if (!matchesPid) return false;
    }
    
    // Category filter
    if (categoryFilter && slot.category !== categoryFilter) return false;
    
    // Slot type filter
    if (slotTypeFilter && slot.slotType !== slotTypeFilter) return false;
    
    return true;
  });

  const groupedSlots = filteredSlots?.reduce((acc, slot) => {
    const key = slot.date;
    if (!acc[key]) {
      acc[key] = [];
    }
    acc[key].push(slot);
    return acc;
  }, {} as Record<string, PromoSlot[]>) || {};

  const sortedDates = Object.keys(groupedSlots).sort();

  const reservedCount = slots?.filter(s => s.status === "reserved").length || 0;
  const availableCount = slots?.filter(s => s.status === "available").length || 0;
  const totalCount = slots?.length || 0;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Settings className="h-6 w-6" />
            슬롯 관리
          </h1>
          <p className="text-muted-foreground">
            예약된 슬롯을 조회, 수정, 취소할 수 있습니다.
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
          <span className="text-sm font-medium min-w-[100px] text-center">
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

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <Tabs value={filterType} onValueChange={(v) => setFilterType(v as FilterType)}>
          <TabsList>
            <TabsTrigger value="all" data-testid="tab-filter-all">
              전체 ({totalCount})
            </TabsTrigger>
            <TabsTrigger value="reserved" data-testid="tab-filter-reserved">
              예약됨 ({reservedCount})
            </TabsTrigger>
            <TabsTrigger value="available" data-testid="tab-filter-available">
              예약가능 ({availableCount})
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-[300px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="프로젝트명 검색..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-project"
          />
        </div>
        <Select value={slotTypeFilter || "__all__"} onValueChange={(v) => setSlotTypeFilter(v === "__all__" ? "" : v as SlotType)}>
          <SelectTrigger className="w-[160px]" data-testid="select-slot-type-filter">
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
        <Select value={categoryFilter || "__all__"} onValueChange={(v) => setCategoryFilter(v === "__all__" ? "" : v as Category)}>
          <SelectTrigger className="w-[180px]" data-testid="select-category-filter">
            <SelectValue placeholder="카테고리" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">전체 카테고리</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat} value={cat}>
                {categoryLabels[cat]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {(searchQuery || categoryFilter || slotTypeFilter) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchQuery("");
              setCategoryFilter("");
              setSlotTypeFilter("");
            }}
            data-testid="button-clear-filters"
          >
            필터 초기화
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>슬롯 목록</CardTitle>
          <CardDescription>
            {format(currentMonth, "yyyy년 M월", { locale: ko })}의 {filterType === "all" ? "전체" : filterType === "reserved" ? "예약된" : "예약 가능한"} 슬롯 목록입니다.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : sortedDates.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              {filterType === "reserved" ? "예약된 슬롯이 없습니다." : 
               filterType === "available" ? "예약 가능한 슬롯이 없습니다." : 
               "이 달에 생성된 슬롯이 없습니다."}
            </div>
          ) : (
            <ScrollArea className="h-[600px]">
              <div className="space-y-6 pr-4">
                {sortedDates.map((date) => (
                  <div key={date}>
                    <h3 className="font-semibold mb-3 sticky top-0 bg-card py-1 z-10">
                      {format(new Date(date), "M월 d일 (E)", { locale: ko })}
                    </h3>
                    <div className="space-y-3">
                      {groupedSlots[date]
                        .sort((a, b) => {
                          if (a.status !== b.status) {
                            return a.status === "reserved" ? -1 : 1;
                          }
                          return a.slotType.localeCompare(b.slotType) || a.slotNumber - b.slotNumber;
                        })
                        .map((slot) => (
                        <div 
                          key={slot.id} 
                          className="border rounded-md p-4"
                          data-testid={`admin-slot-row-${slot.id}`}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 space-y-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-semibold">{slotTypeLabels[slot.slotType]}</span>
                                <span className="text-muted-foreground">#{slot.slotNumber}</span>
                                <Badge variant={slot.isAdditional ? "outline" : "secondary"} className="text-xs">
                                  {slot.isAdditional ? "추가" : "기본"}
                                </Badge>
                                <Badge variant={slot.status === "available" ? "default" : "secondary"}>
                                  {slot.status === "available" ? "예약가능" : "예약됨"}
                                </Badge>
                              </div>
                              
                              {slot.status === "reserved" && (
                                <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm mt-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-muted-foreground">프로젝트:</span>
                                    <span className="font-medium">{slot.pid || "-"}</span>
                                    {slot.projectLink && (
                                      <a 
                                        href={slot.projectLink} 
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className="text-primary hover:underline"
                                        data-testid={`link-project-${slot.id}`}
                                      >
                                        <ExternalLink className="h-3 w-3" />
                                      </a>
                                    )}
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">카테고리:</span>{" "}
                                    <span>{slot.category ? categoryLabels[slot.category as Category] : "-"}</span>
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">요청자:</span>{" "}
                                    <span>{getRequesterName(slot.requesterId)}</span>
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">담당자:</span>{" "}
                                    <span>{getManagerName(slot.managerId)}</span>
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">요금제:</span>{" "}
                                    <span>{slot.pricingPlan || "-"}</span>
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">아웃리치:</span>{" "}
                                    <span>{slot.outreachPackage || "-"}</span>
                                  </div>
                                </div>
                              )}
                            </div>
                            
                            <div className="flex items-center gap-1">
                              {slot.status === "reserved" && (
                                <>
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
                                    data-testid={`button-cancel-reservation-${slot.id}`}
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </>
                              )}
                              {slot.status === "available" && slot.isAdditional && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => {
                                    setSlotToDelete(slot);
                                    setDeleteConfirmOpen(true);
                                  }}
                                  data-testid={`button-delete-slot-${slot.id}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>슬롯 삭제</DialogTitle>
            <DialogDescription>
              이 추가 슬롯을 삭제하시겠습니까? 이 작업은 취소할 수 없습니다.
            </DialogDescription>
          </DialogHeader>
          {slotToDelete && (
            <div className="py-4 space-y-2">
              <p>
                <span className="text-muted-foreground">유형:</span>{" "}
                {slotTypeLabels[slotToDelete.slotType]}
              </p>
              <p>
                <span className="text-muted-foreground">날짜:</span>{" "}
                {format(new Date(slotToDelete.date), "yyyy년 M월 d일", { locale: ko })}
              </p>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteConfirmOpen(false)}
              data-testid="button-cancel-delete"
            >
              취소
            </Button>
            <Button
              variant="destructive"
              onClick={() => slotToDelete && deleteSlotMutation.mutate(slotToDelete.id)}
              disabled={deleteSlotMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteSlotMutation.isPending ? "삭제 중..." : "삭제"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Reservation Dialog */}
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
                {slotTypeLabels[slotToCancel.slotType]}
              </p>
              <p>
                <span className="text-muted-foreground">날짜:</span>{" "}
                {format(new Date(slotToCancel.date), "yyyy년 M월 d일", { locale: ko })}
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

      {/* Edit Slot Dialog */}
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
                    {editSlotType && editDate && (
                      <div className="p-3 border-t text-sm text-muted-foreground">
                        잔여 구좌: {getRemainingSlots(editSlotType as SlotType, editDate)}개
                      </div>
                    )}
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
