import { describe, expect, it } from "vitest";
import type { Cr6ca_assets } from "@/generated/models/Cr6ca_assetsModel";
import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import type { Cr6ca_goals } from "@/generated/models/Cr6ca_goalsModel";
import type { Cr6ca_incomes } from "@/generated/models/Cr6ca_incomesModel";
import type { Cr6ca_positions } from "@/generated/models/Cr6ca_positionsModel";
import type { Cr6ca_wealthadjustments } from "@/generated/models/Cr6ca_wealthadjustmentsModel";
import {
  buildTransactionalCutoffFilter,
  buildWealthExpenseFilter,
  buildWealthIncomeFilter,
  computeAccumulatedWealth,
  computeGoalsCurrentValue,
  computeInvestmentsCurrentValue,
  hasUnpricedInvestments,
  computeManualAdjustmentsSummary,
  computeMonthlyWealthEvolution,
  WealthAdjustmentDirection,
  WEALTH_TRANSACTION_CUTOFF,
} from "../accumulated-wealth-helpers";

describe("filter builders", () => {
  it("builds cutoff filter with field name", () => {
    expect(buildTransactionalCutoffFilter("cr6ca_income_date")).toBe(
      "cr6ca_income_date ge 2026-07-26T00:00:00Z"
    );
  });

  it("builds income and expense filters with cutoff appended", () => {
    const reference = new Date(2026, 8, 10);
    expect(buildWealthIncomeFilter(reference)).toContain(
      "cr6ca_income_date ge 2026-09-01T00:00:00Z and cr6ca_income_date lt 2026-10-01T00:00:00Z"
    );
    expect(buildWealthExpenseFilter(reference)).toContain(
      "cr6ca_expense_date ge 2026-08-26T00:00:00Z and cr6ca_expense_date lt 2026-09-26T00:00:00Z"
    );
    expect(buildWealthIncomeFilter(reference)).toContain(
      "cr6ca_income_date ge 2026-07-26T00:00:00Z"
    );
    expect(buildWealthExpenseFilter(reference)).toContain(
      "cr6ca_expense_date ge 2026-07-26T00:00:00Z"
    );
  });
});

describe("investment, goal and manual adjustment summaries", () => {
  it("computes investment current value for variable and fixed-income assets", () => {
    const assets = [
      { cr6ca_assetid: "a1", cr6ca_type: 100000000 as never },
      {
        cr6ca_assetid: "a2",
        cr6ca_type: 100000002 as never,
        cr6ca_rf_balance: 550,
        cr6ca_rf_remaining_cost: 500,
      },
    ] as unknown as Cr6ca_assets[];
    const positions = [
      {
        _cr6ca_asset_value: "a1",
        cr6ca_quantity: 10,
        cr6ca_current_price: 12,
      },
    ] as Cr6ca_positions[];
    expect(computeInvestmentsCurrentValue(assets, positions)).toBe(670);
  });

  it("does not use purchase average as a market value fallback", () => {
    const assets = [
      { cr6ca_assetid: "a1", cr6ca_type: 100000000 as never },
    ] as unknown as Cr6ca_assets[];
    const positions = [
      {
        _cr6ca_asset_value: "a1",
        cr6ca_quantity: 11.77,
        cr6ca_average_price: 100,
        cr6ca_current_price: undefined,
      },
    ] as Cr6ca_positions[];

    expect(computeInvestmentsCurrentValue(assets, positions)).toBe(0);
    expect(hasUnpricedInvestments(assets, positions)).toBe(true);
  });

  it("market value is unchanged when only purchase average changes", () => {
    const assets = [
      { cr6ca_assetid: "a1", cr6ca_type: 100000000 as never },
    ] as unknown as Cr6ca_assets[];
    const positions = [
      {
        _cr6ca_asset_value: "a1",
        cr6ca_quantity: 11.77,
        cr6ca_average_price: 100,
        cr6ca_current_price: 422.1,
      },
    ] as Cr6ca_positions[];

    expect(computeInvestmentsCurrentValue(assets, positions)).toBeCloseTo(4968.117);
    positions[0].cr6ca_average_price = 400;
    expect(computeInvestmentsCurrentValue(assets, positions)).toBeCloseTo(4968.117);
    expect(hasUnpricedInvestments(assets, positions)).toBe(false);
  });

  it("sums goals current amount", () => {
    const goals = [
      { cr6ca_current_amount: 1500 },
      { cr6ca_current_amount: 800 },
      { cr6ca_current_amount: undefined },
    ] as Cr6ca_goals[];

    expect(computeGoalsCurrentValue(goals)).toBe(2300);
  });

  it("sums manual adjustments by direction and ignores entries before cutoff", () => {
    const adjustments = [
      {
        cr6ca_amount: 200,
        cr6ca_direction: WealthAdjustmentDirection.Input as never,
        cr6ca_effective_date: "2026-08-01T00:00:00Z",
      },
      {
        cr6ca_amount: 75,
        cr6ca_direction: WealthAdjustmentDirection.Output as never,
        cr6ca_effective_date: "2026-08-02T00:00:00Z",
      },
      {
        cr6ca_amount: 999,
        cr6ca_direction: WealthAdjustmentDirection.Input as never,
        cr6ca_effective_date: "2026-07-20T00:00:00Z",
      },
    ] as unknown as Cr6ca_wealthadjustments[];

    expect(computeManualAdjustmentsSummary(adjustments)).toEqual({
      manualInput: 200,
      manualOutput: 75,
    });
  });
});

describe("computeAccumulatedWealth", () => {
  it("applies formula with month/cycle windows and cutoff without counting goals twice", () => {
    const result = computeAccumulatedWealth({
      referenceDate: new Date(2026, 8, 10),
      incomes: [
        { cr6ca_amount: 1000, cr6ca_income_date: "2026-09-05T00:00:00Z" },
        { cr6ca_amount: 300, cr6ca_income_date: "2026-09-08T00:00:00Z", cr6ca_source: "A Receber" },
        { cr6ca_amount: 999, cr6ca_income_date: "2026-08-05T00:00:00Z" },
        { cr6ca_amount: 888, cr6ca_income_date: "2026-07-10T00:00:00Z" },
      ] as Cr6ca_incomes[],
      expenses: [
        { cr6ca_amount: 400, cr6ca_expense_date: "2026-08-30T00:00:00Z" },
        { cr6ca_amount: 100, cr6ca_expense_date: "2026-09-20T00:00:00Z" },
        { cr6ca_amount: 999, cr6ca_expense_date: "2026-09-27T00:00:00Z" },
        { cr6ca_amount: 777, cr6ca_expense_date: "2026-07-20T00:00:00Z" },
      ] as Cr6ca_expenses[],
      assets: [{ cr6ca_assetid: "a1", cr6ca_type: 100000000 as never }] as unknown as Cr6ca_assets[],
      positions: [
        { _cr6ca_asset_value: "a1", cr6ca_quantity: 20, cr6ca_current_price: 10 },
      ] as Cr6ca_positions[],
      goals: [
        { cr6ca_current_amount: 450 },
      ] as Cr6ca_goals[],
      manualAdjustments: [
        {
          cr6ca_amount: 90,
          cr6ca_direction: WealthAdjustmentDirection.Input as never,
          cr6ca_effective_date: "2026-08-02T00:00:00Z",
        },
        {
          cr6ca_amount: 40,
          cr6ca_direction: WealthAdjustmentDirection.Output as never,
          cr6ca_effective_date: "2026-08-03T00:00:00Z",
        },
      ] as unknown as Cr6ca_wealthadjustments[],
    });

    expect(result.referenceIncomeMonth).toBe("2026-09");
    expect(result.referenceExpenseCycleMonth).toBe("2026-09");
    expect(result.transactionCutoff).toBe(WEALTH_TRANSACTION_CUTOFF);
    expect(result.breakdown).toEqual({
      investments: 200,
      goals: 450,
      incomeAndConfirmedReceivables: 1300,
      manualInput: 90,
      manualOutput: 40,
      expenses: 500,
    });
    // Goals remain informational because their money is already represented by investments.
    // total = investments (200) + income (1300) + manualIn (90) - manualOut (40) - expenses (500) = 1050
    expect(result.totalAccumulated).toBe(1050);
  });

  it("returns zeros when no data is available", () => {
    const result = computeAccumulatedWealth({
      referenceDate: new Date(2026, 8, 10),
      incomes: [],
      expenses: [],
      assets: [],
      positions: [],
      manualAdjustments: [],
      goals: [],
    });

    expect(result.breakdown).toEqual({
      investments: 0,
      goals: 0,
      incomeAndConfirmedReceivables: 0,
      manualInput: 0,
      manualOutput: 0,
      expenses: 0,
    });
    expect(result.totalAccumulated).toBe(0);
  });

  it("keeps negative totals explicit when expenses outweigh resources", () => {
    const result = computeAccumulatedWealth({
      referenceDate: new Date(2026, 8, 10),
      incomes: [{ cr6ca_amount: 100, cr6ca_income_date: "2026-09-01T00:00:00Z" }] as Cr6ca_incomes[],
      expenses: [{ cr6ca_amount: 450, cr6ca_expense_date: "2026-09-10T00:00:00Z" }] as Cr6ca_expenses[],
      assets: [],
      positions: [],
      manualAdjustments: [],
      goals: [],
    });

    expect(result.totalAccumulated).toBe(-350);
  });
});

describe("computeMonthlyWealthEvolution", () => {
  it("computes month-by-month points with cumulative wealth from cutoff month", () => {
    const reference = new Date(2026, 8, 15); // 2026-09
    const points = computeMonthlyWealthEvolution({
      referenceDate: reference,
      incomes: [
        { cr6ca_amount: 2000, cr6ca_income_date: "2026-08-05T00:00:00Z" },
        { cr6ca_amount: 2500, cr6ca_income_date: "2026-09-05T00:00:00Z" },
      ] as Cr6ca_incomes[],
      expenses: [
        // cycle 2026-08 is 2026-07-26 .. 2026-08-25
        { cr6ca_amount: 800, cr6ca_expense_date: "2026-08-10T00:00:00Z" },
        // cycle 2026-09 is 2026-08-26 .. 2026-09-25
        { cr6ca_amount: 1200, cr6ca_expense_date: "2026-09-02T00:00:00Z" },
      ] as Cr6ca_expenses[],
      assets: [{ cr6ca_assetid: "a1", cr6ca_type: 100000000 as never }] as unknown as Cr6ca_assets[],
      positions: [
        { _cr6ca_asset_value: "a1", cr6ca_quantity: 10, cr6ca_current_price: 100 },
      ] as Cr6ca_positions[], // 1000
      goals: [{ cr6ca_current_amount: 500 }] as Cr6ca_goals[], // 500
      manualAdjustments: [
        {
          cr6ca_amount: 100,
          cr6ca_direction: WealthAdjustmentDirection.Input as never,
          cr6ca_effective_date: "2026-08-02T00:00:00Z",
        },
      ] as unknown as Cr6ca_wealthadjustments[],
    });

    expect(points).toHaveLength(2);
    expect(points[0].monthKey).toBe("2026-08");
    expect(points[0].investments).toBe(1000);
    expect(points[0].goals).toBe(500);
    expect(points[0].monthlyIncomes).toBe(2000);
    expect(points[0].monthlyExpenses).toBe(800);
    expect(points[0].monthlyAdjustmentsNet).toBe(100);
    // net flow month 1 = 2000 - 800 + 100 = 1300
    expect(points[0].monthlyNetFlow).toBe(1300);
    expect(points[0].cumulativeNetFlow).toBe(1300);
    // Goals are informational and do not increase the total beyond investments.
    // total month 1 = 1000 + 1300 = 2300
    expect(points[0].totalWealth).toBe(2300);

    expect(points[1].monthKey).toBe("2026-09");
    expect(points[1].monthlyIncomes).toBe(2500);
    expect(points[1].monthlyExpenses).toBe(1200);
    expect(points[1].monthlyNetFlow).toBe(1300);
    expect(points[1].cumulativeNetFlow).toBe(2600);
    // total month 2 = 1000 + 2600 = 3600
    expect(points[1].totalWealth).toBe(3600);
  });
});
