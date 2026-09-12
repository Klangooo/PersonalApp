export const AssetType = {
  Acao: 100000000,
  FII: 100000001,
  RendaFixa: 100000002,
  Cripto: 100000003,
  Caixa: 100000004,
} as const;

export const RfSubType = {
  Caixinha: 1,
  TesouroDireto: 2,
  CDB: 3,
  LCI: 4,
  LCA: 5,
  Outro: 6,
} as const;

export const RfIndexer = {
  CDI: 1,
  SELIC: 2,
  IPCA: 3,
  TaxaFixa: 4,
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
  suggestedAmount: number;
  currentPct: number;
  projectedPct: number;
}

export interface RfContributionCalc {
  principal: number;
  currentValue: number;
  profitLoss: number;
  profitLossPct: number;
}

export interface RfAssetSummary {
  totalPrincipal: number;
  totalCurrentValue: number;
  totalProfitLoss: number;
  totalProfitLossPct: number;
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
    case AssetType.Cripto:
      return "Cripto";
    case AssetType.Caixa:
      return "Caixa";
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
    case AssetType.Cripto:
      return "#f59e0b";
    case AssetType.Caixa:
      return "#6b7280";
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

export function calcRfContribution(
  principal: number,
  currentValue: number | undefined,
): RfContributionCalc {
  const cv = currentValue ?? principal;
  const profitLoss = cv - principal;
  const profitLossPct = principal === 0 ? 0 : (profitLoss / principal) * 100;
  return { principal, currentValue: cv, profitLoss, profitLossPct };
}

export function calcRfAssetSummary(
  contributions: Array<{ principal: number; currentValue?: number }>,
): RfAssetSummary {
  let totalPrincipal = 0;
  let totalCurrentValue = 0;
  for (const c of contributions) {
    totalPrincipal += c.principal;
    totalCurrentValue += c.currentValue ?? c.principal;
  }
  const totalProfitLoss = totalCurrentValue - totalPrincipal;
  const totalProfitLossPct =
    totalPrincipal === 0 ? 0 : (totalProfitLoss / totalPrincipal) * 100;
  return { totalPrincipal, totalCurrentValue, totalProfitLoss, totalProfitLossPct };
}

export interface CalcRfValueParams {
  principal: number;
  contributionDate?: string;
  indexer?: number;
  rate?: number;
  cdiDailyRate?: number;
  selicDailyRate?: number;
  ipcaMonthlyRate?: number;
  targetDate?: Date;
}

export function calcUpdatedRfValue(params: CalcRfValueParams): number {
  const {
    principal,
    contributionDate,
    indexer = RfIndexer.CDI,
    rate = 100,
    cdiDailyRate = 0.05166,
    selicDailyRate = 0.05166,
    ipcaMonthlyRate = 0.35,
    targetDate = new Date(),
  } = params;

  if (principal <= 0) return 0;
  if (!contributionDate) return principal;

  const startDate = new Date(contributionDate);
  if (isNaN(startDate.getTime())) return principal;

  const diffMs = targetDate.getTime() - startDate.getTime();
  const daysElapsed = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  if (daysElapsed === 0) return principal;

  const rateFactor = (rate || 100) / 100;
  let multiplier = 1;

  if (indexer === RfIndexer.CDI) {
    const dailyRate = (cdiDailyRate / 100) * rateFactor;
    multiplier = Math.pow(1 + dailyRate, daysElapsed);
  } else if (indexer === RfIndexer.SELIC) {
    const dailyRate = (selicDailyRate / 100) * rateFactor;
    multiplier = Math.pow(1 + dailyRate, daysElapsed);
  } else if (indexer === RfIndexer.IPCA) {
    const monthlyIpca = ipcaMonthlyRate / 100;
    const fixedAnnualRate = (rate || 0) / 100;
    const dailyFixedRate = Math.pow(1 + fixedAnnualRate, 1 / 252) - 1;
    const ipcaFactor = Math.pow(1 + monthlyIpca, daysElapsed / 30);
    const fixedFactor = Math.pow(1 + dailyFixedRate, daysElapsed);
    multiplier = ipcaFactor * fixedFactor;
  } else if (indexer === RfIndexer.TaxaFixa) {
    const fixedAnnualRate = (rate || 0) / 100;
    const dailyFixedRate = Math.pow(1 + fixedAnnualRate, 1 / 252) - 1;
    multiplier = Math.pow(1 + dailyFixedRate, daysElapsed);
  } else {
    const dailyRate = (cdiDailyRate / 100) * rateFactor;
    multiplier = Math.pow(1 + dailyRate, daysElapsed);
  }

  return Number((principal * multiplier).toFixed(2));
}

export function isStalePrice(lastUpdated: string | undefined): boolean {
  if (!lastUpdated) return true;
  const diffMs = Date.now() - new Date(lastUpdated).getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  return diffDays > 2;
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
): RedistributionSuggestion[] {
  if (availableAmount <= 0) return [];

  const newTotal = totalCurrentValue + availableAmount;

  const withDeficit = allocations.map((a) => ({
    ...a,
    deficit: Math.max(0, (a.targetPct / 100) * newTotal - a.currentValue),
  }));

  const totalDeficit = withDeficit.reduce((s, a) => s + a.deficit, 0);
  if (totalDeficit === 0) return [];

  return withDeficit
    .filter((a) => a.deficit > 0)
    .map((a) => {
      const suggestedAmount = availableAmount * (a.deficit / totalDeficit);
      const projectedPct = ((a.currentValue + suggestedAmount) / newTotal) * 100;
      return {
        categoryId: a.categoryId,
        name: a.name,
        color: a.color,
        suggestedAmount,
        currentPct: a.currentPct,
        projectedPct,
      };
    });
}

export function nextCategoryColor(usedColors: string[]): string {
  const next = CATEGORY_COLOR_PALETTE.find((c) => !usedColors.includes(c));
  if (next) return next;
  return CATEGORY_COLOR_PALETTE[usedColors.length % CATEGORY_COLOR_PALETTE.length];
}
