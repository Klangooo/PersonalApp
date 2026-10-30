import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Cr6ca_alloc_categories } from "@/generated/models/Cr6ca_alloc_categoriesModel";
import type { Cr6ca_assets } from "@/generated/models/Cr6ca_assetsModel";
import type { Cr6ca_positions } from "@/generated/models/Cr6ca_positionsModel";
import { Cr6ca_assetsService } from "@/generated/services/Cr6ca_assetsService";
import { Cr6ca_positionsService } from "@/generated/services/Cr6ca_positionsService";
import {
  AssetType,
  getSaoPauloDateKey,
  RfIndexer,
  RfSubType,
} from "@/lib/portfolio-helpers";
import { updateRfAssetToDate } from "@/lib/quotes-service";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset: Cr6ca_assets | null;
  positions: Cr6ca_positions[];
  onSaved: () => void;
  categories: Cr6ca_alloc_categories[];
}

interface FormState {
  ticker: string;
  name: string;
  type: string;
  allocCategoryId: string;
  quantity: string;
  averagePrice: string;
  rfSubtype: string;
  rfIndexer: string;
  rfRate: string;
}

const DEFAULT_FORM: FormState = {
  ticker: "",
  name: "",
  type: String(AssetType.Acao),
  allocCategoryId: "",
  quantity: "",
  averagePrice: "",
  rfSubtype: "",
  rfIndexer: "",
  rfRate: "",
};

const ASSET_TYPE_OPTIONS = [
  { value: String(AssetType.Acao), label: "Ação" },
  { value: String(AssetType.FII), label: "FII" },
  { value: String(AssetType.RendaFixa), label: "Renda Fixa" },
];

export function AssetFormDialog({ open, onOpenChange, asset, positions, onSaved, categories }: Props) {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const linkedPosition = asset
    ? positions.find((p) => p._cr6ca_asset_value === asset.cr6ca_assetid)
    : undefined;
  const assetTypeLocked = Boolean(
    asset &&
      ((asset.cr6ca_rf_balance ?? 0) !== 0 ||
        (asset.cr6ca_rf_remaining_cost ?? 0) !== 0 ||
        (linkedPosition?.cr6ca_quantity ?? 0) !== 0),
  );

  useEffect(() => {
    if (!open) return;
    if (asset) {
      setForm({
        ticker: asset.cr6ca_ticker ?? "",
        name: asset.cr6ca_name ?? "",
        type:
          asset.cr6ca_type != null
            ? String(asset.cr6ca_type)
            : String(AssetType.Acao),
        allocCategoryId:
          asset._cr6ca_alloc_categoryid_value ?? "",
        quantity: linkedPosition?.cr6ca_quantity != null ? String(linkedPosition.cr6ca_quantity) : "",
        averagePrice: linkedPosition?.cr6ca_average_price != null ? String(linkedPosition.cr6ca_average_price) : "",
        rfSubtype: asset.cr6ca_rf_subtype != null ? String(asset.cr6ca_rf_subtype) : "",
        rfIndexer: asset.cr6ca_rf_indexer != null ? String(asset.cr6ca_rf_indexer) : "",
        rfRate: asset.cr6ca_rf_rate != null ? String(asset.cr6ca_rf_rate) : "",
      });
    } else {
      setForm(DEFAULT_FORM);
    }
    setError(null);
  }, [open, asset, linkedPosition]);

  function set(key: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit() {
    const isRf = parseInt(form.type, 10) === AssetType.RendaFixa;
    const isCaixinha = isRf && parseInt(form.rfSubtype, 10) === RfSubType.Caixinha;
    const isSelic = isRf && parseInt(form.rfIndexer, 10) === RfIndexer.SELIC;
    const requiresPosition =
      parseInt(form.type, 10) === AssetType.Acao ||
      parseInt(form.type, 10) === AssetType.FII;
    const tickerRequired = !isRf;

    if ((tickerRequired && !form.ticker) || !form.name || !form.type) {
      setError("Preencha os campos obrigatórios.");
      return;
    }
    if (isRf && (!form.rfSubtype || (!isCaixinha && !form.rfIndexer) || (!isSelic && !form.rfRate))) {
      setError("Preencha os campos de Renda Fixa.");
      return;
    }
    if (requiresPosition && (!form.quantity || !form.averagePrice)) {
      setError("Informe quantidade e preço médio para calcular lucro/perda.");
      return;
    }
    setSaving(true);
    setError(null);

    const payload: Record<string, unknown> = {
      cr6ca_name: form.name,
      cr6ca_ticker: form.ticker.toUpperCase(),
      cr6ca_type: parseInt(form.type, 10),
    };
    if (form.allocCategoryId)
      payload["cr6ca_alloc_categoryid@odata.bind"] = `/cr6ca_alloc_categories(${form.allocCategoryId})`;
    if (isRf) {
      payload.cr6ca_rf_subtype = parseInt(form.rfSubtype, 10);
      payload.cr6ca_rf_indexer = isCaixinha ? RfIndexer.CDI : parseInt(form.rfIndexer, 10);
      payload.cr6ca_rf_rate = isSelic ? null : parseFloat(form.rfRate);
      if (!asset) {
        payload.cr6ca_rf_balance = 0;
        payload.cr6ca_rf_remaining_cost = 0;
        payload.cr6ca_rf_balance_date = getSaoPauloDateKey();
      }
    }

    const newRfSubtype = parseInt(form.rfSubtype, 10);
    const newRfIndexer = isCaixinha
      ? RfIndexer.CDI
      : parseInt(form.rfIndexer, 10);
    const newRfRate = isSelic ? null : parseFloat(form.rfRate);
    const rfTermsChanged =
      asset !== null &&
      Number(asset.cr6ca_type) === AssetType.RendaFixa &&
      isRf &&
      (Number(asset.cr6ca_rf_subtype) !== newRfSubtype ||
        Number(asset.cr6ca_rf_indexer) !== newRfIndexer ||
        (asset.cr6ca_rf_rate ?? null) !== newRfRate);

    if (assetTypeLocked && asset && Number(form.type) !== Number(asset.cr6ca_type)) {
      setError("Não é possível alterar o tipo de um ativo com saldo ou posição vinculada.");
      setSaving(false);
      return;
    }

    if (rfTermsChanged && asset) {
      try {
        await updateRfAssetToDate(asset, getSaoPauloDateKey());
      } catch (refreshError) {
        setError(
          refreshError instanceof Error
            ? refreshError.message
            : "Erro ao atualizar o saldo de renda fixa antes de alterar os termos.",
        );
        setSaving(false);
        return;
      }
    }

    const res = asset
      ? await Cr6ca_assetsService.update(asset.cr6ca_assetid, payload as any)
      : await Cr6ca_assetsService.create(payload as any);

    if (!res.success) {
      setError(res.error?.message ?? "Erro ao salvar.");
      setSaving(false);
      return;
    }

    const savedAssetId = asset ? asset.cr6ca_assetid : res.data?.cr6ca_assetid;
    if (requiresPosition) {
      if (!savedAssetId) {
        setError("Ativo salvo, mas não foi possível identificar o registro para salvar a posição.");
        setSaving(false);
        onSaved();
        return;
      }

      const existingPosition = positions.find((p) => p._cr6ca_asset_value === savedAssetId);
      const quantity = Number.parseFloat(form.quantity);
      const averagePrice = Number.parseFloat(form.averagePrice);
      const positionPayload: Record<string, unknown> = {
        cr6ca_name: `${form.ticker || form.name} - ${quantity}`,
        cr6ca_quantity: quantity,
        cr6ca_average_price: averagePrice,
      };

      const positionRes = existingPosition
        ? await Cr6ca_positionsService.update(existingPosition.cr6ca_positionid, positionPayload as never)
        : await Cr6ca_positionsService.create({
            ...positionPayload,
            "cr6ca_asset@odata.bind": `/cr6ca_assets(${savedAssetId})`,
          } as never);

      if (!positionRes.success) {
        setError(positionRes.error?.message ?? "Ativo salvo, mas falhou ao salvar posição.");
        setSaving(false);
        onSaved();
        return;
      }
    }

    onSaved();
    onOpenChange(false);
    setSaving(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>{asset ? "Editar Ativo" : "Novo Ativo"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label htmlFor="ast-ticker">
              Ticker {form.type !== String(AssetType.RendaFixa) ? "*" : ""}
            </Label>
            <Input
              id="ast-ticker"
              value={form.ticker}
              onChange={(e) => set("ticker", e.target.value.toUpperCase())}
              placeholder="Ex: PETR4"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="ast-name">Nome *</Label>
            <Input
              id="ast-name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Ex: Petrobras PN"
            />
          </div>

          <div className="space-y-1">
            <Label id="ast-type-label" htmlFor="ast-type">Tipo *</Label>
            <select
              id="ast-type"
              aria-labelledby="ast-type-label"
              className="flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 lg:hidden"
              value={form.type}
              onChange={(event) => set("type", event.target.value)}
              disabled={assetTypeLocked}
            >
              {ASSET_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <Select
              value={form.type}
              onValueChange={(v) => set("type", v)}
              disabled={assetTypeLocked}
            >
              <SelectTrigger className="hidden lg:flex" aria-labelledby="ast-type-label">
                <SelectValue placeholder="Selecione o tipo" />
              </SelectTrigger>
              <SelectContent>
                {ASSET_TYPE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {(form.type === String(AssetType.Acao) ||
            form.type === String(AssetType.FII)) && (
            <>
              <div className="space-y-1">
                <Label htmlFor="ast-qty">Quantidade *</Label>
                <Input
                  id="ast-qty"
                  type="number"
                  min="0"
                  step="0.00000001"
                  value={form.quantity}
                  onChange={(e) => set("quantity", e.target.value)}
                  placeholder="Ex: 100"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ast-avg-price">Preço Médio de Compra *</Label>
                <Input
                  id="ast-avg-price"
                  type="number"
                  min="0"
                  step="0.00000001"
                  value={form.averagePrice}
                  onChange={(e) => set("averagePrice", e.target.value)}
                  placeholder="Ex: 32.50"
                />
              </div>
            </>
          )}

          {form.type === String(AssetType.RendaFixa) && (
            <>
              <div className="space-y-1">
                <Label>Sub-tipo RF *</Label>
                <Select value={form.rfSubtype} onValueChange={(v) => set("rfSubtype", v)}>
                  <SelectTrigger><SelectValue placeholder="Selecione o sub-tipo" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={String(RfSubType.Caixinha)}>Caixinha</SelectItem>
                    <SelectItem value={String(RfSubType.TesouroDireto)}>Tesouro Direto</SelectItem>
                    <SelectItem value={String(RfSubType.CDB)}>CDB</SelectItem>
                    <SelectItem value={String(RfSubType.LCI)}>LCI</SelectItem>
                    <SelectItem value={String(RfSubType.LCA)}>LCA</SelectItem>
                    <SelectItem value={String(RfSubType.Outro)}>Outro</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.rfSubtype !== String(RfSubType.Caixinha) && (
                <div className="space-y-1">
                  <Label>Indexador *</Label>
                  <Select value={form.rfIndexer} onValueChange={(v) => set("rfIndexer", v)}>
                    <SelectTrigger><SelectValue placeholder="Selecione o indexador" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={String(RfIndexer.CDI)}>CDI</SelectItem>
                      <SelectItem value={String(RfIndexer.SELIC)}>SELIC</SelectItem>
                      <SelectItem value={String(RfIndexer.IPCA)}>IPCA</SelectItem>
                      <SelectItem value={String(RfIndexer.TaxaFixa)}>Taxa Fixa</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              {form.rfIndexer === String(RfIndexer.SELIC) &&
              form.rfSubtype !== String(RfSubType.Caixinha) ? (
                <p className="text-sm text-muted-foreground">
                  O rendimento será calculado com 100% da taxa Selic diária.
                </p>
              ) : (
                <div className="space-y-1">
                  <Label htmlFor="ast-rf-rate">
                    {form.rfSubtype === String(RfSubType.Caixinha)
                      ? "Rendimento (% do CDI) *"
                      : "Taxa *"}
                  </Label>
                  <div className="flex items-center gap-1">
                    <Input
                      id="ast-rf-rate"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.rfRate}
                      onChange={(e) => set("rfRate", e.target.value)}
                      placeholder={
                        form.rfSubtype === String(RfSubType.Caixinha)
                          ? "Ex: 100 (para 100% do CDI)"
                          : "Ex: 115 (para 115% CDI) ou 12.5 (para 12,5% a.a.)"
                      }
                    />
                  </div>
                </div>
              )}
            </>
          )}

          <div className="space-y-1">
            <Label>Categoria de Alocação</Label>
            <Select value={form.allocCategoryId} onValueChange={(v) => set("allocCategoryId", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione a categoria" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.cr6ca_alloc_categoryid} value={c.cr6ca_alloc_categoryid}>
                    {c.cr6ca_name ?? "—"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={saving}>
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
