# State — FinControl

## Decisions

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-11-04 | Publicada versão completa atual do PersonalApp com redistribuição por FII | Usuário confirmou destino configurado e inclusão de todo o código atual, inclusive despesas/estabelecimentos. Build aprovado; `npx power-apps push` confirmou sucesso para app `16517052-9248-4e2a-a08f-a21a60efdb33`, ambiente `48fe6f65-19de-eb89-ae65-f3045614b74e`. Evidências em [tasks](../features/portfolio-best-fiis/tasks.md). Sem smoke autenticado, escrita financeira ou commit; aviso TLS de variável herdada registrado |
| 2026-11-04 | Redistribuição detalha meta da categoria FIIs por posição no ranking | Usuário confirmou Categoria > ativo, pesos N..1, todos os ranqueados elegíveis e venda integral dos fundos fora do ranking; substitui manter saldo FII fixo. MCP confirmou categoria existente FIIS/meta 25%, sem alteração remota. Cálculo usa meta atual configurada, conserva centavos e evita dupla contagem; sem ranking/cotação a sugestão FII é suspensa, com outras categorias exibidas como simulação parcial. Sem deploy/commit |
| 2026-10-30 | Publicada versão compatível de estabelecimentos e competência mensal | Usuário autorizou e confirmou deploy no ambiente configurado. Build aprovado e CLI confirmou push do app PersonalApp. [Registro](../features/expense-merchants-categorization/tasks.md): smoke do navegador bloqueado pelo login; T19 parcial até smoke autenticado/retirada de clientes. Notas permanece fisicamente e templates remotos preservados; sem contração, escrita financeira de teste ou commit |
| 2026-10-30 | Implementação de estabelecimentos autorizada; expansão aditiva aplicada | Usuário confirmou backup recuperável e autorizou schema aditivo. Nova Descrição e dicionário com chave ativa/lookup protegido; CRUD isolado remoto validado e fixtures removidas. Formulário, CSV, conflitos, Settings, lista/Dashboard e remoção local de Templates implementados; validações em [tasks](../features/expense-merchants-categorization/tasks.md). Sem regravar despesas, excluir Notas, limpar templates remotos, publicar app ou fazer commit. Contração depende de cliente compatível publicado, inventário completo e autorização específica; backup não teve restauração auditada pelo agente |
| 2026-10-30 | Criado plano de 22 tasks para estabelecimentos e categorização | [Tasks](../features/expense-merchants-categorization/tasks.md) cobre 19/19 requisitos, testes na própria entrega, dependências verificáveis e gates separados de preflight, backup, expansão, cliente compatível e exclusão definitiva de Notas. Design aceito para planejamento; schema remoto permanece pendente de confirmação. Sem execução, testes funcionais, mutação remota, deploy ou commit |
| 2026-10-30 | Design de estabelecimentos usa tabela própria e reconhecimento somente exato/prefixo | Usuário aprovou tabela Dataverse própria e descartou tolerância a erros de escrita, substituindo a decisão anterior sobre nomes semelhantes. [Design](../features/expense-merchants-categorization/design.md) em revisão: `cr6ca_name` preservado como Estabelecimento, nova Descrição opcional, chave composta do dicionário, padrões antes do histórico lazy paginado e remoção segura de Notas/Templates. MCP indisponível por autenticação; schema novo proposto e dependências remotas pendentes. Somente documentos; sem implementação, migração, deploy ou commit |
| 2026-10-30 | Busca de categoria deve priorizar estabelecimentos com padrões definidos | Complemento de EXP-MER-09 em [spec](../features/expense-merchants-categorization/spec.md): consultar padrões antes do histórico no CSV e na lupa; padrão resolutivo ou conflito entre padrões não exige consulta histórica para categorização. Preservar prioridade dos guarda-chuvas e checagem independente de duplicidade |
| 2026-10-30 | Especificada separação de Estabelecimento/Descrição e categorização por histórico | Proposta em [spec](../features/expense-merchants-categorization/spec.md) e decisões em [contexto](../features/expense-merchants-categorization/context.md). CSV antigo/novo, lupa manual, conflitos e padrões persistentes; guarda-chuva por prefixo prevalece sobre regra exata. Usuário confirmou exclusão definitiva de Notas de despesas e remoção de Templates da aplicação, sem autorizar limpeza remota de templates. Somente documentação; aguarda revisão, Design e tasks, incluindo algoritmo de semelhança e plano seguro de migração |
| 2026-10-30 | Implementada competência mensal de despesas e ordenação pela data exibida | Helpers compartilhados usam mês-calendário; lista ordena a data original das parceladas sem mudar a ocorrência persistida. Dashboard, Orçamento e Patrimônio herdam a regra. Baseline de 49 testes; 61 testes direcionados, build e lint aprovados. Navegador com fixtures validou desktop/mobile, filtros, CRUD, séries, CSV/duplicidade e virada para novembro, sem escrita real. Evidências em [tasks](../features/expense-calendar-month/tasks.md). Sem commit/deploy; preservados marcos do Patrimônio e limitação preexistente de reconstrução da data original no fim do mês |
| 2026-10-30 | Criado plano de tasks para competência mensal de despesas | Seis entregas em [tasks](../features/expense-calendar-month/tasks.md): competência, ordenação pura, integração desktop/mobile, Dashboard, Patrimônio e aceitação integrada incluindo Orçamento. Vitest existente, build e integração visual com serviços simulados; sem nova infraestrutura, escrita no Dataverse ou deploy. Plano em rascunho; implementação não iniciada |
| 2026-10-30 | Especificada competência de despesas por mês-calendário e ordenação por data exibida | Aplicar em Despesas, Dashboard, Orçamento e Patrimônio, inclusive no histórico, sem regravar registros. Parceladas preservam a data original; a ocorrência define a competência e a data exibida define a ordem decrescente em desktop/mobile. Substitui o ciclo 26..25 e a ordenação anterior por ocorrência. Contrato e decisões em [spec](../features/expense-calendar-month/spec.md) e [contexto](../features/expense-calendar-month/context.md). Somente documentação; implementação e validação funcional pendentes |
| 2026-10-23 | Redistribuição inicia com aporte zero; ressalvas de teste/lint resolvidas | Cálculo já permitia zero; modal agora inicia/reabre com `0`, mantém bloqueio de vazio/negativo e orientação explícita. Removido parâmetro `_cats` não usado. Teste corrigido para validar separadamente R$ 0,02 resgatados e R$ 0,02 aplicados, em vez de confundir soma absoluta com fluxo líquido. 69 testes direcionados e lint aprovados; UI com fixtures confirmou resgate/reaplicação de R$ 2.000 sem aporte, aporte positivo e reabertura. Sem mudanças remotas, deploy ou commit |
| 2026-10-23 | Melhores FIIs usa configurações Dataverse por mês, sem novo schema ou Flow | Array JSON de 7 tickers, identidade UUIDv8 mensal determinística para impedir criações duplicadas; ranking derivado somente da janela de quatro meses. Presenças seguidas somam, primeira ausência zera, seguintes ficam negativas; retorno reinicia em 1. Contrato e evidências em `.specs/features/portfolio-best-fiis/`. PAC confirmou ambiente; CRUD isolado validado via API autenticada pelo CLI e fixture removida. 46 testes novos e build aprovados; UI validada com serviços simulados. Sem deploy/commit; mantidas falha preexistente de arredondamento da redistribuição e lint `_cats` na Carteira |
| 2026-10-23 | Aporte autorizado a usar a última taxa diária CDI/Selic publicada no final ainda sem dados | Substitui o bloqueio por publicação pendente somente no aporte, tanto para saldo existente quanto para entrada. Busca referência nos 14 dias anteriores à janela; estende segunda a sexta, sem preencher lacunas internas ou aplicar em fins de semana. Sem calendário de feriados, a aproximação pode remunerar um feriado no final da série. Data-base avança junto com o saldo, sem ajuste retroativo posterior. Resgates/atualização manual continuam inalterados; erros de API e ausência de taxa anterior ainda bloqueiam. Build e 30 testes direcionados aprovados; sem deploy |
| 2026-10-23 | SGS sem observações reconhecida mesmo com HTTP 200 e objeto de erro 404 | Resposta real `Value(s) not found` reproduzida para CDI em 22/10, enquanto a série retornava dados até 21/10. Normalizar apenas essa resposta para lista vazia; manter bloqueio com aviso de publicação quando faltarem taxas diárias necessárias. Não estimar rendimento nem avançar saldo por falta de dados. Build aprovado e 23 testes direcionados passaram; execução conjunta revelou falha fora desta correção no teste de arredondamento da redistribuição |
| 2026-10-22 | Atualização manual de cotações usa Flow Power Apps instantâneo separado do Flow semanal | O botão chama o Flow `4aeda9a0-f5e6-4c45-b679-c18321b128f1` pelo serviço gerado do Code App; consulta Tigzig/Yahoo Finance e converte `.SW` de CHF para BRL via Frankfurter. Nenhuma chave fica no frontend; o Flow semanal `d235e5a4-2b32-b548-4570-00913241e307` e seu agendamento permanecem intactos |
| 2026-10-21 | Implementação técnica de resgates concluída; deploy do app continua com o usuário | Flow RF ativo e schema adequados com autorização adicional; T19 cancelada, T22 parcial somente pelo deploy; sem suíte/UI/execução de Flow pelo agente |
| 2026-10-21 | Design de resgates simplificado: retirada a exigência anterior de gravação condicional por decisão do usuário | Flows executam às sextas às 23:30 segundo o usuário, sem uso simultâneo previsto; manter CRUD e proteções locais, aceitar risco residual e exibir lembrete na carteira das 23:30 às 23:40 no fuso de São Paulo |
| 2026-10-21 | Rendimento da carteira usa Flow como referência com correções aprovadas para taxa fixa e adicional IPCA | Preservar séries efetivas CDI/Selic; taxa fixa composta anual proporcional ao período e adicional IPCA proporcional, sem aplicar taxa anual inteira a cada atualização |
| 2026-10-21 | Flow RF usa saldo/data-base e cursor IPCA; juros compostos nativos autorizados | Sem potência fracionária WDL, o usuário escolheu cálculo numérico nativo por redução de intervalo, log e exponencial; sem novos conectores; loops sequenciais e mais ações por ativo, sem garantia de duração máxima de dez minutos |
| 2026-10-21 | Contratos RF regenerados e build final aprovado | `fcassets` e `fcrfcontributions` atualizados via `pa`; argumentos `partitionId` emitidos pelo gerador removidos dos services para compatibilidade com o SDK instalado; dependências não alteradas |
| 2026-10-21 | Nova especificação substitui a restrição anterior de redistribuição somente com aportes | Sugerir resgates e aplicações por categoria, inclusive sem aporte novo, sem executar operações |
| 2026-10-21 | Limpeza de registros cancelada; somente schema sem uso removido | Quatro campos de ativo, dois de aporte e fila vazia removidos após análise de dependências; referências à meta antiga retiradas do formulário/view. Contagens preservadas: 0 ativos, 0 posições, 3 aportes, 5 categorias; nenhuma exclusão de registros |
| 2026-10-21 | Resgates reduzem o patrimônio, sem receita/caixa/ajuste compensatório automático | Comportamento explicitamente confirmado pelo usuário; testes funcionais desta melhoria ficam com os usuários |
| 2026-05-28 | Dataverse como banco de dados | Já integrado ao Power Platform, sem necessidade de backend extra |
| 2026-05-28 | Metas financeiras na v1 | Essencial para motivação e planejamento do usuário |
| 2026-05-28 | Rebalanceamento na v2 | Complexo, pode ser feito manualmente na v1 |
| 2026-07-27 | Frontend em React + Vite dentro de Power Apps Code App | Mantém produtividade web sem sair do stack Power Platform |
| 2026-07-27 | Agrupamento de despesas recorrentes via `cr6ca_group_id` | Permite propagação de edição e exclusão de ocorrências futuras |
| 2026-07-27 | Salário padrão/dia padrão salvos em app settings | Acelera lançamento mensal de receitas recorrentes |
| 2026-07-30 | "A Receber" ficará dentro de Receitas como seção/aba dedicada | Mantém previsão de recebimentos próxima da receita realizada sem poluir a lista atual |
| 2026-07-30 | Acordos parcelados de recebimento gerarão agenda completa de parcelas | Dá visibilidade imediata do que falta receber e quantas parcelas restam |
| 2026-07-30 | Receita de um recebimento confirmado usará a data real da confirmação | Evita lançamento manual duplicado e mantém totais mensais coerentes com o dinheiro efetivamente recebido |
| 2026-07-31 | Orçamento reformulado: plano único sem vínculo mês/ano | Elimina reconfiguração mensal; mês selecionado serve apenas para comparar gastos reais com o plano fixo |
| 2026-07-31 | Campo `cr6ca_total_allowed` descartado do orçamento | Substituído pela soma das alocações por categoria, que é mais preciso e sem redundância |
| 2026-07-31 | Remoção de categoria do orçamento via inativação (statecode=1) | Preserva histórico sem exclusão física; categorias removidas geram seção "Fora do Planejamento" |
| 2026-07-31 | Auto-save on blur no orçamento, sem botão Salvar explícito | Elimina fricção; o plano salva automaticamente ao sair de cada campo |
| 2026-07-31 | "Fora do Planejamento" exibe apenas total agrupado | Sem detalhar por categoria; inclui despesas sem categoria e de categorias removidas |
| 2026-07-31 | Categorias com alocação = 0 ficam visíveis com badge "Sem alocação" | Mantém o plano completo; usuário vê o que precisa preencher |
| 2026-07-31 | Cards ordenados por percentual gasto no mês (maior primeiro) | Prioriza o que está mais crítico; categorias sem gasto ficam ao final |
| 2026-07-31 | Migração dos dados antigos de orçamento: começar do zero | Usuário prefere preencher o novo plano manualmente; registros antigos são ignorados |
| 2026-07-31 | Plano global identificado por nome "Orçamento Padrão" + month/year nulos | Convenção simples sem mudança de schema no Dataverse |
| 2026-07-31 | Workaround padrão de deploy para erro TLS local no `power-apps push` | Em caso de `UNABLE_TO_GET_ISSUER_CERT_LOCALLY`, executar deploy com `NODE_TLS_REJECT_UNAUTHORIZED=0` no terminal da sessão |
| 2026-08-12 | Token brapi.dev armazenado como Environment Variable no Power Platform | Nunca hardcoded no Flow; garante segurança e facilidade de rotação |
| 2026-09-18 | Cotações semanais usam a API gratuita Tigzig (Yahoo Finance) | Não exige chave de API e atende ativos brasileiros (`.SA`) e internacionais com até 25 tickers por requisição |
| 2026-09-18 | Flow de cotações divide os tickers em lotes de 25 | Respeita o limite da API e reduz chamadas HTTP, sem impedir carteiras com mais de 25 ativos |
| 2026-09-18 | Loops de composição de rendimento RF executam sequencialmente | A variável acumuladora do Power Automate sofria condição de corrida quando as iterações padrão eram paralelas, subestimando valores de CDI/SELIC/IPCA |
| 2026-09-18 | Tesouro Selic pós-fixado usa 100% da série diária Selic | O rendimento acumulado exibido pelo banco não é um percentual contratual da Selic; tratá-lo como multiplicador subestimava o saldo |
| 2026-08-12 | Cálculo de rendimento RF feito pelo Power Automate Flow (não no frontend) | Frontend não chama BCB SGS diretamente; app fica resiliente a indisponibilidade de API e sem depender de conexão na sessão do usuário |
| 2026-08-12 | `cr6ca_target_allocation` em `cr6ca_assets` não removido fisicamente | Schema change destrutivo evitado; campo ignorado no código novo — remoção física em ciclo posterior |
| 2026-08-12 | Categorias de alocação são entidade separada (`cr6ca_alloc_categories`), não os tipos de ativo | Permite criação livre de categorias pelo usuário sem afetar o enum de tipo de ativo |
| 2026-08-12 | Sugestão de redistribuição: apenas aportes, sem sugestão de venda | Decisão do usuário; simplifica a UX e evita sugerir operações com implicação tributária |
| 2026-08-12 | Models e services gerados criados manualmente (não via `power-apps generate`) | Tabelas novas ainda não existem no ambiente Dataverse real — schemas `.power/schemas/dataverse/*.Schema.json` criados para quando o generate rodar depois da criação das tabelas |
| 2026-08-12 | Criação de tabelas/campos Dataverse via API REST + Azure CLI token | `pac` CLI não instalado; Azure CLI (`az account get-access-token`) + `Invoke-RestMethod -SkipCertificateCheck` é alternativa completa para criar EntityDefinitions e Attributes/RelationshipDefinitions |
| 2026-08-12 | `power-apps refresh-data-source -n <name>` substitui `power-apps generate` | O CLI v0.11.0 usa `refresh-data-source` (não `generate`) para regenerar models/services do Dataverse |
| 2026-08-12 | Lookup criado via RelationshipDefinitions gera campo com SchemaName conforme `Lookup.SchemaName` | O campo de leitura no model será `_<schemaName_lowercase>_value`; o bind para create/update usa `"<schemaName>@odata.bind"` |
| 2026-08-12 | `cr6ca_daily_change` e `cr6ca_daily_change_pct` não criados em positions (erro metadata do campo existente `cr6ca_Last_Updated`) | Campos com SchemaName em mixed case causam falha ao adicionar novos atributos à mesma tabela; workaround: campos declarados como opcionais no model e acessados via `as unknown as Record<string,unknown>` |
| 2026-08-22 | Regra de duplicidade na importação CSV de despesas: mesmo valor + mesma data | Critério definido pelo usuário para reduzir falsos positivos e alinhar revisão manual |
| 2026-08-22 | Competência mensal de despesas usa ciclo 26..25 e parceladas exibem data original da compra | Reflete fechamento real da fatura e mantém contexto de quando a compra foi realizada |
| 2026-08-25 | Patrimônio Acumulado usará fórmula consolidada com janelas distintas para entradas e despesas | Fórmula definida: Investimentos + Entradas manuais + Receitas/Recebíveis confirmados - Despesas efetivamente pagas - Saídas manuais; receitas no mês calendário (01..fim) e despesas no ciclo 26..25 |
| 2026-08-25 | Recebíveis confirmados não podem duplicar com receitas realizadas no Patrimônio Acumulado | Parcela confirmada deve contar apenas uma vez via vínculo com receita realizada |
| 2026-08-25 | Patrimônio Acumulado terá corte inicial de histórico transacional em 2026-07-26 | Inserções anteriores ao ciclo inicial (26/07..25/08 para despesas) não entram no cálculo; investimentos continuam pelo valor atual da carteira |
| 2026-08-25 | Ajustes manuais de patrimônio persistem em tabela própria `cr6ca_wealthadjustment` | Isola entradas/saídas manuais do domínio de receitas/despesas e simplifica rastreabilidade do total acumulado |
| 2026-08-25 | Metas (`cr6ca_goals`) integradas ao cálculo de Patrimônio Acumulado | Saldo guardado nas metas ativas compõe o patrimônio total e substitui os cards de topo de entradas/saídas manuais |
| 2026-08-25 | Gráfico de linha de evolução mensal do patrimônio adicionado | Exibe evolução contínua mês a mês a partir do corte inicial (2026-08) com Chart.js |
| 2026-09-13 | Metas permanecem visíveis, mas não compõem o Patrimônio Acumulado | O dinheiro reservado para metas já está investido e contabilizado na carteira; somá-lo novamente causava dupla contagem |
| 2026-09-12 | Tipo de ativo "Cripto" removido fisicamente do choice `cr6ca_type` | Usuário não investe em criptomoedas; opção excluída via `DeleteOptionValue` + publish (tabela estava vazia, sem risco de dados órfãos) |
| 2026-09-12 | Tipo de ativo "Caixa" removido; funcionalidade absorvida pelo sub-tipo RF "Caixinha" | `cr6ca_rf_subtype` já possuía a opção Caixinha; evita duplicar conceito de "caixinha/poupança" como tipo de topo e como sub-tipo de RF |
| 2026-09-12 | Campos Quantidade/Preço Médio visíveis apenas para Ação/FII | Renda Fixa não usa quantidade/preço médio (usa valor investido + rendimento calculado) |
| 2026-09-12 | Caixinha (sub-tipo RF) usa indexador CDI fixo + campo único "Rendimento (% do CDI)" reaproveitando `cr6ca_rf_rate` | Simplifica a UX para o caso de uso mais comum, sem exigir novo campo no Dataverse; Indexador é ocultado e forçado para CDI no payload |
| 2026-09-12 | Campo "Notes" removido do formulário de Ativos (não existe `cr6ca_notes` em `cr6ca_asset`) | Causa raiz do erro `0x80048d19` ao criar ativo; campo nunca existiu nessa tabela (diferente de outras tabelas do app que têm `cr6ca_notes` legítimo) |
| 2026-09-12 | `RfIndexer` corrigido de valores internos (1-4) para os valores reais do choice `cr6ca_rf_indexer` (200-203) | Bug latente descoberto durante a sessão; sem a correção, salvar/ler RF com indexador diferente do default quebraria silenciosamente |
| 2026-09-12 | Bug "Failed to fetch" ao atualizar cotações: NÃO é CORS (brapi.dev/BCB SGS retornam `Access-Control-Allow-Origin: *`) | Causa real é a sandbox/CSP do Power Apps Code App, que bloqueia `fetch` direto a APIs externas não registradas como conector; correção requer Power Automate Flow(s) como intermediário |
| 2026-09-13 | Bind de lookup `cr6ca_position.cr6ca_asset` corrigido para usar o nome real da navigation property (`cr6ca_asset`, minúsculo) em vez do SchemaName (`cr6ca_Asset`) | Erro `0x80048d19` ao salvar Ação/FII: Dataverse cria a navigation property da relação com o próprio nome do atributo (minúsculo) nesta tabela, diferente de `cr6ca_rf_contribution.cr6ca_Asset` (maiúsculo) — confirmado via `ManyToOneRelationships` na API de metadados; não há regra fixa de casing entre tabelas, deve-se sempre verificar via metadata |
| 2026-09-14 | Dashboard: "Total investido" e "Patrimônio total" permanecem como snapshot do valor atual, mesmo ao navegar entre meses | Não existe histórico persistido de cotações/valor de mercado; rotular como "valor atual" evita leitura errada sem inventar dado |
| 2026-09-14 | Dashboard: KPIs de investimento/patrimônio reusam `computeInvestmentsCurrentValue` e `computeAccumulatedWealth` | Causa raiz do bug de "Total investido" era cálculo próprio `quantity × current_price` ignorando Renda Fixa; reuso garante divergência zero com Portfólio e Patrimônio Acumulado |
| 2026-09-14 | Gráfico de linha do dashboard: janela de 4 meses passados + atual + 7 futuros | Usuário quer antecipar meses apertados; a maior parte do valor está à frente, não no retrovisor |
| 2026-09-14 | Previsão de gasto = média dos 6 últimos meses de competência já fechados | Base mais estável que 3 meses; suaviza sazonalidade. Plotada apenas em meses ainda não fechados |
| 2026-09-14 | Série "Gasto real" continua nos meses futuros, em linha tracejada | Parcelas e despesas fixas já lançadas são compromisso real; tracejado distingue "mês em aberto" de "mês fechado" |
| 2026-09-14 | Base da previsão de gasto ancorada no mês corrente real, não no mês selecionado | Previsão é propriedade do histórico; ancorar no mês selecionado faria o mesmo mês futuro mostrar previsões diferentes conforme a navegação |
| 2026-09-14 | Dashboard: introduzir `src/hooks/` para hooks de carregamento de dados | Pasta não existia (único hook custom vivia em `contexts/`); mantém `src/lib/` exclusivamente com funções puras testáveis |
| 2026-09-14 | Dashboard: categorias migram para `useDashboardSnapshot` | Não dependem do mês selecionado; manter na página forçaria recarga desnecessária a cada troca de mês |
| 2026-09-14 | Intervalo de consulta do dashboard cobre a união de 3 conjuntos: janela do gráfico (12m), base da previsão (6m fechados) e as 6 barras ancoradas no mês selecionado | A janela do gráfico só tem 4 meses passados; sem a união, o 5º mês do gráfico de barras ficaria fora do intervalo consultado ao navegar para meses passados |

## Blockers

- **Validação de cotações pelo botão**: o Flow instantâneo está ativo e o serviço gerado está integrado ao app. A execução com entrada via `flowagent-run_flow` foi recusada por falta de ACL na conexão Logic Flows do MCP; validar a chamada real pelo Code App após o deploy do usuário. O Flow semanal permanece preservado.

### Histórico de bloqueios resolvidos

- **T13/T14 — Power Automate Flows pendentes (cotações + rendimento RF)**: Os dois Flows (atualização de cotações via brapi.dev e cálculo de rendimento RF via BCB SGS/% CDI), com trigger duplo (botão no app via Power Apps V2 + Recorrência diária às 18h), ainda não foram criados. Tentativas nesta sessão:
  - **FlowAgent MCP**: bug reproduzível no ambiente `48fe6f65-19de-eb89-ae65-f3045614b74e` — praticamente todas as chamadas `flowagent-*` com escopo de ambiente falham com `UNABLE_TO_GET_ISSUER_CERT_LOCALLY` contra um hostname malformado (`48fe6f6519deeb89ae65f3045614b7.4e.environment.api.powerplatform.com` — ponto inserido incorretamente no meio do GUID). Confirmado que não é o mesmo problema de TLS corporativo do `power-apps push` (o ambiente "Default" do tenant funciona normalmente via FlowAgent). `flowagent-doctor` reporta tudo OK (auth/token/acesso). Bug isolado à construção do hostname PPAPI para este ambiente específico — não contornável a partir da sessão.
  - **Criação manual via REST direto na tabela `workflow` do Dataverse**: descartada por risco. O formato exato do `clientdata` para flows standalone (sem solução) referenciando uma conexão existente diretamente (sem `connectionReferenceLogicalName`) não está documentado/confirmado; flows de sistema inspecionados usam o padrão solution-aware (`connectionReferenceLogicalName`), que não se aplica. Risco de gerar um Flow corrompido ou invisível no Power Automate.
  - **Decisão do usuário**: pausar a parte dos Flows por ora; concluir e validar as demais mudanças de código primeiro (feito — build 78/78 testes passando, deploy `power-apps push` concluído com sucesso). Próxima tentativa deve ou (a) reportar/contornar o bug do FlowAgent, ou (b) seguir um guia manual passo-a-passo no Power Automate Studio (usando `.specs/features/portfolio-reformulation/design.md` como base, adaptado para trigger de botão + mudanças de Cripto/Caixa/Caixinha).
- **`cr6ca_daily_change` / `cr6ca_daily_change_pct` em positions**: Não foram criados no Dataverse por erro de metadata no campo `cr6ca_Last_Updated` (SchemaName com mixed case imutável via API). Para criar manualmente: abrir **Power Apps Studio → Tables → cr6ca_position → Columns** e adicionar `cr6ca_daily_change` (Decimal, Precision=2) e `cr6ca_daily_change_pct` (Decimal, Precision=4). Campos são opcionais — app funciona sem eles; variação diária ficará nula até criação.

## Lessons Learned

- Estado de roadmap/spec pode ficar desatualizado rapidamente quando o código evolui em paralelo.
- Isolar lógica financeira em helpers com testes (`expense-helpers`) reduz risco nas automações.
- Manter models/services gerados do Dataverse acelera integração e reduz boilerplate.
- Para features novas em Dataverse, validar com precheck de existência da tabela antes de criar evita conflitos e retrabalho.
- Em ambientes com cadeia de certificado corporativa incompleta, o `power-apps push` pode exigir workaround TLS temporário para concluir deploy.
- Em reformulações grandes, criar os schemas `.power/schemas/dataverse/*.Schema.json` e models/services manualmente antes das tabelas existirem no Dataverse real permite implementar e validar o frontend antecipadamente — o `power-apps generate` sobrescreve depois.
- Agentes paralelos em phase builds (6 simultâneos) são eficientes para componentes React independentes que cada um faz `npm run build` — mas o build é compartilhado por arquivos, então edições concorrentes em arquivos diferentes funcionam bem, mas no mesmo arquivo causam conflito. Planejar que cada agente toque apenas seu arquivo dedicado.
- Campos Dataverse chegam no TypeScript como `string` (type "string" no schema JSON) mesmo quando são `PicklistType`, `DecimalType` ou `BooleanType` — sempre usar `as unknown as number` ou `as unknown as boolean` ao consumi-los no código React.
- Para sugestão de redistribuição proporcional ao déficit, o denominador deve ser calculado sobre o total **pós-aporte** (totalCurrentValue + availableAmount), não sobre o total atual — garante que os percentuais projetados somem 100%.
- Duplicar uma fórmula financeira na camada de página é a origem mais provável de divergência entre telas: o "Total investido" do dashboard usava `quantity × current_price` local e ignorou silenciosamente a Renda Fixa quando ela migrou para `cr6ca_rf_contributions`. Regra: página orquestra, helper calcula — nunca reimplementar.
- Em dashboards com seletor de mês, o default deve ser `expenseMonthKey(new Date())` e não `monthKey(new Date())`: nos dias 26–31 o mês calendário já é uma competência **fechada**, e a tela abriria escondendo os gastos recém-lançados.
- Chart.js não suporta `borderDash` parcial dentro de um dataset. Linha sólida→tracejada exige dois datasets sobre os mesmos labels, com o ponto de fronteira repetido no segundo. Isso quebra a legenda e o tooltip: é preciso filtrar o dataset auxiliar da legenda **e** sobrescrever `legend.onClick` para alternar os dois juntos, senão o usuário esconde metade da série.
- Previsão baseada em histórico deve ser ancorada no mês corrente **real**, nunca no mês selecionado — caso contrário o mesmo mês futuro exibiria previsões diferentes conforme o usuário navega.
- Ao delegar tarefas `[P]` a sub-agentes, exigir que cada um rode apenas `npm run build` (não `npm run test`) evita falsos negativos por concorrência; a suíte completa é responsabilidade do orquestrador ao consolidar.
- Relatório de sub-agente não substitui verificação: um agente reportou falha de teste que era flake pré-existente, e outro reportou "sem desvio" tendo trocado a função de chave de mês. Reexecutar o gate e reler o diff é obrigatório.

## Deferred Ideas

- Notificações/alertas de orçamento (descartado — sem necessidade)
- Relatórios exportáveis (descartado — sem necessidade)
- Integração automática com bancos/corretoras (adiado para v2)
- Projeções e simulações financeiras (adiado para v2)
- Pagamentos parciais em valores a receber (adiado para evolução futura)
- Carteira: sugestão de qual ativo comprar dentro da categoria (adiado — evolução da redistribuição)
- Carteira: redistribuição considerando venda de ativos — retomada na especificação `features/portfolio-withdrawals/spec.md` em 2026-10-21; ainda não implementada
- Carteira: gráfico histórico de evolução patrimonial (adiado para próximo ciclo)
- Carteira: suporte a cripto com cotação automática (adiado — API separada, escopo futuro)
- Dashboard: drill-down clicável nos pontos do gráfico de linha (adiado — evolução futura)
- Dashboard: previsão de receitas futuras com base no salário padrão (descartado nesta feature — usuário quer só o que está lançado/agendado)
- Dashboard: comparar orçamento planejado × gasto previsto no mesmo gráfico (adiado)

## Preferences

- Produto principal: foco em entregas incrementais e utilizáveis no dia a dia
- Preferência por UX simples e direta com feedback visual em KPI/cards/tabelas

---

## Current Snapshot (2026-07-30)

- Projeto principal está funcional de ponta a ponta para:
  - despesas
  - receitas
  - orçamento
  - carteira
  - metas
  - dashboard
  - templates
  - configurações
- Existe automação relevante já em produção para despesas fixas/parceladas e lançamento de salário.
- Cobertura de testes existe para helpers de despesas; ainda há espaço para ampliar testes de componentes/fluxos.
- Módulo "A Receber" foi implementado com:
  - tabelas `cr6ca_receivable` e `cr6ca_receivableinstallment` no Dataverse
  - geração automática de parcelas
  - confirmação manual que cria receita em `cr6ca_incomes` com origem "A Receber"
  - integração por aba na tela de Receitas
  - testes unitários para regras puras de recebíveis (`receivable-helpers`)

---
