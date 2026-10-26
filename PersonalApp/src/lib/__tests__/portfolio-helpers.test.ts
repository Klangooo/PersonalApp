import { describe, it, expect } from "vitest";
import {
  CATEGORY_COLOR_PALETTE,
  calcRfBalanceSummary,
  calcRfGrowthFactor,
  calcRfWithdrawal,
  calcPositionCurrentValue,
  calcPositionSale,
  isStalePrice,
  suggestRedistribution,
  nextCategoryColor,
  RfIndexer,
  type CategoryAllocation,
} from "../portfolio-helpers";

describe("RF balance calculations", () => {
  it("returns factor 1 for a repeated date", () => {
    expect(calcRfGrowthFactor({
      indexer: RfIndexer.CDI,
      rate: 100,
      startDate: "2026-09-11",
      endDate: "2026-09-11",
      observations: [],
    }).factor).toBe(1);
  });

  it("uses dated daily CDI observations in the half-open period", () => {
    const result = calcRfGrowthFactor({
      indexer: RfIndexer.CDI,
      rate: 100,
      startDate: "2026-09-01",
      endDate: "2026-09-04",
      observations: [
        { date: "2026-09-01", rate: 0.05 },
        { date: "2026-09-02", rate: 0.05 },
        { date: "2026-09-04", rate: 100 },
      ],
    });
    expect(result.factor).toBeCloseTo(Math.pow(1.0005, 2));
  });

  it("uses 100% of Selic regardless of a stored contract rate", () => {
    const result = calcRfGrowthFactor({
      indexer: RfIndexer.SELIC,
      rate: 100,
      startDate: "2026-09-01",
      endDate: "2026-09-02",
      observations: [{ date: "2026-09-01", rate: 0.05 }],
    });
    expect(result.factor).toBeCloseTo(1.0005);
  });

  it("compounds fixed annual interest proportionally to calendar days", () => {
    const result = calcRfGrowthFactor({
      indexer: RfIndexer.TaxaFixa,
      rate: 12,
      startDate: "2026-01-01",
      endDate: "2027-01-01",
      observations: [],
    });
    expect(result.factor).toBeCloseTo(Math.pow(1.12, 365 / 365));
  });

  it("combines dated IPCA observations and the proportional annual spread once", () => {
    const result = calcRfGrowthFactor({
      indexer: RfIndexer.IPCA,
      rate: 12,
      startDate: "2026-09-01",
      endDate: "2026-10-01",
      observations: [{ date: "2026-09-01", rate: 0.4 }],
    });
    expect(result.factor).toBeCloseTo(1.004 * Math.pow(1.12, 30 / 365));
    expect(result.lastIpcaDate).toBe("2026-09-01");
  });

  it("preserves remaining RF cost proportionally and positions after partial sales", () => {
    expect(calcRfWithdrawal(1100, 1000, 220)).toEqual({
      currentValue: 880,
      investedValue: 800,
    });
    expect(calcPositionSale(10, 4, 12)).toEqual({
      remainingQuantity: 6,
      proceeds: 48,
    });
  });

  it("values equity positions using market price, with no purchase-price fallback", () => {
    expect(calcPositionCurrentValue(11.77, 422.1)).toBeCloseTo(4968.117);
    expect(calcPositionCurrentValue(11.77, null)).toBeUndefined();
  });
});

describe("calcRfBalanceSummary", () => {
  it("calcula resultado sobre o saldo e custo consolidados", () => {
    const result = calcRfBalanceSummary(1100, 1000);
    expect(result.currentValue).toBe(1100);
    expect(result.investedValue).toBe(1000);
    expect(result.profitLoss).toBeCloseTo(100);
    expect(result.profitLossPct).toBeCloseTo(10);
  });

  it("retorna percentual zero sem custo remanescente", () => {
    const result = calcRfBalanceSummary(0, 0);
    expect(result.profitLoss).toBe(0);
    expect(result.profitLossPct).toBe(0);
  });

  it("rejeita saldo ou custo inválido", () => {
    expect(() => calcRfBalanceSummary(null, 0)).toThrow();
    expect(() => calcRfBalanceSummary(10, -1)).toThrow();
  });
});

// ---------------------------------------------------------------------------
// isStalePrice
// ---------------------------------------------------------------------------
describe("isStalePrice", () => {
  const daysAgo = (n: number) => {
    const d = new Date(Date.now() - n * 24 * 60 * 60 * 1000);
    return d.toISOString();
  };

  it("undefined → true", () => {
    expect(isStalePrice(undefined)).toBe(true);
  });

  it("string de hoje → false", () => {
    expect(isStalePrice(daysAgo(0))).toBe(false);
  });

  it("string de ontem → false", () => {
    expect(isStalePrice(daysAgo(1))).toBe(false);
  });

  it("string de há 2 dias exatos → false (limite é > 2 dias)", () => {
    // Exactly 2 days ago should NOT be stale (boundary: > 2)
    expect(isStalePrice(daysAgo(2))).toBe(false);
  });

  it("string de há 3 dias → true", () => {
    expect(isStalePrice(daysAgo(3))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// suggestRedistribution
// ---------------------------------------------------------------------------

const makeAlloc = (
  categoryId: string,
  currentValue: number,
  currentPct: number,
  targetPct: number,
): CategoryAllocation => ({
  categoryId,
  name: categoryId,
  color: "#000",
  currentValue,
  currentPct,
  targetPct,
  deviation: currentPct - targetPct,
});

describe("suggestRedistribution", () => {
  it("permite redistribuir sem aporte e informa saldo zero", () => {
    const allocs = [
      makeAlloc("A", 500, 50, 50),
      makeAlloc("B", 500, 50, 50),
    ];
    expect(suggestRedistribution(allocs, 0, 1000)).toMatchObject({
      status: "ready",
      suggestions: [],
      amountToApply: 0,
      amountToWithdraw: 0,
    });
    expect(suggestRedistribution([], 0, 0).status).toBe("empty");
  });

  it("simula retiradas e aplicações usando as metas do total projetado", () => {
    const allocs = [
      makeAlloc("A", 7000, 70, 50),
      makeAlloc("B", 3000, 30, 50),
    ];
    const result = suggestRedistribution(allocs, 0, 10000);
    expect(result.status).toBe("ready");
    expect(result.amountToWithdraw).toBe(2000);
    expect(result.amountToApply).toBe(2000);
    expect(result.suggestions).toEqual([
      expect.objectContaining({ categoryId: "A", action: "withdraw", suggestedAmount: 2000 }),
      expect.objectContaining({ categoryId: "B", action: "apply", suggestedAmount: 2000 }),
    ]);
  });

  it("conserva a identidade do aporte com os resgates simulados", () => {
    const allocs = [
      makeAlloc("A", 400, 40, 50),
      makeAlloc("B", 300, 30, 30),
      makeAlloc("C", 300, 30, 20),
    ];
    const result = suggestRedistribution(allocs, 300, 1000);
    expect(result.status).toBe("ready");
    expect(result.amountToWithdraw).toBe(40);
    expect(result.amountToApply).toBe(340);
    expect(result.amountToApply).toBe(300 + result.amountToWithdraw);
  });

  it("rejeita metas que não totalizam 100% e saldo sem categoria", () => {
    expect(suggestRedistribution([makeAlloc("A", 100, 100, 99)], 0, 100).status).toBe("pending");
    expect(suggestRedistribution([makeAlloc("A", 90, 90, 100)], 0, 100).status).toBe("pending");
    expect(suggestRedistribution([makeAlloc("A", 100, 100, 100)], -1, 100).status).toBe("pending");
  });

  it("arredonda valor-meta em centavos pelo maior resto com desempate estável", () => {
    const allocs = [
      makeAlloc("C", 0.36, 36, 33.34),
      makeAlloc("A", 0.32, 32, 33.33),
      makeAlloc("B", 0.32, 32, 33.33),
    ];
    const result = suggestRedistribution(allocs, 0, 1);
    expect(result.status).toBe("ready");
    expect(result.amountToWithdraw).toBe(0.02);
    expect(result.amountToApply).toBe(0.02);
    expect(result.amountToApply - result.amountToWithdraw).toBe(0);
    expect(result.projectedTotal).toBe(1);
    expect(result.suggestions).toEqual([
      expect.objectContaining({ categoryId: "C", action: "withdraw", suggestedAmount: 0.02 }),
      expect.objectContaining({ categoryId: "A", action: "apply", suggestedAmount: 0.01 }),
      expect.objectContaining({ categoryId: "B", action: "apply", suggestedAmount: 0.01 }),
    ]);
  });
});

// ---------------------------------------------------------------------------
// nextCategoryColor
// ---------------------------------------------------------------------------
describe("nextCategoryColor", () => {
  it("sem usedColors: retorna a primeira cor da paleta", () => {
    expect(nextCategoryColor([])).toBe(CATEGORY_COLOR_PALETTE[0]);
  });

  it("com algumas usadas: retorna a próxima disponível", () => {
    expect(nextCategoryColor([CATEGORY_COLOR_PALETTE[0]])).toBe(CATEGORY_COLOR_PALETTE[1]);
    expect(nextCategoryColor([CATEGORY_COLOR_PALETTE[0], CATEGORY_COLOR_PALETTE[1]])).toBe(
      CATEGORY_COLOR_PALETTE[2],
    );
  });

  it("com todas usadas: volta para a primeira (ciclo)", () => {
    const result = nextCategoryColor([...CATEGORY_COLOR_PALETTE]);
    expect(CATEGORY_COLOR_PALETTE).toContain(result);
    // With all 8 used, length=8, 8 % 8 = 0 → first color
    expect(result).toBe(CATEGORY_COLOR_PALETTE[0]);
  });
});
