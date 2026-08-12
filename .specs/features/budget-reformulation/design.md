# Budget Reformulation Design

**Spec**: [.specs/features/budget-reformulation/spec.md](C:/Users/BRFESOA1/OneDrive%20-%20ABB/Projects/PersonalApp/.specs/features/budget-reformulation/spec.md)  
**Status**: Approved

---

## Architecture Overview

The budget page stays as a single screen, but its responsibilities split into:

1. resolve/load the canonical global budget plan
2. fetch the selected month's expenses
3. derive per-card view models
4. handle inline allocation edits with auto-save on blur
5. manage add/remove category actions through dialogs

The core idea is to separate **plan data** from **month execution data**:
- the plan is global and reusable
- the month selector only changes the expense query
- card order and status are derived from the selected month

```mermaid
graph TD
  A[BudgetPage] --> B[Resolve global budget plan]
  A --> C[Fetch active expense categories]
  A --> D[Fetch expenses for selected month]
  B --> E[Fetch active budgetcategories]
  C --> F[Build available-category list]
  D --> G[Group spent by category]
  E --> H[Build allocation map]
  H --> I[Derive Budget Card View Models]
  G --> I
  F --> J[Add Category Dialog]
  I --> K[Budget Grid]
  I --> L[Unplanned Summary Card]
  K --> M[Inline edit on blur]
  M --> B
  K --> N[Remove category dialog]
  N --> B
```

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
| --- | --- | --- |
| Budget page baseline | [src/pages/BudgetPage.tsx](C:/Users/BRFESOA1/OneDrive%20-%20ABB/Projects/PersonalApp/PersonalApp/src/pages/BudgetPage.tsx) | Rework the page instead of creating a parallel budget screen |
| Currency/date helpers | [src/lib/utils.ts](C:/Users/BRFESOA1/OneDrive%20-%20ABB/Projects/PersonalApp/PersonalApp/src/lib/utils.ts) | Reuse `formatBRL` and `monthKey` |
| Dialog primitives | [src/components/ui/dialog.tsx](C:/Users/BRFESOA1/OneDrive%20-%20ABB/Projects/PersonalApp/PersonalApp/src/components/ui/dialog.tsx) | Use for add/remove confirmation flows |
| Delete confirmation pattern | [src/components/expenses/DeleteExpenseDialog.tsx](C:/Users/BRFESOA1/OneDrive%20-%20ABB/Projects/PersonalApp/PersonalApp/src/components/expenses/DeleteExpenseDialog.tsx) | Mirror the async confirm/error/loading structure |
| Card/Badge/Input/Progress/Button | `src/components/ui/*` | Reuse the existing shadcn composition style |
| Icon rendering | `src/lib/icon.ts` | Keep category icons consistent with the rest of the app |
| Generated Dataverse services | `Cr6ca_budgetsService`, `Cr6ca_budgetcategoriesService`, `Cr6ca_categoriesService`, `Cr6ca_expensesService` | Keep data access in the generated service layer |

### Integration Points

| System | Integration Method |
| --- | --- |
| Dataverse budgets | Load/update the single active record identified as `"Orçamento Padrão"` with `month`/`year` null |
| Dataverse budget categories | Use as the plan line items; update allocation, inactivate on removal, reactivate on re-add |
| Dataverse expenses | Query only the selected month and derive the execution view from the result set |

---

## Components

### `BudgetPage`

- **Purpose**: orchestrate the whole screen and own the query / mutation flow
- **Location**: [src/pages/BudgetPage.tsx](C:/Users/BRFESOA1/OneDrive%20-%20ABB/Projects/PersonalApp/PersonalApp/src/pages/BudgetPage.tsx)
- **Interfaces**:
  - none; page component
- **Dependencies**:
  - budget resolution helpers
  - Dataverse services
  - local state for selected month, dirty inputs, loading, and errors
- **Reuses**:
  - existing page layout pattern and UI primitives

### `BudgetSummaryStrip`

- **Purpose**: display total planned, month spent, and remaining balance
- **Location**: `src/components/budget/BudgetSummaryStrip.tsx`
- **Interfaces**:
  - `BudgetSummaryStrip({ planned, spent, remaining }: Props)`
- **Dependencies**:
  - `formatBRL`
- **Reuses**:
  - `Card`, `CardContent`, `CardHeader`, `CardTitle`, `Progress`

### `BudgetPlanGrid`

- **Purpose**: render the responsive card grid and sorting behavior
- **Location**: `src/components/budget/BudgetPlanGrid.tsx`
- **Interfaces**:
  - `BudgetPlanGrid({ cards, onEdit, onRemove }: Props)`
- **Dependencies**:
  - view-model list prepared by the page
- **Reuses**:
  - `grid-cols-1 md:grid-cols-2 xl:grid-cols-3` style pattern

### `BudgetCategoryCard`

- **Purpose**: show one category card with icon, allocation input, spent amount, progress, and badges
- **Location**: `src/components/budget/BudgetCategoryCard.tsx`
- **Interfaces**:
  - `BudgetCategoryCard({ card, onAllocationBlur, onRemove }: Props)`
- **Dependencies**:
  - one category view model
  - inline dirty state
- **Reuses**:
  - `Input`, `Badge`, `Progress`, `Button`, `DynamicIcon`
  - confirmation flow pattern from delete dialogs

### `BudgetAddCategoryDialog`

- **Purpose**: allow adding a category that is not yet in the plan
- **Location**: `src/components/budget/BudgetAddCategoryDialog.tsx`
- **Interfaces**:
  - `BudgetAddCategoryDialog({ open, availableCategories, onSelect, onOpenChange }: Props)`
- **Dependencies**:
  - available categories list computed from active categories minus plan categories
- **Reuses**:
  - `Dialog` primitives
  - existing category icon/color rendering

### `BudgetUnplannedSummaryCard`

- **Purpose**: show the aggregated "Fora do Planejamento" total at the bottom
- **Location**: `src/components/budget/BudgetUnplannedSummaryCard.tsx`
- **Interfaces**:
  - `BudgetUnplannedSummaryCard({ amount }: Props)`
- **Dependencies**:
  - derived unplanned total for the selected month
- **Reuses**:
  - `Card` styling and `formatBRL`

### `budgetViewModel` helpers

- **Purpose**: keep the screen logic readable and testable
- **Location**: `src/lib/budget.ts`
- **Interfaces**:
  - `buildBudgetCards(...)`
  - `calculateUnplannedTotal(...)`
  - `resolveCanonicalBudget(...)`
  - `groupSpentByCategory(...)`
- **Dependencies**:
  - raw Dataverse records
- **Reuses**:
  - pure computation only; no UI dependencies

---

## Data Models

### Budget plan record

```ts
interface GlobalBudgetPlan {
  id: string;
  name: string;
  isCanonical: boolean;
}
```

**Source**: `cr6ca_budgets`  
**Rules**:
- canonical record name is fixed as `"Orçamento Padrão"`
- `cr6ca_month` and `cr6ca_year` stay null
- the selected month does not change this record

### Budget card view model

```ts
interface BudgetCardViewModel {
  categoryId: string;
  budgetCategoryId: string;
  name: string;
  color?: string;
  icon?: string;
  allocated: number;
  spent: number;
  utilizationPct: number;
  status: "ok" | "warning" | "over" | "zero-allocation";
  isInactive: boolean;
}
```

### Budget screen state

```ts
interface BudgetPageState {
  selectedMonth: string;
  budgetPlanId: string | null;
  dirtyAllocations: Record<string, string>;
  loadingPlan: boolean;
  loadingExpenses: boolean;
  savingCategoryIds: Record<string, boolean>;
  error: string | null;
  unsavedEditWarning: boolean;
}
```

---

## Data Flow

### Initial load

1. load active expense categories
2. resolve the canonical budget plan
3. load active `budgetcategories` for the canonical plan
4. load expenses for the selected month
5. derive the cards and the unplanned total

### Inline edit

1. user edits allocation value in one card
2. local field state updates immediately
3. on blur, persist the single field with `update`
4. if the category does not exist yet, create the line item first
5. refresh only plan data, not the expense query

### Month change

1. if a field is still focused and dirty, show the unsaved-changes banner
2. otherwise update `selectedMonth`
3. reload only the month expense query
4. keep the plan and allocations unchanged

### Add / remove category

1. open dialog
2. mutate `budgetcategories`
3. refresh the plan data
4. recalculate the available-category list

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
| --- | --- | --- |
| Canonical budget query fails | show page-level error banner and retry action | user sees a clear failure state |
| Inline allocation save fails | keep the dirty value in the input and show inline error on the card | user can retry without losing data |
| Add/remove category fails | show error inside the dialog and keep it open | user can correct or retry |
| Expense query fails | keep the plan visible and show month-data error state | user still sees allocations |
| No canonical budget exists | show empty state instead of error | user can start the plan from scratch |

---

## Tech Decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| Canonical budget lookup | fixed name `"Orçamento Padrão"` + null month/year | simple, explicit, no schema change |
| Plan creation timing | lazy creation on first add | matches the "start from zero" decision |
| Allocation save trigger | blur | removes the need for a global save button |
| UI density | card grid with compact card content | fits more categories on screen at once |
| Month switching | expense reload only | keeps plan data stable and reduces unnecessary fetches |
| Unplanned expenses | aggregated total only | keeps the screen cleaner and avoids extra branching |
| Zero allocation cards | visible with `Sem alocação` badge | preserves visibility of categories that need attention |
| Legacy monthly budgets | ignored | avoids migration complexity and respects the approved decision |

---

## Implementation Notes

- The current budget page should be refactored, not duplicated.
- Card derivation should happen from pure helpers so the ordering/status logic stays testable.
- The remove action should update `statecode` to inactive, not delete rows.
- The add flow should reuse an inactive link if one exists, instead of creating duplicates.
- The month selector must not mutate the canonical budget plan.
