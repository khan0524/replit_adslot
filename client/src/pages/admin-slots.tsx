import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { format, startOfMonth, endOfMonth, addMonths, subMonths } from "date-fns";
import { ko } from "date-fns/locale";
import { Settings, Plus, ChevronLeft, ChevronRight, CalendarIcon, RefreshCw, Trash2 } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import { slotTypeLabels, slotTypes, type PromoSlot, type SlotType } from "@shared/schema";

const addSlotSchema = z.object({
  slotType: z.enum(slotTypes),
  date: z.string(),
  slotNumber: z.coerce.number().min(1),
});

type AddSlotForm = z.infer<typeof addSlotSchema>;

export default function AdminSlotsPage() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>();
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [slotToDelete, setSlotToDelete] = useState<PromoSlot | null>(null);
  const { toast } = useToast();

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const startDateStr = format(monthStart, "yyyy-MM-dd");
  const endDateStr = format(monthEnd, "yyyy-MM-dd");

  const form = useForm<AddSlotForm>({
    resolver: zodResolver(addSlotSchema),
    defaultValues: {
      slotType: undefined,
      date: "",
      slotNumber: 1,
    },
  });

  const { data: slots, isLoading } = useQuery<PromoSlot[]>({
    queryKey: [`/api/slots?startDate=${startDateStr}&endDate=${endDateStr}`],
  });

  const generateSlotsMutation = useMutation({
    mutationFn: async (month: string) => {
      return apiRequest("POST", `/api/slots/generate?month=${month}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ predicate: (query) => 
        typeof query.queryKey[0] === 'string' && query.queryKey[0].startsWith('/api/slots')
      });
      toast({
        title: "슬롯 생성 완료",
        description: "기본 슬롯이 생성되었습니다.",
      });
    },
    onError: () => {
      toast({
        title: "생성 실패",
        description: "슬롯 생성에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const addSlotMutation = useMutation({
    mutationFn: async (data: AddSlotForm) => {
      return apiRequest("POST", "/api/slots", { ...data, isAdditional: true });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ predicate: (query) => 
        typeof query.queryKey[0] === 'string' && query.queryKey[0].startsWith('/api/slots')
      });
      form.reset();
      setSelectedDate(undefined);
      toast({
        title: "슬롯 추가 완료",
        description: "추가 슬롯이 생성되었습니다.",
      });
    },
    onError: () => {
      toast({
        title: "추가 실패",
        description: "슬롯 추가에 실패했습니다.",
        variant: "destructive",
      });
    },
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

  const onSubmit = (data: AddSlotForm) => {
    addSlotMutation.mutate(data);
  };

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
            기본 슬롯을 생성하고 추가 슬롯을 관리할 수 있습니다.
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <RefreshCw className="h-5 w-5" />
              기본 슬롯 생성
            </CardTitle>
            <CardDescription>
              선택한 월의 기본 슬롯을 정책에 따라 자동 생성합니다.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              className="w-full"
              onClick={() => generateSlotsMutation.mutate(format(currentMonth, "yyyy-MM"))}
              disabled={generateSlotsMutation.isPending}
              data-testid="button-generate-slots"
            >
              {generateSlotsMutation.isPending ? "생성 중..." : `${format(currentMonth, "M월")} 기본 슬롯 생성`}
            </Button>
            <p className="text-xs text-muted-foreground">
              * 이미 존재하는 슬롯은 건너뜁니다.
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5" />
              추가 슬롯 생성
            </CardTitle>
            <CardDescription>
              수동으로 추가 슬롯을 생성합니다.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="slotType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>슬롯 유형</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="admin-select-slot-type">
                              <SelectValue placeholder="유형 선택" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {slotTypes.map((type) => (
                              <SelectItem key={type} value={type}>
                                {slotTypeLabels[type]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="date"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>날짜</FormLabel>
                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                className={cn(
                                  "justify-start text-left font-normal",
                                  !selectedDate && "text-muted-foreground"
                                )}
                                data-testid="admin-button-select-date"
                              >
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {selectedDate ? format(selectedDate, "M/d") : "날짜"}
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={selectedDate}
                              onSelect={(date) => {
                                setSelectedDate(date);
                                if (date) {
                                  field.onChange(format(date, "yyyy-MM-dd"));
                                }
                              }}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="slotNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>슬롯 번호</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min={1}
                            {...field}
                            data-testid="admin-input-slot-number"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <Button
                  type="submit"
                  disabled={addSlotMutation.isPending}
                  data-testid="button-add-slot"
                >
                  {addSlotMutation.isPending ? "추가 중..." : "슬롯 추가"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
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
              <br />
              위의 "기본 슬롯 생성" 버튼을 클릭하여 슬롯을 생성하세요.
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
