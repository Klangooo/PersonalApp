import { useEffect, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Cr6ca_goals } from "@/generated/models/Cr6ca_goalsModel";
import { GoalStatus, parseGoalNotes, serializeGoalNotes } from "@/lib/goal-helpers";

interface GoalFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: Cr6ca_goals | null;
  onSave: (data: Partial<Cr6ca_goals>) => Promise<void>;
}

export function GoalFormDialog({
  open,
  onOpenChange,
  editing,
  onSave,
}: GoalFormDialogProps) {
  const [name, setName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [currentAmount, setCurrentAmount] = useState("0");
  const [targetDate, setTargetDate] = useState("");
  const [status, setStatus] = useState<number>(GoalStatus.Ativa);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editing) {
      setName(editing.cr6ca_name ?? "");
      setTargetAmount(String(editing.cr6ca_target_amount ?? ""));
      setCurrentAmount(String(editing.cr6ca_current_amount ?? 0));
      setTargetDate(
        editing.cr6ca_target_date
          ? editing.cr6ca_target_date.slice(0, 10)
          : ""
      );
      setStatus(Number(editing.cr6ca_status ?? GoalStatus.Ativa));
      setNotes(parseGoalNotes(editing.cr6ca_notes).notes);
    } else {
      setName("");
      setTargetAmount("");
      setCurrentAmount("0");
      setTargetDate("");
      setStatus(GoalStatus.Ativa);
      setNotes("");
    }
  }, [editing, open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const existingAllocation = editing
      ? parseGoalNotes(editing.cr6ca_notes).monthlyAllocation
      : 0;
    const serializedNotes = serializeGoalNotes(existingAllocation, notes);

    await onSave({
      cr6ca_name: name,
      cr6ca_target_amount: parseFloat(targetAmount),
      cr6ca_current_amount: parseFloat(currentAmount) || 0,
      cr6ca_target_date: targetDate ? new Date(targetDate).toISOString() : undefined,
      cr6ca_status: status as Cr6ca_goals["cr6ca_status"],
      cr6ca_notes: serializedNotes ?? "",
    });
    setSaving(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? "Editar Meta" : "Nova Meta"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Atualize os dados da meta financeira."
              : "Preencha os dados da nova meta financeira."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="gf-name">Nome *</Label>
            <Input
              id="gf-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Reserva de emergência"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="gf-target">Valor Alvo (R$) *</Label>
              <Input
                id="gf-target"
                type="number"
                min="0"
                step="0.01"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                placeholder="0,00"
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="gf-current">Valor Atual (R$)</Label>
              <Input
                id="gf-current"
                type="number"
                min="0"
                step="0.01"
                value={currentAmount}
                onChange={(e) => setCurrentAmount(e.target.value)}
                placeholder="0,00"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="gf-date">Data Alvo</Label>
              <Input
                id="gf-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Status</Label>
              <Select
                value={String(status)}
                onValueChange={(v) => setStatus(Number(v))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={String(GoalStatus.Ativa)}>Ativa</SelectItem>
                  <SelectItem value={String(GoalStatus.Concluida)}>
                    Concluída
                  </SelectItem>
                  <SelectItem value={String(GoalStatus.Cancelada)}>
                    Cancelada
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="gf-notes">Notas</Label>
            <Textarea
              id="gf-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observações opcionais..."
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
