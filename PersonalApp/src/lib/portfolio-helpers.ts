export const AssetType = {
  Acao: 100000000,
  FII: 100000001,
  RendaFixa: 100000002,
  Cripto: 100000003,
  Caixa: 100000004,
} as const;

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
