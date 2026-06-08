# Expense Improvements — Design

**Spec**: `.specs/features/expense-improvements/spec.md`
**Status**: Draft

---

## Architecture Overview

As melhorias são cirúrgicas — não exigem novos serviços ou contextos. A lógica central vai para `expense-helpers.ts` (funções puras de geração de registros) e os componentes existentes são estendidos.

O único dado novo necessário é um campo `cr6ca_group_id` no Dataverse para ligar registros relacionados (fixas e parceladas), habilitando propagação de edição e exclusão em lote.

```mermaid
graph TD
    A[ExpenseFormDialog] -->|chama| B[buildFixedOccurrences]
    A -->|chama| C[buildInstallmentOccurrences]
    B --> D[Cr6ca_expensesService.create ×7]
    C --> E[Cr6ca_expensesService.create ×N]
    A -->|edita| F[Cr6ca_expensesService.getAll filtrando group_id + data futura]
    F --> G[Cr6ca_expensesService.update ×N]

    H[ExpensesPage] -->|delete fixa| I[DeleteExpenseDialog]
    I -->|confirma futuras| J[Cr6ca_expensesService.getAll filtrando group_id + data futura]
    J --> K[Cr6ca_expensesService.delete ×N]

    H -->|KPI card| L[topCategoryByExpense]
    H -->|KPI card| M[totalInstallmentsAmount]
```

---

## Dataverse Schema Change

### Novo campo: `cr6ca_group_id`

- **Tabela**: `cr6ca_expenses`
- **Tipo**: String (texto simples, 100 chars)
- **Propósito**: Identificador UUID gerado no frontend para agrupar todos os registros criados juntos (fixas = 7 registros / parceladas = N registros). Permite filtrar "registros futuros do mesmo grupo".
- **Obrigatório**: Não — despesas avulsas não terão o campo preenchido.

> ⚠️ Após criar o campo no Dataverse, regenerar o model via `pac power-apps generate-model` para o `Cr6ca_expensesModel.ts` incluir `cr6ca_group_id?: string`.

---

## Code Reuse Analysis

### Existing Components to Leverage

| Componente | Localização | Como reutilizar |
|---|---|---|
| `Cr6ca_expensesService` | `src/generated/services/Cr6ca_expensesService.ts` | `create`, `update`, `getAll` para operações em lote |
| `buildMonthFilter` | `src/lib/expense-helpers.ts` | Reutilizar lógica de manipulação de datas |
| `ExpenseType` | `src/lib/expense-helpers.ts` | Estender — remover `Pontual`, manter demais |
| `formatBRL` | `src/lib/utils.ts` | Cards de KPI |
| `Dialog` (shadcn) | `src/components/ui/dialog` | Novo `DeleteExpenseDialog` |
| `categoryMap` | `ExpensesPage.tsx` | Lookup de nome da categoria para card KPI |

### Integration Points

| Sistema | Método |
|---|---|
| Dataverse `cr6ca_expenses` | Leitura por `group_id` com filtro OData `cr6ca_group_id eq '{id}' and cr6ca_expense_date gt '{data}'` |

---

## Components

### `expense-helpers.ts` — Novas funções

- **Purpose**: Lógica pura de geração de datas/payloads para fixas e parceladas + cálculos de KPI
- **Location**: `src/lib/expense-helpers.ts`
- **Interfaces**:
  - `generateGroupId(): string` — retorna `crypto.randomUUID()`
  - `buildFixedOccurrences(baseDate: string, groupId: string): Array<{date: string}>` — retorna 7 objetos com datas de M até M+6
  - `buildInstallmentOccurrences(baseDate: string, installmentNumber: number, totalInstallments: number, groupId: string): Array<{date: string, installmentNumber: number}>` — retorna N objetos com datas calculadas retroativamente e à frente
  - `topCategoryByExpense(expenses: Cr6ca_expenses[], categoryMap: Map<string, Cr6ca_categories>): { name: string; total: number } | null` — para card KPI
  - `totalInstallmentsAmount(expenses: Cr6ca_expenses[]): number` — para card KPI
- **Reuses**: Lógica de `buildMonthFilter` para manipulação de datas

### `ExpenseFormDialog.tsx` — Extensões

- **Purpose**: Formulário de criação/edição de despesas — passa a criar múltiplos registros
- **Location**: `src/components/expenses/ExpenseFormDialog.tsx`
- **Mudanças**:
  - Remover `<SelectItem value={String(ExpenseType.Pontual)}>` do formulário
  - `handleSubmit` para **criação**:
    - Fixa → chama `buildFixedOccurrences` → `Promise.all` de 7 `create`s
    - Parcelada → chama `buildInstallmentOccurrences` → `Promise.all` de N `create`s
    - Variável → comportamento atual (1 `create`)
  - `handleSubmit` para **edição**:
    - Se Fixa ou Parcelada e tem `group_id`: busca registros futuros do mesmo grupo → `Promise.all` de `update`s
    - Se não tem `group_id` (registro legado): comportamento atual (1 `update`)
  - Props: sem mudança de interface externa (`onSaved` continua)
- **Reuses**: `buildFixedOccurrences`, `buildInstallmentOccurrences`, `generateGroupId`

### `DeleteExpenseDialog.tsx` — Novo componente

- **Purpose**: Dialog de confirmação para exclusão de despesas fixas com opção de remover futuras
- **Location**: `src/components/expenses/DeleteExpenseDialog.tsx`
- **Interfaces**:
  - Props: `{ open, onOpenChange, expense: Cr6ca_expenses, onDeleted: () => void }`
  - Opções exibidas: "Excluir só esta" / "Excluir esta e futuras"
  - Ao confirmar "esta e futuras": busca `group_id` → filtra registros futuros → `Promise.all` deletes
- **Reuses**: `Dialog`, `Button` (shadcn/ui)

### `ExpensesPage.tsx` — Mudanças nos KPIs e exclusão

- **Purpose**: Página principal de despesas
- **Location**: `src/pages/ExpensesPage.tsx`
- **Mudanças**:
  - Substituir card "Quantidade de despesas" (`count`) → **"Compras parceladas"** (`totalInstallmentsAmount(expenses)`)
  - Substituir card "Maior despesa do mês" (`maxExpense`) → **"Categoria com maior despesa"** (`topCategoryByExpense(expenses, categoryMap)`)
  - `handleDelete`: para Fixa com `group_id`, abrir `DeleteExpenseDialog` em vez de `window.confirm`; para demais, manter `window.confirm` atual
  - Remover `Pontual` do filtro de tipo
- **Reuses**: `DeleteExpenseDialog`, funções de KPI de `expense-helpers.ts`

---

## Data Models

### Mudança no modelo gerado

```typescript
// Cr6ca_expensesModel.ts (após regenerar)
export interface Cr6ca_expensesBase {
  // ... campos existentes ...
  cr6ca_group_id?: string;  // ← novo campo
}
```

### Payloads de criação em lote

```typescript
// Para despesa fixa (7 registros):
type FixedExpenseRecord = {
  cr6ca_name: string;
  cr6ca_amount: number;
  cr6ca_expense_date: string;       // varia por mês
  "cr6ca_Category@odata.bind": string;
  cr6ca_expense_type: number;       // ExpenseType.Fixa
  cr6ca_notes?: string;
  cr6ca_group_id: string;           // mesmo UUID para todos os 7
}

// Para despesa parcelada (N registros):
type InstallmentRecord = {
  cr6ca_name: string;
  cr6ca_amount: number;
  cr6ca_expense_date: string;       // varia por parcela
  "cr6ca_Category@odata.bind": string;
  cr6ca_expense_type: number;       // ExpenseType.Parcelada
  cr6ca_installment_number: number; // 1..N, varia
  cr6ca_total_installments: number; // N, constante
  cr6ca_notes?: string;
  cr6ca_group_id: string;           // mesmo UUID para todas as N
}
```

---

## Error Handling Strategy

| Cenário | Handling | O que o usuário vê |
|---|---|---|
| Falha em uma das criações em lote | Interrompe o `Promise.all`, exibe erro | "Erro ao salvar. Alguns registros podem ter sido criados." |
| Falha ao buscar registros futuros para edição | Mantém edição só do registro atual | "Erro ao propagar alterações futuras." |
| Falha ao excluir registros futuros | Exibe erro, não exclui o atual | Mensagem de erro no dialog |
| Edição de registro sem `group_id` (legado) | Edita só o registro atual silenciosamente | Comportamento normal, sem aviso |

---

## Tech Decisions

| Decisão | Escolha | Rationale |
|---|---|---|
| Linkagem de registros | Campo `cr6ca_group_id` (UUID) | Robusto, queryável via OData, sem ambiguidade |
| Criação em lote | `Promise.all` no frontend | API Dataverse não tem bulk insert; máx 7-10 records é aceitável |
| Busca de registros futuros | OData filter `group_id eq X and date gt Y` | Evita carregar todos os registros do grupo |
| Migração de `Pontual` legado | Sem migração automática nesta feature | Registros antigos permanecem no Dataverse; só a UI deixa de exibir o tipo |
| `DeleteExpenseDialog` vs `window.confirm` | Novo componente Dialog | `window.confirm` não suporta múltiplas opções ("só esta" vs "esta e futuras") |
