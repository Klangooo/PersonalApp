import { useEffect, useState } from "react";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import { AlertCircle, Bell, RefreshCw } from "lucide-react";
import type { Cr6ca_alloc_categories } from "@/generated/models/Cr6ca_alloc_categoriesModel";
import type { Cr6ca_assets } from "@/generated/models/Cr6ca_assetsModel";
import type { Cr6ca_positions } from "@/generated/models/Cr6ca_positionsModel";
import { Cr6ca_alloc_categoriesService } from "@/generated/services/Cr6ca_alloc_categoriesService";
import { Cr6ca_assetsService } from "@/generated/services/Cr6ca_assetsService";
import { Cr6ca_positionsService } from "@/generated/services/Cr6ca_positionsService";
import { Cr6ca_rf_contributionsService } from "@/generated/services/Cr6ca_rf_contributionsService";
import { Button } from "@/components/ui/button";
import { AssetFormDialog } from "@/components/portfolio/AssetFormDialog";
import { RfContributionFormDialog } from "@/components/portfolio/RfContributionFormDialog";
import {
  AssetWithdrawalDialog,
  type WithdrawalSubmission,
} from "@/components/portfolio/AssetWithdrawalDialog";
import { AllocCategoryFormDialog } from "@/components/portfolio/AllocCategoryFormDialog";
import { PortfolioKPIs } from "@/components/portfolio/PortfolioKPIs";
import { AllocationCard } from "@/components/portfolio/AllocationCard";
import { CategoryAssetList } from "@/components/portfolio/CategoryAssetList";
import { RedistributionModal } from "@/components/portfolio/RedistributionModal";
import { BestFiisPanel } from "@/components/portfolio/BestFiisPanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useBestFiis } from "@/hooks/useBestFiis";
import { isFiiOutsideRanking } from "@/lib/best-fiis-helpers";
import { refreshQuotesAndYields } from "@/lib/quotes-service";
import { sellPosition, withdrawRf } from "@/lib/portfolio-operations";
import {
  AssetType,
  calcPositionCurrentValue,
  calcRfBalanceSummary,
  calcCategoryAllocations,
  isStalePrice,
  isWeeklyRefreshReminderActive,
  type AssetRow,
  type CategoryAllocation,
} from "@/lib/portfolio-helpers";

ChartJS.register(ArcElement, Tooltip, Legend);

const ASSET_SELECT = [
  "cr6ca_assetid", "cr6ca_ticker", "cr6ca_name", "cr6ca_type",
  "cr6ca_rf_subtype", "cr6ca_rf_indexer", "cr6ca_rf_rate",
  "cr6ca_rf_balance", "cr6ca_rf_balance_date", "cr6ca_rf_remaining_cost",
  "cr6ca_rf_rate_reference",
  "cr6ca_price_fetch_error", "_cr6ca_alloc_categoryid_value",
];

const POSITION_SELECT = [
  "cr6ca_positionid", "cr6ca_name", "cr6ca_quantity",
  "cr6ca_average_price", "cr6ca_current_price",
  "cr6ca_daily_change", "cr6ca_daily_change_pct",
  "modifiedon", "_cr6ca_asset_value",
];

const CATEGORY_SELECT = [
  "cr6ca_alloc_categoryid", "cr6ca_name", "cr6ca_color", "cr6ca_target_pct",
];

export default function PortfolioPage() {
  const [activeTab, setActiveTab] = useState("carteira");
  const bestFiis = useBestFiis();
  const [assets, setAssets] = useState<Cr6ca_assets[]>([]);
  const [positions, setPositions] = useState<Cr6ca_positions[]>([]);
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
  const [withdrawalDialogOpen, setWithdrawalDialogOpen] = useState(false);
  const [withdrawalAssetId, setWithdrawalAssetId] = useState<string | null>(null);
  const [operationBusy, setOperationBusy] = useState(false);

  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Cr6ca_alloc_categories | null>(null);

  const [redistributionOpen, setRedistributionOpen] = useState(false);

  // Quotes refresh state
  const [refreshingQuotes, setRefreshingQuotes] = useState(false);
  const [refreshStatusMessage, setRefreshStatusMessage] = useState<string | null>(null);
  const [refreshReminderActive, setRefreshReminderActive] = useState(() =>
    isWeeklyRefreshReminderActive(new Date()),
  );

  useEffect(() => {
    let timer: number | undefined;
    const updateReminder = () => {
      setRefreshReminderActive(isWeeklyRefreshReminderActive(new Date()));
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(
        updateReminder,
        60_000 - (Date.now() % 60_000) + 25,
      );
    };

    updateReminder();
    window.addEventListener("focus", updateReminder);
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener("focus", updateReminder);
    };
  }, []);

  async function handleRefreshQuotes() {
    if (operationBusy) return;
    setRefreshingQuotes(true);
    setRefreshStatusMessage("Atualizando cotações e rendimentos...");
    try {
      const res = await refreshQuotesAndYields(assets, positions);
      if (res.success) {
        setRefreshStatusMessage(
          `Atualização concluída: ${res.updatedPositionsCount} cotação(ões) e ${res.updatedRfAssetsCount} rendimento(s) atualizados.`,
        );
      } else {
        setRefreshStatusMessage(
          `Atualização parcial: ${res.updatedPositionsCount} cotação(ões), ${res.updatedRfAssetsCount} rendimento(s). Avisos: ${res.errors.join(", ")}`,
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
      try {
        const [assetsRes, positionsRes, categoriesRes] = await Promise.all([
          Cr6ca_assetsService.getAll({ filter: "statecode eq 0", select: ASSET_SELECT, orderBy: ["cr6ca_ticker asc"] }),
          Cr6ca_positionsService.getAll({ filter: "statecode eq 0", select: POSITION_SELECT }),
          Cr6ca_alloc_categoriesService.getAll({ filter: "statecode eq 0", select: CATEGORY_SELECT, orderBy: ["cr6ca_name asc"] }),
        ]);
        const loadErrors: string[] = [];
        if (assetsRes.success) {
          const incompleteRfAsset = assetsRes.data.find((asset) =>
            (asset.cr6ca_type as unknown as number) === AssetType.RendaFixa &&
            (
              typeof asset.cr6ca_rf_balance !== "number" ||
              !Number.isFinite(asset.cr6ca_rf_balance) ||
              asset.cr6ca_rf_balance < 0 ||
              typeof asset.cr6ca_rf_remaining_cost !== "number" ||
              !Number.isFinite(asset.cr6ca_rf_remaining_cost) ||
              asset.cr6ca_rf_remaining_cost < 0 ||
              !asset.cr6ca_rf_balance_date
            ),
          );
          if (incompleteRfAsset) {
            setAssets([]);
            loadErrors.push(`Saldo consolidado RF incompleto no ativo ${incompleteRfAsset.cr6ca_name ?? incompleteRfAsset.cr6ca_assetid}.`);
          } else {
            setAssets(assetsRes.data);
          }
        } else {
          setAssets([]);
          loadErrors.push(assetsRes.error?.message ?? "Erro ao carregar ativos.");
        }
        if (positionsRes.success) {
          setPositions(positionsRes.data);
        } else {
          setPositions([]);
          loadErrors.push(positionsRes.error?.message ?? "Erro ao carregar posições.");
        }
        if (categoriesRes.success) {
          setCategories(categoriesRes.data);
        } else {
          setCategories([]);
          loadErrors.push(categoriesRes.error?.message ?? "Erro ao carregar categorias.");
        }
        setError(loadErrors.length > 0 ? loadErrors.join(" ") : null);
      } catch (loadError) {
        setAssets([]);
        setPositions([]);
        setCategories([]);
        setError(loadError instanceof Error ? loadError.message : "Erro ao carregar os dados da carteira.");
      } finally {
        setLoading(false);
      }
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
      const summary = calcRfBalanceSummary(
        asset.cr6ca_rf_balance,
        asset.cr6ca_rf_remaining_cost,
      );
      const balanceDate = asset.cr6ca_rf_balance_date;
      return {
        assetId,
        ticker,
        name,
        type,
        categoryId,
        currentValue: summary.currentValue,
        investedValue: summary.investedValue,
        profitLoss: summary.profitLoss,
        profitLossPct: summary.profitLossPct,
        lastUpdated: balanceDate,
        isStale: isStalePrice(balanceDate),
        rfSubtype: asset.cr6ca_rf_subtype != null ? (asset.cr6ca_rf_subtype as unknown as number) : undefined,
        hasPriceFetchError: false,
      };
    }

    // Ação, FII — usa posição
    const position = positions.find((p) => p._cr6ca_asset_value === assetId);
    const qty = position?.cr6ca_quantity ?? 0;
    const avgPrice = position?.cr6ca_average_price ?? 0;
    const marketValue = calcPositionCurrentValue(qty, position?.cr6ca_current_price);
    const hasCurrentPrice =
      (marketValue !== undefined &&
        !((asset.cr6ca_price_fetch_error as unknown as boolean) ?? false)) ||
      qty === 0;
    const currentValue = marketValue ?? 0;
    const investedValue = qty * avgPrice;
    const profitLoss = hasCurrentPrice ? currentValue - investedValue : 0;
    const profitLossPct = hasCurrentPrice && investedValue > 0 ? (profitLoss / investedValue) * 100 : 0;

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
      hasPriceFetchError:
        ((asset.cr6ca_price_fetch_error as unknown as boolean) ?? false) ||
        !hasCurrentPrice,
      hasCurrentPrice,
    };
  });

  const totalInvested = assetRows.reduce((s, r) => s + r.investedValue, 0);
  const quantities = new Map<string, number>();
  for (const position of positions) {
    const assetId = position._cr6ca_asset_value;
    if (assetId) quantities.set(assetId, (quantities.get(assetId) ?? 0) + (position.cr6ca_quantity ?? 0));
  }
  const outsideRankingAssetIds = new Set(
    !loading && !error
      ? assetRows.filter((asset) => isFiiOutsideRanking({
          type: asset.type,
          ticker: asset.ticker,
          quantity: quantities.get(asset.assetId) ?? 0,
        }, bestFiis.snapshot)).map((asset) => asset.assetId)
      : [],
  );
  const totalCurrentValue = assetRows.reduce((s, r) => s + r.currentValue, 0);
  const hasUnpricedPositions = assetRows.some(
    (row) =>
      (row.type === AssetType.Acao || row.type === AssetType.FII) &&
      row.hasCurrentPrice === false,
  );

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
    setOperationBusy(true);
    try {
      const [positionsResult, contributionsResult] = await Promise.all([
        Cr6ca_positionsService.getAll({
          filter: `_cr6ca_asset_value eq ${assetId}`,
          select: ["cr6ca_positionid"],
        }),
        Cr6ca_rf_contributionsService.getAll({
          filter: `_cr6ca_asset_value eq ${assetId}`,
          select: ["cr6ca_rf_contributionid"],
        }),
      ]);
      if (!positionsResult.success) {
        throw new Error(positionsResult.error?.message ?? "Não foi possível verificar posições vinculadas.");
      }
      if (!contributionsResult.success) {
        throw new Error(contributionsResult.error?.message ?? "Não foi possível verificar aportes vinculados.");
      }
      if (positionsResult.data.length > 0) {
        alert(
          `Não é possível excluir este ativo: há ${positionsResult.data.length} posição(ões) vinculada(s).`,
        );
        return;
      }
      const contributionCount = contributionsResult.data.length;
      const contributionLabel = contributionCount === 1 ? "aporte vinculado" : "aportes vinculados";
      const confirmMessage = contributionCount > 0
        ? `Excluir "${a?.cr6ca_name ?? assetId}" e ${contributionCount === 1 ? "seu" : "seus"} ${contributionCount} ${contributionLabel}? Esta ação não pode ser desfeita.`
        : `Excluir "${a?.cr6ca_name ?? assetId}"?`;
      if (!window.confirm(confirmMessage)) return;

      let deletedContributions = 0;
      for (const contribution of contributionsResult.data) {
        const contributionId = contribution.cr6ca_rf_contributionid;
        if (!contributionId) {
          throw new Error("Não foi possível identificar um aporte vinculado; o ativo não foi excluído.");
        }
        try {
          await Cr6ca_rf_contributionsService.delete(contributionId);
          deletedContributions += 1;
        } catch (deleteError) {
          const message = deleteError instanceof Error ? deleteError.message : "Erro ao excluir aporte.";
          if (deletedContributions > 0) {
            setRefreshKey((k) => k + 1);
            throw new Error(
              `${deletedContributions} aporte(s) foi(ram) excluído(s), mas houve falha ao excluir os demais. O ativo não foi excluído. ${message}`,
            );
          }
          throw new Error(`Não foi possível excluir os aportes; o ativo não foi excluído. ${message}`);
        }
      }

      try {
        await Cr6ca_assetsService.delete(assetId);
      } catch (deleteError) {
        const message = deleteError instanceof Error ? deleteError.message : "Erro ao excluir ativo.";
        if (deletedContributions > 0) {
          setRefreshKey((k) => k + 1);
          throw new Error(
            `${deletedContributions} aporte(s) foi(ram) excluído(s), mas não foi possível confirmar a exclusão do ativo. Verifique a carteira antes de tentar novamente. ${message}`,
          );
        }
        throw deleteError;
      }
      setRefreshKey((k) => k + 1);
    } catch (deleteError) {
      alert(deleteError instanceof Error ? deleteError.message : "Erro ao excluir ativo.");
    } finally {
      setOperationBusy(false);
    }
  }

  function handleOpenWithdrawal(assetId: string) {
    setWithdrawalAssetId(assetId);
    setWithdrawalDialogOpen(true);
  }

  async function handleWithdrawalSubmit(submission: WithdrawalSubmission) {
    if (refreshingQuotes) {
      throw new Error("Aguarde a atualização de cotações antes de registrar a operação.");
    }
    if (submission.operation === "withdraw") {
      await withdrawRf(submission.assetId, submission.amount);
    } else {
      await sellPosition(
        submission.positionId,
        submission.quantity,
        submission.unitPrice,
      );
    }
    setRefreshKey((k) => k + 1);
  }

  function handleManageRfContributions(assetId: string) {
    const a = assets.find((x) => x.cr6ca_assetid === assetId);
    setRfDialogAssetId(assetId);
    setRfDialogAssetName(a?.cr6ca_name ?? "");
    setRfDialogOpen(true);
  }

  function handleEditCategories() {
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

  const withdrawalAsset =
    assetRows.find((asset) => asset.assetId === withdrawalAssetId) ?? null;
  const withdrawalPosition = withdrawalAsset
    ? positions.find((position) => position._cr6ca_asset_value === withdrawalAsset.assetId)
    : undefined;
  const withdrawalPositionDetails = withdrawalPosition?.cr6ca_positionid
    ? {
      positionId: withdrawalPosition.cr6ca_positionid,
      quantity: withdrawalPosition.cr6ca_quantity ?? 0,
      currentPrice: withdrawalAsset?.hasCurrentPrice
        ? withdrawalPosition.cr6ca_current_price ?? undefined
        : undefined,
    }
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Carteira de Investimentos</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Acompanhe seus ativos, metas de alocação e rentabilidade.
          </p>
        </div>
        {activeTab === "carteira" && <Button
          variant="outline"
          size="sm"
          onClick={handleRefreshQuotes}
          disabled={
            refreshingQuotes ||
            operationBusy ||
            loading ||
            assetDialogOpen ||
            rfDialogOpen ||
            withdrawalDialogOpen
          }
          className="inline-flex min-h-11 items-center gap-2 self-start sm:self-auto lg:min-h-0"
        >
          <RefreshCw className={`h-4 w-4 ${refreshingQuotes ? "animate-spin" : ""}`} />
          {refreshingQuotes ? "Atualizando..." : "Atualizar Cotações"}
        </Button>}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="h-auto lg:h-10">
          <TabsTrigger value="carteira" className="min-h-11 lg:min-h-0">Carteira</TabsTrigger>
          <TabsTrigger value="melhores-fiis" className="relative min-h-11 lg:min-h-0">
            Melhores FIIs
            {bestFiis.snapshot?.currentMonthPending && (
              <span className="absolute -right-1 -top-2 rounded-full bg-background p-0.5" title="Seleção de FIIs deste mês pendente">
                <Bell className="h-4 w-4 fill-red-600 text-red-600 dark:fill-red-400 dark:text-red-400" aria-hidden="true" />
                <span className="sr-only">Seleção de FIIs deste mês pendente</span>
              </span>
            )}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="carteira" className="space-y-6">
          {bestFiis.error && (
            <p role="alert" className="break-words text-sm text-destructive">
              Melhores FIIs indisponível: {bestFiis.error} Abra a aba para tentar novamente. O destaque de ranking está suspenso.
            </p>
          )}
      {refreshReminderActive && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Atualização automática semanal prevista entre 23:30 e 23:40. Evite realizar movimentações na carteira durante esse período.
          </p>
        </div>
      )}

      {refreshStatusMessage && (
        <div className="p-3 text-xs rounded-md bg-muted text-muted-foreground border flex items-center justify-between">
          <span className="min-w-0 break-words">{refreshStatusMessage}</span>
          <button
            type="button"
            className="min-h-11 min-w-11 shrink-0 text-xs font-semibold underline ml-2 lg:min-h-0 lg:min-w-0"
            onClick={() => setRefreshStatusMessage(null)}
          >
            Fechar
          </button>
        </div>
      )}

      {!loading && !error && hasUnpricedPositions && (
        <div
          role="status"
          className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
        >
          Há posições sem preço de mercado disponível. O valor atual e o lucro/prejuízo da carteira estão incompletos; o preço médio não é usado como cotação.
        </div>
      )}

      {loading ? (
        <p className="text-muted-foreground">Carregando...</p>
      ) : error ? (
        <p className="break-words text-sm text-red-500" role="alert">{error}</p>
      ) : (
        <>
          <PortfolioKPIs
            totalInvested={totalInvested}
            currentValue={totalCurrentValue}
            valuationComplete={!hasUnpricedPositions}
          />

          <AllocationCard
            allocations={categoryAllocations}
            totalValue={totalCurrentValue}
            onSuggestRedistribution={() => setRedistributionOpen(true)}
            onEditCategories={handleEditCategories}
            onEditCategory={handleEditCategory}
            rawCategories={categories}
            hasTargets={hasTargets}
            valuationComplete={!hasUnpricedPositions}
          />

          <CategoryAssetList
            categories={categories}
            assetRows={assetRows}
            onEdit={handleEditAsset}
            onDelete={handleDeleteAsset}
            onAddAsset={handleNewAsset}
            onManageRfContributions={handleManageRfContributions}
            onWithdraw={handleOpenWithdrawal}
            onSell={handleOpenWithdrawal}
            actionBusy={refreshingQuotes || operationBusy}
            outsideRankingAssetIds={outsideRankingAssetIds}
          />
        </>
      )}
        </TabsContent>
        <TabsContent value="melhores-fiis" forceMount className="data-[state=inactive]:hidden">
          <BestFiisPanel
            currentMonth={bestFiis.currentMonth}
            lists={bestFiis.lists}
            snapshot={bestFiis.snapshot}
            loading={bestFiis.loading}
            error={bestFiis.error}
            onRetry={bestFiis.retry}
            onSave={bestFiis.save}
          />
        </TabsContent>
      </Tabs>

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
        onSaved={() => setRefreshKey((k) => k + 1)}
        onProcessingChange={setOperationBusy}
      />

      <AssetWithdrawalDialog
        open={withdrawalDialogOpen}
        onOpenChange={(open) => {
          setWithdrawalDialogOpen(open);
          if (!open) setWithdrawalAssetId(null);
        }}
        asset={withdrawalAsset}
        position={withdrawalPositionDetails}
        onSubmit={handleWithdrawalSubmit}
        onProcessingChange={setOperationBusy}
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
        assets={assetRows}
        bestFiisSnapshot={bestFiis.snapshot}
      />
    </div>
  );
}
