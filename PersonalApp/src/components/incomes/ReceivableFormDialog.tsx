import { useMemo, useState, useCallback } from "react";
import type { FormEvent, ChangeEvent } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import type { Cr6ca_receivables } from "@/generated/models/Cr6ca_receivablesModel";
import { Cr6ca_receivablesService } from "@/generated/services/Cr6ca_receivablesService";
import { Cr6ca_receivableinstallmentsService } from "@/generated/services/Cr6ca_receivableinstallmentsService";
import { buildReceivableInstallments } from "@/lib/receivable-helpers";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  receivable: Cr6ca_receivables | null;
  onSaved: () => void;
}

function toIsoDate(value: string): string {
  return `${value}T00:00:00Z`;
}

function toDateInputValue(value?: string): string {
  if (!value) {
    return new Date().toISOString().split("T")[0];
  }

  return value.includes("T") ? value.split("T")[0] : value;
}

function getResultErrorMessage(
  message: string | undefined,
  fallback: string
): string {
  return message?.trim() ? message : fallback;
}

export function ReceivableFormDialog({
  open,
  onOpenChange,
  receivable,
  onSaved,
}: Props) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const defaults = useMemo(
    () => ({
      name: receivable?.cr6ca_name ?? "",
      debtorName: receivable?.cr6ca_debtor_name ?? "",
      totalAmount:
        receivable?.cr6ca_total_amount != null
          ? String(receivable.cr6ca_total_amount)
          : "",
      totalInstallments:
        receivable?.cr6ca_total_installments != null
          ? String(receivable.cr6ca_total_installments)
          : "1",
      firstDueDate: toDateInputValue(receivable?.cr6ca_first_due_date),
      notes: receivable?.cr6ca_notes ?? "",
    }),
    [receivable]
  );

  // Controlled state for the amount sync
  const [totalAmountStr, setTotalAmountStr] = useState(defaults.totalAmount);
  const [installmentAmountStr, setInstallmentAmountStr] = useState(() => {
    if (defaults.totalAmount && defaults.totalInstallments) {
      const total = Number.parseFloat(defaults.totalAmount);
      const count = Number.parseInt(defaults.totalInstallments, 10);
      if (Number.isFinite(total) && Number.isFinite(count) && count > 0) {
        return String(Math.round((total / count) * 100) / 100);
      }
    }
    return "";
  });
  const [totalInstallmentsStr, setTotalInstallmentsStr] = useState(defaults.totalInstallments);

  const recalcInstallmentAmount = useCallback(
    (totalAmt: string, count: string) => {
      const total = Number.parseFloat(totalAmt.replace(",", "."));
      const n = Number.parseInt(count, 10);
      if (Number.isFinite(total) && Number.isFinite(n) && n > 0) {
        setInstallmentAmountStr(String(Math.round((total / n) * 100) / 100));
      }
    },
    []
  );

  const recalcTotalAmount = useCallback(
    (instAmt: string, count: string) => {
      const inst = Number.parseFloat(instAmt.replace(",", "."));
      const n = Number.parseInt(count, 10);
      if (Number.isFinite(inst) && Number.isFinite(n) && n > 0) {
        setTotalAmountStr(String(Math.round(inst * n * 100) / 100));
      }
    },
    []
  );

  function handleTotalAmountChange(e: ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setTotalAmountStr(val);
    recalcInstallmentAmount(val, totalInstallmentsStr);
  }

  function handleInstallmentAmountChange(e: ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setInstallmentAmountStr(val);
    recalcTotalAmount(val, totalInstallmentsStr);
  }

  function handleTotalInstallmentsChange(e: ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setTotalInstallmentsStr(val);
    // Keep total amount as authority; recalc installment amount
    if (totalAmountStr) {
      recalcInstallmentAmount(totalAmountStr, val);
    } else if (installmentAmountStr) {
      recalcTotalAmount(installmentAmountStr, val);
    }
  }

  // Reset controlled state when dialog opens with a new receivable
  const [lastOpen, setLastOpen] = useState(open);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) {
      setTotalAmountStr(defaults.totalAmount);
      setTotalInstallmentsStr(defaults.totalInstallments);
      const total = Number.parseFloat(defaults.totalAmount);
      const count = Number.parseInt(defaults.totalInstallments, 10);
      setInstallmentAmountStr(
        Number.isFinite(total) && Number.isFinite(count) && count > 0
          ? String(Math.round((total / count) * 100) / 100)
          : ""
      );
    }
  }

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const debtorName = String(formData.get("debtorName") ?? "").trim();
    const firstDueDate = String(formData.get("firstDueDate") ?? "").trim();
    const notes = String(formData.get("notes") ?? "").trim();

    if (!name || !debtorName || !totalAmountStr || !totalInstallmentsStr || !firstDueDate) {
      setError("Preencha todos os campos obrigatórios.");
      return;
    }

    const totalAmount = Number.parseFloat(totalAmountStr.replace(",", "."));
    if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
      setError("Informe um valor total válido.");
      return;
    }

    const totalInstallments = Number.parseInt(totalInstallmentsStr, 10);
    if (!Number.isInteger(totalInstallments) || totalInstallments < 1) {
      setError("Informe um total de parcelas válido.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      if (receivable) {
        const updatePayload = {
          cr6ca_name: name,
          cr6ca_debtor_name: debtorName,
          cr6ca_total_amount: totalAmount,
          cr6ca_total_installments: totalInstallments,
          cr6ca_first_due_date: toIsoDate(firstDueDate),
          ...(notes ? { cr6ca_notes: notes } : {}),
        };

        const updateResult = await Cr6ca_receivablesService.update(
          receivable.cr6ca_receivableid,
          updatePayload
        );

        if (!updateResult.success) {
          setError(
            getResultErrorMessage(
              updateResult.error?.message,
              "Erro ao salvar acordo a receber."
            )
          );
          return;
        }

        onSaved();
        onOpenChange(false);
        return;
      }

      const createPayload = {
        cr6ca_name: name,
        cr6ca_debtor_name: debtorName,
        cr6ca_total_amount: totalAmount,
        cr6ca_total_installments: totalInstallments,
        cr6ca_first_due_date: toIsoDate(firstDueDate),
        ...(notes ? { cr6ca_notes: notes } : {}),
      } as Parameters<typeof Cr6ca_receivablesService.create>[0];

      const agreementResult = await Cr6ca_receivablesService.create(createPayload);
      if (!agreementResult.success) {
        setError(
          getResultErrorMessage(
            agreementResult.error?.message,
            "Erro ao salvar acordo a receber."
          )
        );
        return;
      }

      const agreementId = agreementResult.data?.cr6ca_receivableid;
      if (!agreementId) {
        setError(
          "Acordo criado, mas não foi possível obter o identificador para gerar parcelas."
        );
        return;
      }

      const installments = buildReceivableInstallments({
        agreementId,
        firstDueDate,
        totalAmount,
        totalInstallments,
      });

      let createdInstallments = 0;
      for (const installment of installments) {
        const installmentPayload = {
          cr6ca_name: `${name} - Parcela ${installment.installmentNumber}/${installment.totalInstallments}`,
          cr6ca_amount: installment.amount,
          cr6ca_due_date: toIsoDate(installment.dueDate),
          cr6ca_installment_number: installment.installmentNumber,
          cr6ca_total_installments: installment.totalInstallments,
          "Cr6ca_ReceivableId@odata.bind": `/cr6ca_receivables(${agreementId})`,
        } as Parameters<typeof Cr6ca_receivableinstallmentsService.create>[0];

        const installmentResult =
          await Cr6ca_receivableinstallmentsService.create(installmentPayload);

        if (!installmentResult.success) {
          setError(
            `${getResultErrorMessage(
              installmentResult.error?.message,
              "Erro ao salvar parcelas."
            )} (${createdInstallments}/${installments.length} parcelas criadas.)`
          );
          return;
        }

        createdInstallments += 1;
      }

      onSaved();
      onOpenChange(false);
    } catch (submitError) {
      const message =
        submitError instanceof Error ? submitError.message : "Erro ao salvar.";
      setError(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>
            {receivable ? "Editar Acordo a Receber" : "Novo Acordo a Receber"}
          </DialogTitle>
        </DialogHeader>

        <form className="space-y-4 py-2" onSubmit={handleSubmit}>
          <div className="space-y-1">
            <Label htmlFor="rec-name">Descrição *</Label>
            <Input
              id="rec-name"
              name="name"
              defaultValue={defaults.name}
              placeholder="Ex: Venda de equipamento"
              disabled={saving}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="rec-debtor">Devedor *</Label>
            <Input
              id="rec-debtor"
              name="debtorName"
              defaultValue={defaults.debtorName}
              placeholder="Ex: Cliente ABC"
              disabled={saving}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="rec-total-amount">Valor total *</Label>
              <Input
                id="rec-total-amount"
                name="totalAmount"
                type="number"
                min="0"
                step="0.01"
                value={totalAmountStr}
                onChange={handleTotalAmountChange}
                placeholder="0,00"
                disabled={saving}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="rec-installment-amount">Valor da parcela</Label>
              <Input
                id="rec-installment-amount"
                name="installmentAmount"
                type="number"
                min="0"
                step="0.01"
                value={installmentAmountStr}
                onChange={handleInstallmentAmountChange}
                placeholder="0,00"
                disabled={saving}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="rec-total-installments">Total de parcelas *</Label>
            <Input
              id="rec-total-installments"
              name="totalInstallments"
              type="number"
              min="1"
              step="1"
              value={totalInstallmentsStr}
              onChange={handleTotalInstallmentsChange}
              disabled={saving}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="rec-first-due-date">Primeiro vencimento *</Label>
            <Input
              id="rec-first-due-date"
              name="firstDueDate"
              type="date"
              defaultValue={defaults.firstDueDate}
              disabled={saving}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="rec-notes">Notas</Label>
            <Textarea
              id="rec-notes"
              name="notes"
              defaultValue={defaults.notes}
              placeholder="Observações opcionais..."
              rows={3}
              disabled={saving}
            />
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleDialogOpenChange(false)}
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
