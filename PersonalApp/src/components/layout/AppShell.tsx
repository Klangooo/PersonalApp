import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";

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
  const { pathname } = useLocation();
  const title = titles[pathname] ?? "FinControl";
  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header title={title} />
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
