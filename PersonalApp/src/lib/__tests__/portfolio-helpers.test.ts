import { describe, it, expect } from "vitest";
import {
  CATEGORY_COLOR_PALETTE,
  calcRfContribution,
  calcRfAssetSummary,
  calcUpdatedRfValue,
  isStalePrice,
  suggestRedistribution,
  nextCategoryColor,
  RfIndexer,
  type CategoryAllocation,
} from "../portfolio-helpers";

// ---------------------------------------------------------------------------
// calcUpdatedRfValue
// ---------------------------------------------------------------------------
describe("calcUpdatedRfValue", () => {
  it("principal <= 0 → retorna 0", () => {
    expect(calcUpdatedRfValue({ principal: 0, contributionDate: "2026-01-01" })).toBe(0);
    expect(calcUpdatedRfValue({ principal: -100, contributionDate: "2026-01-01" })).toBe(0);
  });

  it("sem contributionDate → retorna principal", () => {
    expect(calcUpdatedRfValue({ principal: 1000 })).toBe(1000);
  });

  it("mesma data de aporte (0 dias) → retorna principal", () => {
    const today = new Date("2026-09-11");
    expect(
      calcUpdatedRfValue({ principal: 1000, contributionDate: "2026-09-11", targetDate: today }),
    ).toBe(1000);
  });

  it("CDI 100% de taxa por 10 dias → calcula rendimento composto", () => {
    const targetDate = new Date("2026-09-11");
    const result = calcUpdatedRfValue({
      principal: 1000,
      contributionDate: "2026-09-01",
      indexer: RfIndexer.CDI,
      rate: 100,
      cdiDailyRate: 0.05, // 0.05% per day
      targetDate,
    });
    // 1000 * (1.0005)^10 = 1005.01
    expect(result).toBeGreaterThan(1000);
    expect(result).toBeCloseTo(1005.01, 1);
  });

  it("SELIC pós-fixada por 10 dias → usa 100% da taxa diária", () => {
    const targetDate = new Date("2026-09-11");
    const result = calcUpdatedRfValue({
      principal: 1000,
      contributionDate: "2026-09-01",
      indexer: RfIndexer.SELIC,
      rate: 22.08,
      selicDailyRate: 0.05,
      targetDate,
    });
    // O campo rate não representa percentual da Selic para títulos pós-fixados.
    expect(result).toBeCloseTo(1005.01, 1);
  });

  it("TaxaFixa 12% a.a. → calcula valor acumulado", () => {
    const targetDate = new Date("2026-09-11");
    const result = calcUpdatedRfValue({
      principal: 1000,
      contributionDate: "2026-01-01",
      indexer: RfIndexer.TaxaFixa,
      rate: 12,
      targetDate,
    });
    expect(result).toBeGreaterThan(1000);
  });
});

// ---------------------------------------------------------------------------
// calcRfContribution
// ---------------------------------------------------------------------------
describe("calcRfContribution", () => {
  it("com currentValue definido: profitLoss e profitLossPct corretos", () => {
    const result = calcRfContribution(1000, 1100);
    expect(result.principal).toBe(1000);
    expect(result.currentValue).toBe(1100);
    expect(result.profitLoss).toBeCloseTo(100);
    expect(result.profitLossPct).toBeCloseTo(10);
  });

  it("com currentValue undefined: usa principal como fallback, profitLoss = 0", () => {
    const result = calcRfContribution(1000, undefined);
    expect(result.currentValue).toBe(1000);
    expect(result.profitLoss).toBe(0);
    expect(result.profitLossPct).toBe(0);
  });

  it("com currentValue < principal: profitLoss negativo", () => {
    const result = calcRfContribution(1000, 900);
    expect(result.profitLoss).toBeCloseTo(-100);
    expect(result.profitLossPct).toBeCloseTo(-10);
  });
});

// ---------------------------------------------------------------------------
// calcRfAssetSummary
// ---------------------------------------------------------------------------
describe("calcRfAssetSummary", () => {
  it("lista vazia: todos os totais = 0", () => {
    const result = calcRfAssetSummary([]);
    expect(result.totalPrincipal).toBe(0);
    expect(result.totalCurrentValue).toBe(0);
    expect(result.totalProfitLoss).toBe(0);
    expect(result.totalProfitLossPct).toBe(0);
  });

  it("um aporte sem currentValue: usa principal", () => {
    const result = calcRfAssetSummary([{ principal: 500 }]);
    expect(result.totalCurrentValue).toBe(500);
    expect(result.totalProfitLoss).toBe(0);
  });

  it("múltiplos aportes: soma corretamente principal e currentValue", () => {
    const result = calcRfAssetSummary([
      { principal: 1000, currentValue: 1100 },
      { principal: 2000, currentValue: 2200 },
    ]);
    expect(result.totalPrincipal).toBe(3000);
    expect(result.totalCurrentValue).toBe(3300);
    expect(result.totalProfitLoss).toBeCloseTo(300);
  });

  it("profitLossPct correto para soma", () => {
    const result = calcRfAssetSummary([
      { principal: 1000, currentValue: 1100 },
      { principal: 2000, currentValue: 2200 },
    ]);
    // 300 / 3000 * 100 = 10%
    expect(result.totalProfitLossPct).toBeCloseTo(10);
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
  it("availableAmount <= 0 → array vazio", () => {
    const allocs = [makeAlloc("A", 500, 50, 60)];
    expect(suggestRedistribution(allocs, 0, 1000)).toEqual([]);
    expect(suggestRedistribution(allocs, -100, 1000)).toEqual([]);
  });

  it("todas as categorias acima da meta → array vazio", () => {
    const allocs = [
      makeAlloc("A", 600, 60, 50),
      makeAlloc("B", 400, 40, 30),
    ];
    expect(suggestRedistribution(allocs, 200, 1000)).toEqual([]);
  });

  it("uma categoria abaixo: recebe 100% do valor disponível", () => {
    // Total = 1000, adding 200 → newTotal = 1200
    // A has target 60% → wants 720, has 500 → deficit 220
    const allocs = [makeAlloc("A", 500, 50, 60)];
    const result = suggestRedistribution(allocs, 200, 1000);
    expect(result).toHaveLength(1);
    expect(result[0].suggestedAmount).toBeCloseTo(200);
  });

  it("duas categorias abaixo com déficits diferentes: distribuição proporcional ao déficit", () => {
    // totalCurrentValue = 1000, availableAmount = 300, newTotal = 1300
    // A: target 50% → wants 650, has 400 → deficit 250
    // B: target 30% → wants 390, has 300 → deficit 90
    // totalDeficit = 340
    // A gets 300 * (250/340), B gets 300 * (90/340)
    const allocs = [
      makeAlloc("A", 400, 40, 50),
      makeAlloc("B", 300, 30, 30), // exactly at target in current, but newTotal changes it
      makeAlloc("C", 300, 30, 20), // above target
    ];
    // Recalculate: newTotal=1300
    // A: wants 650, has 400 → deficit 250
    // B: wants 390, has 300 → deficit 90
    // C: wants 260, has 300 → deficit 0 (above)
    const result = suggestRedistribution(allocs, 300, 1000);
    expect(result).toHaveLength(2);
    const a = result.find((r) => r.categoryId === "A")!;
    const b = result.find((r) => r.categoryId === "B")!;
    expect(a.suggestedAmount).toBeCloseTo(300 * (250 / 340), 5);
    expect(b.suggestedAmount).toBeCloseTo(300 * (90 / 340), 5);
  });

  it("projectedPct calculado corretamente após aporte", () => {
    // totalCurrentValue = 1000, availableAmount = 200, newTotal = 1200
    // A: target 60% → wants 720, has 500 → deficit 220, gets all 200
    // projectedPct = (500 + 200) / 1200 * 100 ≈ 58.33%
    const allocs = [makeAlloc("A", 500, 50, 60)];
    const result = suggestRedistribution(allocs, 200, 1000);
    expect(result[0].projectedPct).toBeCloseTo((700 / 1200) * 100, 4);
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
