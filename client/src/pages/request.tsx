import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { CalendarIcon, Plus, Clock, CheckCircle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import {
  additionalSlotRequestSchema,
  slotTypeLabels,
  slotTypes,
  categoryLabels,
  categories,
  outreachPackages,
  getSlotPolicy,
  type AdditionalSlotRequest,
  type InsertAdditionalSlotRequest,
  type Requester,
  type SlotType,
} from "@shared/schema";
import { getDay } from "date-fns";

export default function RequestPage() {
  const [selectedDate, setSelectedDate] = useState<Date>();
  const [desiredDate, setDesiredDate] = useState<Date>();
  const { toast } = useToast();

  const form = useForm<InsertAdditionalSlotRequest>({
    resolver: zodResolver(additionalSlotRequestSchema),
    defaultValues: {
      slotType: undefined,
      requestedDate: "",
      desiredDate: "",
      requestedBy: "",
      reason: "",
      pid: "",
      projectLink: "",
      category: undefined,
      outreachPackage: undefined,
      requesterId: undefined,
    },
  });

  const { data: requests, isLoading } = useQuery<AdditionalSlotRequest[]>({
    queryKey: ["/api/additional-requests"],
  });

  const { data: requesters } = useQuery<Requester[]>({
    queryKey: ["/api/requesters"],
  });

  const submitMutation = useMutation({
    mutationFn: async (data: InsertAdditionalSlotRequest) => {
      return apiRequest("POST", "/api/additional-requests", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/additional-requests"] });
      form.reset();
      setSelectedDate(undefined);
      setDesiredDate(undefined);
      toast({
        title: "신청 완료",
        description: "추가구좌 신청이 완료되었습니다.",
      });
    },
    onError: () => {
      toast({
        title: "신청 실패",
        description: "추가구좌 신청에 실패했습니다. 다시 시도해주세요.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: InsertAdditionalSlotRequest) => {
    submitMutation.mutate(data);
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

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold">추가구좌 신청</h1>
        <p className="text-muted-foreground">
          기본 구좌가 부족한 경우 마케팅팀에 추가구좌를 신청할 수 있습니다.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            신규 추가구좌 신청
          </CardTitle>
          <CardDescription>
            필요한 정보를 입력하여 추가구좌를 신청해주세요.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="slotType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>슬롯 유형 *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-slot-type">
                            <SelectValue placeholder="슬롯 유형 선택" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {slotTypes.map((type) => (
                            <SelectItem key={type} value={type} data-testid={`option-${type}`}>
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
                  name="requestedDate"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>신청 날짜 *</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              className={cn(
                                "justify-start text-left font-normal",
                                !selectedDate && "text-muted-foreground"
                              )}
                              data-testid="button-select-date"
                            >
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {selectedDate ? (
                                format(selectedDate, "yyyy년 M월 d일", { locale: ko })
                              ) : (
                                "날짜 선택"
                              )}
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
                            disabled={(date) => {
                              if (date < new Date()) return true;
                              const slotType = form.getValues("slotType") as SlotType | undefined;
                              if (slotType) {
                                const dayOfWeek = getDay(date);
                                return getSlotPolicy(slotType, dayOfWeek) === 0;
                              }
                              return false;
                            }}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <FormDescription>슬롯 유형을 먼저 선택하면 가능한 날짜만 표시됩니다.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="desiredDate"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>희망 배치일</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              className={cn(
                                "justify-start text-left font-normal",
                                !desiredDate && "text-muted-foreground"
                              )}
                              data-testid="button-select-desired-date"
                            >
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {desiredDate ? (
                                format(desiredDate, "yyyy년 M월 d일", { locale: ko })
                              ) : (
                                "희망일 선택"
                              )}
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={desiredDate}
                            onSelect={(date) => {
                              setDesiredDate(date);
                              if (date) {
                                field.onChange(format(date, "yyyy-MM-dd"));
                              }
                            }}
                            disabled={(date) => {
                              if (date < new Date()) return true;
                              const slotType = form.getValues("slotType") as SlotType | undefined;
                              if (slotType) {
                                const dayOfWeek = getDay(date);
                                return getSlotPolicy(slotType, dayOfWeek) === 0;
                              }
                              return false;
                            }}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <FormDescription>추가구좌 배치를 희망하는 날짜</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="pid"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>프로젝트 이름 *</FormLabel>
                      <FormControl>
                        <Input placeholder="예: 신년 보드게임 프로젝트" {...field} data-testid="input-project-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="projectLink"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>프로젝트 링크</FormLabel>
                      <FormControl>
                        <Input placeholder="프로젝트 URL을 입력해주세요 (예: https://...)" {...field} data-testid="input-project-link" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>카테고리</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-category">
                            <SelectValue placeholder="카테고리 선택" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {categories.map((cat) => (
                            <SelectItem key={cat} value={cat}>
                              {categoryLabels[cat]}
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
                  name="outreachPackage"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>아웃리치 패키지</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-outreach">
                            <SelectValue placeholder="패키지 선택" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {outreachPackages.map((pkg) => (
                            <SelectItem key={pkg} value={pkg}>
                              {pkg}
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
                  name="requesterId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>요청자</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-requester">
                            <SelectValue placeholder="요청자 선택" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {requesters?.map((req) => (
                            <SelectItem key={req.id} value={req.id}>
                              {req.name}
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
                  name="requestedBy"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>신청자 이름 *</FormLabel>
                      <FormControl>
                        <Input placeholder="홍길동" {...field} data-testid="input-requester" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="reason"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>신청 사유 *</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="추가구좌가 필요한 사유를 상세히 작성해주세요."
                          className="resize-none"
                          {...field}
                          data-testid="input-reason"
                        />
                      </FormControl>
                      <FormDescription>
                        자세한 사유를 작성하면 승인 확률이 높아집니다.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <Button
                type="submit"
                disabled={submitMutation.isPending}
                data-testid="button-submit-request"
              >
                {submitMutation.isPending ? "신청 중..." : "추가구좌 신청"}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>내 신청 내역</CardTitle>
          <CardDescription>
            이전에 신청한 추가구좌 내역을 확인할 수 있습니다.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : !requests || requests.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              아직 신청한 추가구좌가 없습니다.
            </div>
          ) : (
            <div className="space-y-4">
              {requests.map((request) => (
                <Card key={request.id} className="hover-elevate" data-testid={`request-card-${request.id}`}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">
                            {slotTypeLabels[request.slotType]}
                          </span>
                          {getStatusBadge(request.status)}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          신청일: {format(new Date(request.requestedDate), "yyyy년 M월 d일", { locale: ko })}
                        </p>
                        {request.desiredDate && (
                          <p className="text-sm text-muted-foreground">
                            희망 배치일: {format(new Date(request.desiredDate), "yyyy년 M월 d일", { locale: ko })}
                          </p>
                        )}
                        {request.pid && (
                          <p className="text-sm text-muted-foreground">
                            프로젝트: {request.pid}
                          </p>
                        )}
                        {request.category && (
                          <p className="text-sm text-muted-foreground">
                            카테고리: {categoryLabels[request.category]}
                          </p>
                        )}
                      </div>
                      <div className="text-right text-sm text-muted-foreground">
                        <p>신청자: {request.requestedBy}</p>
                        <p>
                          {format(new Date(request.createdAt), "yyyy.MM.dd HH:mm")}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
