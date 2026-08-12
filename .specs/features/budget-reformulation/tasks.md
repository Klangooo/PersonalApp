# Budget Reformulation Tasks

**Design**: [.specs/features/budget-reformulation/design.md](C:/Users/BRFESOA1/OneDrive%20-%20ABB/Projects/PersonalApp/.specs/features/budget-reformulation/design.md)  
**Status**: Done

---

## Execution Plan

### Phase 1: Foundation (Sequential)

```text
T1
```

### Phase 2: UI Surfaces (Parallel OK)

```text
T1 → T2 [P]
T1 → T3 [P]
T1 → T4 [P]
T1 → T5 [P]
```

### Phase 3: Integration (Sequential)

```text
T2, T3, T4, T5 → T6
```

---

## Task Breakdown

### T1: Create budget view-model helpers and unit tests

**What**: Implement canonical budget resolution, spent-grouping, card derivation, and unplanned-total helpers in a reusable module, with unit tests covering the derived monthly behavior.
**Where**: `src/lib/budget.ts`, `src/lib/budget.test.ts`
**Depends on**: None
**Reuses**: `src/lib/utils.ts`, generated Dataverse models/services
**Requirement**: BDGT-01, BDGT-02, BDGT-03, BDGT-04, BDGT-09, BDGT-11, BDGT-12

**Tools**:

- MCP: `filesystem`
- Skill: NONE

**Done when**:

- [ ] Canonical budget lookup returns the record named `"Orçamento Padrão"` with `month`/`year` null
- [ ] Card derivation sorts categories by month utilization and assigns the expected status flags
- [ ] Unplanned total groups expenses without category plus expenses from removed categories
- [ ] Unit tests cover the helper behavior and pass
- [ ] `npm run test` passes for the helper test file

**Tests**: unit
**Gate**: quick

**Verify**:

- Run `npm run test`
- Confirm helper tests fail before implementation and pass after implementation

**Commit**: `feat(budget): add budget view-model helpers`

---

### T2: Create budget summary surfaces

**What**: Build the monthly summary strip and the bottom unplanned summary card.
**Where**: `src/components/budget/BudgetSummaryStrip.tsx`, `src/components/budget/BudgetUnplannedSummaryCard.tsx`
**Depends on**: T1
**Reuses**: `Card`, `CardContent`, `CardHeader`, `CardTitle`, `Progress`, `formatBRL`
**Requirement**: BDGT-09, BDGT-11

**Tools**:

- MCP: `filesystem`
- Skill: NONE

**Done when**:

- [ ] Summary strip shows planned, spent, and remaining values
- [ ] Remaining value switches visual emphasis based on sign
- [ ] Unplanned summary card hides when amount is zero
- [ ] Components follow the existing shadcn card pattern
- [ ] `npm run build` and `npm run lint` pass

**Tests**: none
**Gate**: build

**Verify**:

- Run `npm run build`
- Run `npm run lint`

**Commit**: `feat(budget): add budget summary components`

---

### T3: Create budget category card and grid

**What**: Build the card that shows one category’s allocation/spent status and the responsive grid that orders all cards.
**Where**: `src/components/budget/BudgetCategoryCard.tsx`, `src/components/budget/BudgetPlanGrid.tsx`
**Depends on**: T1
**Reuses**: `Input`, `Badge`, `Progress`, `Button`, `DynamicIcon`
**Requirement**: BDGT-03, BDGT-04, BDGT-05, BDGT-06, BDGT-07

**Tools**:

- MCP: `filesystem`
- Skill: NONE

**Done when**:

- [ ] Each card shows icon, name, allocated amount, spent amount, progress, and badge
- [ ] Zero-allocation cards stay visible with a `Sem alocação` badge
- [ ] Inline allocation edits are emitted through blur handlers
- [ ] Grid renders responsively with 1/2/3 columns as defined in the design
- [ ] `npm run build` and `npm run lint` pass

**Tests**: none
**Gate**: build

**Verify**:

- Run `npm run build`
- Run `npm run lint`

**Commit**: `feat(budget): add budget category grid`

---

### T4: Create budget add-category dialog

**What**: Build the dialog that lists categories not yet in the plan and creates a new budget line item from the selected one.
**Where**: `src/components/budget/BudgetAddCategoryDialog.tsx`
**Depends on**: T1
**Reuses**: `Dialog` primitives, category icon/color rendering
**Requirement**: BDGT-10, BDGT-12

**Tools**:

- MCP: `filesystem`
- Skill: NONE

**Done when**:

- [ ] Dialog only lists active expense categories that are not already in the plan
- [ ] Selecting a category creates or reactivates the corresponding budget-category row with allocation 0
- [ ] Newly added category can be focused for immediate editing by the page wiring
- [ ] `npm run build` and `npm run lint` pass

**Tests**: none
**Gate**: build

**Verify**:

- Run `npm run build`
- Run `npm run lint`

**Commit**: `feat(budget): add budget category picker`

---

### T5: Create budget remove-category dialog

**What**: Build the confirmation dialog that inactivates a budget category instead of deleting it.
**Where**: `src/components/budget/BudgetRemoveCategoryDialog.tsx`
**Depends on**: T1
**Reuses**: `Dialog` primitives, async confirm/error/loading pattern from delete dialogs
**Requirement**: BDGT-08, BDGT-09

**Tools**:

- MCP: `filesystem`
- Skill: NONE

**Done when**:

- [ ] Dialog asks for confirmation before removal
- [ ] Confirming removal inactivates the budget-category row with `statecode = 1`
- [ ] Dialog surfaces errors without closing on failure
- [ ] `npm run build` and `npm run lint` pass

**Tests**: none
**Gate**: build

**Verify**:

- Run `npm run build`
- Run `npm run lint`

**Commit**: `feat(budget): add budget category removal`

---

### T6: Refactor BudgetPage to use the new canonical budget flow

**What**: Rework the budget page to load the canonical global plan, wire auto-save on blur, display the selected month execution view, show the unsaved-changes banner, and compose the new budget components.
**Where**: `src/pages/BudgetPage.tsx`
**Depends on**: T2, T3, T4, T5
**Reuses**: `Cr6ca_budgetsService`, `Cr6ca_budgetcategoriesService`, `Cr6ca_categoriesService`, `Cr6ca_expensesService`, new budget components, `monthKey`
**Requirement**: BDGT-01, BDGT-02, BDGT-03, BDGT-04, BDGT-05, BDGT-06, BDGT-07, BDGT-08, BDGT-09, BDGT-10, BDGT-11, BDGT-12

**Tools**:

- MCP: `filesystem`
- Skill: NONE

**Done when**:

- [ ] Page loads only the canonical `"Orçamento Padrão"` budget and ignores monthly budgets
- [ ] Changing month refreshes only expense data
- [ ] Allocation fields save automatically on blur
- [ ] Month change while an allocation field is dirty shows the unsaved-changes banner
- [ ] Page composes summary, grid, add/remove dialog, and unplanned summary correctly
- [ ] `npm run build` and `npm run lint` pass

**Tests**: none
**Gate**: build

**Verify**:

- Run `npm run build`
- Run `npm run lint`

**Commit**: `feat(budget): refactor budget page for global plan`

---

## Parallel Execution Map

```text
T1
├─→ T2 [P]
├─→ T3 [P]
├─→ T4 [P]
└─→ T5 [P]

T2, T3, T4, T5 ──→ T6
```

---

## Task Granularity Check

| Task | Scope | Status |
| --- | --- | --- |
| T1: budget helpers | 1 helper module + test file | ✅ Granular |
| T2: summary surfaces | 2 related UI components | ✅ Granular |
| T3: card and grid | 2 related UI components | ✅ Granular |
| T4: add dialog | 1 dialog component | ✅ Granular |
| T5: remove dialog | 1 dialog component | ✅ Granular |
| T6: BudgetPage refactor | 1 page file | ✅ Granular |

---

## Diagram-Definition Cross-Check

| Task | Depends On (task body) | Diagram Shows | Status |
| --- | --- | --- | --- |
| T1 | None | Root node | ✅ Match |
| T2 | T1 | T1 → T2 | ✅ Match |
| T3 | T1 | T1 → T3 | ✅ Match |
| T4 | T1 | T1 → T4 | ✅ Match |
| T5 | T1 | T1 → T5 | ✅ Match |
| T6 | T2, T3, T4, T5 | T2, T3, T4, T5 → T6 | ✅ Match |

---

## Test Co-location Validation

**Validation basis**: no `.specs/codebase/TESTING.md` was present, so this feature uses the user-approved validation set: `npm run test` for unit-tested logic, and `npm run build` + `npm run lint` for UI/page tasks.

| Task | Code Layer Created/Modified | Matrix Requires | Task Says | Status |
| --- | --- | --- | --- | --- |
| T1 | pure helper module | unit | unit | ✅ OK |
| T2 | UI components | none | none | ✅ OK |
| T3 | UI components | none | none | ✅ OK |
| T4 | UI component/dialog | none | none | ✅ OK |
| T5 | UI component/dialog | none | none | ✅ OK |
| T6 | page orchestration | none | none | ✅ OK |
