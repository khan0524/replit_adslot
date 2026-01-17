import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { CalendarIcon, Plus, Clock, CheckCircle, XCircle, Search, AlertCircle } from "lucide-react";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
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
  type AdditionalSlotRequest,
  type InsertAdditionalSlotRequest,
  type Requester,
  type Manager,
} from "@shared/schema";

interface PidInfoResponse {
  pid: string;
  connected: boolean;
  message?: string;
  pricingPlan?: string;
  scheduledOpenDate?: string;
  fundingStartDate?: string;
  fundingEndDate?: string;
}

export default function RequestPage() {
  const [selectedDate, setSelectedDate] = useState<Date>();
  const [desiredDate, setDesiredDate] = useState<Date>();
  const [pid, setPid] = useState("");
  const [pidInfo, setPidInfo] = useState<PidInfoResponse | null>(null);
  const [pidLoading, setPidLoading] = useState(false);
  const { toast } = useToast();

  const form = useForm<InsertAdditionalSlotRequest>({
    resolver: zodResolver(additionalSlotRequestSchema),
    defaultValues: {
      slotType: undefined,
      requestedDate: "",
      desiredDate: "",
      requestedBy: "",
      teamName: "",
      campaignName: "",
      reason: "",
      pid: "",
      category: undefined,
      outreachPackage: undefined,
      requesterId: undefined,
      managerId: undefined,
    },
  });

  const { data: requests, isLoading } = useQuery<AdditionalSlotRequest[]>({
    queryKey: ["/api/additional-requests"],
  });

  const { data: requesters } = useQuery<Requester[]>({
    queryKey: ["/api/requesters"],
  });

  const { data: managers } = useQuery<Manager[]>({
    queryKey: ["/api/managers"],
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
      setPid("");
      setPidInfo(null);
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

  const handlePidLookup = async () => {
    if (!pid.trim()) return;
    setPidLoading(true);
    try {
      const res = await fetch(`/api/pid/${pid.trim()}`);
      const data = await res.json();
      setPidInfo(data);
      form.setValue("pid", pid.trim());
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
                            disabled={(date) => date < new Date()}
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
                            disabled={(date) => date < new Date()}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <FormDescription>추가구좌 배치를 희망하는 날짜</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-2">
                  <FormLabel>PID (프로젝트 ID)</FormLabel>
                  <div className="flex gap-2">
                    <Input
                      placeholder="PID 입력"
                      value={pid}
                      onChange={(e) => {
                        setPid(e.target.value);
                        form.setValue("pid", e.target.value);
                      }}
                      data-testid="input-pid"
                    />
                    <Button
                      type="button"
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
                  name="managerId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>담당자 (마케터)</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-manager">
                            <SelectValue placeholder="담당자 선택" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {managers?.map((mgr) => (
                            <SelectItem key={mgr.id} value={mgr.id}>
                              {mgr.name}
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
                  name="teamName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>팀명 *</FormLabel>
                      <FormControl>
                        <Input placeholder="콘텐츠팀" {...field} data-testid="input-request-team" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="campaignName"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>캠페인명 *</FormLabel>
                      <FormControl>
                        <Input placeholder="신년 특별 이벤트" {...field} data-testid="input-request-campaign" />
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
                        <p className="text-sm text-muted-foreground">
                          캠페인: {request.campaignName}
                        </p>
                        {request.category && (
                          <p className="text-sm text-muted-foreground">
                            카테고리: {categoryLabels[request.category]}
                          </p>
                        )}
                      </div>
                      <div className="text-right text-sm text-muted-foreground">
                        <p>신청자: {request.requestedBy}</p>
                        <p>팀: {request.teamName}</p>
                        {request.pid && <p>PID: {request.pid}</p>}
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
