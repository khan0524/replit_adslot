import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { format, startOfMonth, endOfMonth, addMonths, subMonths } from "date-fns";
import { ko } from "date-fns/locale";
import { Settings, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { slotTypeLabels, type PromoSlot } from "@shared/schema";

export default function AdminSlotsPage() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [slotToDelete, setSlotToDelete] = useState<PromoSlot | null>(null);
  const { toast } = useToast();

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const startDateStr = format(monthStart, "yyyy-MM-dd");
  const endDateStr = format(monthEnd, "yyyy-MM-dd");

  const { data: slots, isLoading } = useQuery<PromoSlot[]>({
    queryKey: [`/api/slots?startDate=${startDateStr}&endDate=${endDateStr}`],
  });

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

  const groupedSlots = slots?.reduce((acc, slot) => {
    const key = slot.date;
    if (!acc[key]) {
      acc[key] = [];
    }
    acc[key].push(slot);
    return acc;
  }, {} as Record<string, PromoSlot[]>) || {};

  const sortedDates = Object.keys(groupedSlots).sort();

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Settings className="h-6 w-6" />
            슬롯 관리
          </h1>
          <p className="text-muted-foreground">
            슬롯을 조회하고 관리할 수 있습니다. 기본 슬롯은 자동으로 생성됩니다.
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

      <Card>
        <CardHeader>
          <CardTitle>슬롯 목록</CardTitle>
          <CardDescription>
            {format(currentMonth, "yyyy년 M월", { locale: ko })}의 전체 슬롯 목록입니다.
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
              이 달에 생성된 슬롯이 없습니다.
            </div>
          ) : (
            <ScrollArea className="h-[500px]">
              <div className="space-y-6 pr-4">
                {sortedDates.map((date) => (
                  <div key={date}>
                    <h3 className="font-semibold mb-3 sticky top-0 bg-card py-1">
                      {format(new Date(date), "M월 d일 (E)", { locale: ko })}
                    </h3>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>유형</TableHead>
                          <TableHead>슬롯번호</TableHead>
                          <TableHead>상태</TableHead>
                          <TableHead>예약정보</TableHead>
                          <TableHead className="w-[80px]">관리</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {groupedSlots[date]
                          .sort((a, b) => a.slotType.localeCompare(b.slotType) || a.slotNumber - b.slotNumber)
                          .map((slot) => (
                          <TableRow key={slot.id} data-testid={`admin-slot-row-${slot.id}`}>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {slotTypeLabels[slot.slotType]}
                                {slot.isAdditional && (
                                  <Badge variant="outline" className="text-xs">
                                    추가
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>#{slot.slotNumber}</TableCell>
                            <TableCell>
                              <Badge
                                variant={slot.status === "available" ? "default" : "secondary"}
                              >
                                {slot.status === "available" ? "예약가능" : "예약됨"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {slot.status === "reserved" ? (
                                <span className="text-sm text-muted-foreground">
                                  {slot.teamName} - {slot.campaignName}
                                </span>
                              ) : (
                                "-"
                              )}
                            </TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setSlotToDelete(slot);
                                  setDeleteConfirmOpen(true);
                                }}
                                disabled={slot.status === "reserved"}
                                data-testid={`button-delete-slot-${slot.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>슬롯 삭제</DialogTitle>
            <DialogDescription>
              이 슬롯을 삭제하시겠습니까? 이 작업은 취소할 수 없습니다.
            </DialogDescription>
          </DialogHeader>
          {slotToDelete && (
            <div className="py-4">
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
    </div>
  );
}
