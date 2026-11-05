import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Loader2, Upload } from "lucide-react";
import { useMerchantCategorization } from "@/hooks/useMerchantCategorization";
import { normalizeMerchantName, normalizeMerchantPrefix, type CategoryResolution } from "@/lib/merchant-categorization";
import { loadActiveExpenseCategories } from "@/lib/merchant-data";
import { CategoryConflictDialog } from "./CategoryConflictDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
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
import { Cr6ca_expensesService } from "@/generated/services/Cr6ca_expensesService";
import { type CsvImportRow, parseCreditCardCsv } from "@/lib/csv-import";
import {
  buildInstallmentOccurrencesFromPurchaseDate,
  ExpenseType,
  generateGroupId,
  resolveExpenseDisplayDate,
} from "@/lib/expense-helpers";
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
  merchantName: string;
  description: string;
  duplicateHits: number;
  manualCategory: boolean;
  resolution: CategoryResolution | null;
  pending: boolean;
  revision: number;
  searchError: string | null;
}

type ExpenseCreateInput = Parameters<typeof Cr6ca_expensesService.create>[0];

export function ImportExpensesDialog({
  open,
  onOpenChange,
  categories,
  onImported,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const bottomScrollRef = useRef<HTMLDivElement>(null);
  const bottomScrollTrackRef = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState<CsvImportRow[]>([]);
  const [rowState, setStoredRowState] = useState<Record<number, RowState>>({});
  const rowStateRef = useRef<Record<number, RowState>>({});
  const generation = useRef(0);
  const pendingFile = useRef<File | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [preparationFailed, setPreparationFailed] = useState(false);
  const [conflictRow, setConflictRow] = useState<number | null>(null);
  const categorization = useMerchantCategorization(open);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  // ---- bulk defaults ----
  const [bulkCategory, setBulkCategory] = useState("");
  const [bulkType, setBulkType] = useState<string>("");

  function setRowState(next: React.SetStateAction<Record<number, RowState>>) {
    const value = typeof next === "function" ? next(rowStateRef.current) : next;
    rowStateRef.current = value;
    setStoredRowState(value);
  }

  useEffect(() => {
    function syncBottomScrollbarWidth() {
      if (!tableScrollRef.current || !bottomScrollTrackRef.current) return;
      bottomScrollTrackRef.current.style.width = `${tableScrollRef.current.scrollWidth}px`;
    }

    syncBottomScrollbarWidth();
    window.addEventListener("resize", syncBottomScrollbarWidth);
    return () => window.removeEventListener("resize", syncBottomScrollbarWidth);
  }, [rows, rowState, open]);

  function handleTableScroll() {
    if (!tableScrollRef.current || !bottomScrollRef.current) return;
    bottomScrollRef.current.scrollLeft = tableScrollRef.current.scrollLeft;
  }

  function handleBottomScrollbarScroll() {
    if (!tableScrollRef.current || !bottomScrollRef.current) return;
    tableScrollRef.current.scrollLeft = bottomScrollRef.current.scrollLeft;
  }

  function handleClose() {
    if (importing) return;
    generation.current++;
    pendingFile.current = null;
    setPreparing(false);
    setPreparationFailed(false);
    setConflictRow(null);
    categorization.reset();
    setRows([]);
    setRowState({});
    setError(null);
    setProgress(null);
    setBulkCategory("");
    setBulkType("");
    onOpenChange(false);
  }

  function applyDuplicateScanToState(
    baseState: Record<number, RowState>,
    hitsByRowId: Map<number, number>
  ): Record<number, RowState> {
    const next: Record<number, RowState> = {};
    for (const [idText, state] of Object.entries(baseState)) {
      const id = Number(idText);
      const hits = hitsByRowId.get(id) ?? 0;
      next[id] = {
        ...state,
        included: hits > 0 ? false : state.included,
        duplicateHits: hits,
      };
    }
    return next;
  }

  async function prepareFile(file: File) {
    const currentGeneration = ++generation.current;
    pendingFile.current = file;
    categorization.reset();
    setRows([]);
    setRowState({});
    setConflictRow(null);
    setPreparing(true);
    setPreparationFailed(false);
    setError(null);
    try {
        const text = await file.text();
        if (generation.current !== currentGeneration) return;
        const parsed = parseCreditCardCsv(text);
        if (!parsed.length) throw new Error("Nenhuma despesa válida encontrada no CSV.");
        const initial: Record<number, RowState> = {};
        for (const r of parsed) {
          initial[r.id] = {
            included: true,
            categoryId: "",
            expenseType: r.isInstallment ? ExpenseType.Parcelada : ExpenseType.Variavel,
            merchantName: r.merchantName,
            description: r.description,
            duplicateHits: 0,
            manualCategory: false,
            resolution: null,
            pending: false,
            revision: 0,
            searchError: null,
          };
        }
        const [duplicateScan, resolutions] = await Promise.all([
          detectDuplicates(parsed),
          Promise.all(parsed.map(row => row.merchantName.trim() ? categorization.search(row.merchantName) : Promise.resolve(null))),
        ]);
        if (generation.current !== currentGeneration) return;
        if (duplicateScan.error) throw new Error(duplicateScan.error);
        for (let index = 0; index < parsed.length; index++) {
          const result = resolutions[index];
          initial[parsed[index].id].resolution = result;
          initial[parsed[index].id].categoryId = result?.status === "resolved" ? result.categoryId : "";
        }
        const nextState = applyDuplicateScanToState(initial, duplicateScan.hitsByRowId);
        setRows(parsed);
        setRowState(nextState);

        const duplicateCount = [...duplicateScan.hitsByRowId.keys()].length;
        setError(
          duplicateCount > 0
            ? "Encontramos duplicatas por valor da parcela + data da compra. Elas já foram desmarcadas automaticamente."
            : null
        );
      } catch (error) {
        if (generation.current !== currentGeneration) return;
        setPreparationFailed(true);
        setError(error instanceof Error ? error.message : "Erro ao preparar o CSV.");
      } finally {
        if (generation.current === currentGeneration) setPreparing(false);
      }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void prepareFile(file);
    e.target.value = "";
  }

  function updateRow(id: number, patch: Partial<RowState>) {
    setRowState((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  }

  async function recategorize(id: number) {
    const state = rowStateRef.current[id];
    if (!state) return;
    const { merchantName, revision } = state;
    const currentGeneration = generation.current;
    updateRow(id, { pending: true, searchError: null });
    try {
      const resolution = merchantName.trim() ? await categorization.search(merchantName) : null;
      if (currentGeneration !== generation.current || rowStateRef.current[id]?.revision !== revision) return;
      const current = rowStateRef.current[id];
      updateRow(id, {
        pending: false, resolution,
        categoryId: current.manualCategory ? current.categoryId : resolution?.status === "resolved" ? resolution.categoryId : "",
      });
    } catch (error) {
      if (currentGeneration !== generation.current || rowStateRef.current[id]?.revision !== revision) return;
      updateRow(id, { pending: false, searchError: error instanceof Error ? error.message : "Erro ao buscar categoria." });
    }
  }

  function changeMerchant(id: number, merchantName: string) {
    const state = rowStateRef.current[id];
    updateRow(id, { merchantName, revision: state.revision + 1, resolution: null, categoryId: state.manualCategory ? state.categoryId : "" });
    void recategorize(id);
  }

  async function resolveConflict(categoryId: string, savedDefault: boolean) {
    const id = conflictRow;
    if (id === null) return;
    const identity = rowStateRef.current[id]?.resolution?.identity;
    const currentGeneration = generation.current;
    updateRow(id, { categoryId, manualCategory: true });
    if (savedDefault) {
      await categorization.refresh();
      if (currentGeneration !== generation.current || !identity) return;
      await Promise.all(Object.entries(rowStateRef.current)
        .filter(([, state]) => !state.manualCategory && (state.resolution
          ? state.resolution.identity.kind === identity.kind && state.resolution.identity.key === identity.key
          : identity.kind === "prefix"
            ? normalizeMerchantPrefix(state.merchantName).startsWith(identity.key)
            : normalizeMerchantName(state.merchantName) === identity.key))
        .map(([rowId, state]) => {
          updateRow(Number(rowId), { revision: state.revision + 1 });
          return recategorize(Number(rowId));
        }));
    }
  }

  function addDays(baseDate: string, daysToAdd: number): string {
    const [year, month, day] = baseDate.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day + daysToAdd));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(
      2,
      "0"
    )}-${String(date.getUTCDate()).padStart(2, "0")}`;
  }

  function countPlannedCreates(row: CsvImportRow, state: RowState): number {
    if (
      state.expenseType === ExpenseType.Parcelada &&
      row.installmentNumber &&
      row.totalInstallments
    ) {
      return row.totalInstallments;
    }
    return 1;
  }

  function amountToCents(value: number): number {
    return Math.round((value + Number.EPSILON) * 100);
  }

  async function detectDuplicates(
    inputRows: CsvImportRow[]
  ): Promise<{ hitsByRowId: Map<number, number>; error: string | null }> {
    if (!inputRows.length) {
      return { hitsByRowId: new Map(), error: null };
    }

    let minDate = inputRows[0].date;
    let maxDate = inputRows[0].date;
    for (const row of inputRows) {
      if (row.date < minDate) minDate = row.date;
      if (row.date > maxDate) maxDate = row.date;
    }
    const maxDateExclusive = addDays(maxDate, 1);

    const existingResult = await Cr6ca_expensesService.getAll({
      filter:
        `statecode eq 0 and cr6ca_expense_date ge ${minDate}T00:00:00Z` +
        ` and cr6ca_expense_date lt ${maxDateExclusive}T00:00:00Z`,
      select: [
        "cr6ca_expense_date",
        "cr6ca_amount",
        "cr6ca_expense_type",
        "cr6ca_installment_number",
      ],
    });
    if (!existingResult.success) {
      return {
        hitsByRowId: new Map(),
        error:
          existingResult.error?.message ?? "Erro ao validar possíveis duplicidades.",
      };
    }

    const existingByPurchaseDateAndAmount = new Map<string, number>();
    for (const expense of existingResult.data) {
      const purchaseDate = resolveExpenseDisplayDate(expense);
      if (!purchaseDate) continue;
      const cents = amountToCents(expense.cr6ca_amount ?? 0);
      const key = `${purchaseDate}|${cents}`;
      existingByPurchaseDateAndAmount.set(
        key,
        (existingByPurchaseDateAndAmount.get(key) ?? 0) + 1
      );
    }

    const hitsByRowId = new Map<number, number>();
    const seenKeysInCurrentImport = new Map<string, number>();
    for (const row of inputRows) {
      const key = `${row.date}|${amountToCents(row.amount)}`;
      const existingHits = existingByPurchaseDateAndAmount.get(key) ?? 0;
      const priorCsvHits = seenKeysInCurrentImport.get(key) ?? 0;
      const hits = existingHits + priorCsvHits;
      if (hits > 0) {
        hitsByRowId.set(row.id, hits);
      } else {
        seenKeysInCurrentImport.set(key, priorCsvHits + 1);
      }
    }

    return { hitsByRowId, error: null };
  }

  function applyBulkCategory() {
    if (!bulkCategory) return;
    setRowState((prev) => {
      const next = { ...prev };
      for (const id in next) next[id] = { ...next[id], categoryId: bulkCategory, manualCategory: true };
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

  async function handleImport() {
    if (preparing || importing || selectedRows.some(row => rowStateRef.current[row.id]?.pending)) return;
    if (selectedRows.some(row => !rowStateRef.current[row.id]?.merchantName.trim())) {
      setError("Preencha o estabelecimento de todas as despesas selecionadas.");
      return;
    }
    if (selectedRows.some(row => rowStateRef.current[row.id]?.description.length > 2000 || rowStateRef.current[row.id]?.merchantName.length > 100)) {
      setError("Estabelecimento deve ter até 100 caracteres e Descrição até 2.000 caracteres.");
      return;
    }
    setImporting(true);
    try {
    const duplicateScan = await detectDuplicates(selectedRows);
    if (duplicateScan.error) {
      setError(duplicateScan.error);
      return;
    }

    setRowState((prev) => {
      return applyDuplicateScanToState(prev, duplicateScan.hitsByRowId);
    });

    const duplicateRows = selectedRows.filter((row) => {
      const hits = duplicateScan.hitsByRowId.get(row.id) ?? 0;
      return hits > 0;
    });
    if (duplicateRows.length) {
      setError(
        "Encontramos duplicatas por valor da parcela + data da compra. Elas foram desmarcadas automaticamente."
      );
      return;
    }

    const activeCategories = await loadActiveExpenseCategories();
    const missingCategory = selectedRows.some((row) => !activeCategories.some(category => category.cr6ca_categoryid === rowState[row.id]?.categoryId));
    if (missingCategory) {
      setError("Defina uma categoria de despesa ativa para todas as despesas selecionadas. Reabra a importação se a lista estiver desatualizada.");
      return;
    }

    const totalToCreate = selectedRows.reduce(
      (acc, row) => acc + countPlannedCreates(row, rowState[row.id]),
      0
    );

    setImporting(true);
    setError(null);
    setProgress({ done: 0, total: totalToCreate });

    let done = 0;
    let firstError: string | null = null;

    for (const row of selectedRows) {
      const rs = rowState[row.id];
      const basePayload: Record<string, unknown> = {
        cr6ca_name: rs.merchantName,
        cr6ca_description: rs.description,
        statecode: 0,
        cr6ca_amount: row.amount,
        "cr6ca_Category@odata.bind": `/cr6ca_categories(${rs.categoryId})`,
        cr6ca_expense_type: rs.expenseType,
      };

      if (
        rs.expenseType === ExpenseType.Parcelada &&
        row.installmentNumber &&
        row.totalInstallments
      ) {
        const groupId = generateGroupId();
        const occurrences = buildInstallmentOccurrencesFromPurchaseDate(
          row.date,
          row.totalInstallments
        );
        for (const occurrence of occurrences) {
          const installmentPayload: Record<string, unknown> = {
            ...basePayload,
            cr6ca_expense_date: `${occurrence.date}T00:00:00Z`,
            cr6ca_installment_number: occurrence.installmentNumber,
            cr6ca_total_installments: row.totalInstallments,
            cr6ca_group_id: groupId,
          };
          const res = await Cr6ca_expensesService.create(
            installmentPayload as ExpenseCreateInput
          );
          if (!res.success && !firstError) {
            firstError = res.error?.message ?? "Erro ao salvar despesa.";
          }
          done++;
          setProgress({ done, total: totalToCreate });
        }
      } else {
        const payload: Record<string, unknown> = {
          ...basePayload,
          cr6ca_expense_date: `${row.date}T00:00:00Z`,
        };
        const res = await Cr6ca_expensesService.create(payload as ExpenseCreateInput);
        if (!res.success && !firstError) {
          firstError = res.error?.message ?? "Erro ao salvar despesa.";
        }
        done++;
        setProgress({ done, total: totalToCreate });
      }
    }

    setImporting(false);
    if (firstError) {
      categorization.reset();
      setError(`Importação parcial — ${firstError}`);
    } else {
      onImported();
      handleClose();
    }
    } catch (error) {
      categorization.reset();
      setError(`Falha na importação; confira os registros antes de repetir. ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setImporting(false);
    }
  }

  const hasParsed = rows.length > 0;
  const activeResolution = conflictRow === null ? null : rowState[conflictRow]?.resolution;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="flex max-h-[92vh] max-w-[96vw] sm:max-w-6xl lg:max-w-[1400px] flex-col gap-0 p-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <DialogTitle>Importar fatura CSV</DialogTitle>
          <DialogDescription>Revise estabelecimentos, descrições e categorias após a análise automática do arquivo.</DialogDescription>
        </DialogHeader>

        <div aria-busy={preparing} className="flex-1 overflow-auto px-6 py-4 space-y-4">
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

          <p className="text-xs text-muted-foreground">Data;Estabelecimento;Valor;Parcela;Descrição — Descrição opcional; CSV antigo de quatro colunas também é aceito.</p>
          {preparing && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" />Analisando estabelecimentos e duplicatas…</p>}
          {preparationFailed && (
            <Button variant="outline" onClick={() => { if (pendingFile.current) void prepareFile(pendingFile.current); }}>Tentar novamente</Button>
          )}
          {hasParsed && (
            <fieldset disabled={importing || preparing} className="min-w-0 space-y-4">
              {/* Bulk controls */}
              <div className="flex flex-wrap gap-3 rounded-md border bg-muted/40 p-3">
                <div className="flex items-center gap-2">
                  <Label className="text-xs whitespace-nowrap">Categoria em lote</Label>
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
              <div
                ref={tableScrollRef}
                onScroll={handleTableScroll}
                className="rounded-md border overflow-auto max-h-[50vh]"
              >
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8"></TableHead>
                      <TableHead className="w-24">Data</TableHead>
                      <TableHead className="min-w-[240px]">Estabelecimento</TableHead>
                      <TableHead className="min-w-[240px]">Descrição</TableHead>
                      <TableHead className="w-28 text-right">Valor</TableHead>
                      <TableHead className="w-36">Tipo</TableHead>
                      <TableHead className="w-48">Categoria</TableHead>
                      <TableHead className="w-20 text-center">Parcela</TableHead>
                      <TableHead className="w-52">Duplicidade</TableHead>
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
                              aria-label={`Incluir ${rs.merchantName || "linha " + row.id}`}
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
                          <TableCell className="min-w-[240px]">
                            <Input
                              aria-label={`Estabelecimento da linha ${row.id + 1}`}
                              maxLength={100}
                              value={rs.merchantName}
                              title={rs.merchantName}
                              onChange={(e) =>
                                changeMerchant(row.id, e.target.value)
                              }
                              disabled={!rs.included}
                              className="h-7 w-full text-xs"
                            />
                          </TableCell>
                          <TableCell className="min-w-[240px]">
                            <Input aria-label={`Descrição da linha ${row.id + 1}`} maxLength={2000}
                              value={rs.description} disabled={!rs.included}
                              onChange={event => updateRow(row.id, { description: event.target.value })}
                              className="h-7 w-full text-xs" />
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
                                updateRow(row.id, { categoryId: v, manualCategory: true })
                              }
                              disabled={!rs.included}
                            >
                              <SelectTrigger
                                aria-label={`Categoria da linha ${row.id + 1}`}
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
                            {rs.pending && <span role="status" className="text-xs">Buscando categoria…</span>}
                            {!rs.manualCategory && rs.resolution?.status === "conflict" && (
                              <Button type="button" variant="ghost" className="min-h-11 min-w-11 text-amber-600"
                                aria-label={`Resolver conflito de categoria da linha ${row.id + 1}`}
                                onClick={() => setConflictRow(row.id)} disabled={importing}>
                                <AlertTriangle className="h-4 w-4" /><span className="text-xs">Conflito</span>
                              </Button>
                            )}
                            {!rs.pending && !rs.manualCategory && rs.resolution?.status === "unmatched" && <p className="text-xs text-muted-foreground">Selecione uma categoria.</p>}
                            {rs.searchError && <p role="alert" className="text-xs text-destructive">{rs.searchError}<button type="button" className="underline" onClick={() => void recategorize(row.id)}>Tentar novamente</button></p>}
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
                          <TableCell>
                            {rs.duplicateHits > 0 ? (
                              <div className="space-y-2">
                                <Badge variant="outline" className="text-xs">
                                  duplicada
                                </Badge>
                                <p className="text-xs text-muted-foreground">
                                  Desmarcada automaticamente.
                                </p>
                              </div>
                            ) : (
                              <span className="text-muted-foreground text-xs">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </fieldset>
          )}

          {progress && (
            <p className="text-sm text-muted-foreground">
              Importando… {progress.done}/{progress.total}
            </p>
          )}
          {error && <p className="text-sm text-red-500">{error}</p>}
          {categorization.warnings.map(warning => <p role="alert" className="text-sm text-amber-600" key={warning}>{warning}</p>)}
        </div>

        {hasParsed ? (
          <div className="border-t bg-background px-6 py-2">
            <div
              ref={bottomScrollRef}
              onScroll={handleBottomScrollbarScroll}
              className="overflow-x-auto overflow-y-hidden"
            >
              <div ref={bottomScrollTrackRef} className="h-1 min-w-full" />
            </div>
          </div>
        ) : null}

        <DialogFooter className="border-t px-6 py-4 gap-2">
          <Button variant="outline" onClick={handleClose} disabled={importing}>
            Cancelar
          </Button>
          <Button
            onClick={handleImport}
            disabled={!hasParsed || selectedRows.length === 0 || importing || preparing || selectedRows.some(row => rowState[row.id]?.pending)}
          >
            {importing
              ? `Importando… (${progress?.done ?? 0}/${progress?.total ?? 0})`
              : `Importar ${selectedRows.length} despesa${selectedRows.length !== 1 ? "s" : ""}`}
          </Button>
        </DialogFooter>
      </DialogContent>
      <CategoryConflictDialog open={conflictRow !== null}
        onOpenChange={value => { if (!value) setConflictRow(null); }}
        resolution={activeResolution?.status === "conflict" ? activeResolution : null}
        categories={categories} onResolved={resolveConflict} />
    </Dialog>
  );
}
