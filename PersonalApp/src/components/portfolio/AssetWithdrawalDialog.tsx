import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AssetType, type AssetRow } from "@/lib/portfolio-helpers";
import { formatBRL } from "@/lib/utils";

export type WithdrawalSubmission =
  | { assetId: string; operation: "withdraw"; amount: number }
  | { positionId: string; operation: "sell"; quantity: number; unitPrice: number };

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset: AssetRow | null;
  position?: { positionId: string; quantity: number; currentPrice?: number };
  onSubmit: (submission: WithdrawalSubmission) => Promise<void>;
  onProcessingChange: (processing: boolean) => void;
}

export function AssetWithdrawalDialog({
  open,
  onOpenChange,
  asset,
  position,
  onSubmit,
  onProcessingChange,
}: Props) {
  const [amount, setAmount] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isRf = asset?.type === AssetType.RendaFixa;
  const isPosition = asset?.type === AssetType.Acao || asset?.type === AssetType.FII;
  const parsedAmount = Number(amount);
  const parsedQuantity = Number(quantity);
  const parsedUnitPrice = Number(unitPrice);
  const amountValid =
    Number.isFinite(parsedAmount) && parsedAmount > 0 && parsedAmount <= (asset?.currentValue ?? 0);
  const positionValid =
    Number.isFinite(parsedQuantity) &&
    parsedQuantity > 0 &&
    parsedQuantity <= (position?.quantity ?? 0) &&
    Number.isFinite(parsedUnitPrice) &&
    parsedUnitPrice > 0;

  useEffect(() => {
    if (!open) return;
    setAmount("");
    setQuantity("");
    setUnitPrice(position?.currentPrice ? String(position.currentPrice) : "");
    setError(null);
  }, [open, asset?.assetId, position?.currentPrice]);

  async function handleSubmit() {
    if (!asset) return;
    if (isRf && !amountValid) {
      setError("Informe um valor positivo que não exceda o saldo atual.");
      return;
    }
    if (isPosition && !positionValid) {
      setError("Informe uma quantidade disponível e um preço efetivo positivos.");
      return;
    }
    if (!isRf && !isPosition) {
      setError("O tipo de ativo não permite resgate ou venda.");
      return;
    }

    setSaving(true);
    setError(null);
    onProcessingChange(true);
    try {
      if (isRf) {
        await onSubmit({ assetId: asset.assetId, operation: "withdraw", amount: parsedAmount });
      } else {
        if (!position?.positionId) {
          throw new Error("Não foi possível identificar a posição para registrar a venda.");
        }
        await onSubmit({
          positionId: position.positionId,
          operation: "sell",
          quantity: parsedQuantity,
          unitPrice: parsedUnitPrice,
        });
      }
      onOpenChange(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Não foi possível concluir a operação.");
    } finally {
      setSaving(false);
      onProcessingChange(false);
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (saving && !nextOpen) return;
    onOpenChange(nextOpen);
  }

  const remainingRf = amountValid ? (asset?.currentValue ?? 0) - parsedAmount : null;
  const remainingQuantity =
    positionValid && position ? position.quantity - parsedQuantity : null;
  const remainingPositionValue =
    remainingQuantity !== null && typeof position?.currentPrice === "number"
      ? remainingQuantity * position.currentPrice
      : null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{isRf ? "Resgatar ativo" : "Vender ativo"}</DialogTitle>
        </DialogHeader>

        {asset && (
          <div className="space-y-4 py-2">
            <div>
              <p className="font-medium">{asset.ticker || asset.name}</p>
              {asset.ticker && <p className="text-sm text-muted-foreground">{asset.name}</p>}
              <p className="text-sm text-muted-foreground">
                {isRf
                  ? `Saldo atual: ${formatBRL(asset.currentValue)}`
                    : `Posição atual: ${position?.quantity ?? 0} · Valor: ${asset.hasCurrentPrice === false ? "indisponível" : formatBRL(asset.currentValue)}`}
              </p>
            </div>

            {isRf && (
              <div className="space-y-1.5">
                <Label htmlFor="withdrawal-amount">Valor do resgate (R$)</Label>
                <Input
                  id="withdrawal-amount"
                  type="number"
                  min="0.01"
                  max={asset.currentValue}
                  step="0.01"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                />
                {remainingRf !== null && (
                  <p className="text-sm text-muted-foreground">
                    Saldo após o resgate: {formatBRL(remainingRf)}
                  </p>
                )}
              </div>
            )}

            {isPosition && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="sale-quantity">Quantidade a vender</Label>
                  <Input
                    id="sale-quantity"
                    type="number"
                    min="0"
                    max={position?.quantity ?? 0}
                    step="any"
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                  />
                  {remainingQuantity !== null && (
                    <p className="text-sm text-muted-foreground">
                      Quantidade restante: {remainingQuantity}
                    </p>
                  )}
                  {remainingPositionValue !== null && (
                    <p className="text-sm text-muted-foreground">
                      Valor estimado restante pela cotação atual: {formatBRL(remainingPositionValue)}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sale-unit-price">Preço efetivo por unidade (R$)</Label>
                  <Input
                    id="sale-unit-price"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={unitPrice}
                    onChange={(event) => setUnitPrice(event.target.value)}
                  />
                </div>
              </>
            )}

            {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" disabled={saving} onClick={() => handleOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={saving || !asset}
            onClick={handleSubmit}
          >
            {saving ? "Processando..." : isRf ? "Confirmar resgate" : "Confirmar venda"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
