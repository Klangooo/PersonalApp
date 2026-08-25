import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { Cr6ca_budgets } from "@/generated/models/Cr6ca_budgetsModel";
import type { Cr6ca_budgetcategories } from "@/generated/models/Cr6ca_budgetcategoriesModel";
import type { Cr6ca_categories } from "@/generated/models/Cr6ca_categoriesModel";
import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import type { Cr6ca_goals } from "@/generated/models/Cr6ca_goalsModel";
import { Cr6ca_budgetsService } from "@/generated/services/Cr6ca_budgetsService";
import { Cr6ca_budgetcategoriesService } from "@/generated/services/Cr6ca_budgetcategoriesService";
import { Cr6ca_categoriesService } from "@/generated/services/Cr6ca_categoriesService";
import { Cr6ca_expensesService } from "@/generated/services/Cr6ca_expensesService";
import { Cr6ca_goalsService } from "@/generated/services/Cr6ca_goalsService";
import {
  BudgetAddCategoryDialog,
  type BudgetAddCategoryResult,
} from "@/components/budget/BudgetAddCategoryDialog";
import { BudgetPlanGrid } from "@/components/budget/BudgetPlanGrid";
import { BudgetRemoveCategoryDialog } from "@/components/budget/BudgetRemoveCategoryDialog";
import { BudgetSummaryStrip } from "@/components/budget/BudgetSummaryStrip";
import { BudgetUnplannedSummaryCard } from "@/components/budget/BudgetUnplannedSummaryCard";
import { AddAmountDialog } from "@/components/goals/AddAmountDialog";
import { BudgetGoalCard } from "@/components/goals/BudgetGoalCard";
import {
  CANONICAL_BUDGET_NAME,
  buildBudgetCards,
  calculateUnplannedTotal,
  groupSpentByCategory,
  resolveCanonicalBudget,
} from "@/lib/budget";
import { GoalStatus } from "@/lib/goal-helpers";
import { expenseMonthKey, getExpenseMonthBounds } from "@/lib/expense-helpers";

const BUDGET_SELECT = [
  "cr6ca_budgetid",
  "cr6ca_name",
  "cr6ca_month",
  "cr6ca_year",
  "statecode",
  "cr6ca_total_allowed",
] as const;

const BUDGET_CATEGORY_SELECT = [
  "cr6ca_budgetcategoryid",
  "cr6ca_allocated_amount",
  "cr6ca_name",
  "modifiedon",
  "statecode",
  "_cr6ca_budget_value",
  "_cr6ca_category_value",
] as const;

const CATEGORY_SELECT = [
  "cr6ca_categoryid",
  "cr6ca_name",
  "cr6ca_color",
  "cr6ca_icon",
  "cr6ca_type",
  "statecode",
] as const;

const EXPENSE_SELECT = [
  "cr6ca_expenseid",
  "cr6ca_amount",
  "_cr6ca_category_value",
  "cr6ca_expense_date",
] as const;

const GOALS_SELECT = [
  "cr6ca_goalid",
  "cr6ca_name",
  "cr6ca_target_amount",
  "cr6ca_current_amount",
  "cr6ca_target_date",
  "cr6ca_status",
] as const;

function deleteRecordKey<T extends Record<string, string | boolean | null | undefined>>(
  record: T,
  key: string
): T {
  if (!(key in record)) return record;
  const next = { ...record };
  delete next[key];
  return next as T;
}

function filterExpenseCategories(categories: Cr6ca_categories[]): Cr6ca_categories[] {
  return categories
    .filter(
      (category) =>
        category.statecode === 0 &&
        (category.cr6ca_type == null || category.cr6ca_type === 100000000)
    )
    .sort((a, b) => a.cr6ca_name.localeCompare(b.cr6ca_name, "pt-BR"));
}

export default function BudgetPage() {
  const [selectedMonth, setSelectedMonth] = useState<string>(expenseMonthKey(new Date()));

  const [categories, setCategories] = useState<Cr6ca_categories[]>([]);
  const [budgetPlan, setBudgetPlan] = useState<Cr6ca_budgets | null>(null);
  const [budgetCategories, setBudgetCategories] = useState<Cr6ca_budgetcategories[]>([]);
  const [expenses, setExpenses] = useState<Cr6ca_expenses[]>([]);
  const [goals, setGoals] = useState<Cr6ca_goals[]>([]);

  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [planLoading, setPlanLoading] = useState(true);
  const [expensesLoading, setExpensesLoading] = useState(true);
  const [goalsLoading, setGoalsLoading] = useState(true);

  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [expensesError, setExpensesError] = useState<string | null>(null);
  const [goalsError, setGoalsError] = useState<string | null>(null);

  const [categoriesRefreshKey] = useState(0);
  const [planRefreshKey, setPlanRefreshKey] = useState(0);
  const [expenseRefreshKey, setExpenseRefreshKey] = useState(0);
  const [goalRefreshKey, setGoalRefreshKey] = useState(0);

  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [removeDialogBudgetCategory, setRemoveDialogBudgetCategory] =
    useState<Cr6ca_budgetcategories | null>(null);
  const [goalAdjustment, setGoalAdjustment] = useState<{ goal: Cr6ca_goals; mode: "add" | "subtract" } | null>(null);

  const [draftAllocations, setDraftAllocations] = useState<Record<string, string>>({});
  const [allocationErrors, setAllocationErrors] = useState<Record<string, string | null>>({});
  const [savingCategoryIds, setSavingCategoryIds] = useState<Record<string, boolean>>({});
  const [pendingFocusBudgetCategoryId, setPendingFocusBudgetCategoryId] = useState<string | null>(
    null
  );
  const [unsavedChangesWarning, setUnsavedChangesWarning] = useState(false);
  const [creatingPlan, setCreatingPlan] = useState(false);
  const [syncingPlanCategories, setSyncingPlanCategories] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadCategories() {
      setCategoriesLoading(true);
      setCategoryError(null);

      try {
        const result = await Cr6ca_categoriesService.getAll({
          filter: "statecode eq 0 and cr6ca_type eq 100000000",
          select: [...CATEGORY_SELECT],
          orderBy: ["cr6ca_name asc"],
        });

        if (cancelled) return;

        if (!result.success) {
          setCategoryError(result.error?.message ?? "Erro ao carregar categorias.");
          setCategoriesLoading(false);
          return;
        }

        setCategories(result.data);
      } catch (caught) {
        if (cancelled) return;
        setCategoryError(caught instanceof Error ? caught.message : "Erro ao carregar categorias.");
      } finally {
        if (!cancelled) {
          setCategoriesLoading(false);
        }
      }
    }

    loadCategories();
    return () => {
      cancelled = true;
    };
  }, [categoriesRefreshKey]);

  useEffect(() => {
    let cancelled = false;

    async function loadPlan() {
      setPlanLoading(true);
      setPlanError(null);

      try {
        const planResult = await Cr6ca_budgetsService.getAll({
          filter: `statecode eq 0 and cr6ca_name eq '${CANONICAL_BUDGET_NAME}'`,
          select: [...BUDGET_SELECT],
          orderBy: ["modifiedon desc"],
        });

        if (cancelled) return;

        if (!planResult.success) {
          setPlanError(planResult.error?.message ?? "Erro ao carregar o orçamento padrão.");
          setPlanLoading(false);
          return;
        }

        const canonicalPlan = resolveCanonicalBudget(planResult.data);
        setBudgetPlan(canonicalPlan);

        if (!canonicalPlan) {
          setBudgetCategories([]);
          setPlanLoading(false);
          return;
        }

        const categoriesResult = await Cr6ca_budgetcategoriesService.getAll({
          filter: `_cr6ca_budget_value eq ${canonicalPlan.cr6ca_budgetid}`,
          select: [...BUDGET_CATEGORY_SELECT],
          orderBy: ["cr6ca_name asc"],
        });

        if (cancelled) return;

        if (!categoriesResult.success) {
          setPlanError(
            categoriesResult.error?.message ?? "Erro ao carregar categorias do orçamento."
          );
          setPlanLoading(false);
          return;
        }

        setBudgetCategories(categoriesResult.data);
      } catch (caught) {
        if (cancelled) return;
        setPlanError(
          caught instanceof Error ? caught.message : "Erro ao carregar o orçamento padrão."
        );
      } finally {
        if (!cancelled) {
          setPlanLoading(false);
        }
      }
    }

    loadPlan();
    return () => {
      cancelled = true;
    };
  }, [planRefreshKey]);

  useEffect(() => {
    let cancelled = false;

    async function loadExpenses() {
      setExpensesLoading(true);
      setExpensesError(null);

      try {
        const { start, endExclusive } = getExpenseMonthBounds(selectedMonth);

        const result = await Cr6ca_expensesService.getAll({
          filter:
            `statecode eq 0 and cr6ca_expense_date ge ${start}T00:00:00Z ` +
            `and cr6ca_expense_date lt ${endExclusive}T00:00:00Z`,
          select: [...EXPENSE_SELECT],
        });

        if (cancelled) return;

        if (!result.success) {
          setExpensesError(result.error?.message ?? "Erro ao carregar despesas do mês.");
          setExpensesLoading(false);
          return;
        }

        setExpenses(result.data);
      } catch (caught) {
        if (cancelled) return;
        setExpensesError(
          caught instanceof Error ? caught.message : "Erro ao carregar despesas do mês."
        );
      } finally {
        if (!cancelled) {
          setExpensesLoading(false);
        }
      }
    }

    loadExpenses();
    return () => {
      cancelled = true;
    };
  }, [expenseRefreshKey, selectedMonth]);

  useEffect(() => {
    let cancelled = false;

    async function loadGoals() {
      setGoalsLoading(true);
      setGoalsError(null);

      try {
        const result = await Cr6ca_goalsService.getAll({
          filter: `statecode eq 0 and cr6ca_status eq ${GoalStatus.Ativa}`,
          select: [...GOALS_SELECT],
          orderBy: ["cr6ca_name asc"],
        });

        if (cancelled) return;

        if (!result.success) {
          setGoalsError(result.error?.message ?? "Erro ao carregar metas.");
          setGoalsLoading(false);
          return;
        }

        setGoals(result.data);
      } catch (caught) {
        if (cancelled) return;
        setGoalsError(caught instanceof Error ? caught.message : "Erro ao carregar metas.");
      } finally {
        if (!cancelled) {
          setGoalsLoading(false);
        }
      }
    }

    loadGoals();
    return () => {
      cancelled = true;
    };
  }, [goalRefreshKey]);

  const spentByCategory = useMemo(() => groupSpentByCategory(expenses), [expenses]);

  const normalizedBudgetCategories = useMemo(() => {
    const byCategoryId = new Map<string, Cr6ca_budgetcategories>();
    const withoutCategory: Cr6ca_budgetcategories[] = [];

    for (const budgetCategory of budgetCategories) {
      const categoryId = budgetCategory._cr6ca_category_value;
      if (!categoryId) {
        withoutCategory.push(budgetCategory);
        continue;
      }

      const current = byCategoryId.get(categoryId);
      if (!current) {
        byCategoryId.set(categoryId, budgetCategory);
        continue;
      }

      if (current.statecode !== 0 && budgetCategory.statecode === 0) {
        byCategoryId.set(categoryId, budgetCategory);
      }
    }

    return [...byCategoryId.values(), ...withoutCategory];
  }, [budgetCategories]);

  const budgetCards = useMemo(
    () => buildBudgetCards(normalizedBudgetCategories, categories, spentByCategory),
    [normalizedBudgetCategories, categories, spentByCategory]
  );

  const activeBudgetCards = useMemo(
    () => budgetCards.filter((card) => !card.isInactive),
    [budgetCards]
  );

  const plannedTotal = useMemo(
    () => activeBudgetCards.reduce((total, card) => total + card.allocated, 0),
    [activeBudgetCards]
  );

  const spentTotal = useMemo(
    () => expenses.reduce((total, expense) => total + (expense.cr6ca_amount ?? 0), 0),
    [expenses]
  );

  const unplannedTotal = useMemo(() => {
    const removedCategoryIds = budgetCards
      .filter((card) => card.isInactive)
      .map((card) => card.categoryId);
    return calculateUnplannedTotal(expenses, removedCategoryIds);
  }, [budgetCards, expenses]);

  const activePlanCategoryIds = useMemo(
    () => new Set(activeBudgetCards.map((card) => card.categoryId)),
    [activeBudgetCards]
  );

  const availableCategories = useMemo(
    () =>
      filterExpenseCategories(categories).filter(
        (category) => !activePlanCategoryIds.has(category.cr6ca_categoryid)
      ),
    [activePlanCategoryIds, categories]
  );

  const hasDirtyAllocations = Object.keys(draftAllocations).length > 0;

  useEffect(() => {
    if (!hasDirtyAllocations) {
      setUnsavedChangesWarning(false);
    }
  }, [hasDirtyAllocations]);

  useEffect(() => {
    const validBudgetCategoryIds = new Set(budgetCards.map((card) => card.budgetCategoryId));

    setDraftAllocations((current) => {
      const nextEntries = Object.entries(current).filter(([budgetCategoryId]) =>
        validBudgetCategoryIds.has(budgetCategoryId)
      );
      if (nextEntries.length === Object.keys(current).length) {
        return current;
      }
      return Object.fromEntries(nextEntries);
    });

    setAllocationErrors((current) => {
      const nextEntries = Object.entries(current).filter(([budgetCategoryId]) =>
        validBudgetCategoryIds.has(budgetCategoryId)
      );
      if (nextEntries.length === Object.keys(current).length) {
        return current;
      }
      return Object.fromEntries(nextEntries);
    });

    setSavingCategoryIds((current) => {
      const nextEntries = Object.entries(current).filter(([budgetCategoryId]) =>
        validBudgetCategoryIds.has(budgetCategoryId)
      );
      if (nextEntries.length === Object.keys(current).length) {
        return current;
      }
      return Object.fromEntries(nextEntries);
    });
  }, [budgetCards]);

  const ensureCanonicalBudgetPlan = useCallback(async (): Promise<Cr6ca_budgets | null> => {
    if (budgetPlan) {
      return budgetPlan;
    }

    if (creatingPlan) {
      return null;
    }

    setCreatingPlan(true);
    setPlanError(null);

    try {
      const result = await Cr6ca_budgetsService.create({
        cr6ca_name: CANONICAL_BUDGET_NAME,
        statecode: 0,
        statuscode: 1,
      } as Parameters<typeof Cr6ca_budgetsService.create>[0]);

      if (!result.success) {
        setPlanError(result.error?.message ?? "Erro ao criar o orçamento padrão.");
        return null;
      }

      const createdPlan = result.data as Cr6ca_budgets;
      setBudgetPlan(createdPlan);
      setPlanRefreshKey((current) => current + 1);
      return createdPlan;
    } catch (caught) {
      setPlanError(caught instanceof Error ? caught.message : "Erro ao criar o orçamento padrão.");
      return null;
    } finally {
      setCreatingPlan(false);
    }
  }, [budgetPlan, creatingPlan]);

  const ensureAllCategoriesInPlan = useCallback(async () => {
    if (syncingPlanCategories || categoriesLoading || planLoading || categoryError || planError) {
      return;
    }

    const expenseCategories = filterExpenseCategories(categories);
    if (expenseCategories.length === 0) {
      return;
    }

    if (budgetPlan) {
      return;
    }

    const plan = await ensureCanonicalBudgetPlan();
    if (!plan) {
      return;
    }

    const budgetCategoryByCategoryId = new Map(
      normalizedBudgetCategories
        .filter((budgetCategory) => budgetCategory._cr6ca_category_value != null)
        .map((budgetCategory) => [budgetCategory._cr6ca_category_value as string, budgetCategory])
    );

    const categoriesToCreate = expenseCategories.filter(
      (category) => !budgetCategoryByCategoryId.has(category.cr6ca_categoryid)
    );
    if (categoriesToCreate.length === 0) {
      return;
    }

    setSyncingPlanCategories(true);
    setPlanError(null);

    try {
      for (const category of categoriesToCreate) {
        const createResult = await Cr6ca_budgetcategoriesService.create({
          cr6ca_allocated_amount: 0,
          cr6ca_name: category.cr6ca_name,
          statecode: 0,
          statuscode: 1,
          "cr6ca_budget@odata.bind": `/cr6ca_budgets(${plan.cr6ca_budgetid})`,
          "cr6ca_category@odata.bind": `/cr6ca_categories(${category.cr6ca_categoryid})`,
        } as Parameters<typeof Cr6ca_budgetcategoriesService.create>[0]);

        if (!createResult.success) {
          setPlanError(
            createResult.error?.message ??
              `Erro ao incluir categoria ${category.cr6ca_name} no orçamento.`
          );
          return;
        }
      }

      setPlanRefreshKey((current) => current + 1);
    } catch (caught) {
      setPlanError(
        caught instanceof Error
          ? caught.message
          : "Erro ao sincronizar categorias no orçamento padrão."
      );
    } finally {
      setSyncingPlanCategories(false);
    }
  }, [
    syncingPlanCategories,
    categoriesLoading,
    planLoading,
    categoryError,
    planError,
    categories,
    budgetPlan,
    normalizedBudgetCategories,
    ensureCanonicalBudgetPlan,
  ]);

  useEffect(() => {
    void ensureAllCategoriesInPlan();
  }, [ensureAllCategoriesInPlan]);

  function handleMonthChange(value: string) {
    if (hasDirtyAllocations) {
      setUnsavedChangesWarning(true);
      return;
    }

    setUnsavedChangesWarning(false);
    setSelectedMonth(value);
  }

  function handleAllocationChange(cardId: string, value: string) {
    setDraftAllocations((current) => ({ ...current, [cardId]: value }));
    setAllocationErrors((current) => deleteRecordKey(current, cardId));
  }

  function handleAllocationFocus(cardId: string) {
    if (pendingFocusBudgetCategoryId === cardId) {
      setPendingFocusBudgetCategoryId(null);
    }
  }

  async function handleAllocationBlur(card: (typeof budgetCards)[number], allocation: number) {
    if (allocation === card.allocated) {
      setDraftAllocations((current) => deleteRecordKey(current, card.budgetCategoryId));
      return;
    }

    setSavingCategoryIds((current) => ({ ...current, [card.budgetCategoryId]: true }));
    setAllocationErrors((current) => deleteRecordKey(current, card.budgetCategoryId));

    try {
      const result = await Cr6ca_budgetcategoriesService.update(card.budgetCategoryId, {
        cr6ca_allocated_amount: allocation,
      } as Parameters<typeof Cr6ca_budgetcategoriesService.update>[1]);

      if (!result.success) {
        setAllocationErrors((current) => ({
          ...current,
          [card.budgetCategoryId]: result.error?.message ?? "Erro ao salvar a alocação.",
        }));
        return;
      }

      setDraftAllocations((current) => deleteRecordKey(current, card.budgetCategoryId));
      setPlanRefreshKey((current) => current + 1);
    } catch (caught) {
      setAllocationErrors((current) => ({
        ...current,
        [card.budgetCategoryId]:
          caught instanceof Error ? caught.message : "Erro ao salvar a alocação.",
      }));
    } finally {
      setSavingCategoryIds((current) => deleteRecordKey(current, card.budgetCategoryId));
    }
  }

  function handleRemoveCategory(cardId: string) {
    const budgetCategory = budgetCategories.find(
      (item) => item.cr6ca_budgetcategoryid === cardId
    );
    if (budgetCategory) {
      setRemoveDialogBudgetCategory(budgetCategory);
    }
  }

  function handleRemovedCategory() {
    setPlanRefreshKey((current) => current + 1);
  }

  function handleAddedCategory(result: BudgetAddCategoryResult) {
    setPendingFocusBudgetCategoryId(result.budgetCategoryId);
    setPlanRefreshKey((current) => current + 1);
  }

  function handleAdjustGoal(goal: Cr6ca_goals, mode: "add" | "subtract") {
    setGoalAdjustment({ goal, mode });
  }

  async function handleConfirmGoalAdjustment(valueDelta: number) {
    if (!goalAdjustment) return;
    const current = goalAdjustment.goal.cr6ca_current_amount ?? 0;
    const nextCurrent =
      goalAdjustment.mode === "subtract"
        ? Math.max(0, current - valueDelta)
        : current + valueDelta;
    const target = goalAdjustment.goal.cr6ca_target_amount ?? 0;
    const updateData: Partial<Cr6ca_goals> = {
      cr6ca_current_amount: nextCurrent,
    };
    if (target > 0 && nextCurrent >= target) {
      updateData.cr6ca_status = GoalStatus.Concluida as Cr6ca_goals["cr6ca_status"];
    } else if (goalAdjustment.goal.cr6ca_status === GoalStatus.Concluida) {
      updateData.cr6ca_status = GoalStatus.Ativa as Cr6ca_goals["cr6ca_status"];
    }

    const res = await Cr6ca_goalsService.update(goalAdjustment.goal.cr6ca_goalid, updateData as any);
    if (res.success) {
      setGoalAdjustment(null);
      setGoalRefreshKey((currentKey) => currentKey + 1);
      return;
    }

    throw new Error(res.error?.message ?? "Erro ao atualizar a meta.");
  }

  async function handleOpenAddCategoryDialog() {
    if (!budgetPlan) {
      const createdPlan = await ensureCanonicalBudgetPlan();
      if (!createdPlan) {
        return;
      }
    }

    setAddDialogOpen(true);
  }

  const summaryRemaining = plannedTotal - spentTotal;
  const canAddCategory =
    !categoriesLoading &&
    !planLoading &&
    !creatingPlan &&
    !syncingPlanCategories &&
    availableCategories.length > 0 &&
    !categoryError;

  const showEmptyState = !planLoading && budgetCards.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">Orçamento</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Input
            type="month"
            value={selectedMonth}
            onChange={(event) => handleMonthChange(event.currentTarget.value)}
            className="w-44"
          />

          <Button onClick={handleOpenAddCategoryDialog} disabled={!canAddCategory}>
            {creatingPlan ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <PlusCircle className="mr-2 h-4 w-4" />
            )}
            Adicionar categoria
          </Button>
        </div>
      </div>

      {unsavedChangesWarning && hasDirtyAllocations ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Alterações não salvas. Salve o campo em edição antes de trocar o mês.
        </div>
      ) : null}

      {planError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{planError}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => setPlanRefreshKey((k) => k + 1)}>
              Tentar novamente
            </Button>
          </div>
        </div>
      ) : null}

      {expensesError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{expensesError}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setExpenseRefreshKey((k) => k + 1)}
            >
              Recarregar mês
            </Button>
          </div>
        </div>
      ) : null}

      {categoryError ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {categoryError}
        </div>
      ) : null}

      {expensesLoading ? (
        <p className="text-xs text-muted-foreground">Atualizando despesas do mês...</p>
      ) : null}

      {syncingPlanCategories ? (
        <p className="text-xs text-muted-foreground">
          Sincronizando categorias no plano padrão...
        </p>
      ) : null}

      <BudgetSummaryStrip planned={plannedTotal} spent={spentTotal} remaining={summaryRemaining} />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Metas do Orçamento</CardTitle>
        </CardHeader>
        <CardContent>
          {goalsLoading ? (
            <p className="text-sm text-muted-foreground">Carregando metas...</p>
          ) : goalsError ? (
            <p className="text-sm text-destructive">{goalsError}</p>
          ) : goals.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma meta ativa encontrada.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {goals.map((goal) => (
                <BudgetGoalCard key={goal.cr6ca_goalid} goal={goal} onAdjust={handleAdjustGoal} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {planLoading && budgetCards.length === 0 ? (
        <Card>
          <CardContent className="flex items-center gap-3 py-8 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Carregando plano de orçamento...
          </CardContent>
        </Card>
      ) : showEmptyState ? (
        <Card>
          <CardHeader>
            <CardTitle>{budgetPlan ? "Plano sem categorias" : "Nenhum plano cadastrado"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {budgetPlan
                ? "Adicione a primeira categoria ao plano para começar."
                : "O plano padrão ainda não existe. Adicione a primeira categoria para criá-lo."}
            </p>
            <Button onClick={handleOpenAddCategoryDialog} disabled={!canAddCategory}>
              Adicionar categoria
            </Button>
          </CardContent>
        </Card>
      ) : (
        <BudgetPlanGrid
          cards={budgetCards}
          allocationValues={draftAllocations}
          autoFocusBudgetCategoryId={pendingFocusBudgetCategoryId}
          errorByBudgetCategoryId={allocationErrors}
          savingByBudgetCategoryId={savingCategoryIds}
          onAllocationChange={(card, value) => handleAllocationChange(card.budgetCategoryId, value)}
          onAllocationFocus={(card) => handleAllocationFocus(card.budgetCategoryId)}
          onEdit={handleAllocationBlur}
          onRemove={(card) => handleRemoveCategory(card.budgetCategoryId)}
        />
      )}

      <BudgetUnplannedSummaryCard amount={unplannedTotal} />

      <BudgetAddCategoryDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        budgetPlanId={budgetPlan?.cr6ca_budgetid ?? null}
        availableCategories={availableCategories}
        onAdded={handleAddedCategory}
      />

      <BudgetRemoveCategoryDialog
        open={removeDialogBudgetCategory != null}
        onOpenChange={(open) => {
          if (!open) {
            setRemoveDialogBudgetCategory(null);
          }
        }}
        budgetCategory={removeDialogBudgetCategory}
        onRemoved={handleRemovedCategory}
      />

      <AddAmountDialog
        open={goalAdjustment != null}
        onOpenChange={(open) => {
          if (!open) setGoalAdjustment(null);
        }}
        goalName={goalAdjustment?.goal.cr6ca_name ?? ""}
        currentAmount={goalAdjustment?.goal.cr6ca_current_amount ?? 0}
        targetAmount={goalAdjustment?.goal.cr6ca_target_amount ?? 0}
        mode={goalAdjustment?.mode ?? "add"}
        onConfirm={handleConfirmGoalAdjustment}
      />
    </div>
  );
}
