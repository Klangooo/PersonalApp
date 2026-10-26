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
import { addRfContribution } from "@/lib/portfolio-operations";
import { getSaoPauloDateKey } from "@/lib/portfolio-helpers";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assetId: string;
  assetName: string;
  onSaved: () => void;
  onProcessingChange?: (processing: boolean) => void;
}

interface FormState {
  principal: string;
  contributionDate: string;
}

export function RfContributionFormDialog({
  open,
  onOpenChange,
  assetId,
  assetName,
  onSaved,
  onProcessingChange,
}: Props) {
  const [form, setForm] = useState<FormState>(() => ({
    principal: "",
    contributionDate: getSaoPauloDateKey(),
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm({ principal: "", contributionDate: getSaoPauloDateKey() });
    setError(null);
  }, [open]);

  function set(key: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit() {
    const principalVal = Number(form.principal);
    if (!Number.isFinite(principalVal) || principalVal <= 0) {
      setError("Informe um valor principal válido e maior que zero.");
      return;
    }
    const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(form.contributionDate);
    const parsedDate = dateMatch ? new Date(`${form.contributionDate}T00:00:00.000Z`) : null;
    if (
      !parsedDate ||
      !Number.isFinite(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== form.contributionDate
    ) {
      setError("Informe uma data válida para o aporte.");
      return;
    }
    if (form.contributionDate > getSaoPauloDateKey()) {
      setError("A data do aporte não pode ser futura.");
      return;
    }
    setSaving(true);
    setError(null);
    onProcessingChange?.(true);
    try {
      await addRfContribution(assetId, principalVal, form.contributionDate);
      onSaved();
      onOpenChange(false);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Não foi possível salvar o aporte."
      );
    } finally {
      setSaving(false);
      onProcessingChange?.(false);
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (saving && !nextOpen) return;
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>
            Novo Aporte
          </DialogTitle>
          <p className="text-sm text-muted-foreground">{assetName}</p>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label htmlFor="rf-principal">Valor Principal (R$) *</Label>
            <Input
              id="rf-principal"
              type="number"
              min="0"
              step="0.01"
              value={form.principal}
              onChange={(e) => set("principal", e.target.value)}
              placeholder="Ex: 1000.00"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="rf-date">Data do Aporte *</Label>
            <Input
              id="rf-date"
              type="date"
              value={form.contributionDate}
              onChange={(e) => set("contributionDate", e.target.value)}
            />
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => handleOpenChange(false)}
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
