import { useState } from "react";
import {
  Chart as ChartJS,
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
} from "chart.js";
import type { ChartOptions } from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import { Loader2 } from "lucide-react";
import { DashboardKpiCards } from "@/components/dashboard/DashboardKpiCards";
import type { CardState } from "@/components/dashboard/DashboardKpiCards";
import { DashboardTrendChart } from "@/components/dashboard/DashboardTrendChart";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDashboardSnapshot } from "@/hooks/useDashboardSnapshot";
import { useDashboardWindow } from "@/hooks/useDashboardWindow";
import {
  computeAccumulatedWealth,
  computeInvestmentsCurrentValue,
  hasUnpricedInvestments,
} from "@/lib/accumulated-wealth-helpers";
import {
  buildDashboardMonthWindow,
  buildDashboardTrendSeries,
  computeExpenseForecast,
  computeMonthlySpend,
} from "@/lib/dashboard-helpers";
import { expenseMonthKey, expenseMonthKeyFromIso } from "@/lib/expense-helpers";
import { DynamicIcon } from "@/lib/icon";
import { cn, formatBRL, formatDateBR } from "@/lib/utils";

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const GoalStatusAtiva = 100000000;

// ── Helpers ──────────────────────────────────────────────────────────────────

function monthLabel(ym: string): string {
  const [year, month] = ym.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("pt-BR", {
    month: "short",
    year: "2-digit",
  });
}

function monthLongLabel(ym: string): string {
  const [year, month] = ym.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
}

function calendarMonthKeyFromIso(value: string | undefined): string | null {
  if (!value) return null;
  return value.slice(0, 7);
}

function numericValue(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function firstError(...errors: Array<string | undefined>): string | undefined {
  return errors.find(Boolean);
}

function selectedMonthBadge(selectedMonthKey: string, currentMonthKey: string): string | null {
  if (selectedMonthKey === currentMonthKey) return null;
  return selectedMonthKey < currentMonthKey ? "Mês anterior" : "Mês futuro";
}

function ErrorMessage({ message }: { message: string }) {
  return <p className="py-8 text-center text-sm text-destructive">{message}</p>;
}

function LoadingMessage() {
  return <p className="py-8 text-center text-sm text-muted-foreground">Carregando...</p>;
}

function EmptyExpensesMessage() {
  return (
    <p className="py-8 text-sm text-muted-foreground">
      Sem dados ainda — adicione despesas em <span className="font-medium">Despesas</span>.
    </p>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const currentMonthKey = expenseMonthKey(new Date());
  const [selectedMonthKey, setSelectedMonthKey] = useState(() => currentMonthKey);
  const snapshot = useDashboardSnapshot();
  const dashboardWindow = useDashboardWindow(selectedMonthKey);

  const handleMonthChange = (value: string) => {
    setSelectedMonthKey(value || expenseMonthKey(new Date()));
  };

  const { assets, categories, positions, goals, manualAdjustments, wealthIncomes, wealthExpenses, budgetAllowed } = snapshot.data;
  const { expenses, incomes, installments } = dashboardWindow.data;

  // ── Derived data ─────────────────────────────────────────────────────────

  const selectedExpenses = expenses.filter((expense) => {
    if (!expense.cr6ca_expense_date) return false;
    return expenseMonthKeyFromIso(expense.cr6ca_expense_date) === selectedMonthKey;
  });
  const selectedSpendByMonth = computeMonthlySpend(expenses, [selectedMonthKey]);
  const totalExpensesMonth = selectedSpendByMonth.get(selectedMonthKey) ?? 0;
  const totalIncomesMonth = incomes
    .filter((income) => calendarMonthKeyFromIso(income.cr6ca_income_date) === selectedMonthKey)
    .reduce((sum, income) => sum + numericValue(income.cr6ca_amount), 0);
  const saldo = totalIncomesMonth - totalExpensesMonth;

  const activeGoals = goals.filter(
    (goal) => (goal.cr6ca_status as unknown as number | undefined) === GoalStatusAtiva
  );
  const goalsTotalTarget = activeGoals.reduce(
    (sum, goal) => sum + numericValue(goal.cr6ca_target_amount),
    0
  );
  const goalsTotalCurrent = activeGoals.reduce(
    (sum, goal) => sum + numericValue(goal.cr6ca_current_amount),
    0
  );
  const goalsPct = goalsTotalTarget > 0 ? Math.min((goalsTotalCurrent / goalsTotalTarget) * 100, 100) : 0;

  const budgetPct =
    budgetAllowed && budgetAllowed > 0 ? Math.min((totalExpensesMonth / budgetAllowed) * 100, 100) : 0;

  const accumulatedWealth = computeAccumulatedWealth({
    incomes: wealthIncomes,
    expenses: wealthExpenses,
    assets,
    positions,
    manualAdjustments,
  });
  const totalInvestido = computeInvestmentsCurrentValue(assets, positions);

  const monthDataError = firstError(dashboardWindow.errors.expenses, dashboardWindow.errors.incomes);
  const expenseDataError = dashboardWindow.errors.expenses;
  const categoryDataError = snapshot.errors.categories;
  const missingQuoteError = hasUnpricedInvestments(assets, positions)
    ? "Há posições sem cotação de mercado; os valores patrimoniais estão incompletos."
    : undefined;
  const portfolioError = firstError(
    snapshot.errors.assets,
    snapshot.errors.positions,
    missingQuoteError,
  );
  const wealthError = firstError(
    portfolioError,
    snapshot.errors.wealthIncomes,
    snapshot.errors.wealthExpenses,
    snapshot.errors.manualAdjustments
  );

  const kpiStates: {
    accumulatedWealth: CardState<{ total: number }>;
    monthBalance: CardState<{ balance: number; incomes: number; expenses: number }>;
    budget: CardState<{ spent: number; allowed: number; percent: number }>;
    totalInvested: CardState<{ total: number }>;
    goals: CardState<{ current: number; target: number; percent: number }>;
  } = {
    accumulatedWealth: snapshot.loading
      ? { status: "loading" }
      : wealthError
        ? { status: "error", message: wealthError }
        : assets.length === 0 && positions.length === 0 && wealthIncomes.length === 0 && wealthExpenses.length === 0 && manualAdjustments.length === 0
          ? { status: "empty" }
          : { status: "ready", data: { total: accumulatedWealth.totalAccumulated } },
    monthBalance: dashboardWindow.loading
      ? { status: "loading" }
      : monthDataError
        ? { status: "error", message: monthDataError }
        : selectedExpenses.length === 0 && totalIncomesMonth === 0
          ? { status: "empty" }
          : { status: "ready", data: { balance: saldo, incomes: totalIncomesMonth, expenses: totalExpensesMonth } },
    budget: snapshot.loading || dashboardWindow.loading
      ? { status: "loading" }
      : firstError(snapshot.errors.budget, expenseDataError)
        ? { status: "error", message: firstError(snapshot.errors.budget, expenseDataError) ?? "Erro ao carregar orçamento." }
        : budgetAllowed === null
          ? { status: "empty" }
          : { status: "ready", data: { spent: totalExpensesMonth, allowed: budgetAllowed, percent: budgetPct } },
    totalInvested: snapshot.loading
      ? { status: "loading" }
      : portfolioError
        ? { status: "error", message: portfolioError }
        : assets.length === 0 && positions.length === 0
          ? { status: "empty" }
          : { status: "ready", data: { total: totalInvestido } },
    goals: snapshot.loading
      ? { status: "loading" }
      : snapshot.errors.goals
        ? { status: "error", message: snapshot.errors.goals }
        : activeGoals.length === 0
          ? { status: "empty" }
          : { status: "ready", data: { current: goalsTotalCurrent, target: goalsTotalTarget, percent: goalsPct } },
  };

  // ── Trend: 12-month line chart ───────────────────────────────────────────
  const referenceDate = new Date();
  const forecast = computeExpenseForecast(expenses, referenceDate);
  const trendPoints = buildDashboardTrendSeries({
    selectedMonthKey,
    expenses,
    incomes,
    installments,
    referenceDate,
    forecast,
  });
  const trendError = firstError(
    dashboardWindow.errors.expenses,
    dashboardWindow.errors.incomes,
    dashboardWindow.errors.installments
  );

  // ── Doughnut: expenses by category ───────────────────────────────────────
  const categoryMap = new Map(categories.map((category) => [category.cr6ca_categoryid, category]));
  const categorySpend = new Map<string, number>();
  for (const expense of selectedExpenses) {
    const categoryId = expense._cr6ca_category_value ?? "__sem_categoria__";
    categorySpend.set(categoryId, (categorySpend.get(categoryId) ?? 0) + numericValue(expense.cr6ca_amount));
  }

  const doughnutLabels: string[] = [];
  const doughnutValues: number[] = [];
  const doughnutColors: string[] = [];
  const FALLBACK_COLORS = [
    "#6b7280",
    "#3b82f6",
    "#10b981",
    "#f59e0b",
    "#ef4444",
    "#8b5cf6",
    "#ec4899",
    "#14b8a6",
  ];

  let fallbackIdx = 0;
  categorySpend.forEach((amount, categoryId) => {
    const category = categoryMap.get(categoryId);
    doughnutLabels.push(category?.cr6ca_name ?? "Sem categoria");
    doughnutValues.push(amount);
    doughnutColors.push(category?.cr6ca_color ?? FALLBACK_COLORS[fallbackIdx++ % FALLBACK_COLORS.length]);
  });

  const doughnutData = {
    labels: doughnutLabels,
    datasets: [
      {
        data: doughnutValues,
        backgroundColor: doughnutColors,
        borderWidth: 2,
        borderColor: "#ffffff",
      },
    ],
  };

  // ── Bar: expenses by month ───────────────────────────────────────────────
  const expenseMonthKeys6 = buildDashboardMonthWindow(selectedMonthKey, {
    monthsBefore: 5,
    monthsAfter: 0,
  });
  const spendByMonth = computeMonthlySpend(expenses, expenseMonthKeys6);
  const barValues = expenseMonthKeys6.map((key) => spendByMonth.get(key) ?? 0);
  const barData = {
    labels: expenseMonthKeys6.map(monthLabel),
    datasets: [
      {
        label: "Gastos (R$)",
        data: barValues,
        backgroundColor: "#3b82f6",
        borderRadius: 4,
      },
    ],
  };

  const barOptions: ChartOptions<"bar"> = {
    responsive: true,
    plugins: { legend: { display: false } },
    scales: {
      y: {
        ticks: {
          callback(tickValue) {
            return typeof tickValue === "number" ? formatBRL(tickValue) : tickValue;
          },
        },
      },
    },
  };

  // ── Top 5 maiores gastos do mês ───────────────────────────────────────────
  const top5 = [...selectedExpenses]
    .sort((a, b) => numericValue(b.cr6ca_amount) - numericValue(a.cr6ca_amount))
    .slice(0, 5);

  // ── Render ────────────────────────────────────────────────────────────────

  const badgeText = selectedMonthBadge(selectedMonthKey, currentMonthKey);
  const globalLoading = snapshot.loading && dashboardWindow.loading;
  const selectedMonthDescription = monthLongLabel(selectedMonthKey);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold">Dashboard</h1>
            {badgeText ? <Badge variant="outline">{badgeText}</Badge> : null}
            {globalLoading ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : null}
          </div>
          <p className="text-sm text-muted-foreground">
            Visão consolidada — <span className={cn(badgeText && "font-medium text-foreground")}>{selectedMonthDescription}</span>
          </p>
        </div>

        <Input
          type="month"
          value={selectedMonthKey}
          onChange={(event) => handleMonthChange(event.currentTarget.value)}
          className="w-44"
        />
      </div>

      {/* ── Seção 1: KPI Cards ─────────────────────────────────────────────── */}
      <DashboardKpiCards {...kpiStates} />

      {/* ── Seção 2: Gráficos ─────────────────────────────────────────────── */}
      <DashboardTrendChart
        points={trendPoints}
        forecast={forecast}
        loading={dashboardWindow.loading}
        error={trendError}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Gastos por categoria */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Gastos por categoria — {selectedMonthDescription}</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-center">
            {dashboardWindow.loading || snapshot.loading ? (
              <LoadingMessage />
            ) : firstError(expenseDataError, categoryDataError) ? (
              <ErrorMessage message={firstError(expenseDataError, categoryDataError) ?? "Erro ao carregar categorias."} />
            ) : doughnutValues.length > 0 ? (
              <div className="w-full max-w-xs">
                <Doughnut
                  data={doughnutData}
                  options={{
                    responsive: true,
                    plugins: {
                      legend: { position: "bottom" },
                      tooltip: {
                        callbacks: {
                          label: (ctx) => ` ${formatBRL(ctx.parsed as number)}`,
                        },
                      },
                    },
                  }}
                />
              </div>
            ) : (
              <EmptyExpensesMessage />
            )}
          </CardContent>
        </Card>

        {/* Gastos por mês */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Gastos por mês — 6 meses até {selectedMonthDescription}</CardTitle>
          </CardHeader>
          <CardContent>
            {dashboardWindow.loading ? (
              <LoadingMessage />
            ) : expenseDataError ? (
              <ErrorMessage message={expenseDataError} />
            ) : barValues.some((value) => value > 0) ? (
              <Bar data={barData} options={barOptions} />
            ) : (
              <EmptyExpensesMessage />
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Seção 3: Top 5 maiores gastos do mês ─────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Top 5 maiores gastos — {selectedMonthDescription}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead className="text-right">Valor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {dashboardWindow.loading || snapshot.loading ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                    Carregando...
                  </TableCell>
                </TableRow>
              ) : firstError(expenseDataError, categoryDataError) ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-destructive">
                    {firstError(expenseDataError, categoryDataError)}
                  </TableCell>
                </TableRow>
              ) : top5.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                    Sem dados ainda — adicione despesas em <span className="font-medium">Despesas</span>.
                  </TableCell>
                </TableRow>
              ) : (
                top5.map((expense) => {
                  const category = categoryMap.get(expense._cr6ca_category_value ?? "");
                  return (
                    <TableRow key={expense.cr6ca_expenseid}>
                      <TableCell className="text-sm">
                        {expense.cr6ca_expense_date ? formatDateBR(expense.cr6ca_expense_date) : "—"}
                      </TableCell>
                      <TableCell className="font-medium">{expense.cr6ca_name ?? "—"}</TableCell>
                      <TableCell>
                        {category ? (
                          <Badge
                            className="gap-1 text-white"
                            style={{ backgroundColor: category.cr6ca_color ?? "#6b7280" }}
                          >
                            <DynamicIcon name={category.cr6ca_icon} className="h-3 w-3" />
                            {category.cr6ca_name}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-bold">
                        {formatBRL(numericValue(expense.cr6ca_amount))}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
