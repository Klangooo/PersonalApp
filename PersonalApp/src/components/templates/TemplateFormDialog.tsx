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
import type { Cr6ca_expensetemplates } from "@/generated/models/Cr6ca_expensetemplatesModel";
import { Cr6ca_expensetemplatesService } from "@/generated/services/Cr6ca_expensetemplatesService";

const TemplateType = {
  Fixa: 100000000,
  Parcelada: 100000001,
  Pontual: 100000002,
} as const;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template: Cr6ca_expensetemplates | null;
  categories: Cr6ca_categories[];
  onSaved: () => void;
}

interface FormState {
  name: string;
  amount: string;
  categoryId: string;
  templateType: string;
  dayOfMonth: string;
  totalInstallments: string;
  notes: string;
}

const DEFAULT_FORM: FormState = {
  name: "",
  amount: "",
  categoryId: "",
  templateType: String(TemplateType.Fixa),
  dayOfMonth: "",
  totalInstallments: "",
  notes: "",
};

export function TemplateFormDialog({
  open,
  onOpenChange,
  template,
  categories,
  onSaved,
}: Props) {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (template) {
      setForm({
        name: template.cr6ca_name ?? "",
        amount:
          template.cr6ca_default_amount != null
            ? String(template.cr6ca_default_amount)
            : "",
        categoryId: template._cr6ca_category_value ?? "",
        templateType:
          template.cr6ca_template_type != null
            ? String(template.cr6ca_template_type)
            : String(TemplateType.Fixa),
        dayOfMonth:
          template.cr6ca_day_of_month != null
            ? String(template.cr6ca_day_of_month)
            : "",
        totalInstallments:
          template.cr6ca_total_installments != null
            ? String(template.cr6ca_total_installments)
            : "",
        notes: template.cr6ca_notes ?? "",
      });
    } else {
      setForm(DEFAULT_FORM);
    }
    setError(null);
  }, [open, template]);

  function set(key: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit() {
    if (!form.name || !form.amount || !form.categoryId || !form.templateType) {
      setError("Preencha todos os campos obrigatórios.");
      return;
    }
    setSaving(true);
    setError(null);

    const tplType = parseInt(form.templateType, 10);
    const payload: Record<string, unknown> = {
      cr6ca_name: form.name,
      cr6ca_default_amount: parseFloat(form.amount),
      "cr6ca_Category@odata.bind": `/cr6ca_categories(${form.categoryId})`,
      cr6ca_template_type: tplType,
    };

    if (form.dayOfMonth) {
      payload.cr6ca_day_of_month = parseInt(form.dayOfMonth, 10);
    }

    if (tplType === TemplateType.Parcelada && form.totalInstallments) {
      payload.cr6ca_total_installments = parseInt(form.totalInstallments, 10);
    }

    if (form.notes) payload.cr6ca_notes = form.notes;

    const res = template
      ? await Cr6ca_expensetemplatesService.update(
          template.cr6ca_expensetemplateid,
          payload as any
        )
      : await Cr6ca_expensetemplatesService.create(payload as any);

    if (res.success) {
      onSaved();
      onOpenChange(false);
    } else {
      setError(res.error?.message ?? "Erro ao salvar.");
    }
    setSaving(false);
  }

  const isParcelada = parseInt(form.templateType, 10) === TemplateType.Parcelada;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] sm:max-w-[480px] [&>button]:max-lg:right-1 [&>button]:max-lg:top-1 [&>button]:max-lg:h-11 [&>button]:max-lg:w-11">
        <DialogHeader>
          <DialogTitle>
            {template ? "Editar Template" : "Novo Template"}
          </DialogTitle>
        </DialogHeader>

        <div className="min-w-0 space-y-4 py-2 [&_input]:max-lg:min-h-11 [&_input]:max-sm:text-base [&_textarea]:max-sm:text-base">
          <div className="space-y-1">
            <Label htmlFor="tpl-name">Nome *</Label>
            <Input
              id="tpl-name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Ex: Aluguel"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="tpl-amount">Valor padrão *</Label>
            <Input
              id="tpl-amount"
              type="number"
              step="0.01"
              min="0"
              value={form.amount}
              onChange={(e) => set("amount", e.target.value)}
              placeholder="0,00"
            />
          </div>

          <div className="space-y-1">
            <Label>Categoria *</Label>
            <Select
              value={form.categoryId}
              onValueChange={(v) => set("categoryId", v)}
            >
              <SelectTrigger className="min-w-0 max-lg:h-11">
                <SelectValue placeholder="Selecione uma categoria" />
              </SelectTrigger>
              <SelectContent className="max-w-[calc(100vw-2rem)]">
                {categories.map((cat) => (
                  <SelectItem
                    key={cat.cr6ca_categoryid}
                    value={cat.cr6ca_categoryid}
                    className="break-words [&>span]:min-w-0"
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
              value={form.templateType}
              onValueChange={(v) => set("templateType", v)}
            >
              <SelectTrigger className="max-lg:h-11">
                <SelectValue placeholder="Selecione o tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={String(TemplateType.Fixa)}>Fixa</SelectItem>
                <SelectItem value={String(TemplateType.Parcelada)}>
                  Parcelada
                </SelectItem>
                <SelectItem value={String(TemplateType.Pontual)}>
                  Pontual
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="tpl-day">Dia do mês (1–31)</Label>
            <Input
              id="tpl-day"
              type="number"
              min="1"
              max="31"
              value={form.dayOfMonth}
              onChange={(e) => set("dayOfMonth", e.target.value)}
              placeholder="Ex: 5"
            />
          </div>

          {isParcelada && (
            <div className="space-y-1">
              <Label htmlFor="tpl-installments">Total de parcelas</Label>
              <Input
                id="tpl-installments"
                type="number"
                min="1"
                value={form.totalInstallments}
                onChange={(e) => set("totalInstallments", e.target.value)}
                placeholder="12"
              />
            </div>
          )}

          <div className="space-y-1">
            <Label htmlFor="tpl-notes">Notas</Label>
            <Textarea
              id="tpl-notes"
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Observações opcionais..."
              rows={2}
            />
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}
        </div>

        <DialogFooter className="gap-2 sm:gap-0 [&_button]:max-lg:min-h-11">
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
