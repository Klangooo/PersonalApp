import { useEffect, useState } from "react";
import { PlusCircle, Pencil, Trash2, Target } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Cr6ca_goalsService } from "@/generated/services/Cr6ca_goalsService";
import type { Cr6ca_goals } from "@/generated/models/Cr6ca_goalsModel";
import { formatBRL, formatDateBR } from "@/lib/utils";
import { GoalStatus, parseGoalNotes, statusLabel, statusVariant } from "@/lib/goal-helpers";
import { GoalFormDialog } from "@/components/goals/GoalFormDialog";
import { AddAmountDialog } from "@/components/goals/AddAmountDialog";

type StatusFilter = "all" | "active" | "done" | "cancelled";

function daysRemaining(dateStr?: string): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  const now = new Date();
  const diff = Math.ceil(
    (target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
  );
  return diff;
}

export default function GoalsPage() {
  const [goals, setGoals] = useState<Cr6ca_goals[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Cr6ca_goals | null>(null);

  const [addAmountGoal, setAddAmountGoal] = useState<Cr6ca_goals | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    const res = await Cr6ca_goalsService.getAll({
      filter: "statecode eq 0",
      select: [
        "cr6ca_goalid",
        "cr6ca_name",
        "cr6ca_target_amount",
        "cr6ca_current_amount",
        "cr6ca_target_date",
        "cr6ca_status",
        "cr6ca_notes",
      ],
      orderBy: ["cr6ca_name asc"],
    });
    if (res.success) {
      setGoals(res.data);
    } else {
      setError(res.error?.message ?? "Erro ao carregar metas.");
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = goals.filter((g) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "active") return Number(g.cr6ca_status) === GoalStatus.Ativa;
    if (statusFilter === "done") return Number(g.cr6ca_status) === GoalStatus.Concluida;
    if (statusFilter === "cancelled") return Number(g.cr6ca_status) === GoalStatus.Cancelada;
    return true;
  });

  // KPIs
  const totalGoals = goals.length;
  const totalTarget = goals.reduce((s, g) => s + (g.cr6ca_target_amount ?? 0), 0);
  const totalCurrent = goals.reduce((s, g) => s + (g.cr6ca_current_amount ?? 0), 0);
  const overallProgress = totalTarget > 0 ? Math.min((totalCurrent / totalTarget) * 100, 100) : 0;

  async function handleSave(data: Partial<Cr6ca_goals>) {
    if (editing) {
      await Cr6ca_goalsService.update(editing.cr6ca_goalid, data as any);
    } else {
      await Cr6ca_goalsService.create(data as any);
    }
    setFormOpen(false);
    setEditing(null);
    await load();
  }

  async function handleDelete(goal: Cr6ca_goals) {
    if (!confirm(`Excluir meta "${goal.cr6ca_name}"?`)) return;
    await Cr6ca_goalsService.delete(goal.cr6ca_goalid);
    await load();
  }

  async function handleAddAmount(valueToAdd: number) {
    if (!addAmountGoal) return;
    const newCurrent = (addAmountGoal.cr6ca_current_amount ?? 0) + valueToAdd;
    const target = addAmountGoal.cr6ca_target_amount ?? 0;
    const updateData: Partial<Cr6ca_goals> = {
      cr6ca_current_amount: newCurrent,
    };
    if (target > 0 && newCurrent >= target) {
      updateData.cr6ca_status = GoalStatus.Concluida as Cr6ca_goals["cr6ca_status"];
    }
    await Cr6ca_goalsService.update(addAmountGoal.cr6ca_goalid, updateData as any);
    setAddAmountGoal(null);
    await load();
  }

  function openEdit(goal: Cr6ca_goals) {
    setEditing(goal);
    setFormOpen(true);
  }

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Metas Financeiras</h1>
        <Button onClick={openNew}>
          <PlusCircle className="mr-2 h-4 w-4" />
          Nova Meta
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total de Metas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{totalGoals}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Alvo
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatBRL(totalTarget)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Acumulado
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatBRL(totalCurrent)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Progresso Geral
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="text-2xl font-bold">{overallProgress.toFixed(1)}%</p>
            <Progress value={overallProgress} className="h-2" />
          </CardContent>
        </Card>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted-foreground">Filtrar por status:</span>
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as StatusFilter)}
        >
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            <SelectItem value="active">Ativa</SelectItem>
            <SelectItem value="done">Concluída</SelectItem>
            <SelectItem value="cancelled">Cancelada</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Error */}
      {error && (
        <p className="text-destructive text-sm">{error}</p>
      )}

      {/* Loading */}
      {loading && (
        <p className="text-muted-foreground text-sm">Carregando metas...</p>
      )}

      {/* Grid */}
      {!loading && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
          <Target className="h-12 w-12 opacity-30" />
          <p>Nenhuma meta encontrada.</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((goal) => {
          const current = goal.cr6ca_current_amount ?? 0;
          const target = goal.cr6ca_target_amount ?? 0;
          const progress = target > 0 ? Math.min((current / target) * 100, 100) : 0;
          const remaining = Math.max(target - current, 0);
          const days = daysRemaining(goal.cr6ca_target_date);
          const statusNum = Number(goal.cr6ca_status);

          return (
            <Card key={goal.cr6ca_goalid} className="flex flex-col">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base leading-snug">
                    {goal.cr6ca_name ?? "—"}
                  </CardTitle>
                  <Badge variant={statusVariant(statusNum)} className="shrink-0">
                    {statusLabel(statusNum)}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="flex-1 space-y-3">
                <div>
                  <p className="text-sm text-muted-foreground">
                    Acumulado:{" "}
                    <span className="font-medium text-foreground">
                      {formatBRL(current)}
                    </span>{" "}
                    /{" "}
                    <span className="font-medium text-foreground">
                      {formatBRL(target)}
                    </span>
                  </p>
                </div>

                <div className="space-y-1">
                  <Progress value={progress} className="h-2" />
                  <p className="text-xs text-muted-foreground text-right">
                    {progress.toFixed(1)}%
                  </p>
                </div>

                {remaining > 0 && (
                  <p className="text-sm text-muted-foreground">
                    Faltam:{" "}
                    <span className="font-medium text-foreground">
                      {formatBRL(remaining)}
                    </span>
                  </p>
                )}

                {goal.cr6ca_target_date && (
                  <p className="text-sm text-muted-foreground">
                    Data alvo:{" "}
                    <span className="font-medium text-foreground">
                      {formatDateBR(goal.cr6ca_target_date)}
                    </span>
                    {days !== null && (
                      <span
                        className={
                          days < 0
                            ? " ml-2 text-destructive text-xs"
                            : days <= 30
                            ? " ml-2 text-yellow-600 text-xs"
                            : " ml-2 text-muted-foreground text-xs"
                        }
                      >
                        {days < 0
                          ? `(${Math.abs(days)} dias atrás)`
                          : days === 0
                          ? "(hoje)"
                          : `(${days} dias)`}
                      </span>
                    )}
                  </p>
                )}

                {parseGoalNotes(goal.cr6ca_notes).notes ? (
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {parseGoalNotes(goal.cr6ca_notes).notes}
                  </p>
                ) : null}
              </CardContent>

              <CardFooter className="flex gap-2 pt-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setAddAmountGoal(goal)}
                  disabled={statusNum === GoalStatus.Cancelada}
                >
                  <PlusCircle className="mr-1 h-4 w-4" />
                  Adicionar
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openEdit(goal)}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-destructive hover:text-destructive"
                  onClick={() => handleDelete(goal)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      {/* Form Dialog */}
      <GoalFormDialog
        open={formOpen}
        onOpenChange={(v) => {
          setFormOpen(v);
          if (!v) setEditing(null);
        }}
        editing={editing}
        onSave={handleSave}
      />

      {/* Add Amount Dialog */}
      <AddAmountDialog
        open={addAmountGoal !== null}
        onOpenChange={(v) => { if (!v) setAddAmountGoal(null); }}
        goalName={addAmountGoal?.cr6ca_name ?? ""}
        currentAmount={addAmountGoal?.cr6ca_current_amount ?? 0}
        targetAmount={addAmountGoal?.cr6ca_target_amount ?? 0}
        onConfirm={handleAddAmount}
      />
    </div>
  );
}
