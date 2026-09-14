# Patrimônio Acumulado Automatizado — Design

**Spec**: `.specs/features/accumulated-wealth-tracking/spec.md`  
**Context**: `.specs/features/accumulated-wealth-tracking/context.md`  
**Status**: Approved

---

## Architecture Overview

A feature adiciona uma nova aba de navegação com uma página própria de consolidação financeira. A página orquestra leitura de 5 origens:

1. Investimentos (valor atual de carteira)
2. Metas (saldo informativo de metas ativas `cr6ca_goals`, sem compor o total)
3. Receitas/recebíveis confirmados (via `cr6ca_incomes`)
4. Despesas (ciclo 26..25)
5. Ajustes manuais (tabela Dataverse `cr6ca_wealthadjustment`)

O cálculo central é totalmente determinístico e fica em helper puro para evitar divergência entre UI e regra de negócio.

```mermaid
graph TD
    SB[Sidebar/App Router] --> WP[AccumulatedWealthPage]

    WP --> INC[Cr6ca_incomesService.getAll]
    WP --> EXP[Cr6ca_expensesService.getAll]
    WP --> AST[Cr6ca_assetsService.getAll]
    WP --> POS[Cr6ca_positionsService.getAll]
    WP --> RF[Cr6ca_rf_contributionsService.getAll]
    WP --> GOL[Cr6ca_goalsService.getAll]
    WP --> ADJ[Cr6ca_wealthadjustmentsService.getAll]

    INC --> CALC[accumulated-wealth-helpers]
    EXP --> CALC
    AST --> CALC
    POS --> CALC
    RF --> CALC
    GOL --> CALC
    ADJ --> CALC

    CALC --> SUM[WealthSummaryCards]
    CALC --> CHT[WealthEvolutionChart]
    CALC --> TBL[ManualAdjustmentsTable]
    WP --> DLG[ManualAdjustmentFormDialog]
    DLG --> ADJ
```

---

## Code Reuse Analysis

### Existing Components/Helpers to Leverage

| Component | Location | How to Use |
| --- | --- | --- |
| Router principal | `PersonalApp/src/App.tsx` | Adicionar rota da nova aba (`/wealth`) |
| Navegação lateral | `PersonalApp/src/components/layout/Sidebar.tsx` | Adicionar item "Patrimônio" no padrão dos outros módulos |
| Regra mensal de receitas | `PersonalApp/src/lib/income-helpers.ts` | Reusar `buildIncomeMonthFilter` para janela `01..fim do mês` |
| Regra ciclo de despesas | `PersonalApp/src/lib/expense-helpers.ts` | Reusar `expenseMonthKey` + `buildMonthFilter` para ciclo `26..25` |
| Cálculo de RF | `PersonalApp/src/lib/portfolio-helpers.ts` | Reusar `calcRfAssetSummary` para valor atual de ativos RF |
| Metas ativas | `PersonalApp/src/generated/services/Cr6ca_goalsService.ts` | Buscar metas com `statecode eq 0` |
| Gráficos Chart.js | `react-chartjs-2` | Renderizar evolução mensal em linha (`Line`) |
| Padrão de CRUD em página | `PersonalApp/src/pages/IncomePage.tsx` e `PersonalApp/src/pages/ExpensesPage.tsx` | Repetir padrão `useEffect + refreshKey + dialogs` |
| Padrão de diálogo de exclusão | `PersonalApp/src/components/expenses/DeleteExpenseDialog.tsx` | Reusar estrutura de confirmação assíncrona com loading/erro |
| Formatação | `PersonalApp/src/lib/utils.ts` | Reusar `formatBRL`, `formatDateBR`, `monthKey` |
| Serviços gerados Dataverse | `PersonalApp/src/generated/services/*` | Manter todo acesso de dados pela camada gerada |

### Integration Points

| System | Integration Method |
| --- | --- |
| Dataverse `cr6ca_incomes` | Somar receitas do mês atual (`buildIncomeMonthFilter`) com corte `>= 2026-07-26` |
| Dataverse `cr6ca_expenses` | Somar despesas do ciclo atual (`buildMonthFilter(expenseMonthKey(now))`) com corte `>= 2026-07-26` |
| Dataverse `cr6ca_receivableinstallments` | **Sem query dedicada** para cálculo; recebível confirmado já entra via receita realizada vinculada (evita duplicidade) |
| Dataverse carteira (`cr6ca_assets`, `cr6ca_positions`, `cr6ca_rf_contributions`) | Reaproveitar mesma lógica de valor atual usada na Carteira |
| Dataverse metas (`cr6ca_goals`) | Somar saldos atuais (`cr6ca_current_amount`) das metas ativas apenas para exibição; não adicionar ao total ou gráfico porque o valor já está representado na carteira |
| Nova tabela `cr6ca_wealthadjustments` | Persistir ajustes manuais (entrada/saída), editáveis e removíveis |

---

## Dataverse Schema Design

### Nova tabela: `cr6ca_wealthadjustment`

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | --- | --- |
| `cr6ca_wealthadjustmentid` | primary key (guid) | — | Identificador |
| `cr6ca_name` | string(120) | ✓ | Descrição curta do ajuste |
| `cr6ca_amount` | money | ✓ | Valor absoluto (> 0) |
| `cr6ca_direction` | choice | ✓ | Entrada (`100000000`) ou Saída (`100000001`) |
| `cr6ca_effective_date` | datetime (date-only) | ✓ | Data de efeito do ajuste |
| `cr6ca_notes` | memo(2000) | — | Observação opcional |
| `statecode/statuscode` | standard | — | Ativo/Inativo |

### Manifest / geração

- Adicionar entrada em `.datamodel-manifest.json`
- Atualizar schema em `.power/schemas/dataverse/`
- Executar `power-apps refresh-data-source -n cr6ca_wealthadjustments` para gerar:
  - `src/generated/models/Cr6ca_wealthadjustmentsModel.ts`
  - `src/generated/services/Cr6ca_wealthadjustmentsService.ts`

---

## Components

### `AccumulatedWealthPage`

- **Purpose**: Orquestrar carregamento das fontes, estados de erro por origem e composição final do total acumulado.
- **Location**: `PersonalApp/src/pages/AccumulatedWealthPage.tsx`
- **Interfaces**: página sem props (rota).
- **Dependencies**:
  - `Cr6ca_incomesService`, `Cr6ca_expensesService`, `Cr6ca_assetsService`, `Cr6ca_positionsService`, `Cr6ca_rf_contributionsService`, `Cr6ca_wealthadjustmentsService`
  - `accumulated-wealth-helpers`
- **Reuses**:
  - padrão `refreshKey`, filtros e cards dos módulos existentes.

### `WealthSummaryCards`

- **Purpose**: Exibir Total Acumulado e quebra por origem (4 blocos mínimos).
- **Location**: `PersonalApp/src/components/wealth/WealthSummaryCards.tsx`
- **Interfaces**:
  - `WealthSummaryCards({ total, breakdown, hasCalculationError }: Props)`
- **Dependencies**:
  - `formatBRL`
- **Reuses**:
  - composição com `Card`, `CardHeader`, `CardContent`, `CardTitle`.

### `ManualAdjustmentFormDialog`

- **Purpose**: Criar/editar ajuste manual de entrada/saída.
- **Location**: `PersonalApp/src/components/wealth/ManualAdjustmentFormDialog.tsx`
- **Interfaces**:
  - `ManualAdjustmentFormDialog({ open, onOpenChange, editingAdjustment, onSaved }: Props)`
- **Dependencies**:
  - validações de formulário
  - `Cr6ca_wealthadjustmentsService`
- **Reuses**:
  - padrão de diálogo de `IncomeFormDialog` e `ExpenseFormDialog`.

### `ManualAdjustmentsTable`

- **Purpose**: Listar ajustes manuais persistidos com ações de editar/remover.
- **Location**: `PersonalApp/src/components/wealth/ManualAdjustmentsTable.tsx`
- **Interfaces**:
  - `ManualAdjustmentsTable({ rows, onEdit, onDelete }: Props)`
- **Dependencies**:
  - `formatBRL`, `formatDateBR`
- **Reuses**:
  - componentes `Table` da UI.

### `DeleteManualAdjustmentDialog` (opcional de UX; recomendado)

- **Purpose**: Confirmar exclusão sem depender de `window.confirm`.
- **Location**: `PersonalApp/src/components/wealth/DeleteManualAdjustmentDialog.tsx`
- **Interfaces**:
  - `DeleteManualAdjustmentDialog({ open, adjustment, onConfirm, onOpenChange }: Props)`
- **Dependencies**:
  - `Cr6ca_wealthadjustmentsService.delete`
- **Reuses**:
  - padrão assíncrono de exclusão já usado em despesas.

### `accumulated-wealth-helpers`

- **Purpose**: Centralizar regra temporal, corte inicial, normalização de fontes e fórmula final.
- **Location**: `PersonalApp/src/lib/accumulated-wealth-helpers.ts`
- **Interfaces** (propostas):
  - `WEALTH_TRANSACTION_CUTOFF = "2026-07-26"`
  - `buildTransactionalCutoffFilter(field: string): string`
  - `buildWealthExpenseFilter(referenceDate: Date): string`
  - `buildWealthIncomeFilter(referenceDate: Date): string`
  - `computeInvestmentsCurrentValue(...)`
  - `computeManualAdjustmentsSummary(...)`
  - `computeAccumulatedWealth(input): AccumulatedWealthResult`
- **Dependencies**:
  - `buildIncomeMonthFilter`, `buildMonthFilter`, `expenseMonthKey`, `calcRfAssetSummary`
- **Reuses**:
  - helpers já consolidados de receitas, despesas e carteira.

---

## Data Models

### Domain model (frontend)

```ts
type WealthOrigin =
  | "investments"
  | "incomeAndConfirmedReceivables"
  | "manualInput"
  | "manualOutput"
  | "expenses";

interface WealthBreakdown {
  investments: number;
  incomeAndConfirmedReceivables: number;
  manualInput: number;
  manualOutput: number;
  expenses: number;
}

interface AccumulatedWealthResult {
  totalAccumulated: number;
  breakdown: WealthBreakdown;
  referenceIncomeMonth: string; // YYYY-MM
  referenceExpenseCycleMonth: string; // YYYY-MM (mês de competência da fatura)
  transactionCutoff: string; // 2026-07-26
}
```

### Manual adjustment row

```ts
interface ManualAdjustmentRow {
  id: string;
  description: string;
  amount: number; // absoluto
  direction: "input" | "output";
  effectiveDate: string; // ISO/date-only
  notes?: string;
}
```

---

## Calculation Strategy

## 1) Janela temporal

- Receitas: mês calendário atual (`01..último dia`) + corte `>= 2026-07-26`
- Despesas: ciclo atual (`26 do mês anterior..25 do mês atual`) + corte `>= 2026-07-26`
- Ajustes manuais: permanentes, porém com mesmo corte inicial transacional no MVP
- Investimentos: valor atual sem corte histórico

## 2) Regra anti-duplicidade de recebíveis

- Para o bucket "Receitas/Recebíveis Confirmados", usar **somente** `cr6ca_incomes`.
- Parcelas confirmadas de "A Receber" já viram receita e são identificáveis por `cr6ca_source = "A Receber"` e vínculo de `cr6ca_income_id` no installment.
- Não somar `cr6ca_receivableinstallments` separadamente no cálculo do total.

## 3) Fórmula final

`Total = Investimentos + EntradasManuais + ReceitasConfirmadas - Despesas - SaídasManuais`

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
| --- | --- | --- |
| Falha ao carregar receitas | Exibir banner "Falha ao carregar receitas" com detalhe | Total fica indisponível até refresh (sem falso sucesso) |
| Falha ao carregar despesas | Exibir banner específico da origem | Total fica indisponível até refresh |
| Falha ao carregar investimentos | Exibir banner específico da origem | Total fica indisponível até refresh |
| Falha ao carregar ajustes manuais | Exibir banner específico da origem | Total fica indisponível até refresh |
| Falha ao criar/editar ajuste manual | Manter dialog aberto e exibir erro de operação | Usuário corrige e tenta novamente |
| Valor 0 em ajuste manual | Bloqueio de validação no client | Não persiste registro inválido |
| Fonte parcial carregada + outra falha | Mostrar dados carregados por bloco, mas sinalizar cálculo total indisponível | Transparência sem mascarar inconsistência |

---

## Tech Decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| Persistência de ajustes manuais | Nova tabela Dataverse (`cr6ca_wealthadjustment`) | Evita acoplamento com receitas/despesas e preserva trilha própria |
| Deduplicação de recebíveis | Somar apenas `cr6ca_incomes` | Evita double count e segue vínculo já implementado em "A Receber" |
| Regra de corte inicial | Constante `2026-07-26` em helper central | Cumpre baseline funcional e evita lançamentos legados no total |
| Cálculo de investimentos | Reuso da lógica da Carteira (`portfolio-helpers`) | Consistência matemática entre módulos |
| Visibilidade de falhas | Erro por origem + total indisponível | Atende exigência de não mascarar falhas |

---

## Requirement Mapping (Spec → Design)

| Requirement ID | Design Coverage |
| --- | --- |
| ACC-01 | `AccumulatedWealthPage` + `WealthSummaryCards` |
| ACC-02 | `WealthSummaryCards` (4 blocos) |
| ACC-03 | `ManualAdjustmentFormDialog` + `Cr6ca_wealthadjustmentsService.create` (direction=input) |
| ACC-04 | `ManualAdjustmentFormDialog` + `Cr6ca_wealthadjustmentsService.create` (direction=output) |
| ACC-05 | `ManualAdjustmentsTable` + edição/exclusão + `refreshKey` |
| ACC-06 | `computeAccumulatedWealth` em `accumulated-wealth-helpers` |
| ACC-07 | `buildWealthIncomeFilter` reusando `buildIncomeMonthFilter` |
| ACC-08 | `buildWealthExpenseFilter` reusando `expenseMonthKey` + `buildMonthFilter` |
| ACC-09 | Estratégia anti-duplicidade: `cr6ca_incomes` como fonte única do bucket de recebíveis confirmados |
| ACC-10 | Constante de corte transacional `WEALTH_TRANSACTION_CUTOFF` |
| ACC-11 | Refresh por eventos (create/update/delete) na página e reconsulta das origens |

---

## Open Implementation Notes

- O design assume criação da nova tabela no Dataverse antes da implementação completa da UI.
- Se houver limitação de ambiente para gerar model/service automaticamente, seguir o padrão já usado no projeto (models/services temporários manuais até `refresh-data-source`).
- A separação da lógica de investimento em helper compartilhado pode demandar pequena refatoração no `PortfolioPage` para evitar duplicidade.
