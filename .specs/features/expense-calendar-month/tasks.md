# Tasks — Despesas por mês-calendário

**Status:** Done; implementação e validação local concluídas em 2026-10-30, sem deploy ou commit.
**Especificação:** [spec.md](spec.md).
**Decisões:** [context.md](context.md).
**Design:** direcionamento técnico incluído na especificação; documento separado dispensado.

## Estratégia de execução e testes

- Executar as tasks sequencialmente, na ordem T1 a T6. A ordem operacional não cria dependências adicionais.
- Não usar flags de paralelismo: T1 e T2 alteram o mesmo helper e a implementação será pequena, com mudanças existentes na árvore de trabalho que devem ser preservadas.
- Não criar schema, migrar dados, chamar operações de escrita no Dataverse ou fazer deploy.
- Nenhum commit está autorizado nesta etapa; tasks concluídas não devem implicar commit automático.
- Não existe matriz de testes em `.specs/codebase/TESTING.md`. Usar a infraestrutura confirmada no projeto existente: Vitest em ambiente Node, testes `src/**/*.test.ts`, ESLint e build TypeScript/Vite.
- Os testes correspondentes devem ser escritos ou atualizados na mesma task que altera a lógica. T6 consolida evidências; não substitui testes das tasks anteriores.
- Não instalar ferramentas de teste de componentes apenas para esta melhoria. Validar ligação às telas com serviços simulados no navegador e cálculos com funções puras no Vitest.
- Todos os comandos abaixo partem de [PersonalApp](../../../PersonalApp). Registrar comandos, resultados e eventuais falhas preexistentes ao executar; não presumir baseline verde.

### Matriz de cobertura adotada

| Camada | Cobertura exigida | Gate |
|---|---|---|
| Competência e geração/exibição preservadas | Unitários Vitest | Testes de despesas |
| Ordenação pura | Unitários Vitest | Testes de despesas |
| Lista desktop/mobile | Integração visual com serviços simulados + testes unitários da ordenação | Despesas + lint da página |
| Dashboard | Unitários Vitest + integração visual na consolidação | Testes do Dashboard |
| Patrimônio | Unitários Vitest + integração visual na consolidação | Testes do Patrimônio |
| Orçamento e consistência entre telas | Integração visual com serviços simulados + testes existentes | Gate conjunto + build |
| Documentação de entrega | Conferência de evidências e links | Diff e links válidos |

## Dependências

Lista de arestas do plano, equivalente ao mapa de execução:

```text
T1 -> T2
T2 -> T3
T1 -> T4
T1 -> T5
T1 -> T6
T3 -> T6
T4 -> T6
T5 -> T6
```

T4 e T5 exigem T1, não dependem da ordenação. T6 exige T1 explicitamente porque também valida o consumo da competência pelo Orçamento. T2 é pré-requisito transitivo de T6 por T3.

## T1 — Substituir o ciclo 26..25 por mês-calendário

**Status:** Done.
**What:** atualizar a regra compartilhada de competência e seus limites de consulta.
**Where:** [expense-helpers.ts](../../../PersonalApp/src/lib/expense-helpers.ts) e [expense-helpers.test.ts](../../../PersonalApp/src/lib/__tests__/expense-helpers.test.ts).
**Depends on:** None.
**Reuses:** `getExpenseMonthBounds`, `expenseMonthKey`, `expenseMonthKeyFromIso`, `buildMonthFilter`, geração de ocorrências e `resolveExpenseDisplayDate`.
**Requirement:** EXP-MONTH-01, EXP-MONTH-02, EXP-MONTH-03, EXP-MONTH-05, EXP-MONTH-06.
**Tools:** ferramentas locais de leitura/edição e terminal; skills `tlc-spec-driven` e `codenavi`; nenhum MCP de escrita.

**Done when:**

- [x] Dias 25, 26, 28 e 31 de outubro pertencem a outubro.
- [x] Limites de outubro são `2026-10-01` e `2026-11-01`, com OData equivalente e `statecode eq 0` preservado.
- [x] Datas date-only/ISO, dezembro/janeiro e fevereiro bissexto/não bissexto têm cobertura.
- [x] Compra de 28/09 em três parcelas mantém ocorrências em setembro, outubro e novembro, todas exibindo 28/09.
- [x] Geração a partir de parcela intermediária, ajuste de fim de mês e exibição original continuam com o comportamento existente.
- [x] Nenhuma data persistida, geração de série ou regra de duplicidade é alterada.
- [x] Removidos constante e comentários exclusivos do ciclo antigo que deixarem de ter uso.

**Tests:** unitários atualizados/adicionados na mesma task; manter testes de regressão existentes.
**Gate:** `npm test -- src/lib/__tests__/expense-helpers.test.ts`.

## T2 — Criar ordenação reutilizável pela data exibida

**Status:** Done.
**What:** adicionar no helper existente uma função pura que devolve despesas ordenadas pela data exibida decrescente.
**Where:** [expense-helpers.ts](../../../PersonalApp/src/lib/expense-helpers.ts) e [expense-helpers.test.ts](../../../PersonalApp/src/lib/__tests__/expense-helpers.test.ts).
**Depends on:** T1.
**Reuses:** `resolveExpenseDisplayDate` e tipos de despesas existentes; sem novo arquivo de produção.
**Requirement:** EXP-MONTH-03, EXP-MONTH-04.
**Tools:** ferramentas locais e terminal; skills `tlc-spec-driven` e `codenavi`; nenhum MCP.

**Done when:**

- [x] A sequência do exemplo é 28/10, 21/10, 19/10, 20/09, mesmo que a última linha seja uma ocorrência de outubro.
- [x] Empates preservam a ordem relativa recebida; ausência de data fica após registros datados.
- [x] A coleção de entrada e os objetos de despesas não são modificados.
- [x] Nenhum filtro de competência é baseado na data original; a função apenas ordena.
- [x] Testes verificam IDs na ordem exata, empates, ausência de data, lista vazia e não mutação.

**Tests:** unitários na mesma task.
**Gate:** `npm test -- src/lib/__tests__/expense-helpers.test.ts`.

## T3 — Aplicar a mesma coleção ordenada em desktop e mobile

**Status:** Done.
**What:** integrar a ordenação na página de Despesas sem modificar a seleção mensal ou os dados persistidos.
**Where:** [ExpensesPage.tsx](../../../PersonalApp/src/pages/ExpensesPage.tsx).
**Depends on:** T2.
**Reuses:** função de ordenação da T2, filtro mensal existente, tabela e cards existentes.
**Requirement:** EXP-MONTH-03, EXP-MONTH-04, EXP-MONTH-06.
**Tools:** ferramentas locais, terminal e navegador com serviços simulados; skills `tlc-spec-driven` e `codenavi`.

**Done when:**

- [x] Tabela e cards consomem a mesma sequência ordenada pela data exibida.
- [x] O `orderBy` remoto por ocorrência não é tratado como garantia da ordenação final.
- [x] Filtros de categoria/tipo e atualização após cadastro, edição, exclusão e importação preservam a ordenação.
- [x] Mês consultado, KPIs, estados de carregamento/erro/vazio e ações existentes permanecem corretos.
- [x] Integração visual com fixture confirma a ordem dos IDs em desktop e mobile, inclusive após filtro e atualização simulada da lista.
- [x] Nenhuma operação de gravação é feita em dados reais para validar a tela.

**Tests:** integração visual na mesma task; regressão unitária da função usada pela página.
**Gate:** `npm test -- src/lib/__tests__/expense-helpers.test.ts` e `npx eslint src/pages/ExpensesPage.tsx`.

## T4 — Adequar e testar a competência no Dashboard

**Status:** Done.
**What:** atualizar os cenários do Dashboard para mês-calendário e corrigir somente lógica residual do ciclo antigo, se encontrada.
**Where:** [dashboard-helpers.ts](../../../PersonalApp/src/lib/dashboard-helpers.ts) e [dashboard-helpers.test.ts](../../../PersonalApp/src/lib/__tests__/dashboard-helpers.test.ts).
**Depends on:** T1.
**Reuses:** helpers de competência existentes, cálculos mensais, janelas de consulta e `isExpenseMonthClosed`.
**Requirement:** EXP-MONTH-01, EXP-MONTH-05, EXP-MONTH-06.
**Tools:** ferramentas locais e terminal; skills `tlc-spec-driven` e `codenavi`; nenhum MCP.

**Done when:**

- [x] Soma mensal inclui 28/10 em outubro e exclui 01/11 desse mês.
- [x] Janelas de consulta têm limites por mês-calendário, inclusive na virada do ano.
- [x] Outubro permanece aberto em 30/10 e é encerrado em 01/11.
- [x] Valores históricos são redistribuídos pela ocorrência, sem duplicação entre meses.
- [x] Fórmulas não relacionadas, receitas e ranking Top 5 por valor são preservados.
- [x] Testes verificam somas e limites exatos, não apenas presença de registros.

**Tests:** unitários atualizados/adicionados na mesma task.
**Gate:** `npm test -- src/lib/__tests__/dashboard-helpers.test.ts`.

## T5 — Adequar e testar a competência no Patrimônio

**Status:** Done.
**What:** atualizar cenários de despesas correntes e evolução mensal do Patrimônio para mês-calendário.
**Where:** [accumulated-wealth-helpers.ts](../../../PersonalApp/src/lib/accumulated-wealth-helpers.ts) e [accumulated-wealth-helpers.test.ts](../../../PersonalApp/src/lib/__tests__/accumulated-wealth-helpers.test.ts).
**Depends on:** T1.
**Reuses:** filtros existentes, `computeAccumulatedWealth`, evolução mensal e helpers compartilhados de competência.
**Requirement:** EXP-MONTH-01, EXP-MONTH-05, EXP-MONTH-06.
**Tools:** ferramentas locais e terminal; skills `tlc-spec-driven` e `codenavi`; nenhum MCP.

**Done when:**

- [x] Filtros e cálculos de despesas correntes usam o mês-calendário da referência.
- [x] Evolução mensal contabiliza 28/10 em outubro, não em novembro.
- [x] Testes verificam subtotais de despesas e efeito exato no patrimônio/evolução.
- [x] `WEALTH_TRANSACTION_CUTOFF` e `WEALTH_START_MONTH` permanecem inalterados.
- [x] Receitas, investimentos, metas e ajustes manuais mantêm as regras existentes.
- [x] Expectativas antigas são atualizadas com justificativa da mudança, sem remover testes para ocultar regressões.

**Tests:** unitários atualizados/adicionados na mesma task.
**Gate:** `npm test -- src/lib/__tests__/accumulated-wealth-helpers.test.ts`.

## T6 — Validar a integração entre telas e registrar a entrega

**Status:** Done.
**What:** produzir evidências da consistência entre as quatro telas e atualizar a documentação de conclusão.
**Where:** integração de [ExpensesPage.tsx](../../../PersonalApp/src/pages/ExpensesPage.tsx), [DashboardPage.tsx](../../../PersonalApp/src/pages/DashboardPage.tsx), [BudgetPage.tsx](../../../PersonalApp/src/pages/BudgetPage.tsx) e [AccumulatedWealthPage.tsx](../../../PersonalApp/src/pages/AccumulatedWealthPage.tsx); documentação desta feature, [STATE.md](../../project/STATE.md) e seção relacionada do [README.md](../../../PersonalApp/README.md).
**Depends on:** T1, T3, T4, T5.
**Reuses:** serviços simulados no navegador, testes existentes e critérios da especificação.
**Requirement:** EXP-MONTH-01 a EXP-MONTH-06.
**Tools:** terminal, navegador com serviços simulados e edição documental; skills `tlc-spec-driven` e `codenavi`; nenhum MCP de escrita.

**Done when:**

- [x] Uma fixture compartilhada cobre 30/09, 01/10, 25/10, 26/10, 28/10, 31/10 e 01/11, incluindo parcelas de compras antigas.
- [x] Despesas, Dashboard, Orçamento e Patrimônio usam a mesma competência; totais esperados são calculados respeitando os filtros próprios de cada tela.
- [x] Orçamento consulta `[01/10, 01/11)` e compara os gastos corretos sem mudar o plano.
- [x] Mês inicial em 30/10 é outubro nas telas relevantes; classificação de mês encerrado muda na virada do mês.
- [x] Cadastro manual, CSV e recorrências são conferidos com serviços simulados para preservar datas, parcelas, duplicidade e atualizações da lista, sem escrita real.
- [x] Histórico é reclassificado sem migração, recriação ou alteração dos registros.
- [x] Gates conjuntos e build passam; falhas preexistentes, se houver, são separadas de regressões e explicitamente registradas.
- [x] README descreve competência, data exibida e ordenação; spec/tasks/estado registram evidências reais e pendências.
- [x] Se surgir necessidade de nova alteração de código não coberta pelas tasks, retornar à task responsável ou definir task atômica com teste próprio antes de concluir.

**Tests:** integração visual com serviços simulados e regressão conjunta; não adiar para esta task os testes unitários de T1 a T5.
**Gate:**

```powershell
npm test -- src/lib/__tests__/expense-helpers.test.ts src/lib/__tests__/dashboard-helpers.test.ts src/lib/__tests__/accumulated-wealth-helpers.test.ts src/lib/budget.test.ts
npm run build
```

Executar ESLint somente nos arquivos de produção/teste efetivamente alterados. Conferir diff e links documentais; não exigir correções de lint preexistentes fora do escopo.

## Verificações prévias do plano

### Granularidade

| Task | Entrega única | Resultado |
|---|---|---|
| T1 | Regra compartilhada de competência com testes colocados junto à mudança | OK |
| T2 | Função pura de ordenação com testes colocados junto à mudança | OK |
| T3 | Integração em uma página, incluindo suas duas apresentações | OK |
| T4 | Contrato mensal do Dashboard com testes no helper correspondente | OK |
| T5 | Contrato mensal do Patrimônio com testes no helper correspondente | OK |
| T6 | Evidências e documentação de aceitação integrada, sem implementar componentes novos | OK |

### Conferência de dependências

| Task | Depends on na definição | Arestas do plano | Resultado |
|---|---|---|---|
| T1 | None | Nenhuma entrada | OK |
| T2 | T1 | T1 -> T2 | OK |
| T3 | T2 | T2 -> T3 | OK |
| T4 | T1 | T1 -> T4 | OK |
| T5 | T1 | T1 -> T5 | OK |
| T6 | T1, T3, T4, T5 | T1 -> T6; T3 -> T6; T4 -> T6; T5 -> T6 | OK |

### Co-localização de testes

| Task | Camada | Matriz exige | Tests da task | Resultado |
|---|---|---|---|---|
| T1 | Competência e regressões de geração/exibição | Unitários | Unitários | OK |
| T2 | Ordenação pura | Unitários | Unitários | OK |
| T3 | Página desktop/mobile | Integração visual + regressão do helper | Integração visual + unitários existentes | OK |
| T4 | Dashboard | Unitários | Unitários | OK |
| T5 | Patrimônio | Unitários | Unitários | OK |
| T6 | Integração/aceitação e documentação | Integração visual + gates e conferência documental | Integração visual + regressão conjunta e documentação | OK |

### Rastreabilidade

| Requisito | Tasks de implementação/regressão | Aceitação integrada |
|---|---|---|
| EXP-MONTH-01 | T1, T4, T5 | T6 |
| EXP-MONTH-02 | T1 | T6 |
| EXP-MONTH-03 | T1, T2, T3 | T6 |
| EXP-MONTH-04 | T2, T3 | T6 |
| EXP-MONTH-05 | T1, T4, T5 | T6, incluindo Orçamento |
| EXP-MONTH-06 | T1, T3, T4, T5 | T6 |

Cobertura: seis requisitos mapeados e verificados localmente; T1 a T6 concluídas.

## Evidências de execução — 2026-10-30

| Etapa | Resultado |
|---|---|
| Baseline direcionado | 49 testes aprovados em quatro arquivos |
| T1: testes antes/depois | Nove falhas esperadas com o ciclo antigo; 27 testes de despesas aprovados após a correção |
| T2: testes antes/depois | Três falhas esperadas sem a função de ordenação; 30 testes de despesas aprovados após a implementação |
| T4/T5 | Consumidores já delegavam a competência aos helpers; não foi necessário alterar sua lógica de produção. Expectativas do ciclo antigo atualizadas e cenários de fronteira adicionados |
| Gate conjunto | 61 testes aprovados: despesas, Dashboard, Patrimônio e Orçamento; nenhum removido ou desabilitado |
| Build | `npm run build` aprovado; aviso de bundle acima de 500 kB, sem erro |
| ESLint | Aprovado nos cinco arquivos TypeScript/TSX alterados |
| Desktop/mobile | Fixture de outubro: nove despesas na mesma ordem em 1440x1000 e 390x844. Datas exibidas: 31/10, 28/10, 26/10, 25/10, 21/10, 19/10, 01/10, 28/09, 20/09 |
| Filtros e estados | Tipo Parcelada mantém 28/09 antes de 20/09; filtro por categoria preserva a sequência. Estados de erro, carregamento e lista vazia simulados e conferidos |
| Consistência de outubro | Despesas, Dashboard e Orçamento: R$ 368,00; Patrimônio: -R$ 368,00, sem outras entradas na fixture. Orçamento consultou `[01/10, 01/11)` |
| Cadastro/edição/exclusão | Variável criada em 28/10, editada para 17/10 e reposicionada; exclusão atualiza a lista. Todas as escritas ocorreram somente na fixture |
| Parceladas e fixas | Cadastro de compra em 28/09 gerou setembro/outubro/novembro e mostrou 28/09 em outubro; fixa em 28/10 gerou sete ocorrências até abril/2027 |
| CSV e duplicidade | Importação de compra em 28/09, parcela 2/3, gerou três ocorrências sem deslocar datas; outubro exibiu 28/09. Reimportação foi sinalizada como duplicada e desmarcada, sem nova gravação |
| Histórico e virada do mês | Setembro mostrou 30/09 e compras de 28/09. Em 01/11 simulado, mês inicial foi novembro e total após cadastros da fixture foi R$ 114,00 em Despesas/Dashboard/Orçamento e -R$ 114,00 em Patrimônio |

Validação de navegador feita com serviços substituídos por fixtures em memória, sem escrita no Dataverse. As 16 operações de criação/edição/exclusão registradas foram exclusivamente locais. Animações foram desabilitadas apenas na página de teste para evitar espera de transições no navegador integrado. Aviso preexistente de descrição acessível ausente em modais observado; fora do escopo desta alteração.

Sem nova infraestrutura, alterações de schema, migração, commit ou deploy. O aceite no ambiente publicado depende da publicação pelo usuário.
