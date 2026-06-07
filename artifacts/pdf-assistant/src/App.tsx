import React from "react";
import { Switch, Route, Router as WouterRouter, useLocation, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { RouteErrorBoundary } from "@/components/route-error-boundary";
import { OrgProvider } from "@/contexts/org-context";
import { ThemeProvider } from "@/contexts/theme-context";
import { LanguageProvider } from "@/contexts/language-context";

// Pages
import LandingPage from "./pages/landing";
import LoginPage from "./pages/auth/login";
import RegisterPage from "./pages/auth/register";
import ChatPage from "./pages/app/chat-page";
import HistoryPage from "./pages/app/history-page";
import ToolsPage from "./pages/app/tools-page";
import ProfilePage from "./pages/app/profile-page";
import SharePage from "./pages/share-page";
import JoinPage from "./pages/join-page";
import CreateOrgPage from "./pages/app/create-org-page";
import OrgSettingsPage from "./pages/app/org-settings-page";
import TeamSettingsPage from "./pages/app/team-settings-page";
import DashboardPage from "./pages/app/dashboard-page";
import AboutPage from "./pages/about";
import BlogPage from "./pages/blog";
import CareersPage from "./pages/careers";
import ContactPage from "./pages/contact";
import PrivacyPage from "./pages/privacy";
import TermsPage from "./pages/terms";
import CookiesPage from "./pages/cookies";
import GDPRPage from "./pages/gdpr";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    }
  }
});

function Router() {
  const [location] = useLocation();

  return (
    <RouteErrorBoundary routeKey={location}>
      <Switch location={location}>
        <Route path="/" component={LandingPage} />
        <Route path="/login" component={LoginPage} />
        <Route path="/register" component={RegisterPage} />
        <Route path="/chat" component={ChatPage} />
        <Route path="/history" component={HistoryPage} />
        <Route path="/tools" component={ToolsPage} />
        <Route path="/profile" component={ProfilePage} />
        <Route path="/share/:token" component={SharePage} />
        <Route path="/join/:token" component={JoinPage} />
        <Route path="/org/new" component={CreateOrgPage} />
        <Route path="/create-org">{() => <Redirect to="/org/new" />}</Route>
        <Route path="/org/:id/settings" component={OrgSettingsPage} />
        <Route path="/org/:orgId/teams/:teamId/settings" component={TeamSettingsPage} />
        <Route path="/org/:orgId/team/:teamId">{(params) => <Redirect to={`/org/${params.orgId}/teams/${params.teamId}/settings`} />}</Route>
        <Route path="/dashboard" component={DashboardPage} />
        <Route path="/about" component={AboutPage} />
        <Route path="/blog" component={BlogPage} />
        <Route path="/careers" component={CareersPage} />
        <Route path="/contact" component={ContactPage} />
        <Route path="/privacy" component={PrivacyPage} />
        <Route path="/terms" component={TermsPage} />
        <Route path="/cookies" component={CookiesPage} />
        <Route path="/gdpr" component={GDPRPage} />
        <Route component={NotFound} />
      </Switch>
    </RouteErrorBoundary>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
      <ThemeProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <OrgProvider>
              <div className="relative min-h-screen bg-background text-foreground antialiased selection:bg-primary/30" style={{ isolation: "isolate" }}>
                <Router />
              </div>
            </OrgProvider>
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}

export default App;
