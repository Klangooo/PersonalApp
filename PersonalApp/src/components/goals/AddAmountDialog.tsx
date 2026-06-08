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
  onConfirm: (valueToAdd: number) => Promise<void>;
}

export function AddAmountDialog({
  open,
  onOpenChange,
  goalName,
  currentAmount,
  targetAmount,
  onConfirm,
}: AddAmountDialogProps) {
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);

  const parsed = parseFloat(value) || 0;
  const newTotal = currentAmount + parsed;

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (parsed <= 0) return;
    setSaving(true);
    await onConfirm(parsed);
    setValue("");
    setSaving(false);
  }

  function handleOpenChange(v: boolean) {
    if (!v) setValue("");
    onOpenChange(v);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Adicionar Valor</DialogTitle>
          <DialogDescription>{goalName}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleConfirm} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="add-value">Valor a adicionar (R$)</Label>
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
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={saving || parsed <= 0}>
              {saving ? "Salvando..." : "Confirmar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
