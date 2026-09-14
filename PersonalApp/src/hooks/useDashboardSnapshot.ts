import { useEffect, useState } from "react";
import type { Cr6ca_assets } from "@/generated/models/Cr6ca_assetsModel";
import type { Cr6ca_categories } from "@/generated/models/Cr6ca_categoriesModel";
import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import type { Cr6ca_goals } from "@/generated/models/Cr6ca_goalsModel";
import type { Cr6ca_incomes } from "@/generated/models/Cr6ca_incomesModel";
import type { Cr6ca_positions } from "@/generated/models/Cr6ca_positionsModel";
import type { Cr6ca_rf_contributions } from "@/generated/models/Cr6ca_rf_contributionsModel";
import type { Cr6ca_wealthadjustments } from "@/generated/models/Cr6ca_wealthadjustmentsModel";
import { Cr6ca_assetsService } from "@/generated/services/Cr6ca_assetsService";
import { Cr6ca_budgetcategoriesService } from "@/generated/services/Cr6ca_budgetcategoriesService";
import { Cr6ca_budgetsService } from "@/generated/services/Cr6ca_budgetsService";
import { Cr6ca_categoriesService } from "@/generated/services/Cr6ca_categoriesService";
import { Cr6ca_expensesService } from "@/generated/services/Cr6ca_expensesService";
import { Cr6ca_goalsService } from "@/generated/services/Cr6ca_goalsService";
import { Cr6ca_incomesService } from "@/generated/services/Cr6ca_incomesService";
import { Cr6ca_positionsService } from "@/generated/services/Cr6ca_positionsService";
import { Cr6ca_rf_contributionsService } from "@/generated/services/Cr6ca_rf_contributionsService";
import { Cr6ca_wealthadjustmentsService } from "@/generated/services/Cr6ca_wealthadjustmentsService";
import {
  buildTransactionalCutoffFilter,
  buildWealthAdjustmentsFilter,
} from "@/lib/accumulated-wealth-helpers";
import { CANONICAL_BUDGET_NAME, resolveCanonicalBudget } from "@/lib/budget";

const INCOME_SELECT = ["cr6ca_incomeid", "cr6ca_amount", "cr6ca_income_date", "cr6ca_source"];
const EXPENSE_SELECT = ["cr6ca_expenseid", "cr6ca_amount", "cr6ca_expense_date"];
const ASSET_SELECT = ["cr6ca_assetid", "cr6ca_type", "cr6ca_name", "cr6ca_ticker"];
const CATEGORY_SELECT = ["cr6ca_categoryid", "cr6ca_name", "cr6ca_color", "cr6ca_icon"];
const POSITION_SELECT = [
  "cr6ca_positionid",
  "cr6ca_quantity",
  "cr6ca_average_price",
  "cr6ca_current_price",
  "_cr6ca_asset_value",
];
const RF_SELECT = ["cr6ca_rf_contributionid", "cr6ca_principal", "cr6ca_current_value", "_cr6ca_asset_value"];
const GOAL_SELECT = [
  "cr6ca_goalid",
  "cr6ca_name",
  "cr6ca_current_amount",
  "cr6ca_target_amount",
  "cr6ca_status",
];
const ADJUSTMENT_SELECT = [
  "cr6ca_wealthadjustmentid",
  "cr6ca_name",
  "cr6ca_amount",
  "cr6ca_direction",
  "cr6ca_effective_date",
  "cr6ca_notes",
];

export interface DashboardSnapshot {
  assets: Cr6ca_assets[];
  categories: Cr6ca_categories[];
  positions: Cr6ca_positions[];
  rfContributions: Cr6ca_rf_contributions[];
  goals: Cr6ca_goals[];
  manualAdjustments: Cr6ca_wealthadjustments[];
  wealthIncomes: Cr6ca_incomes[];
  wealthExpenses: Cr6ca_expenses[];
  budgetAllowed: number | null;
}

export type SnapshotSource =
  | "assets"
  | "categories"
  | "positions"
  | "rfContributions"
  | "goals"
  | "manualAdjustments"
  | "wealthIncomes"
  | "wealthExpenses"
  | "budget";

type SourceResult<T> =
  | { success: true; data: T }
  | { success: false; error?: { message?: string } };

const EMPTY_SNAPSHOT: DashboardSnapshot = {
  assets: [],
  categories: [],
  positions: [],
  rfContributions: [],
  goals: [],
  manualAdjustments: [],
  wealthIncomes: [],
  wealthExpenses: [],
  budgetAllowed: null,
};

async function loadBudgetAllowed(): Promise<SourceResult<number | null>> {
  try {
    const planRes = await Cr6ca_budgetsService.getAll({
      filter: `statecode eq 0 and cr6ca_name eq '${CANONICAL_BUDGET_NAME}'`,
      select: ["cr6ca_budgetid", "cr6ca_name", "cr6ca_month", "cr6ca_year"],
      orderBy: ["modifiedon desc"],
    });
    if (!planRes.success) return { success: false, error: planRes.error };

    const canonical = resolveCanonicalBudget(planRes.data);
    if (!canonical) return { success: true, data: null };

    const bcRes = await Cr6ca_budgetcategoriesService.getAll({
      filter: `_cr6ca_budget_value eq ${canonical.cr6ca_budgetid} and statecode eq 0`,
      select: ["cr6ca_allocated_amount", "_cr6ca_category_value"],
    });
    if (!bcRes.success) return { success: false, error: bcRes.error };

    const byCategory = new Map<string, number>();
    for (const row of bcRes.data) {
      const categoryId = row._cr6ca_category_value;
      if (!categoryId || byCategory.has(categoryId)) continue;
      byCategory.set(categoryId, (row.cr6ca_allocated_amount as unknown as number) ?? 0);
    }

    let total = 0;
    for (const value of byCategory.values()) total += value;

    return { success: true, data: total };
  } catch (error) {
    return {
      success: false,
      error: { message: error instanceof Error ? error.message : undefined },
    };
  }
}

async function toSourceResult<T>(promise: Promise<SourceResult<T>>): Promise<SourceResult<T>> {
  try {
    return await promise;
  } catch (error) {
    return {
      success: false,
      error: { message: error instanceof Error ? error.message : undefined },
    };
  }
}

function errorMessage(res: SourceResult<unknown>, fallback: string): string {
  return res.success === false ? res.error?.message ?? fallback : fallback;
}

export function useDashboardSnapshot(): {
  data: DashboardSnapshot;
  loading: boolean;
  errors: Partial<Record<SnapshotSource, string>>;
} {
  const [data, setData] = useState<DashboardSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<Partial<Record<SnapshotSource, string>>>({});

  useEffect(() => {
    async function load() {
      setLoading(true);

      const [
        assetsRes,
        categoriesRes,
        positionsRes,
        rfContributionsRes,
        goalsRes,
        manualAdjustmentsRes,
        wealthIncomesRes,
        wealthExpensesRes,
        budgetRes,
      ] = await Promise.all([
        toSourceResult(Cr6ca_assetsService.getAll({
          filter: "statecode eq 0",
          select: ASSET_SELECT,
        })),
        toSourceResult(Cr6ca_categoriesService.getAll({
          filter: "statecode eq 0",
          select: CATEGORY_SELECT,
          orderBy: ["cr6ca_name asc"],
        })),
        toSourceResult(Cr6ca_positionsService.getAll({
          filter: "statecode eq 0",
          select: POSITION_SELECT,
        })),
        toSourceResult(Cr6ca_rf_contributionsService.getAll({
          filter: "statecode eq 0",
          select: RF_SELECT,
        })),
        toSourceResult(Cr6ca_goalsService.getAll({
          filter: "statecode eq 0",
          select: GOAL_SELECT,
        })),
        toSourceResult(Cr6ca_wealthadjustmentsService.getAll({
          filter: buildWealthAdjustmentsFilter(),
          select: ADJUSTMENT_SELECT,
          orderBy: ["cr6ca_effective_date desc"],
        })),
        toSourceResult(Cr6ca_incomesService.getAll({
          filter: `statecode eq 0 and ${buildTransactionalCutoffFilter("cr6ca_income_date")}`,
          select: INCOME_SELECT,
          orderBy: ["cr6ca_income_date desc"],
        })),
        toSourceResult(Cr6ca_expensesService.getAll({
          filter: `statecode eq 0 and ${buildTransactionalCutoffFilter("cr6ca_expense_date")}`,
          select: EXPENSE_SELECT,
          orderBy: ["cr6ca_expense_date desc"],
        })),
        toSourceResult(loadBudgetAllowed()),
      ]);

      const nextData: DashboardSnapshot = { ...EMPTY_SNAPSHOT };
      const nextErrors: Partial<Record<SnapshotSource, string>> = {};

      if (assetsRes.success) nextData.assets = assetsRes.data;
      else nextErrors.assets = errorMessage(assetsRes, "Erro ao carregar ativos.");

      if (categoriesRes.success) nextData.categories = categoriesRes.data;
      else nextErrors.categories = errorMessage(categoriesRes, "Erro ao carregar categorias.");

      if (positionsRes.success) nextData.positions = positionsRes.data;
      else nextErrors.positions = errorMessage(positionsRes, "Erro ao carregar posições.");

      if (rfContributionsRes.success) nextData.rfContributions = rfContributionsRes.data;
      else nextErrors.rfContributions = errorMessage(rfContributionsRes, "Erro ao carregar aportes de renda fixa.");

      if (goalsRes.success) nextData.goals = goalsRes.data;
      else nextErrors.goals = errorMessage(goalsRes, "Erro ao carregar metas.");

      if (manualAdjustmentsRes.success) nextData.manualAdjustments = manualAdjustmentsRes.data;
      else nextErrors.manualAdjustments = errorMessage(manualAdjustmentsRes, "Erro ao carregar ajustes manuais.");

      if (wealthIncomesRes.success) nextData.wealthIncomes = wealthIncomesRes.data;
      else nextErrors.wealthIncomes = errorMessage(wealthIncomesRes, "Erro ao carregar receitas.");

      if (wealthExpensesRes.success) nextData.wealthExpenses = wealthExpensesRes.data;
      else nextErrors.wealthExpenses = errorMessage(wealthExpensesRes, "Erro ao carregar despesas.");

      if (budgetRes.success) nextData.budgetAllowed = budgetRes.data;
      else nextErrors.budget = errorMessage(budgetRes, "Erro ao carregar orçamento.");

      setData(nextData);
      setErrors(nextErrors);
      setLoading(false);
    }

    load();
  }, []);

  return { data, loading, errors };
}
