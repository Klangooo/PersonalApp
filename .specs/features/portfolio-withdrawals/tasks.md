# Tasks — Resgates e redistribuição da carteira

**Data:** 2026-10-21
**Spec:** [spec.md](spec.md)
**Design:** [design.md](design.md)
**Status:** Implementação técnica concluída — T01–T18, T20 e T21 concluídas; T19 cancelada pelo usuário. Parte de ambiente de T22 concluída; deploy do app e aceite funcional ficam com o usuário.

## Regras de execução

- Design aprovado para desdobramento em tasks pelo usuário em 21/10/2026.
- **Sem testes de interface, browser, screenshots, E2E, testes funcionais ou execução de suíte automatizada pelo agente.** O aceite funcional é dos usuários.
- Sem `TESTING.md` no projeto. A orientação explícita do usuário define `Tests: none` para todas as tasks; não perguntar novamente sobre tipos de teste.
- Gate de código: `npm run build`, dentro de `PersonalApp` (executa `tsc -b && vite build`), nos pontos de integração T21 e T22. Não rodar um build completo por arquivo isolado.
- Nas tasks intermediárias, conferir estaticamente tipos, chamadas, selects e critérios abaixo. Isso não comprova comportamento funcional; não declarar aceite dos usuários realizado.
- Preservar testes existentes. Se uma mudança de contrato exigir atualizar tipos/fixtures para compilar, fazer somente a adaptação necessária com a mudança correspondente, sem excluir testes para contornar erros e sem executar a suíte.
- Sem conector novo, plugin, Custom API, ETag, fila ou backend. Usar CRUD atual e aceitar o risco residual acordado.
- Limpeza de registros cancelada pelo usuário em 21/10/2026. Autorizadas alteração do Flow ativo e remoção do schema sem uso, incluindo a fila somente vazia e sem dependências. O usuário fará o deploy do app.
- Paralelizar somente tarefas com arquivos independentes; serializar tarefas com dependências ou arquivos compartilhados. Os subagentes implementam superfícies isoladas, sem tocar no ambiente real. As dependências abaixo indicam pré-requisitos reais, não apenas ordem visual.
- Não criar commits, deploys intermediários ou mudanças no agendamento sem autorização de execução correspondente.

## Ferramentas previstas

| Tasks | Ferramentas | Skills |
|---|---|---|
| T01–T02 | PersonalAppMCP para metadados; CLI/API Dataverse autenticada se necessário; gerador Power Apps | tlc-spec-driven, codenavi |
| T03–T17 | Leitura, busca e edição local; ferramentas do projeto | tlc-spec-driven, codenavi; ui-ux-pro-max/ui-styling somente quando aplicáveis aos componentes |
| T18 | FlowAgent para leitura; API Dataverse documentada para atualizar `workflow.clientdata`, com backup | tlc-spec-driven |
| T19–T20 | T19 cancelada; script pontual de schema no armazenamento da sessão e análise de dependências | tlc-spec-driven, codenavi |
| T21 | Build/type-check existente e análise estática | tlc-spec-driven |
| T22 | FlowAgent, PersonalAppMCP, CLI Power Apps e scripts revisados | tlc-spec-driven |

Execução autorizada pelo usuário. A potência fracionária composta foi autorizada por cálculo numérico nativo no Flow; sem infraestrutura ou conector novo.

## Plano de execução

1. **Preparação:** T01–T02.
2. **Cálculo e operações:** T03–T05.
3. **Componentes e carteira:** T06–T12.
4. **Integração patrimonial:** T13–T16.
5. **Lembrete:** T17.
6. **Preparação do ambiente:** T18–T20.
7. **Consolidação técnica:** T21.
8. **Corte único controlado:** T22.

O mapa de dependências autoritativo é a tabela de arestas ao final. Não existe diagrama separado que possa divergir das definições.

## T01 — Inventariar dependências e confirmar o ambiente

**What:** Produzir um inventário somente leitura para orientar schema e corte.
**Where:** Dataverse e definições dos dois Flows da carteira; resultado no armazenamento da sessão, não em novo arquivo de notas no repositório.
**Depends on:** Nenhuma.
**Reuses:** Metadados/tabelas e IDs de Flow documentados no design.
**Requirement:** RES-18, RES-19, RES-20.
**Done when:**
- [x] Ambiente/organização conferidos contra configuração local, sem sobrescrever alterações preexistentes.
- [x] Registrados vínculos, dependências de colunas/tabela antiga, precisão monetária/quantidade e campos existentes reaproveitados.
- [x] Incluídos registros ativos/inativos e dependências Dataverse; formulário/view da meta antiga identificados antes da remoção.
- [x] Agendamento/fuso dos Flows conferidos e preservados.
**Tests:** none.
**Gate / Verify:** Conferência somente leitura dos metadados e definições; sem gravação ou execução de Flow.
**Status:** Done — ambiente confirmado, dependências inspecionadas, nenhum ativo RF no inventário revisado e fila antiga vazia. Sem limpeza de registros.

## T02 — Atualizar o contrato gerado para os campos RF existentes

**What:** Regenerar o schema/modelo local dos ativos com os campos RF já existentes no Dataverse.
**Where:** `PersonalApp/.power/schemas/dataverse/fcassets.Schema.json`, `PersonalApp/src/generated/models/Cr6ca_assetsModel.ts` e artefatos correlatos do gerador PAC.
**Depends on:** T01.
**Reuses:** `cr6ca_rf_balance`, `cr6ca_rf_balance_date`, `cr6ca_rf_remaining_cost` existentes; PAC `pa app refresh data-source`.
**Requirement:** RES-02, RES-03, RES-05, RES-09, RES-20.
**Done when:**
- [x] Saldo/data-base/custo disponíveis no model, com tipos coerentes com os metadados.
- [x] Executado `pa app refresh data-source --name fcassets --non-interactive` com a configuração local; sem push ou alteração do ambiente.
- [x] Diff gerado revisado; alterações preexistentes em `power.config.json` preservadas.
- [x] Nenhuma coluna ou registro criado/excluído.
**Tests:** none.
**Gate / Verify:** Metadados MCP e artefatos PAC coerentes. Build integrado em T21.
**Status:** Done.

## T03 — Implementar o cálculo consolidado RF e de posição

**What:** Atualizar os helpers puros financeiros da carteira.
**Where:** `PersonalApp/src/lib/portfolio-helpers.ts`.
**Depends on:** T02.
**Reuses:** Enums RF, contratos e helpers existentes.
**Requirement:** RES-02 a RES-05, RES-07, RES-08, RES-10, RES-11.
**Done when:**
- [x] Expor leitura de saldo/custo consolidado sem fallback à soma de aportes; saldo nulo inconsistente é erro explícito.
- [x] Calcular retirada/custo remanescente e venda mantendo precisão, preço médio e cadastro zerado.
- [x] Fatores usam observações datadas e janela `[D0,D1)`; mesma referência não aplica rendimento novamente.
- [x] CDI/Selic preservam as séries do Flow; fixa e adicional IPCA usam taxa anual composta e dias/365 aprovados.
- [x] Datas de negócio em São Paulo e observações IPCA têm seleção idêntica à definição preparada em T18.
- [x] Retirar helpers antigos somente depois de migrar seus consumidores; durante a transição local, manter compilabilidade.
**Tests:** none.
**Gate / Verify:** Conferência estática das fórmulas/contratos contra design §3; T21 cobre TypeScript.
**Status:** Done — fatores/janelas/cursor IPCA conferidos estaticamente contra T18; helpers antigos retirados após a migração.

## T04 — Atualizar rendimentos manuais pelo saldo RF

**What:** Substituir o recálculo manual de aportes pela atualização do montante.
**Where:** `PersonalApp/src/lib/quotes-service.ts`.
**Depends on:** T03.
**Reuses:** Serviços gerados, consulta BCB e contrato de resultado existentes.
**Requirement:** RES-03, RES-05, RES-08, RES-09, RES-12.
**Done when:**
- [x] Obter séries do intervalo necessário, não projetar a última taxa para todo o passado.
- [x] Expor atualização reutilizável de um ativo até a data de referência para operações e botão.
- [x] Saldo/data-base gravados juntos; atualizar não modifica custo, termos ou registros de aporte.
- [x] Fonte indisponível não usa taxas fictícias nem produz sucesso aparente; saldo zero dispensa consulta.
- [x] Preservar atualização de ações/FIIs e contadores/mensagens, ajustando “aportes atualizados” para ativos RF quando necessário.
**Tests:** none.
**Gate / Verify:** Conferência de reads/writes e mensagens; T21 cobre chamadas e tipagem.
**Status:** Done — atualização RF consolidada, calculadora reutilizável e contagem por ativo implementadas; sem testes automatizados executados.

## T05 — Criar serviço de operações da carteira

**What:** Implementar as três operações explícitas, sem motor genérico.
**Where:** `PersonalApp/src/lib/portfolio-operations.ts` — novo.
**Depends on:** T04.
**Reuses:** Helpers T03, atualização RF T04 e CRUD gerado.
**Requirement:** RES-01 a RES-12.
**Done when:**
- [x] `withdrawRf`, `addRfContribution` e `sellPosition` validam entradas e releem registro atual.
- [x] Resgate atualiza saldo/custo/data juntos; venda atualiza apenas quantidade, sem alterar cotação/preço médio.
- [x] Aporte incorpora somente sua própria entrada corrigida e registra seu principal/data.
- [x] Falha confirmada no update do aporte remove a entrada não incorporada; falha dessa remoção é informada com ID.
- [x] Timeout/resultado incerto não provoca repetição nem compensação cega.
- [x] Nenhuma operação cria receita, ajuste patrimonial ou exclusão automática de ativo.
**Tests:** none.
**Gate / Verify:** Conferência estática de cada ramo de sucesso, erro e compensação; T21 cobre contratos.
**Status:** Done — operações implementadas com releitura do registro, validação e tratamento explícito de falhas/compensação.

## T06 — Criar diálogo de resgate/venda

**What:** Criar um componente para as duas formas de retirada.
**Where:** `PersonalApp/src/components/portfolio/AssetWithdrawalDialog.tsx` — novo.
**Depends on:** T05.
**Reuses:** Dialog, Input, Label, Button e padrão de erro dos formulários existentes.
**Requirement:** RES-01, RES-06, RES-07, RES-11, RES-12.
**Done when:**
- [x] RF pede valor; ação/FII pede quantidade/preço efetivo; mostrar posição e restante.
- [x] Não pedir data ou escolha de aportes.
- [x] Bloquear submissão repetida, informar falhas e fechar apenas após persistência confirmada.
- [x] Callback sinaliza processamento à página e sucesso para recarga, inclusive limpeza do estado em erro.
**Tests:** none — sem abrir navegador ou validar interface.
**Gate / Verify:** Revisão de props, rótulos, estados e chamadas; compilação em T21.
**Status:** Done — formulário RF/posição conectado à página, com validação, bloqueio de submissão repetida e processamento propagado.

## T07 — Incorporar aportes pelo serviço de operações

**What:** Adaptar o formulário existente de aporte.
**Where:** `PersonalApp/src/components/portfolio/RfContributionFormDialog.tsx`.
**Depends on:** T05.
**Reuses:** Campos valor/data e estados de erro/processamento existentes.
**Requirement:** RES-04, RES-05, RES-11, RES-12.
**Done when:**
- [x] Usar `addRfContribution` em vez de criar isoladamente o registro.
- [x] Bloquear data futura e valor inválido; preservar data passada para entrada adicional ainda não incorporada.
- [x] Remover caminho não utilizado de edição de aporte incorporado; manter Novo Aporte sem histórico novo.
- [x] Propagar processamento para a página e tratar falha parcial sem sucesso aparente.
**Tests:** none — sem testes de interface.
**Gate / Verify:** Conferência estática de payload/callbacks; compilação em T21.
**Status:** Done — formulário chama o serviço de operações, valida data/valor e propaga processamento; data padrão recalculada ao abrir.

## T08 — Inicializar ativos RF com saldo único

**What:** Ajustar o cadastro de ativo ao novo contrato.
**Where:** `PersonalApp/src/components/portfolio/AssetFormDialog.tsx`.
**Depends on:** T02, T04.
**Reuses:** Cadastro RF e gestão de posição existentes.
**Requirement:** RES-03, RES-08, RES-11, RES-20.
**Done when:**
- [x] Criar RF com saldo/custo zero e data-base atual; edição não zera saldo existente.
- [x] Impedir mudança de tipo com saldo/custo/posição não zero.
- [x] Para editar condições RF, atualizar o saldo até a referência antes de persistir novos termos; não recalcular o passado com a nova taxa.
- [x] Manter fluxo existente de cadastro/ajuste de posições, inclusive posição anteriormente zerada.
**Tests:** none.
**Gate / Verify:** Conferência dos payloads de criação/edição; compilação em T21.
**Status:** Done — saldo inicial zero, preservação na edição, bloqueio por saldo/custo/posição e atualização anterior à mudança dos termos RF.

## T09 — Expor ações na lista de ativos

**What:** Acrescentar callbacks Resgatar/Vender à lista atual.
**Where:** `PersonalApp/src/components/portfolio/CategoryAssetList.tsx`.
**Depends on:** Nenhuma.
**Reuses:** AssetItem, botões e agrupamento existentes.
**Requirement:** RES-01, RES-06, RES-08.
**Done when:**
- [x] RF expõe Resgatar e ação/FII expõe Vender com o ID correto, inclusive Sem Categoria.
- [x] Permitir desabilitação durante processamento sem bloqueio pelo lembrete.
- [x] Preservar edição, exclusão e Novo Aporte sem redesenho.
**Tests:** none — sem testes de interface.
**Gate / Verify:** Conferência de props e propagação em todos os agrupamentos; T21 cobre consumidores.
**Status:** Done — implementada em `CategoryAssetList.tsx`; build será consolidado em T21.

## T10 — Calcular redistribuição com retiradas

**What:** Substituir a função de sugestão por deltas das metas.
**Where:** `PersonalApp/src/lib/portfolio-helpers.ts`.
**Depends on:** T03.
**Reuses:** CategoryAllocation e cálculo existente por categoria.
**Requirement:** RES-13 a RES-17.
**Done when:**
- [x] Aceitar aporte novo zero; validar valor finito, metas e cobertura do saldo.
- [x] Calcular valores-meta em centavos por maiores restos e desempate estável.
- [x] Retornar ação Aplicar/Resgatar e valor absoluto; omitir delta zero.
- [x] Retornar pendência explícita em vez de lista vazia ambígua para entrada inválida.
- [x] Preservar identidade: aplicações = aporte novo + retiradas; projeção usa total pós-aporte.
**Tests:** none.
**Gate / Verify:** Conferência da fórmula e formato de retorno contra design §7; T21 cobre uso do contrato.
**Status:** Done — simulação por metas, maiores restos, pendências explícitas e ações implementadas; sem execução de testes.

## T11 — Apresentar a simulação de redistribuição

**What:** Adaptar o modal de simulação ao novo retorno.
**Where:** `PersonalApp/src/components/portfolio/RedistributionModal.tsx`.
**Depends on:** T10.
**Reuses:** Tabela, campo de valor e formatação atuais.
**Requirement:** RES-13 a RES-17.
**Done when:**
- [x] Permitir calcular com zero e mostrar ação, valor, percentuais e totais.
- [x] Distinguir pendência, sem saldo e alinhamento; não normalizar metas silenciosamente.
- [x] Explicar que resgates são considerados reaplicados e que não executa operações.
- [x] Não importar/chamar o serviço de operações.
**Tests:** none — sem testes de interface.
**Gate / Verify:** Conferência estática de estados, cálculos exibidos e ausência de persistência; T21 cobre tipos.
**Status:** Done — retorno com pendências/ações e totais exibido; testes existentes atualizados, sem execução.

## T12 — Integrar as operações à página da carteira

**What:** Migrar orquestração e carregamento da carteira para saldo consolidado.
**Where:** `PersonalApp/src/pages/PortfolioPage.tsx`.
**Depends on:** T04, T06, T07, T08, T09, T11.
**Reuses:** Carregamento, diálogos, KPIs e refreshKey existentes.
**Requirement:** RES-01 a RES-12, RES-17, RES-20.
**Done when:**
- [x] Selecionar saldo/custo/data-base do ativo e usá-los nos rows e KPIs RF.
- [x] Remover dependência de valores de aportes para calcular posição.
- [x] Conectar ações/diálogos e propagar estado ocupado para impedir operações locais sobrepostas.
- [x] Bloquear operações financeiras enquanto atualização manual estiver em curso e vice-versa.
- [x] Recarregar após resultado persistido; falha de fonte necessária é erro, não saldo zero.
- [x] Na exclusão explícita, impedir ativo com posição vinculada; excluir aportes vinculados antes do ativo e informar falhas parciais.
**Status:** Done — exclusão agora requer confirmação do total de aportes, os remove antes do ativo e protege posições vinculadas.
**Tests:** none — sem testes de interface.
**Gate / Verify:** Conferência de selects, mapeamento RF e wiring dos componentes; T21 cobre build.

## T13 — Consolidar investimento no helper patrimonial

**What:** Migrar o cálculo comum de investimentos para saldo RF do ativo.
**Where:** `PersonalApp/src/lib/accumulated-wealth-helpers.ts`.
**Depends on:** T03.
**Reuses:** computeInvestmentsCurrentValue e fórmulas patrimoniais existentes.
**Requirement:** RES-09, RES-10, RES-20.
**Done when:**
- [x] RF lê somente saldo consolidado; ações/FIIs mantêm quantidade × cotação.
- [x] Remover dependência de valores históricos de aportes das entradas e funções afetadas.
- [x] Não criar compensação patrimonial para retirada nem alterar demais receitas/despesas/ajustes.
- [x] Atualizar apenas tipos/fixtures diretamente afetados pelo contrato, preservando testes existentes sem executá-los.
**Tests:** none.
**Gate / Verify:** Conferência estática de todos os call sites identificados; integração em T15/T16 e T21.
**Status:** Done — RF consolidada implementada; fixtures ajustadas sem execução da suíte.

## T14 — Migrar o snapshot do dashboard

**What:** Atualizar as fontes carregadas pelo snapshot compartilhado.
**Where:** `PersonalApp/src/hooks/useDashboardSnapshot.ts`.
**Depends on:** T02.
**Reuses:** Seletores, SourceResult e tratamento de erro por fonte existentes.
**Requirement:** RES-09, RES-20.
**Done when:**
- [x] ASSET_SELECT inclui saldo RF necessário.
- [x] Remover fonte/estado/consulta de aportes se não houver consumidor remanescente.
- [x] Preservar categorias, metas, orçamento e fontes transacionais sem mudanças não relacionadas.
- [x] Falha de ativos continua distinguível de uma carteira vazia.
**Tests:** none.
**Gate / Verify:** Conferência de interface, fontes e consumidores; compilação em T21.
**Status:** Done — campos RF no select; fonte de aportes removida após migrar os consumidores.

## T15 — Integrar o dashboard ao novo snapshot

**What:** Atualizar o dashboard para o contrato patrimonial migrado.
**Where:** `PersonalApp/src/pages/DashboardPage.tsx`.
**Depends on:** T13, T14.
**Reuses:** Hook snapshot e cálculo compartilhado de investimentos.
**Requirement:** RES-09, RES-10.
**Done when:**
- [x] Usar saldo RF consolidado por meio do helper comum.
- [x] Remover passagem de aportes legados e manter os demais cards/gráficos.
- [x] Não duplicar fórmula financeira na página.
**Tests:** none — sem testes de interface.
**Gate / Verify:** Conferência de chamadas e importações; compilação em T21.
**Status:** Done — cálculos mantidos no helper patrimonial e snapshot sem aportes.

## T16 — Integrar a página de patrimônio ao saldo consolidado

**What:** Migrar consultas e detalhe de investimentos do patrimônio.
**Where:** `PersonalApp/src/pages/AccumulatedWealthPage.tsx`.
**Depends on:** T13.
**Reuses:** Cálculo patrimonial e apresentação atuais.
**Requirement:** RES-09, RES-10, RES-20.
**Done when:**
- [x] Selecionar saldo/custo/data RF necessários e retirar leituras de valores dos aportes.
- [x] Detalhe dos ativos e total usam a mesma fonte; não somar resgate a outro componente.
- [x] Preservar janelas transacionais, metas e evolução patrimonial fora do escopo.
**Tests:** none — sem testes de interface.
**Gate / Verify:** Conferência de selects, fórmulas e argumentos; compilação em T21.
**Status:** Done — RF consolidada nas consultas/detalhes; aportes não são mais carregados.

## T17 — Adicionar o lembrete semanal

**What:** Exibir o aviso por horário na página da carteira.
**Where:** `PersonalApp/src/pages/PortfolioPage.tsx`.
**Depends on:** T12.
**Reuses:** Layout da página e API de data/fuso já disponível, sem biblioteca adicional.
**Requirement:** RES-21.
**Done when:**
- [x] Aviso após título e antes dos indicadores, com o texto exato do design.
- [x] Condição usa sexta-feira e intervalo `[23:30,23:40)` em America/Sao_Paulo, independente do fuso do dispositivo.
- [x] Atualizar na abertura, a cada minuto e ao voltar foco; limpar timer/listener ao desmontar.
- [x] Sem consulta ao Flow, bloqueio de botões ou mudança de agendamento.
**Tests:** none — sem testes de interface, simulação de relógio ou screenshots.
**Gate / Verify:** Conferência estática de limites/fuso, efeito e cleanup; compilação em T21.
**Status:** Done — lembrete informativo implementado na página, sem bloqueio nem consulta ao Flow.

## T18 — Adequar o Flow RF ativo ao montante

**What:** Produzir e salvar a definição revisada do Flow RF, por autorização adicional do usuário.
**Where:** Flow `48866893-25eb-fa61-017c-a289868aaa9b`; definição anterior, candidata e salva no armazenamento da sessão.
**Depends on:** T01, T03.
**Reuses:** Flow RF atual, conexões Dataverse/BCB e loops sequenciais.
**Requirement:** RES-03, RES-05, RES-08, RES-09, RES-20.
**Done when:**
- [x] Listar ativos RF com saldo positivo, sem contribuições ou filtro balance_mode.
- [x] Usar saldo/data-base e fatores de T03; preservar termos e custo.
- [x] Gravar saldo/data-base/cursor juntos, com erros explícitos por ativo e sem taxas fictícias.
- [x] Preservar conexões/agendamento; Flow de cotações não alterado.
- [x] Definição de cotações conferida para não escrever quantidade/preço médio.
**Tests:** none — sem disparar Flow ou executar smoke test.
**Gate / Verify:** Conferência estática das fórmulas/referências, validação de gravação da plataforma e releitura do Flow salvo, estado, conexões e agendamento. Histórico sem nova execução.
**Status:** Done — Flow salvo em 22/10/2026 01:53:21 UTC (21/10 no fuso de São Paulo), ativo e sem execução pelo agente. Potência composta por redução de intervalo e séries nativas, autorizada pelo usuário; detalhes em design §6.

## T19 — Limpeza de registros cancelada

**What:** Preservar a decisão revisada de não limpar registros.
**Where:** Inventário e documentação.
**Depends on:** Nenhuma — tarefa original cancelada.
**Reuses:** Contagens somente leitura.
**Requirement:** RES-18, RES-19.
**Done when:**
- [x] Não criar/executar script de limpeza de registros.
- [x] Conferir preservação das contagens no procedimento de schema.
**Tests:** none.
**Gate / Verify:** Contagens antes/depois: ativos 0, posições 0, aportes 3, categorias 5; nenhuma exclusão de registros.
**Status:** Cancelled — substituída pela proibição de limpeza em RES-18 revisado.

## T20 — Remover schema obsoleto autorizado

**What:** Remover somente os campos/estrutura aprovados depois da migração dos consumidores.
**Where:** Dataverse; script pontual e backups no armazenamento da sessão, não conectado ao app/deploy.
**Depends on:** T01, T02, T18.
**Reuses:** Metadados/dependências do inventário e API de schema Dataverse.
**Requirement:** RES-19, RES-20.
**Done when:**
- [x] Usar allowlist dos seis campos do design, verificar dependências e remover somente referências da meta antiga no formulário/view.
- [x] Preservar saldo/data-base/custo/cursor RF, campos usados de posições/categorias e campos de sistema.
- [x] Remover fila antiga somente vazia e sem dependências; sem limpeza de registros.
- [x] Remover campos Money pelo mecanismo suportado, sem excluir colunas-base isoladamente.
- [x] Aplicar somente após migração do Flow e autorização explícita.
**Tests:** none.
**Gate / Verify:** Sintaxe do script, dependências antes/depois, metadados removidos ausentes, campos RF preservados e contagens inalteradas.
**Status:** Done — seis campos e fila vazia removidos; formulário/view publicados sem a meta por ativo. Aportes e categorias preservados.

## T21 — Consolidar os contratos e o build

**What:** Entregar um pacote local compilável e coerente para o corte.
**Where:** Conjunto de alterações T02–T20; documentação diretamente relacionada.
**Depends on:** T17, T15, T16, T18, T20.
**Reuses:** Build/type-check existente e rastreabilidade desta feature.
**Requirement:** RES-01 a RES-21.
**Done when:**
- [x] `npm run build` termina com código zero dentro de PersonalApp.
- [x] Busca estática sem referências aos campos/tabela removidos em código/artefatos gerados e Flow salvo.
- [x] Nenhuma fonte RF continua somando valores dos aportes; código e Flow compartilham janela/fatores.
- [x] Conferir o reminder sem navegador, por leitura dos limites/fuso/cleanup.
- [x] Atualizar README/documentação diretamente afetada e registrar que aceite funcional não foi executado.
- [x] Nenhum teste foi removido para ocultar erro de build; nenhum código/segredo externo foi adicionado.
**Tests:** none — não executar `npm run test`, browser, E2E ou UAT.
**Gate / Verify:** `npm run build`, `git diff --check` e busca estática direcionada. Corrigir apenas problemas causados ou diretamente acoplados à feature.
**Status:** Done — schemas `fcassets` e `fcrfcontributions` regenerados via `pa`; incompatibilidade de argumentos `partitionId` do gerador ajustada ao SDK instalado, sem mudar dependências. Build e diff aprovados; sem suíte, UI ou execução de Flow.

## T22 — Realizar o corte controlado da carteira

**What:** Concluir a adequação do ambiente sem limpeza e entregar o app ao usuário para deploy.
**Where:** Ambiente Dataverse confirmado, dois Flows da carteira e Code App.
**Depends on:** T21.
**Reuses:** Procedimento T20, definição T18, artefatos e autorização de execução.
**Requirement:** RES-18, RES-19, RES-20; integração RES-01 a RES-21.
**Done when:**
- [x] Confirmar ambiente, autorização revisada e fila vazia; nenhum registro excluído.
- [x] Conferir histórico sem execução em andamento; preservar estado/conexões/agendamento do Flow.
- [x] Guardar backup do Flow RF e do schema/formulário/view antes das mudanças.
- [x] Aplicar T18 e retirar referências antigas antes de T20.
- [x] Regenerar schemas/models/services depois da remoção física e obter build aprovado.
- [ ] Publicar o app compilado — responsabilidade do usuário; usar a versão nova antes de cadastrar ativos RF.
- [x] Conferir somente leitura de metadados, contagens e definição salva; sem disparar Flows ou testar interface.
- [x] Atualizar tasks/spec/estado com conclusão técnica e aceite funcional pendente dos usuários.
**Tests:** none.
**Gate / Verify:** Build final zero; leitura pós-publicação de schema/status e contagens em escopo. Não usar sucesso de deploy como prova de aceite funcional.
**Status:** Partial — ambiente e pacote local concluídos; deploy do app e aceite funcional não realizados pelo agente.

## Validação pré-aprovação

### Granularidade

| Tasks | Unidade de entrega | Resultado |
|---|---|---|
| T01 | Um inventário operacional somente leitura | OK |
| T02 | Um bundle gerado de contrato de dados, mantido junto ao schema de origem | OK — artefatos gerados não são tasks manuais separadas |
| T03–T17 | Um arquivo/componente por task; T03/T10 e T12/T17 sequenciados por compartilharem arquivo | OK |
| T18 | Uma definição de Flow preparada | OK |
| T19, T20 | Um script por task | OK |
| T21 | Um gate de integração do pacote, não nova implementação ampla | OK |
| T22 | Um corte operacional indivisível, sem publicar contratos mistos | OK — exceção operacional, não task de codificação multifuncional |

### Dependências — definições versus mapa de execução

Cada linha representa as arestas de entrada da task; “nenhuma” indica início independente. O plano de fases não acrescenta dependências artificiais.

| Task | Depends on na definição | Arestas no mapa | Resultado |
|---|---|---|---|
| T01 | Nenhuma | Nenhuma | OK |
| T02 | T01 | T01 → T02 | OK |
| T03 | T02 | T02 → T03 | OK |
| T04 | T03 | T03 → T04 | OK |
| T05 | T04 | T04 → T05 | OK |
| T06 | T05 | T05 → T06 | OK |
| T07 | T05 | T05 → T07 | OK |
| T08 | T02, T04 | T02, T04 → T08 | OK |
| T09 | Nenhuma | Nenhuma | OK |
| T10 | T03 | T03 → T10 | OK |
| T11 | T10 | T10 → T11 | OK |
| T12 | T04, T06, T07, T08, T09, T11 | T04, T06, T07, T08, T09, T11 → T12 | OK |
| T13 | T03 | T03 → T13 | OK |
| T14 | T02 | T02 → T14 | OK |
| T15 | T13, T14 | T13, T14 → T15 | OK |
| T16 | T13 | T13 → T16 | OK |
| T17 | T12 | T12 → T17 | OK |
| T18 | T01, T03 | T01, T03 → T18 | OK |
| T19 | Nenhuma | Cancelada | OK |
| T20 | T01, T02, T18 | T01, T02, T18 → T20 | OK |
| T21 | T17, T15, T16, T18, T20 | T17, T15, T16, T18, T20 → T21 | OK |
| T22 | T21 | T21 → T22 | OK |

### Política de testes versus tasks

| Tasks/camada | Exigência aplicável nesta feature | Tests definido | Resultado |
|---|---|---|---|
| T01–T02: metadados/contrato | Conferência técnica; sem testes por decisão do usuário | none | OK |
| T03–T05, T10, T13: lógica e serviço | Sem suíte automatizada; build/type-check integrado | none | OK |
| T06–T09, T11–T12, T14–T17: componentes/páginas/hook | Sem testes de interface, navegador ou UAT pelo agente | none | OK |
| T18–T20: Flow/scripts | Revisão estática; sem executar Flow ou exclusão como teste | none | OK |
| T21–T22: integração/corte | Build e conferência operacional; aceite funcional pelos usuários | none | OK |

Não há contagem de testes aprovada ou resultado de testes a reportar. Gate técnico não substitui validação funcional.

## Rastreabilidade

| Requisitos | Tasks |
|---|---|
| RES-01 | T05, T06, T09, T12 |
| RES-02 | T02, T03, T05 |
| RES-03 | T03, T04, T05, T08, T18 |
| RES-04 | T03, T05, T07 |
| RES-05 | T03, T04, T05, T07, T18 |
| RES-06 | T02, T05, T06, T09 |
| RES-07 | T02, T03, T05, T06 |
| RES-08 | T03, T04, T05, T08, T09, T18 |
| RES-09 | T04, T12, T13, T14, T15, T16, T18 |
| RES-10 | T02, T03, T05, T13, T15, T16 |
| RES-11 | T03, T05, T06, T07, T08 |
| RES-12 | T04, T05, T06, T07, T12 |
| RES-13 a RES-16 | T10, T11 |
| RES-17 | T10, T11, T12 |
| RES-18 | T01, T19, T22 |
| RES-19 | T01, T19, T20, T22 |
| RES-20 | T01, T02, T08, T12, T13, T14, T16, T18, T20, T22 |
| RES-21 | T17 |

T21 consolida tecnicamente o conjunto, mas não substitui as tasks de cada requisito.

**Cobertura:** 21/21 requisitos mapeados. Vinte tasks concluídas, T19 cancelada, T22 parcial somente pelo deploy do usuário. Nenhuma tarefa de testes de interface executada.
