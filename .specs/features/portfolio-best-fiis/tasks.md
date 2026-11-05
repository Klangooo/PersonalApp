# Melhores FIIs — Tasks

**Data:** 2026-10-23  
**Estado:** implementação técnica concluída; verificações e ressalvas abaixo. Sem deploy/commit.  
**Referências:** [spec.md](./spec.md) e [context.md](./context.md).  
**Design:** dispensado como documento separado; decisões técnicas mínimas ficam em T1.  
**Progresso:** 8/8 entregas técnicas concluídas. Ressalvas locais de teste/lint resolvidas na correção autorizada em 23/10/2026; não foi executada a suíte global.

## Limites de execução

- Implementação e consultas/alterações necessárias no ambiente autorizadas pelo usuário em 2026-10-23. Deploy e commits não foram solicitados.
- Antes de executar, confirmar ferramentas e permissões: ferramentas locais para código/testes; PersonalAppMCP e CLI do Power Apps para persistência e geração de contratos, conforme capacidades verificadas. Não pressupor suporte a operações ainda não consultadas.
- Skills previstas: `tlc-spec-driven` para condução, `codenavi` para exploração pontual e `ui-ux-pro-max` para interface consistente com o app.
- T2 confirmou o ambiente do app por PAC. O contrato mínimo reutilizou a fonte de configurações; não foi necessário modificar schema.
- Preservar mudanças preexistentes, especialmente na Carteira e em serviços gerados. Reavaliar os arquivos antes de editar.
- Nenhuma tarefa altera Flows, cotações, movimentações financeiras ou o histórico existente.
- Deploy fica fora deste plano. Commits, se autorizados, devem separar entregas verificadas e seguir o padrão do repositório.

## Verificação e ferramentas existentes

Não existe matriz em `.specs/codebase/TESTING.md`. Os comandos abaixo foram conferidos no [package.json](../../../PersonalApp/package.json); são a base deste plano, sem introduzir tooling novo:

| Camada | Verificação na própria task |
|---|---|
| Contrato documentado | Revisão dos invariantes e referências; sem teste de código |
| Schema e serviço gerado | Integração controlada no ambiente autorizado + build |
| Regras puras e acesso a dados | Testes unitários Vitest na própria entrega + build |
| Componentes e integração de página | Build, lint dos arquivos editados e verificação funcional no navegador |
| Aceite final | Reexecução dos testes relevantes e checklist BFII-01 a BFII-08 |

Comandos executados a partir de `PersonalApp`:

```powershell
npm run test -- src/lib/__tests__/best-fiis-helpers.test.ts
npm run test -- src/lib/__tests__/best-fiis-data.test.ts
npm run build
```

Para lint direcionado, usar `npm exec -- eslint` seguido dos caminhos efetivamente editados, sem incluir contratos gerados. Para testes de regressão da carteira, acrescentar os testes relevantes existentes à mesma execução Vitest. Não instalar bibliotecas de teste de UI só para esta entrega: validar interações no navegador e regras em funções testáveis.

## Plano de execução e dependências

As relações abaixo são todas as arestas do plano; ordem de apresentação não acrescenta dependências:

```text
T1 -> T2
T1 -> T3
T2 -> T4
T3 -> T4
T3 -> T5
T3 -> T6
T4 -> T7
T5 -> T7
T6 -> T7
T7 -> T8
```

**Ordem sugerida:** T1, T2, T3, T4, T5, T6, T7, T8.

T2 e T3 são logicamente independentes após T1; T5 e T6 não precisam aguardar T4. Ainda assim, execução sequencial é suficiente e evita coordenação desnecessária. Nenhuma task recebe flag de paralelismo: o ambiente é compartilhado e a segurança de execução paralela de testes não foi estabelecida.

## Tasks

### T1 — Fechar o contrato mínimo de lista mensal

**Estado:** concluída; contrato e evidências em [spec.md](./spec.md#contrato-de-persistência-confirmado--t1t2).  
**Entrega:** contrato de persistência documentado, sem criar arquitetura adicional.  
**Onde:** seção técnica de [spec.md](./spec.md).  
**Depende de:** nenhuma.  
**Reutiliza:** Dataverse, serviços gerados e padrões atuais de identificação/consulta do app.  
**Requisitos:** BFII-02, BFII-03, BFII-08.  
**Ferramentas:** leitura local; consulta somente leitura ao schema via PersonalAppMCP/CLI, se necessária.

**Concluída quando:**
- [x] Identificados ambiente, tabela reutilizável ou necessidade de tabela dedicada, com justificativa curta.
- [x] Definidos nomes reais dos campos, competência mensal, lista de 7 tickers, identificador e limites de tamanho.
- [x] Definida como garantir uma única lista por mês, inclusive contra criação duplicada, usando mecanismos realmente disponíveis.
- [x] Definida gravação integral da lista sem excluir o registro anterior antes de atualizar; evitar sete gravações independentes que possam deixar mês parcial.
- [x] Documentados contrato TypeScript de leitura, validação de dados persistidos e tratamento explícito de duplicatas/dados inválidos, sem defaults silenciosos.
- [x] Confirmado que nenhuma pontuação derivada será persistida e nenhum histórico será excluído.

**Testes:** revisão documental dos invariantes; sem código.  
**Gate:** contrato suficiente para T2/T3, sem capacidades presumidas nem alteração remota.

### T2 — Disponibilizar o contrato Dataverse no Code App

**Estado:** concluída por reutilização do schema e serviço existentes; sem regeneração ou nova fonte.  
**Entrega:** uma integração de persistência utilizável pelo app, seguindo T1.  
**Onde:** schema aprovado no Dataverse; contratos em `PersonalApp/src/generated`; metadados locais gerados e configuração da fonte somente quando necessários. Nomes finais vêm de T1.  
**Depende de:** T1.  
**Reutiliza:** CLI e padrão de geração existentes; não editar contratos manualmente salvo incompatibilidade comprovada e já documentada pelo projeto.  
**Requisitos:** BFII-02, BFII-03, BFII-08.  
**Ferramentas:** PersonalAppMCP/CLI após confirmação do ambiente e autorização.

**Concluída quando:**
- [x] Schema mínimo confirmado conforme T1, preservando tabelas/dados não relacionados; nenhum ajuste necessário.
- [x] Fonte, modelos, serviços e exports existentes reutilizados para consulta/atualização; criação com ID explícito pelo cliente SDK tipado.
- [x] Integração controlada prova criação e leitura de uma lista, atualização do mesmo registro e proteção contra duplicação mensal.
- [x] Teste de atualização inválida não destrói a lista válida anterior; teste preserva registros fora da janela.
- [x] Nenhuma lista fictícia é gravada como input real do usuário; fixture remota removida apenas pelo ID criado pelo teste.
- [x] Build aprovado e diff limitado à integração necessária.

**Testes:** integração controlada da persistência, na própria task.  
**Gate:** evidências das operações e `npm run build`; sem acesso autorizado, registrar bloqueio, não declarar integração verificada.

### T3 — Implementar o módulo de regras de Melhores FIIs

**Estado:** concluída; 26 testes de domínio aprovados.  
**Entrega:** módulo puro de domínio, incluindo validação, janela, ranking e elegibilidade para destaque.  
**Onde:** novos `PersonalApp/src/lib/best-fiis-helpers.ts` e `PersonalApp/src/lib/__tests__/best-fiis-helpers.test.ts`.  
**Depende de:** T1.  
**Reutiliza:** helpers de calendário/ticker compatíveis e `AssetType.FII`, sem duplicar regras existentes.  
**Requisitos:** BFII-02, BFII-03, BFII-04, BFII-05, BFII-06, BFII-07.  
**Ferramentas:** locais; skills `tlc-spec-driven` e `codenavi`.

**Concluída quando:**
- [x] Exportados tipos e funções sem acesso a React, rede ou relógio global obrigatório; mês atual recebido como entrada.
- [x] Validados exatamente 7 tickers, normalização, duplicados, vazios, formato e mês permitido.
- [x] Calculados candidatos, aparições, estados, referência, ranking e pendência do mês atual.
- [x] Todas as sequências de pontuação da especificação estão cobertas por testes parametrizados, incluindo retorno de -1 para 1 e de 0 para 1.
- [x] Testados empates, `1 > 0 > -1 > -2`, ausência anterior à primeira aparição e meses não preenchidos.
- [x] Testados limites de 0, 7, 15 e 28 candidatos, sem linhas fictícias nem mais de 15 posições.
- [x] Testadas edição retroativa, virada de ano, expiração da única aparição e descarte do saldo anterior à janela.
- [x] Regra de destaque testada com tipo FII, quantidade total positiva e pertença ao top 15, inclusive pontuação negativa; indisponibilidade de dados e ausência de listas não geram destaque.

**Testes:** unitários no arquivo indicado, escritos junto com as funções.  
**Gate:** teste Vitest direcionado, lint do módulo/testes e build aprovados.

### T4 — Implementar acesso validado às listas mensais

**Estado:** concluída; 20 testes do adaptador aprovados.  
**Entrega:** módulo de acesso a dados que encapsula leitura e gravação integral por competência.  
**Onde:** novos `PersonalApp/src/lib/best-fiis-data.ts` e `PersonalApp/src/lib/__tests__/best-fiis-data.test.ts`.  
**Depende de:** T2, T3.  
**Reutiliza:** serviço gerado em T2 e validação de T3; padrão de respostas do SDK.  
**Requisitos:** BFII-02, BFII-03, BFII-08.  
**Ferramentas:** locais; serviço gerado, sem novo backend.

**Concluída quando:**
- [x] Consulta limitada à janela devolve listas validadas; histórico permanece intocado.
- [x] Cadastro e edição usam a identidade mensal de T1; não fazem exclusão seguida de reinserção.
- [x] Falhas de consulta, escrita, dados inválidos e competências duplicadas produzem erro explícito; não viram lista vazia ou sucesso.
- [x] Gravação só retorna sucesso com confirmação do serviço; não persiste ranking nem pontos.
- [x] Testes com mock do serviço cobrem consulta válida/vazia, criação, edição, rejeição de input, falhas de leitura/escrita e dados persistidos inválidos/duplicados.

**Testes:** unitários do adaptador com Vitest e mocks do serviço; integração real de contrato já pertence à própria T2.  
**Gate:** testes direcionados de dados e domínio, lint dos arquivos novos e build aprovados.

### T5 — Criar o painel da aba Melhores FIIs

**Estado:** concluída; validação funcional no navegador com serviços simulados.  
**Entrega:** um componente de apresentação com ranking e modal de cadastro/edição mensal, alimentado por props e callbacks tipados.  
**Onde:** novo `PersonalApp/src/components/portfolio/BestFiisPanel.tsx`.  
**Depende de:** T3.  
**Reutiliza:** componentes existentes de formulário, botão, tabela, badges e estado vazio; saídas do domínio T3.  
**Requisitos:** BFII-02, BFII-04, BFII-05, BFII-08.  
**Ferramentas:** locais e navegador; skills `ui-ux-pro-max` e `codenavi`.

**Concluída quando:**
- [x] Seletor mostra somente os quatro meses da janela em modal aberto por botão; formulário permite preencher/corrigir 7 tickers.
- [x] Erros de validação são visíveis; salvar mostra progresso e impede envios repetidos.
- [x] Falha de gravação preserva o input para corrigir/tentar novamente; sucesso recebe confirmação explícita.
- [x] Mostrados mês pendente, referência e até 15 FIIs no ranking com posição, ticker, aparições, pontos e situação.
- [x] Removida a comparação mensal separada; candidatos fora do top 15 não são exibidos na nova aba. A indicação amarela permanece somente na carteira normal.
- [x] Estados vazio, loading e erro/retry são suportados sem confundir erro com ausência de dados.
- [x] Após o redesign, conferidos título/descrição/rótulos acessíveis no diálogo, responsividade sem overflow a 375px e limites de 15 linhas; tema não revalidado nesta alteração.

**Testes:** verificação funcional do componente com props de exemplo no ambiente local, sem gravar dados reais e sem manter rota de demonstração no produto. Verificar no mesmo trabalho antes de concluir T5.  
**Gate:** build, lint do componente e registro dos cenários visuais/funcionais; não transferir a verificação integralmente para T8.

### T6 — Adicionar indicação de FII fora do ranking à lista de ativos

**Estado:** concluída; destaque e preservação das linhas verificados no navegador.  
**Entrega:** suporte visual opcional ao conjunto de ativos elegíveis para destaque.  
**Onde:** [CategoryAssetList.tsx](../../../PersonalApp/src/components/portfolio/CategoryAssetList.tsx).  
**Depende de:** T3.  
**Reutiliza:** linhas e badges existentes; elegibilidade calculada pelo domínio, sem duplicar pontuação no componente.  
**Requisitos:** BFII-06, BFII-08.  
**Ferramentas:** locais e navegador; skill `ui-ux-pro-max`.

**Concluída quando:**
- [x] Prop opcional identifica ativos a destacar; sem a prop, comportamento anterior preservado.
- [x] Linha elegível recebe amarelo e texto **Fora do ranking**, somente na carteira normal.
- [x] Alertas de cotação e botões existentes continuam visíveis; diálogo conferido sem movimentação financeira.
- [x] Verificados estados destacado/não destacado, conjunto vazio, temas e tela estreita, com dados controlados e sem movimentação financeira.

**Testes:** verificação funcional/visual na própria task; testes da elegibilidade já escritos em T3.  
**Gate:** build e lint do componente, evidência visual sem regressão das linhas existentes.

### T7 — Integrar abas, carregamento e sino na página da Carteira

**Estado:** concluída; inclui o hook `PersonalApp/src/hooks/useBestFiis.ts` para isolar carregamento, calendário e proteção contra respostas antigas da página.  
**Entrega:** página conectada ao submódulo, sem criar segunda fonte de dados para posições/ativos.  
**Onde:** [PortfolioPage.tsx](../../../PersonalApp/src/pages/PortfolioPage.tsx).  
**Depende de:** T4, T5, T6.  
**Reutiliza:** padrão de Tabs de [IncomePage.tsx](../../../PersonalApp/src/pages/IncomePage.tsx), acesso de T4, regras de T3 e componentes T5/T6.  
**Requisitos:** BFII-01, BFII-02, BFII-03, BFII-05, BFII-06, BFII-07, BFII-08.  
**Ferramentas:** locais e navegador; skills `codenavi` e `ui-ux-pro-max`.

**Concluída quando:**
- [x] Abas **Carteira** (padrão) e **Melhores FIIs** funcionam com teclado; ações atuais da carteira permanecem no contexto apropriado.
- [x] Listas são carregadas mesmo sem abrir a nova aba, para permitir sino e destaque na carteira normal.
- [x] Estados de erro/loading do submódulo não bloqueiam a carteira nem geram sinalização com dados incompletos.
- [x] Save confirmado atualiza dados/ranking; edição de mês anterior não remove sino se mês atual estiver pendente.
- [x] Sino vermelho acessível aparece somente após leitura bem-sucedida confirmar pendência; abrir a aba não o dispensa.
- [x] Janela, referência e sino atualizam na virada mensal com tela aberta e ao retornar foco; timers/listeners são limpos.
- [x] Usadas posições já carregadas para somar quantidade por ativo e determinar FIIs possuídos; não usar valor de mercado como teste de posse.
- [x] Ranking/destaque derivados dos dados atuais; consultas protegidas por geração e cleanup para não sobrescrever a janela nova.
- [x] Verificados no navegador reload, falhas de leitura/escrita, retry e input preservado; envios duplicados protegidos por lock síncrono e botão desabilitado.

**Testes:** integração funcional no navegador na própria task; testes unitários direcionados T3/T4 e regressões pertinentes da carteira.  
**Gate:** build, lint da página e testes direcionados aprovados, sem falhas novas atribuíveis à entrega; operações financeiras reais não são executadas para validar botões.

### T8 — Consolidar aceite e documentação operacional

**Estado:** concluída com ressalvas de baseline e limites de validação descritos abaixo.  
**Entrega:** checklist de aceite preenchido e orientação mínima de uso/publicação.  
**Onde:** evidências neste documento e atualização diretamente relacionada no [README.md](../../../PersonalApp/README.md).  
**Depende de:** T7.  
**Reutiliza:** critérios BFII-01 a BFII-08 e verificações das tasks anteriores.  
**Requisitos:** BFII-01 a BFII-08.  
**Ferramentas:** locais e navegador; skill `tlc-spec-driven`.

**Concluída quando:**
- [x] Cenário inicial contém somente outubro/2026: 7 novos, 1 ponto cada, sem obrigar meses anteriores.
- [x] Cenário de quatro meses comprova pontuação positiva, zero, negativa e reinício em 1, além do limite de top 15.
- [x] Confirmadas virada mensal/anual, pendência sem penalidade, edição retroativa e preservação de registros fora da janela.
- [x] Confirmados sino, indicação amarela somente na carteira, ausência de falsos avisos em erro/loading e acessibilidade básica.
- [x] KPIs/listas/diálogo conferidos com fixtures; código de cotações e Flows não alterado, sem execução financeira.
- [x] Reexecutados testes relevantes e build final; resultados, limitações e pendências registrados sem declarar validação não realizada.
- [x] README descreve preenchimento, pontuação, janela e pré-requisito de schema/fonte para publicação.
- [x] Estados das tasks e rastreabilidade atualizados; deploy não executado implicitamente.

**Testes:** aceite integrado e regressão direcionada; não substitui testes nas tasks que criam código.  
**Gate:** checklist completo, evidências e testes/build aprovados. Se o navegador ou ambiente autorizado não estiver disponível, registrar aceite parcial/bloqueado.

## Validação pré-execução

### Granularidade

| Task | Entrega atômica | Resultado |
|---|---|---|
| T1 | Contrato documentado | OK |
| T2 | Integração de schema/contratos gerados, uma unidade inseparável | OK |
| T3 | Módulo puro de domínio com testes co-localizados na entrega | OK |
| T4 | Adaptador de persistência com testes co-localizados na entrega | OK |
| T5 | Um componente de painel | OK |
| T6 | Um componente existente com prop visual opcional | OK |
| T7 | Uma página integradora | OK |
| T8 | Aceite e documentação da entrega | OK |

### Dependências: definição versus plano

| Task | Depende de na definição | Entradas no plano | Resultado |
|---|---|---|---|
| T1 | Nenhuma | Nenhuma | OK |
| T2 | T1 | T1 | OK |
| T3 | T1 | T1 | OK |
| T4 | T2, T3 | T2, T3 | OK |
| T5 | T3 | T3 | OK |
| T6 | T3 | T3 | OK |
| T7 | T4, T5, T6 | T4, T5, T6 | OK |
| T8 | T7 | T7 | OK |

### Co-localização da verificação

| Task | Camada | Verificação exigida neste plano | Prevista na própria task | Resultado |
|---|---|---|---|---|
| T1 | Contrato | Revisão documental | Sim | OK |
| T2 | Schema/SDK | Integração controlada + build | Sim | OK |
| T3 | Domínio | Vitest + lint + build | Sim | OK |
| T4 | Dados | Vitest com mocks + lint + build | Sim | OK |
| T5 | UI | Funcional/visual + lint + build | Sim | OK |
| T6 | UI | Funcional/visual + lint + build | Sim | OK |
| T7 | Página | Integração funcional + regressão direcionada + lint + build | Sim | OK |
| T8 | Aceite | Reexecução direcionada + checklist + build | Sim | OK |

Essas tabelas validam o planejamento. Os resultados de execução estão registrados a seguir.

## Rastreabilidade

| Requisito | Tasks responsáveis |
|---|---|
| BFII-01 — Abas | T7, T8 |
| BFII-02 — Input e edição mensal | T1, T2, T3, T4, T5, T7, T8 |
| BFII-03 — Janela e histórico | T1, T2, T3, T4, T7, T8 |
| BFII-04 — Situação no ranking sem comparação separada | T3, T5, T8 |
| BFII-05 — Ranking | T3, T5, T7, T8 |
| BFII-06 — Destaque | T3, T6, T7, T8 |
| BFII-07 — Sino | T3, T7, T8 |
| BFII-08 — Falhas e preservação | T1, T2, T4, T5, T6, T7, T8 |

**Cobertura:** 8/8 requisitos mapeados e implementados; verificação técnica concluída nos limites abaixo.

## Resultados de execução — 2026-10-23

### Decisões e ajustes do plano

- T1/T2 reutilizaram `cr6ca_appsetting`, `fcappsettings` e o SDK existente em vez de introduzir tabela ou gerar novos contratos. Limites remotos confirmados: chave 1000 e valor memo 8000 caracteres; sete tickers ocupam 64 caracteres JSON.
- ID mensal UUIDv8 com namespace reservado garante conflito de chave primária em criações concorrentes. Edição segue o CRUD atual (última gravação vence); não introduz versionamento nem merge automático.
- T7 ganhou um hook pequeno para separar I/O/calendário do JSX e impedir que respostas antigas sobrescrevam a janela nova. Ele atualiza a competência a cada 30 segundos e ao ganhar foco.
- Painel permanece montado durante troca de abas para preservar o formulário. Seleção de outro mês inicia o formulário daquela competência; inputs não salvos não alteram o ranking.
- MCP de dados retornou OAuth HTTP 401; PAC confirmou o ambiente e API autenticada silenciosamente pelo CLI validou metadados/CRUD, sem expor ou salvar tokens.
- Nenhuma mudança de schema, dependência, Flow, dado financeiro, deploy ou commit.

### Gates automatizados

| Verificação | Resultado |
|---|---|
| RED dos testes de domínio | Confirmado antes do módulo existir |
| RED dos testes de persistência | Confirmado antes do módulo existir |
| Vitest da feature (domínio + persistência) | 46/46 aprovados (26 + 20) |
| Build final (`tsc -b && vite build`) | Aprovado; aviso de tamanho de bundle existente |
| Lint de domínio, dados, testes, hook, painel e lista de ativos | Aprovado |
| Regressão com testes da carteira | 69/69 aprovados após correção autorizada da expectativa do teste de redistribuição |
| Lint da página Carteira | Aprovado após remoção autorizada do parâmetro `_cats` não utilizado |

Na implementação inicial, as duas falhas preexistentes foram preservadas. Após autorização específica do usuário, a expectativa inconsistente do teste foi corrigida e o parâmetro não utilizado foi removido. Os 69 testes direcionados e lint da página, modal e teste estão aprovados; isso não equivale a executar a suíte global.

### Correção posterior autorizada — redistribuição com aporte zero

- O algoritmo já aceitava aporte zero; o modal iniciava vazio e, por isso, o botão exigia uma digitação. Agora inicia/reabre com `0`, explica o uso sem novo aporte e mantém validação de entrada vazia/negativa.
- Teste de centavos preserva as sugestões esperadas e verifica separadamente resgate de R$ 0,02, aplicação de R$ 0,02, saldo líquido zero e total projetado de R$ 1,00. Não houve mudança no algoritmo nem enfraquecimento das verificações das sugestões.
- Navegador com fixtures confirmou: carteira de R$ 10.000 nas categorias 70%/30%, metas 50%/50%, aporte zero gera resgate/aplicação de R$ 2.000; aporte de R$ 100 projeta R$ 10.100. Campo vazio/negativo bloqueia o cálculo; reabertura restaura zero.
- Sem Dataverse, Flows ou movimentações financeiras reais nesta correção.

### Integração Dataverse real — T2

- Organização confirmada: `orgde3ea0eb.crm4.dynamics.com`, ambiente `48fe6f65-19de-eb89-ae65-f3045614b74e`.
- PAC consultou o namespace `best_fiis_%`: vazio antes da implementação.
- API Web Dataverse validou criação com ID explícito, leitura, edição no mesmo ID, rejeição de criação duplicada e rejeição de valor de 8001 caracteres sem substituir o valor salvo.
- Fixture isolada `5bdcbd61-4fed-40aa-8502-4f8d0e87573a` removida em cleanup por ID. Nenhuma seleção mensal real criada.
- Não foi testada uma gravação pelo transporte do Code App hospedado: o app não foi publicado. SDK validado por tipagem/build e mocks; contrato remoto validado separadamente.

### Verificação funcional — T5/T6/T7/T8

Executada no navegador integrado com app local, serviços interceptados somente no navegador, listas simuladas e relógio controlado. Nenhum mock foi incluído no código de produção.

| Requisito | Evidência funcional |
|---|---|
| BFII-01 | Carteira padrão, troca por clique/teclado e input mantido ao voltar à aba |
| BFII-02 | Validação de campos vazios/duplicados; gravação, edição no mesmo mês e recuperação após reload; erro de escrita preserva input |
| BFII-03 | Virada para novembro com tela aberta; virada anual para janeiro/2027 e expiração em fevereiro; quatro registros históricos preservados |
| BFII-04 | Redesign validado em harness local: 15 itens no ranking, candidato 16 não exibido, sem seção de comparação; situação/aparições/pontos visíveis no ranking. |
| BFII-05 | Outubro sozinho gerou sete posições; cenário de quatro meses mostrou 4 pontos, retorno para 1 com duas aparições, zero e pontuação negativa |
| BFII-06 | Apenas FII com posição positiva fora do ranking recebeu aviso; posição zerada e FII dentro do ranking não; sem listas/erro não houve falsos destaques |
| BFII-07 | Sino sumiu somente ao salvar mês atual; reapareceu na virada; edição do mês anterior manteve a pendência atual |
| BFII-08 | Erro de leitura explícito, carteira utilizável, destaque e sino suspensos em erro; retry recuperou listas; erro de escrita não atualizou ranking/sino |

- Conferidos temas claro/escuro e painel a 375px/1440px, sem overflow horizontal do documento; tabelas mantêm rolagem própria.
- KPIs e lista de posições renderizaram valores esperados das fixtures; diálogo Novo Ativo abriu e fechou sem salvar.
- Não foram executadas compras, vendas, resgates, atualização de cotações ou Flows para verificar botões.
- Verificação do transporte real do app publicado e aceite com dados reais ficam para após publicação; não confundir UI com fixtures com homologação financeira.

### Verificação do redesign solicitado — 2026-10-26

- 46 testes direcionados de domínio/dados passaram; ESLint direcionado e build/type-check passaram.
- Harness visual temporário com props simuladas, removido após o teste: botão abriu diálogo acessível, seletor apresentou apenas quatro meses, sete campos apareceram, rascunho sobreviveu ao fechar/reabrir, salvar fechou o diálogo e exibiu confirmação.
- Com 16 candidatos simulados, somente as 15 linhas do ranking foram renderizadas; o candidato fora do top 15 não apareceu nem houve seção comparativa.
- Em viewport de 375px, `documentWidth` permaneceu igual à largura do viewport.
- O app completo local ficou aguardando a leitura dos conectores Dataverse; portanto, este teste não executou gravação real nem substitui aceite no host Power Apps.

### Correção da convenção de ticker — 2026-10-26

- Canonicalizado o identificador de cada FII como `ABCD11.SA`, aceitando também entradas/registros legados `ABCD11` e completando o sufixo ao validar ou persistir.
- A comparação com ativos já cadastrados sem sufixo permanece equivalente, sem alterar os dados da carteira.
- 49 testes direcionados de domínio/persistência passaram; ESLint direcionado e build/type-check aprovados.

### Correção de edição/remover seleção mensal — 2026-10-26

- A gravação permite a lista completa de sete tickers ou a remoção da seleção quando os sete campos estão vazios; entradas parciais são rejeitadas antes de qualquer chamada de persistência.
- A remoção atualiza o estado em memória para recalcular ranking e sino, e verifica a ausência da configuração após a exclusão.
- 52 testes direcionados de domínio/persistência passaram; ESLint direcionado e build/type-check aprovados. Os testes cobrem remoção, seleção vazia sem registro, bloqueio parcial antes de rede e demais comportamentos de gravação.

### Pendências fora da implementação

- Publicar o app quando autorizado e confirmar leitura/gravação pelo SDK no host Power Apps.
- Falhas locais de baseline corrigidas com autorização posterior do usuário; sem pendência desses dois itens.
- Commit não realizado; mudanças preexistentes do usuário preservadas.

## Extensão BFII-09 — Redistribuição categoria → ativo (2026-11-04)

**Decisão final:** manter uma única simulação e a meta configurada da categoria FIIs; a meta individual dos fundos segue pesos `N..1` no ranking. Substitui a proposta de manter fixo o saldo atual em FIIs.

### T9 — Calcular metas individuais de FIIs e integrar ao modal

**Estado:** concluída localmente e publicada em 2026-11-04; aceite autenticado no host pendente.
**Requisito:** BFII-09.
**Reutiliza:** `suggestRedistribution`, `AssetRow`, ranking da janela e normalização `.SA`.
**Arquivos:** `ranked-redistribution.ts`, seu teste, `RedistributionModal.tsx` e `PortfolioPage.tsx`.
**Dependências:** ranking T3, integração da Carteira T7.

- [x] Meta configurada da categoria respeitada; pesos decrescentes, FIIs novos elegíveis e venda integral fora do ranking.
- [x] Meta individual em centavos pelo maior resto; totais incluem operações individuais sem repetir a categoria.
- [x] Sem ranking/cotação/configuração coerente, suspender FIIs e avisar sobre simulação parcial; ranking anterior disponível mantém referência explícita.
- [x] Resultado deriva dos dados/ranking atuais, sem guardar uma sugestão obsoleta no estado do modal.
- [x] 71 testes direcionados de ranking/redistribuição passaram; ESLint direcionado e build/type-check aprovados.
- [x] Verificação funcional DOM em harness temporário: sete ranqueados + venda integral de ativo fora do ranking; sem aporte, aplicar/resgatar R$ 250; aporte R$ 200, aplicar R$ 450/resgatar R$ 250 e meta FII R$ 300. Categoria FIIs não apareceu também como movimento agregado.
- [x] Ao tornar o ranking indisponível com resultado aberto, desapareceram linhas de FIIs e total projetado; aviso de simulação parcial exibido. Aporte negativo bloqueado, reabertura voltou a zero sem resultado.
- [x] Documento a 375px permaneceu com largura 375px; diálogo ficou dentro do viewport, tabelas com rolagem própria.

**Consulta remota:** MCP leu categoria FIIS com meta 25% e os vínculos de 19 ativos FII ativos à mesma categoria; sem novas tabelas, Flows ou alterações em dados financeiros.

**Limitação da validação:** captura visual da superfície integrada indisponível; testes de interação do harness usaram eventos DOM porque cliques aguardavam estabilidade. Não alegar smoke visual do app publicado. Harness removido e servidor temporário encerrado.

**Avisos de build:** Browserslist desatualizado e chunk maior que 500 KB; não foi introduzida atualização de dependências para esses avisos.

### Publicação — 2026-11-04

- Usuário confirmou publicar todo o código atual do projeto, incluindo alterações de despesas/estabelecimentos presentes no worktree.
- Build executado novamente e aprovado; entrada `dist/index.html` conferida.
- `npx power-apps push` confirmou `App pushed successfully` no ambiente `48fe6f65-19de-eb89-ae65-f3045614b74e`, app `16517052-9248-4e2a-a08f-a21a60efdb33`.
- [Abrir PersonalApp](https://apps.powerapps.com/play/e/48fe6f65-19de-eb89-ae65-f3045614b74e/app/16517052-9248-4e2a-a08f-a21a60efdb33).
- O processo herdou `NODE_TLS_REJECT_UNAUTHORIZED=0` e emitiu aviso de validação TLS desabilitada; não foi alterada essa configuração nesta execução.
- CLI confirmou publicação; smoke autenticado da versão publicada não executado. Nenhuma operação financeira ou commit realizado.
