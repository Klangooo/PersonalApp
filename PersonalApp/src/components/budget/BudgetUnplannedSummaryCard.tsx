import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatBRL } from "@/lib/utils";

interface Props {
  amount: number;
}

export function BudgetUnplannedSummaryCard({ amount }: Props) {
  if (amount === 0) return null;

  return (
    <Card className="border-amber-200 bg-amber-50/60 text-amber-950">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Fora do Planejamento</CardTitle>
      </CardHeader>

      <CardContent>
        <p className="text-sm text-amber-900/80">
          Despesas sem categoria ou em categorias removidas do plano
        </p>
        <p className="mt-2 text-2xl font-bold">{formatBRL(amount)}</p>
      </CardContent>
    </Card>
  );
}
