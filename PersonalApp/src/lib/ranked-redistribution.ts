import { normalizeFiiTicker, type BestFiisSnapshot } from "./best-fiis-helpers";
import {
  AssetType,
  suggestRedistribution,
  type AssetRow,
  type CategoryAllocation,
  type RedistributionResult,
} from "./portfolio-helpers";

export interface FiiRedistributionSuggestion {
  ticker: string;
  rank: number | null;
  action: "buy" | "sell" | "hold";
  currentValue: number;
  targetValue: number;
  suggestedAmount: number;
  targetPct: number;
}

export interface RankedRedistributionResult extends RedistributionResult {
  fiiSuggestions: FiiRedistributionSuggestion[];
  fiiCategory: { name: string; targetValue: number } | null;
  fiiSuspended: boolean;
  warning: string | null;
}

export function suggestRankedRedistribution(
  allocations: CategoryAllocation[],
  availableAmount: number,
  totalCurrentValue: number,
  assets: readonly AssetRow[],
  snapshot: BestFiisSnapshot | null,
): RankedRedistributionResult {
  const base = suggestRedistribution(allocations, availableAmount, totalCurrentValue);
  const result: RankedRedistributionResult = {
    ...base, fiiSuggestions: [], fiiCategory: null, fiiSuspended: false, warning: null,
  };
  if (base.status !== "ready") return result;

  const fiis = assets.filter((asset) => asset.type === AssetType.FII);
  const categoryIds = new Set(fiis.map((asset) => asset.categoryId));
  // The category has no type column. Use its existing name only when no FII is registered.
  if (fiis.length === 0) {
    for (const category of allocations) {
      if (/^fiis?$/i.test(category.name.trim())) categoryIds.add(category.categoryId);
    }
  }
  if (categoryIds.size === 0) return result;

  function suspendFiis(warning: string): RankedRedistributionResult {
    const suggestions = base.suggestions.filter((row) => !categoryIds.has(row.categoryId));
    return {
      ...result,
      warning,
      fiiSuspended: true,
      suggestions,
      amountToApply: suggestions.reduce((sum, row) =>
        sum + (row.action === "apply" ? Math.round(row.suggestedAmount * 100) : 0), 0) / 100,
      amountToWithdraw: suggestions.reduce((sum, row) =>
        sum + (row.action === "withdraw" ? Math.round(row.suggestedAmount * 100) : 0), 0) / 100,
    };
  }

  const category = allocations.find((row) => categoryIds.has(row.categoryId));
  if (categoryIds.size !== 1 || categoryIds.has(undefined) || !category) {
    return suspendFiis("Operações de FIIs suspensas: mantenha os FIIs em uma única categoria exclusiva para simular por ranking.");
  }
  if (assets.some((asset) =>
    asset.categoryId === category.categoryId && asset.type !== AssetType.FII,
  )) {
    return suspendFiis("Operações de FIIs suspensas: a categoria de FIIs também contém outros tipos de ativos.");
  }
  if (fiis.some((asset) =>
    asset.hasCurrentPrice === false || !Number.isFinite(asset.currentValue) || asset.currentValue < 0,
  )) {
    return suspendFiis("Operações de FIIs suspensas: há FIIs sem cotação válida. Atualize as cotações antes de simular.");
  }
  if (!snapshot || snapshot.ranking.length === 0) {
    return suspendFiis("Operações de FIIs suspensas: o ranking está vazio ou indisponível. Salve uma seleção em Melhores FIIs ou tente carregar novamente.");
  }

  const currentByTicker = new Map<string, number>();
  for (const asset of fiis) {
    const ticker = normalizeFiiTicker(asset.ticker);
    currentByTicker.set(ticker, (currentByTicker.get(ticker) ?? 0) + Math.round(asset.currentValue * 100));
  }
  if (Array.from(currentByTicker.values()).reduce((sum, value) => sum + value, 0) !==
    Math.round(category.currentValue * 100)) {
    return suspendFiis("Operações de FIIs suspensas: o saldo dos FIIs não corresponde ao saldo da categoria.");
  }

  const categoryMovement = base.suggestions.find((row) => row.categoryId === category.categoryId);
  const targetCents = Math.round(category.currentValue * 100) +
    (categoryMovement ? Math.round(categoryMovement.suggestedAmount * 100) *
      (categoryMovement.action === "apply" ? 1 : -1) : 0);
  const count = snapshot.ranking.length;
  const totalWeight = count * (count + 1) / 2;
  const targets = snapshot.ranking.map((row, index) => {
    const numerator = targetCents * (count - index);
    return {
      ticker: normalizeFiiTicker(row.ticker),
      rank: index + 1,
      cents: Math.floor(numerator / totalWeight),
      remainder: numerator % totalWeight,
    };
  });
  if (new Set(targets.map((target) => target.ticker)).size !== count) {
    return suspendFiis("Operações de FIIs suspensas: há tickers duplicados no ranking.");
  }
  const remaining = targetCents - targets.reduce((sum, target) => sum + target.cents, 0);
  const remainderOrder = [...targets].sort((a, b) => b.remainder - a.remainder || a.rank - b.rank);
  for (let index = 0; index < remaining; index++) remainderOrder[index].cents += 1;

  const fiiSuggestions: FiiRedistributionSuggestion[] = targets.map((target) => {
    const current = currentByTicker.get(target.ticker) ?? 0;
    const delta = target.cents - current;
    currentByTicker.delete(target.ticker);
    return {
      ticker: target.ticker,
      rank: target.rank,
      action: delta > 0 ? "buy" : delta < 0 ? "sell" : "hold",
      currentValue: current / 100,
      targetValue: target.cents / 100,
      suggestedAmount: Math.abs(delta) / 100,
      targetPct: targetCents === 0 ? 0 : target.cents / targetCents * 100,
    };
  });
  for (const [ticker, current] of [...currentByTicker].sort(([a], [b]) => a.localeCompare(b))) {
    if (current === 0) continue;
    fiiSuggestions.push({
      ticker, rank: null, action: "sell", currentValue: current / 100,
      targetValue: 0, suggestedAmount: current / 100, targetPct: 0,
    });
  }

  const suggestions = base.suggestions.filter((row) => row.categoryId !== category.categoryId);
  const applyCents = suggestions.reduce((sum, row) =>
    sum + (row.action === "apply" ? Math.round(row.suggestedAmount * 100) : 0), 0) +
    fiiSuggestions.reduce((sum, row) =>
      sum + (row.action === "buy" ? Math.round(row.suggestedAmount * 100) : 0), 0);
  const withdrawCents = suggestions.reduce((sum, row) =>
    sum + (row.action === "withdraw" ? Math.round(row.suggestedAmount * 100) : 0), 0) +
    fiiSuggestions.reduce((sum, row) =>
      sum + (row.action === "sell" ? Math.round(row.suggestedAmount * 100) : 0), 0);
  return {
    ...result, suggestions, fiiSuggestions,
    fiiCategory: { name: category.name, targetValue: targetCents / 100 },
    amountToApply: applyCents / 100, amountToWithdraw: withdrawCents / 100,
    warning: snapshot.currentMonthPending
      ? `Seleção do mês atual pendente: FIIs calculados com o ranking de ${snapshot.referenceMonth}.`
      : null,
  };
}
