import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Cr6ca_wealthadjustments } from "@/generated/models/Cr6ca_wealthadjustmentsModel";
import { Cr6ca_wealthadjustmentsService } from "@/generated/services/Cr6ca_wealthadjustmentsService";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  adjustment: Cr6ca_wealthadjustments | null;
  onDeleted: () => void;
}

export function DeleteManualAdjustmentDialog({
  open,
  onOpenChange,
  adjustment,
  onDeleted,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!adjustment) return null;
  const targetAdjustment = adjustment;

  async function handleDelete() {
    setBusy(true);
    setError(null);
    try {
      await Cr6ca_wealthadjustmentsService.delete(targetAdjustment.cr6ca_wealthadjustmentid);
      onDeleted();
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao excluir ajuste manual.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Excluir ajuste manual</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 text-sm">
          <p>
            Você está excluindo: <strong>{targetAdjustment.cr6ca_name ?? "—"}</strong>
          </p>
          <p className="text-muted-foreground">Esta ação não pode ser desfeita.</p>
          {error ? <p className="text-red-500">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancelar
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={busy}>
            Excluir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
