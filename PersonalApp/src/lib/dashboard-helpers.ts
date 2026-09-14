import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import type { Cr6ca_incomes } from "@/generated/models/Cr6ca_incomesModel";
import type { Cr6ca_receivableinstallments } from "@/generated/models/Cr6ca_receivableinstallmentsModel";
import {
  expenseMonthKey,
  expenseMonthKeyFromIso,
  getExpenseMonthBounds,
} from "@/lib/expense-helpers";
import { monthKey } from "@/lib/utils";

export interface DashboardTrendPoint {
  monthKey: string;
  label: string;
  actualSpend: number;
  expectedIncome: number;
  forecastSpend: number | null;
  isClosed: boolean;
  isSelected: boolean;
}

export interface ExpenseForecast {
  value: number | null;
  monthsUsed: number;
  isReducedBase: boolean;
}

export interface MonthWindowOptions {
  monthsBefore?: number;
  monthsAfter?: number;
}

export interface BuildDashboardTrendSeriesInput {
  selectedMonthKey: string;
  expenses: readonly Cr6ca_expenses[];
  incomes: readonly Cr6ca_incomes[];
  installments: readonly Cr6ca_receivableinstallments[];
  referenceDate?: Date;
  forecast?: ExpenseForecast;
}

function shiftMonthKey(month: string, monthsToAdd: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const targetMonthIndex = monthNumber - 1 + monthsToAdd;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, "0")}`;
}

function parseDateOnly(value: string): Date {
  const dateOnly = value.includes("T") ? value.slice(0, 10) : value;
  const [year, month, day] = dateOnly.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function firstDayOfMonth(month: string): string {
  return `${month}-01`;
}

function formatMonthLabel(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(year, monthNumber - 1, 1);
  const monthLabel = new Intl.DateTimeFormat("pt-BR", { month: "short" })
    .format(date)
    .replace(".", "");
  return `${monthLabel}/${String(year).slice(-2)}`;
}

function initializeMonthMap(months: readonly string[]): Map<string, number> {
  return new Map(months.map((month) => [month, 0]));
}

function isBlank(value: string | null | undefined): boolean {
  return value == null || value.trim() === "";
}

export function buildDashboardMonthWindow(
  selectedMonthKey: string,
  { monthsBefore = 4, monthsAfter = 7 }: MonthWindowOptions = {}
): string[] {
  const months: string[] = [];
  for (let offset = -monthsBefore; offset <= monthsAfter; offset++) {
    months.push(shiftMonthKey(selectedMonthKey, offset));
  }
  return months;
}

export function isExpenseMonthClosed(month: string, referenceDate: Date): boolean {
  return month < expenseMonthKey(referenceDate);
}

export function computeMonthlySpend(
  expenses: readonly Cr6ca_expenses[],
  months: readonly string[]
): Map<string, number> {
  const totals = initializeMonthMap(months);
  const monthSet = new Set(months);

  for (const expense of expenses) {
    if (!expense.cr6ca_expense_date) continue;

    const expenseMonth = expenseMonthKeyFromIso(expense.cr6ca_expense_date);
    if (!monthSet.has(expenseMonth)) continue;

    totals.set(expenseMonth, (totals.get(expenseMonth) ?? 0) + (expense.cr6ca_amount ?? 0));
  }

  return totals;
}

export function computeMonthlyExpected(
  incomes: readonly Cr6ca_incomes[],
  installments: readonly Cr6ca_receivableinstallments[],
  months: readonly string[]
): Map<string, number> {
  const totals = initializeMonthMap(months);
  const monthSet = new Set(months);

  for (const income of incomes) {
    if (!income.cr6ca_income_date) continue;

    const incomeMonth = monthKey(parseDateOnly(income.cr6ca_income_date));
    if (!monthSet.has(incomeMonth)) continue;

    totals.set(incomeMonth, (totals.get(incomeMonth) ?? 0) + (income.cr6ca_amount ?? 0));
  }

  for (const installment of installments) {
    if (!isBlank(installment.cr6ca_received_date) || !isBlank(installment.cr6ca_income_id)) {
      continue;
    }

    const dueMonth = monthKey(parseDateOnly(installment.cr6ca_due_date));
    if (!monthSet.has(dueMonth)) continue;

    totals.set(dueMonth, (totals.get(dueMonth) ?? 0) + (installment.cr6ca_amount ?? 0));
  }

  return totals;
}

export function getClosedExpenseMonths(referenceDate: Date, count: number): string[] {
  const currentExpenseMonth = expenseMonthKey(referenceDate);
  const months: string[] = [];

  for (let i = 1; i <= count; i++) {
    months.push(shiftMonthKey(currentExpenseMonth, -i));
  }

  return months;
}

export function computeExpenseForecast(
  expenses: readonly Cr6ca_expenses[],
  referenceDate: Date = new Date(),
  windowSize = 6
): ExpenseForecast {
  const closedMonths = getClosedExpenseMonths(referenceDate, windowSize);
  const closedMonthSet = new Set(closedMonths);
  const totals = initializeMonthMap(closedMonths);
  const expenseCounts = initializeMonthMap(closedMonths);

  for (const expense of expenses) {
    if (!expense.cr6ca_expense_date) continue;

    const expenseMonth = expenseMonthKeyFromIso(expense.cr6ca_expense_date);
    if (!closedMonthSet.has(expenseMonth)) continue;

    totals.set(expenseMonth, (totals.get(expenseMonth) ?? 0) + (expense.cr6ca_amount ?? 0));
    expenseCounts.set(expenseMonth, (expenseCounts.get(expenseMonth) ?? 0) + 1);
  }

  const monthsWithExpenses = closedMonths.filter((month) => (expenseCounts.get(month) ?? 0) > 0);

  if (monthsWithExpenses.length === 0) {
    return { value: null, monthsUsed: 0, isReducedBase: true };
  }

  const totalSpend = monthsWithExpenses.reduce((sum, month) => sum + (totals.get(month) ?? 0), 0);
  const monthsUsed = monthsWithExpenses.length;

  return {
    value: totalSpend / monthsUsed,
    monthsUsed,
    isReducedBase: monthsUsed < windowSize,
  };
}

export function buildDashboardTrendSeries({
  selectedMonthKey,
  expenses,
  incomes,
  installments,
  referenceDate = new Date(),
  forecast,
}: BuildDashboardTrendSeriesInput): DashboardTrendPoint[] {
  const months = buildDashboardMonthWindow(selectedMonthKey);
  const actualSpend = computeMonthlySpend(expenses, months);
  const expectedIncome = computeMonthlyExpected(incomes, installments, months);
  const expenseForecast = forecast ?? computeExpenseForecast(expenses, referenceDate);

  return months.map((month) => {
    const isClosed = isExpenseMonthClosed(month, referenceDate);
    return {
      monthKey: month,
      label: formatMonthLabel(month),
      actualSpend: actualSpend.get(month) ?? 0,
      expectedIncome: expectedIncome.get(month) ?? 0,
      forecastSpend: isClosed ? null : expenseForecast.value,
      isClosed,
      isSelected: month === selectedMonthKey,
    };
  });
}

export function getDashboardQueryRange(
  window: readonly string[],
  forecastBaseMonths: readonly string[]
): {
  expenseStart: string;
  expenseEndExclusive: string;
  incomeStart: string;
  incomeEndExclusive: string;
} {
  const months = [...window, ...forecastBaseMonths].sort();
  const firstMonth = months[0];
  const lastMonth = months[months.length - 1];

  if (!firstMonth || !lastMonth) {
    throw new Error("At least one month is required to build dashboard query range.");
  }

  const { start: expenseStart } = getExpenseMonthBounds(firstMonth);
  const { endExclusive: expenseEndExclusive } = getExpenseMonthBounds(lastMonth);

  return {
    expenseStart,
    expenseEndExclusive,
    incomeStart: firstDayOfMonth(firstMonth),
    incomeEndExclusive: firstDayOfMonth(shiftMonthKey(lastMonth, 1)),
  };
}
