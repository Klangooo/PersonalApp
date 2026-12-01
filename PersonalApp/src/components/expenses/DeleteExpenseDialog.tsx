import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import { Cr6ca_expensesService } from "@/generated/services/Cr6ca_expensesService";
import { ExpenseType } from "@/lib/expense-helpers";
import { withExpenseSeriesEditLock, type ExpenseSeriesService } from "@/lib/expense-series-operations";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expense: Cr6ca_expenses | null;
  onDeleted: () => void;
}

export function DeleteExpenseDialog({
  open,
  onOpenChange,
  expense,
  onDeleted,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!expense) return null;

  const hasGroup = !!expense.cr6ca_group_id;

  async function deleteInstallments(includeFuture: boolean) {
    if (!expense?.cr6ca_group_id || busy) return;
    setBusy(true);
    setError(null);
    try {
      await withExpenseSeriesEditLock(
        expense.cr6ca_group_id,
        expense.cr6ca_expenseid,
        expense.cr6ca_total_installments ?? 0,
        expense.cr6ca_installment_number ?? 0,
        async (service: ExpenseSeriesService, series) => {
          const targets = series.filter(item => includeFuture
            ? !!item.cr6ca_expense_date && !!expense.cr6ca_expense_date &&
              item.cr6ca_expense_date >= expense.cr6ca_expense_date
            : item.cr6ca_expenseid === expense.cr6ca_expenseid);
          const results = await Promise.allSettled(targets.map(item => service.delete(item.cr6ca_expenseid)));
          const failed = results.find(result => result.status === "rejected");
          if (failed?.status === "rejected") {
            throw new Error(failed.reason instanceof Error ? failed.reason.message : "Erro ao excluir parcelas.");
          }
        },
      );
      onDeleted();
      onOpenChange(false);
    } catch (cause) {
      onDeleted();
      setError(cause instanceof Error ? cause.message : "Erro ao excluir parcelas.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteOne() {
    if (!expense) return;
    if (hasGroup && expense.cr6ca_expense_type === ExpenseType.Parcelada) {
      await deleteInstallments(false);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await Cr6ca_expensesService.delete(expense.cr6ca_expenseid);
      onDeleted();
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao excluir.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteThisAndFuture() {
    if (!expense || !expense.cr6ca_group_id || !expense.cr6ca_expense_date) return;
    if (expense.cr6ca_expense_type === ExpenseType.Parcelada) {
      await deleteInstallments(true);
      return;
    }
    setBusy(true);
    setError(null);

    const dateFilter = expense.cr6ca_expense_date;
    const filter =
      `statecode eq 0 and cr6ca_group_id eq '${expense.cr6ca_group_id}' ` +
      `and cr6ca_expense_date ge ${dateFilter}`;

    const list = await Cr6ca_expensesService.getAll({
      filter,
      select: ["cr6ca_expenseid"],
    });

    if (!list.success) {
      setError(list.error?.message ?? "Erro ao buscar registros.");
      setBusy(false);
      return;
    }

    try {
      await Promise.all(
        list.data.map((e) => Cr6ca_expensesService.delete(e.cr6ca_expenseid))
      );
      onDeleted();
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao excluir em lote.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Excluir despesa</DialogTitle>
        </DialogHeader>

        <div className="space-y-2 py-2 text-sm">
          <p>
            Você está excluindo: <strong>{expense.cr6ca_name ?? "—"}</strong>
          </p>
          {hasGroup ? (
            <p className="text-muted-foreground">
              Esta despesa faz parte de uma série recorrente. Escolha como deseja excluir.
            </p>
          ) : (
            <p className="text-muted-foreground">Esta ação não pode ser desfeita.</p>
          )}
          {error && <p className="text-sm text-red-500">{error}</p>}
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={busy}
          >
            Cancelar
          </Button>
          {hasGroup ? (
            <>
              <Button variant="secondary" onClick={deleteOne} disabled={busy}>
                Excluir só esta
              </Button>
              <Button
                variant="destructive"
                onClick={deleteThisAndFuture}
                disabled={busy}
              >
                Excluir esta e futuras
              </Button>
            </>
          ) : (
            <Button variant="destructive" onClick={deleteOne} disabled={busy}>
              Excluir
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
