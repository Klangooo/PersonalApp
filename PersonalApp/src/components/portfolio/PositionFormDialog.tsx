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
import type { Cr6ca_positions } from "@/generated/models/Cr6ca_positionsModel";
import { Cr6ca_positionsService } from "@/generated/services/Cr6ca_positionsService";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  position: Cr6ca_positions | null;
  assets: Cr6ca_assets[];
  onSaved: () => void;
}

interface FormState {
  assetId: string;
  quantity: string;
  averagePrice: string;
  currentPrice: string;
  lastUpdated: string;
  notes: string;
}

const DEFAULT_FORM: FormState = {
  assetId: "",
  quantity: "",
  averagePrice: "",
  currentPrice: "",
  lastUpdated: new Date().toISOString().split("T")[0],
  notes: "",
};

export function PositionFormDialog({
  open,
  onOpenChange,
  position,
  assets,
  onSaved,
}: Props) {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (position) {
      setForm({
        assetId: position._cr6ca_asset_value ?? "",
        quantity:
          position.cr6ca_quantity != null ? String(position.cr6ca_quantity) : "",
        averagePrice:
          position.cr6ca_average_price != null
            ? String(position.cr6ca_average_price)
            : "",
        currentPrice:
          position.cr6ca_current_price != null
            ? String(position.cr6ca_current_price)
            : "",
        lastUpdated:
          position.cr6ca_last_updated?.split("T")[0] ??
          new Date().toISOString().split("T")[0],
        notes: position.cr6ca_notes ?? "",
      });
    } else {
      setForm(DEFAULT_FORM);
    }
    setError(null);
  }, [open, position]);

  function set(key: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit() {
    if (!form.assetId || !form.quantity || !form.averagePrice) {
      setError("Preencha os campos obrigatórios.");
      return;
    }
    setSaving(true);
    setError(null);

    const selectedAsset = assets.find((a) => a.cr6ca_assetid === form.assetId);
    const qty = parseFloat(form.quantity);
    const name = selectedAsset
      ? `${selectedAsset.cr6ca_ticker ?? selectedAsset.cr6ca_name ?? ""} - ${qty}`
      : `Posição - ${qty}`;

    const payload: Record<string, unknown> = {
      cr6ca_name: name,
      cr6ca_quantity: qty,
      cr6ca_average_price: parseFloat(form.averagePrice),
    };
    if (form.currentPrice)
      payload.cr6ca_current_price = parseFloat(form.currentPrice);
    if (form.lastUpdated)
      payload.cr6ca_last_updated = `${form.lastUpdated}T00:00:00Z`;
    if (form.notes) payload.cr6ca_notes = form.notes;

    if (!position) {
      payload["cr6ca_Asset@odata.bind"] = `/cr6ca_assets(${form.assetId})`;
    }

    const res = position
      ? await Cr6ca_positionsService.update(
          position.cr6ca_positionid,
          payload as any
        )
      : await Cr6ca_positionsService.create(payload as any);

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
          <DialogTitle>
            {position ? "Editar Posição" : "Nova Posição"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label>Ativo *</Label>
            <Select
              value={form.assetId}
              onValueChange={(v) => set("assetId", v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione o ativo" />
              </SelectTrigger>
              <SelectContent>
                {assets.map((a) => (
                  <SelectItem key={a.cr6ca_assetid} value={a.cr6ca_assetid}>
                    {a.cr6ca_ticker} — {a.cr6ca_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="pos-qty">Quantidade *</Label>
            <Input
              id="pos-qty"
              type="number"
              min="0"
              step="1"
              value={form.quantity}
              onChange={(e) => set("quantity", e.target.value)}
              placeholder="Ex: 100"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="pos-avg">Preço Médio *</Label>
            <Input
              id="pos-avg"
              type="number"
              min="0"
              step="0.01"
              value={form.averagePrice}
              onChange={(e) => set("averagePrice", e.target.value)}
              placeholder="Ex: 32.50"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="pos-cur">Preço Atual</Label>
            <Input
              id="pos-cur"
              type="number"
              min="0"
              step="0.01"
              value={form.currentPrice}
              onChange={(e) => set("currentPrice", e.target.value)}
              placeholder="Ex: 35.00"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="pos-date">Última Atualização</Label>
            <Input
              id="pos-date"
              type="date"
              value={form.lastUpdated}
              onChange={(e) => set("lastUpdated", e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="pos-notes">Notas</Label>
            <Textarea
              id="pos-notes"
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
