import { useEffect, useState } from "react";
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
import { Doughnut, Bar } from "react-chartjs-2";
import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Cr6ca_categories } from "@/generated/models/Cr6ca_categoriesModel";
import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import type { Cr6ca_incomes } from "@/generated/models/Cr6ca_incomesModel";
import type { Cr6ca_positions } from "@/generated/models/Cr6ca_positionsModel";
import type { Cr6ca_goals } from "@/generated/models/Cr6ca_goalsModel";
import { Cr6ca_expensesService } from "@/generated/services/Cr6ca_expensesService";
import { Cr6ca_incomesService } from "@/generated/services/Cr6ca_incomesService";
import { Cr6ca_budgetsService } from "@/generated/services/Cr6ca_budgetsService";
import { Cr6ca_budgetcategoriesService } from "@/generated/services/Cr6ca_budgetcategoriesService";
import { Cr6ca_categoriesService } from "@/generated/services/Cr6ca_categoriesService";
import { Cr6ca_positionsService } from "@/generated/services/Cr6ca_positionsService";
import { Cr6ca_goalsService } from "@/generated/services/Cr6ca_goalsService";
import { DynamicIcon } from "@/lib/icon";
import { CANONICAL_BUDGET_NAME, resolveCanonicalBudget } from "@/lib/budget";
import {
  expenseMonthKey,
  expenseMonthKeyFromIso,
  getExpenseMonthBounds,
} from "@/lib/expense-helpers";
import { cn, formatBRL, formatDateBR, monthKey } from "@/lib/utils";

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const GoalStatusAtiva = 100000000;

// ── Helpers ──────────────────────────────────────────────────────────────────

function buildIncomeMonthFilter(ym: string): string {
  const [year, month] = ym.split("-").map(Number);
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const start = `${year}-${String(month).padStart(2, "0")}-01T00:00:00Z`;
  const end = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01T00:00:00Z`;
  return `statecode eq 0 and cr6ca_income_date ge ${start} and cr6ca_income_date lt ${end}`;
}

/** ["2025-12", "2026-01", ..., "2026-05"] — current month is last */
function last6MonthKeys(referenceMonthKey: string): string[] {
  const [referenceYear, referenceMonth] = referenceMonthKey.split("-").map(Number);
  const referenceDate = new Date(referenceYear, referenceMonth - 1, 1);
  const keys: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1);
    keys.push(monthKey(d));
  }
  return keys;
}

function monthLabel(ym: string): string {
  const [year, month] = ym.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("pt-BR", {
    month: "short",
    year: "2-digit",
  });
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);

  const [expenses6m, setExpenses6m] = useState<Cr6ca_expenses[]>([]);
  const [incomesMonth, setIncomesMonth] = useState<Cr6ca_incomes[]>([]);
  const [budgetAllowed, setBudgetAllowed] = useState<number | null>(null);
  const [categories, setCategories] = useState<Cr6ca_categories[]>([]);
  const [positions, setPositions] = useState<Cr6ca_positions[]>([]);
  const [goals, setGoals] = useState<Cr6ca_goals[]>([]);

  const currentExpenseMonthKey = expenseMonthKey(new Date());
  const expenseMonthKeys6 = last6MonthKeys(currentExpenseMonthKey);
  const { start: sixMonthsAgoStart } = getExpenseMonthBounds(expenseMonthKeys6[0]);
  useEffect(() => {
    async function load() {
      setLoading(true);

      const [expRes, incRes, budgetAllowedRes, catRes, posRes, goalRes] = await Promise.all([
        Cr6ca_expensesService.getAll({
          filter: `statecode eq 0 and cr6ca_expense_date ge ${sixMonthsAgoStart}T00:00:00Z`,
          select: [
            "cr6ca_expenseid",
            "cr6ca_name",
            "cr6ca_amount",
            "cr6ca_expense_date",
            "_cr6ca_category_value",
          ],
          orderBy: ["cr6ca_expense_date desc"],
        }),
        Cr6ca_incomesService.getAll({
          filter: buildIncomeMonthFilter(monthKey(new Date())),
          select: ["cr6ca_incomeid", "cr6ca_amount", "cr6ca_income_date"],
        }),
        (async (): Promise<number | null> => {
          const planRes = await Cr6ca_budgetsService.getAll({
            filter: `statecode eq 0 and cr6ca_name eq '${CANONICAL_BUDGET_NAME}'`,
            select: ["cr6ca_budgetid", "cr6ca_name", "cr6ca_month", "cr6ca_year"],
            orderBy: ["modifiedon desc"],
          });
          if (!planRes.success) return null;

          const canonical = resolveCanonicalBudget(planRes.data);
          if (!canonical) return null;

          const bcRes = await Cr6ca_budgetcategoriesService.getAll({
            filter: `_cr6ca_budget_value eq ${canonical.cr6ca_budgetid} and statecode eq 0`,
            select: ["cr6ca_allocated_amount", "_cr6ca_category_value"],
          });
          if (!bcRes.success) return null;

          const byCategory = new Map<string, number>();
          for (const row of bcRes.data) {
            const categoryId = row._cr6ca_category_value;
            if (!categoryId || byCategory.has(categoryId)) continue;
            byCategory.set(categoryId, row.cr6ca_allocated_amount ?? 0);
          }

          let total = 0;
          for (const value of byCategory.values()) total += value;
          return total;
        })(),
        Cr6ca_categoriesService.getAll({
          filter: "statecode eq 0",
          select: ["cr6ca_categoryid", "cr6ca_name", "cr6ca_color", "cr6ca_icon"],
          orderBy: ["cr6ca_name asc"],
        }),
        Cr6ca_positionsService.getAll({
          filter: "statecode eq 0",
          select: [
            "cr6ca_positionid",
            "cr6ca_quantity",
            "cr6ca_current_price",
            "cr6ca_average_price",
          ],
        }),
        Cr6ca_goalsService.getAll({
          filter: `statecode eq 0 and cr6ca_status eq ${GoalStatusAtiva}`,
          select: ["cr6ca_goalid", "cr6ca_target_amount", "cr6ca_current_amount"],
        }),
      ]);

      if (expRes.success) setExpenses6m(expRes.data);
      if (incRes.success) setIncomesMonth(incRes.data);
      setBudgetAllowed(budgetAllowedRes);
      if (catRes.success) setCategories(catRes.data);
      if (posRes.success) setPositions(posRes.data);
      if (goalRes.success) setGoals(goalRes.data);

      setLoading(false);
    }

    load();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Derived data ─────────────────────────────────────────────────────────

  const expensesThisMonth = expenses6m.filter((e) => {
    if (!e.cr6ca_expense_date) return false;
    return expenseMonthKeyFromIso(e.cr6ca_expense_date) === currentExpenseMonthKey;
  });

  const categoryMap = new Map(categories.map((c) => [c.cr6ca_categoryid, c]));

  // KPI 1: Saldo
  const totalExpensesMonth = expensesThisMonth.reduce(
    (acc, e) => acc + (e.cr6ca_amount ?? 0),
    0
  );
  const totalIncomesMonth = incomesMonth.reduce(
    (acc, i) => acc + (i.cr6ca_amount ?? 0),
    0
  );
  const saldo = totalIncomesMonth - totalExpensesMonth;

  // KPI 2: Orçamento usado
  const budgetAllowedValue = budgetAllowed ?? 0;
  const budgetPct =
    budgetAllowedValue > 0
      ? Math.min((totalExpensesMonth / budgetAllowedValue) * 100, 100)
      : 0;

  // KPI 3: Total investido
  const totalInvestido = positions.reduce(
    (acc, p) => acc + (p.cr6ca_quantity ?? 0) * (p.cr6ca_current_price ?? 0),
    0
  );

  // KPI 4: Metas
  const goalsTotalTarget = goals.reduce(
    (acc, g) => acc + (g.cr6ca_target_amount ?? 0),
    0
  );
  const goalsTotalCurrent = goals.reduce(
    (acc, g) => acc + (g.cr6ca_current_amount ?? 0),
    0
  );
  const goalsPct =
    goalsTotalTarget > 0
      ? Math.min((goalsTotalCurrent / goalsTotalTarget) * 100, 100)
      : 0;

  // ── Doughnut: expenses by category (this month) ───────────────────────────
  const categorySpend = new Map<string, number>();
  for (const e of expensesThisMonth) {
    const catId = e._cr6ca_category_value ?? "__sem_categoria__";
    categorySpend.set(catId, (categorySpend.get(catId) ?? 0) + (e.cr6ca_amount ?? 0));
  }

  const doughnutLabels: string[] = [];
  const doughnutValues: number[] = [];
  const doughnutColors: string[] = [];

  const FALLBACK_COLORS = [
    "#6b7280", "#3b82f6", "#10b981", "#f59e0b",
    "#ef4444", "#8b5cf6", "#ec4899", "#14b8a6",
  ];

  let fallbackIdx = 0;
  categorySpend.forEach((amount, catId) => {
    const cat = categoryMap.get(catId);
    doughnutLabels.push(cat?.cr6ca_name ?? "Sem categoria");
    doughnutValues.push(amount);
    doughnutColors.push(cat?.cr6ca_color ?? FALLBACK_COLORS[fallbackIdx++ % FALLBACK_COLORS.length]);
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

  // ── Bar: expenses by month (last 6 months) ────────────────────────────────
  const spendByMonth = new Map<string, number>();
  for (const mk of expenseMonthKeys6) spendByMonth.set(mk, 0);

  for (const e of expenses6m) {
    if (!e.cr6ca_expense_date) continue;
    const mk = expenseMonthKeyFromIso(e.cr6ca_expense_date);
    if (spendByMonth.has(mk)) {
      spendByMonth.set(mk, (spendByMonth.get(mk) ?? 0) + (e.cr6ca_amount ?? 0));
    }
  }

  const barData = {
    labels: expenseMonthKeys6.map(monthLabel),
    datasets: [
      {
        label: "Gastos (R$)",
        data: expenseMonthKeys6.map((mk) => spendByMonth.get(mk) ?? 0),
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
  const top5 = [...expensesThisMonth]
    .sort((a, b) => (b.cr6ca_amount ?? 0) - (a.cr6ca_amount ?? 0))
    .slice(0, 5);

  // ── Render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Visão consolidada —{" "}
          {new Date().toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
        </p>
      </div>

      {/* ── Seção 1: KPI Cards ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Saldo do mês */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Saldo do mês
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p
              className={cn(
                "text-2xl font-bold",
                saldo >= 0 ? "text-green-600" : "text-red-600"
              )}
            >
              {formatBRL(saldo)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Receitas: {formatBRL(totalIncomesMonth)} · Despesas:{" "}
              {formatBRL(totalExpensesMonth)}
            </p>
          </CardContent>
        </Card>

        {/* Orçamento usado */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Orçamento usado
            </CardTitle>
          </CardHeader>
          <CardContent>
            {budgetAllowed !== null ? (
              <>
                <p className="text-2xl font-bold">
                  {budgetPct.toFixed(0)}%
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatBRL(totalExpensesMonth)} / {formatBRL(budgetAllowedValue)}
                </p>
                <Progress
                  value={budgetPct}
                  className={cn("mt-2 h-2", budgetPct >= 90 && "[&>div]:bg-red-500")}
                />
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Sem dados ainda — configure o orçamento em{" "}
                <span className="font-medium">Orçamento</span>.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Total investido */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total investido
            </CardTitle>
          </CardHeader>
          <CardContent>
            {positions.length > 0 ? (
              <p className="text-2xl font-bold">{formatBRL(totalInvestido)}</p>
            ) : (
              <p className="text-sm text-muted-foreground">
                Sem dados ainda — adicione posições em{" "}
                <span className="font-medium">Portfólio</span>.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Progresso das metas */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Progresso das metas
            </CardTitle>
          </CardHeader>
          <CardContent>
            {goals.length > 0 ? (
              <>
                <p className="text-2xl font-bold">{goalsPct.toFixed(0)}%</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatBRL(goalsTotalCurrent)} / {formatBRL(goalsTotalTarget)}
                </p>
                <Progress value={goalsPct} className="mt-2 h-2" />
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Sem dados ainda — adicione metas em{" "}
                <span className="font-medium">Metas</span>.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Seção 2: Gráficos ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Gastos por categoria */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Gastos por categoria — mês atual</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-center">
            {doughnutValues.length > 0 ? (
              <div className="w-full max-w-xs">
                <Doughnut
                  data={doughnutData}
                  options={{
                    responsive: true,
                    plugins: {
                      legend: { position: "bottom" },
                      tooltip: {
                        callbacks: {
                          label: (ctx) =>
                            ` ${formatBRL(ctx.parsed as number)}`,
                        },
                      },
                    },
                  }}
                />
              </div>
            ) : (
              <p className="py-8 text-sm text-muted-foreground">
                Sem dados ainda — adicione despesas em{" "}
                <span className="font-medium">Despesas</span>.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Gastos por mês */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Gastos por mês — últimos 6 meses</CardTitle>
          </CardHeader>
          <CardContent>
            {expenses6m.length > 0 ? (
              <Bar data={barData} options={barOptions} />
            ) : (
              <p className="py-8 text-sm text-muted-foreground">
                Sem dados ainda — adicione despesas em{" "}
                <span className="font-medium">Despesas</span>.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Seção 3: Top 5 maiores gastos do mês ─────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Top 5 maiores gastos do mês</CardTitle>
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
              {top5.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Sem dados ainda — adicione despesas em{" "}
                    <span className="font-medium">Despesas</span>.
                  </TableCell>
                </TableRow>
              ) : (
                top5.map((expense) => {
                  const cat = categoryMap.get(expense._cr6ca_category_value ?? "");
                  return (
                    <TableRow key={expense.cr6ca_expenseid}>
                      <TableCell className="text-sm">
                        {expense.cr6ca_expense_date
                          ? formatDateBR(expense.cr6ca_expense_date)
                          : "—"}
                      </TableCell>
                      <TableCell className="font-medium">
                        {expense.cr6ca_name ?? "—"}
                      </TableCell>
                      <TableCell>
                        {cat ? (
                          <Badge
                            className="gap-1 text-white"
                            style={{ backgroundColor: cat.cr6ca_color ?? "#6b7280" }}
                          >
                            <DynamicIcon name={cat.cr6ca_icon} className="h-3 w-3" />
                            {cat.cr6ca_name}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-bold">
                        {formatBRL(expense.cr6ca_amount ?? 0)}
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
