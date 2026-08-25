import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatBRL } from "@/lib/utils";

interface AddAmountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goalName: string;
  currentAmount: number;
  targetAmount: number;
  mode?: "add" | "subtract";
  onConfirm: (valueToAdd: number) => Promise<void>;
}

export function AddAmountDialog({
  open,
  onOpenChange,
  goalName,
  currentAmount,
  targetAmount,
  mode = "add",
  onConfirm,
}: AddAmountDialogProps) {
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = parseFloat(value) || 0;
  const delta = mode === "subtract" ? -parsed : parsed;
  const newTotal = currentAmount + delta;

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (parsed <= 0) return;
    setSaving(true);
    setError(null);
    try {
      await onConfirm(parsed);
      setValue("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Erro ao atualizar o valor.");
    } finally {
      setSaving(false);
    }
  }

  function handleOpenChange(v: boolean) {
    if (!v) {
      setValue("");
      setError(null);
    }
    onOpenChange(v);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{mode === "subtract" ? "Subtrair Valor" : "Adicionar Valor"}</DialogTitle>
          <DialogDescription>{goalName}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleConfirm} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="add-value">
              {mode === "subtract" ? "Valor a subtrair (R$)" : "Valor a adicionar (R$)"}
            </Label>
            <Input
              id="add-value"
              type="number"
              min="0.01"
              step="0.01"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="0,00"
              required
              autoFocus
            />
          </div>
          {parsed > 0 && (
            <p className="text-sm text-muted-foreground">
              Novo total:{" "}
              <span className="font-medium">{formatBRL(newTotal)}</span>
              {newTotal >= targetAmount && (
                <span className="ml-2 text-green-600 font-medium">
                  🎉 Meta atingida!
                </span>
              )}
              {newTotal < 0 && (
                <span className="ml-2 text-red-600 font-medium">
                  O valor não pode ficar negativo.
                </span>
              )}
            </p>
          )}
          {error && <p className="text-sm text-red-500">{error}</p>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={saving || parsed <= 0 || newTotal < 0}>
              {saving ? "Salvando..." : "Confirmar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
