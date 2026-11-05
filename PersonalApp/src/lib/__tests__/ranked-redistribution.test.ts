import { describe, expect, it } from "vitest";
import { suggestRankedRedistribution } from "../ranked-redistribution";
import { AssetType, suggestRedistribution, type AssetRow, type CategoryAllocation } from "../portfolio-helpers";
import type { BestFiisSnapshot } from "../best-fiis-helpers";

function asset(ticker: string, currentValue: number, overrides: Partial<AssetRow> = {}): AssetRow {
  return {
    assetId: ticker, ticker, name: ticker, type: AssetType.FII, categoryId: "fiis",
    currentValue, investedValue: currentValue, profitLoss: 0, profitLossPct: 0,
    isStale: false, hasCurrentPrice: true, ...overrides,
  };
}

function allocation(categoryId: string, currentValue: number, targetPct: number): CategoryAllocation {
  return {
    categoryId, name: categoryId === "fiis" ? "FIIS" : categoryId, color: "#000000",
    currentValue, currentPct: currentValue / 10, targetPct,
    deviation: currentValue / 10 - targetPct,
  };
}

function ranking(tickers = ["VCJR11.SA", "HGLG11.SA"]): BestFiisSnapshot {
  const rows = tickers.map((ticker) => ({
    ticker, points: 1, appearances: 1, months: ["2026-10"], lastAppearance: "2026-10",
    status: "new" as const,
  }));
  return {
    months: ["2026-08", "2026-09", "2026-10", "2026-11"],
    referenceMonth: "2026-11", currentMonthPending: false, candidates: rows, ranking: rows,
  };
}

const allocations = [allocation("fiis", 250, 25), allocation("rf", 750, 75)];

describe("suggestRankedRedistribution", () => {
  it("discriminates FIIs even when the category already meets its target, with zero contribution", () => {
    const result = suggestRankedRedistribution(
      allocations, 0, 1000, [asset("VCJR11.SA", 50), asset("FORA11.SA", 200)], ranking(),
    );
    expect(result.status).toBe("ready");
    expect(result.suggestions).toEqual([]);
    expect(result.fiiCategory?.targetValue).toBe(250);
    expect(result.fiiSuggestions).toEqual([
      expect.objectContaining({ ticker: "VCJR11.SA", rank: 1, action: "buy", targetValue: 166.67, suggestedAmount: 116.67 }),
      expect.objectContaining({ ticker: "HGLG11.SA", rank: 2, action: "buy", targetValue: 83.33, suggestedAmount: 83.33 }),
      expect.objectContaining({ ticker: "FORA11.SA", rank: null, action: "sell", targetValue: 0, suggestedAmount: 200 }),
    ]);
    expect(result.amountToApply).toBe(200);
    expect(result.amountToWithdraw).toBe(200);
    expect(result.projectedTotal).toBe(1000);
  });

  it("uses the configured category target on the projected total and avoids double-counting FIIs", () => {
    const inputs = [allocation("fiis", 100, 25), allocation("rf", 900, 75)];
    const result = suggestRankedRedistribution(inputs, 200, 1000, [asset("VCJR11", 100)], ranking());
    expect(result.fiiCategory?.targetValue).toBe(300);
    expect(result.suggestions.some((row) => row.categoryId === "fiis")).toBe(false);
    expect(result.fiiSuggestions.map((row) => row.targetValue)).toEqual([200, 100]);
    expect(result.amountToApply).toBe(200);
    expect(result.amountToWithdraw).toBe(0);
    expect(result.amountToApply - result.amountToWithdraw).toBe(200);
  });

  it("combines sales from FIIs and the other categories in a single conserved cash flow", () => {
    const inputs = [allocation("fiis", 500, 25), allocation("rf", 500, 75)];
    const result = suggestRankedRedistribution(inputs, 100, 1000, [asset("FORA11", 500)], ranking());
    expect(result.fiiCategory?.targetValue).toBe(275);
    expect(result.suggestions).toEqual([
      expect.objectContaining({ categoryId: "rf", action: "apply", suggestedAmount: 325 }),
    ]);
    expect(result.amountToApply).toBe(600);
    expect(result.amountToWithdraw).toBe(500);
    expect(result.amountToApply - result.amountToWithdraw).toBe(100);
  });

  it("suggests partial sales for an overweight ranked FII", () => {
    const result = suggestRankedRedistribution(allocations, 0, 1000, [asset("VCJR11", 250)], ranking());
    expect(result.fiiSuggestions[0]).toMatchObject({ action: "sell", suggestedAmount: 83.33, rank: 1 });
  });

  it("normalizes tickers and aggregates multiple holdings without duplicating a symbol", () => {
    const result = suggestRankedRedistribution(
      allocations, 0, 1000, [asset(" vcjr11 ", 100), asset("VCJR11.SA", 150)], ranking(),
    );
    expect(result.fiiSuggestions[0].currentValue).toBe(250);
    expect(result.fiiSuggestions.filter((row) => row.ticker === "VCJR11.SA")).toHaveLength(1);
  });

  it.each([1, 7, 15])("keeps exact cents and nonincreasing targets for %i ranked FIIs", (count) => {
    const tickers = Array.from({ length: count }, (_, index) =>
      `AAA${String.fromCharCode(65 + index)}11.SA`);
    const result = suggestRankedRedistribution(
      [allocation("fiis", 0.17, 33.34), allocation("rf", 0.83, 66.66)],
      0.01, 1, [asset(tickers[0], 0.17)], ranking(tickers),
    );
    const targets = result.fiiSuggestions.map((row) => Math.round(row.targetValue * 100));
    expect(targets.reduce((sum, cents) => sum + cents, 0)).toBe(34);
    expect(targets.every((cents, index) => index === 0 || cents <= targets[index - 1])).toBe(true);
    expect(Math.round((result.amountToApply - result.amountToWithdraw) * 100)).toBe(1);
  });

  it("handles a zero target without suggesting new purchases", () => {
    const result = suggestRankedRedistribution(
      [allocation("fiis", 250, 0), allocation("rf", 750, 100)],
      0, 1000, [asset("VCJR11", 250)], ranking(),
    );
    expect(result.fiiCategory?.targetValue).toBe(0);
    expect(result.fiiSuggestions.filter((row) => row.action === "buy")).toEqual([]);
    expect(result.amountToWithdraw).toBe(250);
    expect(result.amountToApply).toBe(250);
  });

  it("uses the existing FIIS category when no FII is registered yet", () => {
    const result = suggestRankedRedistribution(
      [allocation("fiis", 0, 25), allocation("rf", 1000, 75)], 0, 1000, [], ranking(),
    );
    expect(result.fiiCategory?.targetValue).toBe(250);
    expect(result.fiiSuggestions.every((row) => row.action === "buy")).toBe(true);
  });

  it.each([null, ranking([])])("suspends all FII operations without a ranking, retaining other suggestions", (snapshot) => {
    const result = suggestRankedRedistribution(
      [allocation("fiis", 500, 25), allocation("rf", 500, 75)], 0, 1000,
      [asset("FORA11", 500)], snapshot,
    );
    expect(result.fiiSuspended).toBe(true);
    expect(result.warning).toMatch(/ranking.*vazio|indisponível/i);
    expect(result.fiiSuggestions).toEqual([]);
    expect(result.suggestions).toEqual([
      expect.objectContaining({ categoryId: "rf", action: "apply", suggestedAmount: 250 }),
    ]);
    expect(result.amountToWithdraw).toBe(0);
  });

  it("uses the previous month's ranking without pretending the current month is saved", () => {
    const snapshot = { ...ranking(), currentMonthPending: true, referenceMonth: "2026-10" };
    const result = suggestRankedRedistribution(allocations, 0, 1000, [asset("VCJR11", 250)], snapshot);
    expect(result.fiiSuspended).toBe(false);
    expect(result.warning).toContain("2026-10");
    expect(result.fiiSuggestions).not.toEqual([]);
  });

  it.each([
    [asset("VCJR11", 250, { hasCurrentPrice: false })],
    [asset("VCJR11", 250, { currentValue: NaN })],
    [asset("VCJR11", 250, { categoryId: "other" }), asset("HGLG11", 0)],
    [asset("VCJR11", 100), asset("OTHER", 150, { type: AssetType.Acao })],
    [asset("VCJR11", 100)],
  ])("suspends FIIs with ambiguous categories, incomplete valuation or inconsistent balances", (...assets) => {
    const result = suggestRankedRedistribution(allocations, 0, 1000, assets, ranking());
    expect(result.fiiSuspended).toBe(true);
    expect(result.warning).not.toBeNull();
    expect(result.fiiSuggestions).toEqual([]);
  });

  it("preserves ordinary category redistribution without FIIs", () => {
    const inputs = [allocation("a", 600, 50), allocation("b", 400, 50)];
    const base = suggestRedistribution(inputs, 0, 1000);
    const result = suggestRankedRedistribution(inputs, 0, 1000, [], null);
    expect(result).toMatchObject(base);
    expect(result.warning).toBeNull();
  });

  it("does not bypass the existing invalid target gate", () => {
    const result = suggestRankedRedistribution(
      [allocation("fiis", 250, 20), allocation("rf", 750, 75)], 0, 1000,
      [asset("VCJR11", 250)], ranking(),
    );
    expect(result.status).toBe("pending");
    expect(result.fiiSuggestions).toEqual([]);
  });
});
