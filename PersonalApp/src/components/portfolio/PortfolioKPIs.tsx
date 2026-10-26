import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatBRL } from "@/lib/utils";

interface Props {
  totalInvested: number;
  currentValue: number;
  valuationComplete?: boolean;
}

export function PortfolioKPIs({
  totalInvested,
  currentValue,
  valuationComplete = true,
}: Props) {
  const lucro = currentValue - totalInvested;
  const lucroPercent = totalInvested > 0 ? (lucro / totalInvested) * 100 : 0;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Total Investido
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold">{formatBRL(totalInvested)}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Valor Atual
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold">
            {valuationComplete ? formatBRL(currentValue) : "Incompleto"}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Lucro / Prejuízo
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p
            className={`text-2xl font-bold ${
              lucro >= 0 ? "text-green-600" : "text-red-600"
            }`}
          >
            {valuationComplete ? formatBRL(lucro) : "Incompleto"}
          </p>
          <p
            className={`text-sm ${
              lucro >= 0 ? "text-green-600" : "text-red-600"
            }`}
          >
            {valuationComplete
              ? `${lucro >= 0 ? "+" : ""}${lucroPercent.toFixed(2)}%`
              : "Atualize as cotações"}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Rendimento (%)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p
            className={`text-2xl font-bold ${
              lucroPercent >= 0 ? "text-green-600" : "text-red-600"
            }`}
          >
            {lucroPercent >= 0 ? "+" : ""}
            {lucroPercent.toFixed(2)}%
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
