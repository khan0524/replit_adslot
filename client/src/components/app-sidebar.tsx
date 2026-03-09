import { CalendarDays, ClipboardList, Settings, Users, Sparkles, Search, LayoutGrid } from "lucide-react";
import { Link, useLocation } from "wouter";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";

const teamMenuItems = [
  {
    title: "예약 캘린더",
    url: "/",
    icon: CalendarDays,
  },
  {
    title: "스마트 예약",
    url: "/smart-booking",
    icon: Sparkles,
  },
  {
    title: "프로젝트 검색",
    url: "/project-search",
    icon: Search,
  },
];

const marketingMenuItems = [
  {
    title: "요청 관리",
    url: "/admin/requests",
    icon: ClipboardList,
  },
  {
    title: "슬롯 캘린더 관리",
    url: "/admin/calendar",
    icon: LayoutGrid,
  },
  {
    title: "슬롯 관리",
    url: "/admin/slots",
    icon: Settings,
  },
  {
    title: "인원 관리",
    url: "/admin/people",
    icon: Users,
  },
];

export function AppSidebar() {
  const [location] = useLocation();

  return (
    <Sidebar>
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <CalendarDays className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold">홍보구좌 예약</h2>
            <p className="text-xs text-muted-foreground">Promo Slot Manager</p>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>팀 메뉴</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {teamMenuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={location === item.url}>
                    <Link href={item.url} data-testid={`link-${item.url.replace("/", "") || "home"}`}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>마케팅팀 관리</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {marketingMenuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={location === item.url}>
                    <Link href={item.url} data-testid={`link-${item.url.replace(/\//g, "-").slice(1)}`}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-4">
        <p className="text-xs text-muted-foreground text-center">
          v1.0.0
        </p>
      </SidebarFooter>
    </Sidebar>
  );
}
