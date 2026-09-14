# Dashboard Reformulation Tasks

**Spec**: `.specs/features/dashboard-reformulation/spec.md`
**Design**: `.specs/features/dashboard-reformulation/design.md`
**Context**: `.specs/features/dashboard-reformulation/context.md`
**Status**: Implemented (UAT pendente)

---

## Tooling Decision

**MCPs:** NONE. A feature é 100% frontend React/TypeScript — sem mudança de schema no Dataverse, sem Power Automate Flows e sem deploy nesta entrega. Os MCPs disponíveis no ambiente (FlowAgent, Dataverse, Microsoft Learn, GitHub, Playwright) não se aplicam.

**Skills:** NONE. As skills de Power Platform disponíveis tratam de canvas apps, code apps scaffolding, conectores e deploy — nenhuma corresponde a refatoração de componentes React em app já existente.

**Ferramentas:** edição de arquivos nativa + terminal (`npm run test`, `npm run build`, `npm run lint`).

Confirmado com o usuário em 2026-09-14.

---

## Convenções de Teste e Gate

`.specs/codebase/TESTING.md` não existe. Padrão observado no repositório:

| Camada | Tipo de teste exigido | Base |
|---|---|---|
| `src/lib/*.ts` (funções puras) | unit (Vitest, em `src/lib/__tests__/`) | Padrão existente: `expense-helpers`, `accumulated-wealth-helpers`, `portfolio-helpers`, `receivable-helpers` |
| `src/hooks/*.ts` | none | Não há infra de teste de hooks (sem `@testing-library/react`); validação via build + UAT |
| `src/components/**`, `src/pages/**` | none | Nenhum teste de componente existe hoje; não introduzir nova infra nesta feature |

| Gate | Comando | Quando |
|---|---|---|
| quick | `npm run test` | Tarefas que criam/alteram lógica pura em `src/lib/` |
| build | `npm run build` | Tarefas de hooks, componentes e páginas |
| full | `npm run test && npm run build && npm run lint` | Fechamento de fase e tarefa final |

**Parallel-safety:** `vitest run` não tem estado compartilhado nem recursos externos → testes unitários são parallel-safe. O gargalo real é **arquivo**: duas tarefas `[P]` nunca podem tocar o mesmo arquivo. O plano abaixo garante um arquivo dedicado por tarefa paralela.

---

## Execution Plan

### Phase 1: Fundação de lógica pura (Sequencial)

Cria o módulo de helpers e seus testes. Tudo depois depende disso.

```
T1 → T2 → T3 → T4 → T5
```

### Phase 2: Dados e apresentação (Paralelo — 4 tarefas)

Quatro arquivos novos e distintos, todos dependendo apenas de T5.

```
     ┌→ T6 [P]  useDashboardSnapshot
T5 ──┼→ T7 [P]  useDashboardWindow
     ├→ T8 [P]  DashboardKpiCards
     └→ T9 [P]  DashboardTrendChart
```

### Phase 3: Integração na página (Sequencial)

Ponto de convergência — todos tocam `DashboardPage.tsx`.

```
T6, T7, T8, T9 → T10 → T11 → T12
```

### Phase 4: Encerramento

```
T12 → T13
```

---

## Task Breakdown

### T1: Criar tipos e janela de meses em `dashboard-helpers`

**What**: Criar o módulo com os tipos (`DashboardTrendPoint`, `ExpenseForecast`, `MonthWindowOptions`) e as funções `buildDashboardMonthWindow` e `isExpenseMonthClosed`.
**Where**: `src/lib/dashboard-helpers.ts` (novo)
**Depends on**: None
**Reuses**: `expenseMonthKey` de `src/lib/expense-helpers.ts`; padrão de `shiftMonthKey` (reimplementar como helper local ou exportar do expense-helpers, sem duplicar lógica divergente)
**Requirement**: DASH-12

**Tools**: MCP: NONE · Skill: NONE

**Done when**:
- [x] `buildDashboardMonthWindow(selected, { monthsBefore = 4, monthsAfter = 7 })` retorna 12 chaves em ordem crescente
- [x] Virada de ano correta em ambas as direções (ex.: `2026-02` → começa `2025-10`; `2026-11` → termina `2027-06`)
- [x] `isExpenseMonthClosed(monthKey, referenceDate)` retorna `true` somente para competências anteriores à do `referenceDate`
- [x] Tipos exportados conforme design
- [x] Sem erro de TypeScript

**Tests**: unit (arquivo criado em T5, mas asserts destas funções já cobertos lá)
**Gate**: build

---

### T2: Implementar `computeMonthlySpend`

**What**: Somar despesas por mês de competência (ciclo 26..25) para uma lista de meses.
**Where**: `src/lib/dashboard-helpers.ts` (modificar)
**Depends on**: T1
**Reuses**: `expenseMonthKeyFromIso` de `src/lib/expense-helpers.ts`
**Requirement**: DASH-03, DASH-13

**Tools**: MCP: NONE · Skill: NONE

**Done when**:
- [x] Retorna `Map<string, number>` com entrada para **todos** os meses pedidos (zero quando não há despesa)
- [x] Despesa sem `cr6ca_expense_date` é ignorada sem lançar erro
- [x] Despesa fora da lista de meses não é contabilizada
- [x] Fronteira do ciclo respeitada: dia 25 cai no mês corrente, dia 26 cai no mês seguinte
- [x] Sem erro de TypeScript

**Tests**: unit (em T5)
**Gate**: build

---

### T3: Implementar `computeMonthlyExpected`

**What**: Somar, por mês calendário, receitas lançadas e parcelas a receber **não confirmadas**, sem dupla contagem.
**Where**: `src/lib/dashboard-helpers.ts` (modificar)
**Depends on**: T1
**Reuses**: `monthKey` de `src/lib/utils.ts`; regra de confirmação de `src/lib/receivable-helpers.ts`
**Requirement**: DASH-14

**Tools**: MCP: NONE · Skill: NONE

**Done when**:
- [x] Receitas agrupadas por mês calendário do `cr6ca_income_date`
- [x] Parcela entra **apenas** quando `cr6ca_received_date` e `cr6ca_income_id` estão ambos vazios (confirmada já existe como receita)
- [x] Parcela não confirmada é alocada no mês do `cr6ca_due_date`, mesmo se vencida
- [x] Retorna entrada para todos os meses pedidos (zero quando vazio)
- [x] Sem erro de TypeScript

**Tests**: unit (em T5)
**Gate**: build

---

### T4: Implementar `computeExpenseForecast` e `buildDashboardTrendSeries`

**What**: Calcular a previsão (média dos 6 últimos meses de competência fechados, ancorada no mês corrente real) e montar os pontos da série com `forecastSpend` nulo em meses fechados.
**Where**: `src/lib/dashboard-helpers.ts` (modificar)
**Depends on**: T2, T3
**Reuses**: `getClosedExpenseMonths` (criada aqui), `computeMonthlySpend`, `computeMonthlyExpected`, `isExpenseMonthClosed`
**Requirement**: DASH-15, DASH-16

**Tools**: MCP: NONE · Skill: NONE

**Done when**:
- [x] `getClosedExpenseMonths(referenceDate, count)` nunca inclui a competência do mês corrente
- [x] Média usa apenas meses fechados **com despesa**; meses sem lançamento não entram no denominador
- [x] `monthsUsed < 6` ⇒ `isReducedBase === true`
- [x] Zero meses fechados com despesa ⇒ `value === null` e `monthsUsed === 0`
- [x] `buildDashboardTrendSeries` retorna 12 pontos com `label` pt-BR ("set/26"), `isClosed`, `isSelected`
- [x] `forecastSpend` é `null` em todo mês fechado e igual a `forecast.value` nos meses abertos
- [x] Sem erro de TypeScript

**Tests**: unit (em T5)
**Gate**: build

---

### T5: Escrever testes unitários de `dashboard-helpers`

**What**: Suíte Vitest cobrindo janela de meses, agregações, anti-duplicidade e previsão.
**Where**: `src/lib/__tests__/dashboard-helpers.test.ts` (novo)
**Depends on**: T4
**Reuses**: Padrão de `src/lib/__tests__/accumulated-wealth-helpers.test.ts`
**Requirement**: DASH-12..DASH-16, DASH-21

**Tools**: MCP: NONE · Skill: NONE

**Done when**:
- [x] Janela de 12 meses com virada de ano nas duas direções
- [x] `computeMonthlySpend` na fronteira 25/26 do ciclo
- [x] `computeMonthlyExpected` com parcela confirmada + receita correspondente → valor contado **uma única vez**
- [x] `computeMonthlyExpected` com parcela vencida não confirmada → alocada no mês do vencimento
- [x] `computeExpenseForecast` com 6, 3 e 0 meses fechados
- [x] `isExpenseMonthClosed` na fronteira do mês corrente
- [x] `getDashboardQueryRange` cobre janela + base de previsão (implementar a função aqui se ainda não existir)
- [x] Gate: `npm run test` verde; nenhum teste pré-existente removido ou pulado

**Tests**: unit
**Gate**: quick

**Commit**: `feat(dashboard): add pure helpers for month window, trend series and expense forecast`

---

### T6: Criar `useDashboardSnapshot` [P]

**What**: Hook que carrega dados independentes do mês (assets, positions, rf_contributions, goals, wealthadjustments, plano de orçamento) com erro isolado por fonte.
**Where**: `src/hooks/useDashboardSnapshot.ts` (novo — criar a pasta)
**Depends on**: T5
**Reuses**: `select`/filtros de `src/pages/AccumulatedWealthPage.tsx`; lógica de plano canônico atual de `DashboardPage.tsx`; `buildWealthAdjustmentsFilter`, `buildTransactionalCutoffFilter`
**Requirement**: DASH-06, DASH-07, DASH-11, DASH-20

**Tools**: MCP: NONE · Skill: NONE

**Done when**:
- [x] Retorna `{ data, loading, errors }` com erro por fonte (não um erro global)
- [x] Carrega as 7 fontes em um único `Promise.all`
- [x] Falha de uma fonte não impede o preenchimento das demais
- [x] Inclui as despesas/receitas do corte transacional necessárias para `computeAccumulatedWealth`, usando os mesmos filtros da página de Patrimônio
- [x] Não refaz consulta ao trocar o mês selecionado (sem `selectedMonth` nas dependências)
- [x] Gate: `npm run build` sem erros

**Tests**: none
**Gate**: build

---

### T7: Criar `useDashboardWindow` [P]

**What**: Hook que carrega despesas, receitas e parcelas a receber do intervalo completo, refazendo a busca quando o mês selecionado muda.
**Where**: `src/hooks/useDashboardWindow.ts` (novo)
**Depends on**: T5
**Reuses**: `getDashboardQueryRange` (T5), `Cr6ca_expensesService`, `Cr6ca_incomesService`, `Cr6ca_receivableinstallmentsService`
**Requirement**: DASH-02, DASH-20, DASH-21

**Tools**: MCP: NONE · Skill: NONE

**Done when**:
- [x] **Uma** consulta por tabela cobrindo todo o intervalo (janela de 12 meses + base de previsão de 6 meses + as 6 barras) — nunca uma chamada por mês
- [x] Refaz a busca quando `selectedMonthKey` muda
- [x] Retorna `{ data, loading, errors }` com erro por fonte
- [x] Falha nas parcelas a receber não impede o carregamento de receitas/despesas
- [x] `select` inclui os campos necessários: despesas (`cr6ca_amount`, `cr6ca_expense_date`, `cr6ca_name`, `_cr6ca_category_value`), receitas (`cr6ca_amount`, `cr6ca_income_date`), parcelas (`cr6ca_amount`, `cr6ca_due_date`, `cr6ca_received_date`, `cr6ca_income_id`)
- [x] Gate: `npm run build` sem erros

**Tests**: none
**Gate**: build

---

### T8: Criar `DashboardKpiCards` [P]

**What**: Componente com os 5 KPIs na ordem Patrimônio total → Saldo do mês → Orçamento usado → Total investido → Progresso das metas, cada um com loading/erro/vazio próprios.
**Where**: `src/components/dashboard/DashboardKpiCards.tsx` (novo — criar a pasta)
**Depends on**: T5
**Reuses**: Markup dos cards atuais de `DashboardPage.tsx`; `Card`, `Progress`, `cn`, `formatBRL`
**Requirement**: DASH-05, DASH-09, DASH-11

**Tools**: MCP: NONE · Skill: NONE

**Done when**:
- [x] Props no formato de estado por card (`loading | error | empty | ready`)
- [x] Patrimônio total é o primeiro card, com rótulo explícito de "valor atual"
- [x] Total investido também rotulado como "valor atual"
- [x] Card de Patrimônio total navega para a página de Patrimônio Acumulado
- [x] Grid responsiva acomodando 5 cards (ajustar de `xl:grid-cols-4` para layout que comporte 5)
- [x] Estados vazios preservam as mensagens atuais ("adicione posições em Portfólio" etc.)
- [x] Gate: `npm run build` sem erros

**Tests**: none
**Gate**: build

---

### T9: Criar `DashboardTrendChart` [P]

**What**: Gráfico de linha de 12 meses com as três séries, gasto real dividido em sólido/tracejado e previsão apenas em meses abertos.
**Where**: `src/components/dashboard/DashboardTrendChart.tsx` (novo)
**Depends on**: T5
**Reuses**: Padrão de `src/components/wealth/WealthEvolutionChart.tsx` (registro Chart.js, `maintainAspectRatio: false`, `h-72`, tooltip BRL)
**Requirement**: DASH-13, DASH-15, DASH-16, DASH-17, DASH-19

**Tools**: MCP: NONE · Skill: NONE

**Done when**:
- [x] Registra `LineElement`, `PointElement`, `CategoryScale`, `LinearScale`, `Tooltip`, `Legend`
- [x] "Gasto real" em dois datasets sobre os mesmos labels: sólido (fechados) e tracejado `borderDash: [6, 4]` (abertos), com o ponto de fronteira repetido para a linha não quebrar
- [x] "A receber" em dataset próprio
- [x] "Gasto previsto" com `null` em meses fechados e `spanGaps: false`
- [x] Base reduzida vira sufixo no label: `Gasto previsto (base: N meses)`
- [x] Previsão indisponível ⇒ série omitida + mensagem de histórico insuficiente
- [x] Tooltip formata as três séries em BRL
- [x] Legenda clicável (comportamento padrão do Chart.js) sem quebrar quando todas as séries são ocultadas
- [x] Estados de loading, erro e vazio tratados no próprio card
- [x] Gate: `npm run build` sem erros

**Tests**: none
**Gate**: build

---

### T10: Adicionar seletor de mês e estado em `DashboardPage`

**What**: Introduzir `selectedMonth`, o `Input type="month"` no cabeçalho e o fallback para o mês corrente quando o campo é limpo.
**Where**: `src/pages/DashboardPage.tsx` (modificar)
**Depends on**: T6, T7, T8, T9
**Reuses**: Padrão do seletor em `src/pages/BudgetPage.tsx` (~linha 685), classe `w-44`
**Requirement**: DASH-01, DASH-04

**Tools**: MCP: NONE · Skill: NONE

**Done when**:
- [x] Estado inicializa com `expenseMonthKey(new Date())`
- [x] Seletor no cabeçalho, alinhado à direita, mesmo padrão visual de Orçamento
- [x] Campo limpo ⇒ volta ao mês corrente, sem estado inválido
- [x] Subtítulo da página reflete o mês selecionado, não `new Date()`
- [x] Gate: `npm run build` sem erros

**Tests**: none
**Gate**: build

---

### T11: Ligar hooks e KPIs em `DashboardPage`

**What**: Substituir o `useEffect` monolítico pelos dois hooks e trocar os 4 cards inline pelo `DashboardKpiCards`, corrigindo Total investido e adicionando Patrimônio total.
**Where**: `src/pages/DashboardPage.tsx` (modificar)
**Depends on**: T10
**Reuses**: `computeInvestmentsCurrentValue` e `computeAccumulatedWealth` de `src/lib/accumulated-wealth-helpers.ts`
**Requirement**: DASH-02, DASH-05, DASH-06, DASH-07, DASH-08, DASH-09, DASH-10, DASH-20

**Tools**: MCP: NONE · Skill: NONE

**Done when**:
- [x] `useEffect` original e os `useState` de dados removidos (sem código morto)
- [x] Total investido usa `computeInvestmentsCurrentValue` — o cálculo `quantity × current_price` é **eliminado**
- [x] Patrimônio total usa `computeAccumulatedWealth` sem alterar a fórmula
- [x] Saldo do mês e Orçamento usado refletem o mês selecionado
- [x] Falha em uma fonte degrada apenas os cards afetados
- [x] Gate: `npm run build` sem erros

**Tests**: none
**Gate**: build

---

### T12: Ligar gráficos e Top 5 ao mês selecionado

**What**: Inserir `DashboardTrendChart` na página e fazer doughnut, barras de 6 meses e Top 5 seguirem o mês selecionado.
**Where**: `src/pages/DashboardPage.tsx` (modificar)
**Depends on**: T11
**Reuses**: `buildDashboardTrendSeries`, `computeExpenseForecast`, `computeMonthlySpend`
**Requirement**: DASH-02, DASH-12, DASH-18

**Tools**: MCP: NONE · Skill: NONE

**Done when**:
- [x] `DashboardTrendChart` renderizado em largura total, acima da linha de doughnut/barras
- [x] Doughnut filtra pelo mês selecionado e o título deixa de dizer "mês atual" fixo
- [x] Barras de 6 meses ancoradas no mês selecionado (não em `new Date()`)
- [x] Top 5 reflete o mês selecionado
- [x] Trocar o mês atualiza todas as seções sem recarregar a página
- [x] Gate: `npm run build` sem erros

**Tests**: none
**Gate**: build

**Commit**: `feat(dashboard): add month navigation, wealth KPI and 12-month trend chart`

---

### T13: Validação final e atualização de estado

**What**: Rodar o gate completo, conferir paridade numérica com Portfólio e Patrimônio Acumulado e atualizar spec/roadmap/state.
**Where**: `.specs/features/dashboard-reformulation/spec.md`, `.specs/project/ROADMAP.md`, `.specs/project/STATE.md`
**Depends on**: T12
**Reuses**: —
**Requirement**: Todos

**Tools**: MCP: NONE · Skill: NONE

**Done when**:
- [x] `npm run test && npm run build && npm run lint` verdes — 91 testes / 7 arquivos, build ok, lint sem regressão (45 problemas pré-existentes, idênticos ao baseline)
- [x] Contagem de testes ≥ baseline anterior (nenhuma deleção silenciosa) — 78 → 91
- [ ] Total investido do dashboard confere com a página Portfólio — **requer UAT**
- [ ] Patrimônio total do dashboard confere com a página Patrimônio Acumulado — **requer UAT**
- [ ] Traceability em `spec.md` atualizada para `Verified` — atualmente `Implemented`; vira `Verified` após UAT
- [x] F16 marcada como `Done` no ROADMAP
- [x] Lições e decisões de implementação registradas em STATE.md

**Tests**: none
**Gate**: full

---

## Parallel Execution Map

```
Phase 1 (Sequencial — lógica pura):
  T1 → T2 → T3 → T4 → T5

Phase 2 (Paralelo — 4 arquivos novos e distintos):
  T5 completo, então:
    ├── T6 [P]  src/hooks/useDashboardSnapshot.ts
    ├── T7 [P]  src/hooks/useDashboardWindow.ts
    ├── T8 [P]  src/components/dashboard/DashboardKpiCards.tsx
    └── T9 [P]  src/components/dashboard/DashboardTrendChart.tsx

Phase 3 (Sequencial — mesmo arquivo):
  T6, T7, T8, T9 → T10 → T11 → T12

Phase 4:
  T12 → T13
```

**Nota de paralelismo:** T6–T9 são `[P]` porque cada um cria um arquivo exclusivo e nenhum importa o outro (os componentes recebem tudo por props). T10–T12 são obrigatoriamente sequenciais: os três modificam `DashboardPage.tsx`.

---

## Task Granularity Check

| Task | Escopo | Status |
|---|---|---|
| T1 | tipos + 2 funções, 1 arquivo | ✅ Granular |
| T2 | 1 função | ✅ Granular |
| T3 | 1 função | ✅ Granular |
| T4 | 2 funções coesas (previsão + série que a consome) | ⚠️ OK — mesmo arquivo, alta coesão |
| T5 | 1 arquivo de teste | ✅ Granular |
| T6 | 1 hook | ✅ Granular |
| T7 | 1 hook | ✅ Granular |
| T8 | 1 componente | ✅ Granular |
| T9 | 1 componente | ✅ Granular |
| T10 | 1 mudança focada (estado + seletor) | ✅ Granular |
| T11 | 1 mudança focada (hooks + KPIs) | ✅ Granular |
| T12 | 1 mudança focada (gráficos + Top 5) | ✅ Granular |
| T13 | validação + docs | ✅ Granular |

---

## Diagram-Definition Cross-Check

| Task | Depends on (corpo) | Diagrama | Status |
|---|---|---|---|
| T1 | None | raiz da Phase 1 | ✅ |
| T2 | T1 | T1 → T2 | ✅ |
| T3 | T1 | T2 → T3 (cadeia sequencial da fase) | ✅ |
| T4 | T2, T3 | T3 → T4 (T2 satisfeito transitivamente) | ✅ |
| T5 | T4 | T4 → T5 | ✅ |
| T6 | T5 | T5 → T6 [P] | ✅ |
| T7 | T5 | T5 → T7 [P] | ✅ |
| T8 | T5 | T5 → T8 [P] | ✅ |
| T9 | T5 | T5 → T9 [P] | ✅ |
| T10 | T6, T7, T8, T9 | T6, T7, T8, T9 → T10 | ✅ |
| T11 | T10 | T10 → T11 | ✅ |
| T12 | T11 | T11 → T12 | ✅ |
| T13 | T12 | T12 → T13 | ✅ |

**Nota:** T3 depende logicamente apenas de T1, mas roda depois de T2 por serem o mesmo arquivo (evita conflito de edição). O diagrama expressa a ordem de execução real.

---

## Test Co-location Validation

| Task | Camada criada | Teste exigido | Campo `Tests` | Status |
|---|---|---|---|---|
| T1–T4 | `src/lib/` puro | unit | unit (consolidado em T5) | ✅ |
| T5 | teste | — | unit | ✅ |
| T6, T7 | `src/hooks/` | none (sem infra) | none | ✅ |
| T8, T9 | `src/components/` | none | none | ✅ |
| T10–T12 | `src/pages/` | none | none | ✅ |
| T13 | docs/validação | none | none | ✅ |

**Exceção documentada:** T1–T4 constroem incrementalmente o mesmo arquivo e têm seus testes consolidados em T5, que é a última tarefa da fase e o gate `quick` dela. Nenhuma tarefa da Phase 1 fecha sem que T5 esteja verde.

---

## Requirement Traceability

| Requirement | Tasks |
|---|---|
| DASH-01 | T10 |
| DASH-02 | T7, T11, T12 |
| DASH-03 | T2, T3 |
| DASH-04 | T10 |
| DASH-05 | T8, T11 |
| DASH-06 | T6, T11 |
| DASH-07 | T6, T11 |
| DASH-08 | T11, T13 |
| DASH-09 | T8, T11 |
| DASH-10 | T11, T13 |
| DASH-11 | T6, T8 |
| DASH-12 | T1, T12 |
| DASH-13 | T2, T4, T9 |
| DASH-14 | T3 |
| DASH-15 | T4, T9 |
| DASH-16 | T4, T9 |
| DASH-17 | T9 |
| DASH-18 | T12 |
| DASH-19 | T9 |
| DASH-20 | T6, T7, T11 |
| DASH-21 | T5, T7 |

**Cobertura:** 21/21 requisitos mapeados para tasks. Nenhum órfão.

