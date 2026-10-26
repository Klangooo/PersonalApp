import type { Cr6ca_assets } from "@/generated/models/Cr6ca_assetsModel";
import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import type { Cr6ca_goals } from "@/generated/models/Cr6ca_goalsModel";
import type { Cr6ca_incomes } from "@/generated/models/Cr6ca_incomesModel";
import type { Cr6ca_positions } from "@/generated/models/Cr6ca_positionsModel";
import type { Cr6ca_wealthadjustments } from "@/generated/models/Cr6ca_wealthadjustmentsModel";
import { buildMonthFilter, expenseMonthKey, getExpenseMonthBounds } from "@/lib/expense-helpers";
import { buildIncomeMonthFilter } from "@/lib/income-helpers";
import {
  AssetType,
  calcPositionCurrentValue,
  calcRfBalanceSummary,
} from "@/lib/portfolio-helpers";
import { monthKey } from "@/lib/utils";

export const WEALTH_TRANSACTION_CUTOFF = "2026-07-26" as const;
export const WEALTH_START_MONTH = "2026-08" as const;

export const WealthAdjustmentDirection = {
  Input: 100000000,
  Output: 100000001,
} as const;

export interface WealthBreakdown {
  investments: number;
  goals: number;
  incomeAndConfirmedReceivables: number;
  manualInput: number;
  manualOutput: number;
  expenses: number;
}

export interface AccumulatedWealthResult {
  totalAccumulated: number;
  breakdown: WealthBreakdown;
  referenceIncomeMonth: string;
  referenceExpenseCycleMonth: string;
  transactionCutoff: string;
}

export interface MonthlyWealthPoint {
  monthKey: string;
  label: string;
  totalWealth: number;
  investments: number;
  goals: number;
  monthlyIncomes: number;
  monthlyExpenses: number;
  monthlyAdjustmentsNet: number;
  monthlyNetFlow: number;
  cumulativeNetFlow: number;
}

interface ComputeAccumulatedWealthInput {
  incomes: readonly Cr6ca_incomes[];
  expenses: readonly Cr6ca_expenses[];
  assets: readonly Cr6ca_assets[];
  positions: readonly Cr6ca_positions[];
  manualAdjustments: readonly Cr6ca_wealthadjustments[];
  goals?: readonly Cr6ca_goals[];
  referenceDate?: Date;
}

export interface ComputeMonthlyWealthEvolutionInput {
  incomes: readonly Cr6ca_incomes[];
  expenses: readonly Cr6ca_expenses[];
  assets: readonly Cr6ca_assets[];
  positions: readonly Cr6ca_positions[];
  manualAdjustments: readonly Cr6ca_wealthadjustments[];
  goals?: readonly Cr6ca_goals[];
  referenceDate?: Date;
  startCutoffMonth?: string;
}

function dateOnly(value: string | undefined): string | null {
  if (!value) return null;
  return value.includes("T") ? value.slice(0, 10) : value;
}

function isOnOrAfter(dateValue: string | undefined, cutoffDate: string): boolean {
  const key = dateOnly(dateValue);
  if (!key) return false;
  return key >= cutoffDate;
}

function isWithinRange(dateValue: string | undefined, startInclusive: string, endExclusive: string): boolean {
  const key = dateOnly(dateValue);
  if (!key) return false;
  return key >= startInclusive && key < endExclusive;
}

export function buildTransactionalCutoffFilter(field: string): string {
  return `${field} ge ${WEALTH_TRANSACTION_CUTOFF}T00:00:00Z`;
}

export function buildWealthIncomeFilter(referenceDate: Date): string {
  const monthFilter = buildIncomeMonthFilter(monthKey(referenceDate));
  return `${monthFilter} and ${buildTransactionalCutoffFilter("cr6ca_income_date")}`;
}

export function buildWealthExpenseFilter(referenceDate: Date): string {
  const expenseFilter = buildMonthFilter(expenseMonthKey(referenceDate));
  return `${expenseFilter} and ${buildTransactionalCutoffFilter("cr6ca_expense_date")}`;
}

export function buildWealthAdjustmentsFilter(): string {
  return `statecode eq 0 and ${buildTransactionalCutoffFilter("cr6ca_effective_date")}`;
}

export function computeGoalsCurrentValue(goals: readonly Cr6ca_goals[]): number {
  return goals.reduce((sum, g) => sum + (g.cr6ca_current_amount ?? 0), 0);
}

export function computeInvestmentsCurrentValue(
  assets: readonly Cr6ca_assets[],
  positions: readonly Cr6ca_positions[],
): number {
  let total = 0;

  for (const asset of assets) {
    const assetId = asset.cr6ca_assetid;
    const assetType = (asset.cr6ca_type as unknown as number) ?? -1;

    if (assetType === AssetType.RendaFixa) {
      total += calcRfBalanceSummary(
        asset.cr6ca_rf_balance,
        asset.cr6ca_rf_remaining_cost
      ).currentValue;
      continue;
    }

    const position = positions.find((p) => p._cr6ca_asset_value === assetId);
    const quantity = position?.cr6ca_quantity ?? 0;
    total += calcPositionCurrentValue(
      quantity,
      position?.cr6ca_current_price,
    ) ?? 0;
  }

  return total;
}

export function hasUnpricedInvestments(
  assets: readonly Cr6ca_assets[],
  positions: readonly Cr6ca_positions[],
): boolean {
  return assets.some((asset) => {
    if ((asset.cr6ca_type as unknown as number) === AssetType.RendaFixa) {
      return false;
    }
    const position = positions.find(
      (item) => item._cr6ca_asset_value === asset.cr6ca_assetid,
    );
    const quantity = position?.cr6ca_quantity ?? 0;
    return (
      quantity > 0 &&
      (
        ((asset.cr6ca_price_fetch_error as unknown as boolean) ?? false) ||
        calcPositionCurrentValue(quantity, position?.cr6ca_current_price) ===
          undefined
      )
    );
  });
}

export function computeManualAdjustmentsSummary(
  adjustments: readonly Cr6ca_wealthadjustments[],
  cutoff: string = WEALTH_TRANSACTION_CUTOFF
): { manualInput: number; manualOutput: number } {
  let manualInput = 0;
  let manualOutput = 0;

  for (const adjustment of adjustments) {
    if (!isOnOrAfter(adjustment.cr6ca_effective_date, cutoff)) continue;

    const amount = adjustment.cr6ca_amount ?? 0;
    const direction = adjustment.cr6ca_direction as unknown as number | undefined;
    if (direction === WealthAdjustmentDirection.Input) {
      manualInput += amount;
      continue;
    }
    if (direction === WealthAdjustmentDirection.Output) {
      manualOutput += amount;
    }
  }

  return { manualInput, manualOutput };
}

export function computeAccumulatedWealth({
  incomes,
  expenses,
  assets,
  positions,
  manualAdjustments,
  goals = [],
  referenceDate = new Date(),
}: ComputeAccumulatedWealthInput): AccumulatedWealthResult {
  const incomeMonth = monthKey(referenceDate);
  const expenseCycleMonth = expenseMonthKey(referenceDate);
  const [incomeYear, incomeMonthNumber] = incomeMonth.split("-").map(Number);
  const nextIncomeMonth = incomeMonthNumber === 12 ? 1 : incomeMonthNumber + 1;
  const nextIncomeYear = incomeMonthNumber === 12 ? incomeYear + 1 : incomeYear;
  const incomeStart = `${incomeYear}-${String(incomeMonthNumber).padStart(2, "0")}-01`;
  const incomeEndExclusive = `${nextIncomeYear}-${String(nextIncomeMonth).padStart(2, "0")}-01`;

  const { start: expenseStart, endExclusive: expenseEndExclusive } =
    getExpenseMonthBounds(expenseCycleMonth);

  const incomeAndConfirmedReceivables = incomes
    .filter(
      (income) =>
        isOnOrAfter(income.cr6ca_income_date, WEALTH_TRANSACTION_CUTOFF) &&
        isWithinRange(income.cr6ca_income_date, incomeStart, incomeEndExclusive)
    )
    .reduce((sum, income) => sum + (income.cr6ca_amount ?? 0), 0);

  const expensesTotal = expenses
    .filter(
      (expense) =>
        isOnOrAfter(expense.cr6ca_expense_date, WEALTH_TRANSACTION_CUTOFF) &&
        isWithinRange(expense.cr6ca_expense_date, expenseStart, expenseEndExclusive)
    )
    .reduce((sum, expense) => sum + (expense.cr6ca_amount ?? 0), 0);

  const investments = computeInvestmentsCurrentValue(assets, positions);
  const goalsTotal = computeGoalsCurrentValue(goals);
  const { manualInput, manualOutput } = computeManualAdjustmentsSummary(manualAdjustments);

  const breakdown: WealthBreakdown = {
    investments,
    goals: goalsTotal,
    incomeAndConfirmedReceivables,
    manualInput,
    manualOutput,
    expenses: expensesTotal,
  };

  return {
    totalAccumulated:
      breakdown.investments +
      breakdown.incomeAndConfirmedReceivables +
      breakdown.manualInput -
      breakdown.expenses -
      breakdown.manualOutput,
    breakdown,
    referenceIncomeMonth: incomeMonth,
    referenceExpenseCycleMonth: expenseCycleMonth,
    transactionCutoff: WEALTH_TRANSACTION_CUTOFF,
  };
}

function formatMonthLabel(ym: string): string {
  const [year, month] = ym.split("-").map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString("pt-BR", {
    month: "short",
    year: "2-digit",
  });
}

function generateMonthSequence(startMonth: string, endMonth: string): string[] {
  const [startYear, startM] = startMonth.split("-").map(Number);
  const [endYear, endM] = endMonth.split("-").map(Number);

  const months: string[] = [];
  let curYear = startYear;
  let curM = startM;

  while (curYear < endYear || (curYear === endYear && curM <= endM)) {
    months.push(`${curYear}-${String(curM).padStart(2, "0")}`);
    curM++;
    if (curM > 12) {
      curM = 1;
      curYear++;
    }
  }

  return months.length > 0 ? months : [startMonth];
}

export function computeMonthlyWealthEvolution({
  incomes,
  expenses,
  assets,
  positions,
  manualAdjustments,
  goals = [],
  referenceDate = new Date(),
  startCutoffMonth = WEALTH_START_MONTH,
}: ComputeMonthlyWealthEvolutionInput): MonthlyWealthPoint[] {
  const currentRefMonth = monthKey(referenceDate);
  const targetEndMonth = currentRefMonth < startCutoffMonth ? startCutoffMonth : currentRefMonth;
  const monthSequence = generateMonthSequence(startCutoffMonth, targetEndMonth);

  const investments = computeInvestmentsCurrentValue(assets, positions);
  const goalsTotal = computeGoalsCurrentValue(goals);

  let cumulativeNetFlow = 0;
  const points: MonthlyWealthPoint[] = [];

  for (const ym of monthSequence) {
    const [year, monthNumber] = ym.split("-").map(Number);
    const nextM = monthNumber === 12 ? 1 : monthNumber + 1;
    const nextY = monthNumber === 12 ? year + 1 : year;
    const incomeStart = `${year}-${String(monthNumber).padStart(2, "0")}-01`;
    const incomeEndExclusive = `${nextY}-${String(nextM).padStart(2, "0")}-01`;

    const { start: expenseStart, endExclusive: expenseEndExclusive } =
      getExpenseMonthBounds(ym);

    const monthlyIncomes = incomes
      .filter(
        (income) =>
          isOnOrAfter(income.cr6ca_income_date, WEALTH_TRANSACTION_CUTOFF) &&
          isWithinRange(income.cr6ca_income_date, incomeStart, incomeEndExclusive)
      )
      .reduce((sum, income) => sum + (income.cr6ca_amount ?? 0), 0);

    const monthlyExpenses = expenses
      .filter(
        (expense) =>
          isOnOrAfter(expense.cr6ca_expense_date, WEALTH_TRANSACTION_CUTOFF) &&
          isWithinRange(expense.cr6ca_expense_date, expenseStart, expenseEndExclusive)
      )
      .reduce((sum, expense) => sum + (expense.cr6ca_amount ?? 0), 0);

    let monthlyAdjustmentsNet = 0;
    for (const adj of manualAdjustments) {
      if (
        isOnOrAfter(adj.cr6ca_effective_date, WEALTH_TRANSACTION_CUTOFF) &&
        isWithinRange(adj.cr6ca_effective_date, incomeStart, incomeEndExclusive)
      ) {
        const amt = adj.cr6ca_amount ?? 0;
        const dir = adj.cr6ca_direction as unknown as number | undefined;
        if (dir === WealthAdjustmentDirection.Input) {
          monthlyAdjustmentsNet += amt;
        } else if (dir === WealthAdjustmentDirection.Output) {
          monthlyAdjustmentsNet -= amt;
        }
      }
    }

    const monthlyNetFlow = monthlyIncomes - monthlyExpenses + monthlyAdjustmentsNet;
    cumulativeNetFlow += monthlyNetFlow;

    points.push({
      monthKey: ym,
      label: formatMonthLabel(ym),
      totalWealth: investments + cumulativeNetFlow,
      investments,
      goals: goalsTotal,
      monthlyIncomes,
      monthlyExpenses,
      monthlyAdjustmentsNet,
      monthlyNetFlow,
      cumulativeNetFlow,
    });
  }

  return points;
}
