# Tasks: ajuste de parcelas e pesquisa de despesas

**Data:** 2026-11-05.
**Status:** Done; implementacao e verificacao local em 2026-11-05, sem escrita financeira real, deploy ou commit. Exclusividade limitada ao navegador/origem, conforme decisao do usuario.
**Spec:** [spec.md](spec.md).
**Contexto:** [context.md](context.md).
**Design:** direcionamento tecnico abaixo; documento separado dispensado nesta etapa. T1 e um gate obrigatorio para resolver o contrato de persistencia antes de implementar ajustes de serie.

## Limites e direcionamento tecnico

- Entregar apenas ajuste do total de parcelas e pesquisa livre na pagina Despesas. EXP-SS-07/08 foram removidos; nao criar coluna, novo bloco ou novo layout de descricao.
- Preservar competencia mensal, ordenacao por data exibida, descricao abaixo do estabelecimento e comportamento dos demais tipos de despesa.
- Separar planejamento puro do ajuste e sua execucao pelo servico existente. Nao editar arquivos gerados.
- Reutilizar `buildInstallmentOccurrences`, `resolveExpenseDisplayDate`, `sortExpensesByDisplayDate`, `formatBRL`, `formatDateBR`, os tipos gerados e os componentes UI atuais.
- Pesquisar localmente a colecao completa dos filtros atuais. A consulta normalizada e comparada por trecho completo em cada campo, com OR entre campos, sem tokenizacao entre eles.
- Para valores, gerar representacoes pesquisaveis equivalentes a moeda BRL, numero com virgula e numero com ponto, preservando centavos; nao normalizar pontuacao de todos os campos indiscriminadamente.
- Leitura de serie deve cobrir todas as paginas. Ja existe o padrao `allPages` em [merchant-data.ts](../../../PersonalApp/src/lib/merchant-data.ts), atualmente privado; reutilizar/extrair somente se for realmente compartilhado, sem copiar um segundo algoritmo desnecessariamente.
- A leitura mensal tambem deve considerar paginacao quando presente, para a pesquisa nao encontrar apenas a primeira pagina. Essa adequacao e diretamente ligada a completude dos resultados.
- Requisicoes antigas nao podem sobrescrever resultados do filtro mais recente.
- A API gerada usa `create/update` com resultado `success` e `delete` retornando `Promise<void>`: falha de exclusao e uma rejeicao, nao `success: false`.
- Ler antes de criar nao garante exclusao mutua entre clientes. Apos bloqueio T1 por ausencia de update/delete condicional no SDK, usuario aprovou exclusividade local entre abas do navegador/origem e evitar ajuste simultaneo em outros dispositivos. Usar protecao local comprovada e recuperacao persistente; nao prometer atomicidade ou exclusao entre dispositivos.
- Nao alterar schema, gravar dados reais, migrar historico, publicar ou criar commits por concluir tasks. Qualquer necessidade remota fora dos limites exige autorizacao especifica.

## Testes e ferramentas

Nao existe `.specs/codebase/TESTING.md`. Este e um projeto existente: usar a infraestrutura confirmada em [package.json](../../../PersonalApp/package.json) e o padrao do plano de [competencia mensal](../expense-calendar-month/tasks.md), sem criar nova infraestrutura.

| Camada | Cobertura obrigatoria | Gate |
|---|---|---|
| Contrato de persistencia, sem codigo de producao | Evidencias do SDK e cenarios de falha/concorrencia | Checklist T1 |
| Planejamento e pesquisa puros | Vitest, com regressao existente | Testes direcionados |
| Executor de ajuste | Vitest com servico simulado e falhas injetadas | Testes direcionados + lint |
| Formulario e pagina | Integracao no navegador com servicos simulados na propria task | Cenarios da task + lint + testes direcionados |
| Aceitacao conjunta | Navegador desktop/mobile, medicao de desempenho e build | Cenarios T7 + build |

- Comandos partem da pasta [PersonalApp](../../../PersonalApp); caminhos de comandos usam separadores Windows.
- Registrar baseline e contagens antes de modificar testes. Minimos de novos casos abaixo nao autorizam apagar testes existentes; todos os anteriores devem continuar aprovados.
- Testes novos ficam na mesma task da logica; T7 consolida, nao substitui testes anteriores.
- Ferramentas propostas: leitura/edicao local, terminal, Vitest/ESLint/build e navegador com fixtures. Skills `tlc-spec-driven` e `codenavi`; skill de UI apenas se necessaria na implementacao visual.
- MCP PersonalAppMCP somente para metadados/leitura se T1 exigir e o usuario aprovar; nenhum MCP de escrita para testes financeiros.
- Usuario confirmou ferramentas locais, navegador com fixtures e skills carregadas antes da execucao.

## Plano de execucao

Executar sequencialmente T1, T2, T3, T4, T5, T6, T7. Ordem operacional nao cria dependencias adicionais.

Nao usar flags `[P]`: T2/T5 podem tocar o mesmo helper e T4/T6/T7 usam o mesmo ambiente de navegador. A pesquisa e independente do ajuste e pode avancar se T1 bloquear a trilha de series, sem contornar seu gate.

Mapa de arestas, correspondente exatamente aos campos `Depends on`:

```text
T1 -> T2
T2 -> T3
T3 -> T4
T5 -> T6
T4 -> T7
T6 -> T7
```

## T1: Validar contrato de persistencia e recuperacao

**Status:** Done, sob contrato de exclusividade local aprovado pelo usuario.
**What:** fechar o contrato verificavel de execucao do ajuste, incluindo identidade de novas parcelas, recuperacao parcial e limites de concorrencia.
**Where:** secao "Evidencias de execucao" deste documento; leitura do servico/modelos/SDK existentes, sem alterar arquivos gerados.
**Depends on:** None.
**Reuses:** `Cr6ca_expensesService`, `IGetAllOptions`, padrao de paginacao de `merchant-data.ts`, schema local e documentacao oficial do SDK quando necessaria.
**Requirement:** EXP-SS-03, EXP-SS-06.
**Tools:** ferramentas locais e documentacao oficial; MCP de leitura apenas se aprovado.

**Done when:**

- [ ] Registrar baseline dos testes de despesas e confirmar formato real de paginacao, erros e retorno de create/update/delete.
- [ ] Definir como preservar T anterior, N, X, plano confirmado e progresso da tentativa sem confundir operacao parcial conhecida com serie originalmente inconsistente.
- [ ] Definir identidade estavel ou mecanismo suportado equivalente para nao duplicar criacoes em timeout/resposta perdida; nao usar apenas consulta previa como garantia.
- [ ] Verificar como detectar alteracao concorrente e invalidar/reconfirmar um plano obsoleto; documentar o limite comprovado do SDK.
- [ ] Definir recuperacao enquanto formulario permanece aberto e comportamento seguro apos fechar/reabrir ou recarregar pagina, sem inventar reconhecimento de tentativa anterior.
- [ ] Definir ancora das novas datas usando dados existentes e helper atual; verificar fim de mes e impedir alteracoes estruturais simultaneas nao cobertas, como renumeracao/conversao.
- [ ] Se o contrato exigir schema, recurso indisponivel ou decisao adicional de comportamento, marcar trilha de series como Blocked e pedir decisao; nao improvisar garantia. Pesquisa pode continuar.

**Tests:** verificacao de contrato, sem codigo de producao; revisar pelo menos 6 cenarios: falha de leitura, criacao parcial, timeout com criacao aplicada, denominadores parcialmente atualizados, exclusao parcial e edicao concorrente.
**Gate:** checklist integral e evidencias registradas; baseline `npm test -- src\lib\__tests__\expense-helpers.test.ts`. Contagem real deve ser registrada, nao presumida.

## T2: Planejar ajuste de serie com funcao pura

**Status:** Done.
**What:** produzir plano tipado de parcelas a criar/remover e denominadores a atualizar, sem executar escritas.
**Where:** [expense-series-operations.ts](../../../PersonalApp/src/lib/expense-series-operations.ts) e [expense-series-operations.test.ts](../../../PersonalApp/src/lib/__tests__/expense-series-operations.test.ts). Planejamento isolado junto da operacao, reutilizando os helpers de ocorrencias sem ampliar expense-helpers.
**Depends on:** T1.
**Reuses:** tipos de despesas e `buildInstallmentOccurrences`; contrato confirmado na T1.
**Requirement:** EXP-SS-01, EXP-SS-02, EXP-SS-03, EXP-SS-04, EXP-SS-05.
**Tools:** ferramentas locais, terminal, Vitest; skills do plano.

**Done when:**

- [ ] 3/6 -> 10 planeja exatamente 7,8,9,10; 3/10 -> 6 remove exatamente 7,8,9,10 e atualiza denominador dos mantidos.
- [ ] Rejeitar X vazio, fracionario, menor que 1 ou menor que N, grupo ausente, numero duplicado e inconsistencia nao explicada pela tentativa conhecida.
- [ ] 1/1 e permitido e total inalterado nao gera ajuste estrutural.
- [ ] Preservar lacuna antiga (1,2,4,5,6 -> 8 cria apenas 7,8), IDs e dados historicos; nao mutar entrada.
- [ ] Plano inclui grupo, numero, X, datas e dados confirmados do formulario para novas parcelas; atualizacoes existentes nao ampliam propagacao.
- [ ] Cobrir virada de ano, fevereiro bissexto/nao bissexto, dia 31 e ancora definida na T1, sem alterar datas existentes.

**Tests:** unitarios na mesma task; minimo 12 casos novos, com comparacao de numeros, IDs, datas, payloads e ausencia de mutacao.
**Gate:** `npm test -- src\lib\__tests__\expense-helpers.test.ts src\lib\__tests__\expense-series-operations.test.ts`; `npx eslint src\lib\expense-series-operations.ts`.

## T3: Executar ajuste com recuperacao verificavel

**Status:** Done.
**What:** implementar um executor tipado do plano de serie, com leitura completa e reconciliacao de falhas conforme T1.
**Where:** novo modulo proposto `PersonalApp\src\lib\expense-series-operations.ts` e teste `PersonalApp\src\lib\__tests__\expense-series-operations.test.ts`; extracao minima de paginacao existente somente se justificada.
**Depends on:** T2.
**Reuses:** plano T2, `Cr6ca_expensesService`, contratos T1 e padrao existente de paginacao.
**Requirement:** EXP-SS-01, EXP-SS-02, EXP-SS-04, EXP-SS-05, EXP-SS-06.
**Tools:** ferramentas locais, Vitest com servicos simulados; nenhum MCP de escrita.

**Done when:**

- [ ] Carregar toda a serie ativa por grupo, com ordem estavel, controle de tokens e erro explicito em pagina incompleta/repetida.
- [ ] Executar apenas plano validado, protegendo registros de outra serie e anteriores ao limite de reducao.
- [ ] Atualizar denominadores sem alterar campos historicos; preservar atualizacao da parcela aberta e propagacao existente de valor para futuras.
- [ ] Distinguir erro antes de escrita de alteracao parcial; aguardar operacoes em voo antes de reler e informar pendencias.
- [ ] Nova tentativa nao duplica numeros ja criados nem trata registro ja removido como trabalho pendente; timeout/resposta perdida e concorrencia seguem o contrato comprovado.
- [ ] Apos sucesso, leitura de verificacao confirma numeros esperados, lacunas preservadas e denominadores, antes de retornar sucesso ao formulario.
- [ ] Se releitura falhar, informar que estado nao foi confirmado, sem fabricar rollback/sucesso ou permitir repeticao cega.

**Tests:** unitarios de orquestracao com mocks na mesma task, minimo 10 casos novos; incluir multipagina, success falso, rejeicao de delete, falha em cada fase, resposta perdida, retry e mudanca concorrente.
**Gate:** `npm test -- src\lib\__tests__\expense-helpers.test.ts src\lib\__tests__\expense-series-operations.test.ts`; `npx eslint src\lib\expense-series-operations.ts`.

## T4: Integrar ajuste e confirmacao ao formulario

**Status:** Done.
**What:** ligar a edicao do total ao plano/executor, com confirmacao de reducao antes de qualquer escrita.
**Where:** [ExpenseFormDialog.tsx](../../../PersonalApp/src/components/expenses/ExpenseFormDialog.tsx).
**Depends on:** T3.
**Reuses:** formulario, erro/saving/submitting existentes, componentes Dialog/Button e executor T3.
**Requirement:** EXP-SS-01, EXP-SS-02, EXP-SS-03, EXP-SS-04, EXP-SS-05, EXP-SS-06.
**Tools:** ferramentas locais, terminal e navegador com servicos simulados.

**Done when:**

- [ ] Total alterado passa pelo gate de validacao antes do update atual; total inalterado preserva fluxo comum e nao repara lacunas.
- [ ] Reducao apresenta numeros e quantidade removida; cancelar preserva formulario e produz zero escritas, inclusive de outros campos alterados.
- [ ] Bloquear duplo envio e novas alteracoes durante execucao; plano deve corresponder aos valores confirmados.
- [ ] Falha parcial mantem formulario aberto, mostra pendencias/estado de verificacao e permite retomada segura conforme T1.
- [ ] Sucesso atualiza listagem/resumos e fecha somente apos verificacao; ao reabrir, denominador corresponde ao persistido.
- [ ] Nenhuma regressao na criacao parcelada/fixa/variavel, edicao comum, categorizacao ou descricao.

**Tests:** integracao no navegador na propria task, minimo 8 cenarios: aumento, reducao, cancelamento com outros campos editados, X<N, lacuna, erro parcial+retry, duplo envio e regressao dos fluxos comuns. Registrar payloads simulados e IDs persistidos na fixture.
**Gate:** cenarios aprovados; testes T3; `npx eslint src\components\expenses\ExpenseFormDialog.tsx`.

## T5: Criar correspondencia pura de pesquisa

**Status:** Done.
**What:** implementar filtragem pura por trecho completo nos quatro campos com representacoes normalizadas.
**Where:** [expense-search.ts](../../../PersonalApp/src/lib/expense-search.ts) e [expense-search.test.ts](../../../PersonalApp/src/lib/__tests__/expense-search.test.ts). Modulo proprio para isolar normalizacao/indexacao da pesquisa e evitar conflito com a implementacao de series.
**Depends on:** None.
**Reuses:** `resolveExpenseDisplayDate`, formatadores de [utils.ts](../../../PersonalApp/src/lib/utils.ts) e normalizacao existente quando suas regras forem compativeis; nao reutilizar normalizacao de estabelecimentos se alterar pontuacao/semantica da pesquisa.
**Requirement:** EXP-SS-10, EXP-SS-11, EXP-SS-12.
**Tools:** ferramentas locais, terminal, Vitest.

**Done when:**

- [x] Encontrar trechos no estabelecimento OU descricao OU data exibida OU valor, sem dividir palavras entre campos; despesa aparece uma vez.
- [x] `cafe` encontra `Café`; consulta com espacos externos e caixa diferente funciona; vazio/espacos restaura colecao.
- [x] Correspondencia exclusiva em descricao e coberta; campos ausentes nao encontram marcador visual nem causam erro.
- [x] `05/11` e `2026` consultam data exibida; parcela de competencia novembro e compra outubro nao corresponde a novembro pela data.
- [x] R$ 1.500,50 corresponde a `1.500,50`, `1500,50`, `1500.50`, `R$ 1.500,50` e `1500`, respeitando arredondamento/centavos exibidos.
- [x] Preservar ordem, IDs e entrada sem mutacao; filtro nao faz I/O.

**Tests:** unitarios na mesma task, minimo 12 casos novos incluindo falsos positivos de palavras distribuidas, ausencia de campos e valores formatados.
**Gate:** `npm test -- src\lib\__tests__\expense-helpers.test.ts src\lib\__tests__\expense-search.test.ts`; `npx eslint src\lib\expense-search.ts`.

## T6: Integrar pesquisa e resumos na pagina Despesas

**Status:** Done.
**What:** adicionar campo unico com resultados e KPIs derivados da mesma colecao, mantendo consistencia durante carregamento/troca de filtros.
**Where:** [ExpensesPage.tsx](../../../PersonalApp/src/pages/ExpensesPage.tsx); helper compartilhado de paginacao apenas se extraido/reutilizado conforme direcionamento.
**Depends on:** T5.
**Reuses:** filtro puro T5, filtros atuais, resumos, tabela/cards, Input/Button e padrao de paginacao existente.
**Requirement:** EXP-SS-09, EXP-SS-10, EXP-SS-11, EXP-SS-12.
**Tools:** ferramentas locais, terminal e navegador com servicos simulados.

**Done when:**

- [x] Campo com nome acessivel, orientacao dos quatro campos e limpar acessivel; digitar/apagar filtra sem Enter e sem perder foco/cursor.
- [x] Tabela, cards e tres KPIs consomem mesmo resultado; resumo identifica pesquisa ativa e nao sugere total mensal completo.
- [x] Consulta permanece ao trocar filtros; conjunto carregado cobre todas as paginas e requisicao antiga nao substitui a atual.
- [x] Digitacao nao dispara chamadas remotas; somente filtros/refresh alteram carregamento.
- [x] Sem resultados mostra mensagem especificada, totais zero e categoria vazia; erro de carregamento permanece erro, sem estado de sucesso vazio.
- [x] Preservar descricao abaixo do estabelecimento, ordem por data exibida, acoes e comportamento desktop/mobile.

**Tests:** integracao no navegador na mesma task, minimo 10 cenarios cobrindo quatro campos (incluindo descricao exclusiva), limpar/teclado, KPIs, filtros, multipagina, requisicoes fora de ordem, erro e ausencia de resultados; capturar chamadas simuladas.
**Gate:** cenarios aprovados; `npm test -- src\lib\__tests__\expense-helpers.test.ts src\lib\__tests__\expense-search.test.ts`; `npx eslint src\pages\ExpensesPage.tsx`.

## T7: Consolidar aceitacao integrada e desempenho

**Status:** Done.
**What:** verificar as duas entregas juntas e registrar evidencias de cada requisito, sem iniciar publicacao.
**Where:** pagina/formulario em navegador com fixtures; secao de evidencias deste documento, spec e estado do projeto.
**Depends on:** T4, T6.
**Reuses:** fixtures/cenarios das tasks anteriores, suites existentes e build.
**Requirement:** EXP-SS-01 a EXP-SS-06, EXP-SS-09 a EXP-SS-12.
**Tools:** terminal, navegador e ferramentas locais; sem escrita financeira real.

**Done when:**

- [ ] Desktop e mobile (375 px) aprovam ajuste de serie, pesquisa exclusiva em descricao e ausencia de coluna nova/rolagem horizontal causada pela mudanca.
- [ ] Aumento/reducao sob pesquisa ativa atualizam resultados e KPIs; refresh apos operacao parcial reflete estado real da fixture.
- [ ] Medir 50 mudancas de consulta com 1.000 despesas carregadas: p95 evento -> renderizacao <=100 ms; registrar navegador, maquina, amostras e metodo, nao usar tempo de funcao pura como substituto.
- [ ] Instrumentacao comprova zero consultas por tecla e igualdade de IDs/resultados entre desktop/mobile.
- [ ] Todos os testes direcionados e build aprovam; contagens baseline + novos casos registradas, sem exclusao silenciosa. Escalar a suite completa apenas se regressao direcionada justificar.
- [ ] Atualizar rastreabilidade somente para comportamento comprovado; registrar bloqueios e limpar fixtures/helpers temporarios usados para verificar, sem apagar artefatos de terceiros.

**Tests:** aceitacao integrada no navegador e benchmark visual, com servicos simulados; regressao direcionada.
**Gate:** `npm test -- src\lib\__tests__\expense-helpers.test.ts src\lib\__tests__\expense-series-operations.test.ts`; lint dos arquivos de producao alterados; `npm run build`; checklist e medicao aprovados.

## Rastreabilidade de requisitos

| ID | Tasks | Verificacao principal |
|---|---|---|
| EXP-SS-01 | T2,T3,T4,T7 | Criacoes exatas, sem duplicar |
| EXP-SS-02 | T2,T3,T4,T7 | Reducao apenas numeros >X com X>=N |
| EXP-SS-03 | T1,T2,T4,T7 | Validacao/confirmacao antes de escrita |
| EXP-SS-04 | T2,T3,T4,T7 | Denominadores e historico preservado |
| EXP-SS-05 | T2,T3,T4,T7 | Lacunas e calendario/dados novos |
| EXP-SS-06 | T1,T3,T4,T7 | Falhas, retry e verificacao persistida |
| EXP-SS-07/08 | Nenhuma | Removidos; nao reintroduzir layout |
| EXP-SS-09 | T6,T7 | Campo/foco/limpar acessiveis |
| EXP-SS-10 | T5,T6,T7 | OR dos quatro campos e formatos |
| EXP-SS-11 | T5,T6,T7 | Filtros, ordem e KPIs coerentes |
| EXP-SS-12 | T5,T6,T7 | p95, chamadas e estados explicitos |

Cobertura: 10/10 requisitos ativos mapeados; 2 removidos; 0 ativos sem task.

## Validacoes pre-aprovacao

### Granularidade

| Task | Entrega atomica | Resultado |
|---|---|---|
| T1 | Um contrato de execucao verificavel | OK |
| T2 | Uma funcao pura de planejamento + testes | OK |
| T3 | Um executor de ajuste + testes | OK |
| T4 | Um componente de formulario integrado + testes | OK |
| T5 | Uma funcao pura de filtragem + testes | OK |
| T6 | Um componente de pagina integrado + testes | OK |
| T7 | Um relatorio de aceitacao integrada | OK |

### Dependencias: definicao versus mapa

| Task | Depends on | Arestas recebidas no mapa | Resultado |
|---|---|---|---|
| T1 | None | Nenhuma | OK |
| T2 | T1 | T1 -> T2 | OK |
| T3 | T2 | T2 -> T3 | OK |
| T4 | T3 | T3 -> T4 | OK |
| T5 | None | Nenhuma | OK |
| T6 | T5 | T5 -> T6 | OK |
| T7 | T4,T6 | T4 -> T7; T6 -> T7 | OK |

### Co-localizacao de testes

| Task | Camada | Matriz exige | Tests da task | Resultado |
|---|---|---|---|---|
| T1 | Contrato | Evidencias/checklist | Evidencias/checklist + baseline | OK |
| T2 | Planejamento puro | Vitest | Unitarios na mesma task | OK |
| T3 | Executor | Vitest com servico simulado | Mocks/falhas na mesma task | OK |
| T4 | Formulario | Integracao no navegador | Integracao na mesma task | OK |
| T5 | Pesquisa pura | Vitest | Unitarios na mesma task | OK |
| T6 | Pagina | Integracao no navegador | Integracao na mesma task | OK |
| T7 | Aceitacao | Navegador/desempenho/build | Aceitacao/desempenho/build | OK |

## Evidencias de execucao

### Pesquisa: T5

- Baseline: 30 testes existentes de expense-helpers aprovados.
- RED: suite nova falhou por ausencia do modulo de pesquisa; GREEN: 20 casos novos aprovados, total direcionado 50/50.
- Fixture tipada completada com campos obrigatorios do modelo gerado, sem alterar as assercoes de comportamento.
- Lint de expense-search e ExpensesPage aprovado.
- Indexacao memoizada dos quatro campos por conjunto carregado, para nao formatar moeda/data novamente a cada tecla.

### Series: planejamento T2

- Primeira etapa reportou 20 testes de planejamento aprovados, com lint e build aprovados. T3/T4 foram corretamente suspensas pelo gate de concorrencia e retomadas somente depois da decisao explicita do usuario.

### Series: T1/T3/T4 e aceitacao integrada

- SDK instalado encaminha payload de create sem remover campos: uso de chave primaria fornecida no objeto confirmado por inspecao/documentacao Dataverse. Cada operacao guarda identidade local e reaproveita IDs de criacao, com verificacao de grupo, numero, estado ativo e payload.
- SDK nao oferece update/delete condicional neste cliente. Usuario aceitou coordenacao Web Locks na mesma origem e evitar edicoes simultaneas em outro dispositivo; nao ha exclusao cross-device nem transacao global.
- Plano/progresso pendente persistem por grupo; snapshots historicos usam fingerprints; falha em verificacao de armazenamento/identidade/protecao bloqueia gravacao. Novas edicoes ficam bloqueadas durante pendencia.
- Gate conjunto: 86 testes aprovados (30 helpers existentes + 20 pesquisa + 36 planejamento/executor), lint e build TypeScript/Vite aprovados em 2026-11-05. Build avisa chunk grande e Browserslist antigo; nao instaladas dependencias nem alterado bundling fora do escopo.
- Navegador desktop, servicos substituidos em memoria antes da interacao: 3/6 -> 10 criou exatamente 7-10 e todos os denominadores passaram para 10; IDs 1-6 mantidos.
- Reducao 10 -> 6 com outro campo alterado: cancelar produziu zero escritas e manteve totais 10; confirmar removeu exatamente 7-10 e manteve denominadores 6.
- X=2 na parcela 3 bloqueou antes de qualquer escrita. Mensagem inicialmente inglesa identificada e encaminhada para localizacao pt-BR na propria entrega.
- Lacuna antiga numero 2 preservada ao aumentar 6 -> 8. Falha injetada em create 8 manteve 7 criada e pendencia; fechar/reabrir exibiu Retomar ajuste pendente. Retomada terminou com numeros 1,3,4,5,6,7,8, sem duplicar 7, todos totais 8 e pendencia removida.
- Pesquisa `cafe` permaneceu ativa durante ajustes; tabela/card refletiram 3/10, depois 3/6 e 3/8. Descricao continuou pesquisavel e abaixo do estabelecimento.
- Mobile 375x812 confirmou 3/8 e descricao, sem overflow horizontal; aviso novo ampliou altura do formulario e exigiu ajuste de rolagem antes do gate final.
- Integracao estreitamente ligada adicionada em [DeleteExpenseDialog.tsx](../../../PersonalApp/src/components/expenses/DeleteExpenseDialog.tsx): exclusao de parcelas agrupadas participa da mesma protecao, aguarda exclusoes em voo e bloqueia pendencias. Navegador confirmou zero escritas ao tentar excluir com ajuste pendente; depois retomada para 10 terminou sem recriar lacuna 2.
- Nenhum registro real foi criado/alterado/excluido. Fixtures existiram somente na memoria do navegador; pendencia de teste foi removida ao concluir a retomada.
- Gate final apos refinamentos: 87/87 testes aprovados (30 helpers + 20 pesquisa + 37 series), lint de cinco arquivos de producao alterados e build aprovados.
- Mensagens de validacao novas localizadas em pt-BR; mobile 375x812 confirmou erro "O novo total nao pode ser menor que o numero da parcela atual." e botao Salvar acessivel em y=683, altura 44, sem overflow horizontal.
- Formulario ganhou limite de altura/rolagem para acomodar aviso e recuperacao sem esconder controles em mobile.
- Web Locks real no navegador: segunda requisicao nao entrou enquanto primeira estava ativa; ordem observada first-start, first-end, second. Testes de orquestracao cobrem exclusividade/persistencia; nao foi feito ensaio em dois dispositivos (nao suportado pelo contrato).
- Confirmacao de exclusividade com outros clientes/origens, perda externa do armazenamento local e publicacao em Power Apps nao fazem parte da validacao local; nao extrapolar os gates a esses cenarios.

### Pesquisa: integracao T6

- Navegador local com servico de despesas substituido em memoria, sem chamadas de escrita real.
- Correspondencias exclusivas em descricao (`cafe` -> `Cafe especial` com acento no dado), estabelecimento (`mercado`), valor (`1500.50`) e data original da parcelada (`05/10`) produziram exatamente uma linha correspondente.
- Limpar restaurou tres registros e manteve foco; zero consultas adicionais durante digitacao.
- Cabecalhos permanecem sete, sem coluna de descricao. Descricao continua abaixo do estabelecimento.
- Mobile 375x812: descricao pesquisavel, resumo R$ 1.500,50, compras parceladas zero; sem overflow horizontal em tema claro/escuro.
- Build intermediario encontrou arquivos da trilha de series ainda em RED; repetir gate conjunto somente apos sua implementacao.
- Fixture multipagina: duas chamadas com token `next`, duas linhas presentes e ordenadas, total R$ 30,00 e parceladas R$ 20,00; consulta permaneceu ao mudar o mes.
- Requisicao antiga de janeiro foi resolvida depois de fevereiro; apenas `Latest target` de fevereiro permaneceu, sem overwrite.
- Falha `Fixture network error` permaneceu explicita e a tabela nao exibiu mensagem de pesquisa sem resultados.
- Filtro por tipo Parcelada manteve consulta `target`, incluiu `cr6ca_expense_type eq 100000002` na consulta e exibiu total/parceladas R$ 45,00.
- Escopo carregado associado a mes/categoria/tipo/refresh impede exibir dados antigos mesmo no render anterior a execucao do efeito de carregamento.

### Desempenho da pesquisa

- Primeiro ensaio em Vite dev/Electron: p95 444,7 ms; insuficiente. Medicao baseada em frames foi abandonada por throttling do navegador integrado, sem declarar aprovacao.
- Repetido com build de producao da pagina real, servicos substituidos antes da montagem, dataset de 1.000 despesas e 50 alteracoes alternando `estabelecimento 90`/`estabelecimento 91` (11 resultados por consulta).
- Metodo: evento input ate MutationObserver confirmar os resultados corretos no DOM, seguido de layout forcado da tabela; inclui render React e layout, nao apenas funcao pura. Nao mede apresentacao fisica de pixels na tela.
- Resultado: p95 98,2 ms <=100 ms, zero chamadas durante as 50 alteracoes. Amostras variaram de 24,7 a 115,6 ms.
- Ambiente: Windows 10/64-bit, VS Code 1.145.0, Electron 43.8.3, Chrome 150.0.7871.250, 12 processadores logicos, viewport 1440x900; build Vite production.
- Gate comprovado para o ensaio descrito; nao extrapolar o limite a consultas que renderizem todas as 1.000 linhas ou a maquinas diferentes.

## Adendo executado em 2026-11-06: duplicidade CSV

Escopo confirmado no formulario de decisoes; implementacao direta em tres entregas coesas, sem schema, escrita financeira real, deploy ou commit:

1. Scanner priorizado em `expense-import-duplicates.ts` + testes co-localizados: EXP-CSV-DUP-01/02/03/05. Preservada a paginacao existente, acrescentados estabelecimento e total na projecao; tolerancia por centavos inteiros e comparacao direta por candidato (sem encadear diferencas).
2. Previa/confirmacao em `ImportExpensesDialog.tsx`: EXP-CSV-DUP-04/05. Nova checagem usa estabelecimento/tipo revisados. Duplicatas continuam desmarcadas inicialmente; selecao manual exige confirmacao no envio.
3. Regressao, navegador com servicos simulados e documentacao: requisitos EXP-CSV-DUP-01 a EXP-CSV-DUP-05.

Evidencias:

- RED: 9 dos 27 testes do scanner falharam antes da implementacao, comprovando ausencia da regra nova.
- GREEN: 69 testes direcionados aprovados: 27 scanner (8 anteriores + 19 novos casos), 23 parser CSV e 19 dados/categorizacao.
- Casos incluem R$ 0,10 inclusivo em ambos sentidos, R$ 0,11 rejeitado, nomes completos normalizados, totais diferentes, numero atual diferente, ausencia de identificadores, nao parceladas, precedencia/fallback, linhas repetidas no CSV, paginacao e falhas.
- Browser: banco simulado tinha Loja 1/3 de R$ 50,00 em marco; CSV trouxe Loja 2/3 de R$ 50,10 em novembro. Linha reconhecida e desmarcada mesmo com datas diferentes.
- Selecionar e cancelar confirmacao manteve zero criacoes e desmarcou a linha. Reabrir/selecionar/aceitar confirmacao gerou exatamente parcelas 1,2,3 de R$ 50,10 na memoria do teste.
- Editar estabelecimento para `Outra compra` na previa eliminou a coincidencia primaria na checagem final, sem pedir confirmacao indevida; tres parcelas foram geradas com o estabelecimento revisado, somente no servico simulado.
- Leitura de fixtures e criacoes simuladas antes de qualquer interacao de importacao; nenhum registro financeiro real gravado. Nenhum dado do CSV pessoal usado.
- Lint direcionado aprovado e build TypeScript/Vite aprovado; permanecem avisos de Browserslist antigo e chunk grande, fora do escopo.
