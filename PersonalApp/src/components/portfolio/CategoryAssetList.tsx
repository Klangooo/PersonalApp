import { useState } from "react";
import type { Cr6ca_alloc_categories } from "@/generated/models/Cr6ca_alloc_categoriesModel";
import type { AssetRow } from "@/lib/portfolio-helpers";
import { assetTypeLabel, assetTypeColor, rfSubtypeLabel, AssetType } from "@/lib/portfolio-helpers";
import { formatBRL, formatDateBR } from "@/lib/utils";
import { Pencil, Trash2, AlertCircle, ChevronDown, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Props {
  categories: Cr6ca_alloc_categories[];
  assetRows: AssetRow[];
  onEdit: (assetId: string) => void;
  onDelete: (assetId: string) => void;
  onAddAsset: () => void;
  onManageRfContributions: (assetId: string) => void;
  onWithdraw: (assetId: string) => void;
  onSell: (assetId: string) => void;
  actionBusy?: boolean;
  outsideRankingAssetIds?: ReadonlySet<string>;
}

function AssetItem({
  asset,
  onEdit,
  onDelete,
  onManageRfContributions,
  onWithdraw,
  onSell,
  actionBusy,
  outsideRanking = false,
}: {
  asset: AssetRow;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onManageRfContributions: (id: string) => void;
  onWithdraw: (id: string) => void;
  onSell: (id: string) => void;
  actionBusy: boolean;
  outsideRanking?: boolean;
}) {
  const { assetId, ticker, name, type, currentValue, profitLoss, profitLossPct, dailyChangePct, lastUpdated, isStale, rfSubtype, hasPriceFetchError } = asset;

  return (
    <div className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-2 border-t first:border-t-0 md:flex md:gap-3 ${outsideRanking ? "rounded-md bg-yellow-50 px-2 dark:bg-yellow-950/40" : ""}`}>
      <div className="min-w-0 md:flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="break-all font-mono font-medium lg:break-normal">{ticker}</span>
          {outsideRanking && (
            <Badge variant="outline" className="border-yellow-400 text-yellow-900 dark:border-yellow-700 dark:text-yellow-200">
              Fora do ranking
            </Badge>
          )}
          <Badge style={{ backgroundColor: assetTypeColor(type), color: "#fff" }}>
            {assetTypeLabel(type)}
          </Badge>
          {isStale && !hasPriceFetchError && (
            <AlertCircle className="h-4 w-4 text-yellow-500" role="img" aria-label="Cotação desatualizada" />
          )}
          {hasPriceFetchError && (
            <Badge variant="destructive">Cotação Indisponível</Badge>
          )}
        </div>
        <p className="break-words text-sm text-muted-foreground lg:truncate">
          {asset.hasCurrentPrice === false
            ? `${name} · preço de mercado indisponível`
            : name}
        </p>
        {type === AssetType.RendaFixa && rfSubtype !== undefined && (
          <p className="text-xs text-muted-foreground">{rfSubtypeLabel(rfSubtype)}</p>
        )}
      </div>

      <div className="max-w-full text-right shrink-0 [overflow-wrap:anywhere] lg:break-normal">
        <p className="font-medium">
          {asset.hasCurrentPrice === false ? "—" : formatBRL(currentValue)}
        </p>
        <p className={`text-sm ${profitLoss >= 0 ? "text-green-600" : "text-red-600"}`}>
          {asset.hasCurrentPrice === false
            ? "—"
            : `${profitLoss >= 0 ? "+" : ""}${profitLossPct.toFixed(2)}%`}
        </p>
        {(type === AssetType.Acao || type === AssetType.FII) && dailyChangePct !== undefined && (
          <p className={`text-xs ${dailyChangePct >= 0 ? "text-green-500" : "text-red-500"}`}>
            Hoje: {dailyChangePct >= 0 ? "+" : ""}{dailyChangePct.toFixed(2)}%
          </p>
        )}
        {lastUpdated && (
          <p className="text-xs text-muted-foreground">Atualizado {formatDateBR(lastUpdated)}</p>
        )}
      </div>

      <div className="col-span-2 flex flex-wrap justify-end gap-1 md:col-auto md:flex-nowrap md:shrink-0 md:justify-start">
        {type === AssetType.RendaFixa && (
          <>
            <Button variant="ghost" size="sm" className="min-h-11 md:min-h-9" disabled={actionBusy} onClick={() => onManageRfContributions(assetId)}>
              Aportes
            </Button>
            <Button variant="ghost" size="sm" className="min-h-11 md:min-h-9" disabled={actionBusy} onClick={() => onWithdraw(assetId)}>
              Resgatar
            </Button>
          </>
        )}
        {(type === AssetType.Acao || type === AssetType.FII) && (
          <Button variant="ghost" size="sm" className="min-h-11 md:min-h-9" disabled={actionBusy} onClick={() => onSell(assetId)}>
            Vender
          </Button>
        )}
        <Button variant="ghost" size="icon" className="h-11 w-11 md:h-9 md:w-9" aria-label={`Editar ativo ${ticker}`} disabled={actionBusy} onClick={() => onEdit(assetId)}>
          <Pencil className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-11 w-11 md:h-9 md:w-9" aria-label={`Remover ativo ${ticker}`} disabled={actionBusy} onClick={() => onDelete(assetId)}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export function CategoryAssetList({
  categories,
  assetRows,
  onEdit,
  onDelete,
  onAddAsset,
  onManageRfContributions,
  onWithdraw,
  onSell,
  actionBusy = false,
  outsideRankingAssetIds,
}: Props) {
  const allCategoryIds = categories.map((c) => c.cr6ca_alloc_categoryid!);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    () => new Set([...allCategoryIds, "__uncategorized__"])
  );

  const toggle = (id: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const byCategory = new Map<string, AssetRow[]>();
  const uncategorized: AssetRow[] = [];

  for (const asset of assetRows) {
    if (asset.categoryId) {
      const list = byCategory.get(asset.categoryId) ?? [];
      list.push(asset);
      byCategory.set(asset.categoryId, list);
    } else {
      uncategorized.push(asset);
    }
  }

  if (assetRows.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-muted-foreground mb-4">Nenhum ativo cadastrado.</p>
          <Button onClick={onAddAsset} disabled={actionBusy}>
            <Plus className="mr-2 h-4 w-4" /> Adicionar Ativo
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div>
      <div className="flex justify-end mb-3">
        <Button onClick={onAddAsset} disabled={actionBusy}>
          <Plus className="mr-2 h-4 w-4" />Novo Ativo
        </Button>
      </div>

      {categories.map((category) => {
        const categoryId = category.cr6ca_alloc_categoryid!;
        const assets = byCategory.get(categoryId) ?? [];
        const isExpanded = expandedCategories.has(categoryId);
        const totalValue = assets.reduce((s, a) => s + a.currentValue, 0);

        return (
          <Card key={categoryId} className="mb-3">
            <button
              type="button"
              aria-expanded={isExpanded}
              className="flex w-full flex-wrap items-center gap-2 cursor-pointer p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:flex-nowrap"
              onClick={() => toggle(categoryId)}
            >
              {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              <div
                className="h-3 w-3 rounded-full shrink-0"
                style={{ backgroundColor: category.cr6ca_color ?? "#d1d5db" }}
              />
              <span className="min-w-0 flex-1 break-words font-semibold lg:break-normal">{category.cr6ca_name}</span>
              <span className="ml-auto shrink-0 text-right text-sm text-muted-foreground">
                {formatBRL(totalValue)} · {assets.length} {assets.length === 1 ? "ativo" : "ativos"}
              </span>
            </button>

            {isExpanded && assets.length > 0 && (
              <CardContent className="pt-0 px-4 pb-4">
                {assets.map((asset) => (
                  <AssetItem
                    key={asset.assetId}
                    asset={asset}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onManageRfContributions={onManageRfContributions}
                    onWithdraw={onWithdraw}
                    onSell={onSell}
                    actionBusy={actionBusy}
                    outsideRanking={outsideRankingAssetIds?.has(asset.assetId)}
                  />
                ))}
              </CardContent>
            )}

            {isExpanded && assets.length === 0 && (
              <CardContent className="pt-0 pb-4 px-4">
                <p className="text-sm text-muted-foreground text-center py-2">
                  Nenhum ativo nesta categoria.
                </p>
              </CardContent>
            )}
          </Card>
        );
      })}

      {uncategorized.length > 0 && (
        <Card className="mb-3">
          <button
            type="button"
            aria-expanded={expandedCategories.has("__uncategorized__")}
            className="flex w-full flex-wrap items-center gap-2 cursor-pointer p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:flex-nowrap"
            onClick={() => toggle("__uncategorized__")}
          >
            {expandedCategories.has("__uncategorized__") ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
            <div className="h-3 w-3 rounded-full shrink-0 bg-gray-400" />
            <span className="min-w-0 flex-1 break-words font-semibold text-muted-foreground">Sem Categoria</span>
            <span className="ml-auto shrink-0 text-right text-sm text-muted-foreground">
              {formatBRL(uncategorized.reduce((s, a) => s + a.currentValue, 0))} · {uncategorized.length} {uncategorized.length === 1 ? "ativo" : "ativos"}
            </span>
          </button>

          {expandedCategories.has("__uncategorized__") && (
            <CardContent className="pt-0 px-4 pb-4">
              {uncategorized.map((asset) => (
                <AssetItem
                  key={asset.assetId}
                  asset={asset}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onManageRfContributions={onManageRfContributions}
                  onWithdraw={onWithdraw}
                  onSell={onSell}
                  actionBusy={actionBusy}
                  outsideRanking={outsideRankingAssetIds?.has(asset.assetId)}
                />
              ))}
            </CardContent>
          )}
        </Card>
      )}
    </div>
  );
}
