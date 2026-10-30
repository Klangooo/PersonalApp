# Aplicação Responsiva para Celular — Tarefas

**Design**: `.specs/features/mobile-responsive/design.md`  
**Status**: In Progress

---

## Plano de execução

### Fase 1: Navegação e shell (sequencial)

```text
T1 → T2 → T3
T1, T2, T3 → T4
```

### Fase 2: Adaptação das áreas (alvos independentes; executar um por vez)

Cada tarefa altera uma área/componente distinto. Não há dependência de código entre elas; a execução sequencial evita builds concorrentes e facilita identificar regressões.

```text
T5, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16, T17, T18, T19, T20, T21
```

### Fase 3: Verificação integrada

```text
T1–T21 → T22
```

---

## Gate e cobertura de testes

Não existe `.specs/codebase/TESTING.md` nem configuração de testes de componentes/E2E no projeto. Os gates disponíveis são os scripts do `PersonalApp/package.json`:

- `npm run build` — TypeScript e build Vite.
- `npm run lint` — ESLint.
- `npm test -- --reporter=dot` — suíte Vitest existente; baseline verificada: **9 arquivos e 161 testes aprovados**.

Os ajustes deste plano são de interface. Não introduzem regras ou cálculos que justifiquem novos testes unitários. Cada tarefa requer verificação visual/funcional no navegador, além de build e lint; a suíte Vitest inteira é gate de integração em T22. A verificação específica no S22 Ultra físico é manual, pois não há runner de dispositivo móvel configurado.

---

## Detalhamento das tarefas

### T1: Compartilhar a configuração de navegação

**What**: Extrair os destinos atuais para uma configuração compartilhada e fazer a sidebar desktop consumir essa configuração.
**Where**: `PersonalApp/src/components/layout/Sidebar.tsx`; novo `PersonalApp/src/components/layout/navigation.ts`
**Depends on**: None
**Reuses**: Rotas, rótulos e ícones atuais em `Sidebar.tsx`
**Requirement**: MOB-01, MOB-06
**Tools**: Editor/terminal. MCP: nenhum necessário. Skill: `codenavi` para navegação do código, se útil.

**Done when**:

- [ ] A configuração exportada contém exatamente os nove destinos atuais, com o comportamento `end` do Dashboard preservado.
- [ ] Sidebar desktop continua usando esses destinos, ícones, rótulos e estado ativo.
- [ ] Não há duplicação de listas de navegação.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificação manual de navegação desktop.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Iniciar a aplicação e abrir as nove rotas pela sidebar; confirmar que somente o destino atual aparece ativo.

---

### T2: Criar o drawer de navegação mobile

**What**: Criar o drawer lateral acessível, usando o diálogo Radix existente e os destinos compartilhados.
**Where**: Novo `PersonalApp/src/components/layout/MobileNavigationDrawer.tsx`
**Depends on**: T1
**Reuses**: Configuração de navegação de T1, `Dialog`/`DialogContent`, `NavLink` e ícones existentes
**Requirement**: MOB-01
**Tools**: Editor/terminal; browser para inspeção. MCP: nenhum necessário. Skill: `ui-ux-pro-max`, quando necessário.

**Done when**:

- [ ] Drawer lista os nove destinos e destaca a rota atual.
- [ ] O drawer fecha por seleção, botão de fechar, Escape e clique no overlay.
- [ ] A semântica Radix mantém foco contido durante a abertura e permite retorno ao acionador.
- [ ] O conteúdo do drawer rola em altura reduzida e os alvos de navegação têm no mínimo 44 × 44 px CSS.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificação manual com mouse e teclado.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Abrir o drawer em viewport estreita, navegar pelos destinos, fechar por cada método e verificar foco/rota ativa.

---

### T3: Adicionar o acionador mobile ao cabeçalho

**What**: Integrar um botão de menu acessível ao cabeçalho sem remover o título ou alternância de tema.
**Where**: `PersonalApp/src/components/layout/Header.tsx`
**Depends on**: T2
**Reuses**: `Button`, `Menu`/ícone Lucide, alternância de tema existente
**Requirement**: MOB-01, MOB-05
**Tools**: Editor/terminal; browser. MCP: nenhum necessário.

**Done when**:

- [ ] O cabeçalho aceita o controle de abertura do drawer e mostra o botão apenas no layout mobile.
- [ ] O botão tem nome acessível e alvo de pelo menos 44 × 44 px CSS.
- [ ] Título da rota e botão de tema continuam acessíveis em 360 px CSS e em landscape.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificação manual do cabeçalho.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Abrir/fechar o drawer pelo botão e alternar o tema em viewport estreita.

---

### T4: Adaptar o shell por largura e altura da viewport

**What**: Integrar drawer e sidebar no shell, definir breakpoint mobile em 1024 px CSS e ajustar rolagem/padding do conteúdo.
**Where**: `PersonalApp/src/components/layout/AppShell.tsx`; `PersonalApp/src/components/layout/Sidebar.tsx`
**Depends on**: T1, T2, T3
**Reuses**: Rotas/títulos atuais, `Sidebar` e `Header`
**Requirement**: MOB-01, MOB-06, MOB-07
**Tools**: Editor/terminal; browser/screenshot. MCP: nenhum necessário.

**Done when**:

- [ ] Abaixo de 1024 px CSS a sidebar desktop não ocupa espaço e o drawer pode ser aberto em todas as rotas.
- [ ] A partir de 1024 px CSS a sidebar existente é preservada e o botão/drawer mobile não é exibido.
- [ ] O shell acompanha a altura dinâmica da viewport; `main` mantém rolagem vertical e padding reduzido no mobile.
- [ ] Nenhuma rota HashRouter nem título atual é alterado.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificação visual nas larguras abaixo/acima do breakpoint.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Navegar em todas as rotas a 390, 900 e 1024 px CSS; confirmar a troca de shell e ausência de overflow horizontal global.

---

### T5: Adaptar a tela de despesas

**What**: Reorganizar cabeçalho, filtros e listagem de despesas no mobile mantendo todas as colunas/dados e ações.
**Where**: `PersonalApp/src/pages/ExpensesPage.tsx`
**Depends on**: None
**Reuses**: `Table`, filtros, categorias, handlers e estados já presentes
**Requirement**: MOB-02, MOB-03, MOB-05
**Tools**: Editor/terminal; browser. MCP: nenhum necessário.

**Done when**:

- [ ] A apresentação mobile mostra data, descrição, categoria, tipo, parcelas, valor e ações do registro; tabela desktop permanece.
- [ ] Ações de editar/excluir, filtros e estados de loading/vazio continuam funcionais.
- [ ] KPIs e botões de importar/criar cabem a partir de 360 px CSS sem overflow global.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificar filtros, edição e exclusão em ambiente de teste.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Conferir um registro simples e um parcelado em mobile e desktop; confirmar que filtro de mês/categoria/tipo e ações funcionam.

---

### T6: Adaptar a tela de receitas

**What**: Reorganizar cabeçalho, abas, filtros e listagem de receitas sem alterar fluxos de salário e cadastro.
**Where**: `PersonalApp/src/pages/IncomePage.tsx`
**Depends on**: None
**Reuses**: `Tabs`, filtros, dados, handlers e estados existentes
**Requirement**: MOB-02, MOB-03, MOB-05
**Tools**: Editor/terminal; browser. MCP: nenhum necessário.

**Done when**:

- [ ] As abas Receitas/A Receber e os botões de salário/novo registro são acessíveis em 360 px CSS.
- [ ] A lista mobile preserva data, descrição, fonte, tipo, recorrência, valor e editar/excluir; tabela desktop permanece.
- [ ] Busca/filtros, cadastro e estados vazio/carregando continuam funcionais.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificação manual da lista e formulário de receita.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Criar/editar uma receita e usar lançamento de salário em mobile; comparar lista desktop.

---

### T7: Adaptar a lista de parcelas a receber

**What**: Criar uma apresentação mobile por parcela mantendo informação de status, cobrança e ações disponíveis.
**Where**: `PersonalApp/src/components/incomes/ReceivablesTable.tsx`
**Depends on**: None
**Reuses**: Ordenação, busca, status e callbacks já existentes no componente
**Requirement**: MOB-02, MOB-03, MOB-04
**Tools**: Editor/terminal; browser. MCP: nenhum necessário.

**Done when**:

- [ ] Cartão mobile mantém devedor, descrição/notas, número da parcela, vencimento, valor, status e ações aplicáveis.
- [ ] Busca, confirmação, edição, exclusão e estados vazio/carregando permanecem iguais aos atuais.
- [ ] A tabela desktop continua disponível e a apresentação oculta não duplica controles no foco/acessibility tree.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificação manual para parcela pendente, vencida e recebida.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Localizar parcela pela busca, confirmar uma parcela elegível e conferir ações condicionais em mobile e desktop.

---

### T8: Adaptar o dashboard

**What**: Ajustar layout de KPIs, controles mensais, gráficos inline e tabela de maiores despesas para a largura mobile.
**Where**: `PersonalApp/src/pages/DashboardPage.tsx`
**Depends on**: None
**Reuses**: Hooks, componentes KPI, tabelas, cálculos e dados atuais
**Requirement**: MOB-02, MOB-05
**Tools**: Editor/terminal; browser/screenshot. MCP: nenhum necessário. Skill: `ui-ux-pro-max`, quando necessário.

**Done when**:

- [ ] Seletor mensal, cinco KPIs e gráficos inline cabem na tela sem truncar valores nem gerar overflow global.
- [ ] A lista de maiores despesas fica legível e acessível sem rolagem horizontal da página.
- [ ] Links de KPI e estados de erro/vazio/carregamento continuam disponíveis.
- [ ] Cálculos, seleção de mês e regras financeiras não são modificados.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); comparação visual com desktop.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Alterar o mês, abrir os links de KPI e conferir valores/gráficos em 390 e 900 px CSS.

---

### T9: Validar e adaptar o gráfico de tendência

**What**: Ajustar apenas a apresentação mobile do gráfico de tendência se rótulos, legenda ou tooltip não forem legíveis no S22 Ultra.
**Where**: `PersonalApp/src/components/dashboard/DashboardTrendChart.tsx`
**Depends on**: None
**Reuses**: `responsive: true`, `maintainAspectRatio: false`, datasets e tooltips Chart.js existentes
**Requirement**: MOB-05
**Tools**: Editor/terminal; browser/screenshot. MCP: nenhum necessário. Skill: `ui-ux-pro-max`, quando necessário.

**Done when**:

- [ ] O gráfico ocupa a largura do contêiner mobile sem definir largura mínima para a página.
- [ ] Séries, legenda, tooltips, estados e dados financeiros mantêm o comportamento existente.
- [ ] Altura e rótulos permanecem legíveis em retrato e paisagem; alterações visuais são condicionadas ao teste.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificação visual de Chart.js.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Conferir gráfico em viewport 360/390 px e 900 px CSS com dados e estados vazios.

---

### T10: Adaptar a tela de orçamento

**What**: Verificar a tela e os cartões de orçamento em viewport estreita; reorganizar somente os controles que não couberem.
**Where**: `PersonalApp/src/pages/BudgetPage.tsx`
**Depends on**: None
**Reuses**: Cartões por categoria já apresentados em uma coluna em viewport estreita; auto-save existente
**Requirement**: MOB-02, MOB-03, MOB-04
**Tools**: Editor/terminal; browser. MCP: nenhum necessário.

**Done when**:

- [ ] Resumos, seleção do mês, orçamento não planejado e cartões por categoria cabem em 360 px CSS.
- [ ] Campos de alocação, remoção de categoria, erros e indicação de salvamento permanecem acessíveis por toque.
- [ ] Auto-save no blur e valores calculados permanecem inalterados.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificação manual do auto-save.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Editar uma alocação em mobile, retirar o foco, recarregar os dados e confirmar persistência; validar em desktop.

---

### T11: Adaptar cabeçalho e abas da carteira

**What**: Adaptar cabeçalho, ação de atualização de cotações e abas para viewport mobile.
**Where**: `PersonalApp/src/pages/PortfolioPage.tsx`
**Depends on**: None
**Reuses**: `Tabs`, ações, estados de cotação e callbacks atuais
**Requirement**: MOB-02, MOB-03, MOB-05
**Tools**: Editor/terminal; browser. MCP: nenhum necessário.

**Done when**:

- [ ] Título, botão de atualizar cotações, abas Carteira/Melhores FIIs e mensagens de estado não se sobrepõem em 360 px CSS.
- [ ] A navegação entre abas e os controles existentes continuam acessíveis por toque.
- [ ] Nenhuma cotação, operação ou regra de carteira é alterada.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificação manual das abas.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Alternar abas e conferir mensagens/ações em mobile e desktop.

---

### T12: Adaptar a lista de ativos da carteira

**What**: Ajustar os cartões/grupos de ativos apenas onde ações e dados não couberem na viewport estreita.
**Where**: `PersonalApp/src/components/portfolio/CategoryAssetList.tsx`
**Depends on**: None
**Reuses**: Agrupamento por categoria, dados de ativos e callbacks atuais
**Requirement**: MOB-02, MOB-03
**Tools**: Editor/terminal; browser. MCP: nenhum necessário.

**Done when**:

- [ ] Identificação, valor e dados do ativo continuam legíveis; ações de edição, remoção e movimentação permanecem alcançáveis.
- [ ] Cartões não causam overflow horizontal global e preservam conteúdo existente.
- [ ] Regras de ativo, cotação, classificação e movimentos não mudam.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificar pelo menos um ativo por categoria disponível.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Inspecionar os grupos e abrir as ações disponíveis em 390 px CSS e desktop.

---

### T13: Adaptar a lista de ajustes patrimoniais

**What**: Apresentar os ajustes manuais como cartões/linhas adaptadas em mobile, mantendo a tabela desktop.
**Where**: `PersonalApp/src/components/wealth/ManualAdjustmentsTable.tsx`
**Depends on**: None
**Reuses**: `ManualAdjustmentRow`, callbacks e estados atuais
**Requirement**: MOB-02, MOB-03
**Tools**: Editor/terminal; browser. MCP: nenhum necessário.

**Done when**:

- [ ] Mobile mostra descrição, tipo, data, valor e ações existentes por registro.
- [ ] Estados de leitura exclusiva, vazio e carregamento permanecem equivalentes.
- [ ] A tabela desktop permanece e não há controles duplicados no foco.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificação manual de ações editáveis e somente leitura.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Conferir um ajuste editável e um item somente leitura em mobile e desktop.

---

### T14: Validar e adaptar o gráfico patrimonial

**What**: Corrigir problemas de largura, altura ou legibilidade do gráfico patrimonial somente se a validação mobile os reproduzir.
**Where**: `PersonalApp/src/components/wealth/WealthEvolutionChart.tsx`
**Depends on**: None
**Reuses**: Gráfico Chart.js e dados existentes
**Requirement**: MOB-05
**Tools**: Editor/terminal; browser/screenshot. MCP: nenhum necessário. Skill: `ui-ux-pro-max`, quando necessário.

**Done when**:

- [ ] Gráfico permanece dentro do contêiner e legível em 360 px CSS.
- [ ] Série, tooltip, valores e comportamento desktop permanecem inalterados.
- [ ] Se não houver problema reproduzível, manter o componente sem alterações e registrar a validação.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificação visual.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Abrir a seção patrimonial em viewport móvel e desktop e comparar legenda/rótulos/tooltip.

---

### T15: Adaptar a tela de metas

**What**: Reorganizar os cartões, indicadores e ações de metas em viewport mobile sem mudar seus fluxos.
**Where**: `PersonalApp/src/pages/GoalsPage.tsx`
**Depends on**: None
**Reuses**: Cards, operações de aporte e diálogos existentes
**Requirement**: MOB-02, MOB-03, MOB-04
**Tools**: Editor/terminal; browser. MCP: nenhum necessário.

**Done when**:

- [ ] Resumos e cartões não truncam valores/nomes e ações existentes permanecem acessíveis.
- [ ] Criar, editar, excluir e aportar continuam usando os fluxos atuais.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificação manual de aporte e formulário.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Abrir uma meta, registrar um aporte em viewport móvel e confirmar que desktop permanece inalterado.

---

### T16: Adaptar a tela de templates

**What**: Ajustar lista, ações e formulários de templates para largura estreita.
**Where**: `PersonalApp/src/pages/TemplatesPage.tsx`; `PersonalApp/src/components/templates/TemplateFormDialog.tsx`
**Depends on**: None
**Reuses**: CRUD e aplicação manual de template atuais
**Requirement**: MOB-02, MOB-03, MOB-04
**Tools**: Editor/terminal; browser. MCP: nenhum necessário.

**Done when**:

- [ ] Lista/ações de templates cabem sem overflow global.
- [ ] Diálogo de criar/editar permite preencher campos e alcançar confirmar/cancelar com teclado virtual.
- [ ] Aplicação manual de template continua disponível e sem mudanças de regra.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificação manual do CRUD e aplicação.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Criar/editar e aplicar um template em viewport móvel; conferir desktop.

---

### T17: Adaptar a tela de configurações

**What**: Reorganizar grades de preferências e categorias para telas estreitas.
**Where**: `PersonalApp/src/pages/SettingsPage.tsx`
**Depends on**: None
**Reuses**: Formulários, validações e operações de configuração atuais
**Requirement**: MOB-02, MOB-03, MOB-04
**Tools**: Editor/terminal; browser. MCP: nenhum necessário.

**Done when**:

- [ ] Grades e controles usam a largura disponível sem cortar rótulos ou ações.
- [ ] Alterar preferência/categoria continua acionando a mesma persistência e feedback.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificação manual sem modificar dados de produção.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Abrir as seções de preferências e categorias em viewport móvel e desktop; usar ambiente/dados de teste.

---

### T18: Ajustar dimensões responsivas do diálogo compartilhado

**What**: Fazer o conteúdo de diálogos comuns caber na viewport móvel e rolar internamente, sem prejudicar diálogos amplos existentes.
**Where**: `PersonalApp/src/components/ui/dialog.tsx`
**Depends on**: None
**Reuses**: Radix Dialog e classes de animação atuais
**Requirement**: MOB-04, MOB-05
**Tools**: Editor/terminal; browser e teclado virtual. MCP: nenhum necessário.

**Done when**:

- [ ] Diálogos comuns cabem na largura útil e altura dinâmica mobile, com conteúdo rolável.
- [ ] Ações de confirmar/cancelar permanecem alcançáveis; aplicar footer sticky somente se teste comprovar necessidade.
- [ ] O diálogo amplo de importação CSV mantém seu layout local e a rolagem interna da tabela.
- [ ] Foco, Escape e fechamento continuam compatíveis com Radix.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificação manual de diálogos comuns e CSV.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Abrir diálogos curtos/longos com teclado aberto e validar rolagem, fechamento e ações no S22 Ultra.

---

### T19: Ajustar alvos de toque dos botões

**What**: Adequar o tamanho mínimo mobile dos botões sem alterar a apresentação desktop.
**Where**: `PersonalApp/src/components/ui/button.tsx`
**Depends on**: None
**Reuses**: Variantes, estilos de foco e componentes Radix atuais
**Requirement**: MOB-04, MOB-05
**Tools**: Editor/terminal; browser. MCP: nenhum necessário.

**Done when**:

- [ ] Botões, inclusive variantes somente com ícone, têm alvos de pelo menos 44 × 44 px CSS em mobile sempre que o layout permitir.
- [ ] Variantes desktop e estados disabled/focus existentes continuam corretos.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); auditoria manual de tamanho e foco dos botões.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Medir alvos no navegador a 390 px CSS e validar controle por toque/teclado em ambos os temas.

---

### T20: Ajustar alvos de toque dos campos

**What**: Adequar altura, largura e legibilidade dos campos de entrada em viewport mobile.
**Where**: `PersonalApp/src/components/ui/input.tsx`
**Depends on**: None
**Reuses**: Estilos, estados de foco e disabled existentes
**Requirement**: MOB-04, MOB-05
**Tools**: Editor/terminal; browser. MCP: nenhum necessário.

**Done when**:

- [x] Inputs têm alvo de toque mínimo de 44 px CSS onde couber e texto legível em 360 px CSS.
- [x] Foco e estados disabled mantêm o estilo existente; desktop não muda.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificação manual com teclado virtual.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Focar e editar campos em diálogos representativos com o teclado virtual aberto.

**Validação executada**: build e ESLint direcionado passaram; os campos mediram 44 px em 390/900 px e 40 px em 1024 px. A suíte global de lint continua falhando com problemas preexistentes (ver T22).

---

### T21: Ajustar alvos de toque dos seletores

**What**: Adequar o gatilho e posicionamento dos seletores para viewport mobile sem alterar seleção ou valores.
**Where**: `PersonalApp/src/components/ui/select.tsx`
**Depends on**: None
**Reuses**: Primitivas Radix Select, foco e estados atuais
**Requirement**: MOB-04, MOB-05
**Tools**: Editor/terminal; browser. MCP: nenhum necessário.

**Done when**:

- [x] Gatilhos têm alvo mínimo de 44 × 44 px CSS onde o layout permitir.
- [x] Menu de opções permanece dentro da viewport e selecionável por toque/teclado.
- [x] Estados de foco/disabled e seleção desktop permanecem corretos.
- [ ] `npm run build` e `npm run lint` passam.

**Tests**: none (automated UI tests); verificação manual do menu.
**Gate**: `npm run build`; `npm run lint`.
**Verify**: Abrir e selecionar opções em filtros e formulários em 390 px CSS e desktop.

**Validação executada**: build e ESLint direcionado passaram. Gatilho e opções mediram 44 px em 360/390 px; o menu coube na viewport e a seleção por teclado funcionou. O gatilho desktop mediu 40 px. A suíte global de lint continua falhando com problemas preexistentes (ver T22).

---

### T22: Executar validação integrada mobile e desktop

**What**: Validar os critérios de sucesso em todas as rotas e executar os gates finais, corrigindo regressões mobile introduzidas pelas tarefas anteriores.
**Where**: Aplicação completa; evidências em `.specs/features/mobile-responsive/`
**Depends on**: T1–T21
**Reuses**: Casos de teste independentes e critérios de sucesso em `spec.md`; plano de validação em `design.md`
**Requirement**: MOB-01 a MOB-07
**Tools**: `openBrowserPage`, `runPlaywrightCode`, `screenshotPage` para validação em navegador; S22 Ultra físico para teclado/orientação. MCPs de dados/Power Platform não são necessários. Skills: `ui-ux-pro-max`; `codenavi` se surgir navegação complexa no código.

**Done when**:

- [x] Nove rotas verificadas em 360/390, 768, 900, 1024 e 1440 px CSS, sem overflow horizontal global ou conteúdo/ação principal cortado.
- [ ] S22 Ultra físico validado em retrato e paisagem, incluindo drawer, teclado virtual e diálogos representativos.
- [ ] Ações representativas de despesas, receitas/recebíveis, orçamento, carteira, patrimônio, metas, templates e configurações concluídas com dados de teste.
- [x] Temas claro/escuro, estado de loading, foco e alvos de toque verificados.
- [ ] Estados de erro/vazio verificados.
- [x] Desktop >= 1024 px mantém navegação, tabelas e ações existentes.
- [ ] `npm run build`, `npm run lint` e `npm test -- --reporter=dot` passam; a suíte permanece em **161 testes aprovados** ou o novo total é explicitamente reportado.

**Tests**: E2E manual (navegador + dispositivo físico); regressão unitária Vitest.
**Gate**: `npm run build`; `npm run lint`; `npm test -- --reporter=dot`.
**Verify**: Registrar aprovação de cada rota/orientação e o resultado dos três comandos; qualquer caso sem dispositivo físico deve ser identificado como não validado, não como aprovado.

---

## Mapa de execução e dependências

| Tarefa | Depends on | Diagrama | Status |
|--------|------------|----------|--------|
| T1 | None | Início da fundação | ✅ |
| T2 | T1 | T1 → T2 | ✅ |
| T3 | T2 | T2 → T3 | ✅ |
| T4 | T1, T2, T3 | T1/T2/T3 → T4 | ✅ |
| T5 | None | Área independente, após fundação por sequência de execução | ✅ |
| T6 | None | Área independente, após fundação por sequência de execução | ✅ |
| T7 | None | Componente independente, após fundação por sequência de execução | ✅ |
| T8 | None | Área independente, após fundação por sequência de execução | ✅ |
| T9 | None | Componente independente, após fundação por sequência de execução | ✅ |
| T10 | None | Área independente, após fundação por sequência de execução | ✅ |
| T11 | None | Área independente, após fundação por sequência de execução | ✅ |
| T12 | None | Componente independente, após fundação por sequência de execução | ✅ |
| T13 | None | Componente independente, após fundação por sequência de execução | ✅ |
| T14 | None | Componente independente, após fundação por sequência de execução | ✅ |
| T15 | None | Área independente, após fundação por sequência de execução | ✅ |
| T16 | None | Área independente, após fundação por sequência de execução | ✅ |
| T17 | None | Área independente, após fundação por sequência de execução | ✅ |
| T18 | None | Componente independente, após fundação por sequência de execução | ✅ |
| T19 | None | Componente independente, após fundação por sequência de execução | ✅ |
| T20 | None | Componente independente, após fundação por sequência de execução | ✅ |
| T21 | None | Componente independente, após fundação por sequência de execução | ✅ |
| T22 | T1–T21 | T1–T21 → T22 | ⚠️ Parcial |

**Granularity check**: Cada tarefa de implementação tem um componente ou uma área/tela como entrega; tarefas que agrupam mais de um arquivo limitam-se ao mesmo fluxo de tela. Nenhuma tarefa contém regras de negócio ou operações Dataverse.

## Validação de co-localização de testes

| Tarefas | Camada | Cobertura automatizada existente | Tests na tarefa | Status |
|---------|--------|----------------------------------|-----------------|--------|
| T1–T21 | Layout/componentes React e Tailwind | Nenhuma matriz de teste UI/E2E ou harness de componentes configurado; gates disponíveis são build/lint | none automatizado + verificação manual mobile/desktop | ✅ Consistente |
| T22 | Aplicação integrada | Vitest: 9 arquivos/161 testes no baseline; navegador/dispositivo físico para UI | E2E manual + suíte unitária existente | ✅ Consistente |

---

## Rastreabilidade de requisitos

| Requirement ID | Tarefas |
|----------------|---------|
| MOB-01 | T1, T2, T3, T4, T22 |
| MOB-02 | T5–T8, T10–T17, T22 |
| MOB-03 | T5–T7, T10–T13, T15–T17, T22 |
| MOB-04 | T5–T7, T10, T15–T16, T18–T22 |
| MOB-05 | T3, T5–T6, T8–T9, T11, T14, T18–T22 |
| MOB-06 | T1, T4, T5–T21, T22 |
| MOB-07 | T4, T22 |

**Coverage:** 7 requisitos mapeados; 22 tarefas planejadas; nenhum requisito sem tarefa de implementação ou validação.

**Registro parcial de T22**: As nove rotas foram verificadas em 360, 390, 768, 900, 1024 e 1440 px em retrato e em 844, 900 e 1024 px em paisagem; não houve overflow horizontal global e os títulos corresponderam às rotas após aguardar a renderização. Drawer, navegação para as nove áreas, formulário de nova receita, rolagem do diálogo em viewport de 360 × 640 px, campos/selects com 44 px, seleção por teclado e alternância de temas claro/escuro foram verificados em navegador. Desktop >=1024 px manteve shell/sidebar e tabela.

Gates: `npm run build` passou (com aviso existente de chunk acima de 500 kB); `npm test -- --reporter=dot` passou com 9 arquivos e 161 testes; ESLint direcionado para `input.tsx` e `select.tsx` passou. A execução global do lint reportou 42 erros e 1 aviso preexistentes; não foram alterados arquivos fora do escopo para corrigir dívida não relacionada.

Limitações restantes: as ações com gravação não foram executadas porque as fontes Dataverse ficaram em estado “Carregando...” no host local; não foram usados registros reais para testes de escrita. Estados de erro/vazio também não puderam ser exercitados nesse ambiente. O teste físico no S22 Ultra (toque, rotação e teclado virtual) continua pendente. A tentativa de abrir o app publicado redirecionou para autenticação Microsoft, então o runtime publicado não foi verificado no navegador.

**Publicação**: o Power Apps CLI confirmou o push da aplicação configurada; uma segunda execução com validação TLS habilitada também confirmou sucesso. URL fornecida pelo CLI: https://apps.powerapps.com/play/e/48fe6f65-19de-eb89-ae65-f3045614b74e/app/16517052-9248-4e2a-a08f-a21a60efdb33?tenantId=372ee9e0-9ce0-4033-a64a-c07073a91ecd&hint=ace80750-ab15-432c-8c2e-4dbf483831f6&sourcetime=1793060685242. T22 permanece parcial apenas pelas limitações acima.

## Ajustes após feedback mobile — 2026-10-29

- **Cadastro de ativo / Tipo após Nome**: mantidos estado, opções e bloqueio de alteração do tipo para ativos com posição/saldo. O Tipo usa seletor nativo abaixo de 1024 px; desktop mantém Radix. A biblioteca instalada fecha o menu em resize, reproduzido ao expandir a viewport de 390 × 520 para 390 × 844 após preencher Nome. Não foi reproduzido o fechamento definitivo do diálogo descrito no aparelho; a troca do controle remove a dependência desse menu no mobile. No navegador, selecionar Ação/FII/Renda Fixa após preencher Nome preservou o nome, o diálogo permaneceu aberto e foi possível cancelar/reabrir.
- **Overflow da Carteira**: fixture com categorias e valores reproduziu largura de página de 657 px para viewport de 390 px, causada pelas larguras intrínsecas dos canvases Atual/Meta. Contêineres posicionados e `min-w-0` nos itens flex/grid permitem o encolhimento correto. Após o ajuste, nenhuma das larguras 360, 390, 768, 900, 1024 e 1440 px excedeu a viewport, incluindo nomes longos de categoria.
- **Tendência**: no mobile, gráfico com largura mínima de 720 px e altura de 320 px; a região de rolagem mede cerca de 294 px a 390 px de viewport. Rolagem local confirmada por teclado e gesto horizontal do mouse, com `scrollLeft` de 240 px sem deslocamento horizontal da página. Desktop mantém largura fluida e altura anterior.
- **Gates**: build aprovado com o aviso existente de chunk grande; Vitest com 9 arquivos e 161 testes aprovados. ESLint dos três componentes comparado com HEAD: Tendência sem erros; cadastro com os mesmos 3 erros preexistentes e alocação com o mesmo erro preexistente. Nenhum diagnóstico novo.
- **Limitações e limpeza**: verificações com componentes reais e dados fictícios isolados, sem gravações Dataverse. Fixtures temporárias removidas; nenhum pacote instalado. Sem deploy/commit nesta correção. Teste físico do teclado/seletor Android continua necessário para confirmar o relato original.
