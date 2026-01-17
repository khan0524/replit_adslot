import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, Trash2, User, Users } from "lucide-react";
import type { Requester, Manager } from "@shared/schema";

export default function AdminPeoplePage() {
  const { toast } = useToast();
  const [newRequesterName, setNewRequesterName] = useState("");
  const [newManagerName, setNewManagerName] = useState("");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{ id: string; type: "requester" | "manager"; name: string } | null>(null);

  const { data: requesters, isLoading: requestersLoading } = useQuery<Requester[]>({
    queryKey: ["/api/requesters"],
  });

  const { data: managers, isLoading: managersLoading } = useQuery<Manager[]>({
    queryKey: ["/api/managers"],
  });

  const addRequesterMutation = useMutation({
    mutationFn: async (name: string) => {
      return apiRequest("POST", "/api/requesters", { name });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/requesters"] });
      setNewRequesterName("");
      toast({
        title: "요청자 추가 완료",
        description: "요청자가 추가되었습니다.",
      });
    },
    onError: () => {
      toast({
        title: "추가 실패",
        description: "요청자 추가에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const addManagerMutation = useMutation({
    mutationFn: async (name: string) => {
      return apiRequest("POST", "/api/managers", { name });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/managers"] });
      setNewManagerName("");
      toast({
        title: "담당자 추가 완료",
        description: "담당자가 추가되었습니다.",
      });
    },
    onError: () => {
      toast({
        title: "추가 실패",
        description: "담당자 추가에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const deleteRequesterMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/requesters/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/requesters"] });
      setDeleteConfirmOpen(false);
      setItemToDelete(null);
      toast({
        title: "삭제 완료",
        description: "요청자가 삭제되었습니다.",
      });
    },
    onError: () => {
      toast({
        title: "삭제 실패",
        description: "요청자 삭제에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const deleteManagerMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/managers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/managers"] });
      setDeleteConfirmOpen(false);
      setItemToDelete(null);
      toast({
        title: "삭제 완료",
        description: "담당자가 삭제되었습니다.",
      });
    },
    onError: () => {
      toast({
        title: "삭제 실패",
        description: "담당자 삭제에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const handleAddRequester = () => {
    if (newRequesterName.trim()) {
      addRequesterMutation.mutate(newRequesterName.trim());
    }
  };

  const handleAddManager = () => {
    if (newManagerName.trim()) {
      addManagerMutation.mutate(newManagerName.trim());
    }
  };

  const handleDelete = (id: string, type: "requester" | "manager", name: string) => {
    setItemToDelete({ id, type, name });
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = () => {
    if (!itemToDelete) return;
    if (itemToDelete.type === "requester") {
      deleteRequesterMutation.mutate(itemToDelete.id);
    } else {
      deleteManagerMutation.mutate(itemToDelete.id);
    }
  };

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold" data-testid="text-page-title">인원 관리</h1>
        <p className="text-muted-foreground">요청자와 담당자(마케터)를 관리합니다.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              요청자 관리
            </CardTitle>
            <CardDescription>구좌를 신청하는 요청자 목록</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="요청자 이름"
                value={newRequesterName}
                onChange={(e) => setNewRequesterName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddRequester()}
                data-testid="input-new-requester"
              />
              <Button
                onClick={handleAddRequester}
                disabled={!newRequesterName.trim() || addRequesterMutation.isPending}
                size="icon"
                data-testid="button-add-requester"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            {requestersLoading ? (
              <div className="text-sm text-muted-foreground">로딩 중...</div>
            ) : requesters && requesters.length > 0 ? (
              <div className="space-y-2">
                {requesters.map((requester) => (
                  <div
                    key={requester.id}
                    className="flex items-center justify-between p-2 rounded-md bg-muted/50"
                    data-testid={`requester-item-${requester.id}`}
                  >
                    <span className="font-medium">{requester.name}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(requester.id, "requester", requester.name)}
                      data-testid={`button-delete-requester-${requester.id}`}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-sm text-muted-foreground">등록된 요청자가 없습니다.</div>
            )}

            <div className="pt-2">
              <Badge variant="secondary">{requesters?.length || 0}명</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              담당자(마케터) 관리
            </CardTitle>
            <CardDescription>구좌를 관리하는 마케터 목록</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="담당자 이름"
                value={newManagerName}
                onChange={(e) => setNewManagerName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddManager()}
                data-testid="input-new-manager"
              />
              <Button
                onClick={handleAddManager}
                disabled={!newManagerName.trim() || addManagerMutation.isPending}
                size="icon"
                data-testid="button-add-manager"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            {managersLoading ? (
              <div className="text-sm text-muted-foreground">로딩 중...</div>
            ) : managers && managers.length > 0 ? (
              <div className="space-y-2">
                {managers.map((manager) => (
                  <div
                    key={manager.id}
                    className="flex items-center justify-between p-2 rounded-md bg-muted/50"
                    data-testid={`manager-item-${manager.id}`}
                  >
                    <span className="font-medium">{manager.name}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(manager.id, "manager", manager.name)}
                      data-testid={`button-delete-manager-${manager.id}`}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-sm text-muted-foreground">등록된 담당자가 없습니다.</div>
            )}

            <div className="pt-2">
              <Badge variant="secondary">{managers?.length || 0}명</Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>정말 삭제하시겠습니까?</AlertDialogTitle>
            <AlertDialogDescription>
              '{itemToDelete?.name}' {itemToDelete?.type === "requester" ? "요청자" : "담당자"}를 삭제합니다.
              이 작업은 되돌릴 수 없습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">취소</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} data-testid="button-confirm-delete">
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
