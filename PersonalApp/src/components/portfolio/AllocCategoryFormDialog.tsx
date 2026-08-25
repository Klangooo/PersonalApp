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
import { cn } from "@/lib/utils";
import type { Cr6ca_alloc_categories } from "@/generated/models/Cr6ca_alloc_categoriesModel";
import { Cr6ca_alloc_categoriesService } from "@/generated/services/Cr6ca_alloc_categoriesService";
import { CATEGORY_COLOR_PALETTE, nextCategoryColor } from "@/lib/portfolio-helpers";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category: Cr6ca_alloc_categories | null;
  onSaved: () => void;
  onDelete: (categoryId: string) => Promise<boolean>;
  usedColors: string[];
}

interface FormState {
  name: string;
  color: string;
  targetPct: string;
}

export function AllocCategoryFormDialog({
  open,
  onOpenChange,
  category,
  onSaved,
  onDelete,
  usedColors,
}: Props) {
  const [form, setForm] = useState<FormState>({ name: "", color: "", targetPct: "" });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (category) {
      setForm({
        name: category.cr6ca_name ?? "",
        color: category.cr6ca_color ?? nextCategoryColor(usedColors),
        targetPct:
          category.cr6ca_target_pct != null
            ? String(category.cr6ca_target_pct)
            : "",
      });
    } else {
      setForm({ name: "", color: nextCategoryColor(usedColors), targetPct: "" });
    }
    setError(null);
  }, [open, category]);

  function set(key: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit() {
    if (!form.name) {
      setError("Preencha os campos obrigatórios.");
      return;
    }
    setSaving(true);
    setError(null);

    const targetPctNumber =
      form.targetPct.trim() === "" ? undefined : Number.parseFloat(form.targetPct);
    if (targetPctNumber != null && (Number.isNaN(targetPctNumber) || targetPctNumber < 0 || targetPctNumber > 100)) {
      setError("Meta (%) deve estar entre 0 e 100.");
      setSaving(false);
      return;
    }

    const payload = {
      cr6ca_name: form.name,
      cr6ca_color: form.color,
      cr6ca_target_pct: targetPctNumber,
    };

    const res = category
      ? await Cr6ca_alloc_categoriesService.update(
          category.cr6ca_alloc_categoryid,
          payload as any
        )
      : await Cr6ca_alloc_categoriesService.create(payload as any);

    if (res.success) {
      onSaved();
      onOpenChange(false);
    } else {
      setError(res.error?.message ?? "Erro ao salvar.");
    }
    setSaving(false);
  }

  async function handleDelete() {
    if (!category) return;
    setDeleting(true);
    setError(null);
    const deleted = await onDelete(category.cr6ca_alloc_categoryid);
    if (deleted) onOpenChange(false);
    setDeleting(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>
            {category ? "Editar Categoria" : "Nova Categoria"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label htmlFor="cat-name">Nome *</Label>
            <Input
              id="cat-name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Ex: FIIs"
            />
          </div>

          <div className="space-y-1">
            <Label>Cor</Label>
            <div className="flex gap-2 flex-wrap">
              {CATEGORY_COLOR_PALETTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={cn(
                    "h-8 w-8 rounded-full border-2 transition-all",
                    form.color === color
                      ? "border-foreground scale-110"
                      : "border-transparent"
                  )}
                  style={{ backgroundColor: color }}
                  onClick={() => set("color", color)}
                />
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="cat-target">Meta (%)</Label>
            <Input
              id="cat-target"
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={form.targetPct}
              onChange={(e) => set("targetPct", e.target.value)}
              placeholder="Ex: 35"
            />
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}
        </div>

        <DialogFooter>
          {category && (
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={saving || deleting}
              className="mr-auto"
            >
              {deleting ? "Excluindo..." : "Excluir Categoria"}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving || deleting}
          >
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={saving || deleting}>
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
