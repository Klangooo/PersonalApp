import { BudgetCategoryCard } from "@/components/budget/BudgetCategoryCard";
import type { BudgetCardViewModel } from "@/lib/budget";
import { cn } from "@/lib/utils";

export interface BudgetPlanGridProps {
  cards: BudgetCardViewModel[];
  allocationValues?: Record<string, string>;
  autoFocusBudgetCategoryId?: string | null;
  errorByBudgetCategoryId?: Record<string, string | null | undefined>;
  savingByBudgetCategoryId?: Record<string, boolean>;
  onEdit?: (card: BudgetCardViewModel, allocation: number) => void;
  onAllocationChange?: (card: BudgetCardViewModel, allocationValue: string) => void;
  onAllocationFocus?: (card: BudgetCardViewModel) => void;
  onRemove?: (card: BudgetCardViewModel) => void;
  className?: string;
}

export function BudgetPlanGrid({
  cards,
  allocationValues,
  autoFocusBudgetCategoryId,
  errorByBudgetCategoryId,
  savingByBudgetCategoryId,
  onEdit,
  onAllocationChange,
  onAllocationFocus,
  onRemove,
  className,
}: BudgetPlanGridProps) {
  return (
    <div className={cn("grid gap-4 md:grid-cols-2 xl:grid-cols-3", className)}>
      {cards.map((card) => (
        <BudgetCategoryCard
          key={card.budgetCategoryId}
          card={card}
          allocationValue={allocationValues?.[card.budgetCategoryId]}
          autoFocus={autoFocusBudgetCategoryId === card.budgetCategoryId}
          error={errorByBudgetCategoryId?.[card.budgetCategoryId]}
          isSaving={savingByBudgetCategoryId?.[card.budgetCategoryId] ?? false}
          onAllocationChange={
            onAllocationChange ? (allocationValue) => onAllocationChange(card, allocationValue) : undefined
          }
          onAllocationBlur={onEdit ? (allocation) => onEdit(card, allocation) : undefined}
          onAllocationFocus={onAllocationFocus ? () => onAllocationFocus(card) : undefined}
          onRemove={onRemove ? () => onRemove(card) : undefined}
        />
      ))}
    </div>
  );
}

export default BudgetPlanGrid;
