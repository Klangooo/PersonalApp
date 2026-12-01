import { useEffect, useMemo, useRef, useState } from "react";
import { Pencil, Search, Trash2, Upload, X } from "lucide-react";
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
import { loadActiveExpenseCategories } from "@/lib/merchant-data";
import { Cr6ca_expensesService } from "@/generated/services/Cr6ca_expensesService";
import { DynamicIcon } from "@/lib/icon";
import { formatBRL, formatDateBR } from "@/lib/utils";
import {
  buildMonthFilter,
  expenseMonthKey,
  ExpenseType,
  resolveExpenseDisplayDate,
  sortExpensesByDisplayDate,
  topCategoryByExpense,
  totalInstallmentsAmount,
  typeLabel,
} from "@/lib/expense-helpers";
import { ExpenseFormDialog } from "@/components/expenses/ExpenseFormDialog";
import { DeleteExpenseDialog } from "@/components/expenses/DeleteExpenseDialog";
import { ImportExpensesDialog } from "@/components/expenses/ImportExpensesDialog";
import { buildExpenseSearchIndex, filterExpenseSearchIndex } from "@/lib/expense-search";

const EXPENSE_SELECT = [
  "cr6ca_expenseid",
  "cr6ca_name",
  "cr6ca_amount",
  "cr6ca_expense_date",
  "cr6ca_expense_type",
  "cr6ca_installment_number",
  "cr6ca_total_installments",
  "cr6ca_description",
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
  const filterScope = `${filterMonth}|${filterCategory}|${filterType}|${refreshKey}`;
  const [loadedScope, setLoadedScope] = useState(filterScope);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);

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
    let cancelled = false;
    async function loadCategories() {
      try {
        const loaded = await loadActiveExpenseCategories();
        if (!cancelled) setCategories(loaded.sort((a, b) => a.cr6ca_name.localeCompare(b.cr6ca_name, "pt-BR")));
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Erro ao carregar categorias de despesas.");
      }
    }
    void loadCategories();
    return () => { cancelled = true; };
  }, []);

  // Load expenses whenever filters or refreshKey change
  useEffect(() => {
    let cancelled = false;
    async function loadExpenses() {
      setLoading(true);
      setError(null);
      setExpenses([]);
      setLoadedScope(filterScope);
      try {
        let filter = buildMonthFilter(filterMonth);
        if (filterCategory !== "all")
          filter += ` and _cr6ca_category_value eq ${filterCategory}`;
        if (filterType !== "all")
          filter += ` and cr6ca_expense_type eq ${filterType}`;

        const rows: Cr6ca_expenses[] = [];
        const tokens = new Set<string>();
        let skipToken: string | undefined;
        do {
          const res = await Cr6ca_expensesService.getAll({
            filter,
            select: EXPENSE_SELECT,
            orderBy: ["cr6ca_expense_date desc", "cr6ca_expenseid asc"],
            maxPageSize: 5000,
            skipToken,
          });
          if (cancelled) return;
          if (!res.success || !Array.isArray(res.data)) {
            throw new Error(res.error?.message ?? "Erro ao carregar despesas.");
          }
          rows.push(...res.data);
          skipToken = res.skipToken;
          if (skipToken) {
            if (tokens.has(skipToken)) throw new Error("Erro ao carregar despesas: token de paginação repetido.");
            tokens.add(skipToken);
          }
        } while (skipToken);
        setExpenses(sortExpensesByDisplayDate(rows));
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Erro ao carregar despesas.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadExpenses();
    return () => { cancelled = true; };
  }, [filterMonth, filterCategory, filterType, refreshKey, filterScope]);

  const searchIndex = useMemo(() => buildExpenseSearchIndex(expenses), [expenses]);
  const scopeChanging = loadedScope !== filterScope;
  const currentError = scopeChanging ? null : error;
  const currentLoading = scopeChanging || loading;
  const visibleExpenses = useMemo(
    () => scopeChanging ? [] : filterExpenseSearchIndex(searchIndex, searchQuery),
    [searchIndex, searchQuery, scopeChanging],
  );
  const searching = searchQuery.trim().length > 0;
  const emptyMessage = searching ? "Nenhuma despesa encontrada para esta pesquisa." : "Sem despesas para este filtro.";

  // KPI computations
  const total = visibleExpenses.reduce((acc, e) => acc + (e.cr6ca_amount ?? 0), 0);
  const installmentsTotal = totalInstallmentsAmount(visibleExpenses);
  const topCategory = topCategoryByExpense(visibleExpenses, categoryMap);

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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold">Despesas</h1>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <Button
            variant="outline"
            onClick={() => setImportDialogOpen(true)}
            className="min-w-0"
          >
            <Upload className="mr-2 h-4 w-4" />
            <span className="truncate">Importar CSV</span>
          </Button>
          <Button onClick={handleNew} className="min-w-0">
            <span className="truncate">Nova Despesa</span>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {searching ? "Total nos resultados da pesquisa" : "Total no mês selecionado"}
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

      <div className="relative">
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          ref={searchInput}
          type="search"
          aria-label="Pesquisar despesas"
          aria-describedby="expense-search-help"
          placeholder="Pesquisar estabelecimento, descrição, data ou valor"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          className="w-full pl-9 pr-12"
        />
        {searchQuery && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Limpar pesquisa"
            className="absolute right-0 top-0 h-10 w-11"
            onClick={() => { setSearchQuery(""); searchInput.current?.focus(); }}
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </Button>
        )}
        <p id="expense-search-help" className="mt-2 text-xs text-muted-foreground">
          Busque por estabelecimento, descrição, data ou valor dentro dos filtros selecionados.
          {searching && " Os três resumos refletem os resultados da pesquisa."}
        </p>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Input
          type="month"
          value={filterMonth}
          onChange={(e) => setFilterMonth(e.target.value)}
          className="w-full"
        />

        <Select value={filterCategory} onValueChange={setFilterCategory}>
          <SelectTrigger className="w-full">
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
          <SelectTrigger className="w-full">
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

      {currentError && <p role="alert" className="text-sm text-red-500">{currentError}</p>}

      {/* Desktop table */}
      <div className="hidden lg:block">
        <Card>
          <CardContent className="p-0">
            <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Estabelecimento</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Parcelas</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {currentLoading ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Carregando...
                  </TableCell>
                </TableRow>
              ) : currentError ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    Não foi possível carregar despesas.
                  </TableCell>
                </TableRow>
              ) : visibleExpenses.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-8 text-center text-muted-foreground"
                  >
                    {emptyMessage}
                  </TableCell>
                </TableRow>
              ) : (
                visibleExpenses.map((expense) => {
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

                      <TableCell>
                        <p>{expense.cr6ca_name ?? "—"}</p>
                        {expense.cr6ca_description && (
                          <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{expense.cr6ca_description}</p>
                        )}
                      </TableCell>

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
      </div>

      {/* Mobile expense cards */}
      <div className="space-y-3 lg:hidden">
        {currentLoading ? (
          <p className="py-8 text-center text-muted-foreground">Carregando...</p>
        ) : currentError ? (
          <p className="py-8 text-center text-muted-foreground">Não foi possível carregar despesas.</p>
        ) : visibleExpenses.length === 0 ? (
          <p className="py-8 text-center text-muted-foreground">
            {emptyMessage}
          </p>
        ) : (
          visibleExpenses.map((expense) => {
            const cat = categoryMap.get(expense._cr6ca_category_value ?? "");
            const isParcelada =
              expense.cr6ca_expense_type === ExpenseType.Parcelada;
            const displayDate = resolveExpenseDisplayDate(expense);

            return (
              <Card key={expense.cr6ca_expenseid}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm text-muted-foreground">
                        {displayDate ? formatDateBR(displayDate) : "—"}
                      </p>
                      <p className="break-words font-medium">
                        {expense.cr6ca_name ?? "—"}
                      </p>
                    </div>
                    <p className="shrink-0 text-right font-semibold">
                      {formatBRL(expense.cr6ca_amount ?? 0)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {cat ? (
                      <Badge
                        className="max-w-full gap-1 whitespace-normal break-words text-white"
                        style={{
                          backgroundColor: cat.cr6ca_color ?? "#6b7280",
                        }}
                      >
                        <DynamicIcon
                          name={cat.cr6ca_icon}
                          className="h-3 w-3 shrink-0"
                        />
                        {cat.cr6ca_name}
                      </Badge>
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        Categoria: —
                      </span>
                    )}
                    <Badge variant="outline">
                      {typeLabel(expense.cr6ca_expense_type)}
                    </Badge>
                  </div>

                  {isParcelada &&
                    expense.cr6ca_installment_number &&
                    expense.cr6ca_total_installments && (
                      <p className="text-sm text-muted-foreground">
                        Parcela: {expense.cr6ca_installment_number}/
                        {expense.cr6ca_total_installments}
                      </p>
                    )}

                  {expense.cr6ca_description && (
                    <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                      {expense.cr6ca_description}
                    </p>
                  )}

                  <div className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Editar ${expense.cr6ca_name ?? "despesa"}`}
                      onClick={() => handleEdit(expense)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Excluir ${expense.cr6ca_name ?? "despesa"}`}
                      onClick={() => handleDelete(expense)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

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
