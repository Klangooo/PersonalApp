# Dashboard Reformulation Design

**Spec**: `.specs/features/dashboard-reformulation/spec.md`
**Context**: `.specs/features/dashboard-reformulation/context.md`
**Status**: Draft

---

## Architecture Overview

A página [DashboardPage.tsx](../../../PersonalApp/src/pages/DashboardPage.tsx) hoje concentra 3 responsabilidades: carregamento de dados, cálculo derivado e renderização (544 linhas). A reformulação separa essas camadas em três eixos, seguindo o padrão já usado em `AccumulatedWealthPage` + `accumulated-wealth-helpers`:

1. **Camada de dados** — dois carregamentos independentes, com granularidade de erro por fonte:
   - **Snapshot** (não depende do mês): assets, positions, rf_contributions, goals, manual adjustments, budget plan → alimenta Patrimônio total, Total investido, Metas, Orçamento
   - **Janela** (depende do mês selecionado): expenses, incomes, receivable installments → alimenta Saldo, gráficos e Top 5
2. **Camada de cálculo** — novo módulo puro `dashboard-helpers.ts` com todas as agregações mensais e a previsão; testável sem React e sem Dataverse
3. **Camada de apresentação** — `DashboardPage` vira orquestrador; KPIs e o gráfico de tendência saem para componentes dedicados

```mermaid
graph TD
    U[Seletor de mês] --> P[DashboardPage]
    P --> HS[useDashboardSnapshot]
    P --> HW[useDashboardWindow selectedMonth]

    HS --> DV1[(Dataverse: assets, positions,<br/>rf_contributions, goals,<br/>wealthadjustments, budget)]
    HW --> DV2[(Dataverse: expenses, incomes,<br/>receivableinstallments)]

    HS --> AWH[accumulated-wealth-helpers<br/>computeAccumulatedWealth<br/>computeInvestmentsCurrentValue]
    HW --> DH[dashboard-helpers<br/>janela / séries / previsão]

    AWH --> K[DashboardKpiCards]
    DH --> K
    DH --> T[DashboardTrendChart]
    DH --> G[Doughnut + Bar + Top5]

    K --> V[Dashboard renderizado]
    T --> V
    G --> V
```

**Princípio central:** nenhum cálculo financeiro novo é inventado. Total investido e Patrimônio total passam a chamar exatamente os mesmos helpers que as páginas Portfólio e Patrimônio Acumulado usam — é isso que garante os critérios de divergência zero (DASH-08, DASH-10).

---

## Code Reuse Analysis

### Componentes e helpers existentes a aproveitar

| Componente | Location | Como usar |
|---|---|---|
| `computeAccumulatedWealth` | `src/lib/accumulated-wealth-helpers.ts` | Importar como está para o card Patrimônio total (DASH-10) |
| `computeInvestmentsCurrentValue` | `src/lib/accumulated-wealth-helpers.ts` | Substitui o cálculo errado de Total investido (DASH-06, DASH-07) |
| `buildTransactionalCutoffFilter` / `buildWealthAdjustmentsFilter` | `src/lib/accumulated-wealth-helpers.ts` | Filtros OData do snapshot de patrimônio |
| `expenseMonthKey`, `expenseMonthKeyFromIso`, `getExpenseMonthBounds` | `src/lib/expense-helpers.ts` | Competência 26..25 em todas as agregações de despesa (DASH-03) |
| `buildIncomeMonthFilter` | `src/lib/income-helpers.ts` | Mês calendário para receitas (DASH-03) |
| `calcRfAssetSummary`, `AssetType` | `src/lib/portfolio-helpers.ts` | Já consumidos indiretamente via `computeInvestmentsCurrentValue` |
| `CANONICAL_BUDGET_NAME`, `resolveCanonicalBudget` | `src/lib/budget.ts` | Carregamento do plano de orçamento (lógica atual preservada) |
| `formatBRL`, `monthKey`, `formatDateBR`, `cn` | `src/lib/utils.ts` | Formatação |
| Seletor `Input type="month"` | `src/pages/BudgetPage.tsx` (linha ~685) | Replicar markup/classe `w-44` no cabeçalho do dashboard (DASH-01) |
| `WealthEvolutionChart` | `src/components/wealth/WealthEvolutionChart.tsx` | Referência de padrão para o novo gráfico de linha: registro do Chart.js, `maintainAspectRatio: false`, altura fixa `h-72`, callbacks de tooltip em BRL |
| `Card`, `Progress`, `Badge`, `Table`, `Input` | `src/components/ui/` | Base visual sem mudanças |

### Pontos de integração

| Sistema | Método de integração |
|---|---|
| Dataverse (`cr6ca_expenses`) | `getAll` com filtro de intervalo único cobrindo toda a janela do gráfico + base da previsão (DASH-21) |
| Dataverse (`cr6ca_incomes`) | `getAll` com filtro de intervalo calendário cobrindo a janela do gráfico |
| Dataverse (`cr6ca_receivableinstallments`) | `getAll` filtrando `cr6ca_due_date` na janela, `statecode eq 0`; confirmação identificada por `cr6ca_received_date` / `cr6ca_income_id` |
| Dataverse (patrimônio/carteira) | Mesmas consultas de `AccumulatedWealthPage`, mesmos `select` |
| Roteamento | `react-router-dom` já disponível — card Patrimônio total navega para a rota da página de Patrimônio Acumulado |

### Concerns

`.specs/codebase/CONCERNS.md` não existe neste projeto. Riscos observados diretamente no código e tratados por este design:

- **DashboardPage monolítica (544 linhas, todo estado em um `useEffect` sem dependências)** → mitigado pela separação em hooks + helpers puros; sem isso, adicionar mês selecionado + 3 séries tornaria o arquivo ingerenciável
- **Campos Dataverse chegam tipados como `string` mesmo sendo numéricos/picklist** (lição registrada em STATE.md) → toda leitura de choice usa `as unknown as number`, padrão já aplicado nos helpers existentes
- **Zero cobertura de teste na camada de dashboard hoje** → toda lógica nova nasce em `dashboard-helpers.ts` com testes em `src/lib/__tests__/dashboard-helpers.test.ts`, seguindo o padrão de `accumulated-wealth-helpers.test.ts`

---

## Components

### `dashboard-helpers.ts` (novo)

- **Purpose**: Concentrar, em funções puras e testáveis, a construção da janela de meses, as três séries do gráfico e a previsão de gastos.
- **Location**: `src/lib/dashboard-helpers.ts`
- **Interfaces**:
  - `buildDashboardMonthWindow(selectedMonthKey: string, options?: MonthWindowOptions): string[]` — retorna os 12 `monthKey` (4 anteriores + selecionado + 7 posteriores); `options` default `{ monthsBefore: 4, monthsAfter: 7 }` (DASH-12)
  - `getDashboardQueryRange(window: string[], forecastBaseMonths: string[]): { expenseStart: string; expenseEndExclusive: string; incomeStart: string; incomeEndExclusive: string }` — intervalo único que cobre janela + base da previsão + as 6 barras (DASH-21)
  - `getClosedExpenseMonths(referenceDate: Date, count: number): string[]` — meses de competência já fechados, do mais recente para o mais antigo (o mês corrente nunca entra)
  - `computeMonthlySpend(expenses: readonly Cr6ca_expenses[], months: readonly string[]): Map<string, number>` — soma por competência 26..25 (DASH-13)
  - `computeMonthlyExpected(incomes, installments, months): Map<string, number>` — receitas lançadas + parcelas pendentes por mês calendário, sem dupla contagem (DASH-14)
  - `computeExpenseForecast(expenses, referenceDate, windowSize?): ExpenseForecast` — `{ value: number | null; monthsUsed: number; isReducedBase: boolean }` (DASH-15, DASH-16)
  - `buildDashboardTrendSeries(input: BuildTrendSeriesInput): DashboardTrendPoint[]` — orquestra as três séries e marca `isClosed` por ponto (DASH-13, DASH-15)
  - `isExpenseMonthClosed(monthKey: string, referenceDate: Date): boolean` — mês fechado = competência anterior ao mês corrente
- **Dependencies**: `expense-helpers`, `income-helpers`, `utils`, tipos gerados
- **Reuses**: `expenseMonthKeyFromIso`, `getExpenseMonthBounds`, `monthKey`

### `useDashboardSnapshot` (novo)

- **Purpose**: Carregar os dados independentes do mês (carteira, patrimônio, metas, plano de orçamento) uma única vez, com erro isolado por fonte.
- **Location**: `src/hooks/useDashboardSnapshot.ts`
- **Interfaces**:
  - `useDashboardSnapshot(): { data: DashboardSnapshot; loading: boolean; errors: Record<SnapshotSource, string | undefined> }`
  - `DashboardSnapshot` expõe `assets`, `positions`, `rfContributions`, `goals`, `manualAdjustments`, `budgetAllowed`
- **Dependencies**: services gerados de assets/positions/rf/goals/wealthadjustments/budgets/budgetcategories
- **Reuses**: o mesmo conjunto de `select` e filtros já usados em `AccumulatedWealthPage`; a lógica de plano canônico atual do `DashboardPage`

### `useDashboardWindow` (novo)

- **Purpose**: Carregar despesas, receitas e parcelas a receber do intervalo necessário, refazendo a busca quando o mês selecionado muda.
- **Location**: `src/hooks/useDashboardWindow.ts`
- **Interfaces**:
  - `useDashboardWindow(selectedMonthKey: string): { data: DashboardWindowData; loading: boolean; errors: Record<WindowSource, string | undefined> }`
- **Dependencies**: `Cr6ca_expensesService`, `Cr6ca_incomesService`, `Cr6ca_receivableinstallmentsService`, `dashboard-helpers`
- **Reuses**: `getDashboardQueryRange` para montar um filtro OData único por tabela (DASH-21)

### `DashboardKpiCards` (novo)

- **Purpose**: Renderizar os 5 KPIs na ordem definida, cada um com seu próprio estado de loading/erro/vazio.
- **Location**: `src/components/dashboard/DashboardKpiCards.tsx`
- **Interfaces**:
  - `DashboardKpiCardsProps { accumulatedWealth, totalInvested, monthBalance, budget, goals }` — cada campo no formato `{ status: "loading" | "error" | "empty" | "ready"; ... }`
- **Dependencies**: `Card`, `Progress`, `cn`, `formatBRL`, `react-router-dom`
- **Reuses**: markup dos cards atuais do `DashboardPage`; adiciona rótulo "valor atual" em Patrimônio total e Total investido (DASH-05, DASH-09, DASH-11)

### `DashboardTrendChart` (novo)

- **Purpose**: Renderizar o gráfico de linha de 12 meses com as três séries.
- **Location**: `src/components/dashboard/DashboardTrendChart.tsx`
- **Interfaces**:
  - `DashboardTrendChartProps { points: readonly DashboardTrendPoint[]; forecast: ExpenseForecast; loading?: boolean; error?: string }`
- **Dependencies**: `chart.js` (`LineElement`, `PointElement`, `CategoryScale`, `LinearScale`, `Tooltip`, `Legend`), `react-chartjs-2`
- **Reuses**: padrão visual de `WealthEvolutionChart` (altura `h-72`, `maintainAspectRatio: false`, tooltip BRL)
- **Detalhes de render**:
  - "Gasto real" é plotado como **dois datasets** sobre os mesmos labels: um sólido (meses fechados) e um tracejado (`borderDash: [6, 4]`, meses em aberto), com o ponto de fronteira repetido para a linha não quebrar (DASH-13)
  - "Gasto previsto" usa `spanGaps: false` e `null` nos meses fechados, garantindo ausência de ponto onde não se aplica (DASH-15)
  - Base reduzida da previsão vira sufixo no label da série: `Gasto previsto (base: N meses)` (DASH-16)
  - `legend.display: true` com `onClick` padrão do Chart.js entrega DASH-19 sem código extra

### `DashboardPage` (refatorado)

- **Purpose**: Orquestrar estado de mês selecionado, consumir os hooks e compor a página.
- **Location**: `src/pages/DashboardPage.tsx`
- **Interfaces**: `useState<string>(expenseMonthKey(new Date()))` + `handleMonthChange` com fallback para o mês corrente quando o campo é limpo (DASH-01)
- **Reuses**: doughnut, barras e Top 5 permanecem no arquivo, apenas passando a filtrar pelo mês selecionado (DASH-02, DASH-18)

---

## Data Models

Nenhuma mudança de schema no Dataverse. Apenas tipos internos:

```typescript
export interface DashboardTrendPoint {
  monthKey: string;
  label: string;          // "set/26"
  actualSpend: number;    // competência 26..25
  expectedIncome: number; // receitas lançadas + parcelas pendentes
  forecastSpend: number | null; // null em meses já fechados
  isClosed: boolean;      // competência anterior ao mês corrente real
  isSelected: boolean;
}

export interface ExpenseForecast {
  value: number | null;   // null quando não há mês fechado com despesa
  monthsUsed: number;     // quantos meses entraram na média (≤ 6)
  isReducedBase: boolean; // monthsUsed < 6
}

export interface MonthWindowOptions {
  monthsBefore?: number; // default 4
  monthsAfter?: number;  // default 7
}
```

**Regra anti-duplicidade (DASH-14):** uma parcela de `cr6ca_receivableinstallments` entra na série "A receber" **apenas** quando não está confirmada — isto é, quando `cr6ca_received_date` e `cr6ca_income_id` estão ambos vazios. Confirmada, ela já existe como registro em `cr6ca_incomes` e é contada por lá. Isso espelha a regra já vigente no Patrimônio Acumulado.

---

## Error Handling Strategy

| Cenário | Tratamento | Impacto para o usuário |
|---|---|---|
| Falha ao carregar despesas | `errors.expenses` preenchido; séries/gráficos dependentes mostram mensagem no próprio card | Saldo, gráficos e Top 5 exibem erro; KPIs de patrimônio seguem funcionando (DASH-20) |
| Falha ao carregar receitas | Idem, isolado | Série "A receber" e Saldo mostram erro |
| Falha ao carregar parcelas a receber | Série "A receber" cai para apenas receitas lançadas, com aviso no card | Gráfico continua útil, com sinalização |
| Falha em qualquer fonte do patrimônio | Card Patrimônio total exibe indisponibilidade | Restante do dashboard intacto (DASH-11) |
| Plano de orçamento inexistente | Estado atual preservado ("configure o orçamento") | Sem erro |
| Mês sem dados | Estado vazio por seção | Sem gráfico quebrado (DASH-04) |
| Campo de mês limpo | `handleMonthChange` reverte para mês corrente | Nunca entra em estado inválido |
| Menos de 6 meses fechados | Previsão com base reduzida sinalizada | Usuário sabe que a previsão é menos confiável (DASH-16) |
| Nenhum mês fechado com despesa | Série de previsão omitida + aviso | Sem número inventado |

---

## Tech Decisions

| Decisão | Escolha | Racional |
|---|---|---|
| Onde fica a lógica nova | Módulo puro `dashboard-helpers.ts` | Permite teste unitário sem React/Dataverse, como já feito em `accumulated-wealth-helpers` |
| Separação de carregamento | Dois hooks (snapshot × janela) | Trocar de mês não deve rebuscar carteira/patrimônio; também isola erro por domínio |
| Quantidade de consultas | Uma consulta por tabela cobrindo todo o intervalo | Evita 12 chamadas por mês; atende DASH-21 |
| Linha "gasto real" em meses abertos | Dois datasets (sólido + tracejado) no mesmo eixo | Chart.js não suporta borderDash parcial dentro de um dataset; essa é a forma canônica |
| Previsão em meses fechados | `null` + `spanGaps: false` | Deixa explícito que previsão não compete com dado real |
| Base da previsão | 6 meses fechados contados do **mês corrente real**, não do mês selecionado | A previsão é uma propriedade do histórico, não da navegação; manter estável evita que o usuário veja previsões diferentes só por trocar de mês |
| Reaproveitar `computeAccumulatedWealth` sem tocar na fórmula | Import direto | Qualquer reimplementação reintroduziria o tipo de bug que estamos corrigindo |
| Mês selecionado como `expenseMonthKey` | Chave única de estado | Despesa usa direto; receita converte para mês calendário no helper |
| Nova pasta `src/hooks/` | Introduzir o diretório (hoje inexistente; o único hook custom é `useTheme`, dentro de `contexts/`) | Colocar hooks de dados em `src/lib/` misturaria funções puras testáveis com código React; `src/hooks/` é o padrão React esperado e mantém `src/lib/` 100% puro e testável |

---

## Requirement Coverage

| Requirement | Coberto por |
|---|---|
| DASH-01 | `DashboardPage` (estado + seletor) |
| DASH-02 | `useDashboardWindow` + derivações da página |
| DASH-03 | `dashboard-helpers` (competência × calendário) |
| DASH-04 | Estados vazios por seção |
| DASH-05 | `DashboardKpiCards` (rótulo "valor atual") |
| DASH-06, DASH-07, DASH-08 | `useDashboardSnapshot` + `computeInvestmentsCurrentValue` |
| DASH-09, DASH-10, DASH-11 | `DashboardKpiCards` + `computeAccumulatedWealth` |
| DASH-12 | `buildDashboardMonthWindow` |
| DASH-13 | `computeMonthlySpend` + datasets sólido/tracejado |
| DASH-14 | `computeMonthlyExpected` + regra anti-duplicidade |
| DASH-15, DASH-16 | `computeExpenseForecast` |
| DASH-17 | `DashboardTrendChart` (tooltip BRL) |
| DASH-18 | Barras de 6 meses ancoradas no mês selecionado |
| DASH-19 | Legenda nativa do Chart.js |
| DASH-20 | Erros por fonte nos dois hooks |
| DASH-21 | `getDashboardQueryRange` |

**Cobertura:** 21/21 requisitos endereçados.

---

## Testing Strategy

Não existe `.specs/codebase/TESTING.md`; o padrão observado é Vitest (`npm run test`) com testes de helpers puros em `src/lib/__tests__/`.

Novo arquivo `src/lib/__tests__/dashboard-helpers.test.ts` cobrindo:

- Janela de 12 meses com virada de ano (ex.: selecionado `2026-02` → começa em `2025-10`)
- `computeMonthlySpend` respeitando a fronteira 25/26 do ciclo
- `computeMonthlyExpected` com parcela confirmada + receita correspondente (assert: contada uma vez)
- `computeExpenseForecast` com 6, 3 e 0 meses fechados
- `isExpenseMonthClosed` na fronteira do mês corrente
- `getDashboardQueryRange` cobrindo janela e base de previsão

**Gate:** `npm run test` e `npm run build` verdes.
