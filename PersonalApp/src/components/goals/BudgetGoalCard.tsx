import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import type { Cr6ca_goals } from "@/generated/models/Cr6ca_goalsModel";
import { formatBRL } from "@/lib/utils";
import { parseGoalNotes, statusLabel, statusVariant } from "@/lib/goal-helpers";

interface Props {
  goal: Cr6ca_goals;
  onAllocate?: (goal: Cr6ca_goals, value: number) => Promise<void> | void;
}

function daysRemaining(dateStr?: string): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  const now = new Date();
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function BudgetGoalCard({ goal, onAllocate }: Props) {
  const initialAllocation = parseGoalNotes(goal.cr6ca_notes).monthlyAllocation;
  const [draftAmount, setDraftAmount] = useState(initialAllocation ? String(initialAllocation) : "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const alloc = parseGoalNotes(goal.cr6ca_notes).monthlyAllocation;
    setDraftAmount(alloc ? String(alloc) : "");
    setError(null);
  }, [goal.cr6ca_notes, goal.cr6ca_goalid]);

  const current = goal.cr6ca_current_amount ?? 0;
  const target = goal.cr6ca_target_amount ?? 0;
  const progress = target > 0 ? Math.min((current / target) * 100, 100) : 0;
  const remaining = Math.max(target - current, 0);
  const days = daysRemaining(goal.cr6ca_target_date);
  const status = Number(goal.cr6ca_status);

  async function handleBlur() {
    const parsed = Number.parseFloat(draftAmount.replace(",", ".")) || 0;
    if (parsed < 0) {
      const alloc = parseGoalNotes(goal.cr6ca_notes).monthlyAllocation;
      setDraftAmount(alloc ? String(alloc) : "");
      return;
    }

    if (parsed === initialAllocation || !onAllocate) {
      setDraftAmount(parsed ? String(parsed) : "");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await onAllocate(goal, parsed);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Erro ao salvar o valor alocado.");
      const alloc = parseGoalNotes(goal.cr6ca_notes).monthlyAllocation;
      setDraftAmount(alloc ? String(alloc) : "");
    } finally {
      setSaving(false);
    }
  }


  return (
    <Card className="flex flex-col">
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="truncate text-lg">{goal.cr6ca_name}</CardTitle>
            <p className="text-sm text-muted-foreground">
              Meta: {formatBRL(target)}
            </p>
          </div>
          <Badge variant={statusVariant(status)}>{statusLabel(status)}</Badge>
        </div>
        <Progress value={progress} />
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <div className="space-y-2">
          <label className="text-sm font-medium text-muted-foreground">Alocado no mês</label>
          <Input
            type="number"
            min="0"
            step="0.01"
            value={draftAmount}
            onChange={(event) => setDraftAmount(event.target.value)}
            onBlur={handleBlur}
            disabled={saving}
            placeholder="0,00"
          />
          {error ? <p className="text-xs text-red-500">{error}</p> : null}
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-muted-foreground">Atingido</p>
            <p className="font-medium">{formatBRL(current)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Restante</p>
            <p className="font-medium">{formatBRL(remaining)}</p>
          </div>
          {days != null && (
            <div className="col-span-2">
              <p className="text-muted-foreground">Prazo</p>
              <p className="font-medium">
                {days >= 0 ? `${days} dia(s)` : `${Math.abs(days)} dia(s) em atraso`}
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
