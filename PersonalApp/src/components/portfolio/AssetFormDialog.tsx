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
import { Textarea } from "@/components/ui/textarea";
import type { Cr6ca_assets } from "@/generated/models/Cr6ca_assetsModel";
import { Cr6ca_assetsService } from "@/generated/services/Cr6ca_assetsService";
import { AssetType } from "@/lib/portfolio-helpers";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset: Cr6ca_assets | null;
  onSaved: () => void;
}

interface FormState {
  ticker: string;
  name: string;
  type: string;
  targetAllocation: string;
  notes: string;
}

const DEFAULT_FORM: FormState = {
  ticker: "",
  name: "",
  type: String(AssetType.Acao),
  targetAllocation: "",
  notes: "",
};

export function AssetFormDialog({ open, onOpenChange, asset, onSaved }: Props) {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        targetAllocation:
          asset.cr6ca_target_allocation != null
            ? String(asset.cr6ca_target_allocation)
            : "",
        notes: ((asset as unknown) as Record<string, unknown>).cr6ca_notes as string ?? "",
      });
    } else {
      setForm(DEFAULT_FORM);
    }
    setError(null);
  }, [open, asset]);

  function set(key: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit() {
    if (!form.ticker || !form.name || !form.type) {
      setError("Preencha os campos obrigatórios.");
      return;
    }
    setSaving(true);
    setError(null);

    const payload: Record<string, unknown> = {
      cr6ca_name: form.name,
      cr6ca_ticker: form.ticker.toUpperCase(),
      cr6ca_type: parseInt(form.type, 10),
    };
    if (form.targetAllocation)
      payload.cr6ca_target_allocation = parseFloat(form.targetAllocation);
    if (form.notes) payload.cr6ca_notes = form.notes;

    const res = asset
      ? await Cr6ca_assetsService.update(asset.cr6ca_assetid, payload as any)
      : await Cr6ca_assetsService.create(payload as any);

    if (res.success) {
      onSaved();
      onOpenChange(false);
    } else {
      setError(res.error?.message ?? "Erro ao salvar.");
    }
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
            <Label htmlFor="ast-ticker">Ticker *</Label>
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
            <Label>Tipo *</Label>
            <Select value={form.type} onValueChange={(v) => set("type", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione o tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={String(AssetType.Acao)}>Ação</SelectItem>
                <SelectItem value={String(AssetType.FII)}>FII</SelectItem>
                <SelectItem value={String(AssetType.RendaFixa)}>
                  Renda Fixa
                </SelectItem>
                <SelectItem value={String(AssetType.Cripto)}>Cripto</SelectItem>
                <SelectItem value={String(AssetType.Caixa)}>Caixa</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="ast-alloc">Alocação Alvo %</Label>
            <Input
              id="ast-alloc"
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={form.targetAllocation}
              onChange={(e) => set("targetAllocation", e.target.value)}
              placeholder="Ex: 30"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="ast-notes">Notas</Label>
            <Textarea
              id="ast-notes"
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Observações..."
              rows={2}
            />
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
