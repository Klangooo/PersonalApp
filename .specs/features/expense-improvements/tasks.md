# Expense Improvements — Tasks

**Design**: `.specs/features/expense-improvements/design.md`
**Status**: Draft

---

## Test Setup

- **Framework**: Vitest
- **Escopo**: Funções puras em `src/lib/expense-helpers.ts`
- **Gate rápido**: `npx vitest run` (unit tests)
- **Gate build**: `tsc -b && vite build`
- **Gate lint**: `eslint .`

---

## Execution Plan

```
Phase 1 — Foundation (Sequential):
  T1 → T2 → T3

Phase 2 — Core Logic + Schema (Paralelo):
  T3 completo, então:
    ├── T4 [P]  (funções puras + testes)
    └── T5 [P]  (campo Dataverse + model)

Phase 3 — Components (Paralelo, após T4 e T5):
  T4 + T5 completos, então:
    ├── T6 [P]  (DeleteExpenseDialog)
    └── T7 [P]  (KPI cards em ExpensesPage)

Phase 4 — Integração (Sequential):
  T6 + T7 completos, então:
    T8 → T9
```

```
T1 ──→ T2 ──→ T3 ──┬──→ T4 [P] ──┬──→ T6 [P] ──┬──→ T8 ──→ T9
                   └──→ T5 [P] ──┘  └──→ T7 [P] ──┘
```

---

## Task Breakdown

### T1: Configurar Vitest no projeto

**What**: Instalar e configurar Vitest como test runner para testes unitários de funções puras
**Where**: `package.json`, `vite.config.ts`, `src/lib/__tests__/` (diretório)
**Depends on**: None
**Reuses**: `vite.config.ts` existente
**Requirement**: N/A (infraestrutura)

**Done when**:
- [ ] `vitest` e `@vitest/ui` adicionados às `devDependencies`
- [ ] `vite.config.ts` com bloco `test: { environment: 'node' }` configurado
- [ ] Script `"test": "vitest run"` adicionado ao `package.json`
- [ ] Diretório `src/lib/__tests__/` criado
- [ ] Gate build passa: `tsc -b && vite build`

**Tests**: none (infraestrutura)
**Gate**: build

**Commit**: `chore(tests): configure vitest for unit tests`

---

### T2: Adicionar campo `cr6ca_group_id` ao modelo Dataverse

**What**: Adicionar campo `cr6ca_group_id` (String, 100 chars) à tabela `cr6ca_expenses` no Dataverse via MCP
**Where**: Dataverse (MCP) → reflete em `src/generated/models/Cr6ca_expensesModel.ts`
**Depends on**: None
**Reuses**: Padrão de campos existentes em `Cr6ca_expensesModel.ts`
**Requirement**: EXP-01, EXP-03, EXP-04

**Done when**:
- [ ] Campo `cr6ca_group_id` criado no Dataverse com tipo String, 100 chars, não obrigatório
- [ ] `Cr6ca_expensesModel.ts` atualizado com `cr6ca_group_id?: string` em `Cr6ca_expensesBase`
- [ ] Gate build passa: `tsc -b && vite build`

**Tests**: none
**Gate**: build

**Commit**: `feat(dataverse): add cr6ca_group_id field to expenses table`

---

### T3: Remover tipo `Pontual` de `expense-helpers.ts`

**What**: Remover `Pontual` do enum `ExpenseType` e da função `typeLabel`
**Where**: `src/lib/expense-helpers.ts`
**Depends on**: T2 (garante que model está atualizado antes de outras mudanças no helper)
**Reuses**: `ExpenseType` e `typeLabel` existentes
**Requirement**: EXP-08

**Done when**:
- [ ] `ExpenseType.Pontual` removido do objeto `ExpenseType`
- [ ] `case ExpenseType.Pontual` removido de `typeLabel`
- [ ] Gate build passa: `tsc -b && vite build` (nenhum import de `Pontual` quebra)

**Tests**: none
**Gate**: build

**Commit**: `feat(expenses): remove Pontual expense type`

---

### T4: Implementar funções de automação e KPI em `expense-helpers.ts` [P]

**What**: Adicionar 4 funções puras a `expense-helpers.ts`: `generateGroupId`, `buildFixedOccurrences`, `buildInstallmentOccurrences`, `topCategoryByExpense`, `totalInstallmentsAmount` — e criar testes unitários completos
**Where**:
  - `src/lib/expense-helpers.ts` (produção)
  - `src/lib/__tests__/expense-helpers.test.ts` (testes)
**Depends on**: T3
**Reuses**: Lógica de datas de `buildMonthFilter` (mesmo arquivo)
**Requirement**: EXP-01, EXP-04, EXP-05, EXP-07, EXP-09, EXP-10

**Interfaces a implementar**:

```typescript
generateGroupId(): string
// → crypto.randomUUID()

buildFixedOccurrences(baseDate: string, groupId: string): Array<{ date: string }>
// baseDate = "YYYY-MM-DD"
// → retorna 7 itens: mês M até M+6 (mesmo dia do mês, avança mês a mês)

buildInstallmentOccurrences(
  baseDate: string,
  installmentNumber: number,
  totalInstallments: number,
  groupId: string
): Array<{ date: string; installmentNumber: number }>
// → retorna totalInstallments itens
// parcela installmentNumber cai em baseDate
// parcelas anteriores: baseDate - (N-installmentNumber) meses
// parcelas posteriores: baseDate + (N-installmentNumber) meses

topCategoryByExpense(
  expenses: Cr6ca_expenses[],
  categoryMap: Map<string, Cr6ca_categories>
): { name: string; total: number } | null
// → agrupa por _cr6ca_category_value, soma cr6ca_amount, retorna maior

totalInstallmentsAmount(expenses: Cr6ca_expenses[]): number
// → soma cr6ca_amount de despesas com cr6ca_expense_type === ExpenseType.Parcelada
```

**Casos de teste obrigatórios**:
- `buildFixedOccurrences`: base nov → cruza para ano seguinte (nov→mai)
- `buildFixedOccurrences`: base jan → gera jan a jul
- `buildInstallmentOccurrences`: parcela 2/10 em maio → parcela 1 em abr, parcela 3 em jun... parcela 10 em jan+1
- `buildInstallmentOccurrences`: parcela 1/3 → sem retroativas
- `buildInstallmentOccurrences`: parcela 10/10 → 9 retroativas + 1 atual
- `topCategoryByExpense`: retorna categoria com maior soma
- `topCategoryByExpense`: retorna null se expenses vazio
- `totalInstallmentsAmount`: soma apenas parceladas, ignora outras

**Done when**:
- [ ] Todas as 5 funções implementadas e exportadas
- [ ] Gate unit passa: `npx vitest run` — todos os testes dos casos acima passam
- [ ] Gate build passa: `tsc -b && vite build`

**Tests**: unit
**Gate**: quick (`npx vitest run`)

**Commit**: `feat(expense-helpers): add automation and KPI helper functions`

---

### T5: Atualizar `ExpenseFormDialog.tsx` — remoção de Pontual e lógica de salvamento em lote [P]

**What**: Modificar `ExpenseFormDialog` para: (1) remover `<SelectItem Pontual>` do formulário e do filtro, (2) na criação de Fixa usar `buildFixedOccurrences` + `Promise.all` de creates, (3) na criação de Parcelada usar `buildInstallmentOccurrences` + `Promise.all` de creates, (4) na edição de Fixa/Parcelada com `group_id`, buscar registros futuros e propagar o novo valor
**Where**: `src/components/expenses/ExpenseFormDialog.tsx`
**Depends on**: T4
**Reuses**: `Cr6ca_expensesService`, `buildFixedOccurrences`, `buildInstallmentOccurrences`, `generateGroupId`
**Requirement**: EXP-01, EXP-02, EXP-04, EXP-06, EXP-07, EXP-08

**Comportamento de edição (propagar futuras)**:
- Se despesa tem `cr6ca_group_id` e é Fixa ou Parcelada:
  - Busca `getAll` com filtro: `cr6ca_group_id eq '{id}' and cr6ca_expense_date gt '{dataAtual}'`
  - Faz `Promise.all` de `update` nos registros futuros (só `cr6ca_amount` e `cr6ca_notes`)
- Se não tem `group_id`: edita só o registro atual (legado)

**Done when**:
- [ ] `<SelectItem Pontual>` removido do formulário
- [ ] Criação de Fixa gera 7 registros com `group_id` compartilhado
- [ ] Criação de Parcelada gera N registros com `group_id` compartilhado e `installment_number` correto
- [ ] Edição com `group_id` propaga `amount` e `notes` para registros futuros
- [ ] Edição sem `group_id` mantém comportamento atual
- [ ] Gate build passa: `tsc -b && vite build`

**Tests**: none (componente React — fora do escopo Vitest desta feature)
**Gate**: build

**Commit**: `feat(expenses): batch create for fixed and installment expenses`

---

### T6: Criar componente `DeleteExpenseDialog.tsx` [P]

**What**: Novo componente de diálogo de confirmação para exclusão de despesas fixas, com opções "Excluir só esta" e "Excluir esta e futuras"
**Where**: `src/components/expenses/DeleteExpenseDialog.tsx` (novo arquivo)
**Depends on**: T3
**Reuses**: `Dialog`, `Button`, `DialogHeader`, `DialogFooter` (shadcn/ui)
**Requirement**: EXP-03

**Interface do componente**:
```typescript
interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expense: Cr6ca_expenses;
  onDeleted: () => void;
}
```

**Comportamento**:
- "Excluir só esta": `Cr6ca_expensesService.delete(expense.cr6ca_expenseid)` → `onDeleted()`
- "Excluir esta e futuras": busca `getAll` com `cr6ca_group_id eq '{id}' and cr6ca_expense_date ge '{dataAtual}'` → `Promise.all` deletes → `onDeleted()`
- Se `cr6ca_group_id` não existe: exibe apenas "Excluir" (sem opção de futuras)

**Done when**:
- [ ] Componente renderiza com as duas opções quando `group_id` existe
- [ ] Componente renderiza com opção única quando `group_id` não existe
- [ ] Exclusão em lote funciona via `Promise.all`
- [ ] `onDeleted` chamado após sucesso
- [ ] Gate build passa: `tsc -b && vite build`

**Tests**: none
**Gate**: build

**Commit**: `feat(expenses): add DeleteExpenseDialog with bulk delete support`

---

### T7: Atualizar cards KPI em `ExpensesPage.tsx` [P]

**What**: Substituir cards "Quantidade de despesas" e "Maior despesa do mês" pelos novos cards "Compras parceladas" e "Categoria com maior despesa"
**Where**: `src/pages/ExpensesPage.tsx`
**Depends on**: T4
**Reuses**: `topCategoryByExpense`, `totalInstallmentsAmount` (de T4), `categoryMap`, `formatBRL`
**Requirement**: EXP-09, EXP-10

**Done when**:
- [ ] Card "Quantidade de despesas" substituído por "Compras parceladas" com valor de `totalInstallmentsAmount(expenses)`
- [ ] Card "Maior despesa do mês" substituído por "Categoria com maior despesa" com nome da categoria e valor de `topCategoryByExpense(expenses, categoryMap)`
- [ ] Estado vazio tratado (sem despesas → "—" ou "Sem despesas")
- [ ] Gate build passa: `tsc -b && vite build`

**Tests**: none
**Gate**: build

**Commit**: `feat(expenses): update KPI cards to top-category and installments total`

---

### T8: Integrar `DeleteExpenseDialog` em `ExpensesPage.tsx`

**What**: Conectar o novo `DeleteExpenseDialog` ao fluxo de exclusão da página, substituindo `window.confirm` para despesas fixas
**Where**: `src/pages/ExpensesPage.tsx`
**Depends on**: T6, T7
**Reuses**: `DeleteExpenseDialog`, state pattern existente (`dialogOpen`, `editingExpense`)
**Requirement**: EXP-03

**Mudanças**:
- Adicionar states: `deleteDialogOpen: boolean`, `deletingExpense: Cr6ca_expenses | null`
- `handleDelete`: se `expense.cr6ca_expense_type === ExpenseType.Fixa` → abre `DeleteExpenseDialog`; senão, mantém `window.confirm` atual
- Remover `Pontual` do filtro de tipo no `<Select>`

**Done when**:
- [ ] `DeleteExpenseDialog` renderizado na página com props corretas
- [ ] Despesas fixas abrem o novo dialog ao excluir
- [ ] Demais tipos mantêm `window.confirm`
- [ ] `Pontual` removido do filtro de tipo
- [ ] Gate build passa: `tsc -b && vite build`

**Tests**: none
**Gate**: build

**Commit**: `feat(expenses): integrate delete dialog and remove Pontual from filter`

---

### T9: Smoke test manual + atualizar traceability na spec

**What**: Verificar manualmente os fluxos principais e atualizar o `Requirement Traceability` em `spec.md` com status final
**Where**: App (browser) + `.specs/features/expense-improvements/spec.md`
**Depends on**: T8
**Reuses**: —
**Requirement**: Todos (EXP-01 a EXP-10)

**Checklist de smoke test**:
- [ ] Criar despesa fixa → confirmar 7 registros no mês atual + 6 futuros
- [ ] Editar valor de despesa fixa → confirmar que meses futuros foram atualizados
- [ ] Excluir despesa fixa → dialog aparece com 2 opções; "esta e futuras" remove todas
- [ ] Criar despesa parcelada 2/10 → confirmar parcela 1 no mês anterior, parcela 3 no mês seguinte...
- [ ] Card "Categoria com maior despesa" mostra categoria correta
- [ ] Card "Compras parceladas" mostra soma correta
- [ ] Tipo "Pontual" não aparece no formulário nem no filtro
- [ ] Spec `Requirement Traceability` atualizada com status `Verified`

**Tests**: manual
**Gate**: manual

**Commit**: `docs(specs): mark expense-improvements requirements as verified`

---

## Parallel Execution Map

```
Phase 1 (Sequential — Infraestrutura):
  T1 (vitest setup) → independente
  T2 (Dataverse field) → independente

Phase 2 (Sequential — Limpeza base):
  T2 completo → T3 (remove Pontual do helper)

Phase 3 (Paralelo — Core Logic):
  T3 completo, então em paralelo:
    ├── T4 [P]  funções puras + testes
    └── T5 [P]  form dialog (batch create/edit)

Phase 4 (Paralelo — Components):
  T4 + T5 completos, então em paralelo:
    ├── T6 [P]  DeleteExpenseDialog
    └── T7 [P]  KPI cards

Phase 5 (Sequential — Integração + Validação):
  T6 + T7 completos → T8 → T9
```

> **Nota**: T1 e T2 não têm dependência entre si e podem rodar em paralelo também.

---

## Task Granularity Check

| Task | Escopo | Status |
|---|---|---|
| T1: Configurar Vitest | 1 setup (package.json + vite.config) | ✅ Granular |
| T2: Campo Dataverse + model | 1 campo + 1 linha no model | ✅ Granular |
| T3: Remover Pontual do helper | 1 arquivo, 2 linhas | ✅ Granular |
| T4: Funções puras + testes | 5 funções + testes no mesmo arquivo | ✅ Granular (mesmo arquivo, coesas) |
| T5: Form dialog (batch) | 1 componente, lógica de salvamento | ✅ Granular |
| T6: DeleteExpenseDialog | 1 novo componente | ✅ Granular |
| T7: KPI cards | 2 cards no mesmo componente/arquivo | ✅ Granular (mesmo arquivo, coesos) |
| T8: Integrar delete dialog | 1 arquivo, conecta T6 ao fluxo | ✅ Granular |
| T9: Smoke test + traceability | 1 validação + 1 doc update | ✅ Granular |

---

## Diagram-Definition Cross-Check

| Task | Depends On (body) | Diagrama mostra | Status |
|---|---|---|---|
| T1 | None | Início independente | ✅ |
| T2 | None | Início independente | ✅ |
| T3 | T2 | T2 → T3 | ✅ |
| T4 [P] | T3 | T3 → T4 | ✅ |
| T5 [P] | T4 | T4 → T5 | ✅ |
| T6 [P] | T3 | T3 → T6 | ✅ |
| T7 [P] | T4 | T4 → T7 | ✅ |
| T8 | T6, T7 | T6 + T7 → T8 | ✅ |
| T9 | T8 | T8 → T9 | ✅ |

---

## Test Co-location Validation

> Escopo de testes: apenas funções puras em `expense-helpers.ts` (Vitest). Componentes React: `Tests: none` é válido.

| Task | Camada criada/modificada | Requer teste | Task diz | Status |
|---|---|---|---|---|
| T1 | Infraestrutura (config) | none | none | ✅ |
| T2 | Schema Dataverse + model (gerado) | none | none | ✅ |
| T3 | Helper puro (remoção de case) | none (remoção trivial) | none | ✅ |
| T4 | Funções puras em `expense-helpers.ts` | unit | unit | ✅ |
| T5 | Componente React | none (fora escopo Vitest) | none | ✅ |
| T6 | Componente React | none (fora escopo Vitest) | none | ✅ |
| T7 | Componente React | none (fora escopo Vitest) | none | ✅ |
| T8 | Componente React (integração UI) | none | none | ✅ |
| T9 | Documentação + smoke manual | manual | manual | ✅ |

---

## Requirement Traceability (Tasks)

| Requirement ID | Story | Implementado em |
|---|---|---|
| EXP-01 | Preenchimento auto fixas | T4, T5 |
| EXP-02 | Edição propaga futuras (fixas) | T5 |
| EXP-03 | Exclusão com confirmação | T6, T8 |
| EXP-04 | Preenchimento auto parceladas | T4, T5 |
| EXP-05 | Parcelas retroativas | T4, T5 |
| EXP-06 | Edição propaga futuras (parceladas) | T5 |
| EXP-07 | Identificação "Parcela N/X" | T5 |
| EXP-08 | Remoção tipo Pontual | T3, T5, T8 |
| EXP-09 | Card categoria com maior despesa | T4, T7 |
| EXP-10 | Card compras parceladas | T4, T7 |

**Coverage**: 10/10 mapeados ✅
