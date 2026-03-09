import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import Home from "@/pages/home";
import SmartBookingPage from "@/pages/smart-booking";
import ProjectSearchPage from "@/pages/project-search";
import AdminRequestsPage from "@/pages/admin-requests";
import AdminCalendarPage from "@/pages/admin-calendar";
import AdminSlotsPage from "@/pages/admin-slots";
import AdminPeoplePage from "@/pages/admin-people";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/smart-booking" component={SmartBookingPage} />
      <Route path="/project-search" component={ProjectSearchPage} />
      <Route path="/admin/requests" component={AdminRequestsPage} />
      <Route path="/admin/calendar" component={AdminCalendarPage} />
      <Route path="/admin/slots" component={AdminSlotsPage} />
      <Route path="/admin/people" component={AdminPeoplePage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <SidebarProvider style={style as React.CSSProperties}>
          <div className="flex h-screen w-full">
            <AppSidebar />
            <div className="flex flex-col flex-1 overflow-hidden">
              <header className="flex items-center justify-between gap-2 p-2 border-b bg-background sticky top-0 z-50">
                <SidebarTrigger data-testid="button-sidebar-toggle" />
                <ThemeToggle />
              </header>
              <main className="flex-1 overflow-auto">
                <Router />
              </main>
            </div>
          </div>
        </SidebarProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
