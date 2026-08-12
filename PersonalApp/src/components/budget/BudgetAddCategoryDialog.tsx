import { useMemo, useState } from "react";
import { Loader2, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Cr6ca_budgetcategories } from "@/generated/models/Cr6ca_budgetcategoriesModel";
import type { Cr6ca_categories } from "@/generated/models/Cr6ca_categoriesModel";
import { Cr6ca_budgetcategoriesService } from "@/generated/services/Cr6ca_budgetcategoriesService";
import { DynamicIcon } from "@/lib/icon";
import { formatBRL } from "@/lib/utils";

export interface BudgetAddCategoryResult {
  categoryId: string;
  budgetCategoryId: string;
  category: Cr6ca_categories;
  action: "created" | "reactivated";
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  budgetPlanId: string | null;
  availableCategories: Cr6ca_categories[];
  onAdded: (result: BudgetAddCategoryResult) => void;
}

function isExpenseCategory(category: Cr6ca_categories): boolean {
  return (
    category.statecode === 0 &&
    (category.cr6ca_type == null || category.cr6ca_type === 100000000)
  );
}

function getBudgetCategoryErrorMessage(message: string | undefined, fallback: string): string {
  return message?.trim() ? message : fallback;
}

export function BudgetAddCategoryDialog({
  open,
  onOpenChange,
  budgetPlanId,
  availableCategories,
  onAdded,
}: Props) {
  const [busyCategoryId, setBusyCategoryId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const categories = useMemo(
    () =>
      [...availableCategories]
        .filter(isExpenseCategory)
        .sort((a, b) => a.cr6ca_name.localeCompare(b.cr6ca_name, "pt-BR")),
    [availableCategories]
  );

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setError(null);
      setBusyCategoryId(null);
    }
    onOpenChange(nextOpen);
  }

  async function handleSelect(category: Cr6ca_categories) {
    if (!budgetPlanId) {
      setError("Selecione um orçamento antes de adicionar categorias.");
      return;
    }

    setBusyCategoryId(category.cr6ca_categoryid);
    setError(null);

    try {
      const existingResult = await Cr6ca_budgetcategoriesService.getAll({
        filter: `_cr6ca_budget_value eq ${budgetPlanId} and _cr6ca_category_value eq ${category.cr6ca_categoryid}`,
        select: [
          "cr6ca_budgetcategoryid",
          "cr6ca_allocated_amount",
          "cr6ca_name",
          "statecode",
          "statuscode",
          "_cr6ca_budget_value",
          "_cr6ca_category_value",
        ],
      });

      if (!existingResult.success) {
        setError(
          getBudgetCategoryErrorMessage(
            existingResult.error?.message,
            "Erro ao buscar a categoria do orçamento."
          )
        );
        return;
      }

      const existing = existingResult.data[0] as Cr6ca_budgetcategories | undefined;
      const existingId = existing?.cr6ca_budgetcategoryid;

      if (existingId) {
        const updatePayload = {
          cr6ca_allocated_amount: 0,
          statecode: 0,
          statuscode: 1,
        } as Parameters<typeof Cr6ca_budgetcategoriesService.update>[1];

        const updateResult = await Cr6ca_budgetcategoriesService.update(existingId, updatePayload);

        if (!updateResult.success) {
          setError(
            getBudgetCategoryErrorMessage(
              updateResult.error?.message,
              "Erro ao reativar a categoria no orçamento."
            )
          );
          return;
        }

        onAdded({
          categoryId: category.cr6ca_categoryid,
          budgetCategoryId: existingId,
          category,
          action: "reactivated",
        });
        handleOpenChange(false);
        return;
      }

      const createPayload = {
        cr6ca_allocated_amount: 0,
        cr6ca_name: category.cr6ca_name,
        statecode: 0,
        statuscode: 1,
        "cr6ca_budget@odata.bind": `/cr6ca_budgets(${budgetPlanId})`,
        "cr6ca_category@odata.bind": `/cr6ca_categories(${category.cr6ca_categoryid})`,
      } as Parameters<typeof Cr6ca_budgetcategoriesService.create>[0];

      const createResult = await Cr6ca_budgetcategoriesService.create(createPayload);

      if (!createResult.success) {
        setError(
          getBudgetCategoryErrorMessage(
            createResult.error?.message,
            "Erro ao adicionar a categoria ao orçamento."
          )
        );
        return;
      }

      const budgetCategoryId = createResult.data?.cr6ca_budgetcategoryid;
      if (!budgetCategoryId) {
        setError("A categoria foi criada, mas não foi possível obter seu identificador.");
        return;
      }

      onAdded({
        categoryId: category.cr6ca_categoryid,
        budgetCategoryId,
        category,
        action: "created",
      });
      handleOpenChange(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Erro ao adicionar a categoria.");
    } finally {
      setBusyCategoryId(null);
    }
  }

  const canAdd = !!budgetPlanId && categories.length > 0;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Adicionar categoria ao orçamento</DialogTitle>
          <DialogDescription>
            Selecione uma categoria ativa que ainda não está no plano. Ela será criada ou
            reativada com alocação inicial de {formatBRL(0)}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {!budgetPlanId ? (
            <p className="text-sm text-muted-foreground">
              Nenhum orçamento está disponível para receber novas categorias.
            </p>
          ) : null}

          {error ? <p className="text-sm text-red-500">{error}</p> : null}

          {categories.length > 0 ? (
            <div className="max-h-[48vh] space-y-2 overflow-y-auto pr-1">
              {categories.map((category) => {
                const isBusy = busyCategoryId === category.cr6ca_categoryid;

                return (
                  <Button
                    key={category.cr6ca_categoryid}
                    type="button"
                    variant="outline"
                    className="h-auto w-full justify-start gap-3 px-4 py-3 text-left"
                    onClick={() => handleSelect(category)}
                    disabled={!canAdd || busyCategoryId != null}
                  >
                    <span
                      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full"
                      style={{ backgroundColor: category.cr6ca_color ?? "#6b7280" }}
                    >
                      {isBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin text-white" />
                      ) : (
                        <DynamicIcon name={category.cr6ca_icon} className="h-4 w-4 text-white" />
                      )}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-medium">{category.cr6ca_name}</span>
                      <span className="text-xs text-muted-foreground">
                        Alocação inicial {formatBRL(0)}
                      </span>
                    </span>
                    <PlusCircle className="h-4 w-4 text-muted-foreground" />
                  </Button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
              Nenhuma categoria disponível para adicionar.
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
            Cancelar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
