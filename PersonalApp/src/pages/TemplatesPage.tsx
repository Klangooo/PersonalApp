import { useEffect, useState } from "react";
import { Pencil, PlayCircle, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Cr6ca_expensetemplatesService } from "@/generated/services/Cr6ca_expensetemplatesService";
import { Cr6ca_categoriesService } from "@/generated/services/Cr6ca_categoriesService";
import { Cr6ca_expensesService } from "@/generated/services/Cr6ca_expensesService";
import type { Cr6ca_expensetemplates } from "@/generated/models/Cr6ca_expensetemplatesModel";
import type { Cr6ca_categories } from "@/generated/models/Cr6ca_categoriesModel";
import { DynamicIcon } from "@/lib/icon";
import { formatBRL } from "@/lib/utils";
import { TemplateFormDialog } from "@/components/templates/TemplateFormDialog";

const TemplateType = {
  Fixa: 100000000,
  Parcelada: 100000001,
  Pontual: 100000002,
} as const;

const TEMPLATE_SELECT = [
  "cr6ca_expensetemplateid",
  "cr6ca_name",
  "cr6ca_default_amount",
  "cr6ca_template_type",
  "cr6ca_day_of_month",
  "cr6ca_total_installments",
  "cr6ca_notes",
  "_cr6ca_category_value",
];

function templateTypeLabel(type?: number): string {
  switch (type) {
    case TemplateType.Fixa:
      return "Fixa";
    case TemplateType.Parcelada:
      return "Parcelada";
    case TemplateType.Pontual:
      return "Pontual";
    default:
      return "—";
  }
}

/** Maps template_type → expense_type value */
function toExpenseType(templateType?: number): number {
  switch (templateType) {
    case TemplateType.Fixa:
      return 100000000; // ExpenseType.Fixa
    case TemplateType.Parcelada:
      return 100000002; // ExpenseType.Parcelada
    case TemplateType.Pontual:
      return 100000003; // ExpenseType.Pontual
    default:
      return 100000003;
  }
}

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<Cr6ca_expensetemplates[]>([]);
  const [categories, setCategories] = useState<Cr6ca_categories[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [applyMessage, setApplyMessage] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] =
    useState<Cr6ca_expensetemplates | null>(null);

  const categoryMap = new Map(categories.map((c) => [c.cr6ca_categoryid, c]));

  useEffect(() => {
    async function loadCategories() {
      const res = await Cr6ca_categoriesService.getAll({
        filter: "statecode eq 0 and cr6ca_type eq 100000000",
        select: [
          "cr6ca_categoryid",
          "cr6ca_name",
          "cr6ca_color",
          "cr6ca_icon",
          "cr6ca_type",
        ],
        orderBy: ["cr6ca_name asc"],
      });
      if (res.success) setCategories(res.data);
    }
    loadCategories();
  }, []);

  useEffect(() => {
    async function loadTemplates() {
      setLoading(true);
      setError(null);
      const res = await Cr6ca_expensetemplatesService.getAll({
        filter: "statecode eq 0",
        select: TEMPLATE_SELECT,
        orderBy: ["cr6ca_name asc"],
      });
      if (res.success) {
        setTemplates(res.data);
      } else {
        setError(res.error?.message ?? "Erro ao carregar templates.");
      }
      setLoading(false);
    }
    loadTemplates();
  }, [refreshKey]);

  function handleNew() {
    setEditingTemplate(null);
    setDialogOpen(true);
  }

  function handleEdit(template: Cr6ca_expensetemplates) {
    setEditingTemplate(template);
    setDialogOpen(true);
  }

  async function handleDelete(template: Cr6ca_expensetemplates) {
    if (!window.confirm(`Excluir template "${template.cr6ca_name}"?`)) return;
    await Cr6ca_expensetemplatesService.delete(
      template.cr6ca_expensetemplateid
    );
    setRefreshKey((k) => k + 1);
  }

  async function handleApply(template: Cr6ca_expensetemplates) {
    setApplyMessage(null);

    const today = new Date();
    const day = template.cr6ca_day_of_month ?? 1;
    const lastDay = new Date(
      today.getFullYear(),
      today.getMonth() + 1,
      0
    ).getDate();
    const safeDay = Math.min(day, lastDay);
    const expenseDate = new Date(
      today.getFullYear(),
      today.getMonth(),
      safeDay
    ).toISOString();

    const tplType = template.cr6ca_template_type as number | undefined;
    const expType = toExpenseType(tplType);
    const isParcelada = tplType === TemplateType.Parcelada;

    const payload: Record<string, unknown> = {
      cr6ca_name: template.cr6ca_name,
      cr6ca_amount: template.cr6ca_default_amount,
      cr6ca_expense_date: expenseDate,
      cr6ca_expense_type: expType,
      "cr6ca_Template_Origin@odata.bind": `/cr6ca_expensetemplates(${template.cr6ca_expensetemplateid})`,
    };

    if (template._cr6ca_category_value) {
      payload[
        "cr6ca_Category@odata.bind"
      ] = `/cr6ca_categories(${template._cr6ca_category_value})`;
    }

    if (isParcelada) {
      payload.cr6ca_current_installment = 1;
      if (template.cr6ca_total_installments) {
        payload.cr6ca_total_installments = template.cr6ca_total_installments;
      }
    }

    if (template.cr6ca_notes) payload.cr6ca_notes = template.cr6ca_notes;

    const res = await Cr6ca_expensesService.create(payload as any);
    if (res.success) {
      setApplyMessage(
        `Despesa "${template.cr6ca_name}" criada a partir do template.`
      );
      setTimeout(() => setApplyMessage(null), 4000);
    } else {
      setApplyMessage(
        `Erro: ${res.error?.message ?? "Falha ao criar despesa."}`
      );
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold">Templates de Despesa</h1>
        <Button className="max-lg:min-h-11" onClick={handleNew}>Novo Template</Button>
      </div>

      {applyMessage && (
        <div className="break-words rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {applyMessage}
        </div>
      )}

      {error && <p className="text-sm text-red-500">{error}</p>}

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table className="max-lg:block">
            <TableHeader className="hidden lg:table-header-group">
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead className="text-right">Valor padrão</TableHead>
                <TableHead className="text-center">Dia do mês</TableHead>
                <TableHead className="text-center">Parcelas</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="max-lg:block">
              {loading ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Carregando...
                  </TableCell>
                </TableRow>
              ) : templates.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Nenhum template cadastrado.
                  </TableCell>
                </TableRow>
              ) : (
                templates.map((tpl) => {
                  const cat = categoryMap.get(tpl._cr6ca_category_value ?? "");
                  const tplType = tpl.cr6ca_template_type as number | undefined;
                  const isParcelada = tplType === TemplateType.Parcelada;

                  return (
                    <TableRow
                      key={tpl.cr6ca_expensetemplateid}
                      className="max-lg:grid max-lg:grid-cols-2 max-lg:p-2"
                    >
                      <TableCell className="max-lg:col-span-2 max-lg:min-w-0 max-lg:break-words max-lg:font-medium">
                        {tpl.cr6ca_name ?? "—"}
                      </TableCell>

                      <TableCell className="max-lg:col-span-2 max-lg:min-w-0">
                        {cat ? (
                          <Badge
                            className="gap-1 text-white max-lg:max-w-full max-lg:break-words"
                            style={{
                              backgroundColor: cat.cr6ca_color ?? "#6b7280",
                            }}
                          >
                            <DynamicIcon
                              name={cat.cr6ca_icon}
                              className="h-3 w-3 shrink-0"
                            />
                            <span className="max-lg:min-w-0">{cat.cr6ca_name}</span>
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>

                      <TableCell>
                        <span className="mb-1 block text-xs text-muted-foreground lg:hidden">Tipo</span>
                        <Badge variant="outline">
                          {templateTypeLabel(tplType)}
                        </Badge>
                      </TableCell>

                      <TableCell className="text-right font-medium max-lg:min-w-0 max-lg:break-words">
                        <span className="mb-1 block text-xs font-normal text-muted-foreground lg:hidden">Valor padrão</span>
                        {formatBRL(tpl.cr6ca_default_amount ?? 0)}
                      </TableCell>

                      <TableCell className="text-center max-lg:text-left">
                        <span className="mb-1 block text-xs text-muted-foreground lg:hidden">Dia do mês</span>
                        {tpl.cr6ca_day_of_month ?? "—"}
                      </TableCell>

                      <TableCell className="text-center max-lg:text-right">
                        <span className="mb-1 block text-xs text-muted-foreground lg:hidden">Parcelas</span>
                        {isParcelada && tpl.cr6ca_total_installments
                          ? tpl.cr6ca_total_installments
                          : "—"}
                      </TableCell>

                      <TableCell className="text-right max-lg:col-span-2">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Aplicar template"
                            aria-label="Aplicar template"
                            className="max-lg:h-11 max-lg:w-11"
                            onClick={() => handleApply(tpl)}
                          >
                            <PlayCircle className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Editar"
                            aria-label="Editar"
                            className="max-lg:h-11 max-lg:w-11"
                            onClick={() => handleEdit(tpl)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Excluir"
                            aria-label="Excluir"
                            className="max-lg:h-11 max-lg:w-11"
                            onClick={() => handleDelete(tpl)}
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

      <TemplateFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        template={editingTemplate}
        categories={categories}
        onSaved={() => setRefreshKey((k) => k + 1)}
      />
    </div>
  );
}
