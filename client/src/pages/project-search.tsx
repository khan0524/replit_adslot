import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { format, parseISO, getDay } from "date-fns";
import { ko } from "date-fns/locale";
import { Search, Copy, Check, X, Edit2, Calendar as CalendarIcon, Plus, FolderOpen, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { cn, sanitizeUrl } from "@/lib/utils";
import {
  PromoSlot,
  AdditionalSlotRequest,
  SlotChangeRequest,
  slotTypeLabels,
  categoryLabels,
  slotTypes,
  SlotType,
  Category,
  getSlotPolicy,
} from "@shared/schema";

interface ProjectGroup {
  projectName: string;
  projectLink?: string;
  category?: string;
  slots: PromoSlot[];
  requests: AdditionalSlotRequest[];
}

export default function ProjectSearchPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [searchedProject, setSearchedProject] = useState("");
  const [copiedProject, setCopiedProject] = useState<string | null>(null);
  const [editingSlot, setEditingSlot] = useState<PromoSlot | null>(null);
  const [editSlotType, setEditSlotType] = useState<SlotType | "">("");
  const [editDate, setEditDate] = useState<Date | undefined>(undefined);
  const [editingRequest, setEditingRequest] = useState<AdditionalSlotRequest | null>(null);
  const [editRequestSlotType, setEditRequestSlotType] = useState<SlotType | "">("");
  const [editRequestDate, setEditRequestDate] = useState<Date | undefined>(undefined);
  const [changeDateSlot, setChangeDateSlot] = useState<PromoSlot | null>(null);
  const [changeDesiredDate, setChangeDesiredDate] = useState<Date | undefined>(undefined);
  const [changeReason, setChangeReason] = useState("");
  const [changeRequestedBy, setChangeRequestedBy] = useState("");
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const { data: projectSlots, isLoading: slotsLoading } = useQuery<PromoSlot[]>({
    queryKey: [`/api/slots/by-project?projectName=${encodeURIComponent(searchedProject)}`],
    enabled: !!searchedProject,
  });

  const { data: allRequests, isLoading: requestsLoading } = useQuery<AdditionalSlotRequest[]>({
    queryKey: ["/api/additional-requests"],
  });

  const cancelMutation = useMutation({
    mutationFn: async (slotId: string) => {
      return apiRequest("POST", `/api/slots/${slotId}/cancel`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ predicate: (query) => 
        typeof query.queryKey[0] === 'string' && query.queryKey[0].startsWith('/api/slots')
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
      queryClient.invalidateQueries({ predicate: (query) => 
        typeof query.queryKey[0] === 'string' && query.queryKey[0].startsWith('/api/slots')
      });
      setEditingSlot(null);
      toast({ title: "수정 완료", description: "예약이 수정되었습니다." });
    },
    onError: () => {
      toast({ title: "수정 실패", description: "예약 수정에 실패했습니다.", variant: "destructive" });
    },
  });

  const cancelRequestMutation = useMutation({
    mutationFn: async (requestId: string) => {
      return apiRequest("DELETE", `/api/additional-requests/${requestId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/additional-requests"] });
      toast({ title: "취소 완료", description: "추가구좌 신청이 취소되었습니다." });
    },
    onError: () => {
      toast({ title: "취소 실패", description: "신청 취소에 실패했습니다.", variant: "destructive" });
    },
  });

  const updateRequestMutation = useMutation({
    mutationFn: async ({ requestId, slotType, requestedDate }: { requestId: string; slotType: SlotType; requestedDate: string }) => {
      return apiRequest("PATCH", `/api/additional-requests/${requestId}`, { slotType, requestedDate });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/additional-requests"] });
      setEditingRequest(null);
      toast({ title: "수정 완료", description: "추가구좌 신청이 수정되었습니다." });
    },
    onError: () => {
      toast({ title: "수정 실패", description: "신청 수정에 실패했습니다.", variant: "destructive" });
    },
  });

  const createChangeRequestMutation = useMutation({
    mutationFn: async (data: {
      slotId: string;
      slotType: SlotType;
      originalDate: string;
      desiredDate: string;
      reason: string;
      requestedBy: string;
      pid?: string;
      campaignName?: string;
    }) => {
      return apiRequest("POST", "/api/slot-change-requests", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/slot-change-requests/all"] });
      setChangeDateSlot(null);
      setChangeDesiredDate(undefined);
      setChangeReason("");
      setChangeRequestedBy("");
      toast({ title: "요청 완료", description: "날짜 변경 요청이 제출되었습니다." });
    },
    onError: () => {
      toast({ title: "요청 실패", description: "날짜 변경 요청에 실패했습니다.", variant: "destructive" });
    },
  });

  const handleSearch = () => {
    if (!searchTerm.trim()) return;
    setSearchedProject(searchTerm.trim());
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const filteredSlots = projectSlots || [];
  const filteredRequests = allRequests?.filter(
    (req) => req.pid?.toLowerCase().includes(searchedProject.toLowerCase())
  ) || [];

  const projectGroups = useMemo(() => {
    const groups = new Map<string, ProjectGroup>();
    
    filteredSlots.forEach((slot) => {
      const projectName = slot.pid || "";
      if (!groups.has(projectName)) {
        groups.set(projectName, {
          projectName,
          projectLink: slot.projectLink || undefined,
          category: slot.category || undefined,
          slots: [],
          requests: [],
        });
      }
      groups.get(projectName)!.slots.push(slot);
    });

    filteredRequests.forEach((req) => {
      const projectName = req.pid || "";
      if (!groups.has(projectName)) {
        groups.set(projectName, {
          projectName,
          projectLink: req.projectLink || undefined,
          category: req.category || undefined,
          slots: [],
          requests: [],
        });
      }
      groups.get(projectName)!.requests.push(req);
    });

    return Array.from(groups.values()).sort((a, b) => a.projectName.localeCompare(b.projectName));
  }, [filteredSlots, filteredRequests]);

  const handleCopyProject = (group: ProjectGroup) => {
    let copyText = `[프로젝트: ${group.projectName}]\n`;
    if (group.projectLink) copyText += `링크: ${group.projectLink}\n`;
    if (group.category) copyText += `카테고리: ${categoryLabels[group.category as Category] || group.category}\n`;
    copyText += "\n";

    if (group.slots.length > 0) {
      copyText += "[예약된 구좌]\n";
      group.slots.forEach((slot) => {
        const dateStr = format(parseISO(slot.date), "yyyy년 M월 d일 (E)", { locale: ko });
        copyText += `- ${slotTypeLabels[slot.slotType as SlotType] || slot.slotType} | ${dateStr}\n`;
      });
      copyText += "\n";
    }

    if (group.requests.length > 0) {
      copyText += "[추가구좌 신청 내역]\n";
      group.requests.forEach((req) => {
        const status = req.status === "pending" ? "대기중" : req.status === "approved" ? "승인" : "거절";
        const dateStr = req.requestedDate
          ? format(parseISO(req.requestedDate), "yyyy년 M월 d일", { locale: ko })
          : "-";
        copyText += `- ${slotTypeLabels[req.slotType as SlotType] || req.slotType} | ${dateStr} | ${status}\n`;
      });
    }

    navigator.clipboard.writeText(copyText);
    setCopiedProject(group.projectName);
    setTimeout(() => setCopiedProject(null), 2000);
    toast({ title: "복사 완료", description: "클립보드에 복사되었습니다." });
  };

  const handleEditSlot = (slot: PromoSlot) => {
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

  const handleEditRequest = (request: AdditionalSlotRequest) => {
    setEditingRequest(request);
    setEditRequestSlotType(request.slotType as SlotType);
    setEditRequestDate(parseISO(request.requestedDate));
  };

  const handleSaveRequestEdit = () => {
    if (!editingRequest || !editRequestSlotType || !editRequestDate) return;
    updateRequestMutation.mutate({
      requestId: editingRequest.id,
      slotType: editRequestSlotType as SlotType,
      requestedDate: format(editRequestDate, "yyyy-MM-dd"),
    });
  };

  const handleOpenChangeDate = (slot: PromoSlot) => {
    setChangeDateSlot(slot);
    setChangeDesiredDate(undefined);
    setChangeReason("");
    setChangeRequestedBy("");
  };

  const handleSubmitChangeRequest = () => {
    if (!changeDateSlot || !changeDesiredDate || !changeRequestedBy.trim()) return;
    createChangeRequestMutation.mutate({
      slotId: changeDateSlot.id,
      slotType: changeDateSlot.slotType as SlotType,
      originalDate: changeDateSlot.date,
      desiredDate: format(changeDesiredDate, "yyyy-MM-dd"),
      reason: changeReason,
      requestedBy: changeRequestedBy.trim(),
      pid: changeDateSlot.pid || undefined,
      campaignName: changeDateSlot.campaignName || undefined,
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary">대기중</Badge>;
      case "approved":
        return <Badge className="bg-green-600 text-white">승인</Badge>;
      case "rejected":
        return <Badge variant="destructive">거절</Badge>;
      default:
        return null;
    }
  };

  const isLoading = slotsLoading || requestsLoading;

  return (
    <div className="container mx-auto py-6 space-y-6 max-w-4xl">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">프로젝트 검색</h1>
        <p className="text-muted-foreground">프로젝트 이름으로 예약된 구좌와 신청 내역을 조회하고 관리합니다.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">프로젝트 검색</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input
              placeholder="프로젝트 이름 입력"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={handleKeyDown}
              data-testid="input-project-search"
            />
            <Button onClick={handleSearch} data-testid="button-search">
              <Search className="h-4 w-4 mr-2" />
              검색
            </Button>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : searchedProject ? (
        <>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <h2 className="text-lg font-semibold">
              "{searchedProject}" 검색 결과
              {projectGroups.length > 0 && (
                <span className="text-muted-foreground font-normal ml-2">
                  ({projectGroups.length}개 프로젝트)
                </span>
              )}
            </h2>
          </div>

          {projectGroups.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                검색 결과가 없습니다.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              {projectGroups.map((group) => (
                <Card key={group.projectName} data-testid={`project-group-${group.projectName}`}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                      <div className="space-y-1">
                        <CardTitle className="flex items-center gap-2">
                          <FolderOpen className="h-5 w-5 text-primary" />
                          {group.projectName}
                        </CardTitle>
                        {group.projectLink && (
                          <a 
                            href={sanitizeUrl(group.projectLink)}
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-sm text-primary hover:underline"
                            data-testid={`link-project-${group.projectName}`}
                          >
                            {group.projectLink}
                          </a>
                        )}
                        {group.category && (
                          <p className="text-sm text-muted-foreground">
                            카테고리: {categoryLabels[group.category as Category] || group.category}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => {
                            const params = new URLSearchParams();
                            params.set("project", group.projectName);
                            if (group.projectLink) params.set("link", group.projectLink);
                            if (group.category) params.set("category", group.category);
                            const slotWithDates = group.slots.find(s => s.scheduledOpenDate || s.fundingStartDate);
                            const requestWithDates = group.requests.find(r => r.scheduledOpenDate || r.fundingStartDate);
                            const comingSoon = slotWithDates?.scheduledOpenDate || requestWithDates?.scheduledOpenDate;
                            const fundingStart = slotWithDates?.fundingStartDate || requestWithDates?.fundingStartDate;
                            const fundingEnd = slotWithDates?.fundingEndDate || requestWithDates?.fundingEndDate;
                            if (comingSoon) params.set("comingSoon", comingSoon);
                            if (fundingStart) params.set("fundingStart", fundingStart);
                            if (fundingEnd) params.set("fundingEnd", fundingEnd);
                            navigate(`/smart-booking?${params.toString()}`);
                          }}
                          data-testid={`button-add-reservation-${group.projectName}`}
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          추가 예약
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleCopyProject(group)}
                          data-testid={`button-copy-${group.projectName}`}
                        >
                          {copiedProject === group.projectName ? (
                            <>
                              <Check className="h-4 w-4 mr-1" />
                              복사됨
                            </>
                          ) : (
                            <>
                              <Copy className="h-4 w-4 mr-1" />
                              복사
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {group.slots.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-sm font-medium text-muted-foreground">
                          예약된 구좌 ({group.slots.length})
                        </h4>
                        <div className="space-y-2">
                          {group.slots.map((slot) => (
                            <div
                              key={slot.id}
                              className="flex items-center justify-between gap-4 p-3 bg-muted/50 rounded-md flex-wrap"
                              data-testid={`slot-item-${slot.id}`}
                            >
                              <div className="flex items-center gap-2 flex-wrap">
                                <Badge variant="outline">
                                  {slotTypeLabels[slot.slotType as SlotType] || slot.slotType}
                                </Badge>
                                <span className="text-sm">
                                  {format(parseISO(slot.date), "yyyy년 M월 d일 (E)", { locale: ko })}
                                </span>
                              </div>
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleOpenChangeDate(slot)}
                                  title="날짜 변경 요청"
                                  data-testid={`button-change-date-${slot.id}`}
                                >
                                  <CalendarClock className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleEditSlot(slot)}
                                  data-testid={`button-edit-${slot.id}`}
                                >
                                  <Edit2 className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-destructive hover:text-destructive"
                                  onClick={() => cancelMutation.mutate(slot.id)}
                                  disabled={cancelMutation.isPending}
                                  data-testid={`button-cancel-${slot.id}`}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {group.requests.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-sm font-medium text-muted-foreground">
                          추가구좌 신청 ({group.requests.length})
                        </h4>
                        <div className="space-y-2">
                          {group.requests.map((req) => (
                            <div
                              key={req.id}
                              className="flex items-center justify-between gap-4 p-3 bg-orange-50 dark:bg-orange-950/20 rounded-md flex-wrap"
                              data-testid={`request-item-${req.id}`}
                            >
                              <div className="flex items-center gap-2 flex-wrap">
                                <Badge variant="outline">
                                  {slotTypeLabels[req.slotType as SlotType] || req.slotType}
                                </Badge>
                                {getStatusBadge(req.status)}
                                {req.requestedDate && (
                                  <span className="text-sm text-muted-foreground">
                                    희망일: {format(parseISO(req.requestedDate), "M월 d일", { locale: ko })}
                                  </span>
                                )}
                              </div>
                              {req.status === "pending" && (
                                <div className="flex gap-2">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleEditRequest(req)}
                                    data-testid={`button-edit-request-${req.id}`}
                                  >
                                    <Edit2 className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="text-destructive hover:text-destructive"
                                    onClick={() => cancelRequestMutation.mutate(req.id)}
                                    disabled={cancelRequestMutation.isPending}
                                    data-testid={`button-cancel-request-${req.id}`}
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {group.slots.length === 0 && group.requests.length === 0 && (
                      <p className="text-sm text-muted-foreground text-center py-4">
                        예약 내역이 없습니다.
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="text-center py-12 text-muted-foreground">
          프로젝트 이름을 입력하고 검색하세요.
        </div>
      )}

      <Dialog open={!!editingSlot} onOpenChange={(open) => !open && setEditingSlot(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>예약 수정</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>슬롯 타입</Label>
              <Select value={editSlotType} onValueChange={(v) => setEditSlotType(v as SlotType)}>
                <SelectTrigger data-testid="select-edit-slot-type">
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
                      if (date < new Date()) return true;
                      if (editSlotType) {
                        const dayOfWeek = getDay(date);
                        return getSlotPolicy(editSlotType as SlotType, dayOfWeek) === 0;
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
            <Button variant="outline" onClick={() => setEditingSlot(null)}>
              취소
            </Button>
            <Button
              onClick={handleSaveEdit}
              disabled={updateSlotMutation.isPending || !editSlotType || !editDate}
              data-testid="button-save-edit"
            >
              {updateSlotMutation.isPending ? "저장 중..." : "저장"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!changeDateSlot} onOpenChange={(open) => !open && setChangeDateSlot(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>날짜 변경 요청</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {changeDateSlot && (
              <div className="text-sm text-muted-foreground bg-muted/50 rounded-md p-3 space-y-1">
                <p><span className="font-medium">슬롯:</span> {slotTypeLabels[changeDateSlot.slotType as SlotType]}</p>
                <p><span className="font-medium">현재 날짜:</span> {format(parseISO(changeDateSlot.date), "yyyy년 M월 d일 (E)", { locale: ko })}</p>
                {changeDateSlot.pid && <p><span className="font-medium">PID:</span> {changeDateSlot.pid}</p>}
              </div>
            )}
            <div className="space-y-2">
              <Label>희망 날짜</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("w-full justify-start text-left font-normal", !changeDesiredDate && "text-muted-foreground")}
                    data-testid="button-change-desired-date"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {changeDesiredDate ? format(changeDesiredDate, "yyyy년 M월 d일", { locale: ko }) : "날짜 선택"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={changeDesiredDate}
                    onSelect={setChangeDesiredDate}
                    disabled={(date) => {
                      if (date < new Date()) return true;
                      if (changeDateSlot) {
                        return getSlotPolicy(changeDateSlot.slotType as SlotType, getDay(date)) === 0;
                      }
                      return false;
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2">
              <Label>신청자</Label>
              <Input
                placeholder="신청자 이름"
                value={changeRequestedBy}
                onChange={(e) => setChangeRequestedBy(e.target.value)}
                data-testid="input-change-requested-by"
              />
            </div>
            <div className="space-y-2">
              <Label>사유 (선택)</Label>
              <Textarea
                placeholder="날짜 변경 사유를 입력하세요"
                value={changeReason}
                onChange={(e) => setChangeReason(e.target.value)}
                rows={3}
                data-testid="textarea-change-reason"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setChangeDateSlot(null)}>
              취소
            </Button>
            <Button
              onClick={handleSubmitChangeRequest}
              disabled={createChangeRequestMutation.isPending || !changeDesiredDate || !changeRequestedBy.trim()}
              data-testid="button-submit-change-request"
            >
              {createChangeRequestMutation.isPending ? "요청 중..." : "변경 요청"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingRequest} onOpenChange={(open) => !open && setEditingRequest(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>추가구좌 신청 수정</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>슬롯 타입</Label>
              <Select value={editRequestSlotType} onValueChange={(v) => setEditRequestSlotType(v as SlotType)}>
                <SelectTrigger data-testid="select-edit-request-slot-type">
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
              <Label>희망일</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("w-full justify-start text-left font-normal", !editRequestDate && "text-muted-foreground")}
                    data-testid="button-edit-request-date"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {editRequestDate ? format(editRequestDate, "yyyy년 M월 d일", { locale: ko }) : "날짜 선택"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={editRequestDate}
                    onSelect={setEditRequestDate}
                    disabled={(date) => {
                      if (date < new Date()) return true;
                      if (editRequestSlotType) {
                        const dayOfWeek = getDay(date);
                        return getSlotPolicy(editRequestSlotType as SlotType, dayOfWeek) === 0;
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
            <Button variant="outline" onClick={() => setEditingRequest(null)}>
              취소
            </Button>
            <Button
              onClick={handleSaveRequestEdit}
              disabled={updateRequestMutation.isPending || !editRequestSlotType || !editRequestDate}
              data-testid="button-save-request-edit"
            >
              {updateRequestMutation.isPending ? "저장 중..." : "저장"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
