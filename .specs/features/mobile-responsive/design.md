# Aplicação Responsiva para Celular — Design

**Spec**: `.specs/features/mobile-responsive/spec.md`  
**Status**: Approved

---

## Visão da arquitetura

Manter a aplicação React, as rotas e as regras de negócio existentes. A adaptação acontece na camada de apresentação: o shell decide entre navegação desktop e mobile; páginas reorganizam controles e conteúdo; listas densas usam apresentação em cartões no celular e preservam tabelas no desktop. As operações continuam usando os mesmos estados, handlers e serviços.

```text
AppShell
├── Sidebar desktop (viewport >= 1024 CSS px)
├── Header
│   └── Botão de navegação mobile (viewport < 1024 CSS px)
├── MobileNavigationDrawer (Dialog Radix existente)
└── main com rolagem vertical e padding responsivo
    └── rota atual (mesmos dados, regras e handlers)
        ├── cartões e controles reorganizados
        ├── lista adaptada para mobile OU tabela desktop
        └── formulários, diálogos e gráficos existentes
```

O breakpoint de navegação mobile deve ser **1024 px CSS**. Isso mantém o menu recolhível em retrato e paisagem no S22 Ultra, mesmo quando a largura em paisagem excede o breakpoint `md` atual (768 px). A sidebar desktop permanece nas telas amplas. Os demais breakpoints continuam locais às páginas, sem redefinir a escala global do Tailwind.

## Decisões de interação e layout

### Shell e navegação

- Manter as nove rotas e o `navItems` como fonte única para sidebar e drawer; extrair a configuração de navegação para um módulo compartilhado apenas se necessário para evitar listas divergentes.
- Abaixo de 1024 px CSS, mostrar no cabeçalho um botão de menu com ícone Lucide, nome acessível e alvo mínimo de 44 × 44 px. Manter título da rota e alternância de tema.
- Abrir um drawer lateral pelo lado esquerdo usando `Dialog`/`DialogContent` de Radix já instalado. O drawer contém marca, nove links, indicação da rota atual e botão de fechar.
- Ao selecionar um link, navegar para a rota e fechar o drawer. Fechar também por Escape, clique no overlay e controle de fechar; manter foco contido e devolvê-lo ao botão que abriu o menu.
- Em telas >= 1024 px CSS, manter a sidebar atual e não mostrar o botão mobile.
- Shell usa a altura dinâmica da viewport para evitar que a barra do navegador e o teclado deixem conteúdo inacessível. A rolagem vertical principal permanece em `main`; incluir espaçamento inferior/topo que respeite `safe-area-inset-*` quando disponível.
- Reduzir o padding de conteúdo no mobile (referência: `p-4`, contra `p-6` atual) e preservar o padding desktop. Títulos e grupos de ação podem quebrar em linhas; nenhuma ação pode depender de hover.

### Conteúdo e controles

- Reorganizar títulos, botões, filtros e seletores em uma coluna quando não couberem na largura disponível. Controles de filtro devem ocupar a largura disponível no mobile; ações longas podem quebrar de forma previsível e manter a ação principal evidente.
- Manter os grids de cartões existentes em uma coluna nas larguras estreitas. Permitir duas colunas somente quando houver espaço suficiente para preservar leitura de rótulos, valores e controles; não forçar um layout compacto universal.
- Manter a ordem e hierarquia de conteúdo atuais. Ajustes de tamanho tipográfico devem priorizar valores financeiros legíveis, controles de formulário e ausência de truncamento; abreviar somente texto auxiliar quando a informação completa continuar acessível.
- Dar aos alvos interativos mobile ao menos 44 × 44 px CSS sempre que não exigir reestruturação desproporcional. Em especial, ampliar área de toque de botões de ícone e manter distância entre ações destrutivas e comuns.
- Não introduzir barra inferior fixa: a aplicação tem nove áreas e já possui um padrão de navegação lateral; o drawer dá acesso completo sem reservar espaço permanente da viewport.

### Listas e dados densos

- Manter as tabelas desktop e criar apresentação mobile por registro para as tabelas de Despesas, Receitas, parcelas “A Receber” e ajustes manuais do Patrimônio. Exibir rótulos junto aos valores necessários para a leitura de cada cartão.
- Reaproveitar os mesmos registros, ordenação, estados vazio/carregando, filtragem, handlers de edição/exclusão/confirmação e regras de disponibilidade de ações. A mudança é apenas de apresentação; evitar duplicar a lógica de operações.
- Usar renderizações desktop/mobile mutuamente exclusivas por breakpoint. A versão oculta não deve permanecer na ordem de foco nem expor controles duplicados a tecnologias assistivas.
- Não transformar em lista tabular o planejamento de orçamento já apresentado como cartões por categoria. Preservar esse padrão e ajustar apenas largura, campos e ações se o teste mobile encontrar overflow.
- Inspecionar a lista por categoria/ativo da Carteira e as listas de Metas e Templates durante implementação. Preservar seus componentes em cartão se já couberem; reorganizar somente os elementos que efetivamente excederem a viewport.
- A prévia de importação CSV é uma exceção: preservar a grade tabular para comparar colunas e duplicidades, com rolagem horizontal confinada à prévia, indicação perceptível da rolagem e controles de importação alcançáveis. Não permitir que a rolagem se propague à página.
- Pesquisa e filtros permanecem antes da lista e empilham no mobile. Nenhum dado ou ação atualmente disponível pode ser removido da apresentação mobile.

### Formulários, diálogos e menus

- Reutilizar os formulários e diálogos atuais; não criar fluxos ou validações paralelos.
- Ajustar campos lado a lado para uma coluna em larguras estreitas; manter duas colunas apenas quando cada controle continuar legível e operável. Rótulos, erros, ajuda e botões continuam associados ao respectivo campo.
- Adequar `DialogContent` à largura útil do mobile, respeitar a altura dinâmica disponível e manter rolagem interna vertical. Cabeçalho, conteúdo e ações devem continuar alcançáveis com teclado virtual aberto; tornar ações sticky apenas se o teste no dispositivo confirmar que a rolagem normal não basta.
- Preservar diálogos deliberadamente amplos, como importação CSV, usando seu layout específico em vez de impor dimensões estreitas globais.
- Preservar `Select`, `Tabs` e popovers Radix existentes; verificar posicionamento, limites do viewport e área de toque no dispositivo. Abas horizontais devem caber ou permitir rolagem local claramente identificável sem provocar overflow global.
- Exceção após feedback de 29/10: o campo Tipo do cadastro de ativo usa `select` nativo abaixo de 1024 px, com as mesmas opções, valor e bloqueio de edição. O menu Radix fecha em eventos de resize; o controle nativo evita essa dependência durante o recolhimento do teclado após preencher Nome. Desktop mantém Radix e somente uma apresentação fica visível/focável por vez.

### Dashboard, gráficos e cartões

- Preservar os cinco KPIs, valores e links atuais. Em mobile, empilhar os cards ou usar duas colunas apenas após verificar que moeda e rótulos não ficam truncados.
- Preservar séries, legenda, tooltip e regras dos gráficos. `DashboardTrendChart` já usa Chart.js responsivo com proporção controlada pelo contêiner; manter essa abordagem e ajustar altura, espaçamento de legenda ou densidade visual somente se a validação no S22 Ultra apontar colisão ou baixa legibilidade.
- Após feedback de 29/10, a Tendência usa área de desenho de no mínimo 720 px de largura e 320 px de altura abaixo de 1024 px, com instrução de deslizar e rolagem horizontal restrita ao gráfico (também acessível por teclado). Desktop preserva altura de 288 px e largura fluida, sem mínimo adicional.
- As roscas Atual/Meta da Carteira mantêm contêineres posicionados e itens flex/grid com `min-width: 0`, permitindo que os canvases diminuam com a viewport sem ampliar a página. A tabela de alocação mantém rolagem local quando necessário.
- Garantir que os gráficos de barras, rosca e patrimônio usem contêiner responsivo e não imponham largura mínima à página. Não alterar fórmulas nem agregar novas interações financeiras.
- Manter estados de carregamento, erro e vazio dentro da mesma largura e hierarquia visual do conteúdo normal.

## Reutilização de código

| Recurso existente | Localização | Uso no design |
|-------------------|-------------|---------------|
| Shell, rotas e título de página | `PersonalApp/src/components/layout/AppShell.tsx` | Aplicar breakpoint de shell, altura dinâmica e padding responsivo sem alterar rotas |
| Sidebar e configuração dos nove destinos | `PersonalApp/src/components/layout/Sidebar.tsx` | Reusar rotas, ícones e estado ativo; compartilhar os itens com o drawer mobile |
| Cabeçalho e alternância de tema | `PersonalApp/src/components/layout/Header.tsx` | Acrescentar o botão mobile e preservar título/tema |
| Dialog Radix já integrado | `PersonalApp/src/components/ui/dialog.tsx` | Base acessível para o drawer e ajuste responsivo dos diálogos existentes |
| Tabela e wrapper de overflow | `PersonalApp/src/components/ui/table.tsx` | Manter para desktop e prévia CSV; não depender de scroll horizontal global em listas de operação |
| Botão, Select e Tabs baseados em Radix | `PersonalApp/src/components/ui/button.tsx`, `select.tsx`, `tabs.tsx` | Preservar aparência, foco e semântica; ajustar alvos, alinhamento e overflow mobile |
| Cartões de alocação e orçamento | `PersonalApp/src/components/budget/BudgetPlanGrid.tsx`, `BudgetCategoryCard.tsx` | Preservar grade de cartões existente; validar formulário inline no mobile |
| Recebíveis por parcela | `PersonalApp/src/components/incomes/ReceivablesTable.tsx` | Adaptar representação do registro e manter status, busca e ações atuais |
| Ajustes manuais patrimoniais | `PersonalApp/src/components/wealth/ManualAdjustmentsTable.tsx` | Adaptar a tabela sem alterar tipos de ajuste ou disponibilidade de edição |
| KPIs e tendência do dashboard | `PersonalApp/src/components/dashboard/DashboardKpiCards.tsx`, `DashboardTrendChart.tsx` | Preservar estados, conteúdo, dados e comportamento Chart.js |
| Prévia de importação tabular | `PersonalApp/src/components/expenses/ImportExpensesDialog.tsx` | Preservar rolagem interna sincronizada da grade e controles do processo de importação |
| Tema e tokens atuais | `PersonalApp/src/index.css` | Preservar paletas clara/escura e variáveis existentes; nenhuma troca de marca ou fonte |

## Superfícies previstas para validação/implementação

| Área | Estrutura já observada | Adaptação a validar |
|------|------------------------|--------------------|
| Dashboard | KPIs, gráficos e tabela de maiores despesas | Shell/padding; cards e cada gráfico sem overflow ou perda de leitura |
| Despesas | KPIs, filtros e tabela com sete colunas | Filtros e ações empilhados; cartões de despesa mobile |
| Receitas | Abas, KPIs, filtros, tabela e parcelas a receber | Abas operáveis; cartões separados para receitas e parcelas; ações existentes preservadas |
| Orçamento | Resumos e cartões editáveis por categoria | Uma coluna em largura estreita; inputs e auto-save continuam operáveis por toque |
| Carteira | Abas, KPIs, alocação, ativos e diálogos operacionais | Conteúdo e abas sem corte; preservar cartões/listas existentes e controles de cotações |
| Patrimônio | Resumos, gráfico e tabela de ajustes | Gráfico responsivo; cartões mobile para ajustes e mesmas ações disponíveis |
| Metas | KPIs e cartões de metas | Refluxo dos cartões e ações sem truncar valores ou controles |
| Templates | Lista e diálogos de CRUD | Ações e formulário alcançáveis; adaptar apresentação se necessário |
| Configurações | Formulários e controles em grids | Empilhar grids/campos estreitos e manter salvar/edição acessíveis |

## Dados e integração

Nenhuma mudança de modelo, serviço, schema Dataverse, cálculo, filtro de negócio, persistência ou chamada de Flow. A camada mobile consome os mesmos props e estado que a visualização desktop; alterações de código ficam limitadas ao shell, componentes visuais compartilhados e apresentações de listas que necessitam cartões.

## Tratamento de erro e acessibilidade

- Manter os tratamentos atuais de loading, erro e vazio; não ocultar mensagens sob menus, teclado ou rodapé fixo.
- Usar semântica de diálogo existente no Radix para foco, Escape e retorno do foco. Links de navegação mantêm `NavLink` e estado ativo sem depender apenas da cor.
- Botões que contêm apenas ícone recebem nome acessível. Alvos de toque, foco visível, contraste dos dois temas e rótulos de formulário continuam requisitos.
- Respeitar movimento reduzido se forem adicionadas transições ao drawer; preferir propriedades de transform/opacity e não animar dimensões do conteúdo.

## Decisões técnicas

| Decisão | Escolha | Motivo |
|---------|---------|--------|
| Breakpoint do shell | Sidebar a partir de 1024 px CSS; drawer abaixo | Mantém navegação mobile em retrato e paisagem no S22 Ultra |
| Componente do drawer | Radix Dialog já instalado | Reusa dependência e modelo de foco acessível, sem pacote novo |
| Dados e lógica | Mesmos estados, handlers e serviços para ambas as apresentações | Evita divergência funcional entre mobile e desktop |
| Layout de tabelas operacionais | Cartões mobile; tabela desktop | Evita exigir leitura de várias colunas simultâneas em tela estreita |
| CSV tabular | Overflow local na prévia existente | Comparação por coluna é essencial para decidir importação/duplicidade |
| Cores e tipografia | Manter tokens e tema atuais | O escopo é responsividade, não redesign |
| Cobertura de dispositivos | CSS viewport + S22 Ultra físico | Breakpoints e teclado dependem da viewport real, não da resolução física do aparelho |

## Riscos e mitigação

| Risco | Mitigação |
|------|-----------|
| Menus, seletores ou diálogos ficarem atrás do teclado/fora da viewport | Validar cada overlay com teclado aberto, em retrato e paisagem; usar altura dinâmica e scroll interno |
| Representações de tabela duplicarem ações ou foco | Compartilhar dados/handlers, renderizar somente a variante visível e verificar navegação por teclado/leitor de tela |
| Paisagem cruzar breakpoint e mostrar sidebar ao usuário do celular | Manter breakpoint do shell em 1024 px e validar largura CSS do aparelho |
| Overflow residual em dados longos, moeda ou botões | Validar todas as rotas e estados reais; quebrar texto ou reorganizar conteúdo, sem mascarar overflow do `body` |
| Cards operacionais acumularem altura excessiva | Priorizar identificação, valor e ação principal no primeiro nível; preservar dados complementares no mesmo registro |

## Plano de validação visual e funcional

1. Viewports de navegador em 360, 384/390, 768, 900, 1024 e 1440 px CSS; nenhuma rolagem horizontal do documento em todas as rotas.
2. S22 Ultra físico em retrato e paisagem, com zoom padrão do navegador. Validar header/drawer, estados ativos, rolagem, campos, diálogos, teclado virtual e orientação.
3. Executar operações existentes representativas de cada área: criar/editar/excluir despesa; filtrar e criar receita; localizar e confirmar parcela; editar alocação e observar auto-save; usar uma ação de ativo/cotação; registrar/editar ajuste patrimonial; aportar em meta; aplicar template; editar preferência.
4. Validar loading, erro e vazio em pelo menos listas/tabelas e gráficos, além de textos longos e valores monetários largos.
5. Repetir navegação, listas e operações em desktop >= 1024 px; comparar com o comportamento atual.
6. Conferir temas claro/escuro, foco por teclado, alvos de toque >= 44 px e ausência de controles duplicados no accessibility tree.

## Mapeamento para requisitos

| Requirement ID | Decisão/área do design |
|----------------|------------------------|
| MOB-01 | Shell e navegação: drawer mobile derivado da lista compartilhada de nove rotas |
| MOB-02 | Conteúdo e listas: layouts estreitos, registros completos e sem overflow global |
| MOB-03 | Operações existentes: mesmos dados, handlers, serviços e regras em todas as rotas |
| MOB-04 | Formulários e diálogos: uma coluna, altura dinâmica, rolagem interna e teclado acessível |
| MOB-05 | Gráficos e controles: contêiner responsivo, abas/filtros acessíveis e alvos de toque |
| MOB-06 | Sidebar e aparência desktop preservadas a partir do breakpoint amplo |
| MOB-07 | Reflow por viewport/orientação, sem versão separada ou regras de negócio distintas |

## Fora deste design

- Implementar uma PWA, navegação inferior fixa ou fluxo nativo.
- Adicionar dependências de drawer/sheet, persistência local ou comportamento offline.
- Alterar regras financeiras, serviços Dataverse, integrações, identidade visual ou conteúdo de negócio.
- Converter toda tabela do desktop em cartões ou introduzir um framework genérico de listas antes de identificar necessidade concreta.
