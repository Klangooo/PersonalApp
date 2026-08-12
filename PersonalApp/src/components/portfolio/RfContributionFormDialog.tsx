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
import type { Cr6ca_rf_contributions } from "@/generated/models/Cr6ca_rf_contributionsModel";
import { Cr6ca_rf_contributionsService } from "@/generated/services/Cr6ca_rf_contributionsService";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assetId: string;
  assetName: string;
  contribution: Cr6ca_rf_contributions | null;
  onSaved: () => void;
}

interface FormState {
  principal: string;
  contributionDate: string;
}

const DEFAULT_FORM: FormState = {
  principal: "",
  contributionDate: new Date().toISOString().split("T")[0],
};

export function RfContributionFormDialog({
  open,
  onOpenChange,
  assetId,
  assetName,
  contribution,
  onSaved,
}: Props) {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (contribution) {
      setForm({
        principal:
          contribution.cr6ca_principal != null
            ? String(contribution.cr6ca_principal)
            : "",
        contributionDate:
          contribution.cr6ca_contribution_date?.split("T")[0] ??
          new Date().toISOString().split("T")[0],
      });
    } else {
      setForm(DEFAULT_FORM);
    }
    setError(null);
  }, [open, contribution]);

  function set(key: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit() {
    const principalVal = parseFloat(form.principal);
    if (!form.principal || isNaN(principalVal) || principalVal <= 0) {
      setError("Informe um valor principal válido e maior que zero.");
      return;
    }
    if (!form.contributionDate) {
      setError("Informe a data do aporte.");
      return;
    }
    setSaving(true);
    setError(null);

    const autoName = `${assetName} — ${form.contributionDate}`;

    const res = contribution
      ? await Cr6ca_rf_contributionsService.update(
          contribution.cr6ca_rf_contributionid,
          {
            cr6ca_principal: principalVal,
            cr6ca_contribution_date: `${form.contributionDate}T00:00:00Z`,
          } as any
        )
      : await Cr6ca_rf_contributionsService.create({
          cr6ca_name: autoName,
          cr6ca_principal: principalVal,
          cr6ca_contribution_date: `${form.contributionDate}T00:00:00Z`,
          "cr6ca_Asset@odata.bind": `/cr6ca_assets(${assetId})`,
        } as any);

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
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>
            {contribution ? "Editar Aporte" : "Novo Aporte"}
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
