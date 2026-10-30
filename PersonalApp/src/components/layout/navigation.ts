import {
  LayoutDashboard,
  Receipt,
  TrendingUp,
  Wallet,
  Landmark,
  Target,
  PiggyBank,
  FileText,
  Settings,
} from "lucide-react";

export const navigationItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/expenses", label: "Despesas", icon: Receipt },
  { to: "/income", label: "Receitas", icon: TrendingUp },
  { to: "/budget", label: "Orçamento", icon: PiggyBank },
  { to: "/portfolio", label: "Carteira", icon: Wallet },
  { to: "/wealth", label: "Patrimônio", icon: Landmark },
  { to: "/goals", label: "Metas", icon: Target },
  { to: "/templates", label: "Templates", icon: FileText },
  { to: "/settings", label: "Configurações", icon: Settings },
];
