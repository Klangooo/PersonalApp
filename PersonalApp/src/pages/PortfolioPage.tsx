import { useEffect, useState } from "react";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import { RefreshCw } from "lucide-react";
import type { Cr6ca_alloc_categories } from "@/generated/models/Cr6ca_alloc_categoriesModel";
import type { Cr6ca_assets } from "@/generated/models/Cr6ca_assetsModel";
import type { Cr6ca_positions } from "@/generated/models/Cr6ca_positionsModel";
import type { Cr6ca_rf_contributions } from "@/generated/models/Cr6ca_rf_contributionsModel";
import { Cr6ca_alloc_categoriesService } from "@/generated/services/Cr6ca_alloc_categoriesService";
import { Cr6ca_assetsService } from "@/generated/services/Cr6ca_assetsService";
import { Cr6ca_positionsService } from "@/generated/services/Cr6ca_positionsService";
import { Cr6ca_rf_contributionsService } from "@/generated/services/Cr6ca_rf_contributionsService";
import { Button } from "@/components/ui/button";
import { AssetFormDialog } from "@/components/portfolio/AssetFormDialog";
import { RfContributionFormDialog } from "@/components/portfolio/RfContributionFormDialog";
import { AllocCategoryFormDialog } from "@/components/portfolio/AllocCategoryFormDialog";
import { PortfolioKPIs } from "@/components/portfolio/PortfolioKPIs";
import { AllocationCard } from "@/components/portfolio/AllocationCard";
import { CategoryAssetList } from "@/components/portfolio/CategoryAssetList";
import { RedistributionModal } from "@/components/portfolio/RedistributionModal";
import { refreshQuotesAndYields } from "@/lib/quotes-service";
import {
  AssetType,
  calcRfAssetSummary,
  calcCategoryAllocations,
  isStalePrice,
  type AssetRow,
  type CategoryAllocation,
} from "@/lib/portfolio-helpers";

ChartJS.register(ArcElement, Tooltip, Legend);

const ASSET_SELECT = [
  "cr6ca_assetid", "cr6ca_ticker", "cr6ca_name", "cr6ca_type",
  "cr6ca_rf_subtype", "cr6ca_rf_indexer", "cr6ca_rf_rate",
  "cr6ca_price_fetch_error", "_cr6ca_alloc_categoryid_value",
];

const POSITION_SELECT = [
  "cr6ca_positionid", "cr6ca_name", "cr6ca_quantity",
  "cr6ca_average_price", "cr6ca_current_price",
  "cr6ca_daily_change", "cr6ca_daily_change_pct",
  "modifiedon", "_cr6ca_asset_value",
];

const RF_CONTRIB_SELECT = [
  "cr6ca_rf_contributionid", "cr6ca_name", "cr6ca_principal",
  "cr6ca_contribution_date", "cr6ca_current_value", "cr6ca_last_calc_date",
  "_cr6ca_asset_value",
];

const CATEGORY_SELECT = [
  "cr6ca_alloc_categoryid", "cr6ca_name", "cr6ca_color", "cr6ca_target_pct",
];

export default function PortfolioPage() {
  const [assets, setAssets] = useState<Cr6ca_assets[]>([]);
  const [positions, setPositions] = useState<Cr6ca_positions[]>([]);
  const [rfContributions, setRfContributions] = useState<Cr6ca_rf_contributions[]>([]);
  const [categories, setCategories] = useState<Cr6ca_alloc_categories[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Dialogs
  const [assetDialogOpen, setAssetDialogOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Cr6ca_assets | null>(null);

  const [rfDialogOpen, setRfDialogOpen] = useState(false);
  const [rfDialogAssetId, setRfDialogAssetId] = useState<string>("");
  const [rfDialogAssetName, setRfDialogAssetName] = useState<string>("");
  const [editingContribution, setEditingContribution] = useState<Cr6ca_rf_contributions | null>(null);

  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Cr6ca_alloc_categories | null>(null);

  const [redistributionOpen, setRedistributionOpen] = useState(false);

  // Quotes refresh state
  const [refreshingQuotes, setRefreshingQuotes] = useState(false);
  const [refreshStatusMessage, setRefreshStatusMessage] = useState<string | null>(null);

  async function handleRefreshQuotes() {
    setRefreshingQuotes(true);
    setRefreshStatusMessage("Atualizando cotações e rendimentos...");
    try {
      const res = await refreshQuotesAndYields(assets, positions, rfContributions);
      if (res.success) {
        setRefreshStatusMessage(
          `Atualização concluída: ${res.updatedPositionsCount} cotação(ões) e ${res.updatedContributionsCount} rendimento(s) atualizados.`,
        );
      } else {
        setRefreshStatusMessage(
          `Atualização parcial: ${res.updatedPositionsCount} cotação(ões), ${res.updatedContributionsCount} rendimento(s). Avisos: ${res.errors.join(", ")}`,
        );
      }
      setRefreshKey((k) => k + 1);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erro ao atualizar cotações.";
      setRefreshStatusMessage(`Erro: ${msg}`);
    } finally {
      setRefreshingQuotes(false);
    }
  }

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      const [assetsRes, positionsRes, rfRes, categoriesRes] = await Promise.all([
        Cr6ca_assetsService.getAll({ filter: "statecode eq 0", select: ASSET_SELECT, orderBy: ["cr6ca_ticker asc"] }),
        Cr6ca_positionsService.getAll({ filter: "statecode eq 0", select: POSITION_SELECT }),
        Cr6ca_rf_contributionsService.getAll({ filter: "statecode eq 0", select: RF_CONTRIB_SELECT }),
        Cr6ca_alloc_categoriesService.getAll({ filter: "statecode eq 0", select: CATEGORY_SELECT, orderBy: ["cr6ca_name asc"] }),
      ]);
      if (assetsRes.success) setAssets(assetsRes.data);
      if (positionsRes.success) setPositions(positionsRes.data);
      if (rfRes.success) setRfContributions(rfRes.data);
      if (categoriesRes.success) setCategories(categoriesRes.data);
      if (!assetsRes.success) setError(assetsRes.error?.message ?? "Erro ao carregar ativos.");
      setLoading(false);
    }
    load();
  }, [refreshKey]);

  const assetRows: AssetRow[] = assets.map((asset) => {
    const assetId = asset.cr6ca_assetid;
    const type = (asset.cr6ca_type as unknown as number) ?? -1;
    const categoryId = asset._cr6ca_alloc_categoryid_value ?? undefined;
    const ticker = asset.cr6ca_ticker ?? "";
    const name = asset.cr6ca_name ?? "";

    if (type === AssetType.RendaFixa) {
      const contribs = rfContributions
        .filter((c) => c._cr6ca_asset_value === assetId)
        .map((c) => ({ principal: c.cr6ca_principal ?? 0, currentValue: c.cr6ca_current_value ?? undefined }));
      const summary = calcRfAssetSummary(contribs);
      const lastCalc = rfContributions
        .filter((c) => c._cr6ca_asset_value === assetId)
        .map((c) => c.cr6ca_last_calc_date)
        .filter(Boolean)
        .sort()
        .at(-1);
      return {
        assetId,
        ticker,
        name,
        type,
        categoryId,
        currentValue: summary.totalCurrentValue,
        investedValue: summary.totalPrincipal,
        profitLoss: summary.totalProfitLoss,
        profitLossPct: summary.totalProfitLossPct,
        lastUpdated: lastCalc,
        isStale: isStalePrice(lastCalc),
        rfSubtype: asset.cr6ca_rf_subtype != null ? (asset.cr6ca_rf_subtype as unknown as number) : undefined,
        hasPriceFetchError: false,
      };
    }

    // Ação, FII, Cripto, Caixa — usa posição
    const position = positions.find((p) => p._cr6ca_asset_value === assetId);
    const qty = position?.cr6ca_quantity ?? 0;
    const avgPrice = position?.cr6ca_average_price ?? 0;
    const curPrice = position?.cr6ca_current_price ?? avgPrice;
    const currentValue = qty * curPrice;
    const investedValue = qty * avgPrice;
    const profitLoss = currentValue - investedValue;
    const profitLossPct = investedValue > 0 ? (profitLoss / investedValue) * 100 : 0;

    return {
      assetId,
      ticker,
      name,
      type,
      categoryId,
      currentValue,
      investedValue,
      profitLoss,
      profitLossPct,
      dailyChangePct: position?.cr6ca_daily_change_pct != null ? (position.cr6ca_daily_change_pct as unknown as number) : undefined,
      dailyChange: position?.cr6ca_daily_change != null ? (position.cr6ca_daily_change as unknown as number) : undefined,
      lastUpdated: position?.modifiedon,
      isStale: isStalePrice(position?.modifiedon),
      hasPriceFetchError: (asset.cr6ca_price_fetch_error as unknown as boolean) ?? false,
    };
  });

  const totalInvested = assetRows.reduce((s, r) => s + r.investedValue, 0);
  const totalCurrentValue = assetRows.reduce((s, r) => s + r.currentValue, 0);

  const categoryAllocations: CategoryAllocation[] = calcCategoryAllocations(categories, assetRows, totalCurrentValue);
  const hasTargets = categories.some((c) => (c.cr6ca_target_pct as unknown as number) > 0);
  const usedColors = categories.map((c) => c.cr6ca_color ?? "").filter(Boolean);

  function handleNewAsset() { setEditingAsset(null); setAssetDialogOpen(true); }
  function handleEditAsset(assetId: string) {
    const a = assets.find((x) => x.cr6ca_assetid === assetId) ?? null;
    setEditingAsset(a);
    setAssetDialogOpen(true);
  }
  async function handleDeleteAsset(assetId: string) {
    const a = assets.find((x) => x.cr6ca_assetid === assetId);
    if (!window.confirm(`Excluir "${a?.cr6ca_name ?? assetId}"?`)) return;
    await Cr6ca_assetsService.delete(assetId);
    setRefreshKey((k) => k + 1);
  }

  function handleManageRfContributions(assetId: string) {
    const a = assets.find((x) => x.cr6ca_assetid === assetId);
    setRfDialogAssetId(assetId);
    setRfDialogAssetName(a?.cr6ca_name ?? "");
    setEditingContribution(null);
    setRfDialogOpen(true);
  }

  function handleEditCategories(_cats?: Cr6ca_alloc_categories[]) {
    setEditingCategory(null);
    setCategoryDialogOpen(true);
  }

  function handleEditCategory(categoryId: string) {
    const category = categories.find((c) => c.cr6ca_alloc_categoryid === categoryId) ?? null;
    setEditingCategory(category);
    setCategoryDialogOpen(true);
  }

  async function handleDeleteCategory(categoryId: string): Promise<boolean> {
    const linked = assets.filter((a) => a._cr6ca_alloc_categoryid_value === categoryId);
    if (linked.length > 0) {
      alert(`Não é possível excluir: ${linked.length} ativo(s) vinculado(s). Desvincule-os primeiro.`);
      return false;
    }
    if (!window.confirm("Excluir categoria?")) return false;
    try {
      await Cr6ca_alloc_categoriesService.delete(categoryId);
      setRefreshKey((k) => k + 1);
      return true;
    } catch (e) {
      const message = e instanceof Error ? e.message : "Erro ao excluir categoria.";
      alert(message);
      return false;
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Carteira de Investimentos</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Acompanhe seus ativos, metas de alocação e rentabilidade.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefreshQuotes}
          disabled={refreshingQuotes || loading}
          className="inline-flex items-center gap-2 self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${refreshingQuotes ? "animate-spin" : ""}`} />
          {refreshingQuotes ? "Atualizando..." : "Atualizar Cotações"}
        </Button>
      </div>

      {refreshStatusMessage && (
        <div className="p-3 text-xs rounded-md bg-muted text-muted-foreground border flex items-center justify-between">
          <span>{refreshStatusMessage}</span>
          <button
            type="button"
            className="text-xs font-semibold underline ml-2"
            onClick={() => setRefreshStatusMessage(null)}
          >
            Fechar
          </button>
        </div>
      )}

      {loading ? (
        <p className="text-muted-foreground">Carregando...</p>
      ) : (
        <>
          {error && <p className="text-sm text-red-500">{error}</p>}

          <PortfolioKPIs totalInvested={totalInvested} currentValue={totalCurrentValue} />

          <AllocationCard
            allocations={categoryAllocations}
            totalValue={totalCurrentValue}
            onSuggestRedistribution={() => setRedistributionOpen(true)}
            onEditCategories={handleEditCategories}
            onEditCategory={handleEditCategory}
            rawCategories={categories}
            hasTargets={hasTargets}
          />

          <CategoryAssetList
            categories={categories}
            assetRows={assetRows}
            onEdit={handleEditAsset}
            onDelete={handleDeleteAsset}
            onAddAsset={handleNewAsset}
            onManageRfContributions={handleManageRfContributions}
          />
        </>
      )}

      <AssetFormDialog
        open={assetDialogOpen}
        onOpenChange={setAssetDialogOpen}
        asset={editingAsset}
        positions={positions}
        onSaved={() => setRefreshKey((k) => k + 1)}
        categories={categories}
      />

      <RfContributionFormDialog
        open={rfDialogOpen}
        onOpenChange={setRfDialogOpen}
        assetId={rfDialogAssetId}
        assetName={rfDialogAssetName}
        contribution={editingContribution}
        onSaved={() => setRefreshKey((k) => k + 1)}
      />

      <AllocCategoryFormDialog
        open={categoryDialogOpen}
        onOpenChange={setCategoryDialogOpen}
        category={editingCategory}
        onSaved={() => setRefreshKey((k) => k + 1)}
        onDelete={handleDeleteCategory}
        usedColors={usedColors}
      />

      <RedistributionModal
        open={redistributionOpen}
        onOpenChange={setRedistributionOpen}
        allocations={categoryAllocations}
        totalCurrentValue={totalCurrentValue}
      />
    </div>
  );
}
