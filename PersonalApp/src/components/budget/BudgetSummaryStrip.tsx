import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatBRL } from "@/lib/utils";

interface Props {
  planned: number;
  spent: number;
  remaining: number;
}

export function BudgetSummaryStrip({ planned, spent, remaining }: Props) {
  const spentPct = planned > 0 ? Math.min((spent / planned) * 100, 100) : 0;
  const remainingClass =
    remaining < 0 ? "text-red-500" : remaining > 0 ? "text-emerald-600" : "text-foreground";

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Resumo mensal</CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Planejado</p>
            <p className="text-2xl font-bold">{formatBRL(planned)}</p>
          </div>

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Gasto</p>
            <p className="text-2xl font-bold">{formatBRL(spent)}</p>
          </div>

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Restante</p>
            <p className={`text-2xl font-bold ${remainingClass}`}>{formatBRL(remaining)}</p>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Execução do plano</span>
            <span>{Math.round(spentPct)}%</span>
          </div>
          <Progress value={spentPct} />
        </div>
      </CardContent>
    </Card>
  );
}
