import { useState } from "react";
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
import type { Cr6ca_wealthadjustments } from "@/generated/models/Cr6ca_wealthadjustmentsModel";
import { Cr6ca_wealthadjustmentsService } from "@/generated/services/Cr6ca_wealthadjustmentsService";
import { WealthAdjustmentDirection } from "@/lib/accumulated-wealth-helpers";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  adjustment: Cr6ca_wealthadjustments | null;
  onSaved: () => void;
}

interface FormState {
  name: string;
  amount: string;
  direction: string;
  effectiveDate: string;
  notes: string;
}

const DEFAULT_FORM: FormState = {
  name: "",
  amount: "",
  direction: String(WealthAdjustmentDirection.Input),
  effectiveDate: new Date().toISOString().slice(0, 10),
  notes: "",
};

function toFormState(adjustment: Cr6ca_wealthadjustments | null): FormState {
  if (!adjustment) return DEFAULT_FORM;
  return {
    name: adjustment.cr6ca_name ?? "",
    amount: adjustment.cr6ca_amount != null ? String(adjustment.cr6ca_amount) : "",
    direction:
      adjustment.cr6ca_direction != null
        ? String(adjustment.cr6ca_direction)
        : String(WealthAdjustmentDirection.Input),
    effectiveDate: adjustment.cr6ca_effective_date?.slice(0, 10) ?? "",
    notes: adjustment.cr6ca_notes ?? "",
  };
}

export function ManualAdjustmentFormDialog({ open, onOpenChange, adjustment, onSaved }: Props) {
  const [form, setForm] = useState<FormState>(() => toFormState(adjustment));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit() {
    if (!form.name || !form.amount || !form.direction || !form.effectiveDate) {
      setError("Preencha todos os campos obrigatórios.");
      return;
    }

    const amount = Number.parseFloat(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Informe um valor maior que zero.");
      return;
    }

    setSaving(true);
    setError(null);

    const payload: Record<string, unknown> = {
      cr6ca_name: form.name,
      cr6ca_amount: amount,
      cr6ca_direction: Number.parseInt(form.direction, 10),
      cr6ca_effective_date: `${form.effectiveDate}T00:00:00Z`,
    };
    if (form.notes) payload.cr6ca_notes = form.notes;

    const result = adjustment
      ? await Cr6ca_wealthadjustmentsService.update(
          adjustment.cr6ca_wealthadjustmentid,
          payload as never
        )
      : await Cr6ca_wealthadjustmentsService.create(payload as never);

    if (result.success) {
      onSaved();
      onOpenChange(false);
    } else {
      setError(result.error?.message ?? "Erro ao salvar ajuste manual.");
    }

    setSaving(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>{adjustment ? "Editar ajuste manual" : "Novo ajuste manual"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label htmlFor="wa-name">Descrição *</Label>
            <Input
              id="wa-name"
              value={form.name}
              onChange={(event) => setField("name", event.target.value)}
              placeholder="Ex: Caixa em espécie"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="wa-direction">Tipo *</Label>
            <Select value={form.direction} onValueChange={(value) => setField("direction", value)}>
              <SelectTrigger id="wa-direction">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={String(WealthAdjustmentDirection.Input)}>Entrada</SelectItem>
                <SelectItem value={String(WealthAdjustmentDirection.Output)}>Saída</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="wa-amount">Valor *</Label>
            <Input
              id="wa-amount"
              type="number"
              min="0.01"
              step="0.01"
              value={form.amount}
              onChange={(event) => setField("amount", event.target.value)}
              placeholder="0,00"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="wa-date">Data de efeito *</Label>
            <Input
              id="wa-date"
              type="date"
              value={form.effectiveDate}
              onChange={(event) => setField("effectiveDate", event.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="wa-notes">Notas</Label>
            <Textarea
              id="wa-notes"
              value={form.notes}
              onChange={(event) => setField("notes", event.target.value)}
              rows={3}
              placeholder="Observações opcionais..."
            />
          </div>

          {error ? <p className="text-sm text-red-500">{error}</p> : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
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
