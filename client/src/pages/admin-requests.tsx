import { useMutation, useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { ClipboardList, CheckCircle, XCircle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { slotTypeLabels, type AdditionalSlotRequest } from "@shared/schema";

export default function AdminRequestsPage() {
  const { toast } = useToast();

  const { data: requests, isLoading } = useQuery<AdditionalSlotRequest[]>({
    queryKey: ["/api/additional-requests/all"],
  });

  const approveMutation = useMutation({
    mutationFn: async (requestId: string) => {
      return apiRequest("POST", `/api/additional-requests/${requestId}/approve`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/additional-requests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/additional-requests/all"] });
      queryClient.invalidateQueries({ queryKey: ["/api/slots"] });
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

  const renderRequestCard = (request: AdditionalSlotRequest) => (
    <Card key={request.id} className="hover-elevate" data-testid={`admin-request-card-${request.id}`}>
      <CardContent className="p-4">
        <div className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-lg">
                  {slotTypeLabels[request.slotType]}
                </span>
                {getStatusBadge(request.status)}
              </div>
              <p className="text-sm">
                <span className="text-muted-foreground">희망일:</span>{" "}
                {format(new Date(request.requestedDate), "yyyy년 M월 d일 (E)", { locale: ko })}
              </p>
              <p className="text-sm">
                <span className="text-muted-foreground">캠페인:</span> {request.campaignName}
              </p>
              <p className="text-sm">
                <span className="text-muted-foreground">사유:</span> {request.reason}
              </p>
            </div>
            <div className="text-right text-sm text-muted-foreground">
              <p>신청자: {request.requestedBy}</p>
              <p>팀: {request.teamName}</p>
              <p>{format(new Date(request.createdAt), "yyyy.MM.dd HH:mm")}</p>
            </div>
          </div>
          {request.status === "pending" && (
            <div className="flex gap-2 justify-end">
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

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ClipboardList className="h-6 w-6" />
          추가구좌 관리
        </h1>
        <p className="text-muted-foreground">
          팀에서 신청한 추가구좌를 검토하고 승인/거절할 수 있습니다.
        </p>
      </div>

      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="pending" data-testid="tab-pending">
            대기중 ({pendingRequests.length})
          </TabsTrigger>
          <TabsTrigger value="processed" data-testid="tab-processed">
            처리됨 ({processedRequests.length})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="pending" className="mt-4">
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-32 w-full" />
              ))}
            </div>
          ) : pendingRequests.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                처리 대기 중인 신청이 없습니다.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {pendingRequests.map(renderRequestCard)}
            </div>
          )}
        </TabsContent>
        <TabsContent value="processed" className="mt-4">
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          ) : processedRequests.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                처리된 신청이 없습니다.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {processedRequests.map(renderRequestCard)}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
