import { useEffect, useState } from "react";
import { Pencil, Repeat, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import type { Cr6ca_incomes } from "@/generated/models/Cr6ca_incomesModel";
import { Cr6ca_incomesService } from "@/generated/services/Cr6ca_incomesService";
import { getSetting } from "@/lib/appsettings";
import { buildIncomeMonthFilter, IncomeType, typeLabel } from "@/lib/income-helpers";
import { formatBRL, formatDateBR, monthKey } from "@/lib/utils";
import { IncomeFormDialog } from "@/components/incomes/IncomeFormDialog";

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
    } as any);

    if (res.success) {
      setRefreshKey((k) => k + 1);
    } else {
      alert(res.error?.message ?? "Erro ao lançar salário.");
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Receitas</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleLancarSalario}>
            Lançar salário do mês
          </Button>
          <Button onClick={handleNew}>Nova Receita</Button>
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
      <div className="flex flex-wrap gap-3">
        <Input
          type="month"
          value={filterMonth}
          onChange={(e) => setFilterMonth(e.target.value)}
          className="w-44"
        />

        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-40">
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

      {/* Table */}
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
                      {income.cr6ca_income_date
                        ? formatDateBR(income.cr6ca_income_date)
                        : "—"}
                    </TableCell>

                    <TableCell>{income.cr6ca_name ?? "—"}</TableCell>

                    <TableCell className="text-muted-foreground">
                      {income.cr6ca_source ?? "—"}
                    </TableCell>

                    <TableCell>
                      <Badge variant="outline">
                        {typeLabel(income.cr6ca_income_type)}
                      </Badge>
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
                          onClick={() => handleEdit(income)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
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

      <IncomeFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        income={editingIncome}
        onSaved={() => setRefreshKey((k) => k + 1)}
      />
    </div>
  );
}
