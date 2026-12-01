import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import { resolveExpenseDisplayDate } from "./expense-helpers";
import { formatBRL, formatDateBR } from "./utils";

interface ExpenseSearchEntry {
  expense: Cr6ca_expenses;
  fields: string[];
}

function normalizeSearch(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function buildExpenseSearchIndex(expenses: readonly Cr6ca_expenses[]): ExpenseSearchEntry[] {
  return expenses.map(expense => {
    const date = resolveExpenseDisplayDate(expense);
    const fields = [expense.cr6ca_name ?? "", expense.cr6ca_description ?? "", date ? formatDateBR(date) : ""];
    if (expense.cr6ca_amount != null && Number.isFinite(expense.cr6ca_amount)) {
      const formatted = formatBRL(expense.cr6ca_amount);
      const ungrouped = formatted.replace(/[^\d,-]/g, "");
      fields.push(formatted.replace(/\s/g, " "), ungrouped, ungrouped.replace(",", "."));
    }
    return { expense, fields: fields.filter(Boolean).map(normalizeSearch) };
  });
}

export function filterExpenseSearchIndex(index: readonly ExpenseSearchEntry[], query: string): Cr6ca_expenses[] {
  const normalized = normalizeSearch(query).replace(/\s/g, " ");
  return index
    .filter(entry => !normalized || entry.fields.some(field => field.includes(normalized)))
    .map(entry => entry.expense);
}
