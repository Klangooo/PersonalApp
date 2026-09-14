import { useEffect, useState } from "react";

import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import type { Cr6ca_incomes } from "@/generated/models/Cr6ca_incomesModel";
import type { Cr6ca_receivableinstallments } from "@/generated/models/Cr6ca_receivableinstallmentsModel";
import { Cr6ca_expensesService } from "@/generated/services/Cr6ca_expensesService";
import { Cr6ca_incomesService } from "@/generated/services/Cr6ca_incomesService";
import { Cr6ca_receivableinstallmentsService } from "@/generated/services/Cr6ca_receivableinstallmentsService";
import {
  buildDashboardMonthWindow,
  getClosedExpenseMonths,
  getDashboardQueryRange,
} from "@/lib/dashboard-helpers";

export interface DashboardWindowData {
  expenses: Cr6ca_expenses[];
  incomes: Cr6ca_incomes[];
  installments: Cr6ca_receivableinstallments[];
}

export type WindowSource = "expenses" | "incomes" | "installments";

type QueryResult<T> = {
  source: WindowSource;
  data?: T[];
  error?: string;
};

const EMPTY_DASHBOARD_WINDOW_DATA: DashboardWindowData = {
  expenses: [],
  incomes: [],
  installments: [],
};

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim() !== "") return message;
  }
  return fallback;
}

async function loadSource<T>(
  source: WindowSource,
  request: Promise<{ success: boolean; data: T[]; error?: unknown }>,
  fallbackError: string
): Promise<QueryResult<T>> {
  try {
    const result = await request;
    if (result.success) {
      return { source, data: result.data };
    }
    return { source, error: errorMessage(result.error, fallbackError) };
  } catch (error) {
    return { source, error: errorMessage(error, fallbackError) };
  }
}

export function useDashboardWindow(selectedMonthKey: string): {
  data: DashboardWindowData;
  loading: boolean;
  errors: Partial<Record<WindowSource, string>>;
} {
  const [data, setData] = useState<DashboardWindowData>(EMPTY_DASHBOARD_WINDOW_DATA);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<Partial<Record<WindowSource, string>>>({});

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);

      const trendWindow = buildDashboardMonthWindow(selectedMonthKey);
      const forecastBaseMonths = getClosedExpenseMonths(new Date(), 6);
      const barMonths = buildDashboardMonthWindow(selectedMonthKey, {
        monthsBefore: 5,
        monthsAfter: 0,
      });
      const range = getDashboardQueryRange(trendWindow, [...forecastBaseMonths, ...barMonths]);

      const [expensesRes, incomesRes, installmentsRes] = await Promise.all([
        loadSource(
          "expenses",
          Cr6ca_expensesService.getAll({
            filter: `statecode eq 0 and cr6ca_expense_date ge ${range.expenseStart}T00:00:00Z and cr6ca_expense_date lt ${range.expenseEndExclusive}T00:00:00Z`,
            select: [
              "cr6ca_expenseid",
              "cr6ca_name",
              "cr6ca_amount",
              "cr6ca_expense_date",
              "_cr6ca_category_value",
            ],
            orderBy: ["cr6ca_expense_date desc"],
          }),
          "Erro ao carregar despesas."
        ),
        loadSource(
          "incomes",
          Cr6ca_incomesService.getAll({
            filter: `statecode eq 0 and cr6ca_income_date ge ${range.incomeStart}T00:00:00Z and cr6ca_income_date lt ${range.incomeEndExclusive}T00:00:00Z`,
            select: ["cr6ca_incomeid", "cr6ca_amount", "cr6ca_income_date"],
          }),
          "Erro ao carregar receitas."
        ),
        loadSource(
          "installments",
          Cr6ca_receivableinstallmentsService.getAll({
            filter: `statecode eq 0 and cr6ca_due_date ge ${range.incomeStart}T00:00:00Z and cr6ca_due_date lt ${range.incomeEndExclusive}T00:00:00Z`,
            select: [
              "cr6ca_receivableinstallmentid",
              "cr6ca_amount",
              "cr6ca_due_date",
              "cr6ca_received_date",
              "cr6ca_income_id",
            ],
          }),
          "Erro ao carregar parcelas a receber."
        ),
      ]);

      if (!active) return;

      const nextData: DashboardWindowData = {
        expenses: expensesRes.data ?? [],
        incomes: incomesRes.data ?? [],
        installments: installmentsRes.data ?? [],
      };
      const nextErrors: Partial<Record<WindowSource, string>> = {};

      for (const result of [expensesRes, incomesRes, installmentsRes]) {
        if (result.error) {
          nextErrors[result.source] = result.error;
        }
      }

      setData(nextData);
      setErrors(nextErrors);
      setLoading(false);
    }

    load();

    return () => {
      active = false;
    };
  }, [selectedMonthKey]);

  return { data, loading, errors };
}
