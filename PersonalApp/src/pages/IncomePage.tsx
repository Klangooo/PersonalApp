import { useEffect, useState } from "react";
import { Pencil, Repeat, Trash2 } from "lucide-react";
import { ConfirmReceivablePaymentDialog } from "@/components/incomes/ConfirmReceivablePaymentDialog";
import { DeleteReceivableDialog, type DeleteReceivableContext } from "@/components/incomes/DeleteReceivableDialog";
import { EditReceivableInstallmentDialog, type EditInstallmentContext } from "@/components/incomes/EditReceivableInstallmentDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { IncomeFormDialog } from "@/components/incomes/IncomeFormDialog";
import { ReceivableFormDialog } from "@/components/incomes/ReceivableFormDialog";
import { ReceivablesSummaryCards } from "@/components/incomes/ReceivablesSummaryCards";
import {
  type ReceivableInstallmentRow,
  ReceivablesTable,
} from "@/components/incomes/ReceivablesTable";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Cr6ca_incomes } from "@/generated/models/Cr6ca_incomesModel";
import type { Cr6ca_receivables } from "@/generated/models/Cr6ca_receivablesModel";
import { Cr6ca_incomesService } from "@/generated/services/Cr6ca_incomesService";
import { Cr6ca_receivableinstallmentsService } from "@/generated/services/Cr6ca_receivableinstallmentsService";
import { Cr6ca_receivablesService } from "@/generated/services/Cr6ca_receivablesService";
import { getSetting } from "@/lib/appsettings";
import { buildIncomeMonthFilter, IncomeType, typeLabel } from "@/lib/income-helpers";
import {
  isReceivableInstallmentConfirmed,
  RECEIVABLE_INCOME_SOURCE,
} from "@/lib/receivable-helpers";
import { formatBRL, formatDateBR, monthKey } from "@/lib/utils";

const INCOME_SELECT = [
  "cr6ca_incomeid",
  "cr6ca_name",
  "cr6ca_amount",
  "cr6ca_income_date",
  "cr6ca_income_type",
  "cr6ca_source",
  "cr6ca_is_recurring",
  "cr6ca_day_of_month",
  "cr6ca_notes",
];

const RECEIVABLE_AGREEMENT_SELECT = [
  "cr6ca_receivableid",
  "cr6ca_name",
  "cr6ca_debtor_name",
  "cr6ca_notes",
] as const;

const RECEIVABLE_INSTALLMENT_SELECT = [
  "cr6ca_receivableinstallmentid",
  "_cr6ca_receivableid_value",
  "cr6ca_installment_number",
  "cr6ca_total_installments",
  "cr6ca_amount",
  "cr6ca_due_date",
  "cr6ca_received_date",
  "cr6ca_income_id",
] as const;

type ReceivableInstallmentListRow = ReceivableInstallmentRow & {
  installmentId: string;
  incomeId?: string;
};

interface ReceivableConfirmContext {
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

export default function IncomePage() {
  const [incomes, setIncomes] = useState<Cr6ca_incomes[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Filters
  const [filterMonth, setFilterMonth] = useState<string>(monthKey(new Date()));
  const [filterType, setFilterType] = useState<string>("all");

  // Dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<Cr6ca_incomes | null>(null);
  const [receivableDialogOpen, setReceivableDialogOpen] = useState(false);
  const [editingReceivable, setEditingReceivable] = useState<Cr6ca_receivables | null>(
    null
  );
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [confirmingInstallment, setConfirmingInstallment] =
    useState<ReceivableConfirmContext | null>(null);

  const [editInstallmentOpen, setEditInstallmentOpen] = useState(false);
  const [editingInstallment, setEditingInstallment] = useState<EditInstallmentContext | null>(null);

  const [deleteReceivableOpen, setDeleteReceivableOpen] = useState(false);
  const [deletingReceivable, setDeletingReceivable] = useState<DeleteReceivableContext | null>(null);

  const [receivableInstallments, setReceivableInstallments] = useState<
    ReceivableInstallmentListRow[]
  >([]);
  const [receivablesLoading, setReceivablesLoading] = useState(true);
  const [receivablesError, setReceivablesError] = useState<string | null>(null);
  const [receivablesRefreshKey, setReceivablesRefreshKey] = useState(0);

  // Salary default (for KPI card)
  const [defaultSalary, setDefaultSalary] = useState<string | null>(null);

  useEffect(() => {
    getSetting("default_salary").then(setDefaultSalary);
  }, []);

  useEffect(() => {
    async function loadIncomes() {
      setLoading(true);
      setError(null);

      let filter = buildIncomeMonthFilter(filterMonth);
      if (filterType !== "all") filter += ` and cr6ca_income_type eq ${filterType}`;

      const res = await Cr6ca_incomesService.getAll({
        filter,
        select: INCOME_SELECT,
        orderBy: ["cr6ca_income_date desc"],
      });

      if (res.success) {
        setIncomes(res.data);
      } else {
        setError(res.error?.message ?? "Erro ao carregar receitas.");
      }
      setLoading(false);
    }
    loadIncomes();
  }, [filterMonth, filterType, refreshKey]);

  useEffect(() => {
    async function loadReceivables() {
      setReceivablesLoading(true);
      setReceivablesError(null);

      const [agreementsRes, installmentsRes] = await Promise.all([
        Cr6ca_receivablesService.getAll({
          select: [...RECEIVABLE_AGREEMENT_SELECT],
        }),
        Cr6ca_receivableinstallmentsService.getAll({
          select: [...RECEIVABLE_INSTALLMENT_SELECT],
        }),
      ]);

      if (!agreementsRes.success) {
        setReceivablesError(agreementsRes.error?.message ?? "Erro ao carregar acordos.");
        setReceivablesLoading(false);
        return;
      }

      if (!installmentsRes.success) {
        setReceivablesError(installmentsRes.error?.message ?? "Erro ao carregar parcelas.");
        setReceivablesLoading(false);
        return;
      }

      const agreementsById = new Map(
        agreementsRes.data.map((agreement) => [agreement.cr6ca_receivableid, agreement] as const)
      );

      const rows: ReceivableInstallmentListRow[] = installmentsRes.data.map((installment) => {
        const agreementId =
          installment._cr6ca_receivableid_value ?? installment.cr6ca_receivableinstallmentid;
        const agreement = agreementsById.get(agreementId);

        return {
          installmentId: installment.cr6ca_receivableinstallmentid,
          agreementId,
          installmentNumber: installment.cr6ca_installment_number ?? 0,
          totalInstallments: installment.cr6ca_total_installments ?? 0,
          amount: installment.cr6ca_amount ?? 0,
          dueDate: installment.cr6ca_due_date ?? "",
          receivedDate: installment.cr6ca_received_date,
          incomeId: installment.cr6ca_income_id,
          debtorName: agreement?.cr6ca_debtor_name ?? "—",
          description: agreement?.cr6ca_name ?? "Acordo sem descrição",
          notes: agreement?.cr6ca_notes,
        };
      });

      setReceivableInstallments(rows);
      setReceivablesLoading(false);
    }

    loadReceivables();
  }, [receivablesRefreshKey]);

  // KPI
  const total = incomes.reduce((acc, i) => acc + (i.cr6ca_amount ?? 0), 0);
  const count = incomes.length;

  function handleNew() {
    setEditingIncome(null);
    setDialogOpen(true);
  }

  function handleEdit(income: Cr6ca_incomes) {
    setEditingIncome(income);
    setDialogOpen(true);
  }

  async function handleDelete(income: Cr6ca_incomes) {
    if (!window.confirm(`Excluir "${income.cr6ca_name}"?`)) return;
    await Cr6ca_incomesService.delete(income.cr6ca_incomeid);
    setRefreshKey((k) => k + 1);
  }

  async function handleLancarSalario() {
    const salary = await getSetting("default_salary");
    const day = await getSetting("default_salary_day");

    if (!salary || !day) {
      alert("Configure o salário padrão em Configurações");
      return;
    }

    // Check if salary for current month already exists
    const now = new Date();
    const currentMonthKey = monthKey(now);
    const monthFilter = buildIncomeMonthFilter(currentMonthKey);
    const checkRes = await Cr6ca_incomesService.getAll({
      filter: `${monthFilter} and cr6ca_income_type eq ${IncomeType.Salario}`,
      select: ["cr6ca_incomeid"],
    });

    if (checkRes.success && checkRes.data.length > 0) {
      alert("Salário deste mês já lançado");
      return;
    }

    const dayNum = parseInt(day, 10);
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const incomeDate = `${year}-${String(month).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}T00:00:00Z`;
    const label = `${String(month).padStart(2, "0")}/${year}`;

    const res = await Cr6ca_incomesService.create({
      cr6ca_name: `Salário ${label}`,
      cr6ca_amount: parseFloat(salary),
      cr6ca_income_date: incomeDate,
      cr6ca_income_type: IncomeType.Salario,
      cr6ca_is_recurring: true,
      cr6ca_day_of_month: dayNum,
    } as Parameters<typeof Cr6ca_incomesService.create>[0]);

    if (res.success) {
      setRefreshKey((k) => k + 1);
    } else {
      alert(res.error?.message ?? "Erro ao lançar salário.");
    }
  }

  function handleNewReceivableAgreement() {
    setEditingReceivable(null);
    setReceivableDialogOpen(true);
  }

  function handleEditInstallment(installment: ReceivableInstallmentListRow) {
    setEditingInstallment({
      installmentId: installment.installmentId,
      installmentNumber: installment.installmentNumber,
      totalInstallments: installment.totalInstallments,
      amount: installment.amount,
      dueDate: installment.dueDate,
      debtorName: installment.debtorName,
      description: installment.description,
    });
    setEditInstallmentOpen(true);
  }

  function handleDeleteInstallment(installment: ReceivableInstallmentListRow) {
    const agreementInstallments = receivableInstallments
      .filter((row) => row.agreementId === installment.agreementId)
      .map((row) => ({ installmentId: row.installmentId, incomeId: row.incomeId }));

    setDeletingReceivable({
      installmentId: installment.installmentId,
      incomeId: installment.incomeId,
      agreementId: installment.agreementId,
      debtorName: installment.debtorName,
      description: installment.description,
      installmentNumber: installment.installmentNumber,
      totalInstallments: installment.totalInstallments,
      amount: installment.amount,
      dueDate: installment.dueDate,
      agreementInstallments,
    });
    setDeleteReceivableOpen(true);
  }

  function handleOpenConfirmInstallment(installment: ReceivableInstallmentListRow) {
    const alreadyConfirmed = isReceivableInstallmentConfirmed({
      receivedDate: installment.receivedDate,
      incomeId: installment.incomeId,
    });
    if (alreadyConfirmed) {
      return;
    }

    setConfirmingInstallment({
      installmentId: installment.installmentId,
      debtorName: installment.debtorName,
      description: installment.description,
      installmentNumber: installment.installmentNumber,
      totalInstallments: installment.totalInstallments,
      amount: installment.amount,
      dueDate: installment.dueDate,
      receivedDate: installment.receivedDate,
      incomeId: installment.incomeId,
    });
    setConfirmDialogOpen(true);
  }

  function handleReceivableSaved() {
    setReceivablesRefreshKey((k) => k + 1);
    setRefreshKey((k) => k + 1);
  }

  function handleInstallmentConfirmed() {
    setReceivablesRefreshKey((k) => k + 1);
    setRefreshKey((k) => k + 1);
    setConfirmingInstallment(null);
  }

  function handleConfirmDialogOpenChange(open: boolean) {
    setConfirmDialogOpen(open);
    if (!open) {
      setConfirmingInstallment(null);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Receitas</h1>

      <Tabs defaultValue="receitas" className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 sm:w-fit">
          <TabsTrigger value="receitas">Receitas</TabsTrigger>
          <TabsTrigger value="a-receber">A Receber</TabsTrigger>
        </TabsList>

        <TabsContent value="receitas" className="space-y-6">
          {/* Header */}
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button className="w-full sm:w-auto" variant="outline" onClick={handleLancarSalario}>
                Lançar salário do mês
              </Button>
              <Button className="w-full sm:w-auto" onClick={handleNew}>Nova Receita</Button>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Total no mês
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{formatBRL(total)}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Quantidade de receitas no mês
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{count}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Salário fixo configurado
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">
                  {defaultSalary ? formatBRL(parseFloat(defaultSalary)) : "—"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Filters */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              type="month"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="w-full sm:w-44"
            />

            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-full sm:w-40">
                <SelectValue placeholder="Todos os tipos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                <SelectItem value={String(IncomeType.Salario)}>Salário</SelectItem>
                <SelectItem value={String(IncomeType.Provento)}>Provento</SelectItem>
                <SelectItem value={String(IncomeType.Outro)}>Outro</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}

          {/* Desktop table */}
          <div className="hidden lg:block">
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data</TableHead>
                      <TableHead>Descrição</TableHead>
                      <TableHead>Fonte</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Recorrente</TableHead>
                      <TableHead className="text-right">Valor</TableHead>
                      <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="py-8 text-center text-muted-foreground"
                        >
                          Carregando...
                        </TableCell>
                      </TableRow>
                    ) : incomes.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="py-8 text-center text-muted-foreground"
                        >
                          Sem receitas para este filtro.
                        </TableCell>
                      </TableRow>
                    ) : (
                      incomes.map((income) => (
                        <TableRow key={income.cr6ca_incomeid}>
                          <TableCell>
                            {income.cr6ca_income_date ? formatDateBR(income.cr6ca_income_date) : "—"}
                          </TableCell>

                          <TableCell>{income.cr6ca_name ?? "—"}</TableCell>

                          <TableCell className="text-muted-foreground">
                            {income.cr6ca_source === RECEIVABLE_INCOME_SOURCE ? (
                              <Badge variant="secondary">{RECEIVABLE_INCOME_SOURCE}</Badge>
                            ) : (
                              income.cr6ca_source ?? "—"
                            )}
                          </TableCell>

                          <TableCell>
                            <Badge variant="outline">{typeLabel(income.cr6ca_income_type)}</Badge>
                          </TableCell>

                          <TableCell>
                            {income.cr6ca_is_recurring ? (
                              <Repeat className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>

                          <TableCell className="text-right font-medium">
                            {formatBRL(income.cr6ca_amount ?? 0)}
                          </TableCell>

                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Editar ${income.cr6ca_name ?? "receita"}`}
                                onClick={() => handleEdit(income)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Excluir ${income.cr6ca_name ?? "receita"}`}
                                onClick={() => handleDelete(income)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>

          {/* Mobile income cards */}
          <div className="space-y-3 lg:hidden">
            {loading ? (
              <p className="py-8 text-center text-muted-foreground">Carregando...</p>
            ) : incomes.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">
                Sem receitas para este filtro.
              </p>
            ) : (
              incomes.map((income) => (
                <Card key={income.cr6ca_incomeid}>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm text-muted-foreground">
                          {income.cr6ca_income_date ? formatDateBR(income.cr6ca_income_date) : "—"}
                        </p>
                        <p className="break-words font-medium">{income.cr6ca_name ?? "—"}</p>
                      </div>
                      <p className="shrink-0 text-right font-semibold">
                        {formatBRL(income.cr6ca_amount ?? 0)}
                      </p>
                    </div>

                    <div className="flex min-w-0 flex-col gap-2 text-sm sm:flex-row sm:flex-wrap sm:items-center">
                      <div className="min-w-0 break-words">
                        <span className="text-muted-foreground">Fonte: </span>
                        {income.cr6ca_source === RECEIVABLE_INCOME_SOURCE ? (
                          <Badge className="max-w-full whitespace-normal break-words" variant="secondary">
                            {RECEIVABLE_INCOME_SOURCE}
                          </Badge>
                        ) : (
                          income.cr6ca_source ?? "—"
                        )}
                      </div>
                      <Badge className="w-fit max-w-full whitespace-normal break-words" variant="outline">
                        {typeLabel(income.cr6ca_income_type)}
                      </Badge>
                      <span className="flex items-center gap-1 text-muted-foreground">
                        {income.cr6ca_is_recurring && <Repeat className="h-4 w-4 shrink-0" />}
                        {income.cr6ca_is_recurring ? "Recorrente" : "Não recorrente"}
                      </span>
                    </div>

                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Editar ${income.cr6ca_name ?? "receita"}`}
                        onClick={() => handleEdit(income)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Excluir ${income.cr6ca_name ?? "receita"}`}
                        onClick={() => handleDelete(income)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="a-receber" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Cadastre acordos, acompanhe parcelas e confirme recebimentos.
            </p>
            <Button onClick={handleNewReceivableAgreement}>Novo acordo</Button>
          </div>

          {receivablesError && <p className="text-sm text-red-500">{receivablesError}</p>}

          <ReceivablesSummaryCards installments={receivableInstallments} />
          <ReceivablesTable
            installments={receivableInstallments}
            loading={receivablesLoading}
            onCreateFirstAgreement={handleNewReceivableAgreement}
            onConfirmInstallment={handleOpenConfirmInstallment}
            isInstallmentConfirmable={(installment) =>
              !isReceivableInstallmentConfirmed({
                receivedDate: installment.receivedDate,
                incomeId: installment.incomeId,
              })
            }
            onEditInstallment={handleEditInstallment}
            onDeleteInstallment={handleDeleteInstallment}
          />
        </TabsContent>
      </Tabs>

      <IncomeFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        income={editingIncome}
        onSaved={() => setRefreshKey((k) => k + 1)}
      />

      <ReceivableFormDialog
        open={receivableDialogOpen}
        onOpenChange={setReceivableDialogOpen}
        receivable={editingReceivable}
        onSaved={handleReceivableSaved}
      />

      <ConfirmReceivablePaymentDialog
        open={confirmDialogOpen}
        onOpenChange={handleConfirmDialogOpenChange}
        installment={confirmingInstallment}
        onConfirmed={handleInstallmentConfirmed}
      />

      <EditReceivableInstallmentDialog
        open={editInstallmentOpen}
        onOpenChange={setEditInstallmentOpen}
        installment={editingInstallment}
        onSaved={() => setReceivablesRefreshKey((k) => k + 1)}
      />

      <DeleteReceivableDialog
        open={deleteReceivableOpen}
        onOpenChange={setDeleteReceivableOpen}
        context={deletingReceivable}
        onDeleted={() => setReceivablesRefreshKey((k) => k + 1)}
      />
    </div>
  );
}
