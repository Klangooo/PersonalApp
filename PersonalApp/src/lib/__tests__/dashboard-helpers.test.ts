import { describe, expect, it } from "vitest";
import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import type { Cr6ca_incomes } from "@/generated/models/Cr6ca_incomesModel";
import type { Cr6ca_receivableinstallments } from "@/generated/models/Cr6ca_receivableinstallmentsModel";
import {
  buildDashboardMonthWindow,
  buildDashboardTrendSeries,
  computeExpenseForecast,
  computeMonthlyExpected,
  computeMonthlySpend,
  getClosedExpenseMonths,
  getDashboardQueryRange,
  isExpenseMonthClosed,
} from "../dashboard-helpers";

function expense(amount: number, date?: string): Cr6ca_expenses {
  return {
    cr6ca_amount: amount,
    cr6ca_expense_date: date,
  } as Cr6ca_expenses;
}

function income(amount: number, date?: string): Cr6ca_incomes {
  return {
    cr6ca_amount: amount,
    cr6ca_income_date: date,
  } as Cr6ca_incomes;
}

function installment(
  amount: number,
  dueDate: string,
  receivedDate?: string,
  incomeId?: string
): Cr6ca_receivableinstallments {
  return {
    cr6ca_amount: amount,
    cr6ca_due_date: dueDate,
    cr6ca_received_date: receivedDate,
    cr6ca_income_id: incomeId,
  } as Cr6ca_receivableinstallments;
}

describe("dashboard month window", () => {
  it("builds the default 12-month window across the previous year", () => {
    const months = buildDashboardMonthWindow("2026-02");

    expect(months).toHaveLength(12);
    expect(months[0]).toBe("2025-10");
    expect(months.at(-1)).toBe("2026-09");
  });

  it("builds the default 12-month window across the next year", () => {
    const months = buildDashboardMonthWindow("2026-11");

    expect(months).toHaveLength(12);
    expect(months[0]).toBe("2026-07");
    expect(months.at(-1)).toBe("2027-06");
  });
});

describe("expense month closure", () => {
  it("marks only months before the current expense competence as closed", () => {
    const beforeRollover = new Date(2026, 8, 25);
    expect(isExpenseMonthClosed("2026-08", beforeRollover)).toBe(true);
    expect(isExpenseMonthClosed("2026-09", beforeRollover)).toBe(false);

    const onRollover = new Date(2026, 8, 26);
    expect(isExpenseMonthClosed("2026-09", onRollover)).toBe(false);
    expect(isExpenseMonthClosed("2026-10", onRollover)).toBe(false);
    expect(isExpenseMonthClosed("2026-10", new Date(2026, 9, 30))).toBe(false);
    expect(isExpenseMonthClosed("2026-10", new Date(2026, 10, 1))).toBe(true);
    expect(isExpenseMonthClosed("2026-12", new Date(2027, 0, 1))).toBe(true);
  });
});

describe("computeMonthlySpend", () => {
  it("sums expenses by calendar month and keeps all requested months", () => {
    const totals = computeMonthlySpend(
      [
        expense(100, "2026-08-25T00:00:00Z"),
        expense(200, "2026-08-26T00:00:00Z"),
        expense(300, "2026-10-01T00:00:00Z"),
        expense(400),
      ],
      ["2026-08", "2026-09", "2026-10"]
    );

    expect(totals.get("2026-08")).toBe(300);
    expect(totals.get("2026-09")).toBe(0);
    expect(totals.get("2026-10")).toBe(300);
  });

  it("ignores expenses outside the requested months", () => {
    const totals = computeMonthlySpend(
      [expense(100, "2026-07-20T00:00:00Z"), expense(200, "2026-09-10T00:00:00Z")],
      ["2026-09", "2026-10"]
    );

    expect(totals.get("2026-09")).toBe(200);
    expect(totals.get("2026-10")).toBe(0);
  });

  it("allocates boundary occurrences exactly once, including historical year boundaries", () => {
    const totals = computeMonthlySpend(
      [
        expense(10, "2026-09-30"),
        expense(20, "2026-10-01"),
        expense(30, "2026-10-25"),
        expense(40, "2026-10-26"),
        expense(50, "2026-10-28T00:00:00Z"),
        expense(60, "2026-10-31"),
        expense(70, "2026-11-01"),
        expense(80, "2025-12-31"),
        expense(90, "2026-01-01"),
      ],
      ["2025-12", "2026-01", "2026-09", "2026-10", "2026-11"]
    );
    expect([...totals.entries()]).toEqual([
      ["2025-12", 80], ["2026-01", 90], ["2026-09", 10],
      ["2026-10", 200], ["2026-11", 70],
    ]);
  });
});

describe("computeMonthlyExpected", () => {
  it("counts confirmed receivable installments only once through their income", () => {
    const totals = computeMonthlyExpected(
      [income(150, "2026-09-12T00:00:00Z")],
      [installment(150, "2026-09-10T00:00:00Z", "2026-09-12T00:00:00Z", "income-1")],
      ["2026-09"]
    );

    expect(totals.get("2026-09")).toBe(150);
  });

  it("allocates overdue unconfirmed installments to their due calendar month", () => {
    const totals = computeMonthlyExpected(
      [],
      [installment(250, "2026-08-15T00:00:00Z")],
      ["2026-08", "2026-09"]
    );

    expect(totals.get("2026-08")).toBe(250);
    expect(totals.get("2026-09")).toBe(0);
  });
});

describe("expense forecast", () => {
  it("averages the 6 latest closed months with expenses", () => {
    const forecast = computeExpenseForecast(
      [
        expense(600, "2026-08-10T00:00:00Z"),
        expense(500, "2026-07-10T00:00:00Z"),
        expense(400, "2026-06-10T00:00:00Z"),
        expense(300, "2026-05-10T00:00:00Z"),
        expense(200, "2026-04-10T00:00:00Z"),
        expense(100, "2026-03-10T00:00:00Z"),
        expense(999, "2026-02-10T00:00:00Z"),
      ],
      new Date(2026, 8, 14)
    );

    expect(forecast).toEqual({
      value: 350,
      monthsUsed: 6,
      isReducedBase: false,
    });
  });

  it("uses a reduced base when only 3 closed months have expenses", () => {
    const forecast = computeExpenseForecast(
      [
        expense(600, "2026-08-10T00:00:00Z"),
        expense(300, "2026-06-10T00:00:00Z"),
        expense(900, "2026-04-10T00:00:00Z"),
      ],
      new Date(2026, 8, 14)
    );

    expect(forecast).toEqual({
      value: 600,
      monthsUsed: 3,
      isReducedBase: true,
    });
  });

  it("returns null forecast when no closed month has expenses", () => {
    const forecast = computeExpenseForecast(
      [expense(900, "2026-09-10T00:00:00Z")],
      new Date(2026, 8, 14)
    );

    expect(forecast).toEqual({
      value: null,
      monthsUsed: 0,
      isReducedBase: true,
    });
  });

  it("lists closed expense months from newest to oldest without current competence", () => {
    expect(getClosedExpenseMonths(new Date(2026, 8, 26), 3)).toEqual([
      "2026-08",
      "2026-07",
      "2026-06",
    ]);
  });
});

describe("buildDashboardTrendSeries", () => {
  it("builds 12 trend points with selected, closed and forecast flags", () => {
    const points = buildDashboardTrendSeries({
      selectedMonthKey: "2026-09",
      expenses: [expense(120, "2026-09-10T00:00:00Z")],
      incomes: [income(300, "2026-09-05T00:00:00Z")],
      installments: [installment(200, "2026-10-05T00:00:00Z")],
      referenceDate: new Date(2026, 9, 1),
      forecast: { value: 500, monthsUsed: 6, isReducedBase: false },
    });

    const selected = points.find((point) => point.monthKey === "2026-09");
    const open = points.find((point) => point.monthKey === "2026-10");

    expect(points).toHaveLength(12);
    expect(selected).toMatchObject({
      label: "set/26",
      actualSpend: 120,
      expectedIncome: 300,
      forecastSpend: null,
      isClosed: true,
      isSelected: true,
    });
    expect(open).toMatchObject({
      expectedIncome: 200,
      forecastSpend: 500,
      isClosed: false,
      isSelected: false,
    });
  });
});

describe("getDashboardQueryRange", () => {
  it("covers the union of trend window and forecast base months", () => {
    const window = buildDashboardMonthWindow("2026-09");
    const forecastBaseMonths = ["2026-02", "2026-03", "2026-04"];

    expect(getDashboardQueryRange(window, forecastBaseMonths)).toEqual({
      expenseStart: "2026-02-01",
      expenseEndExclusive: "2027-05-01",
      incomeStart: "2026-02-01",
      incomeEndExclusive: "2027-05-01",
    });
  });
});
