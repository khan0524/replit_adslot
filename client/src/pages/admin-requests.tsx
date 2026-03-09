import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { format, getDay, isBefore, startOfDay, addDays, startOfMonth, endOfMonth, addMonths, parseISO } from "date-fns";
import { ko } from "date-fns/locale";
import { ClipboardList, CheckCircle, XCircle, Clock, Pencil, CalendarIcon, AlertTriangle, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { slotTypeLabels, slotTypes, getSlotPolicy, categoryLabels, type AdditionalSlotRequest, type SlotChangeRequest, type SlotType, type PromoSlot, type Category } from "@shared/schema";
import { cn, sanitizeUrl } from "@/lib/utils";

export default function AdminRequestsPage() {
  const { toast } = useToast();
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState<AdditionalSlotRequest | null>(null);
  const [editSlotType, setEditSlotType] = useState<SlotType | "">("");
  const [editDate, setEditDate] = useState<Date | undefined>(undefined);

  const bookableStart = startOfDay(addDays(new Date(), 1));

  const [slotsDateRange] = useState(() => {
    const today = new Date();
    const startDate = format(startOfMonth(today), "yyyy-MM-dd");
    const endDate = format(endOfMonth(addMonths(today, 3)), "yyyy-MM-dd");
    return { startDate, endDate };
  });

  const { data: requests, isLoading } = useQuery<AdditionalSlotRequest[]>({
    queryKey: ["/api/additional-requests/all"],
  });

  const { data: slots } = useQuery<PromoSlot[]>({
    queryKey: [`/api/slots?startDate=${slotsDateRange.startDate}&endDate=${slotsDateRange.endDate}`],
  });

  const getAvailableSlotCount = (slotType: SlotType | "", date: Date): number => {
    if (!slots || !slotType) return 0;
    const dateStr = format(date, "yyyy-MM-dd");
    return slots.filter(s => s.date === dateStr && s.slotType === slotType && s.status === "available").length;
  };

  const getExistingReservations = (pid: string | null): PromoSlot[] => {
    if (!slots || !pid) return [];
    return slots.filter(s => s.status === "reserved" && s.pid === pid);
  };

  const getCategoryConflicts = (request: AdditionalSlotRequest): PromoSlot[] => {
    if (!slots || !request.category) return [];
    const dateStr = request.requestedDate;
    return slots.filter(s => 
      s.date === dateStr && 
      s.slotType === request.slotType && 
      s.status === "reserved" && 
      s.category === request.category &&
      s.pid !== request.pid
    );
  };

  const approveMutation = useMutation({
    mutationFn: async (requestId: string) => {
      return apiRequest("POST", `/api/additional-requests/${requestId}/approve`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/additional-requests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/additional-requests/all"] });
      queryClient.invalidateQueries({ predicate: (query) =>
        typeof query.queryKey[0] === 'string' && query.queryKey[0].startsWith('/api/slots')
      });
      toast({
        title: "승인 완료",
        description: "추가구좌 신청이 승인되었고, 슬롯이 생성되었습니다.",
      });
    },
    onError: () => {
      toast({
        title: "승인 실패",
        description: "추가구좌 승인에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (requestId: string) => {
      return apiRequest("POST", `/api/additional-requests/${requestId}/reject`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/additional-requests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/additional-requests/all"] });
      toast({
        title: "거절 완료",
        description: "추가구좌 신청이 거절되었습니다.",
      });
    },
    onError: () => {
      toast({
        title: "거절 실패",
        description: "추가구좌 거절에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const editMutation = useMutation({
    mutationFn: async ({ id, slotType, requestedDate }: { id: string; slotType: SlotType; requestedDate: string }) => {
      return apiRequest("PATCH", `/api/additional-requests/${id}`, { slotType, requestedDate });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/additional-requests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/additional-requests/all"] });
      setEditDialogOpen(false);
      setEditingRequest(null);
      toast({
        title: "수정 완료",
        description: "추가구좌 신청이 수정되었습니다.",
      });
    },
    onError: () => {
      toast({
        title: "수정 실패",
        description: "추가구좌 수정에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const { data: changeRequests, isLoading: changeRequestsLoading } = useQuery<SlotChangeRequest[]>({
    queryKey: ["/api/slot-change-requests/all"],
  });

  const approveChangeMutation = useMutation({
    mutationFn: async (requestId: string) => {
      return apiRequest("POST", `/api/slot-change-requests/${requestId}/approve`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/slot-change-requests/all"] });
      queryClient.invalidateQueries({
        predicate: (q) => typeof q.queryKey[0] === "string" && q.queryKey[0].startsWith("/api/slots"),
      });
      toast({ title: "승인 완료", description: "날짜 변경이 반영되었습니다." });
    },
    onError: () => {
      toast({ title: "승인 실패", description: "승인 처리에 실패했습니다.", variant: "destructive" });
    },
  });

  const rejectChangeMutation = useMutation({
    mutationFn: async (requestId: string) => {
      return apiRequest("POST", `/api/slot-change-requests/${requestId}/reject`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/slot-change-requests/all"] });
      toast({ title: "거절 완료", description: "날짜 변경 요청이 거절되었습니다." });
    },
    onError: () => {
      toast({ title: "거절 실패", description: "거절 처리에 실패했습니다.", variant: "destructive" });
    },
  });

  const handleOpenEditDialog = (request: AdditionalSlotRequest) => {
    setEditingRequest(request);
    setEditSlotType(request.slotType as SlotType);
    setEditDate(parseISO(request.requestedDate));
    setEditDialogOpen(true);
  };

  const handleSaveEdit = () => {
    if (!editingRequest || !editSlotType || !editDate) return;
    editMutation.mutate({
      id: editingRequest.id,
      slotType: editSlotType,
      requestedDate: format(editDate, "yyyy-MM-dd"),
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return (
          <Badge variant="outline" className="gap-1">
            <Clock className="h-3 w-3" />
            대기중
          </Badge>
        );
      case "approved":
        return (
          <Badge variant="default" className="gap-1 bg-green-500">
            <CheckCircle className="h-3 w-3" />
            승인됨
          </Badge>
        );
      case "rejected":
        return (
          <Badge variant="destructive" className="gap-1">
            <XCircle className="h-3 w-3" />
            거절됨
          </Badge>
        );
      default:
        return null;
    }
  };

  const pendingRequests = requests?.filter((r) => r.status === "pending") || [];
  const processedRequests = requests?.filter((r) => r.status !== "pending") || [];
  const pendingChangeRequests = changeRequests?.filter((r) => r.status === "pending") || [];
  const processedChangeRequests = changeRequests?.filter((r) => r.status !== "pending") || [];

  const renderChangeRequestCard = (request: SlotChangeRequest) => {
    const slotTypeLabel = (request.slotType as SlotType) in slotTypeLabels
      ? slotTypeLabels[request.slotType as SlotType]
      : request.slotType;

    return (
      <Card key={request.id} className="hover-elevate" data-testid={`change-request-card-${request.id}`}>
        <CardContent className="p-4">
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-muted-foreground" />
                  <span className="font-semibold text-lg">
                    {request.pid || "프로젝트 미지정"}
                  </span>
                  {getStatusBadge(request.status)}
                </div>
                {request.campaignName && (
                  <p className="text-sm text-muted-foreground">{request.campaignName}</p>
                )}
                <p className="text-sm">
                  <span className="text-muted-foreground">구좌:</span> {slotTypeLabel}
                </p>
                <p className="text-sm">
                  <span className="text-muted-foreground">현재 날짜:</span>{" "}
                  {format(parseISO(request.originalDate), "yyyy년 M월 d일 (E)", { locale: ko })}
                </p>
                <p className="text-sm font-medium">
                  <span className="text-muted-foreground font-normal">희망 날짜:</span>{" "}
                  {format(parseISO(request.desiredDate), "yyyy년 M월 d일 (E)", { locale: ko })}
                </p>
                {request.reason && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">사유:</span> {request.reason}
                  </p>
                )}
              </div>
              <div className="text-right text-sm text-muted-foreground">
                <p>신청자: {request.requestedBy}</p>
                <p>{format(parseISO(request.createdAt), "yyyy.MM.dd HH:mm")}</p>
              </div>
            </div>

            {request.status === "pending" && (
              <div className="flex gap-2 justify-end">
                <Button
                  variant="outline"
                  onClick={() => rejectChangeMutation.mutate(request.id)}
                  disabled={rejectChangeMutation.isPending}
                  data-testid={`button-reject-change-${request.id}`}
                >
                  거절
                </Button>
                <Button
                  onClick={() => approveChangeMutation.mutate(request.id)}
                  disabled={approveChangeMutation.isPending}
                  data-testid={`button-approve-change-${request.id}`}
                >
                  승인 및 날짜 변경
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  const renderRequestCard = (request: AdditionalSlotRequest) => {
    const existingReservations = getExistingReservations(request.pid);
    const categoryConflicts = getCategoryConflicts(request);
    const slotTypeLabel = (request.slotType as SlotType) in slotTypeLabels 
      ? slotTypeLabels[request.slotType as SlotType] 
      : request.slotType;
    const categoryLabel = request.category && (request.category as Category) in categoryLabels
      ? categoryLabels[request.category as Category]
      : request.category;

    return (
      <Card key={request.id} className="hover-elevate" data-testid={`admin-request-card-${request.id}`}>
        <CardContent className="p-4">
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-lg">
                    {request.pid || "프로젝트 미지정"}
                  </span>
                  {getStatusBadge(request.status)}
                </div>
                {request.projectLink && (
                  <p className="text-sm">
                    <a 
                      href={sanitizeUrl(request.projectLink)}
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                      data-testid={`link-request-project-${request.id}`}
                    >
                      {request.projectLink}
                    </a>
                  </p>
                )}
                {categoryLabel && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">카테고리:</span>{" "}
                    {categoryLabel}
                  </p>
                )}
                <p className="text-sm">
                  <span className="text-muted-foreground">구좌:</span>{" "}
                  {slotTypeLabel}
                </p>
                <p className="text-sm">
                  <span className="text-muted-foreground">희망일:</span>{" "}
                  {format(parseISO(request.requestedDate), "yyyy년 M월 d일 (E)", { locale: ko })}
                </p>
                {request.reason && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">사유:</span> {request.reason}
                  </p>
                )}
              </div>
              <div className="text-right text-sm text-muted-foreground">
                <p>신청자: {request.requestedBy}</p>
                <p>{format(parseISO(request.createdAt), "yyyy.MM.dd HH:mm")}</p>
              </div>
            </div>

            {categoryConflicts.length > 0 && request.status === "pending" && (
              <div 
                className="bg-orange-50 dark:bg-orange-950 border border-orange-200 dark:border-orange-800 rounded-md p-3"
                data-testid={`warning-category-conflict-${request.id}`}
              >
                <p className="text-sm font-medium text-orange-700 dark:text-orange-300 flex items-center gap-1">
                  <AlertTriangle className="h-4 w-4" />
                  카테고리 중복 경고
                </p>
                <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">
                  동일 날짜/구좌에 같은 카테고리({categoryLabel}) 프로젝트가 예약되어 있습니다:
                </p>
                <ul className="text-xs text-orange-600 dark:text-orange-400 mt-1 list-disc list-inside">
                  {categoryConflicts.map(slot => (
                    <li key={slot.id} data-testid={`conflict-slot-${slot.id}`}>{slot.pid}</li>
                  ))}
                </ul>
              </div>
            )}

            {existingReservations.length > 0 && request.status === "pending" && (
              <div 
                className="bg-muted/50 rounded-md p-3"
                data-testid={`existing-reservations-${request.id}`}
              >
                <p className="text-sm font-medium text-muted-foreground mb-2">
                  기존 예약 ({existingReservations.length}건)
                </p>
                <div className="flex flex-wrap gap-2">
                  {existingReservations.map(slot => {
                    const existingSlotLabel = (slot.slotType as SlotType) in slotTypeLabels
                      ? slotTypeLabels[slot.slotType as SlotType]
                      : slot.slotType;
                    return (
                      <Badge 
                        key={slot.id} 
                        variant="secondary" 
                        className="text-xs"
                        data-testid={`existing-slot-${slot.id}`}
                      >
                        {existingSlotLabel} - {format(parseISO(slot.date), "M/d (E)", { locale: ko })}
                      </Badge>
                    );
                  })}
                </div>
              </div>
            )}

            {request.status === "pending" && (
              <div className="flex gap-2 justify-end">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleOpenEditDialog(request)}
                  data-testid={`button-edit-${request.id}`}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  onClick={() => rejectMutation.mutate(request.id)}
                  disabled={rejectMutation.isPending}
                  data-testid={`button-reject-${request.id}`}
                >
                  거절
                </Button>
                <Button
                  onClick={() => approveMutation.mutate(request.id)}
                  disabled={approveMutation.isPending}
                  data-testid={`button-approve-${request.id}`}
                >
                  승인 및 슬롯 생성
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ClipboardList className="h-6 w-6" />
          요청 관리
        </h1>
        <p className="text-muted-foreground">
          팀에서 신청한 추가구좌 및 날짜 변경 요청을 검토하고 승인/거절할 수 있습니다.
        </p>
      </div>

      <Tabs defaultValue="additional-pending" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="additional-pending" data-testid="tab-pending">
            추가구좌 대기 ({pendingRequests.length})
          </TabsTrigger>
          <TabsTrigger value="additional-processed" data-testid="tab-processed">
            추가구좌 처리됨 ({processedRequests.length})
          </TabsTrigger>
          <TabsTrigger value="change-pending" data-testid="tab-change-pending">
            날짜변경 대기 ({pendingChangeRequests.length})
          </TabsTrigger>
          <TabsTrigger value="change-processed" data-testid="tab-change-processed">
            날짜변경 처리됨 ({processedChangeRequests.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="additional-pending" className="mt-4">
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-32 w-full" />
              ))}
            </div>
          ) : pendingRequests.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                처리 대기 중인 추가구좌 신청이 없습니다.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {pendingRequests.map(renderRequestCard)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="additional-processed" className="mt-4">
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          ) : processedRequests.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                처리된 추가구좌 신청이 없습니다.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {processedRequests.map(renderRequestCard)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="change-pending" className="mt-4">
          {changeRequestsLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          ) : pendingChangeRequests.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                처리 대기 중인 날짜 변경 요청이 없습니다.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {pendingChangeRequests.map(renderChangeRequestCard)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="change-processed" className="mt-4">
          {changeRequestsLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          ) : processedChangeRequests.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                처리된 날짜 변경 요청이 없습니다.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {processedChangeRequests.map(renderChangeRequestCard)}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>추가구좌 신청 수정</DialogTitle>
            <DialogDescription>
              구좌 타입과 희망일을 변경할 수 있습니다.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>구좌 타입</Label>
              <Select
                value={editSlotType}
                onValueChange={(v) => {
                  setEditSlotType(v as SlotType);
                  setEditDate(undefined);
                }}
              >
                <SelectTrigger data-testid="select-edit-slot-type">
                  <SelectValue placeholder="구좌 타입 선택" />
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
              <Label>희망일</Label>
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
                    <span className="flex items-center gap-2">
                      {editDate ? format(editDate, "yyyy년 M월 d일 (E)", { locale: ko }) : "날짜 선택"}
                      {editDate && editSlotType && (
                        <span className={cn(
                          "text-xs",
                          getAvailableSlotCount(editSlotType, editDate) > 0 
                            ? "text-green-600 dark:text-green-400" 
                            : "text-orange-600 dark:text-orange-400"
                        )}>
                          {getAvailableSlotCount(editSlotType, editDate) > 0 
                            ? `(잔여 ${getAvailableSlotCount(editSlotType, editDate)}개)` 
                            : "(구좌 없음)"}
                        </span>
                      )}
                    </span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={editDate}
                    onSelect={setEditDate}
                    disabled={(date) => {
                      if (isBefore(date, bookableStart)) return true;
                      if (editSlotType) {
                        const dayOfWeek = getDay(date);
                        return getSlotPolicy(editSlotType, dayOfWeek) === 0;
                      }
                      return false;
                    }}
                    initialFocus
                    components={{
                      DayContent: ({ date }) => {
                        const count = editSlotType ? getAvailableSlotCount(editSlotType, date) : -1;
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
                      },
                    }}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              취소
            </Button>
            <Button
              onClick={handleSaveEdit}
              disabled={!editSlotType || !editDate || editMutation.isPending}
              data-testid="button-save-edit"
            >
              {editMutation.isPending ? "저장 중..." : "저장"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
