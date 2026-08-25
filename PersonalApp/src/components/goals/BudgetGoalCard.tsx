import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { Cr6ca_goals } from "@/generated/models/Cr6ca_goalsModel";
import { formatBRL } from "@/lib/utils";
import { statusLabel, statusVariant } from "@/lib/goal-helpers";

interface Props {
  goal: Cr6ca_goals;
  onAdjust: (goal: Cr6ca_goals, mode: "add" | "subtract") => void;
}

function daysRemaining(dateStr?: string): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  const now = new Date();
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function BudgetGoalCard({ goal, onAdjust }: Props) {
  const current = goal.cr6ca_current_amount ?? 0;
  const target = goal.cr6ca_target_amount ?? 0;
  const progress = target > 0 ? Math.min((current / target) * 100, 100) : 0;
  const remaining = Math.max(target - current, 0);
  const days = daysRemaining(goal.cr6ca_target_date);
  const status = Number(goal.cr6ca_status);

  return (
    <Card className="flex flex-col">
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="truncate text-lg">{goal.cr6ca_name}</CardTitle>
            <p className="text-sm text-muted-foreground">
              {formatBRL(current)} de {formatBRL(target)}
            </p>
          </div>
          <Badge variant={statusVariant(status)}>{statusLabel(status)}</Badge>
        </div>
        <Progress value={progress} />
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-muted-foreground">Restante</p>
            <p className="font-medium">{formatBRL(remaining)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Progresso</p>
            <p className="font-medium">{progress.toFixed(1)}%</p>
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

        <div className="mt-auto flex gap-2">
          <Button className="flex-1" variant="outline" onClick={() => onAdjust(goal, "add")}>
            <ArrowUpRight className="mr-2 h-4 w-4" />
            Adicionar
          </Button>
          <Button className="flex-1" variant="outline" onClick={() => onAdjust(goal, "subtract")}>
            <ArrowDownLeft className="mr-2 h-4 w-4" />
            Subtrair
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
