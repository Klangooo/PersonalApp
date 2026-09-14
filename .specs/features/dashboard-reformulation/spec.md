# Dashboard Reformulation Specification

**Criado:** 2026-09-14
**Escopo:** Large
**Status:** Aguardando aprovação → Design

## Problem Statement

O dashboard só enxerga o mês corrente (tudo é derivado de `new Date()`), impedindo análise retrospectiva ou de meses futuros já comprometidos. Além disso, o KPI "Total investido" está errado — considera apenas `quantidade × preço atual` de `cr6ca_positions`, ignorando toda a Renda Fixa (que passou a viver em `cr6ca_rf_contributions` após a reformulação da carteira) — e não existe nenhum indicador de Patrimônio total no dashboard, mesmo o cálculo já existindo na página de Patrimônio Acumulado. Falta também uma visão temporal que cruze gasto real, recebimentos e gasto previsto.

## Goals

- [ ] Permitir navegar entre meses no dashboard, com todos os indicadores mensais respondendo ao mês selecionado
- [ ] Corrigir "Total investido" para refletir o valor real da carteira (Ações/FIIs + Renda Fixa)
- [ ] Exibir "Patrimônio total" no dashboard com o mesmo valor apresentado na página Patrimônio Acumulado (divergência zero)
- [ ] Entregar gráfico de linha de 12 meses cruzando gasto real, total a receber e gasto previsto

## Out of Scope

| Item | Motivo |
|------|--------|
| Histórico de valor de mercado da carteira mês a mês | Não há snapshot histórico de cotações persistido; exigiria nova tabela e job |
| Evolução mensal do Patrimônio total no dashboard | Já existe o gráfico dedicado na página Patrimônio Acumulado (`WealthEvolutionChart.tsx`) |
| Previsão de receitas futuras (salário previsto) | Usuário optou por só contar o que está efetivamente lançado/agendado |
| Exportação dos dados do gráfico | Fora do escopo do produto (ver Deferred Ideas em STATE.md) |
| Drill-down clicável dos pontos do gráfico | Evolução futura; o gráfico é informativo nesta entrega |
| Alterar o cálculo de Patrimônio Acumulado | O cálculo é reusado como está; qualquer mudança de fórmula é outra feature |

---

## User Stories

### P1: Navegação entre meses ⭐ MVP

**User Story**: Como usuário, quero selecionar qualquer mês no dashboard para analisar meses passados e futuros, e não apenas o mês corrente.

**Why P1**: É o bloqueio central — hoje o dashboard é cego para qualquer mês que não seja o atual.

**Acceptance Criteria**:

1. WHEN o dashboard é aberto THEN o sistema SHALL selecionar o mês corrente por padrão e exibir um seletor de mês no cabeçalho, no mesmo padrão visual de Orçamento (`Input type="month"`)
2. WHEN o usuário troca o mês THEN o sistema SHALL recalcular Saldo do mês, Orçamento usado, gráfico de despesas por categoria, gráfico de barras de 6 meses e Top 5 maiores gastos com base no mês selecionado
3. WHEN o mês selecionado é usado para despesas THEN o sistema SHALL aplicar o ciclo de competência 26..25 já vigente (`expenseMonthKey` / `getExpenseMonthBounds`)
4. WHEN o mês selecionado é usado para receitas THEN o sistema SHALL aplicar o mês calendário (dia 01 até o fim do mês), mantendo a convenção atual
5. WHEN o mês selecionado não tem despesas ou receitas THEN o sistema SHALL exibir estado vazio por seção, sem erro e sem gráfico quebrado
6. WHEN o mês selecionado muda THEN o sistema SHALL manter "Total investido" e "Patrimônio total" com os valores atuais (snapshot de hoje), exibindo rótulo explícito ("valor atual") para evitar interpretação errada

**Independent Test**: Selecionar um mês anterior com dados conhecidos e conferir que Saldo, Orçamento usado e Top 5 correspondem ao que a página de Despesas mostra para o mesmo mês.

---

### P1: Correção do Total investido ⭐ MVP

**User Story**: Como usuário, quero que "Total investido" mostre o valor real da minha carteira, incluindo Renda Fixa.

**Why P1**: O indicador está numericamente errado hoje, o que compromete a confiança no dashboard inteiro.

**Acceptance Criteria**:

1. WHEN o dashboard calcula "Total investido" THEN o sistema SHALL reusar `computeInvestmentsCurrentValue` (`src/lib/accumulated-wealth-helpers.ts`), somando Ações/FIIs (posições) e Renda Fixa (contribuições)
2. WHEN existe ativo de Renda Fixa com contribuições THEN o sistema SHALL incluir seu valor atual calculado (`calcRfAssetSummary`), não zero
3. WHEN uma posição não tem preço atual THEN o sistema SHALL usar o preço médio como fallback, conforme regra já existente na carteira
4. WHEN não há nenhum ativo cadastrado THEN o sistema SHALL exibir o estado vazio atual, direcionando para a página Portfólio
5. WHEN o valor é exibido THEN o sistema SHALL ser idêntico ao "valor atual da carteira" mostrado na página Portfólio para os mesmos dados

**Independent Test**: Com um ativo de RF cadastrado, conferir que o card do dashboard bate com a página Portfólio (hoje a diferença é exatamente o valor de RF).

---

### P1: Card de Patrimônio total ⭐ MVP

**User Story**: Como usuário, quero ver meu Patrimônio total direto no dashboard, sem precisar abrir a página de Patrimônio Acumulado.

**Why P1**: É o número de topo do app; o dashboard é a tela de entrada.

**Acceptance Criteria**:

1. WHEN o dashboard carrega THEN o sistema SHALL exibir um card "Patrimônio total" como primeiro KPI, seguido de Saldo do mês, Orçamento usado, Total investido e Progresso das metas (5 cards)
2. WHEN o Patrimônio total é calculado THEN o sistema SHALL reusar `computeAccumulatedWealth` (`src/lib/accumulated-wealth-helpers.ts`) sem alterar a fórmula, garantindo valor idêntico ao da página Patrimônio Acumulado
3. WHEN o card é exibido THEN o sistema SHALL indicar que se trata do valor atual (não do mês selecionado) e oferecer navegação para a página Patrimônio Acumulado
4. WHEN o cálculo depende de dados ainda carregando THEN o sistema SHALL exibir estado de carregamento no card, sem bloquear os demais KPIs
5. WHEN alguma consulta de origem falha THEN o sistema SHALL exibir mensagem de indisponibilidade no card, mantendo o restante do dashboard funcional

**Independent Test**: Abrir dashboard e página Patrimônio Acumulado e confirmar valores iguais ao centavo.

---

### P1: Gráfico de linha de 12 meses ⭐ MVP

**User Story**: Como usuário, quero um gráfico de linha de 12 meses cruzando gasto real, total a receber e gasto previsto, para enxergar tendência e meses apertados com antecedência.

**Why P1**: É a principal capacidade nova pedida nesta reformulação.

**Acceptance Criteria**:

1. WHEN o gráfico é montado THEN o sistema SHALL exibir 12 meses: 4 meses anteriores ao mês selecionado, o mês selecionado e 7 meses posteriores
2. WHEN o usuário troca o mês selecionado THEN o sistema SHALL deslocar a janela de 12 meses mantendo a proporção 4 / atual / 7
3. WHEN a série "Gasto real" é calculada THEN o sistema SHALL somar as despesas de cada mês pelo ciclo de competência 26..25
4. WHEN um mês da série "Gasto real" ainda não está fechado (mês corrente ou futuro) THEN o sistema SHALL exibir o valor já lançado com linha tracejada, sinalizando "já comprometido, mês em aberto"
5. WHEN a série "A receber" é calculada THEN o sistema SHALL somar, por mês calendário, as receitas já lançadas (`cr6ca_incomes`) e as parcelas de recebíveis ainda não confirmadas com vencimento naquele mês (`cr6ca_receivableinstallment`)
6. WHEN uma parcela de recebível já foi confirmada e gerou receita THEN o sistema SHALL contabilizá-la uma única vez (pela receita gerada), sem duplicidade
7. WHEN a série "Gasto previsto" é calculada THEN o sistema SHALL usar a média das despesas dos 6 últimos meses de competência já fechados, contados a partir do mês corrente real
8. WHEN o mês do gráfico ainda não está fechado THEN o sistema SHALL plotar o "Gasto previsto" nesse mês; para meses já fechados a série de previsão SHALL ficar sem ponto
9. WHEN existem menos de 6 meses fechados com dados THEN o sistema SHALL calcular a média com os meses disponíveis e sinalizar a base reduzida no rótulo/tooltip
10. WHEN não existe nenhum mês fechado com despesas THEN o sistema SHALL ocultar a série de previsão e informar que ainda não há histórico suficiente
11. WHEN o usuário passa o mouse sobre um mês THEN o sistema SHALL exibir tooltip com as três séries formatadas em BRL
12. WHEN o gráfico é exibido THEN o sistema SHALL manter o gráfico de barras de 6 meses existente, com sua janela ancorada no mês selecionado

**Independent Test**: Selecionar o mês corrente e conferir: gasto real bate com a página de Despesas; "a receber" bate com Receitas + A Receber; previsão bate com a média manual dos 6 meses fechados anteriores.

---

### P2: Legenda interativa do gráfico de linha

**User Story**: Como usuário, quero ligar/desligar cada série do gráfico para comparar apenas o que me interessa.

**Why P2**: Melhora a leitura, mas o gráfico entrega valor sem isso.

**Acceptance Criteria**:

1. WHEN o usuário clica em um item da legenda THEN o sistema SHALL ocultar/reexibir a série correspondente mantendo a escala legível
2. WHEN todas as séries estão ocultas THEN o sistema SHALL manter o gráfico renderizado com eixo vazio, sem erro

**Independent Test**: Desligar "Gasto previsto" e verificar que as demais séries continuam corretas.

---

## Edge Cases

- WHEN o mês selecionado é anterior ao corte de histórico transacional (`WEALTH_TRANSACTION_CUTOFF` = 2026-07-26) THEN o sistema SHALL exibir os dados mensais normalmente e manter o Patrimônio total no valor atual (o corte afeta apenas a fórmula de patrimônio)
- WHEN o usuário limpa o campo de mês THEN o sistema SHALL reverter para o mês corrente em vez de quebrar
- WHEN o mês selecionado está no futuro e não há nenhuma despesa lançada THEN o sistema SHALL exibir gasto real zero e manter a previsão plotada
- WHEN uma parcela de recebível está vencida e não confirmada THEN o sistema SHALL mantê-la no mês do vencimento original na série "A receber"
- WHEN uma consulta do Dataverse falha THEN o sistema SHALL degradar por seção (card/gráfico afetado mostra erro) sem derrubar a página inteira
- WHEN o intervalo de meses exige consulta ampla THEN o sistema SHALL buscar o período em uma única janela (do primeiro ao último mês do gráfico), sem uma chamada por mês

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
|---|---|---|---|
| DASH-01 | P1: Navegação entre meses (seletor + default mês corrente) | T10 | Implemented |
| DASH-02 | P1: Navegação entre meses (recálculo de indicadores mensais) | T11, T12 | Implemented |
| DASH-03 | P1: Navegação entre meses (ciclo 26..25 vs mês calendário) | T2, T11 | Implemented |
| DASH-04 | P1: Navegação entre meses (estados vazios) | T8, T11, T12 | Implemented |
| DASH-05 | P1: Navegação entre meses (snapshot atual rotulado) | T8, T11 | Implemented |
| DASH-06 | P1: Total investido (reuso de computeInvestmentsCurrentValue) | T11 | Implemented |
| DASH-07 | P1: Total investido (inclusão de Renda Fixa) | T11 | Implemented |
| DASH-08 | P1: Total investido (paridade com página Portfólio) | T11 | Implemented |
| DASH-09 | P1: Patrimônio total (card + ordem dos 5 KPIs) | T8, T11 | Implemented |
| DASH-10 | P1: Patrimônio total (paridade com Patrimônio Acumulado) | T11 | Implemented |
| DASH-11 | P1: Patrimônio total (loading/erro isolados) | T8, T11 | Implemented |
| DASH-12 | P1: Gráfico de linha (janela 4 / atual / 7) | T1, T4 | Implemented |
| DASH-13 | P1: Gráfico de linha (série Gasto real + tracejado em meses abertos) | T9 | Implemented |
| DASH-14 | P1: Gráfico de linha (série A receber sem duplicidade) | T3 | Implemented |
| DASH-15 | P1: Gráfico de linha (série Gasto previsto — média 6 meses fechados) | T4 | Implemented |
| DASH-16 | P1: Gráfico de linha (base reduzida / sem histórico) | T9 | Implemented |
| DASH-17 | P1: Gráfico de linha (tooltip BRL) | T9 | Implemented |
| DASH-18 | P1: Gráfico de linha (barras de 6 meses ancoradas no mês selecionado) | T7, T12 | Implemented |
| DASH-19 | P2: Legenda interativa | T9 | Implemented |
| DASH-20 | Edge: degradação por seção em falha de consulta | T6, T7, T8 | Implemented |
| DASH-21 | Edge: janela única de consulta para os 12 meses | T7 | Implemented |

**Coverage:** 21 total, 21 mapeados para tasks, 0 não mapeados ✅

**Status legend:** `Implemented` = código escrito e gate automatizado (test + build + lint) verde. Passa a `Verified` após UAT com o usuário.

---

## Success Criteria

- [ ] É possível navegar para qualquer mês e os indicadores mensais batem com as páginas de Despesas/Receitas/Orçamento do mesmo mês
- [ ] "Total investido" no dashboard = valor atual da carteira na página Portfólio (diferença zero)
- [ ] "Patrimônio total" no dashboard = valor da página Patrimônio Acumulado (diferença zero)
- [ ] Gráfico de linha exibe 12 meses com as 3 séries e previsão coerente com a média manual dos 6 meses fechados
- [ ] Lógica nova de agregação mensal e previsão coberta por testes unitários em helpers puros
- [ ] `npm run build` e suíte de testes passando
