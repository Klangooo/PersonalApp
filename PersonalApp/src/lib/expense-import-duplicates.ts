import { Cr6ca_expensesService } from "@/generated/services/Cr6ca_expensesService";
import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import type { CsvImportRow } from "./csv-import";
import { ExpenseType, resolveExpenseDisplayDate } from "./expense-helpers";
import { normalizeMerchantName } from "./merchant-categorization";

function cents(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100);
}

function key(date: string, amount: number): string {
  return `${date}|${cents(amount)}`;
}

function installmentKey(name: string, total: number | undefined): string | null {
  if (total == null || !Number.isInteger(total) || total < 1 || !/[\p{L}\p{N}]/u.test(name)) return null;
  const merchant = normalizeMerchantName(name);
  return JSON.stringify([merchant, total]);
}

export async function detectExpenseImportDuplicates(
  rows: readonly CsvImportRow[],
): Promise<Map<number, number>> {
  if (!rows.length) return new Map();
  const dates = rows.map(row => row.date).sort();
  const [year, month, day] = dates[dates.length - 1].split("-").map(Number);
  const end = new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
  // Remaining installments may be stored after the purchase-date window.
  const filter = `statecode eq 0 and ((cr6ca_expense_date ge ${dates[0]}T00:00:00Z and cr6ca_expense_date lt ${end}T00:00:00Z) or cr6ca_expense_type eq ${ExpenseType.Parcelada})`;
  const existing: Cr6ca_expenses[] = [];
  const tokens = new Set<string>();
  let skipToken: string | undefined;
  do {
    const result = await Cr6ca_expensesService.getAll({
      filter,
      select: ["cr6ca_expenseid", "cr6ca_name", "cr6ca_expense_date", "cr6ca_amount", "cr6ca_expense_type", "cr6ca_installment_number", "cr6ca_total_installments"],
      orderBy: ["cr6ca_expenseid asc"],
      maxPageSize: 5000,
      skipToken,
    });
    if (!result.success || !Array.isArray(result.data)) {
      throw new Error(result.error?.message ?? "Erro ao validar possíveis duplicidades.");
    }
    existing.push(...result.data);
    skipToken = result.skipToken;
    if (skipToken) {
      if (tokens.has(skipToken)) throw new Error("Falha de paginação ao validar duplicidades. Tente novamente.");
      tokens.add(skipToken);
    }
  } while (skipToken);

  const counts = new Map<string, number>();
  const installmentAmounts = new Map<string, number[]>();
  function addInstallment(name: string, total: number | undefined, amount: number) {
    const identity = installmentKey(name, total);
    if (!identity || !Number.isFinite(amount)) return;
    const amounts = installmentAmounts.get(identity) ?? [];
    amounts.push(cents(amount));
    installmentAmounts.set(identity, amounts);
  }
  for (const expense of existing) {
    if (expense.cr6ca_expense_type === ExpenseType.Parcelada && expense.cr6ca_amount != null) {
      addInstallment(expense.cr6ca_name ?? "", expense.cr6ca_total_installments, expense.cr6ca_amount);
    }
    const date = resolveExpenseDisplayDate(expense);
    if (!date) continue;
    const purchaseKey = key(date, expense.cr6ca_amount ?? 0);
    counts.set(purchaseKey, (counts.get(purchaseKey) ?? 0) + 1);
  }
  const hits = new Map<number, number>();
  const seen = new Set<string>();
  for (const row of rows) {
    const purchaseKey = key(row.date, row.amount);
    const identity = row.isInstallment ? installmentKey(row.merchantName, row.totalInstallments) : null;
    const primaryCount = identity
      ? (installmentAmounts.get(identity) ?? []).filter(amount => Math.abs(amount - cents(row.amount)) <= 10).length
      : 0;
    const count = primaryCount || ((counts.get(purchaseKey) ?? 0) + (seen.has(purchaseKey) ? 1 : 0));
    if (count > 0) hits.set(row.id, count);
    seen.add(purchaseKey);
    if (row.isInstallment) addInstallment(row.merchantName, row.totalInstallments, row.amount);
  }
  return hits;
}
