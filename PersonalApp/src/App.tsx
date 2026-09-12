import { createHashRouter, RouterProvider } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import DashboardPage from "@/pages/DashboardPage";
import ExpensesPage from "@/pages/ExpensesPage";
import IncomePage from "@/pages/IncomePage";
import BudgetPage from "@/pages/BudgetPage";
import PortfolioPage from "@/pages/PortfolioPage";
import AccumulatedWealthPage from "@/pages/AccumulatedWealthPage";
import GoalsPage from "@/pages/GoalsPage";
import TemplatesPage from "@/pages/TemplatesPage";
import SettingsPage from "@/pages/SettingsPage";

const router = createHashRouter([
  {
    path: "/",
    element: <AppShell />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: "expenses", element: <ExpensesPage /> },
      { path: "income", element: <IncomePage /> },
      { path: "budget", element: <BudgetPage /> },
      { path: "portfolio", element: <PortfolioPage /> },
      { path: "wealth", element: <AccumulatedWealthPage /> },
      { path: "goals", element: <GoalsPage /> },
      { path: "templates", element: <TemplatesPage /> },
      { path: "settings", element: <SettingsPage /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
