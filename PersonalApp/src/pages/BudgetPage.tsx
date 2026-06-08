import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import type { Cr6ca_budgets } from "@/generated/models/Cr6ca_budgetsModel";
import type { Cr6ca_budgetcategories } from "@/generated/models/Cr6ca_budgetcategoriesModel";
import type { Cr6ca_categories } from "@/generated/models/Cr6ca_categoriesModel";
import { Cr6ca_budgetsService } from "@/generated/services/Cr6ca_budgetsService";
import { Cr6ca_budgetcategoriesService } from "@/generated/services/Cr6ca_budgetcategoriesService";
import { Cr6ca_categoriesService } from "@/generated/services/Cr6ca_categoriesService";
import { Cr6ca_expensesService } from "@/generated/services/Cr6ca_expensesService";
import { DynamicIcon } from "@/lib/icon";
import { formatBRL, monthKey } from "@/lib/utils";

export default function BudgetPage() {
  const [selectedMonth, setSelectedMonth] = useState<string>(monthKey(new Date()));
  const [refreshKey, setRefreshKey] = useState(0);

  const [categories, setCategories] = useState<Cr6ca_categories[]>([]);
  const [budget, setBudget] = useState<Cr6ca_budgets | null>(null);
  const [budgetCategories, setBudgetCategories] = useState<Cr6ca_budgetcategories[]>([]);

  const [totalAllowed, setTotalAllowed] = useState<string>("");
  const [categoryAllocations, setCategoryAllocations] = useState<Record<string, string>>({});
  const [spentByCategory, setSpentByCategory] = useState<Map<string, number>>(new Map());
  const [totalSpent, setTotalSpent] = useState<number>(0);

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Load expense categories once
  useEffect(() => {
    async function loadCategories() {
      const res = await Cr6ca_categoriesService.getAll({
        filter: "statecode eq 0 and cr6ca_type eq 100000000",
        select: ["cr6ca_categoryid", "cr6ca_name", "cr6ca_color", "cr6ca_icon"],
        orderBy: ["cr6ca_name asc"],
      });
      if (res.success) setCategories(res.data);
    }
    loadCategories();
  }, []);

  // Load budget, budget categories and expenses when month or refreshKey changes
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);

      const [year, monthNum] = selectedMonth.split("-").map(Number);

      // 1. Fetch budget for this month
      const budgetRes = await Cr6ca_budgetsService.getAll({
        filter: `cr6ca_month eq ${monthNum} and cr6ca_year eq ${year} and statecode eq 0`,
        select: [
          "cr6ca_budgetid",
          "cr6ca_name",
          "cr6ca_month",
          "cr6ca_year",
          "cr6ca_total_allowed",
        ],
      });

      let currentBudget: Cr6ca_budgets | null = null;
      let currentBudgetCategories: Cr6ca_budgetcategories[] = [];

      if (budgetRes.success && budgetRes.data.length > 0) {
        currentBudget = budgetRes.data[0];

        // 2. Fetch budget categories
        const bcRes = await Cr6ca_budgetcategoriesService.getAll({
          filter: `_cr6ca_budget_value eq ${currentBudget.cr6ca_budgetid} and statecode eq 0`,
          select: [
            "cr6ca_budgetcategoryid",
            "cr6ca_allocated_amount",
            "_cr6ca_category_value",
            "_cr6ca_budget_value",
            "cr6ca_name",
          ],
        });
        if (bcRes.success) currentBudgetCategories = bcRes.data;
      }

      // 3. Fetch expenses for the month to compute spending per category
      const nextMonthNum = monthNum === 12 ? 1 : monthNum + 1;
      const nextYearNum = monthNum === 12 ? year + 1 : year;
      const start = `${year}-${String(monthNum).padStart(2, "0")}-01T00:00:00Z`;
      const end = `${nextYearNum}-${String(nextMonthNum).padStart(2, "0")}-01T00:00:00Z`;

      const expRes = await Cr6ca_expensesService.getAll({
        filter: `statecode eq 0 and cr6ca_expense_date ge ${start} and cr6ca_expense_date lt ${end}`,
        select: ["cr6ca_expenseid", "cr6ca_amount", "_cr6ca_category_value"],
      });

      const spentMap = new Map<string, number>();
      let spent = 0;
      if (expRes.success) {
        for (const exp of expRes.data) {
          const catId = exp._cr6ca_category_value ?? "";
          const amt = exp.cr6ca_amount ?? 0;
          spent += amt;
          if (catId) spentMap.set(catId, (spentMap.get(catId) ?? 0) + amt);
        }
      }

      if (cancelled) return;

      // Build allocations map from loaded budget categories
      const allocs: Record<string, string> = {};
      for (const bc of currentBudgetCategories) {
        if (bc._cr6ca_category_value) {
          allocs[bc._cr6ca_category_value] =
            bc.cr6ca_allocated_amount != null ? String(bc.cr6ca_allocated_amount) : "";
        }
      }

      setBudget(currentBudget);
      setBudgetCategories(currentBudgetCategories);
      setTotalAllowed(
        currentBudget?.cr6ca_total_allowed != null
          ? String(currentBudget.cr6ca_total_allowed)
          : ""
      );
      setCategoryAllocations(allocs);
      setSpentByCategory(spentMap);
      setTotalSpent(spent);
      setLoading(false);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [selectedMonth, refreshKey]);

  async function handleSave() {
    setSaving(true);
    setError(null);

    const [year, monthNum] = selectedMonth.split("-").map(Number);
    const mm = String(monthNum).padStart(2, "0");
    const yyyy = String(year);
    const allowed = parseFloat(totalAllowed) || 0;

    // Create or update the budget record
    let budgetId = budget?.cr6ca_budgetid;

    if (!budgetId) {
      const res = await Cr6ca_budgetsService.create({
        cr6ca_name: `Orçamento ${mm}/${yyyy}`,
        cr6ca_month: monthNum,
        cr6ca_year: year,
        cr6ca_total_allowed: allowed,
      } as any);

      if (!res.success) {
        setError(res.error?.message ?? "Erro ao criar orçamento.");
        setSaving(false);
        return;
      }
      budgetId = res.data.cr6ca_budgetid;
    } else {
      const res = await Cr6ca_budgetsService.update(budgetId, {
        cr6ca_total_allowed: allowed,
      } as any);

      if (!res.success) {
        setError(res.error?.message ?? "Erro ao atualizar orçamento.");
        setSaving(false);
        return;
      }
    }

    // Upsert budget categories for each category with allocation > 0
    const existingMap = new Map(
      budgetCategories.map((bc) => [bc._cr6ca_category_value ?? "", bc])
    );

    for (const cat of categories) {
      const catId = cat.cr6ca_categoryid;
      const alloc = parseFloat(categoryAllocations[catId] ?? "") || 0;
      if (alloc <= 0) continue;

      const existing = existingMap.get(catId);
      if (existing) {
        await Cr6ca_budgetcategoriesService.update(existing.cr6ca_budgetcategoryid, {
          cr6ca_allocated_amount: alloc,
        } as any);
      } else {
        await Cr6ca_budgetcategoriesService.create({
          cr6ca_name: `${cat.cr6ca_name} ${mm}/${yyyy}`,
          cr6ca_allocated_amount: alloc,
          "cr6ca_Budget@odata.bind": `/cr6ca_budgets(${budgetId})`,
          "cr6ca_Category@odata.bind": `/cr6ca_categories(${catId})`,
        } as any);
      }
    }

    setSaving(false);
    setRefreshKey((k) => k + 1);
  }

  const allowed = parseFloat(totalAllowed) || 0;
  const remaining = allowed - totalSpent;
  const overallPct = allowed > 0 ? Math.min((totalSpent / allowed) * 100, 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Orçamento Mensal</h1>
        <div className="flex items-center gap-3">
          <Input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="w-44"
          />
          <Button onClick={handleSave} disabled={saving || loading}>
            <Save className="mr-2 h-4 w-4" />
            {saving ? "Salvando…" : "Salvar orçamento"}
          </Button>
        </div>
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      {/* Overview card */}
      <Card>
        <CardHeader>
          <CardTitle>Visão Geral</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            {/* Total permitido — editable */}
            <div className="space-y-1">
              <Label htmlFor="total-allowed" className="text-sm text-muted-foreground">
                Total permitido
              </Label>
              <Input
                id="total-allowed"
                type="number"
                min="0"
                step="0.01"
                value={totalAllowed}
                onChange={(e) => setTotalAllowed(e.target.value)}
                placeholder="0,00"
                className="text-lg font-semibold"
              />
            </div>

            {/* Total gasto */}
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Total gasto no mês</p>
              <p className="text-2xl font-bold">{formatBRL(totalSpent)}</p>
            </div>

            {/* Restante */}
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Restante</p>
              <p
                className={`text-2xl font-bold ${remaining < 0 ? "text-red-500" : "text-green-600"}`}
              >
                {formatBRL(remaining)}
              </p>
            </div>
          </div>

          {/* Overall progress bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>{formatBRL(totalSpent)} gastos</span>
              <span>{Math.round(overallPct)}%</span>
            </div>
            <Progress value={overallPct} />
          </div>
        </CardContent>
      </Card>

      {/* Category allocation card */}
      <Card>
        <CardHeader>
          <CardTitle>Alocação por Categoria</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-muted-foreground">Carregando…</p>
          ) : categories.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">
              Nenhuma categoria de despesa encontrada.
            </p>
          ) : (
            <div className="space-y-3">
              {categories.map((cat) => {
                const catId = cat.cr6ca_categoryid;
                const allocStr = categoryAllocations[catId] ?? "";
                const allocAmount = parseFloat(allocStr) || 0;
                const spent = spentByCategory.get(catId) ?? 0;
                const pct = allocAmount > 0 ? Math.min((spent / allocAmount) * 100, 100) : 0;
                const pctDisplay = allocAmount > 0 ? Math.round((spent / allocAmount) * 100) : 0;

                return (
                  <div key={catId} className="space-y-2 rounded-lg border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      {/* Category badge */}
                      <div className="flex items-center gap-2">
                        <span
                          className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full"
                          style={{ backgroundColor: cat.cr6ca_color ?? "#6b7280" }}
                        >
                          <DynamicIcon name={cat.cr6ca_icon} className="h-4 w-4 text-white" />
                        </span>
                        <span className="font-medium">{cat.cr6ca_name}</span>
                      </div>

                      {/* Right: allocation input + spent + badge */}
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2">
                          <Label className="text-sm text-muted-foreground whitespace-nowrap">
                            Alocado
                          </Label>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={allocStr}
                            onChange={(e) =>
                              setCategoryAllocations((prev) => ({
                                ...prev,
                                [catId]: e.target.value,
                              }))
                            }
                            placeholder="0,00"
                            className="w-32"
                          />
                        </div>
                        <span className="text-sm text-muted-foreground whitespace-nowrap">
                          Gasto: {formatBRL(spent)}
                        </span>
                        <Badge
                          variant={
                            pctDisplay >= 100
                              ? "destructive"
                              : pctDisplay >= 80
                                ? "default"
                                : "secondary"
                          }
                        >
                          {pctDisplay}%
                        </Badge>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <Progress value={pct} />
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
