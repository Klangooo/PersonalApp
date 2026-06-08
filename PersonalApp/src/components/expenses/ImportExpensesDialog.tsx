import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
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
import { Cr6ca_expensesService } from "@/generated/services/Cr6ca_expensesService";
import { type CsvImportRow, parseCreditCardCsv } from "@/lib/csv-import";
import { ExpenseType } from "@/lib/expense-helpers";
import { formatBRL, formatDateBR } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Cr6ca_categories[];
  onImported: () => void;
}

interface RowState {
  included: boolean;
  categoryId: string;
  expenseType: number;
}

export function ImportExpensesDialog({
  open,
  onOpenChange,
  categories,
  onImported,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<CsvImportRow[]>([]);
  const [rowState, setRowState] = useState<Record<number, RowState>>({});
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  // ---- bulk defaults ----
  const [bulkCategory, setBulkCategory] = useState("");
  const [bulkType, setBulkType] = useState<string>("");

  function handleClose() {
    if (importing) return;
    setRows([]);
    setRowState({});
    setError(null);
    setProgress(null);
    setBulkCategory("");
    setBulkType("");
    onOpenChange(false);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = ev.target?.result as string;
        const parsed = parseCreditCardCsv(text);
        setRows(parsed);
        const initial: Record<number, RowState> = {};
        for (const r of parsed) {
          initial[r.id] = {
            included: true,
            categoryId: "",
            expenseType: r.isInstallment ? ExpenseType.Parcelada : ExpenseType.Variavel,
          };
        }
        setRowState(initial);
        setError(null);
      } catch {
        setError("Erro ao ler o arquivo. Verifique se é um CSV válido.");
      }
    };
    reader.readAsText(file, "UTF-8");
    // reset so same file can be re-selected
    e.target.value = "";
  }

  function updateRow(id: number, patch: Partial<RowState>) {
    setRowState((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  }

  function applyBulkCategory() {
    if (!bulkCategory) return;
    setRowState((prev) => {
      const next = { ...prev };
      for (const id in next) next[id] = { ...next[id], categoryId: bulkCategory };
      return next;
    });
  }

  function applyBulkType() {
    if (!bulkType) return;
    setRowState((prev) => {
      const next = { ...prev };
      for (const id in next) next[id] = { ...next[id], expenseType: parseInt(bulkType, 10) };
      return next;
    });
  }

  function toggleAll(included: boolean) {
    setRowState((prev) => {
      const next = { ...prev };
      for (const id in next) next[id] = { ...next[id], included };
      return next;
    });
  }

  const selectedRows = rows.filter((r) => rowState[r.id]?.included);
  const missingCategory = selectedRows.some((r) => !rowState[r.id]?.categoryId);

  async function handleImport() {
    if (missingCategory) {
      setError("Defina uma categoria para todas as despesas selecionadas.");
      return;
    }
    setImporting(true);
    setError(null);
    setProgress({ done: 0, total: selectedRows.length });

    let done = 0;
    let firstError: string | null = null;

    for (const row of selectedRows) {
      const rs = rowState[row.id];
      const payload: Record<string, unknown> = {
        cr6ca_name: row.description,
        cr6ca_amount: row.amount,
        cr6ca_expense_date: `${row.date}T00:00:00Z`,
        "cr6ca_Category@odata.bind": `/cr6ca_categories(${rs.categoryId})`,
        cr6ca_expense_type: rs.expenseType,
      };
      if (rs.expenseType === ExpenseType.Parcelada && row.installmentNumber) {
        payload.cr6ca_installment_number = row.installmentNumber;
        payload.cr6ca_total_installments = row.totalInstallments;
      }
      const res = await Cr6ca_expensesService.create(payload as any);
      if (!res.success && !firstError) {
        firstError = res.error?.message ?? "Erro ao salvar despesa.";
      }
      done++;
      setProgress({ done, total: selectedRows.length });
    }

    setImporting(false);
    if (firstError) {
      setError(`Importação parcial — ${firstError}`);
    } else {
      onImported();
      handleClose();
    }
  }

  const hasParsed = rows.length > 0;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="flex max-h-[90vh] max-w-5xl flex-col gap-0 p-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <DialogTitle>Importar fatura CSV</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {/* File picker */}
          <div className="flex items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={handleFileChange}
            />
            <Button
              variant="outline"
              onClick={() => fileRef.current?.click()}
              disabled={importing}
            >
              <Upload className="mr-2 h-4 w-4" />
              {hasParsed ? "Trocar arquivo" : "Selecionar CSV"}
            </Button>
            {hasParsed && (
              <span className="text-sm text-muted-foreground">
                {rows.length} despesas encontradas
                {selectedRows.length !== rows.length &&
                  ` · ${selectedRows.length} selecionadas`}
              </span>
            )}
          </div>

          {hasParsed && (
            <>
              {/* Bulk controls */}
              <div className="flex flex-wrap gap-3 rounded-md border bg-muted/40 p-3">
                <div className="flex items-center gap-2">
                  <Label className="text-xs whitespace-nowrap">Categoria padrão</Label>
                  <Select value={bulkCategory} onValueChange={setBulkCategory}>
                    <SelectTrigger className="h-8 w-48 text-xs">
                      <SelectValue placeholder="Selecionar..." />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c.cr6ca_categoryid} value={c.cr6ca_categoryid}>
                          {c.cr6ca_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-8 text-xs"
                    onClick={applyBulkCategory}
                    disabled={!bulkCategory}
                  >
                    Aplicar a todas
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <Label className="text-xs whitespace-nowrap">Tipo padrão</Label>
                  <Select value={bulkType} onValueChange={setBulkType}>
                    <SelectTrigger className="h-8 w-36 text-xs">
                      <SelectValue placeholder="Selecionar..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={String(ExpenseType.Fixa)}>Fixa</SelectItem>
                      <SelectItem value={String(ExpenseType.Variavel)}>Variável</SelectItem>
                      <SelectItem value={String(ExpenseType.Parcelada)}>Parcelada</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-8 text-xs"
                    onClick={applyBulkType}
                    disabled={!bulkType}
                  >
                    Aplicar a todas
                  </Button>
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => toggleAll(true)}>
                    Sel. todas
                  </Button>
                  <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => toggleAll(false)}>
                    Des. todas
                  </Button>
                </div>
              </div>

              {/* Table */}
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8"></TableHead>
                      <TableHead className="w-24">Data</TableHead>
                      <TableHead>Descrição</TableHead>
                      <TableHead className="w-28 text-right">Valor</TableHead>
                      <TableHead className="w-36">Tipo</TableHead>
                      <TableHead className="w-48">Categoria</TableHead>
                      <TableHead className="w-20 text-center">Parcela</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => {
                      const rs = rowState[row.id];
                      const missingCat = rs.included && !rs.categoryId;
                      return (
                        <TableRow
                          key={row.id}
                          className={!rs.included ? "opacity-40" : undefined}
                        >
                          <TableCell>
                            <input
                              type="checkbox"
                              checked={rs.included}
                              onChange={(e) =>
                                updateRow(row.id, { included: e.target.checked })
                              }
                              className="accent-primary h-4 w-4"
                            />
                          </TableCell>
                          <TableCell className="text-sm">
                            {formatDateBR(row.date + "T00:00:00Z")}
                          </TableCell>
                          <TableCell className="max-w-[200px] truncate text-sm">
                            {row.description}
                          </TableCell>
                          <TableCell className="text-right text-sm font-medium">
                            {formatBRL(row.amount)}
                          </TableCell>
                          <TableCell>
                            <Select
                              value={String(rs.expenseType)}
                              onValueChange={(v) =>
                                updateRow(row.id, { expenseType: parseInt(v, 10) })
                              }
                              disabled={!rs.included}
                            >
                              <SelectTrigger className="h-7 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value={String(ExpenseType.Fixa)}>Fixa</SelectItem>
                                <SelectItem value={String(ExpenseType.Variavel)}>Variável</SelectItem>
                                <SelectItem value={String(ExpenseType.Parcelada)}>Parcelada</SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <Select
                              value={rs.categoryId}
                              onValueChange={(v) =>
                                updateRow(row.id, { categoryId: v })
                              }
                              disabled={!rs.included}
                            >
                              <SelectTrigger
                                className={`h-7 text-xs ${missingCat ? "border-red-400" : ""}`}
                              >
                                <SelectValue placeholder="— obrigatório —" />
                              </SelectTrigger>
                              <SelectContent>
                                {categories.map((c) => (
                                  <SelectItem
                                    key={c.cr6ca_categoryid}
                                    value={c.cr6ca_categoryid}
                                  >
                                    {c.cr6ca_name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell className="text-center">
                            {row.isInstallment ? (
                              <Badge variant="secondary" className="text-xs px-1">
                                {row.installmentNumber}/{row.totalInstallments}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}

          {progress && (
            <p className="text-sm text-muted-foreground">
              Importando… {progress.done}/{progress.total}
            </p>
          )}
          {error && <p className="text-sm text-red-500">{error}</p>}
        </div>

        <DialogFooter className="border-t px-6 py-4 gap-2">
          <Button variant="outline" onClick={handleClose} disabled={importing}>
            Cancelar
          </Button>
          <Button
            onClick={handleImport}
            disabled={!hasParsed || selectedRows.length === 0 || importing}
          >
            {importing
              ? `Importando… (${progress?.done ?? 0}/${progress?.total ?? 0})`
              : `Importar ${selectedRows.length} despesa${selectedRows.length !== 1 ? "s" : ""}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
