import { Doughnut } from "react-chartjs-2";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Settings } from "lucide-react";
import { formatBRL } from "@/lib/utils";
import type { CategoryAllocation } from "@/lib/portfolio-helpers";
import type { Cr6ca_alloc_categories } from "@/generated/models/Cr6ca_alloc_categoriesModel";

interface Props {
  allocations: CategoryAllocation[];
  totalValue: number;
  onSuggestRedistribution: () => void;
  onEditCategories: (categories: Cr6ca_alloc_categories[]) => void;
  onEditCategory: (categoryId: string) => void;
  rawCategories: Cr6ca_alloc_categories[];
  hasTargets: boolean;
  valuationComplete?: boolean;
}

const DOUGHNUT_OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { display: false } },
} as const;

export function AllocationCard({
  allocations,
  totalValue: _totalValue,
  onSuggestRedistribution,
  onEditCategories,
  onEditCategory,
  rawCategories,
  hasTargets,
  valuationComplete = true,
}: Props) {
  const currentData = {
    labels: allocations.map((a) => a.name),
    datasets: [
      {
        data: allocations.map((a) => a.currentValue),
        backgroundColor: allocations.map((a) => a.color),
        borderWidth: 1,
      },
    ],
  };

  const targetData = {
    labels: allocations.map((a) => a.name),
    datasets: [
      {
        data: allocations.map((a) => a.targetPct),
        backgroundColor: allocations.map((a) => a.color + "80"),
        borderWidth: 1,
      },
    ],
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle>Alocação da Carteira</CardTitle>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onEditCategories(rawCategories)}
        >
          <Settings className="h-4 w-4" />
        </Button>
      </CardHeader>
      <CardContent>
        {!valuationComplete && (
          <p className="mb-3 text-sm text-amber-700" role="status">
            A alocação está incompleta enquanto houver ativos sem cotação. A redistribuição ficará indisponível até atualizar os preços.
          </p>
        )}
        {allocations.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma categoria configurada.{" "}
            <button
              className="underline hover:no-underline"
              onClick={() => onEditCategories([])}
            >
              Criar categoria
            </button>
          </p>
        ) : (
          <>
            <div className="grid min-w-0 grid-cols-1 gap-6 md:grid-cols-2">
              {/* Left column: two doughnuts side by side */}
              <div className="flex min-w-0 gap-4">
                <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
                  <div className="relative h-40 w-full min-w-0">
                    <Doughnut data={currentData} options={DOUGHNUT_OPTIONS} />
                  </div>
                  <p className="text-xs text-muted-foreground">Atual</p>
                </div>
                <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
                  <div className="relative h-40 w-full min-w-0">
                    <Doughnut data={targetData} options={DOUGHNUT_OPTIONS} />
                  </div>
                  <p className="text-xs text-muted-foreground">Meta</p>
                </div>
              </div>

              {/* Right column: categories table */}
              <div className="min-w-0 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="pb-1 pr-2 font-medium">Categoria</th>
                      <th className="pb-1 pr-2 text-right font-medium">Atual %</th>
                      <th className="pb-1 pr-2 text-right font-medium">Meta %</th>
                      <th className="pb-1 text-right font-medium">Desvio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allocations.map((a) => (
                      <tr key={a.categoryId} className="border-b last:border-0">
                        <td className="py-1.5 pr-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: a.color }}
                            />
                            <div>
                              <button
                                className="font-medium leading-none hover:underline"
                                onClick={() => onEditCategory(a.categoryId)}
                              >
                                {a.name}
                              </button>
                              <p className="text-xs text-muted-foreground">
                                {formatBRL(a.currentValue)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-1.5 pr-2 text-right">
                          {a.currentPct.toFixed(1)}%
                        </td>
                        <td className="py-1.5 pr-2 text-right">
                          {a.targetPct.toFixed(1)}%
                        </td>
                        <td className="py-1.5 text-right">
                          <Badge
                            variant={a.deviation >= 0 ? "default" : "destructive"}
                            className={
                              a.deviation >= 0
                                ? "bg-green-100 text-green-700 hover:bg-green-100"
                                : undefined
                            }
                          >
                            {a.deviation >= 0 ? "+" : ""}
                            {a.deviation.toFixed(1)}%
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <Button
                onClick={onSuggestRedistribution}
                disabled={!hasTargets || !valuationComplete}
              >
                Sugerir Redistribuição
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
