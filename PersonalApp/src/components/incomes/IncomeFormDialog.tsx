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
import type { Cr6ca_incomes } from "@/generated/models/Cr6ca_incomesModel";
import { Cr6ca_incomesService } from "@/generated/services/Cr6ca_incomesService";
import { IncomeType } from "@/lib/income-helpers";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  income: Cr6ca_incomes | null;
  onSaved: () => void;
}

interface FormState {
  name: string;
  amount: string;
  date: string;
  source: string;
  incomeType: string;
  isRecurring: boolean;
  dayOfMonth: string;
  notes: string;
}

const DEFAULT_FORM: FormState = {
  name: "",
  amount: "",
  date: new Date().toISOString().split("T")[0],
  source: "",
  incomeType: String(IncomeType.Salario),
  isRecurring: false,
  dayOfMonth: "",
  notes: "",
};

export function IncomeFormDialog({ open, onOpenChange, income, onSaved }: Props) {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (income) {
      setForm({
        name: income.cr6ca_name ?? "",
        amount: income.cr6ca_amount != null ? String(income.cr6ca_amount) : "",
        date: income.cr6ca_income_date?.split("T")[0] ?? "",
        source: income.cr6ca_source ?? "",
        incomeType:
          income.cr6ca_income_type != null
            ? String(income.cr6ca_income_type)
            : String(IncomeType.Salario),
        isRecurring: income.cr6ca_is_recurring ?? false,
        dayOfMonth:
          income.cr6ca_day_of_month != null
            ? String(income.cr6ca_day_of_month)
            : "",
        notes: income.cr6ca_notes ?? "",
      });
    } else {
      setForm(DEFAULT_FORM);
    }
    setError(null);
  }, [open, income]);

  function set(key: keyof FormState, value: string | boolean) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit() {
    if (!form.name || !form.amount || !form.date || !form.incomeType) {
      setError("Preencha todos os campos obrigatórios.");
      return;
    }
    setSaving(true);
    setError(null);

    const payload: Record<string, unknown> = {
      cr6ca_name: form.name,
      cr6ca_amount: parseFloat(form.amount),
      cr6ca_income_date: `${form.date}T00:00:00Z`,
      cr6ca_income_type: parseInt(form.incomeType, 10),
      cr6ca_is_recurring: form.isRecurring,
    };
    if (form.source) payload.cr6ca_source = form.source;
    if (form.notes) payload.cr6ca_notes = form.notes;
    if (form.isRecurring && form.dayOfMonth)
      payload.cr6ca_day_of_month = parseInt(form.dayOfMonth, 10);

    const res = income
      ? await Cr6ca_incomesService.update(income.cr6ca_incomeid, payload as any)
      : await Cr6ca_incomesService.create(payload as any);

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
          <DialogTitle>{income ? "Editar Receita" : "Nova Receita"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label htmlFor="inc-name">Descrição *</Label>
            <Input
              id="inc-name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Ex: Salário maio"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="inc-amount">Valor *</Label>
            <Input
              id="inc-amount"
              type="number"
              step="0.01"
              min="0"
              value={form.amount}
              onChange={(e) => set("amount", e.target.value)}
              placeholder="0,00"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="inc-date">Data *</Label>
            <Input
              id="inc-date"
              type="date"
              value={form.date}
              onChange={(e) => set("date", e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="inc-source">Fonte</Label>
            <Input
              id="inc-source"
              value={form.source}
              onChange={(e) => set("source", e.target.value)}
              placeholder="Ex: Empresa X, BBAS3"
            />
          </div>

          <div className="space-y-1">
            <Label>Tipo *</Label>
            <Select
              value={form.incomeType}
              onValueChange={(v) => set("incomeType", v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione o tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={String(IncomeType.Salario)}>Salário</SelectItem>
                <SelectItem value={String(IncomeType.Provento)}>Provento</SelectItem>
                <SelectItem value={String(IncomeType.Outro)}>Outro</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <input
              id="inc-recurring"
              type="checkbox"
              className="h-4 w-4 rounded border-gray-300"
              checked={form.isRecurring}
              onChange={(e) => set("isRecurring", e.target.checked)}
            />
            <Label htmlFor="inc-recurring">Recorrente</Label>
          </div>

          {form.isRecurring && (
            <div className="space-y-1">
              <Label htmlFor="inc-day">Dia do mês (1-31)</Label>
              <Input
                id="inc-day"
                type="number"
                min="1"
                max="31"
                value={form.dayOfMonth}
                onChange={(e) => set("dayOfMonth", e.target.value)}
                placeholder="Ex: 5"
              />
            </div>
          )}

          <div className="space-y-1">
            <Label htmlFor="inc-notes">Notas</Label>
            <Textarea
              id="inc-notes"
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Observações opcionais..."
              rows={2}
            />
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}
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
