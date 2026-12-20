import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { lazy, Suspense } from "react";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";
import { AuthProvider } from "./contexts/AuthContext";
import { SiteSettingsProvider } from "./contexts/SiteSettingsContext";
import { SiteSupportChat } from "./components/SiteSupportChat";
import seoPages from "./content/seo-pages.json";

const Index = lazy(() => import("./pages/Index"));
const States = lazy(() => import("./pages/States"));
const Features = lazy(() => import("./pages/Features"));
const Account = lazy(() => import("./pages/Account"));
const VcamPro = lazy(() => import("./pages/VcamPro"));
const Admin = lazy(() => import("./pages/Admin"));
const SeoContentPage = lazy(() => import("./pages/SeoContentPage"));

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AuthProvider>
        <BrowserRouter>
          <SiteSettingsProvider>
            <Suspense fallback={<div className="min-h-[60vh] bg-background" aria-label="Loading PDF417.LIVE" />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/generator" element={<Index />} />
                <Route path="/states" element={<States />} />
                <Route path="/features" element={<Features />} />
                <Route path="/account" element={<Account />} />
                <Route path="/vcam-pro" element={<VcamPro />} />
                <Route path="/admin" element={<Admin />} />
                {seoPages.map((page) => (
                  <Route key={page.path} path={page.path} element={<SeoContentPage page={page} />} />
                ))}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
            <SiteSupportChat />
          </SiteSettingsProvider>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
