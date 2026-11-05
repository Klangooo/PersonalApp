import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Cr6ca_categories } from "@/generated/models/Cr6ca_categoriesModel";
import type { Cr6ca_expenses, Cr6ca_expensesBase, Cr6ca_expensescr6ca_expense_type } from "@/generated/models/Cr6ca_expensesModel";
import { Cr6ca_expensesService } from "@/generated/services/Cr6ca_expensesService";
import { useMerchantCategorization } from "@/hooks/useMerchantCategorization";
import type { CategoryResolution } from "@/lib/merchant-categorization";
import { loadActiveExpenseCategories } from "@/lib/merchant-data";
import { CategoryConflictDialog } from "./CategoryConflictDialog";
import {
  ExpenseType,
  buildFixedOccurrences,
  buildInstallmentOccurrences,
  generateGroupId,
} from "@/lib/expense-helpers";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expense: Cr6ca_expenses | null;
  categories: Cr6ca_categories[];
  onSaved: () => void;
}

interface FormState {
  name: string;
  amount: string;
  date: string;
  categoryId: string;
  expenseType: string;
  installmentNumber: string;
  totalInstallments: string;
  description: string;
}

const DEFAULT_FORM: FormState = {
  name: "",
  amount: "",
  date: new Date().toISOString().split("T")[0],
  categoryId: "",
  expenseType: String(ExpenseType.Variavel),
  installmentNumber: "",
  totalInstallments: "",
  description: "",
};

export function ExpenseFormDialog({
  open,
  onOpenChange,
  expense,
  categories,
  onSaved,
}: Props) {
  return open ? (
    <ExpenseFormSession
      key={expense?.cr6ca_expenseid ?? "new"}
      open={open}
      onOpenChange={onOpenChange}
      expense={expense}
      categories={categories}
      onSaved={onSaved}
    />
  ) : null;
}

function ExpenseFormSession({
  open,
  onOpenChange,
  expense,
  categories,
  onSaved,
}: Props) {
  const [form, setForm] = useState<FormState>(() =>
    expense ? {
      name: expense.cr6ca_name ?? "",
      description: expense.cr6ca_description ?? "",
      amount: expense.cr6ca_amount != null ? String(expense.cr6ca_amount) : "",
      date: expense.cr6ca_expense_date?.split("T")[0] ?? "",
      categoryId: expense._cr6ca_category_value ?? "",
      expenseType: String(expense.cr6ca_expense_type ?? ExpenseType.Variavel),
      installmentNumber: expense.cr6ca_installment_number != null ? String(expense.cr6ca_installment_number) : "",
      totalInstallments: expense.cr6ca_total_installments != null ? String(expense.cr6ca_total_installments) : "",
    } : { ...DEFAULT_FORM, date: new Date().toISOString().split("T")[0] }
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resolution, setResolution] = useState<CategoryResolution | null>(null);
  const [searchState, setSearchState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [searchError, setSearchError] = useState<string | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [conflictRevision, setConflictRevision] = useState(0);
  const revision = useRef(0);
  const automaticCategory = useRef(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const submitting = useRef(false);
  const { search, refresh, warnings } = useMerchantCategorization(open);

  useEffect(() => {
    return () => { revision.current += 1; };
  }, []);

  function set(key: keyof FormState, value: string) {
    if (submitting.current) return;
    if (key === "name" || key === "categoryId") {
      revision.current += 1;
      setResolution(null);
      setSearchState("idle");
      setSearchError(null);
      setConflictOpen(false);
      if (key === "name" && automaticCategory.current) {
        setForm((prev) => ({ ...prev, categoryId: "" }));
      }
      automaticCategory.current = false;
    }
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleOpenChange(next: boolean) {
    if (submitting.current) return;
    if (!next) revision.current += 1;
    onOpenChange(next);
  }

  async function handleSearch() {
    if (!form.name.trim() || saving) return;
    const request = ++revision.current;
    setSearchState("loading");
    setSearchError(null);
    setResolution(null);
    try {
      const result = await search(form.name);
      if (request !== revision.current) return;
      setResolution(result);
      setForm((prev) => ({ ...prev, categoryId: result.status === "resolved" ? result.categoryId : "" }));
      automaticCategory.current = result.status === "resolved";
      setSearchState("ready");
    } catch (cause) {
      if (request !== revision.current) return;
      setSearchState("error");
      setSearchError(cause instanceof Error ? cause.message : "Erro ao buscar categoria. Tente novamente ou selecione manualmente.");
    }
  }

  async function handleResolved(categoryId: string, savedDefault: boolean) {
    const request = conflictRevision;
    if (request !== revision.current || submitting.current) return;
    if (savedDefault) await refresh();
    if (request !== revision.current || submitting.current) return;
    automaticCategory.current = false;
    revision.current += 1;
    setForm((prev) => ({ ...prev, categoryId }));
    setConflictOpen(false);
    setResolution(null);
    setSearchState("idle");
  }

  async function handleSubmit() {
    if (submitting.current) return;
    if (
      !form.name.trim() ||
      !form.amount ||
      !form.date ||
      !form.categoryId ||
      !form.expenseType
    ) {
      setError("Preencha todos os campos obrigatórios.");
      return;
    }
    revision.current += 1;
    submitting.current = true;
    setSaving(true);
    setSearchState("idle");
    setError(null);

    try {
      const currentCategories = await loadActiveExpenseCategories();
      if (!currentCategories.some((category) =>
        category.cr6ca_categoryid === form.categoryId &&
        category.statecode === 0 &&
        category.cr6ca_type === 100000000
      )) {
        throw new Error("A categoria selecionada não está mais disponível. Selecione uma categoria de despesa ativa antes de salvar.");
      }
      const parsedType = parseInt(form.expenseType, 10);
      if (
        parsedType !== ExpenseType.Fixa &&
        parsedType !== ExpenseType.Variavel &&
        parsedType !== ExpenseType.Parcelada
      ) {
        throw new Error("Tipo de despesa inválido.");
      }
      const expType: Cr6ca_expensescr6ca_expense_type = parsedType;
      const amount = parseFloat(form.amount);
      const categoryBind = `/cr6ca_categories(${form.categoryId})`;

      const basePayload: Omit<Cr6ca_expensesBase, "cr6ca_expenseid"> = {
        cr6ca_name: form.name,
        cr6ca_amount: amount,
        "cr6ca_Category@odata.bind": categoryBind,
        cr6ca_expense_type: expType,
        cr6ca_description: form.description,
        statecode: 0,
      };

      // ---- EDIT MODE ----
      if (expense) {
        const updatePayload: Partial<Cr6ca_expensesBase> = {
          ...basePayload,
          cr6ca_expense_date: `${form.date}T00:00:00Z`,
        };
        if (expType === ExpenseType.Parcelada) {
          if (form.installmentNumber)
            updatePayload.cr6ca_installment_number = parseInt(form.installmentNumber, 10);
          if (form.totalInstallments)
            updatePayload.cr6ca_total_installments = parseInt(form.totalInstallments, 10);
        }

        const res = await Cr6ca_expensesService.update(
          expense.cr6ca_expenseid,
          updatePayload
        );
        if (!res.success) throw new Error(res.error?.message ?? "Erro ao salvar.");

        // Propagate only the amount to future siblings.
        const groupId = expense.cr6ca_group_id;
        const isRecurring =
          expType === ExpenseType.Fixa || expType === ExpenseType.Parcelada;
        if (groupId && isRecurring && expense.cr6ca_expense_date) {
          const list = await Cr6ca_expensesService.getAll({
            filter:
              `statecode eq 0 and cr6ca_group_id eq '${groupId}' ` +
              `and cr6ca_expense_date gt ${expense.cr6ca_expense_date}`,
            select: ["cr6ca_expenseid"],
          });
          if (!list.success) {
            throw new Error(list.error?.message ?? "Despesa salva; não foi possível carregar as próximas ocorrências.");
          }
          const propagate: Partial<Cr6ca_expensesBase> = { cr6ca_amount: amount };
          const results = await Promise.all(
            list.data.map((e) =>
              Cr6ca_expensesService.update(e.cr6ca_expenseid, propagate)
            )
          );
          const failed = results.find((result) => !result.success);
          if (failed) throw new Error(failed.error?.message ?? "Despesa salva; não foi possível atualizar todas as próximas ocorrências.");
        }

        onSaved();
        onOpenChange(false);
        return;
      }

      // ---- CREATE MODE ----
      if (expType === ExpenseType.Fixa) {
        const groupId = generateGroupId();
        const occurrences = buildFixedOccurrences(form.date, groupId);
        const results = await Promise.all(
          occurrences.map((occ) =>
            Cr6ca_expensesService.create({
              ...basePayload,
              cr6ca_expense_date: `${occ.date}T00:00:00Z`,
              cr6ca_group_id: groupId,
            })
          )
        );
        const failed = results.find((r) => !r.success);
        if (failed) throw new Error(failed.error?.message ?? "Erro ao salvar série fixa.");
      } else if (expType === ExpenseType.Parcelada) {
        const instNum = parseInt(form.installmentNumber || "1", 10);
        const totalInst = parseInt(form.totalInstallments || "1", 10);
        if (!totalInst || totalInst < 1) throw new Error("Total de parcelas inválido.");
        const groupId = generateGroupId();
        const occurrences = buildInstallmentOccurrences(
          form.date,
          instNum,
          totalInst,
          groupId
        );
        const results = await Promise.all(
          occurrences.map((occ) =>
            Cr6ca_expensesService.create({
              ...basePayload,
              cr6ca_expense_date: `${occ.date}T00:00:00Z`,
              cr6ca_installment_number: occ.installmentNumber,
              cr6ca_total_installments: totalInst,
              cr6ca_group_id: groupId,
            })
          )
        );
        const failed = results.find((r) => !r.success);
        if (failed) throw new Error(failed.error?.message ?? "Erro ao salvar parcelas.");
      } else {
        const res = await Cr6ca_expensesService.create({
          ...basePayload,
          cr6ca_expense_date: `${form.date}T00:00:00Z`,
        });
        if (!res.success) throw new Error(res.error?.message ?? "Erro ao salvar.");
      }

      onSaved();
      onOpenChange(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Erro ao salvar despesa.");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  const isParcelada = parseInt(form.expenseType, 10) === ExpenseType.Parcelada;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="sm:max-w-[480px]"
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          nameInput.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {expense ? "Editar Despesa" : "Nova Despesa"}
          </DialogTitle>
        </DialogHeader>

        <fieldset className="space-y-4 py-2" disabled={saving}>
          <div className="space-y-1">
            <Label htmlFor="exp-name">Estabelecimento *</Label>
            <Input
              ref={nameInput}
              id="exp-name"
              required
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Ex: Mercado Central"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="exp-description">Descrição</Label>
            <Input
              id="exp-description"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Descrição opcional"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="exp-amount">Valor *</Label>
            <Input
              id="exp-amount"
              type="number"
              step="0.01"
              min="0"
              value={form.amount}
              onChange={(e) => set("amount", e.target.value)}
              placeholder="0,00"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="exp-date">Data *</Label>
            <Input
              id="exp-date"
              type="date"
              value={form.date}
              onChange={(e) => set("date", e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="exp-category">Categoria *</Label>
            <div className="flex items-center gap-2" aria-busy={searchState === "loading"}>
            <Select
              value={form.categoryId}
              onValueChange={(v) => set("categoryId", v)}
              disabled={saving}
            >
              <SelectTrigger id="exp-category">
                <SelectValue placeholder="Selecione uma categoria" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((cat) => (
                  <SelectItem
                    key={cat.cr6ca_categoryid}
                    value={cat.cr6ca_categoryid}
                  >
                    {cat.cr6ca_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              ref={searchButton}
              type="button"
              variant="outline"
              className="h-11 w-11 shrink-0 p-0"
              aria-label="Buscar categoria pelo estabelecimento"
              onClick={handleSearch}
              disabled={saving || searchState === "loading" || !form.name.trim()}
            >
              {searchState === "loading" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Search className="h-4 w-4" aria-hidden="true" />}
            </Button>
            </div>
            <div aria-live="polite" className="text-sm text-muted-foreground">
              {searchState === "loading" && "Buscando categoria…"}
              {resolution?.status === "resolved" && (resolution.source === "default" ? "Categoria padrão do estabelecimento." : "Categoria encontrada no histórico.")}
              {resolution?.status === "unmatched" && "Nenhuma categoria encontrada. Selecione uma categoria."}
            </div>
            {resolution?.status === "conflict" && (
              <Button
                type="button"
                variant="outline"
                className="min-h-11 h-auto w-full justify-start gap-2 whitespace-normal text-left"
                aria-label="Resolver conflito de categoria"
                disabled={saving}
                onClick={() => {
                  setConflictRevision(revision.current);
                  setConflictOpen(true);
                }}
              >
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                Mais de uma categoria encontrada
              </Button>
            )}
            {searchError && <p role="alert" className="text-sm text-destructive">{searchError} Use a lupa para tentar novamente ou selecione manualmente.</p>}
            {searchState === "ready" && warnings.map((warning) => (
              <p key={warning} role="status" className="text-sm text-amber-700 dark:text-amber-400">{warning}</p>
            ))}
          </div>

          <div className="space-y-1">
            <Label htmlFor="exp-type">Tipo *</Label>
            <Select
              value={form.expenseType}
              onValueChange={(v) => set("expenseType", v)}
              disabled={saving}
            >
              <SelectTrigger id="exp-type">
                <SelectValue placeholder="Selecione o tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={String(ExpenseType.Fixa)}>Fixa</SelectItem>
                <SelectItem value={String(ExpenseType.Variavel)}>
                  Variável
                </SelectItem>
                <SelectItem value={String(ExpenseType.Parcelada)}>
                  Parcelada
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isParcelada && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="exp-inst-num">Parcela atual</Label>
                <Input
                  id="exp-inst-num"
                  type="number"
                  min="1"
                  value={form.installmentNumber}
                  onChange={(e) => set("installmentNumber", e.target.value)}
                  placeholder="1"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="exp-total-inst">Total de parcelas</Label>
                <Input
                  id="exp-total-inst"
                  type="number"
                  min="1"
                  value={form.totalInstallments}
                  onChange={(e) => set("totalInstallments", e.target.value)}
                  placeholder="12"
                />
              </div>
            </div>
          )}

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </fieldset>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={saving}>
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
      <CategoryConflictDialog
        open={conflictOpen && !saving}
        onOpenChange={(next) => {
          setConflictOpen(next);
          if (!next) searchButton.current?.focus();
        }}
        resolution={resolution?.status === "conflict" ? resolution : null}
        categories={categories}
        onResolved={handleResolved}
      />
    </Dialog>
  );
}
