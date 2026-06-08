import { useEffect, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import type { Cr6ca_categories } from "@/generated/models/Cr6ca_categoriesModel";
import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import { Cr6ca_expensesService } from "@/generated/services/Cr6ca_expensesService";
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
  notes: string;
}

const DEFAULT_FORM: FormState = {
  name: "",
  amount: "",
  date: new Date().toISOString().split("T")[0],
  categoryId: "",
  expenseType: String(ExpenseType.Variavel),
  installmentNumber: "",
  totalInstallments: "",
  notes: "",
};

export function ExpenseFormDialog({
  open,
  onOpenChange,
  expense,
  categories,
  onSaved,
}: Props) {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (expense) {
      setForm({
        name: expense.cr6ca_name ?? "",
        amount:
          expense.cr6ca_amount != null ? String(expense.cr6ca_amount) : "",
        date: expense.cr6ca_expense_date?.split("T")[0] ?? "",
        categoryId: expense._cr6ca_category_value ?? "",
        expenseType:
          expense.cr6ca_expense_type != null
            ? String(expense.cr6ca_expense_type)
            : String(ExpenseType.Variavel),
        installmentNumber:
          expense.cr6ca_installment_number != null
            ? String(expense.cr6ca_installment_number)
            : "",
        totalInstallments:
          expense.cr6ca_total_installments != null
            ? String(expense.cr6ca_total_installments)
            : "",
        notes: expense.cr6ca_notes ?? "",
      });
    } else {
      setForm(DEFAULT_FORM);
    }
    setError(null);
  }, [open, expense]);

  function set(key: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit() {
    if (
      !form.name ||
      !form.amount ||
      !form.date ||
      !form.categoryId ||
      !form.expenseType
    ) {
      setError("Preencha todos os campos obrigatórios.");
      return;
    }
    setSaving(true);
    setError(null);

    const expType = parseInt(form.expenseType, 10);
    const amount = parseFloat(form.amount);
    const categoryBind = `/cr6ca_categories(${form.categoryId})`;

    const basePayload: Record<string, unknown> = {
      cr6ca_name: form.name,
      cr6ca_amount: amount,
      "cr6ca_Category@odata.bind": categoryBind,
      cr6ca_expense_type: expType,
    };
    if (form.notes) basePayload.cr6ca_notes = form.notes;

    // ---- EDIT MODE ----
    if (expense) {
      const updatePayload: Record<string, unknown> = {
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
        updatePayload as any
      );

      if (!res.success) {
        setError(res.error?.message ?? "Erro ao salvar.");
        setSaving(false);
        return;
      }

      // Propagate to future siblings if this expense belongs to a group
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
        if (list.success && list.data.length) {
          const propagate: Record<string, unknown> = {
            cr6ca_amount: amount,
          };
          if (form.notes !== undefined) propagate.cr6ca_notes = form.notes;
          await Promise.all(
            list.data.map((e) =>
              Cr6ca_expensesService.update(e.cr6ca_expenseid, propagate as any)
            )
          );
        }
      }

      onSaved();
      onOpenChange(false);
      setSaving(false);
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
          } as any)
        )
      );
      const failed = results.find((r) => !r.success);
      if (failed) {
        setError(failed.error?.message ?? "Erro ao salvar série fixa.");
        setSaving(false);
        return;
      }
    } else if (expType === ExpenseType.Parcelada) {
      const instNum = parseInt(form.installmentNumber || "1", 10);
      const totalInst = parseInt(form.totalInstallments || "1", 10);
      if (!totalInst || totalInst < 1) {
        setError("Total de parcelas inválido.");
        setSaving(false);
        return;
      }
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
          } as any)
        )
      );
      const failed = results.find((r) => !r.success);
      if (failed) {
        setError(failed.error?.message ?? "Erro ao salvar parcelas.");
        setSaving(false);
        return;
      }
    } else {
      // Variável → single record
      const res = await Cr6ca_expensesService.create({
        ...basePayload,
        cr6ca_expense_date: `${form.date}T00:00:00Z`,
      } as any);
      if (!res.success) {
        setError(res.error?.message ?? "Erro ao salvar.");
        setSaving(false);
        return;
      }
    }

    onSaved();
    onOpenChange(false);
    setSaving(false);
  }

  const isParcelada = parseInt(form.expenseType, 10) === ExpenseType.Parcelada;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>
            {expense ? "Editar Despesa" : "Nova Despesa"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label htmlFor="exp-name">Descrição *</Label>
            <Input
              id="exp-name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Ex: Aluguel"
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
            <Label>Categoria *</Label>
            <Select
              value={form.categoryId}
              onValueChange={(v) => set("categoryId", v)}
            >
              <SelectTrigger>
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
          </div>

          <div className="space-y-1">
            <Label>Tipo *</Label>
            <Select
              value={form.expenseType}
              onValueChange={(v) => set("expenseType", v)}
            >
              <SelectTrigger>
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

          <div className="space-y-1">
            <Label htmlFor="exp-notes">Notas</Label>
            <Textarea
              id="exp-notes"
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Observações opcionais..."
              rows={2}
            />
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={saving}>
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
