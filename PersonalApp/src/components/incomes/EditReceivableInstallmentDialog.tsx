import { useState } from "react";
import type { FormEvent } from "react";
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
import { Cr6ca_receivableinstallmentsService } from "@/generated/services/Cr6ca_receivableinstallmentsService";
import { formatBRL } from "@/lib/utils";

export interface EditInstallmentContext {
  installmentId: string;
  installmentNumber: number;
  totalInstallments: number;
  amount: number;
  dueDate: string;
  debtorName: string;
  description: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  installment: EditInstallmentContext | null;
  onSaved: () => void;
}

function toDateInputValue(value: string): string {
  return value.includes("T") ? value.slice(0, 10) : value;
}

function toIsoDate(value: string): string {
  return `${value}T00:00:00Z`;
}

export function EditReceivableInstallmentDialog({
  open,
  onOpenChange,
  installment,
  onSaved,
}: Props) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setError(null);
    onOpenChange(nextOpen);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!installment) return;

    const fd = new FormData(e.currentTarget);
    const amountValue = String(fd.get("amount") ?? "").trim();
    const dueDate = String(fd.get("dueDate") ?? "").trim();

    if (!amountValue || !dueDate) {
      setError("Preencha todos os campos.");
      return;
    }

    const amount = Number.parseFloat(amountValue.replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Informe um valor válido.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const result = await Cr6ca_receivableinstallmentsService.update(
        installment.installmentId,
        {
          cr6ca_amount: amount,
          cr6ca_due_date: toIsoDate(dueDate),
        }
      );

      if (!result.success) {
        setError(result.error?.message?.trim() || "Erro ao salvar parcela.");
        return;
      }

      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  if (!installment) return null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>
            Editar Parcela {installment.installmentNumber}/{installment.totalInstallments}
          </DialogTitle>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">
          {installment.debtorName} — {installment.description}
        </p>

        <form className="space-y-4 py-2" onSubmit={handleSubmit}>
          <div className="space-y-1">
            <Label htmlFor="edit-inst-amount">
              Valor{" "}
              <span className="text-muted-foreground text-xs">
                (atual: {formatBRL(installment.amount)})
              </span>
            </Label>
            <Input
              id="edit-inst-amount"
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              defaultValue={installment.amount}
              disabled={saving}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="edit-inst-due-date">Vencimento</Label>
            <Input
              id="edit-inst-due-date"
              name="dueDate"
              type="date"
              defaultValue={toDateInputValue(installment.dueDate)}
              disabled={saving}
            />
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
