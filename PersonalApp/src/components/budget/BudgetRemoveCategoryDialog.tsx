import { useState } from "react";
import { AlertTriangle } from "lucide-react";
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
import { Cr6ca_budgetcategoriesService } from "@/generated/services/Cr6ca_budgetcategoriesService";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  budgetCategory: Cr6ca_budgetcategories | null;
  onRemoved: () => void;
}

export function BudgetRemoveCategoryDialog({
  open,
  onOpenChange,
  budgetCategory,
  onRemoved,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!budgetCategory) return null;

  const categoryId = budgetCategory.cr6ca_budgetcategoryid;
  const categoryName =
    budgetCategory.cr6ca_categoryname ?? budgetCategory.cr6ca_name ?? "esta categoria";

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setError(null);
    onOpenChange(nextOpen);
  }

  async function handleRemove() {
    setBusy(true);
    setError(null);

    try {
      await Cr6ca_budgetcategoriesService.update(categoryId, {
        statecode: 1,
        statuscode: 2,
      });
      onRemoved();
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao remover categoria.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            Remover categoria do orçamento
          </DialogTitle>
          <DialogDescription>
            Você está prestes a remover <span className="font-medium text-foreground">{categoryName}</span>{" "}
            do orçamento atual. A categoria será inativada e deixará de aparecer no plano.
          </DialogDescription>
        </DialogHeader>

        {error && <p className="text-sm text-red-500">{error}</p>}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={busy}>
            Cancelar
          </Button>
          <Button type="button" variant="destructive" onClick={handleRemove} disabled={busy}>
            {busy ? "Removendo..." : "Remover"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
