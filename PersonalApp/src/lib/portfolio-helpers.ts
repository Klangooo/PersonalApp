export const AssetType = {
  Acao: 100000000,
  FII: 100000001,
  RendaFixa: 100000002,
} as const;

export const RfSubType = {
  Caixinha: 100,
  TesouroDireto: 101,
  CDB: 102,
  LCI: 103,
  LCA: 104,
  Outro: 105,
} as const;

export const RfIndexer = {
  CDI: 200,
  SELIC: 201,
  IPCA: 202,
  TaxaFixa: 203,
} as const;

export interface AssetRow {
  assetId: string;
  ticker: string;
  name: string;
  type: number;
  categoryId: string | undefined;
  currentValue: number;
  investedValue: number;
  profitLoss: number;
  profitLossPct: number;
  hasCurrentPrice?: boolean;
  dailyChangePct?: number;
  dailyChange?: number;
  lastUpdated?: string;
  isStale: boolean;
  rfSubtype?: number;
  hasPriceFetchError?: boolean;
}

export interface CategoryAllocation {
  categoryId: string;
  name: string;
  color: string;
  currentValue: number;
  currentPct: number;
  targetPct: number;
  deviation: number;
}

export interface RedistributionSuggestion {
  categoryId: string;
  name: string;
  color: string;
  action: "apply" | "withdraw";
  suggestedAmount: number;
  currentPct: number;
  projectedPct: number;
}

export interface RedistributionResult {
  status: "ready" | "pending" | "empty";
  pendingReason?: string;
  suggestions: RedistributionSuggestion[];
  amountToApply: number;
  amountToWithdraw: number;
  projectedTotal: number;
}

export interface RfRateObservation {
  date: string;
  rate: number;
}

export interface RfGrowthFactorParams {
  indexer: number;
  rate: number;
  startDate: string;
  endDate: string;
  observations: RfRateObservation[];
  lastIpcaDate?: string;
}

export interface RfGrowthFactorResult {
  factor: number;
  lastIpcaDate?: string;
}

export interface RfBalanceSummary {
  currentValue: number;
  investedValue: number;
  profitLoss: number;
  profitLossPct: number;
}

function dateKey(value: string): string {
  const key = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) {
    throw new Error(`Data inválida para cálculo de rendimento: ${value}`);
  }
  const date = new Date(`${key}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== key) {
    throw new Error(`Data inválida para cálculo de rendimento: ${value}`);
  }
  return key;
}

function daysBetween(startDate: string, endDate: string): number {
  return (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86_400_000;
}

function hasWeekday(startDate: string, endDate: string): boolean {
  for (let date = new Date(`${startDate}T00:00:00Z`); date < new Date(`${endDate}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + 1)) {
    const day = date.getUTCDay();
    if (day !== 0 && day !== 6) return true;
  }
  return false;
}

function annualCompoundFactor(rate: number, days: number): number {
  if (!Number.isFinite(rate) || rate <= -100) {
    throw new Error("A taxa anual informada não é válida.");
  }
  return Math.pow(1 + rate / 100, days / 365);
}

export function calcRfGrowthFactor(params: RfGrowthFactorParams): RfGrowthFactorResult {
  const startDate = dateKey(params.startDate);
  const endDate = dateKey(params.endDate);
  const lastIpcaDate = params.lastIpcaDate ? dateKey(params.lastIpcaDate) : undefined;
  const elapsedDays = daysBetween(startDate, endDate);

  if (elapsedDays < 0) {
    throw new Error("A data final do rendimento não pode ser anterior à data-base.");
  }
  if (elapsedDays === 0) return { factor: 1, lastIpcaDate };

  const observationDates = new Set<string>();
  const observations = params.observations
    .map((observation) => {
      const date = dateKey(observation.date);
      if (!Number.isFinite(observation.rate)) {
        throw new Error(`Taxa inválida na série de renda fixa para ${date}.`);
      }
      if (observationDates.has(date)) {
        throw new Error(`Observação duplicada na série de renda fixa para ${date}.`);
      }
      observationDates.add(date);
      return { date, rate: observation.rate };
    })
    .filter((observation) => observation.date < endDate)
    .sort((a, b) => a.date.localeCompare(b.date));

  let factor = 1;
  let nextIpcaDate = lastIpcaDate;

  if (params.indexer === RfIndexer.CDI || params.indexer === RfIndexer.SELIC) {
    const dailyObservations = observations.filter(
      (observation) => observation.date >= startDate,
    );
    if (dailyObservations.length === 0 && hasWeekday(startDate, endDate)) {
      throw new Error(
        `Não foram encontradas taxas diárias no BCB para o período de ${startDate} até antes de ${endDate}. Aguarde a publicação das taxas e tente novamente; o rendimento não será estimado.`,
      );
    }
    const rateFactor = params.indexer === RfIndexer.CDI ? params.rate / 100 : 1;
    factor = dailyObservations.reduce((result, observation) => {
      const dailyFactor = 1 + (observation.rate / 100) * rateFactor;
      if (dailyFactor <= 0) throw new Error("A série diária contém uma taxa inválida.");
      return result * dailyFactor;
    }, 1);
  } else if (params.indexer === RfIndexer.IPCA) {
    const monthlyObservations = observations.filter((observation) =>
      lastIpcaDate
        ? observation.date > lastIpcaDate
        : observation.date >= startDate,
    );
    for (const observation of monthlyObservations) {
      const monthlyFactor = 1 + observation.rate / 100;
      if (monthlyFactor <= 0) throw new Error("A série mensal contém uma taxa inválida.");
      factor *= monthlyFactor;
      nextIpcaDate = observation.date;
    }
    factor *= annualCompoundFactor(params.rate, elapsedDays);
  } else if (params.indexer === RfIndexer.TaxaFixa) {
    factor = annualCompoundFactor(params.rate, elapsedDays);
  } else {
    throw new Error("O indexador de renda fixa não é reconhecido.");
  }

  if (!Number.isFinite(factor) || factor <= 0) {
    throw new Error("Não foi possível calcular um fator de rendimento válido.");
  }

  return { factor, lastIpcaDate: nextIpcaDate };
}

export function calcRfBalanceSummary(
  currentValue: number | null | undefined,
  investedValue: number | null | undefined,
): RfBalanceSummary {
  if (
    typeof currentValue !== "number" ||
    !Number.isFinite(currentValue) ||
    typeof investedValue !== "number" ||
    !Number.isFinite(investedValue) ||
    currentValue < 0 ||
    investedValue < 0
  ) {
    throw new Error("O saldo ou custo remanescente de renda fixa não é válido.");
  }
  const profitLoss = currentValue - investedValue;
  return {
    currentValue,
    investedValue,
    profitLoss,
    profitLossPct: investedValue === 0 ? 0 : (profitLoss / investedValue) * 100,
  };
}

export function calcRfWithdrawal(
  currentValue: number,
  investedValue: number,
  amount: number,
): { currentValue: number; investedValue: number } {
  if (
    !Number.isFinite(currentValue) ||
    currentValue <= 0 ||
    !Number.isFinite(investedValue) ||
    investedValue < 0 ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > currentValue
  ) {
    throw new Error("O valor do resgate deve ser positivo e não pode exceder o saldo atual.");
  }
  const remainingValue = Number((currentValue - amount).toFixed(2));
  const remainingCost =
    remainingValue === 0
      ? 0
      : Number((investedValue * (remainingValue / currentValue)).toFixed(2));
  return { currentValue: remainingValue, investedValue: remainingCost };
}

export function calcPositionSale(
  quantity: number,
  soldQuantity: number,
  unitPrice: number,
): { remainingQuantity: number; proceeds: number } {
  if (
    !Number.isFinite(quantity) ||
    !Number.isFinite(soldQuantity) ||
    soldQuantity <= 0 ||
    soldQuantity > quantity ||
    !Number.isFinite(unitPrice) ||
    unitPrice <= 0
  ) {
    throw new Error("Informe uma quantidade e um preço de venda válidos.");
  }
  return {
    remainingQuantity: Number((quantity - soldQuantity).toFixed(8)),
    proceeds: Number((soldQuantity * unitPrice).toFixed(2)),
  };
}

export function calcPositionCurrentValue(
  quantity: number,
  currentPrice: number | null | undefined,
): number | undefined {
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new Error("A quantidade da posição não é válida.");
  }
  if (
    typeof currentPrice !== "number" ||
    !Number.isFinite(currentPrice) ||
    currentPrice < 0
  ) {
    return undefined;
  }
  return quantity * currentPrice;
}

export const CATEGORY_COLOR_PALETTE: string[] = [
  "#3b82f6",
  "#8b5cf6",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
  "#06b6d4",
  "#f97316",
  "#ec4899",
];

export function assetTypeLabel(n: number | undefined): string {
  switch (n) {
    case AssetType.Acao:
      return "Ação";
    case AssetType.FII:
      return "FII";
    case AssetType.RendaFixa:
      return "RF";
    default:
      return "—";
  }
}

export function assetTypeColor(n: number | undefined): string {
  switch (n) {
    case AssetType.Acao:
      return "#3b82f6";
    case AssetType.FII:
      return "#8b5cf6";
    case AssetType.RendaFixa:
      return "#22c55e";
    default:
      return "#d1d5db";
  }
}

export function rfSubtypeLabel(n: number | undefined): string {
  switch (n) {
    case RfSubType.Caixinha: return "Caixinha";
    case RfSubType.TesouroDireto: return "Tesouro Direto";
    case RfSubType.CDB: return "CDB";
    case RfSubType.LCI: return "LCI";
    case RfSubType.LCA: return "LCA";
    case RfSubType.Outro: return "Outro";
    default: return "—";
  }
}

export function rfIndexerLabel(n: number | undefined): string {
  switch (n) {
    case RfIndexer.CDI: return "CDI";
    case RfIndexer.SELIC: return "SELIC";
    case RfIndexer.IPCA: return "IPCA";
    case RfIndexer.TaxaFixa: return "Taxa Fixa";
    default: return "—";
  }
}

export function isStalePrice(lastUpdated: string | undefined): boolean {
  if (!lastUpdated) return true;
  const diffMs = Date.now() - new Date(lastUpdated).getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  return diffDays > 2;
}

export function getSaoPauloDateKey(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const year = values.year;
  const month = values.month;
  const day = values.day;
  if (!year || !month || !day) {
    throw new Error("Não foi possível determinar a data de São Paulo.");
  }
  return `${year}-${month}-${day}`;
}

export function isWeeklyRefreshReminderActive(now: Date): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const minuteOfDay = Number(values.hour) * 60 + Number(values.minute);
  return values.weekday === "Friday" && minuteOfDay >= 23 * 60 + 30 && minuteOfDay < 23 * 60 + 40;
}

export function calcCategoryAllocations(
  categories: Array<{
    cr6ca_alloc_categoryid: string;
    cr6ca_name?: string;
    cr6ca_color?: string;
    cr6ca_target_pct?: number;
  }>,
  assetRows: AssetRow[],
  totalValue: number,
): CategoryAllocation[] {
  return categories.map((cat) => {
    const currentValue = assetRows
      .filter((a) => a.categoryId === cat.cr6ca_alloc_categoryid)
      .reduce((sum, a) => sum + a.currentValue, 0);
    const currentPct = totalValue === 0 ? 0 : (currentValue / totalValue) * 100;
    const targetPct = cat.cr6ca_target_pct ?? 0;
    return {
      categoryId: cat.cr6ca_alloc_categoryid,
      name: cat.cr6ca_name ?? "",
      color: cat.cr6ca_color ?? "#d1d5db",
      currentValue,
      currentPct,
      targetPct,
      deviation: currentPct - targetPct,
    };
  });
}

export function suggestRedistribution(
  allocations: CategoryAllocation[],
  availableAmount: number,
  totalCurrentValue: number,
): RedistributionResult {
  const pending = (pendingReason: string): RedistributionResult => ({
    status: "pending",
    pendingReason,
    suggestions: [],
    amountToApply: 0,
    amountToWithdraw: 0,
    projectedTotal: 0,
  });

  if (!Number.isFinite(availableAmount) || availableAmount < 0) {
    return pending("Informe um aporte novo válido, igual ou maior que zero.");
  }
  if (!Number.isFinite(totalCurrentValue) || totalCurrentValue < 0) {
    return pending("O saldo atual da carteira não é válido.");
  }
  if (allocations.length === 0) {
    return totalCurrentValue === 0 && availableAmount === 0
      ? { ...pending("Não há saldo para redistribuir."), status: "empty" }
      : pending("Cadastre categorias e metas para simular a redistribuição.");
  }

  const totalCurrentCents = Math.round(totalCurrentValue * 100);
  const allocatedCents = allocations.reduce((sum, allocation) => {
    if (!Number.isFinite(allocation.currentValue) || allocation.currentValue < 0) return NaN;
    return sum + Math.round(allocation.currentValue * 100);
  }, 0);
  if (!Number.isFinite(allocatedCents) || allocatedCents !== totalCurrentCents) {
    return pending("Há saldo sem categoria; distribua ou categorize todos os ativos antes de simular.");
  }

  const ids = new Set<string>();
  let targetBasisPoints = 0;
  for (const allocation of allocations) {
    const pct = allocation.targetPct;
    if (
      !allocation.categoryId ||
      ids.has(allocation.categoryId) ||
      !Number.isFinite(pct) ||
      pct < 0 ||
      Math.abs(pct * 100 - Math.round(pct * 100)) > 1e-6
    ) {
      return pending("Revise as metas e categorias antes de simular.");
    }
    ids.add(allocation.categoryId);
    targetBasisPoints += Math.round(pct * 100);
  }
  if (targetBasisPoints !== 10_000) {
    return pending("As metas das categorias devem somar exatamente 100%.");
  }

  const contributionCents = Math.round(availableAmount * 100);
  const projectedTotalCents = totalCurrentCents + contributionCents;
  if (projectedTotalCents === 0) {
    return { ...pending("Não há saldo para redistribuir."), status: "empty" };
  }

  const roundedTargets = allocations.map((allocation) => {
    const exactCents = projectedTotalCents * allocation.targetPct / 100;
    const baseCents = Math.floor(exactCents);
    return {
      allocation,
      targetCents: baseCents,
      remainder: exactCents - baseCents,
    };
  });
  let remainingCents = projectedTotalCents -
    roundedTargets.reduce((sum, target) => sum + target.targetCents, 0);
  const remainderOrder = [...roundedTargets].sort((a, b) =>
    b.remainder - a.remainder ||
    a.allocation.categoryId.localeCompare(b.allocation.categoryId),
  );
  for (let index = 0; index < remainingCents; index++) {
    remainderOrder[index].targetCents += 1;
  }

  let amountToApplyCents = 0;
  let amountToWithdrawCents = 0;
  const suggestions: RedistributionSuggestion[] = [];
  for (const { allocation, targetCents } of roundedTargets) {
    const currentCents = Math.round(allocation.currentValue * 100);
    const deltaCents = targetCents - currentCents;
    if (deltaCents === 0) continue;
    if (deltaCents > 0) amountToApplyCents += deltaCents;
    else amountToWithdrawCents -= deltaCents;
    suggestions.push({
      categoryId: allocation.categoryId,
      name: allocation.name,
      color: allocation.color,
      action: deltaCents > 0 ? "apply" : "withdraw",
      suggestedAmount: Math.abs(deltaCents) / 100,
      currentPct: allocation.currentPct,
      projectedPct: (targetCents / projectedTotalCents) * 100,
    });
  }

  return {
    status: "ready",
    suggestions,
    amountToApply: amountToApplyCents / 100,
    amountToWithdraw: amountToWithdrawCents / 100,
    projectedTotal: projectedTotalCents / 100,
  };
}

export function nextCategoryColor(usedColors: string[]): string {
  const next = CATEGORY_COLOR_PALETTE.find((c) => !usedColors.includes(c));
  if (next) return next;
  return CATEGORY_COLOR_PALETTE[usedColors.length % CATEGORY_COLOR_PALETTE.length];
}
