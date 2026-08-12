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
import type { CategoryAllocation, RedistributionSuggestion } from "@/lib/portfolio-helpers";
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
  const [availableAmount, setAvailableAmount] = useState("");
  const [suggestions, setSuggestions] = useState<RedistributionSuggestion[]>([]);
  const [calculated, setCalculated] = useState(false);

  function handleCalculate() {
    const amount = parseFloat(availableAmount);
    const result = suggestRedistribution(allocations, amount, totalCurrentValue);
    setSuggestions(result);
    setCalculated(true);
  }

  function handleOpenChange(value: boolean) {
    if (!value) {
      setAvailableAmount("");
      setSuggestions([]);
      setCalculated(false);
    }
    onOpenChange(value);
  }

  const canCalculate = !!availableAmount && parseFloat(availableAmount) > 0;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Sugestão de Redistribuição</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="available-amount">
              Valor disponível para investir (R$)
            </Label>
            <Input
              id="available-amount"
              type="number"
              min={0}
              step={0.01}
              placeholder="0,00"
              value={availableAmount}
              onChange={(e) => {
                setAvailableAmount(e.target.value);
                setCalculated(false);
                setSuggestions([]);
              }}
            />
          </div>

          <Button onClick={handleCalculate} disabled={!canCalculate}>
            Calcular
          </Button>

          {calculated && suggestions.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Categoria</TableHead>
                  <TableHead className="text-right">Valor Sugerido</TableHead>
                  <TableHead className="text-right">% Atual</TableHead>
                  <TableHead className="text-right">% Projetada</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {suggestions.map((s) => (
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

          {calculated && suggestions.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Sua carteira está alinhada com a meta — nenhum aporte necessário.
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
