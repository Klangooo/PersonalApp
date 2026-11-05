import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AssetRow, CategoryAllocation } from "@/lib/portfolio-helpers";
import type { BestFiisSnapshot } from "@/lib/best-fiis-helpers";
import { suggestRankedRedistribution } from "@/lib/ranked-redistribution";
import { formatBRL } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  allocations: CategoryAllocation[];
  totalCurrentValue: number;
  assets: AssetRow[];
  bestFiisSnapshot: BestFiisSnapshot | null;
}

export function RedistributionModal({
  open,
  onOpenChange,
  allocations,
  totalCurrentValue,
  assets,
  bestFiisSnapshot,
}: Props) {
  const [availableAmount, setAvailableAmount] = useState("0");
  const [calculatedAmount, setCalculatedAmount] = useState<number | null>(null);
  const result = calculatedAmount === null ? null : suggestRankedRedistribution(
    allocations, calculatedAmount, totalCurrentValue, assets, bestFiisSnapshot,
  );

  function handleCalculate() {
    const amount = Number(availableAmount);
    setCalculatedAmount(amount);
  }

  function handleOpenChange(value: boolean) {
    if (!value) {
      setAvailableAmount("0");
      setCalculatedAmount(null);
    }
    onOpenChange(value);
  }

  const canCalculate = availableAmount.trim() !== "" &&
    Number.isFinite(Number(availableAmount)) &&
    Number(availableAmount) >= 0;
  const invalidAmount = availableAmount.trim() !== "" && !canCalculate;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="w-[min(96vw,80rem)] max-w-[calc(100vw-2rem)] sm:max-w-none">
        <DialogHeader>
          <DialogTitle>Sugestão de Redistribuição</DialogTitle>
          <DialogDescription>
            Metas por categoria; dentro da categoria de FIIs, pesos decrescentes pela posição no ranking.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="available-amount">
              Aporte novo (R$)
            </Label>
            <Input
              id="available-amount"
              type="number"
              min={0}
              step={0.01}
              placeholder="0,00"
              aria-describedby="available-amount-help"
              aria-invalid={invalidAmount}
              value={availableAmount}
              onChange={(e) => {
                setAvailableAmount(e.target.value);
                setCalculatedAmount(null);
              }}
            />
            <p id="available-amount-help" className="text-xs text-muted-foreground">
              Use 0 para redistribuir o saldo atual sem aporte novo.
            </p>
            {invalidAmount && (
              <p role="alert" className="text-sm text-destructive">
                Informe um aporte novo válido, igual ou maior que zero.
              </p>
            )}
          </div>

          <p className="text-sm text-muted-foreground">
            Os resgates simulados são considerados reaplicados. Esta simulação não registra operações.
          </p>

          <Button onClick={handleCalculate} disabled={!canCalculate}>
            Calcular
          </Button>

          {result?.status === "pending" && (
            <p className="text-sm text-destructive">{result.pendingReason}</p>
          )}

          {result?.status === "empty" && (
            <p className="text-sm text-muted-foreground">{result.pendingReason}</p>
          )}

          {result?.status === "ready" && (
            <>
              {result.warning && (
                <p role="alert" className="text-sm text-amber-800 dark:text-amber-300">{result.warning}</p>
              )}
              <div className="rounded-md bg-muted p-3 text-sm">
                {result.fiiSuspended && <p className="font-medium">Simulação parcial — valores abaixo excluem operações de FIIs.</p>}
                <p>Aplicar: <strong>{formatBRL(result.amountToApply)}</strong></p>
                <p>Resgatar: <strong>{formatBRL(result.amountToWithdraw)}</strong></p>
                {!result.fiiSuspended && <p>Total projetado: <strong>{formatBRL(result.projectedTotal)}</strong></p>}
              </div>
            {result.suggestions.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Ação</TableHead>
                  <TableHead className="text-right">Valor Sugerido</TableHead>
                  <TableHead className="text-right">% Atual</TableHead>
                  <TableHead className="text-right">% Projetada</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.suggestions.map((s) => (
                  <TableRow key={s.categoryId}>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: s.color }}
                        />
                        {s.name}
                      </div>
                    </TableCell>
                    <TableCell>{s.action === "apply" ? "Aplicar" : "Resgatar"}</TableCell>
                    <TableCell className="text-right">
                      {formatBRL(s.suggestedAmount)}
                    </TableCell>
                    <TableCell className="text-right">
                      {s.currentPct.toFixed(1)}%
                    </TableCell>
                    <TableCell className="text-right">
                      {s.projectedPct.toFixed(1)}%
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            )}
              {result.fiiCategory && (
                <div className="space-y-2">
                  <h3 className="font-semibold">{result.fiiCategory.name} — por ativo</h3>
                  <p className="text-sm text-muted-foreground">
                    Meta da categoria: {formatBRL(result.fiiCategory.targetValue)}. Pesos {result.fiiSuggestions.filter((row) => row.rank !== null).length} até 1.
                    {" "}FIIs fora do ranking têm venda integral sugerida. Valores em reais, sem arredondamento para cotas.
                  </p>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Ranking / FII</TableHead>
                        <TableHead>Ação</TableHead>
                        <TableHead className="text-right">Valor sugerido</TableHead>
                        <TableHead className="text-right">Saldo atual</TableHead>
                        <TableHead className="text-right">Saldo projetado</TableHead>
                        <TableHead className="text-right">% na categoria</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {result.fiiSuggestions.map((row) => (
                        <TableRow key={row.ticker}>
                          <TableCell className="font-mono">
                            {row.rank === null ? "Fora do ranking" : `${row.rank}º`} — {row.ticker}
                          </TableCell>
                          <TableCell>{row.action === "buy" ? "Comprar" : row.action === "sell" ? "Vender" : "Manter"}</TableCell>
                          <TableCell className="text-right">{formatBRL(row.suggestedAmount)}</TableCell>
                          <TableCell className="text-right">{formatBRL(row.currentValue)}</TableCell>
                          <TableCell className="text-right">{formatBRL(row.targetValue)}</TableCell>
                          <TableCell className="text-right">{row.targetPct.toFixed(1)}%</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </>
          )}

          {result?.status === "ready" && !result.fiiSuspended &&
            result.amountToApply === 0 && result.amountToWithdraw === 0 && (
            <p className="text-sm text-muted-foreground">
              Sua carteira já está alinhada com as metas — nenhuma movimentação necessária.
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
