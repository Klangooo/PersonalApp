# State — FinControl

## Decisions

| Date | Decision | Rationale |
|------|----------|-----------|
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
- Carteira: redistribuição considerando venda de ativos (adiado — começar só com aportes)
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
