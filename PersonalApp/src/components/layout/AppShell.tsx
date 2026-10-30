import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { MobileNavigationDrawer } from "./MobileNavigationDrawer";

const desktopMediaQuery = "(min-width: 1024px)";

const titles: Record<string, string> = {
  "/": "Dashboard",
  "/expenses": "Despesas",
  "/income": "Receitas",
  "/budget": "Orçamento",
  "/portfolio": "Carteira",
  "/wealth": "Patrimônio",
  "/goals": "Metas",
  "/templates": "Templates",
  "/settings": "Configurações",
};

export function AppShell() {
  const [open, setOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia(desktopMediaQuery).matches
  );
  const { pathname } = useLocation();
  const title = titles[pathname] ?? "FinControl";

  useEffect(() => {
    const mediaQuery = window.matchMedia(desktopMediaQuery);
    const handleChange = (event: MediaQueryListEvent) => {
      setIsDesktop(event.matches);
      if (event.matches) setOpen(false);
    };
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <Sidebar />
      {!isDesktop && (
        <MobileNavigationDrawer open={open} onOpenChange={setOpen} />
      )}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header title={title} onOpenChange={setOpen} />
        <main className="min-h-0 flex-1 overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:p-6 lg:pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
