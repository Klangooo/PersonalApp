import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { WealthBreakdown } from "@/lib/accumulated-wealth-helpers";
import { cn, formatBRL } from "@/lib/utils";

interface WealthSummaryCardsProps {
  total: number;
  breakdown: WealthBreakdown;
  hasCalculationError?: boolean;
}

export function WealthSummaryCards({
  total,
  breakdown,
  hasCalculationError = false,
}: WealthSummaryCardsProps) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Total acumulado
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className={cn("text-3xl font-bold", total < 0 && "text-red-600")}>{formatBRL(total)}</p>
          {hasCalculationError ? (
            <p className="mt-1 text-sm text-red-500">
              Cálculo parcial indisponível. Verifique os erros de origem abaixo.
            </p>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Investimentos</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatBRL(breakdown.investments)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Metas</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatBRL(breakdown.goals)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Informativo: já contemplado nos investimentos
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Receitas/Recebíveis confirmados
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatBRL(breakdown.incomeAndConfirmedReceivables)}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
