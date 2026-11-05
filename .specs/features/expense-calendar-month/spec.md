# Despesas por mês-calendário e ordenação pela data exibida

## Status e escopo

- Data: 2026-10-30.
- Fase: implementação e validação local concluídas em 2026-10-30; sem deploy ou commit.
- Porte: Medium, com direcionamento técnico neste documento, sem design separado.
- Plano de execução solicitado pelo usuário: [tasks.md](tasks.md).
- Decisões confirmadas pelo usuário: [context.md](context.md).
- A etapa inicial foi documental; a implementação foi autorizada posteriormente e concluída sem alterar registros no Dataverse.

## Problema

Hoje, a competência de despesas usa o ciclo 26..25: uma ocorrência de 28/10 aparece em novembro. Além disso, a lista é ordenada pela data da ocorrência mensal, embora despesas parceladas exibam a data original da compra. Assim, a parcela de outubro de uma compra em 20/09 aparece entre despesas de 19/10 e 21/10, contrariando a ordem das datas visíveis.

## Objetivos

- Contabilizar cada ocorrência de despesa no seu mês-calendário, sem corte no dia 26.
- Preservar a data original exibida nas compras parceladas.
- Ordenar a lista de Despesas pela data exibida, da mais recente para a mais antiga.
- Aplicar a mesma competência a Despesas, Dashboard, Orçamento e Patrimônio, inclusive no histórico, sem regravar registros.

## Conceitos

- **Data da ocorrência:** data armazenada em `cr6ca_expense_date`; nas parceladas, representa a ocorrência daquela parcela.
- **Competência:** ano e mês da data da ocorrência. O intervalo mensal vai do dia 1, inclusive, ao dia 1 do mês seguinte, exclusivo.
- **Data exibida:** data apresentada ao usuário. Para despesas não parceladas, é a data da ocorrência; para parceladas, continua sendo a data original da compra, conforme a funcionalidade existente.
- **Ordenação da lista:** usa a data exibida, não a competência nem a data da ocorrência mensal.
- **Fatura:** neste escopo, significa o agrupamento mensal das despesas no app; não introduz regras de fechamento ou vencimento de cartão.

## Histórias e requisitos

### P1: Contabilizar despesas no mês correto

Como usuário, quero que cada despesa ou parcela seja contabilizada no mês da sua ocorrência para que os totais mensais representem o período correto.

| ID | Requisito |
|---|---|
| EXP-MONTH-01 | Despesas fixas, variáveis e parceladas devem usar o mês-calendário da ocorrência, sem deslocamento a partir do dia 26. |
| EXP-MONTH-02 | Uma compra parcelada deve ter a primeira parcela no mês da compra e as seguintes nos meses subsequentes. Ao informar uma parcela intermediária no cadastro, preservar a geração existente de ocorrências anteriores e posteriores. |
| EXP-MONTH-05 | Filtros, totais, gráficos e demais cálculos mensais de despesas em Despesas, Dashboard, Orçamento e Patrimônio devem usar a mesma competência. O mês inicial selecionado e a classificação de mês encerrado devem acompanhar a mudança do mês-calendário, não o dia 26. |
| EXP-MONTH-06 | A nova regra deve abranger registros existentes e novos, inclusive cadastro manual, importação CSV e recorrências, sem regravar datas, recriar séries ou exigir reimportação. |

**Critérios de aceite**

- QUANDO uma ocorrência tiver data de 28/10/2026, ENTÃO o sistema DEVE contabilizá-la em outubro/2026, não em novembro.
- QUANDO outubro/2026 for consultado, ENTÃO o sistema DEVE incluir ocorrências de 01/10/2026 até 31/10/2026, excluindo ocorrências anteriores a 01/10 e a partir de 01/11.
- QUANDO uma compra de 28/09/2026 em três parcelas for consultada, ENTÃO o sistema DEVE contabilizar 1/3 em setembro, 2/3 em outubro e 3/3 em novembro.
- QUANDO a nova regra estiver disponível, ENTÃO o sistema DEVE recalcular a competência do histórico nas consultas e cálculos, sem modificar os registros persistidos.
- QUANDO a data atual for 30/10/2026, ENTÃO o mês inicial de despesas DEVE ser outubro e outubro NÃO DEVE ser considerado encerrado apenas por ter passado o dia 25.

**Teste independente:** usar ocorrências nos dias 25, 26 e 28 de outubro e nas fronteiras 30/09 e 01/11; conferir associação mensal e contribuição aos cálculos nas quatro telas, respeitando seus demais filtros.

### P1: Preservar a data original e ordenar pela data visível

Como usuário, quero continuar vendo a data original de cada compra parcelada e encontrar as despesas da mais recente para a mais antiga, sem que parcelas antigas fiquem intercaladas entre compras recentes.

| ID | Requisito |
|---|---|
| EXP-MONTH-03 | A data exibida nas parceladas deve continuar sendo resolvida pela funcionalidade existente de data original, independentemente do mês de competência da parcela. |
| EXP-MONTH-04 | A lista de Despesas deve ser ordenada por data exibida decrescente, com a mesma sequência na tabela desktop e nos cards mobile, inclusive após filtros, cadastro, edição, exclusão e importação. |

**Critérios de aceite**

- QUANDO a parcela 2/3 de uma compra em 28/09/2026 aparecer em outubro, ENTÃO sua data exibida DEVE continuar sendo 28/09/2026.
- QUANDO a lista de outubro contiver despesas de 28/10, 21/10, 19/10 e a parcela 2/2 da compra de 20/09, ENTÃO a sequência DEVE ser 28/10, 21/10, 19/10 e 20/09.
- QUANDO a mesma seleção for exibida em desktop ou mobile, ENTÃO a ordem dos registros DEVE ser idêntica.
- QUANDO categoria ou tipo forem filtrados, ENTÃO os registros restantes DEVEM continuar ordenados pela data exibida decrescente.
- QUANDO duas despesas tiverem a mesma data exibida, ENTÃO o sistema DEVE preservar sua ordem relativa recebida; não há novo desempate de negócio.
- QUANDO faltar uma data exibível, ENTÃO o registro DEVE manter a indicação existente de ausência de data e ficar após os registros datados, caso esteja presente na lista. Isso não amplia os filtros mensais para incluir registros sem data.

**Teste independente:** montar a lista de outubro descrita acima e comparar a sequência dos IDs em desktop e mobile; repetir após aplicar um filtro.

## Exemplos de referência

### Despesas não parceladas

| Data da ocorrência | Competência | Data exibida |
|---|---|---|
| 25/10/2026 | Outubro/2026 | 25/10/2026 |
| 26/10/2026 | Outubro/2026 | 26/10/2026 |
| 28/10/2026 | Outubro/2026 | 28/10/2026 |
| 31/10/2026 | Outubro/2026 | 31/10/2026 |
| 01/11/2026 | Novembro/2026 | 01/11/2026 |

### Compra em 28/09/2026, em três parcelas

| Parcela | Data da ocorrência | Competência | Data exibida |
|---|---|---|---|
| 1/3 | 28/09/2026 | Setembro/2026 | 28/09/2026 |
| 2/3 | 28/10/2026 | Outubro/2026 | 28/09/2026 |
| 3/3 | 28/11/2026 | Novembro/2026 | 28/09/2026 |

A parcela 3/3 deve aparecer em novembro; o erro corrigido é deslocar a parcela 2/3 de outubro para novembro.

## Fronteiras e preservação de comportamento

- QUANDO o mês mudar de dezembro para janeiro, ENTÃO a competência DEVE atualizar também o ano, sem omitir ou duplicar ocorrências.
- QUANDO uma série atravessar fevereiro ou meses mais curtos, ENTÃO a geração de ocorrências DEVE preservar o ajuste existente para o último dia válido. Esta melhoria não redesenha a reconstrução da data original nesses casos.
- QUANDO a data vier em formato date-only ou ISO do Dataverse, ENTÃO o sistema DEVE preservar a data civil usada pelo app, sem deslocamento de dia ou mês por conversão de fuso.
- QUANDO uma despesa contribuir para mais de uma tela, ENTÃO sua competência DEVE ser a mesma; os totais absolutos podem diferir conforme os filtros e regras próprias de cada tela.
- QUANDO o Patrimônio recalcular despesas históricas, ENTÃO DEVE preservar seus marcos próprios (`WEALTH_TRANSACTION_CUTOFF` e `WEALTH_START_MONTH`) e demais regras. A mudança remove o ciclo 26..25, não esses marcos históricos.

## Fora de escopo

- Alterar valores, categorias, número de parcelas, agrupamentos ou quantidade de ocorrências geradas.
- Alterar a detecção de duplicidade no CSV ou as operações de edição e exclusão de séries.
- Criar configuração de fechamento de cartão, seletor de regime ou período de transição.
- Alterar competência de receitas, cálculos de investimentos ou marcos históricos do Patrimônio.
- Alterar rankings por valor, como o Top 5 de maiores gastos do Dashboard.
- Corrigir limitações preexistentes da reconstrução da data original em séries com ajuste de fim de mês.
- Executar migração de dados ou deploy. A implementação não fazia parte da etapa documental inicial e foi autorizada posteriormente.

## Direcionamento técnico para implementação

1. Centralizar a competência por mês-calendário nos helpers existentes: `getExpenseMonthBounds`, `expenseMonthKey`, `expenseMonthKeyFromIso` e `buildMonthFilter` em [expense-helpers.ts](../../../PersonalApp/src/lib/expense-helpers.ts).
2. Preservar `resolveExpenseDisplayDate` e a geração de ocorrências. Filtrar pela data da ocorrência; ordenar a coleção final pela data resolvida para exibição, sem substituir a data armazenada pela data original.
3. Compartilhar a mesma coleção ordenada entre tabela e cards de [ExpensesPage.tsx](../../../PersonalApp/src/pages/ExpensesPage.tsx). O `orderBy` remoto por `cr6ca_expense_date` não basta para garantir a nova ordem visível.
4. Conferir os consumidores em [DashboardPage.tsx](../../../PersonalApp/src/pages/DashboardPage.tsx), [BudgetPage.tsx](../../../PersonalApp/src/pages/BudgetPage.tsx), [dashboard-helpers.ts](../../../PersonalApp/src/lib/dashboard-helpers.ts) e [accumulated-wealth-helpers.ts](../../../PersonalApp/src/lib/accumulated-wealth-helpers.ts), incluindo janelas de consulta e mês encerrado.
5. Atualizar expectativas que codificam o ciclo antigo e adicionar testes das regras novas, sem alterar comportamento não relacionado.

## Verificação planejada

| Cenário | Resultado exigido | Requisitos |
|---|---|---|
| Dias 25, 26, 28 e 31/10 | Todos em outubro | EXP-MONTH-01 |
| Limites de outubro | Intervalo `[2026-10-01, 2026-11-01)` e filtro OData correspondente | EXP-MONTH-01, EXP-MONTH-05 |
| Compra de 28/09 em três parcelas | Setembro, outubro e novembro; sempre exibindo 28/09 | EXP-MONTH-02, EXP-MONTH-03 |
| Lista com compras de outubro e parcela de 20/09 | Ordem visível 28/10, 21/10, 19/10, 20/09 em desktop e mobile | EXP-MONTH-04 |
| Filtros e atualização da lista | Ordem preservada sem alterar totais ou seleção de registros | EXP-MONTH-04 |
| Mesma data exibida ou ausência de data | Empate estável; registros sem data no fim | EXP-MONTH-04 |
| Dezembro/janeiro e fevereiro bissexto/não bissexto | Mês/ano corretos; geração existente preservada | EXP-MONTH-01, EXP-MONTH-02 |
| Data atual em 30/10; avanço para 01/11 | Outubro selecionado e aberto em 30/10; encerrado em 01/11 | EXP-MONTH-05 |
| Despesas, Dashboard, Orçamento e Patrimônio | Mesma competência de despesas nos filtros e cálculos | EXP-MONTH-05 |
| Ocorrências históricas, manuais, importadas e recorrentes | Nova regra sem regravação ou duplicação de registros | EXP-MONTH-06 |

Na implementação, executar os testes direcionados de despesas, Dashboard e Patrimônio, acrescentar cobertura da ordenação e validar a integração de Orçamento. Executar build/type-check e verificar visualmente tabela e cards. Resultados da implementação e da validação local estão registrados em [tasks.md](tasks.md).

## Rastreabilidade

| ID | História | Status |
|---|---|---|
| EXP-MONTH-01 | Competência mensal | Verified localmente |
| EXP-MONTH-02 | Competência mensal | Verified localmente |
| EXP-MONTH-03 | Data original e ordenação | Verified localmente |
| EXP-MONTH-04 | Data original e ordenação | Verified localmente |
| EXP-MONTH-05 | Competência mensal | Verified localmente |
| EXP-MONTH-06 | Competência mensal | Verified localmente |

Cobertura: seis requisitos, todos associados a critérios e cenários de verificação.

## Substituição de decisões anteriores

Esta especificação substitui EXP-CYCLE-03 e EXP-CYCLE-04 da [especificação anterior](../expense-import-billing-cycle/spec.md) e a orientação de ordenação por ocorrência/mês da fatura do [contexto anterior](../expense-import-billing-cycle/context.md). Preserva EXP-CYCLE-05, relativo à data original, e não modifica os demais requisitos daquela melhoria.
