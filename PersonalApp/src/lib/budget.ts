import type { Cr6ca_budgets } from "@/generated/models/Cr6ca_budgetsModel";
import type { Cr6ca_budgetcategories } from "@/generated/models/Cr6ca_budgetcategoriesModel";
import type { Cr6ca_categories } from "@/generated/models/Cr6ca_categoriesModel";
import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";

export const CANONICAL_BUDGET_NAME = "Orçamento Padrão";

export type BudgetCardStatus = "ok" | "warning" | "over" | "zero-allocation";

export interface BudgetCardViewModel {
  categoryId: string;
  budgetCategoryId: string;
  name: string;
  color?: string;
  icon?: string;
  allocated: number;
  spent: number;
  utilizationPct: number;
  status: BudgetCardStatus;
  isInactive: boolean;
}

export function resolveCanonicalBudget(budgets: Cr6ca_budgets[]): Cr6ca_budgets | null {
  return (
    budgets.find(
      (budget) =>
        budget.cr6ca_name === CANONICAL_BUDGET_NAME &&
        budget.cr6ca_month == null &&
        budget.cr6ca_year == null
    ) ?? null
  );
}

export function groupSpentByCategory(expenses: Cr6ca_expenses[]): Map<string, number> {
  const totals = new Map<string, number>();

  for (const expense of expenses) {
    const categoryId = expense._cr6ca_category_value;
    if (!categoryId) continue;

    totals.set(categoryId, (totals.get(categoryId) ?? 0) + (expense.cr6ca_amount ?? 0));
  }

  return totals;
}

function getCardStatus(allocated: number, spent: number): BudgetCardStatus {
  if (allocated <= 0) return "zero-allocation";
  if (spent > allocated) return "over";
  if (spent >= allocated * 0.8) return "warning";
  return "ok";
}

function compareBudgetCards(a: BudgetCardViewModel, b: BudgetCardViewModel): number {
  const aHasSpend = a.spent > 0;
  const bHasSpend = b.spent > 0;

  if (aHasSpend !== bHasSpend) {
    return aHasSpend ? -1 : 1;
  }

  if (!aHasSpend && !bHasSpend) {
    const aZeroAllocation = a.allocated <= 0;
    const bZeroAllocation = b.allocated <= 0;

    if (aZeroAllocation !== bZeroAllocation) {
      return aZeroAllocation ? 1 : -1;
    }

    return a.name.localeCompare(b.name, "pt-BR");
  }

  const utilizationDiff = b.utilizationPct - a.utilizationPct;
  if (utilizationDiff !== 0) return utilizationDiff;

  return a.name.localeCompare(b.name, "pt-BR");
}

export function buildBudgetCards(
  budgetCategories: Cr6ca_budgetcategories[],
  categories: Cr6ca_categories[],
  spentByCategory: Map<string, number>
): BudgetCardViewModel[] {
  const categoryById = new Map(categories.map((category) => [category.cr6ca_categoryid, category]));

  return budgetCategories
    .filter((budgetCategory) => budgetCategory._cr6ca_category_value != null)
    .map((budgetCategory) => {
      const categoryId = budgetCategory._cr6ca_category_value as string;
      const category = categoryById.get(categoryId);
      const allocated = budgetCategory.cr6ca_allocated_amount ?? 0;
      const spent = spentByCategory.get(categoryId) ?? 0;

      return {
        categoryId,
        budgetCategoryId: budgetCategory.cr6ca_budgetcategoryid,
        name: category?.cr6ca_name ?? budgetCategory.cr6ca_categoryname ?? "—",
        color: category?.cr6ca_color,
        icon: category?.cr6ca_icon,
        allocated,
        spent,
        utilizationPct: allocated > 0 ? (spent / allocated) * 100 : 0,
        status: getCardStatus(allocated, spent),
        isInactive: budgetCategory.statecode !== 0,
      };
    })
    .sort(compareBudgetCards);
}

export function calculateUnplannedTotal(
  expenses: Cr6ca_expenses[],
  removedCategoryIds: Iterable<string> = []
): number {
  const removed = new Set(removedCategoryIds);

  return expenses.reduce((total, expense) => {
    const categoryId = expense._cr6ca_category_value;
    if (!categoryId || removed.has(categoryId)) {
      return total + (expense.cr6ca_amount ?? 0);
    }
    return total;
  }, 0);
}
