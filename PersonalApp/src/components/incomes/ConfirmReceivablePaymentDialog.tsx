import type { FormEvent } from "react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Cr6ca_incomesService } from "@/generated/services/Cr6ca_incomesService";
import { Cr6ca_receivableinstallmentsService } from "@/generated/services/Cr6ca_receivableinstallmentsService";
import {
  buildReceivableIncomePayload,
  getDefaultReceivablePaymentDateInputValue,
  isReceivableInstallmentConfirmed,
  normalizeReceivablePaymentDate,
  type ReceivablePaymentInputMode,
} from "@/lib/receivable-helpers";
import { formatBRL, formatDateBR } from "@/lib/utils";

interface ReceivableInstallmentContext {
  installmentId: string;
  debtorName: string;
  description: string;
  installmentNumber: number;
  totalInstallments: number;
  amount: number;
  dueDate: string;
  receivedDate?: string;
  incomeId?: string;
}

interface ConfirmedReceivablePayment {
  installmentId: string;
  incomeId: string;
  receivedDate: string;
}

interface ConfirmReceivablePaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  installment: ReceivableInstallmentContext | null;
  onConfirmed: (payment: ConfirmedReceivablePayment) => void;
  receiveInputMode?: ReceivablePaymentInputMode;
}

const INSTALLMENT_SELECT = [
  "cr6ca_receivableinstallmentid",
  "cr6ca_received_date",
  "cr6ca_income_id",
] as const;

function getErrorMessage(message: string | undefined, fallback: string): string {
  return message?.trim() ? message : fallback;
}

export function ConfirmReceivablePaymentDialog({
  open,
  onOpenChange,
  installment,
  onConfirmed,
  receiveInputMode = "datetime-local",
}: ConfirmReceivablePaymentDialogProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!installment) {
    return null;
  }
  const selectedInstallment = installment;

  const defaultReceiveDate = getDefaultReceivablePaymentDateInputValue(receiveInputMode);
  const formKey = `${selectedInstallment.installmentId}-${open ? "open" : "closed"}`;
  const receiveFieldId = "confirm-receivable-payment-date";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      isReceivableInstallmentConfirmed({
        receivedDate: selectedInstallment.receivedDate,
        incomeId: selectedInstallment.incomeId,
      })
    ) {
      setError("Esta parcela já foi confirmada anteriormente.");
      return;
    }

    const formData = new FormData(event.currentTarget);
    const rawReceiveDate = String(formData.get("receivedDate") ?? "");

    setSaving(true);
    setError(null);

    try {
      const normalizedReceiveDate = normalizeReceivablePaymentDate(
        rawReceiveDate,
        receiveInputMode
      );

      const installmentResult = await Cr6ca_receivableinstallmentsService.get(
        selectedInstallment.installmentId,
        { select: [...INSTALLMENT_SELECT] }
      );
      if (!installmentResult.success) {
        setError(
          getErrorMessage(
            installmentResult.error?.message,
            "Erro ao validar status atual da parcela."
          )
        );
        return;
      }

      const latestInstallment = installmentResult.data;
      if (!latestInstallment) {
        setError("Não foi possível localizar a parcela para confirmar o recebimento.");
        return;
      }

      if (
        isReceivableInstallmentConfirmed({
          receivedDate: latestInstallment.cr6ca_received_date,
          incomeId: latestInstallment.cr6ca_income_id,
        })
      ) {
        setError("Esta parcela já foi confirmada por outro processo.");
        return;
      }

      const incomePayload = buildReceivableIncomePayload({
        agreementName: selectedInstallment.description,
        debtorName: selectedInstallment.debtorName,
        installmentNumber: selectedInstallment.installmentNumber,
        totalInstallments: selectedInstallment.totalInstallments,
        amount: selectedInstallment.amount,
        receivedDate: normalizedReceiveDate,
      });
      const incomeResult = await Cr6ca_incomesService.create(
        incomePayload as Parameters<typeof Cr6ca_incomesService.create>[0]
      );
      if (!incomeResult.success) {
        setError(
          getErrorMessage(
            incomeResult.error?.message,
            "Erro ao criar receita realizada para a parcela."
          )
        );
        return;
      }

      const incomeId = incomeResult.data?.cr6ca_incomeid;
      if (!incomeId) {
        setError("Receita criada sem identificador. Operação cancelada.");
        return;
      }

      const updateResult = await Cr6ca_receivableinstallmentsService.update(
        selectedInstallment.installmentId,
        {
          cr6ca_received_date: normalizedReceiveDate,
          cr6ca_income_id: incomeId,
        }
      );

      if (!updateResult.success) {
        const updateError = getErrorMessage(
          updateResult.error?.message,
          "Erro ao atualizar parcela como recebida."
        );

        try {
          await Cr6ca_incomesService.delete(incomeId);
          setError(`${updateError} Receita criada foi revertida automaticamente.`);
        } catch (rollbackError) {
          const rollbackMessage =
            rollbackError instanceof Error
              ? rollbackError.message
              : "Falha ao reverter receita criada.";
          setError(`${updateError} ${rollbackMessage}`);
        }

        return;
      }

      onConfirmed({
        installmentId: selectedInstallment.installmentId,
        incomeId,
        receivedDate: normalizedReceiveDate,
      });
      onOpenChange(false);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Erro ao confirmar recebimento da parcela."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Confirmar recebimento da parcela</DialogTitle>
          <DialogDescription>
            Isso irá gerar uma receita realizada e vincular o registro nesta parcela.
          </DialogDescription>
        </DialogHeader>

        <form key={formKey} className="space-y-4" onSubmit={handleSubmit}>
          <div className="grid grid-cols-2 gap-3 rounded-md border p-3 text-sm">
            <div>
              <p className="text-muted-foreground">Devedor</p>
              <p className="font-medium">{selectedInstallment.debtorName}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Parcela</p>
              <p className="font-medium">
                {selectedInstallment.installmentNumber}/{selectedInstallment.totalInstallments}
              </p>
            </div>
            <div className="col-span-2">
              <p className="text-muted-foreground">Descrição</p>
              <p className="font-medium">{selectedInstallment.description}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Valor</p>
              <p className="font-medium">{formatBRL(selectedInstallment.amount)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Vencimento</p>
              <p className="font-medium">{formatDateBR(selectedInstallment.dueDate)}</p>
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor={receiveFieldId}>Data de recebimento *</Label>
            <Input
              id={receiveFieldId}
              name="receivedDate"
              type={receiveInputMode}
              defaultValue={defaultReceiveDate}
              required
              disabled={saving}
            />
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Confirmando..." : "Confirmar recebimento"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
