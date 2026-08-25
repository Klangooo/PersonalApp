import type { Cr6ca_categories } from "@/generated/models/Cr6ca_categoriesModel";
import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";

export const ExpenseType = {
  Fixa: 100000000,
  Variavel: 100000001,
  Parcelada: 100000002,
} as const;

const EXPENSE_BILLING_CYCLE_ROLLOVER_DAY = 26;

export function typeLabel(type?: number): string {
  switch (type) {
    case ExpenseType.Fixa:
      return "Fixa";
    case ExpenseType.Variavel:
      return "Variável";
    case ExpenseType.Parcelada:
      return "Parcelada";
    default:
      return "—";
  }
}

/** Builds the base OData month filter (statecode + date range). */
export function buildMonthFilter(monthKey: string): string {
  const { start, endExclusive } = getExpenseMonthBounds(monthKey);
  const startDateTime = `${start}T00:00:00Z`;
  const endDateTime = `${endExclusive}T00:00:00Z`;
  return `statecode eq 0 and cr6ca_expense_date ge ${startDateTime} and cr6ca_expense_date lt ${endDateTime}`;
}

function parseDateOnly(value: string): [number, number, number] {
  const dateOnly = value.includes("T") ? value.slice(0, 10) : value;
  const [year, month, day] = dateOnly.split("-").map(Number);
  return [year, month, day];
}

function formatDateOnly(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function shiftMonthKey(monthKey: string, monthsToAdd: number): string {
  const [year, month] = monthKey.split("-").map(Number);
  const currentMonthIndex = month - 1;
  const shiftedMonthIndex = currentMonthIndex + monthsToAdd;
  const targetYear = year + Math.floor(shiftedMonthIndex / 12);
  const normalizedMonth = ((shiftedMonthIndex % 12) + 12) % 12;
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, "0")}`;
}

/** Returns expense-month bounds in date-only format: [previous month 26, current month 26). */
export function getExpenseMonthBounds(monthKey: string): {
  start: string;
  endExclusive: string;
} {
  const previousMonthKey = shiftMonthKey(monthKey, -1);
  const [startYear, startMonth] = previousMonthKey.split("-").map(Number);
  const [endYear, endMonth] = monthKey.split("-").map(Number);
  return {
    start: formatDateOnly(startYear, startMonth, EXPENSE_BILLING_CYCLE_ROLLOVER_DAY),
    endExclusive: formatDateOnly(endYear, endMonth, EXPENSE_BILLING_CYCLE_ROLLOVER_DAY),
  };
}

/** Converts a date to the expense month key using the 26→next-month billing cycle. */
export function expenseMonthKey(date: Date): string {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();

  const targetMonth = day >= EXPENSE_BILLING_CYCLE_ROLLOVER_DAY ? month + 1 : month;
  const targetDate = new Date(year, targetMonth, 1);
  return `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, "0")}`;
}

/** Parses an ISO/date-only string and returns its expense month key. */
export function expenseMonthKeyFromIso(value: string): string {
  const [year, month, day] = parseDateOnly(value);
  return expenseMonthKey(new Date(year, month - 1, day));
}

/** Resolves which date should be displayed for an expense row. */
export function resolveExpenseDisplayDate(expense: Cr6ca_expenses): string | undefined {
  const baseDate = expense.cr6ca_expense_date;
  if (!baseDate) return undefined;

  if (expense.cr6ca_expense_type !== ExpenseType.Parcelada) {
    return baseDate.includes("T") ? baseDate.slice(0, 10) : baseDate;
  }

  const installmentNumber = expense.cr6ca_installment_number;
  if (!installmentNumber || installmentNumber < 1) {
    return baseDate.includes("T") ? baseDate.slice(0, 10) : baseDate;
  }

  return addMonthsClamped(
    baseDate.includes("T") ? baseDate.slice(0, 10) : baseDate,
    -(installmentNumber - 1)
  );
}

/** Generates a UUID for grouping related expenses (fixed/installment series). */
export function generateGroupId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // Fallback (RFC4122 v4-ish)
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/** Adds `monthsToAdd` months to a baseDate (YYYY-MM-DD), clamping the day to the last day of the target month. */
function addMonthsClamped(baseDate: string, monthsToAdd: number): string {
  const [y, m, d] = baseDate.split("-").map(Number);
  const totalMonth = m - 1 + monthsToAdd;
  const targetYear = y + Math.floor(totalMonth / 12);
  const normalizedMonth = ((totalMonth % 12) + 12) % 12; // 0..11
  // last day of target month
  const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const day = Math.min(d, lastDay);
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Builds occurrences for a fixed expense: 7 entries (current month + 6 future months),
 * advancing one calendar month per occurrence on the same day-of-month (clamped).
 */
export function buildFixedOccurrences(
  baseDate: string,
  _groupId: string
): Array<{ date: string }> {
  void _groupId;
  const out: Array<{ date: string }> = [];
  for (let i = 0; i < 7; i++) {
    out.push({ date: addMonthsClamped(baseDate, i) });
  }
  return out;
}

/**
 * Builds occurrences for an installment expense.
 * `installmentNumber` is the parcel that falls on `baseDate`.
 * Earlier parcels (1..installmentNumber-1) are placed on previous months.
 * Later parcels (installmentNumber+1..totalInstallments) are placed on following months.
 * Returns the list ordered by `installmentNumber` ascending.
 */
export function buildInstallmentOccurrences(
  baseDate: string,
  installmentNumber: number,
  totalInstallments: number,
  _groupId: string
): Array<{ date: string; installmentNumber: number }> {
  void _groupId;
  const out: Array<{ date: string; installmentNumber: number }> = [];
  for (let n = 1; n <= totalInstallments; n++) {
    const offset = n - installmentNumber;
    out.push({
      date: addMonthsClamped(baseDate, offset),
      installmentNumber: n,
    });
  }
  return out;
}

/**
 * Builds installment occurrences when `purchaseDate` is the original date of purchase.
 * Installment 1 happens on the purchase month, installment N on purchase month + (N-1).
 */
export function buildInstallmentOccurrencesFromPurchaseDate(
  purchaseDate: string,
  totalInstallments: number
): Array<{ date: string; installmentNumber: number }> {
  const out: Array<{ date: string; installmentNumber: number }> = [];
  for (let n = 1; n <= totalInstallments; n++) {
    out.push({
      date: addMonthsClamped(purchaseDate, n - 1),
      installmentNumber: n,
    });
  }
  return out;
}

/**
 * Returns the category with the highest summed `cr6ca_amount` from a list of expenses.
 * Returns null when the list is empty or no category is resolvable.
 */
export function topCategoryByExpense(
  expenses: Cr6ca_expenses[],
  categoryMap: Map<string, Cr6ca_categories>
): { name: string; total: number } | null {
  if (!expenses.length) return null;
  const totals = new Map<string, number>();
  for (const e of expenses) {
    const catId = e._cr6ca_category_value;
    if (!catId) continue;
    totals.set(catId, (totals.get(catId) ?? 0) + (e.cr6ca_amount ?? 0));
  }
  if (totals.size === 0) return null;
  let bestId: string | null = null;
  let bestTotal = -Infinity;
  for (const [id, total] of totals) {
    if (total > bestTotal) {
      bestTotal = total;
      bestId = id;
    }
  }
  if (!bestId) return null;
  const cat = categoryMap.get(bestId);
  return { name: cat?.cr6ca_name ?? "—", total: bestTotal };
}

/** Sums `cr6ca_amount` of expenses whose type is `Parcelada`. */
export function totalInstallmentsAmount(expenses: Cr6ca_expenses[]): number {
  return expenses
    .filter((e) => e.cr6ca_expense_type === ExpenseType.Parcelada)
    .reduce((acc, e) => acc + (e.cr6ca_amount ?? 0), 0);
}
