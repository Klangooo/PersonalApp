import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Cr6ca_incomesService } from "@/generated/services/Cr6ca_incomesService";
import { Cr6ca_receivableinstallmentsService } from "@/generated/services/Cr6ca_receivableinstallmentsService";
import { Cr6ca_receivablesService } from "@/generated/services/Cr6ca_receivablesService";
import { formatBRL, formatDateBR } from "@/lib/utils";

export interface DeleteReceivableContext {
  installmentId: string;
  incomeId?: string;
  agreementId: string;
  debtorName: string;
  description: string;
  installmentNumber: number;
  totalInstallments: number;
  amount: number;
  dueDate: string;
  /** All installments for the same agreement (to enable full agreement deletion) */
  agreementInstallments: Array<{ installmentId: string; incomeId?: string }>;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  context: DeleteReceivableContext | null;
  onDeleted: () => void;
}

export function DeleteReceivableDialog({ open, onOpenChange, context, onDeleted }: Props) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setError(null);
    onOpenChange(nextOpen);
  }

  async function deleteInstallment(installmentId: string, incomeId?: string) {
    if (incomeId) {
      await Cr6ca_incomesService.delete(incomeId);
    }
    await Cr6ca_receivableinstallmentsService.delete(installmentId);
  }

  async function handleDeleteInstallment() {
    if (!context) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteInstallment(context.installmentId, context.incomeId);
      onDeleted();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao excluir.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleDeleteAgreement() {
    if (!context) return;
    setDeleting(true);
    setError(null);
    try {
      for (const inst of context.agreementInstallments) {
        await deleteInstallment(inst.installmentId, inst.incomeId);
      }
      await Cr6ca_receivablesService.delete(context.agreementId);
      onDeleted();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao excluir.");
    } finally {
      setDeleting(false);
    }
  }

  if (!context) return null;

  const isMultiInstallment = context.agreementInstallments.length > 1;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            Excluir
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 py-1 text-sm">
          <p className="text-muted-foreground">
            Você está prestes a excluir a parcela{" "}
            <span className="font-medium text-foreground">
              {context.installmentNumber}/{context.totalInstallments}
            </span>{" "}
            de{" "}
            <span className="font-medium text-foreground">{context.debtorName}</span> —{" "}
            {context.description} ({formatBRL(context.amount)},{" "}
            {formatDateBR(context.dueDate)}).
          </p>

          {context.incomeId && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300">
              Esta parcela já foi confirmada. A receita vinculada também será excluída.
            </p>
          )}

          {isMultiInstallment && (
            <p className="text-muted-foreground">
              O acordo possui{" "}
              <span className="font-medium text-foreground">
                {context.agreementInstallments.length} parcelas
              </span>{" "}
              no total. Você pode excluir apenas esta parcela ou o acordo inteiro.
            </p>
          )}
        </div>

        {error && <p className="text-sm text-red-500">{error}</p>}

        <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={deleting}
            className="sm:mr-auto"
          >
            Cancelar
          </Button>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteInstallment}
              disabled={deleting}
            >
              {deleting ? "Excluindo..." : "Excluir parcela"}
            </Button>
            {isMultiInstallment && (
              <Button
                type="button"
                variant="destructive"
                onClick={handleDeleteAgreement}
                disabled={deleting}
                className="bg-red-800 hover:bg-red-900"
              >
                {deleting ? "Excluindo..." : "Excluir acordo completo"}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
