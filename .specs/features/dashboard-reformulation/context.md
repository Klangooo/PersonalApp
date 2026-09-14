# Dashboard Reformulation Context

**Gathered:** 2026-09-14
**Spec:** `.specs/features/dashboard-reformulation/spec.md`
**Status:** Ready for design

---

## Feature Boundary

Reformular a página Dashboard para: (1) permitir navegação entre meses, (2) corrigir o KPI de Total investido, (3) adicionar o KPI de Patrimônio total e (4) adicionar um gráfico de linha de 12 meses cruzando gasto real, total a receber e gasto previsto. Nenhuma mudança de schema no Dataverse e nenhuma alteração nas fórmulas já existentes de carteira e patrimônio.

---

## Implementation Decisions

### Navegação entre meses

- Seletor de mês no cabeçalho do dashboard, mesmo padrão de Orçamento (`Input type="month"`, largura `w-44`)
- Default = mês corrente; limpar o campo volta ao mês corrente
- Acompanham o mês selecionado: Saldo do mês, Orçamento usado, doughnut de despesas por categoria, barras de 6 meses e Top 5 maiores gastos
- **Não** acompanham o mês selecionado: "Total investido" e "Patrimônio total" — são snapshots do valor atual e devem trazer rótulo explícito de "valor atual" para evitar leitura errada
- Despesas continuam usando o ciclo de competência 26..25; receitas continuam usando mês calendário

### KPIs

- Passam a ser 5 cards, nesta ordem: **Patrimônio total**, Saldo do mês, Orçamento usado, Total investido, Progresso das metas
- Patrimônio total em destaque à esquerda (primeiro card da grid)
- Patrimônio total reusa `computeAccumulatedWealth`; Total investido reusa `computeInvestmentsCurrentValue` — nenhuma fórmula nova, para garantir divergência zero com as páginas Patrimônio Acumulado e Portfólio
- Cada card degrada isoladamente: loading e erro no próprio card, sem derrubar a página

### Gráfico de linha de 12 meses

- Janela: **4 meses anteriores + mês selecionado + 7 meses futuros**, deslocando junto com o seletor
- Série **Gasto real**: despesas por ciclo 26..25; nos meses ainda abertos (corrente e futuros) a linha é **tracejada**, sinalizando "já comprometido, mês em aberto" — os lançamentos futuros (parcelas e despesas fixas) continuam aparecendo
- Série **A receber**: receitas já lançadas no mês + parcelas de recebíveis pendentes com vencimento naquele mês; parcela confirmada conta apenas uma vez (pela receita gerada), sem salário previsto nem estimativas
- Série **Gasto previsto**: **média dos 6 últimos meses de competência já fechados** (base estável, suaviza sazonalidade), plotada apenas nos meses ainda não fechados
- Com menos de 6 meses fechados: calcular com o que existe e sinalizar a base reduzida; sem nenhum mês fechado: ocultar a série
- Tooltip com as 3 séries formatadas em BRL

### Gráficos existentes

- O gráfico de barras de gastos dos últimos 6 meses **permanece** (comparação rápida), apenas passa a ancorar sua janela no mês selecionado
- Doughnut por categoria e Top 5 permanecem, ambos seguindo o mês selecionado

### Agent's Discretion

- Posicionamento vertical do novo gráfico de linha na página e tratamento responsivo
- Paleta/cores exatas das 3 séries (respeitando a identidade atual do app e o tema claro/escuro)
- Forma de sinalizar "base reduzida" da previsão (rótulo da legenda, tooltip ou badge)
- Estratégia de busca de dados (hook compartilhado, agregação em helpers puros, granularidade das queries) — desde que respeite a janela única de consulta e a degradação por seção

---

## Specific References

- Seletor de mês: replicar a experiência já existente em `BudgetPage.tsx`
- Cálculos: reusar `accumulated-wealth-helpers.ts` e `portfolio-helpers.ts` como fonte da verdade
- Competência de despesas: `expense-helpers.ts` (`expenseMonthKey`, `getExpenseMonthBounds`)
- Recebíveis: `receivable-helpers.ts` para status/confirmação das parcelas

---

## Deferred Ideas

- Drill-down clicável nos pontos do gráfico de linha (navegar para Despesas/Receitas do mês)
- Previsão de receitas futuras com base no salário padrão configurado
- Evolução histórica do valor de mercado da carteira (exige snapshot persistido de cotações)
- Comparação orçamento planejado × previsto no mesmo gráfico de linha
