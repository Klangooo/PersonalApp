import { useId, type FocusEvent } from "react";
import { Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { DynamicIcon } from "@/lib/icon";
import { formatBRL, cn } from "@/lib/utils";
import type { BudgetCardViewModel } from "@/lib/budget";

export interface BudgetCategoryCardProps {
  card: BudgetCardViewModel;
  allocationValue?: string;
  autoFocus?: boolean;
  error?: string | null;
  isSaving?: boolean;
  onAllocationChange?: (value: string) => void;
  onAllocationBlur?: (allocation: number) => void;
  onAllocationFocus?: () => void;
  onRemove?: () => void;
  className?: string;
}

const STATUS_META: Record<
  BudgetCardViewModel["status"],
  { label: string; variant: "default" | "secondary" | "destructive" | "outline"; className?: string }
> = {
  ok: { label: "OK", variant: "secondary" },
  warning: { label: "Atenção", variant: "outline" },
  over: { label: "Excedido", variant: "destructive" },
  "zero-allocation": {
    label: "Sem alocação",
    variant: "outline",
    className: "border-dashed text-muted-foreground",
  },
};

function toInputValue(value: number): string {
  return Number.isFinite(value) ? String(value) : "";
}

function parseAllocationValue(value: string): number {
  const normalized = value.replace(",", ".");
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function BudgetCategoryCard({
  card,
  allocationValue,
  autoFocus,
  error,
  isSaving,
  onAllocationChange,
  onAllocationBlur,
  onAllocationFocus,
  onRemove,
  className,
}: BudgetCategoryCardProps) {
  const allocationInputId = useId();

  const statusMeta = STATUS_META[card.status];
  const utilizationPct = card.allocated > 0 ? Math.min(card.utilizationPct, 100) : 0;

  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    if (!onAllocationBlur) return;
    const allocationValue = parseAllocationValue(event.currentTarget.value);
    if (allocationValue !== card.allocated) {
      onAllocationBlur(allocationValue);
    }
  }

  return (
    <Card
      className={cn(
        "h-full min-w-0 border-border/60 shadow-sm transition-colors",
        card.isInactive && "opacity-75",
        className
      )}
    >
      <div className="flex h-full flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted"
              style={card.color ? { color: card.color } : undefined}
            >
              <DynamicIcon name={card.icon} className="h-5 w-5" />
            </div>

            <div className="min-w-0">
              <h3 className="truncate text-base font-semibold leading-tight">{card.name}</h3>
              <p className="text-xs text-muted-foreground">{formatBRL(card.spent)} gasto</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Badge variant={statusMeta.variant} className={cn("whitespace-nowrap", statusMeta.className)}>
              {statusMeta.label}
            </Badge>

            {onRemove ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-11 w-11 shrink-0 lg:h-8 lg:w-8"
                onClick={onRemove}
                aria-label={`Remover categoria ${card.name}`}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor={allocationInputId} className="text-xs font-medium text-muted-foreground">
              Alocação
            </label>
            <Input
              id={allocationInputId}
              type="number"
              min="0"
              step="0.01"
              value={allocationValue ?? toInputValue(card.allocated)}
              autoFocus={autoFocus}
              disabled={isSaving}
              onChange={(event) => onAllocationChange?.(event.currentTarget.value)}
              onFocus={onAllocationFocus}
              onBlur={handleBlur}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${allocationInputId}-error` : undefined}
              className="h-11 lg:h-10"
            />
            {error ? (
              <p
                id={`${allocationInputId}-error`}
                role="alert"
                className="text-sm text-red-500 lg:text-xs"
              >
                {error}
              </p>
            ) : isSaving ? (
              <p
                role="status"
                aria-live="polite"
                className="text-sm text-muted-foreground lg:text-xs"
              >
                Salvando...
              </p>
            ) : null}
          </div>

          <div className="space-y-1 sm:text-right">
            <p className="text-xs font-medium text-muted-foreground">Gasto</p>
            <p className="text-base font-semibold">{formatBRL(card.spent)}</p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Progresso</span>
            <span>{Math.round(utilizationPct)}%</span>
          </div>
          <Progress value={utilizationPct} />
        </div>

        <div className="flex items-center justify-between text-sm">
          <div className="space-y-0.5">
            <p className="text-xs text-muted-foreground">Alocado</p>
            <p className="font-medium">{formatBRL(card.allocated)}</p>
          </div>
          <div className="space-y-0.5 text-right">
            <p className="text-xs text-muted-foreground">Utilização</p>
            <p className="font-medium">{Math.round(card.utilizationPct)}%</p>
          </div>
        </div>
      </div>
    </Card>
  );
}

export default BudgetCategoryCard;
