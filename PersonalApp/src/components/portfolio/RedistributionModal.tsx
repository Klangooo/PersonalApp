import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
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
import { suggestRedistribution } from "@/lib/portfolio-helpers";
import type { CategoryAllocation, RedistributionResult } from "@/lib/portfolio-helpers";
import { formatBRL } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  allocations: CategoryAllocation[];
  totalCurrentValue: number;
}

export function RedistributionModal({
  open,
  onOpenChange,
  allocations,
  totalCurrentValue,
}: Props) {
  const [availableAmount, setAvailableAmount] = useState("0");
  const [result, setResult] = useState<RedistributionResult | null>(null);

  function handleCalculate() {
    const amount = Number(availableAmount);
    setResult(suggestRedistribution(allocations, amount, totalCurrentValue));
  }

  function handleOpenChange(value: boolean) {
    if (!value) {
      setAvailableAmount("0");
      setResult(null);
    }
    onOpenChange(value);
  }

  const canCalculate = availableAmount.trim() !== "" &&
    Number.isFinite(Number(availableAmount)) &&
    Number(availableAmount) >= 0;
  const invalidAmount = availableAmount.trim() !== "" && !canCalculate;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Sugestão de Redistribuição</DialogTitle>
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
                setResult(null);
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

          {result?.status === "ready" && result.suggestions.length > 0 && (
            <>
              <div className="rounded-md bg-muted p-3 text-sm">
                <p>Aplicar: <strong>{formatBRL(result.amountToApply)}</strong></p>
                <p>Resgatar: <strong>{formatBRL(result.amountToWithdraw)}</strong></p>
                <p>Total projetado: <strong>{formatBRL(result.projectedTotal)}</strong></p>
              </div>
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
            </>
          )}

          {result?.status === "ready" && result.suggestions.length === 0 && (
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
