# Tasks — Estabelecimentos e categorização de despesas

**Data:** 2026-10-30.  
**Status:** Versão compatível implementada, validada localmente e publicada em 2026-10-30; smoke autenticado e contração pendentes.  
**Contrato:** [spec.md](spec.md). **Design aprovado para planejamento:** [design.md](design.md). **Decisões:** [context.md](context.md).

O usuário posteriormente autorizou a implementação e expansão aditiva no ambiente atual, confirmando backup recuperável e as ferramentas propostas. Essa autorização não inclui deploy, commits, exclusão física de Notas nem limpeza remota de templates. Nomes novos de schema foram confirmados na execução.

## Progresso de execução

| Tarefa | Estado real |
|---|---|
| T01 | Parcial: metadados, permissões e baseline conferidos; inventário externo de clientes/flows e prova campo a campo anterior à expansão pendentes |
| T02 | Confirmação de backup recuperável fornecida pelo usuário; restauração, localização e retenção não auditadas pelo agente |
| T03 | Expansão aplicada; chave ativa, CRUD/lookup/Restrict validados e fixtures removidas. Contagem/soma preservadas; ressalva do hash inicial em T01 |
| T04–T06 | Concluídas: contratos reais, motor e adaptador paginado; testes/build/lint direcionados aprovados |
| T07 | Concluída localmente: sessões, cache compartilhado, revisões e proteção manual; Vitest da sessão em merchant-data e validação React no navegador |
| T08 | Concluída: parser legado/novo com 23 testes; ambos os formatos exercitados na prévia |
| T09/T12 | Concluídas localmente: formulário, séries, edição/limpeza, conflitos, retry e foco validados; categoria revalidada antes de salvar |
| T10/T11 | Concluídas: Estabelecimento/Descrição na lista e rótulo do Dashboard verificados em desktop/mobile |
| T13 | Concluída localmente: preparação bloqueante, conflitos, recálculo seletivo, revisão/override e importação com fixtures; troca de arquivo e erro/retry validados |
| T14/T15 | Concluídas: CRUD, erros/retry, padrões inválidos e exclusão protegida em Configurações; build/lint e navegador aprovados |
| T16 | Concluída: menu/página/formulário removidos e rota antiga redirecionada; contratos/fontes gerados legados preservados, sem consumo funcional nem alteração remota |
| T17 | Concluída: documentação com uso, limites, schema confirmado, links conferidos e publicação em etapas |
| T18 | Concluída localmente com ressalvas: 251 testes e build aprovados; lint direcionado limpo e lint global com falhas preexistentes; publicação/contração não aceitas |
| T19 | Parcial: deploy autorizado e confirmado pelo CLI em 2026-10-30; smoke autenticado e retirada comprovada dos clientes antigos pendentes |
| T20–T22 | Bloqueadas: contração não autorizada e dependente dos gates restantes de T19 |

As checklists originais abaixo são critérios de aceite do plano; o estado real e as ressalvas de cada entrega estão nesta tabela e no registro de execução, não uma declaração de conclusão dos 22 gates.

## Regras de execução e gates

- Preservar alterações já existentes na worktree; não atribuir sua autoria a esta feature.
- Não usar fuzzy matching: somente nome normalizado exato e guarda-chuva.
- Padrão válido: zero consultas históricas para categorização. CSV misto: uma leitura lógica paginada compartilhada, não uma por linha.
- Nunca remover tabela/registros/vínculos remotos de templates nem Notas de outras entidades.
- T01 precisa de acesso remoto de leitura. Falha de autenticação bloqueia schema e exclusão, mas não impede lógica pura independente.
- T02/T03 e T19–T22 exigem autorização de execução remota apropriada ao alcance. T20 tem gate destrutivo específico; não inferir autorização da criação deste plano.
- Trabalhar sequencialmente por padrão, respeitando dependências. Na execução foram isolados motor/parser e componentes em agentes com arquivos exclusivos; geração/build e integração permaneceram coordenados na mesma worktree.
- Cada tarefa de código inclui seus testes na mesma entrega. A aceitação integrada posterior não substitui testes locais.
- Não há `.specs/codebase/TESTING.md`; este é um projeto existente. A matriz abaixo deriva do Design e dos comandos já existentes, sem criar infraestrutura nova.
- Não inventar contagens de testes executados. Ao iniciar implementação, registrar baseline e, em cada tarefa, total aprovado e novos casos; nenhum teste anterior pode ser removido/ignorado para passar.
- Antes da execução, confirmar ferramentas disponíveis com o usuário: proposta é `tlc-spec-driven` para coordenação, `codenavi` para navegação, `ui-ux-pro-max` para UI, ferramentas locais para código/testes, navegador para fixtures e MCP Dataverse ou CLI autenticado para operações remotas. Não expor credenciais nem desabilitar TLS para viabilizar gates.
- Commits não são automáticos neste plano. Se posteriormente autorizados, preferir uma unidade coerente por tarefa, sem incluir alterações alheias.

### Comandos e evidências

Executar comandos de app em `PersonalApp\`:

| Gate | Critério |
|---|---|
| U | `npm run test -- <arquivos-de-teste-da-tarefa>`; todos os casos selecionados aprovados, incluindo os cenários obrigatórios da tarefa. |
| B | `npm run build`; TypeScript e bundle aprovados. |
| L | `npx eslint <arquivos-criados-ou-alterados>`; zero erro introduzido. Lint completo na aceitação. |
| V | Navegador com serviços simulados; evidência de cenários/IDs/ações, desktop e mobile quando aplicável. Não depende de React Testing Library, ausente do projeto. |
| R | Conferência autenticada do schema/dados, com ambiente e escopo confirmados; fixtures isoladas apenas se autorizadas, removidas por ID. |
| D | Links locais, IDs de requisitos, dependências acíclicas e consistência documental. |

Baseline inicial: capturar `npm run test`, `npm run build` e `npm run lint` uma vez antes do primeiro código, registrando falhas preexistentes separadamente. Depois usar seletores direcionados; suíte completa volta em T18 por ser o gate de integração desta mudança transversal.

### Matriz de cobertura usada neste plano

| Camada | Teste obrigatório na própria tarefa | Gate |
|---|---|---|
| Regras puras/parser | Unitário Vitest | U + B + L |
| Adaptador/coordenação assíncrona | Unitário/integração Vitest com serviços simulados; V para ciclo React | U + B + L, V quando hook |
| Componente/página/rota | Integração visual com serviços simulados; unitário se extrair regra nova | V + B + L |
| Schema/contratos | Metadados e round-trip isolado autorizado; build após geração | R, B quando gerado |
| Documentação | Sem teste funcional; verificar links/contrato | D |
| Implantação/exclusão | Smoke remoto, invariantes e evidência de gates | R + B/V conforme tarefa |

## Plano de execução — mapa de dependências

O mapa abaixo é uma lista de adjacência, sem arestas implícitas por ordem de apresentação. O símbolo `—` indica raiz independente; todas as demais entradas são predecessores diretos obrigatórios.

```text
T01 <- —
T02 <- T01
T03 <- T02
T04 <- T03
T05 <- —
T06 <- T04, T05
T07 <- T06
T08 <- —
T09 <- T04, T07
T10 <- T04
T11 <- —
T12 <- T07
T13 <- T08, T09, T12
T14 <- T06
T15 <- T14
T16 <- —
T17 <- T09, T10, T11, T13, T15, T16
T18 <- T17
T19 <- T18
T20 <- T19
T21 <- T20
T22 <- T21
```

Fases orientativas, não dependências extras:

1. Preflight/expansão: T01–T04; lógica independente: T05, T08, T11 e T16.
2. Consulta/UI: T06–T15, respeitando o mapa.
3. Documentação e aceitação: T17–T18.
4. Publicação compatível e contração segura: T19–T22.

## Tarefas

### T01 — Verificar schema, dependências e invariantes existentes

**What:** produzir inventário de preflight de leitura, com nomes reais e condições para migração.  
**Where:** metadados Dataverse e evidência restrita de execução; atualizar decisões técnicas no Design quando confirmadas.  
**Depends on:** —  
**Reuses:** Design §3 e §9/M0; serviços/modelos locais como pistas, não prova remota.  
**Requirement:** EXP-MER-01, 04, 18, 19.  
**Tools:** MCP Dataverse de leitura ou CLI autenticado; `tlc-spec-driven`.

**Done when:**
- [ ] Ambiente, permissões, publisher, nomes lógicos, limites, campos/relacionamentos propostos confirmados, sem criação ou exclusão.
- [ ] Inventariadas dependências de Notas de despesas, clientes antigos, registros sem nome e referências a templates.
- [ ] Baseline de IDs/contagens/dados financeiros e nomes disponível em armazenamento protegido, sem conteúdo financeiro no Git.
- [ ] Autenticação/dependências não resolvidas registradas como bloqueio, nunca como verificação concluída.

**Tests:** metadados/invariantes, sem mutação. **Gate:** R + D. **Status:** partial (inventário externo e hash anterior).

### T02 — Preparar recuperação antes de alterar schema

**What:** obter backup recuperável e plano de restauração confirmado.  
**Where:** mecanismo de backup autorizado do ambiente e evidência restrita.  
**Depends on:** T01  
**Reuses:** Design §9/M1 e Recuperação.  
**Requirement:** EXP-MER-01, 04.  
**Tools:** ferramenta administrativa autorizada disponível na execução; `tlc-spec-driven`.

**Done when:**
- [ ] Backup inclui dados/schema relevantes, especialmente Notas; integridade e capacidade de recuperação verificadas.
- [ ] Documentados localização protegida, responsável, retenção e limites reais da restauração, sem segredos ou dados no repositório.
- [ ] Plano considera escritas posteriores; não confunde recriar coluna vazia com recuperar conteúdo.

**Tests:** conferência de backup/restauração em contexto seguro autorizado. **Gate:** R. **Status:** partial (confirmação do usuário; restauração não auditada).

### T03 — Aplicar migração expansiva sem regravar despesas

**What:** disponibilizar schema aditivo para a feature, ainda preservando Notas.  
**Where:** coluna Descrição de despesas, rótulo Estabelecimento e tabela própria do dicionário.  
**Depends on:** T02  
**Reuses:** nomes reais de T01; Design §3.  
**Requirement:** EXP-MER-01, 18, 19.  
**Tools:** MCP/CLI de schema autorizado; `tlc-spec-driven`.

**Done when:**
- [ ] Nova Descrição opcional vazia, `cr6ca_name` preservado com novo rótulo, tabela/Choice/lookup do dicionário criados.
- [ ] Chave alternativa composta ativa; lookup não permite exclusão física em cascata e protege categoria referenciada.
- [ ] Permissões CRUD confirmadas; fixture isolada verifica duplicata e exclusão protegida, depois é removida por ID.
- [ ] Contagens/nomes/finanças iguais ao baseline; nenhum backfill, exclusão de Notas ou limpeza de templates.

**Tests:** integração de schema com fixtures autorizadas e invariantes. **Gate:** R. **Status:** implemented (round-trip aprovado; ressalva do baseline em T01).

### T04 — Gerar contratos do schema expansivo

**What:** conectar a nova tabela e regenerar contratos tipados do app.  
**Where:** `src\generated\`, metadados de fontes e manifesto local pertinente.  
**Depends on:** T03  
**Reuses:** CLI do projeto e assinaturas compatíveis com SDK instalado; Design §2 e §9/M1.  
**Requirement:** EXP-MER-01, 18.  
**Tools:** CLI autenticado, ferramentas locais; `codenavi`.

**Done when:**
- [ ] Modelo de despesas contém a nova Descrição e modelo/serviço do dicionário correspondem ao schema real.
- [ ] Fonte e exports gerados consistentes, sem nomes de navegação inventados nem tipos `any` novos para contornar contratos.
- [ ] Build aprovado; Notas pode existir no contrato durante expansão, sem exigir sua exclusão nesta tarefa.

**Tests:** conferência de contratos e compilação. **Gate:** R + B. **Status:** done.

### T05 — Implementar motor puro de reconhecimento e resolução

**What:** criar regras compartilhadas sem React ou I/O.  
**Where:** `src\lib\merchant-categorization.ts` e `src\lib\__tests__\merchant-categorization.test.ts`.  
**Depends on:** —  
**Reuses:** contratos/matriz do Design §3.3–§5; padrão Vitest dos helpers existentes.  
**Requirement:** EXP-MER-07, 08, 09, 10.  
**Tools:** ferramentas locais; `codenavi`.

**Done when:**
- [ ] Normalização exata e de prefixo são distintas, determinísticas e não alteram texto original.
- [ ] Prefixo mais longo prevalece; prefixo sem padrão não herda padrão exato/mais curto.
- [ ] Categorias inválidas ignoradas com aviso; zero/uma/múltiplas categorias geram ausência/resolução/conflito sem frequência.
- [ ] Todos os 13 exemplos da matriz do Design cobertos, mais nome vazio, categoria inválida e contagens repetidas; erros de escrita não correspondem.

**Tests:** unitário na própria tarefa. **Gate:** U (`src/lib/__tests__/merchant-categorization.test.ts`) + B + L. **Status:** done.

### T06 — Implementar adaptador de dados e leitura paginada

**What:** criar a fronteira tipada de persistência/leitura da categorização.  
**Where:** `src\lib\merchant-data.ts` e `src\lib\__tests__\merchant-data.test.ts`.  
**Depends on:** T04, T05  
**Reuses:** serviços gerados, padrão explícito de erro de `best-fiis-data.ts`, `skipToken` do SDK.  
**Requirement:** EXP-MER-09, 10, 18, 19.  
**Tools:** ferramentas locais; `codenavi`; remoto apenas para round-trip isolado autorizado.

**Done when:**
- [ ] CRUD por GUID, validação de chaves/referências e erro de duplicata explícito.
- [ ] Dicionário/categorias/histórico consomem todas as páginas; histórico usa apenas ID/nome/categoria, sem filtro mensal.
- [ ] Padrão válido não dispara histórico; ausência de padrão permite leitura posterior, nunca paralela antecipada.
- [ ] Testes cobrem duas páginas, conflito só na última, token repetido, erro na segunda página, resposta inválida, duplicata e falha de escrita/releitura; nenhum resultado parcial aceito.

**Tests:** unitário/integração Vitest com serviços simulados, na própria tarefa. **Gate:** U (`src/lib/__tests__/merchant-data.test.ts`) + B + L. **Status:** done.

### T07 — Coordenar sessões de busca e proteção de escolhas manuais

**What:** criar o hook compartilhado de categorização lazy e invalidação assíncrona.  
**Where:** `src\hooks\useMerchantCategorization.ts`; teste Vitest da coordenação e fixture de navegador para o ciclo React.  
**Depends on:** T06  
**Reuses:** motor/adaptador T05–T06, Design §5–§6; estado/effects dos hooks existentes.  
**Requirement:** EXP-MER-09, 11, 12, 13, 14, 17.  
**Tools:** ferramentas locais e navegador; `codenavi`.

**Done when:**
- [ ] Sessão/revisões distinguem seleção vazia, automática e manual; respostas obsoletas descartadas.
- [ ] Uma Promise histórica por sessão quando necessária; falha permite retry; reabrir recarrega dados atuais.
- [ ] Salvar padrão confirma/recarrega dicionário antes de recálculo; nenhuma linha manual sobrescrita.
- [ ] Testar zero histórico com padrão, leitura compartilhada de várias linhas, troca de nome, fechamento/reabertura, escolha manual durante busca e falha/retry, sem instalar framework de hooks.

**Tests:** integração Vitest da sessão em `merchant-data.test.ts` e V do hook montado; não foi criado framework/arquivo artificial de hooks. **Gate:** U + V + B + L. **Status:** done-local.

### T08 — Separar campos e suportar CSV legado/novo com segurança

**What:** atualizar o contrato/tokenização do parser CSV para os dois campos.  
**Where:** `src\lib\csv-import.ts`, `src\lib\__tests__\csv-import.test.ts` e adaptação mecânica dos consumidores do tipo em `ImportExpensesDialog.tsx`.  
**Depends on:** —  
**Reuses:** parser financeiro/datas/parcelas existente; Design §8.  
**Requirement:** EXP-MER-05.  
**Tools:** ferramentas locais; `codenavi`.

**Done when:**
- [ ] `merchantName` substitui o sentido antigo de `description`; novo `description` vazio ou quinta coluna.
- [ ] Importador continua compilando e gravando estabelecimento corretamente após a troca de contrato, mesmo antes de T13.
- [ ] Testes incluem 4/5 colunas, cabeçalho, BOM, negativos/zero, parcelas, `;` entre aspas, `""`, quebra entre aspas, aspas não fechadas e quantidade inválida de colunas.
- [ ] Nenhum texto é truncado silenciosamente; preservar comportamento financeiro não relacionado.

**Tests:** unitário co-localizado e smoke da compatibilidade do consumidor. **Gate:** U (`src/lib/__tests__/csv-import.test.ts`) + B + L + V do legado. **Status:** done.

### T09 — Adaptar formulário de despesas e lupa

**What:** entregar formulário com campos separados, busca sob demanda e payloads consistentes.  
**Where:** `src\components\expenses\ExpenseFormDialog.tsx` e testes de regras de payload caso extraídas.  
**Depends on:** T04, T07  
**Reuses:** formulário existente, hook T07, helpers de ocorrências.  
**Requirement:** EXP-MER-01, 02, 03, 04, 13, 14.  
**Tools:** ferramentas locais/navegador; `ui-ux-pro-max`, `codenavi`.

**Done when:**
- [ ] Estabelecimento primeiro/focado/obrigatório; Descrição opcional, limpável por gravação explícita; Notas sem campo/escrita/propagação.
- [ ] Lupa não busca ao digitar/blur; único resultado preenche, ausência/conflito fica null; seleção manual sempre possível.
- [ ] Nome alterado limpa só seleção automática; escolha durante busca não é sobrescrita; erro não equivale a desconhecido.
- [ ] Novas séries copiam ambos os campos/categoria, edição preserva propagação anterior apenas de valor; categoria obrigatória para salvar.
- [ ] Fluxos de criar/editar/limpar descrição/fixa/parcelada/falha validados por V com serviços simulados; foco, teclado e nomes acessíveis conferidos.

**Tests:** integração visual na própria tarefa; unitário de payload se houver regra nova extraída. **Gate:** V + B + L, U quando aplicável. **Status:** done-local.

### T10 — Exibir estabelecimento e descrição na lista de despesas

**What:** adaptar consulta/renderização desktop e mobile sem Notas.  
**Where:** `src\pages\ExpensesPage.tsx`.  
**Depends on:** T04  
**Reuses:** listagem, ordenação e filtros existentes; Design §8.  
**Requirement:** EXP-MER-01, 03, 04.  
**Tools:** ferramentas locais/navegador; `ui-ux-pro-max`, `codenavi`.

**Done when:**
- [ ] Select carrega Descrição e não consulta Notas; estabelecimento principal e descrição secundária consultável quando preenchida.
- [ ] Legados sem nova Descrição continuam visíveis, sem copiar Notas.
- [ ] Fixtures comprovam mesma ordem por data exibida, filtros e identificação em desktop/mobile, sem mudar competência.

**Tests:** integração visual com fixtures na própria tarefa. **Gate:** V + B + L. **Status:** done.

### T11 — Corrigir identificação das despesas no Dashboard

**What:** trocar rótulo do identificador para Estabelecimento no ranking.  
**Where:** `src\pages\DashboardPage.tsx`.  
**Depends on:** —  
**Reuses:** ranking existente baseado em `cr6ca_name`.  
**Requirement:** EXP-MER-03.  
**Tools:** ferramentas locais/navegador; `ui-ux-pro-max`.

**Done when:**
- [ ] Ranking desktop/mobile usa Estabelecimento como rótulo e mantém textos/valores/ordem existentes.
- [ ] Nenhuma consulta nova de Descrição ou categorização no Dashboard.

**Tests:** smoke visual do ranking com dados simulados. **Gate:** V + B + L. **Status:** done.

### T12 — Implementar diálogo compartilhado de conflitos

**What:** criar componente verificável que resolve categoria local ou persiste padrão explicitamente.  
**Where:** `src\components\expenses\CategoryConflictDialog.tsx`.  
**Depends on:** T07  
**Reuses:** Dialog/Select/Button, checkbox nativo, contratos do hook; Design §7.  
**Requirement:** EXP-MER-15, 16, 17.  
**Tools:** ferramentas locais/navegador; `ui-ux-pro-max`, `codenavi`.

**Done when:**
- [ ] Identidade alvo explícita; categorias distintas válidas; checkbox de padrão inicialmente desmarcado.
- [ ] Sem checkbox altera apenas escolha atual; com checkbox confirma regra exata ou prefixo correto.
- [ ] Falha não fecha nem anuncia sucesso; confirmação persistida com erro de recálculo informa sucesso parcial corretamente.
- [ ] Fixtures do componente cobrem cancelar, selecionar, padrão, falha/retry, duplicata concorrente e retorno de foco por teclado.

**Tests:** integração visual isolada do componente com callbacks/serviços simulados. **Gate:** V + B + L. **Status:** done-local.

### T13 — Integrar preparação, campos e conflitos no CSV e formulário

**What:** conectar os pontos de entrada à resolução compartilhada sem alterar escolhas manuais.  
**Where:** `src\components\expenses\ImportExpensesDialog.tsx`; encaixe do componente T12 no formulário T09.  
**Depends on:** T08, T09, T12  
**Reuses:** parser T08, hook T07, conflito T12, duplicidade e geração de parcelas existentes.  
**Requirement:** EXP-MER-05, 11, 12, 15, 16, 17.  
**Tools:** ferramentas locais/navegador; `ui-ux-pro-max`, `codenavi`.

**Done when:**
- [ ] CSV fica bloqueado até parse+categorização+duplicidade concluírem; erro/retry/cancelamento explícitos.
- [ ] Campos separados editáveis, descrição persistida em todas as parcelas; sem categoria inválida em linha selecionada.
- [ ] Warning abre diálogo nos dois pontos de entrada; padrão atualiza apenas linhas equivalentes não manuais.
- [ ] Troca de arquivo, recálculo pontual, seleção em lote, escrita pendente e importação parcial não aceitam callbacks antigos.
- [ ] Fixtures verificam ambos os formatos, duplicatas, bloqueio pré-interação, zero histórico com padrão e uma leitura paginada compartilhada em CSV misto.

**Tests:** integração visual dos dois pontos de entrada; atualizar testes de coordenação se integração adicionar regra. **Gate:** V + B + L + U dos arquivos de parser/motor/coordenação afetados. **Status:** done-local.

### T14 — Criar componente de gerenciamento de estabelecimentos

**What:** entregar CRUD do dicionário como componente autocontido de Configurações.  
**Where:** `src\components\settings\MerchantSettings.tsx`.  
**Depends on:** T06  
**Reuses:** padrão de categorias existente, adaptador T06, Design §7.  
**Requirement:** EXP-MER-18, 19.  
**Tools:** ferramentas locais/navegador; `ui-ux-pro-max`, `codenavi`.

**Done when:**
- [ ] Listagem desktop/cards mobile e formulário de nome/tipo/padrão opcional, com exemplo literal de guarda-chuva.
- [ ] Loading/vazio/erro/retry, validação de limite/chave vazia, duplicata e confirmação de exclusão.
- [ ] Padrão ausente é válido; categoria inválida visível e corrigível; escrita falha preserva formulário.
- [ ] Fixtures cobrem CRUD, prefixos sobrepostos, alteração de tipo, duplicata e recarga; não há edição retroativa de despesas.

**Tests:** integração visual isolada com adaptador simulado na própria tarefa. **Gate:** V + B + L. **Status:** done.

### T15 — Integrar dicionário em Configurações e proteção de categoria

**What:** disponibilizar aba Estabelecimentos e expor corretamente restrições da categoria referenciada.  
**Where:** `src\pages\SettingsPage.tsx`.  
**Depends on:** T14  
**Reuses:** componente T14 e abas/fluxo de categorias atuais.  
**Requirement:** EXP-MER-18, 19.  
**Tools:** ferramentas locais/navegador; `ui-ux-pro-max`, `codenavi`.

**Done when:**
- [ ] Nova aba acessível sem regressão de preferências/seed/Categorias.
- [ ] Falha de exclusão por referência é exibida e orienta retirar/trocar padrão; não anunciar exclusão não confirmada.
- [ ] Alterações de categorias invalidam dados da funcionalidade no mesmo app; reabrir diálogo busca dados atuais.
- [ ] Testes visuais de navegação, erro de exclusão, inativação/categoria inválida e recarga aprovados.

**Tests:** integração visual com serviços simulados; round-trip remoto protegido já coberto em T03. **Gate:** V + B + L. **Status:** done.

### T16 — Remover módulo Templates da aplicação

**What:** remover a superfície funcional de templates preservando dados e vínculos remotos.  
**Where:** `src\App.tsx`, `src\components\layout\navigation.ts`, página/formulário exclusivos de templates e, quando apropriado, fonte/exports pelo mecanismo de geração.  
**Depends on:** —  
**Reuses:** router/navegação existentes; Design §8.  
**Requirement:** EXP-MER-06.  
**Tools:** ferramentas locais/CLI de fonte quando autorizado/navegador; `codenavi`.

**Done when:**
- [ ] Sem item desktop/mobile, página funcional ou ação de aplicar template; `#/templates` redireciona a Despesas com replace.
- [ ] Código exclusivo não consumido removido; desconexão da fonte não quebra contratos necessários por relacionamento.
- [ ] Nenhuma exclusão de tabela, registros, lookup de origem ou relacionamento remoto.
- [ ] Navegação antiga/direta/voltar validada por V; build confirma ausência de imports órfãos.

**Tests:** integração visual de rotas/navegação e compilação na própria tarefa. **Gate:** V + B + L. **Status:** done.

### T17 — Documentar uso e sequência de publicação

**What:** atualizar a documentação operacional diretamente relacionada à entrega.  
**Where:** `PersonalApp\README.md` e atualização de estado/evidências nestes documentos.  
**Depends on:** T09, T10, T11, T13, T15, T16  
**Reuses:** Design §8–§9 e comportamento implementado confirmado.  
**Requirement:** EXP-MER-01 a 19.  
**Tools:** ferramentas locais; `tlc-spec-driven`.

**Done when:**
- [ ] Documentados dois formatos CSV, lupa, padrões prioritários, guarda-chuva literal, conflitos e poder de sobrescrita.
- [ ] Removidas orientações atuais que exponham Templates ou Notas de despesas como disponíveis; preservar histórico documental identificado.
- [ ] Publicação compatível antes da exclusão, backup e limitações de rollback explícitos; nenhum segredo/dado de backup incluído.

**Tests:** nenhum funcional, mudança documental. **Gate:** D. **Status:** done.

### T18 — Validar aceitação integrada antes de publicar

**What:** produzir relatório de aceitação da versão compatível com schema expansivo.  
**Where:** evidências na seção de execução deste plano ou artefatos da sessão, sem novo framework.  
**Depends on:** T17  
**Reuses:** testes das tarefas, matriz do Design §11, baseline inicial.  
**Requirement:** EXP-MER-01 a 19.  
**Tools:** runner/build/lint/navegador; `tlc-spec-driven`.

**Done when:**
- [ ] `npm run test`, `npm run build` e `npm run lint` executados; todas as regressões introduzidas resolvidas, baseline distinguido.
- [ ] Jornadas desktop/mobile, tema claro/escuro, foco/teclado, CRUD, séries, CSV antigo/novo, conflito/padrão e recarga validadas com fixtures.
- [ ] Registradas ordem/quantidade de consultas e ausência de sobrescrita tardia; nenhuma dependência indevida de rede histórica com padrão.
- [ ] Sem consumo de Notas de despesas na versão mantida, sem Templates funcional, sem alteração de competência/duplicidade.
- [ ] Cada um dos 19 requisitos ligado a evidência; tarefas locais não passam a autorizar exclusão remota.

**Tests:** suíte integrada + U/B/L/V; complementa, não substitui testes anteriores. **Gate:** comandos completos acima + V + D. **Status:** done-local (lint global preexistente e gates remotos pendentes).

### T19 — Publicar cliente compatível e retirar clientes antigos

**What:** liberar versão que não usa Notas e confirmar condições para contração.  
**Where:** aplicação publicada no ambiente confirmado.  
**Depends on:** T18  
**Reuses:** backup T02, schema expansivo T03, processo de publicação existente; Design §9/M2.  
**Requirement:** EXP-MER-01 a 19.  
**Tools:** CLI/publicação autorizada e navegador autenticado; `tlc-spec-driven`.

**Done when:**
- [ ] Publicação explicitamente autorizada; smoke funcional no ambiente correto, com testes de escrita apenas no escopo autorizado.
- [ ] Clientes antigos retirados/recarregados e dependências inventariadas novamente; nenhum consumidor mantido de Notas.
- [ ] Backup ainda recuperável, invariantes conferidos e dependências não autorizadas para remoção bloqueiam T20.
- [ ] Confirmação explícita dos gates registrada antes de solicitar/executar a exclusão definitiva.

**Tests:** smoke remoto e invariantes; sem exclusão nesta tarefa. **Gate:** R + V. **Status:** partial (publicação concluída; smoke autenticado e retirada de clientes pendentes).

### T20 — Excluir fisicamente somente Notas de despesas

**What:** executar a contração de schema autorizada e confirmar ausência da coluna.  
**Where:** coluna Notas da tabela real de despesas confirmada em T01.  
**Depends on:** T19  
**Reuses:** inventário, backup e gates de T01/T02/T19; Design §9/M3.  
**Requirement:** EXP-MER-04.  
**Tools:** ferramenta de schema autenticada com autorização destrutiva explícita; `tlc-spec-driven`.

**Done when:**
- [ ] Antes de excluir: ambiente/coluna exatos, backup/recuperação, ausência de clientes/dependências e autorização registrados.
- [ ] Coluna e conteúdo ausentes no banco operacional após publicação de customizações.
- [ ] Notas das demais entidades, tabela/registros/vínculos de templates e dados financeiros preservados.
- [ ] Se surgir dependência ou falhar backup, parar sem remover recursos adicionais.

**Tests:** metadados e invariantes antes/depois. **Gate:** R. **Status:** blocked (T19 e autorização destrutiva).

### T21 — Regenerar contrato final sem Notas

**What:** gerar contratos finais após a remoção física e confirmar compilação.  
**Where:** modelo/serviço de despesas e metadados gerados pertinentes.  
**Depends on:** T20  
**Reuses:** geração T04 e SDK compatível.  
**Requirement:** EXP-MER-04.  
**Tools:** CLI autenticado e ferramentas locais; `codenavi`.

**Done when:**
- [ ] Contrato final de despesas não contém Notas; contratos de outras entidades preservam seus campos.
- [ ] Nenhuma edição manual de gerado como solução final; assinaturas compatíveis e exports consistentes.
- [ ] Build e testes direcionados de despesas/dados aprovados sem ampliar escopo.

**Tests:** contrato/compilação e regressão direcionada. **Gate:** R + B + U dos testes de despesas/dados afetados. **Status:** blocked (T20).

### T22 — Publicar versão final e conferir persistência

**What:** concluir implantação com evidência dos invariantes e do resultado persistente.  
**Where:** aplicação/ambiente e relatório de execução deste plano.  
**Depends on:** T21  
**Reuses:** processo autorizado, baseline T01, Design §9/M3 e §11.  
**Requirement:** EXP-MER-01 a 19.  
**Tools:** CLI/navegador autenticado/ferramentas de leitura; `tlc-spec-driven`.

**Done when:**
- [ ] Publicação final autorizada, build e smoke remoto aprovados após regeneração.
- [ ] Reabrir app mantém dicionário/padrões e campos; categoria manual prevalece; CSV legado/novo funcionam.
- [ ] IDs, nomes originais, valores, datas, grupos, parcelas e vínculos invariantes, descontadas apenas escritas legítimas documentadas.
- [ ] Descrição histórica permanece vazia salvo edição legítima; Notas de despesas ausente; demais Notas/templates remotos intactos.
- [ ] Status por requisito/tarefa atualizado; resíduos de fixtures e processos temporários removidos de forma direcionada.

**Tests:** smoke final, persistência e invariantes. **Gate:** B + R + V + D. **Status:** blocked (T21/publicação).

## Validações pré-aprovação

### Granularidade, dependências e mapa

Cada tarefa entrega uma unidade: operação de migração com checkpoint próprio, um módulo/componente, sua integração ou um relatório/gate. Testes e adaptações mecânicas inseparáveis acompanham a unidade para não deixar contrato quebrado entre tarefas.

| Task | Unidade verificável | Depends on no corpo | Mapa mostra | Resultado |
|---|---|---|---|---|
| T01 | Inventário de preflight | — | — | OK |
| T02 | Recuperação verificável | T01 | T01 | OK |
| T03 | Migração expansiva | T02 | T02 | OK |
| T04 | Contratos expansivos gerados | T03 | T03 | OK |
| T05 | Motor puro | — | — | OK |
| T06 | Adaptador tipado | T04, T05 | T04, T05 | OK |
| T07 | Coordenação de busca | T06 | T06 | OK |
| T08 | Contrato/tokenização CSV | — | — | OK |
| T09 | Formulário de despesas | T04, T07 | T04, T07 | OK |
| T10 | Lista de despesas | T04 | T04 | OK |
| T11 | Identificação no ranking | — | — | OK |
| T12 | Diálogo de conflitos | T07 | T07 | OK |
| T13 | Integração dos pontos de entrada | T08, T09, T12 | T08, T09, T12 | OK |
| T14 | CRUD visual de estabelecimentos | T06 | T06 | OK |
| T15 | Integração em Configurações | T14 | T14 | OK |
| T16 | Remoção da superfície Templates | — | — | OK |
| T17 | Documentação operacional | T09, T10, T11, T13, T15, T16 | T09, T10, T11, T13, T15, T16 | OK |
| T18 | Relatório de aceitação | T17 | T17 | OK |
| T19 | Versão compatível publicada | T18 | T18 | OK |
| T20 | Contração de Notas | T19 | T19 | OK |
| T21 | Contrato final gerado | T20 | T20 | OK |
| T22 | Aceitação da publicação final | T21 | T21 | OK |

### Co-localização de testes

| Tasks | Camada | Matriz exige | Tasks incluem | Resultado |
|---|---|---|---|---|
| T01, T02, T03 | Schema/preflight/recuperação | R | R e invariantes/fixtures apropriados | OK |
| T04, T21 | Contratos | R + B | R + B; T21 também regressão direcionada | OK |
| T05, T08 | Regras/parser | U + B + L | U + B + L, T08 smoke do consumidor | OK |
| T06 | Adaptador | U/integração + B + L | Serviços simulados e paginação na tarefa | OK |
| T07 | Hook/coordenação | U/integração + V + B + L | Coordenação e ciclo React na tarefa | OK |
| T09, T10, T11, T12 | Componentes/páginas | V + B + L | Fixtures próprias; U se regra extraída em T09 | OK |
| T13 | Integração dos pontos de entrada | V + B + L | V + B + L e U de regras afetadas | OK |
| T14, T15, T16 | Configurações/rotas | V + B + L | V + B + L na própria tarefa | OK |
| T17 | Documentação | D | D | OK |
| T18 | Aceitação integrada | U/B/L/V/D | Comandos completos e evidências | OK |
| T19, T20, T22 | Publicação/contração | R e smoke pertinente | R; V em T19/T22, B em T22 | OK |

## Rastreabilidade de requisitos

| Requisito | Tasks de implementação/contrato | Verificação complementar |
|---|---|---|
| EXP-MER-01 | T01, T02, T03, T04, T09, T10 | T18, T22 |
| EXP-MER-02 | T09 | T18 |
| EXP-MER-03 | T09, T10, T11 | T18 |
| EXP-MER-04 | T01, T02, T09, T10, T20, T21 | T18, T19, T22 |
| EXP-MER-05 | T08, T13 | T18, T22 |
| EXP-MER-06 | T16 | T18, T22 |
| EXP-MER-07 | T05, T06, T07 | T18 |
| EXP-MER-08 | T05 | T18 |
| EXP-MER-09 | T05, T06, T07 | T13, T18 |
| EXP-MER-10 | T05, T06 | T18 |
| EXP-MER-11 | T07, T13 | T18 |
| EXP-MER-12 | T07, T13 | T18 |
| EXP-MER-13 | T07, T09 | T18 |
| EXP-MER-14 | T07, T09 | T18 |
| EXP-MER-15 | T12, T13 | T18 |
| EXP-MER-16 | T12, T13 | T18 |
| EXP-MER-17 | T07, T12, T13 | T18, T22 |
| EXP-MER-18 | T01, T03, T04, T06, T14, T15 | T18, T22 |
| EXP-MER-19 | T01, T03, T06, T14, T15 | T18, T22 |

Cobertura do plano: 19/19 requisitos mapeados. A contagem de 22 tarefas pendentes/zero testes refere-se somente ao fechamento da fase documental; foi substituída pelo registro de execução acima.

Validação documental executada em 2026-10-30: 22 definições completas, mapa idêntico aos predecessores declarados, grafo sem ciclos, 19/19 requisitos com tasks válidas e links locais existentes. Conferência de código, testes funcionais e metadados remotos permanecem para a execução.

## Registro de execução

### Execução em 2026-10-30

- **Autorização:** implementação local e expansão aditiva no ambiente atual, com confirmação de backup recuperável pelo usuário. Não houve autorização de deploy/commit/contração.
- **Baseline:** 173 testes em 9 arquivos aprovados; build aprovado. Lint global já falhava antes da feature. A execução integrada encontrou 26 erros e 1 warning preexistentes, fora das superfícies novas; lint direcionado aprovado.
- **T01–T04:** schema real confirmado; nova Descrição Memo 2.000, nome de despesa preservado (100), dicionário 200, códigos de Choice 100000000/100000001, chave composta Active e lookup Delete Restrict. API de dependências de Notas retornou lista vazia, insuficiente para dispensar inventário externo. Descrição não recebeu backfill e nenhuma despesa foi escrita.
- **Backup/invariantes:** o usuário declarou backup recuperável; o agente não executou restauração nem auditou retenção/localização. Contagem/soma financeira mantidas. O hash bruto inicial tinha ordem de propriedades instável e não é prova de igualdade integral. Hash canônico pós-expansão conferido novamente após fixtures, sem mudança.
- **Round-trip remoto:** criar regra/categoria isoladas, validar lookup, rejeição de duplicata, exclusão protegida, limpar padrão com null e reler. Remoção das duas fixtures por GUID confirmada no finally; nenhuma exclusão de dados preexistentes.
- **T04 — desvio conhecido do gerador:** CLI gerou argumento `partitionId` incompatível com o SDK instalado; update/delete de despesas e estabelecimentos ajustados às assinaturas existentes, sem mudar dependências. Contrato expansivo ainda contém Notas e origem de template por desenho.
- **T05/T06/T08:** motor com 36 testes; parser com 23 testes; adaptador cobre paginação, padrão antes do histórico, histórico compartilhado, erro na última página, retry, duplicata, categoria inválida e escrita/releitura. Testes da coordenação de sessão ficam no adaptador, não em infraestrutura nova de hooks.
- **Navegador T07/T09/T10/T11/T12/T13:** SDK totalmente simulado, sem escrita financeira remota. Foco inicial em Estabelecimento; sem Notas; AIRBNB usa padrão com zero leituras históricas; override manual persistido; escolha durante busca atrasada e troca de nome não sofrem sobrescrita tardia. Lista mostra Descrição secundária; Dashboard usa Estabelecimento; desktop 1440 e mobile 375 sem overflow global, com tema escuro exercitado.
- **CSV:** legado de quatro colunas resultou em Descrição vazia e zero histórico com padrão. Arquivo misto de cinco colunas aguardou preparação bloqueante e compartilhou uma leitura histórica. Conflito abriu modal e persistiu preferência explícita; três linhas equivalentes resultaram em Alimentação/Alimentação/Lazer, preservando a terceira manual. Importação gravou campos separados nos payloads simulados. Categoria removida entre preparação/importação bloqueou todas as escritas.
- **T14/T15:** CRUD, duplicata normalizada, categoria inválida/limpeza, retry, falha preservando edição e restrição de exclusão validados. Layouts 375/768/1024/1440 sem overflow e controles de 44px. Releitura verifica resultado de exclusão de categoria porque o serviço gerado descarta o resultado do delete.
- **T16:** navegação sem Templates e endereço antigo redireciona com replace; página/formulário exclusivos removidos. Fonte/contrato gerado legado permanece sem consumidor funcional e dados/vínculos remotos intactos.
- **T17/T19–T22:** README e estado atualizados com publicação em fases. Cliente ainda não publicado e Notas ainda existe fisicamente. A conclusão local não libera exclusão, nem comprova retirada de clientes externos.
- **Validação final:** 251 testes aprovados em 12 arquivos (baseline 173; motor 36, parser 23, adaptador 19). Build TypeScript/Vite aprovado, somente aviso conhecido de bundle grande; lint de todas as superfícies alteradas aprovado. Links locais e diff/whitespace conferidos.
- **Complemento de V:** troca de CSV durante consulta atrasada manteve somente o arquivo novo; erro de dicionário não abriu prévia parcial e retry recuperou corretamente. Formulário também validou limpeza de Descrição, payloads de séries, erro/retry, identidade concorrente, revalidação de categoria, teclado e layout mobile.
- **Aceite por requisito:** EXP-MER-01/02/03 = formulário/lista/Dashboard e contrato real; 04 = sem consumo local, exclusão física bloqueada; 05 = parser/CSV legado e novo; 06 = remoção e redirect; 07/08 = motor/normalização/prefixos; 09/10 = adaptador/paginação/zero histórico com padrão; 11/12 = barreira CSV e null/conflito; 13/14 = lupa e revisões/override; 15/16 = diálogo explícito e persistência de preferência; 17 = recálculo de equivalentes sem sobrescrever manuais; 18/19 = Settings, chave única, categorias válidas e Restrict. Persistência no app publicado continua para T19/T22.
- **Encerramento local:** servidores temporários de validação parados e fixtures remotas removidas. Evidências de invariantes permanecem restritas à sessão; nenhuma credencial ou conteúdo financeiro foi incluído no repositório.

### Publicação compatível em 2026-10-30

- Usuário autorizou deploy e confirmou atualização do ambiente configurado, incluindo a melhoria de competência mensal já presente. Esclarecido que Notas permanece fisicamente até os gates de contração e que templates remotos não estão no escopo de exclusão.
- Build de produção executado novamente com sucesso; `dist/index.html` conferido. CLI `npx --no-install power-apps push` retornou `App pushed successfully`, com validação TLS habilitada e certificados do sistema.
- App `16517052-9248-4e2a-a08f-a21a60efdb33` publicado no ambiente `48fe6f65-19de-eb89-ae65-f3045614b74e`: [abrir aplicativo](https://apps.powerapps.com/play/e/48fe6f65-19de-eb89-ae65-f3045614b74e/app/16517052-9248-4e2a-a08f-a21a60efdb33).
- Tentativa de smoke no navegador integrado redirecionou ao login Microsoft e terminou em `ERR_ABORTED`; não houve sessão autenticada para validar a interface publicada. Não tratar sucesso do push como aceite funcional remoto.
- T19 continua parcial: atualizar/recarregar clientes antigos e completar inventário/backup/gates antes de T20. Nenhuma exclusão física de Notas/templates, escrita financeira de teste ou commit nesta publicação.
