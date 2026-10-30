import { useMemo, useState } from "react";
import { Info, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  getReceivableInstallmentStatus,
  type ReceivableInstallment,
} from "@/lib/receivable-helpers";
import { formatBRL, formatDateBR } from "@/lib/utils";

export type ReceivableInstallmentRow = ReceivableInstallment & {
  debtorName: string;
  description: string;
  notes?: string;
};

interface ReceivablesTableProps<TRow extends ReceivableInstallmentRow = ReceivableInstallmentRow> {
  installments: readonly TRow[];
  loading?: boolean;
  referenceDate?: string | Date;
  onCreateFirstAgreement?: () => void;
  onConfirmInstallment?: (installment: TRow) => void;
  isInstallmentConfirmable?: (installment: TRow) => boolean;
  onEditInstallment?: (installment: TRow) => void;
  onDeleteInstallment?: (installment: TRow) => void;
}

type StatusView = {
  label: string;
  className: string;
};

function toDateKey(value: string | Date): string {
  if (value instanceof Date) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(
      value.getDate()
    ).padStart(2, "0")}`;
  }
  return value.includes("T") ? value.slice(0, 10) : value;
}

function getStatusView(
  installment: Pick<ReceivableInstallment, "dueDate" | "receivedDate">,
  referenceDate: string | Date
): StatusView {
  const status = getReceivableInstallmentStatus(installment, referenceDate);
  if (status === "received") {
    return {
      label: "Recebida",
      className:
        "border-transparent bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
    };
  }
  if (status === "overdue") {
    return {
      label: "Vencida",
      className:
        "border-transparent bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
    };
  }

  const dueDateKey = toDateKey(installment.dueDate);
  const referenceDateKey = toDateKey(referenceDate);

  if (dueDateKey > referenceDateKey) {
    return {
      label: "A vencer",
      className:
        "border-transparent bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
    };
  }

  return { label: "Pendente", className: "border-transparent bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" };
}

export function ReceivablesTable<TRow extends ReceivableInstallmentRow>({
  installments,
  loading = false,
  referenceDate = new Date(),
  onCreateFirstAgreement,
  onConfirmInstallment,
  isInstallmentConfirmable,
  onEditInstallment,
  onDeleteInstallment,
}: ReceivablesTableProps<TRow>) {
  const [query, setQuery] = useState("");
  const showActions = Boolean(onConfirmInstallment || onEditInstallment || onDeleteInstallment);

  const filteredInstallments = useMemo(() => {
    const text = query.trim().toLowerCase();
    const sorted = [...installments].sort((a, b) => {
      const byDueDate = toDateKey(a.dueDate).localeCompare(toDateKey(b.dueDate));
      if (byDueDate !== 0) return byDueDate;
      return a.installmentNumber - b.installmentNumber;
    });

    if (!text) return sorted;
    return sorted.filter((installment) =>
      `${installment.debtorName} ${installment.description}`.toLowerCase().includes(text)
    );
  }, [installments, query]);

  const showBaseEmptyState = !loading && installments.length === 0;
  const showFilterEmptyState =
    !loading && installments.length > 0 && filteredInstallments.length === 0;

  return (
    <Card>
      <CardContent className="space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Acompanhe status de cobrança e recebimento por parcela.
          </p>
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filtrar por devedor ou descrição"
            className="w-full sm:w-80"
          />
        </div>

        <div className="hidden lg:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Devedor</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead>Parcela</TableHead>
                <TableHead>Vencimento</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead>Status</TableHead>
                {showActions && <TableHead className="text-right">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell
                    colSpan={showActions ? 7 : 6}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Carregando parcelas...
                  </TableCell>
                </TableRow>
              ) : showBaseEmptyState ? (
                <TableRow>
                  <TableCell
                    colSpan={showActions ? 7 : 6}
                    className="py-10 text-center text-muted-foreground"
                  >
                    <div className="space-y-2">
                      <p className="font-medium text-foreground">
                        Nenhum acordo cadastrado ainda.
                      </p>
                      <p className="text-sm">
                        Crie seu primeiro acordo a receber para começar o controle operacional das
                        parcelas.
                      </p>
                      {onCreateFirstAgreement && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-1"
                          onClick={onCreateFirstAgreement}
                        >
                          Criar primeiro acordo
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : showFilterEmptyState ? (
                <TableRow>
                  <TableCell
                    colSpan={showActions ? 7 : 6}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Nenhuma parcela encontrada para o filtro informado.
                  </TableCell>
                </TableRow>
              ) : (
                filteredInstallments.map((installment) => {
                  const status = getStatusView(installment, referenceDate);
                  const canConfirm = isInstallmentConfirmable
                    ? isInstallmentConfirmable(installment)
                    : !installment.receivedDate;
                  return (
                    <TableRow
                      key={`${installment.agreementId}-${installment.installmentNumber}-${installment.totalInstallments}`}
                    >
                      <TableCell className="font-medium">{installment.debtorName}</TableCell>
                      <TableCell>
                        <span className="flex items-center gap-1">
                          {installment.description}
                          {installment.notes && (
                            <TooltipProvider delayDuration={200}>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Info className="h-3.5 w-3.5 shrink-0 text-muted-foreground cursor-default" />
                                </TooltipTrigger>
                                <TooltipContent className="max-w-xs whitespace-pre-wrap">
                                  {installment.notes}
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                        </span>
                      </TableCell>
                      <TableCell>
                        {installment.installmentNumber}/{installment.totalInstallments}
                      </TableCell>
                      <TableCell>{formatDateBR(installment.dueDate)}</TableCell>
                      <TableCell className="text-right font-medium">
                        {formatBRL(installment.amount)}
                      </TableCell>
                      <TableCell>
                        <Badge className={status.className}>{status.label}</Badge>
                      </TableCell>
                      {showActions && (
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            {canConfirm && onConfirmInstallment && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => onConfirmInstallment(installment)}
                              >
                                Confirmar
                              </Button>
                            )}
                            {onEditInstallment && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                title="Editar parcela"
                                aria-label="Editar parcela"
                                onClick={() => onEditInstallment(installment)}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {onDeleteInstallment && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:text-destructive"
                                title="Excluir"
                                aria-label="Excluir parcela"
                                onClick={() => onDeleteInstallment(installment)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        <div className="space-y-3 lg:hidden">
          {loading ? (
            <p className="py-8 text-center text-muted-foreground">Carregando parcelas...</p>
          ) : showBaseEmptyState ? (
            <div className="space-y-2 py-6 text-center text-muted-foreground">
              <p className="font-medium text-foreground">Nenhum acordo cadastrado ainda.</p>
              <p className="text-sm">
                Crie seu primeiro acordo a receber para começar o controle operacional das
                parcelas.
              </p>
              {onCreateFirstAgreement && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-1 min-h-11"
                  onClick={onCreateFirstAgreement}
                >
                  Criar primeiro acordo
                </Button>
              )}
            </div>
          ) : showFilterEmptyState ? (
            <p className="py-8 text-center text-muted-foreground">
              Nenhuma parcela encontrada para o filtro informado.
            </p>
          ) : (
            filteredInstallments.map((installment) => {
              const status = getStatusView(installment, referenceDate);
              const canConfirm = isInstallmentConfirmable
                ? isInstallmentConfirmable(installment)
                : !installment.receivedDate;
              return (
                <Card
                  key={`${installment.agreementId}-${installment.installmentNumber}-${installment.totalInstallments}`}
                >
                  <CardContent className="min-w-0 space-y-4 p-4">
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <h3 className="break-words font-semibold">{installment.debtorName}</h3>
                        <p className="break-words text-sm text-muted-foreground">
                          {installment.description}
                        </p>
                      </div>
                      <Badge className={`shrink-0 ${status.className}`}>{status.label}</Badge>
                    </div>

                    {installment.notes && (
                      <p className="break-words text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">Observações: </span>
                        {installment.notes}
                      </p>
                    )}

                    <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-3 text-sm">
                      <div className="min-w-0">
                        <dt className="text-muted-foreground">Parcela</dt>
                        <dd className="break-words font-medium">
                          {installment.installmentNumber}/{installment.totalInstallments}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-muted-foreground">Vencimento</dt>
                        <dd className="break-words font-medium">
                          {formatDateBR(installment.dueDate)}
                        </dd>
                      </div>
                      <div className="col-span-2 min-w-0">
                        <dt className="text-muted-foreground">Valor</dt>
                        <dd className="break-words text-lg font-semibold">
                          {formatBRL(installment.amount)}
                        </dd>
                      </div>
                    </dl>

                    {showActions && (
                      <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                        {canConfirm && onConfirmInstallment && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="min-h-11"
                            onClick={() => onConfirmInstallment(installment)}
                          >
                            Confirmar
                          </Button>
                        )}
                        {onEditInstallment && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-11 w-11"
                            aria-label={`Editar parcela ${installment.installmentNumber} de ${installment.debtorName}`}
                            onClick={() => onEditInstallment(installment)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        )}
                        {onDeleteInstallment && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-11 w-11 text-destructive hover:text-destructive"
                            aria-label={`Excluir parcela ${installment.installmentNumber} de ${installment.debtorName}`}
                            onClick={() => onDeleteInstallment(installment)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}
