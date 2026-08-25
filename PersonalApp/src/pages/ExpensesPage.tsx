import { useEffect, useState } from "react";
import { Pencil, Trash2, Upload } from "lucide-react";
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
import type { Cr6ca_categories } from "@/generated/models/Cr6ca_categoriesModel";
import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import { Cr6ca_categoriesService } from "@/generated/services/Cr6ca_categoriesService";
import { Cr6ca_expensesService } from "@/generated/services/Cr6ca_expensesService";
import { DynamicIcon } from "@/lib/icon";
import { formatBRL, formatDateBR } from "@/lib/utils";
import {
  buildMonthFilter,
  expenseMonthKey,
  ExpenseType,
  resolveExpenseDisplayDate,
  topCategoryByExpense,
  totalInstallmentsAmount,
  typeLabel,
} from "@/lib/expense-helpers";
import { ExpenseFormDialog } from "@/components/expenses/ExpenseFormDialog";
import { DeleteExpenseDialog } from "@/components/expenses/DeleteExpenseDialog";
import { ImportExpensesDialog } from "@/components/expenses/ImportExpensesDialog";

const EXPENSE_SELECT = [
  "cr6ca_expenseid",
  "cr6ca_name",
  "cr6ca_amount",
  "cr6ca_expense_date",
  "cr6ca_expense_type",
  "cr6ca_installment_number",
  "cr6ca_total_installments",
  "cr6ca_notes",
  "cr6ca_group_id",
  "_cr6ca_category_value",
];

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Cr6ca_expenses[]>([]);
  const [categories, setCategories] = useState<Cr6ca_categories[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Filters
  const [filterMonth, setFilterMonth] = useState<string>(expenseMonthKey(new Date()));
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");

  // Dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Cr6ca_expenses | null>(
    null
  );
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingExpense, setDeletingExpense] = useState<Cr6ca_expenses | null>(
    null
  );
  const [importDialogOpen, setImportDialogOpen] = useState(false);

  // Category lookup map for table display
  const categoryMap = new Map(categories.map((c) => [c.cr6ca_categoryid, c]));

  // Load expense categories (Despesa = 100000000) once
  useEffect(() => {
    async function loadCategories() {
      const res = await Cr6ca_categoriesService.getAll({
        filter: "statecode eq 0 and cr6ca_type eq 100000000",
        select: ["cr6ca_categoryid", "cr6ca_name", "cr6ca_color", "cr6ca_icon"],
        orderBy: ["cr6ca_name asc"],
      });
      if (res.success) setCategories(res.data);
    }
    loadCategories();
  }, []);

  // Load expenses whenever filters or refreshKey change
  useEffect(() => {
    async function loadExpenses() {
      setLoading(true);
      setError(null);

      let filter = buildMonthFilter(filterMonth);
      if (filterCategory !== "all")
        filter += ` and _cr6ca_category_value eq ${filterCategory}`;
      if (filterType !== "all")
        filter += ` and cr6ca_expense_type eq ${filterType}`;

      const res = await Cr6ca_expensesService.getAll({
        filter,
        select: EXPENSE_SELECT,
        orderBy: ["cr6ca_expense_date desc"],
      });

      if (res.success) {
        setExpenses(res.data);
      } else {
        setError(res.error?.message ?? "Erro ao carregar despesas.");
      }
      setLoading(false);
    }
    loadExpenses();
  }, [filterMonth, filterCategory, filterType, refreshKey]);

  // KPI computations
  const total = expenses.reduce((acc, e) => acc + (e.cr6ca_amount ?? 0), 0);
  const installmentsTotal = totalInstallmentsAmount(expenses);
  const topCategory = topCategoryByExpense(expenses, categoryMap);

  function handleNew() {
    setEditingExpense(null);
    setDialogOpen(true);
  }

  function handleEdit(expense: Cr6ca_expenses) {
    setEditingExpense(expense);
    setDialogOpen(true);
  }

  async function handleDelete(expense: Cr6ca_expenses) {
    if (
      expense.cr6ca_expense_type === ExpenseType.Fixa ||
      (expense.cr6ca_expense_type === ExpenseType.Parcelada && expense.cr6ca_group_id)
    ) {
      setDeletingExpense(expense);
      setDeleteDialogOpen(true);
      return;
    }
    if (!window.confirm(`Excluir "${expense.cr6ca_name}"?`)) return;
    await Cr6ca_expensesService.delete(expense.cr6ca_expenseid);
    setRefreshKey((k) => k + 1);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Despesas</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setImportDialogOpen(true)}>
            <Upload className="mr-2 h-4 w-4" />
            Importar CSV
          </Button>
          <Button onClick={handleNew}>Nova Despesa</Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total no mês selecionado
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatBRL(total)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Compras parceladas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatBRL(installmentsTotal)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Categoria com maior despesa
            </CardTitle>
          </CardHeader>
          <CardContent>
            {topCategory ? (
              <>
                <p className="text-2xl font-bold">{formatBRL(topCategory.total)}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {topCategory.name}
                </p>
              </>
            ) : (
              <p className="text-2xl font-bold">—</p>
            )}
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

        <Select value={filterCategory} onValueChange={setFilterCategory}>
          <SelectTrigger className="w-52">
            <SelectValue placeholder="Todas as categorias" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as categorias</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat.cr6ca_categoryid} value={cat.cr6ca_categoryid}>
                {cat.cr6ca_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Todos os tipos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os tipos</SelectItem>
            <SelectItem value={String(ExpenseType.Fixa)}>Fixa</SelectItem>
            <SelectItem value={String(ExpenseType.Variavel)}>Variável</SelectItem>
            <SelectItem value={String(ExpenseType.Parcelada)}>Parcelada</SelectItem>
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
                <TableHead>Categoria</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Parcelas</TableHead>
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
              ) : expenses.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Sem despesas para este filtro.
                  </TableCell>
                </TableRow>
              ) : (
                expenses.map((expense) => {
                  const cat = categoryMap.get(
                    expense._cr6ca_category_value ?? ""
                  );
                  const isParcelada =
                    expense.cr6ca_expense_type === ExpenseType.Parcelada;
                  const displayDate = resolveExpenseDisplayDate(expense);

                  return (
                    <TableRow key={expense.cr6ca_expenseid}>
                      <TableCell>
                        {displayDate ? formatDateBR(displayDate) : "—"}
                      </TableCell>

                      <TableCell>{expense.cr6ca_name ?? "—"}</TableCell>

                      <TableCell>
                        {cat ? (
                          <Badge
                            className="gap-1 text-white"
                            style={{
                              backgroundColor: cat.cr6ca_color ?? "#6b7280",
                            }}
                          >
                            <DynamicIcon
                              name={cat.cr6ca_icon}
                              className="h-3 w-3"
                            />
                            {cat.cr6ca_name}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>

                      <TableCell>
                        <Badge variant="outline">
                          {typeLabel(expense.cr6ca_expense_type)}
                        </Badge>
                      </TableCell>

                      <TableCell>
                        {isParcelada &&
                        expense.cr6ca_installment_number &&
                        expense.cr6ca_total_installments
                          ? `${expense.cr6ca_installment_number}/${expense.cr6ca_total_installments}`
                          : "—"}
                      </TableCell>

                      <TableCell className="text-right font-medium">
                        {formatBRL(expense.cr6ca_amount ?? 0)}
                      </TableCell>

                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(expense)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(expense)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <ExpenseFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        expense={editingExpense}
        categories={categories}
        onSaved={() => setRefreshKey((k) => k + 1)}
      />

      <ImportExpensesDialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
        categories={categories}
        onImported={() => setRefreshKey((k) => k + 1)}
      />

      <DeleteExpenseDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        expense={deletingExpense}
        onDeleted={() => setRefreshKey((k) => k + 1)}
      />
    </div>
  );
}
