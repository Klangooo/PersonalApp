# Portfolio Reformulation — Tasks

**Design**: `.specs/features/portfolio-reformulation/design.md`
**Status**: Approved

---

## Execution Plan

```
Phase 1: Dataverse + Models (Sequential — tudo depende disso)
──────────────────────────────────────────────────────────────
T01 → T02 → T03

Phase 2: Helpers + Lógica Pura (Paralelo após T03)
──────────────────────────────────────────────────────────────
         ┌→ T04 (portfolio-helpers expandido)
T03 ─────┤
         └→ T05 (datamodel-manifest atualizado)

Phase 3: Componentes de Formulário (Paralelo após T04)
──────────────────────────────────────────────────────────────
         ┌→ T06 (AssetFormDialog refatorado)
T04 ─────┼→ T07 (RfContributionFormDialog)
         └→ T08 (AllocCategoryFormDialog)

Phase 4: Componentes de Display (Paralelo após T04, independentes entre si)
──────────────────────────────────────────────────────────────
         ┌→ T09 (PortfolioKPIs)
T04 ─────┼→ T10 (AllocationCard + RedistributionModal)
         └→ T11 (CategoryAssetList)

Phase 5: Orquestração + Integração (Sequential após phases 3 e 4)
──────────────────────────────────────────────────────────────
T06+T07+T08+T09+T10+T11 → T12 (PortfolioPage refatorado)

Phase 6: Power Automate Flows (Independente — pode rodar em paralelo com phases 3-5)
──────────────────────────────────────────────────────────────
T03 ──→ T13 (Flow de cotações brapi.dev)
T03 ──→ T14 (Flow de rendimento RF via BCB)

Phase 7: Validação End-to-End
──────────────────────────────────────────────────────────────
T12 + T13 + T14 → T15 (smoke test manual + update de spec traceability)
```

---

## Task Breakdown

---

### T01: Criar tabelas Dataverse — `cr6ca_alloc_categories` e `cr6ca_rf_contribution`

**What**: Criar as duas novas tabelas no ambiente Dataverse com todos os campos definidos no design, incluindo o relacionamento lookup de `cr6ca_rf_contribution` para `cr6ca_assets`.

**Where**: Dataverse (Power Apps Studio / Power Platform Admin) + `.datamodel-manifest.json`

**Depends on**: Nenhuma

**Reuses**: Convenção de nomes `cr6ca_*` já em uso; estrutura de `.datamodel-manifest.json` do projeto

**Requirements**: PTFL-09, PTFL-04

**Done when**:
- [ ] Tabela `cr6ca_alloc_categories` criada com campos: `cr6ca_name` (string, required), `cr6ca_color` (string, optional, maxLen 7), `cr6ca_target_pct` (decimal, optional)
- [ ] Tabela `cr6ca_rf_contribution` criada com campos: `cr6ca_name` (string, required), `cr6ca_principal` (money, required), `cr6ca_contribution_date` (date-only, required), `cr6ca_current_value` (money, optional), `cr6ca_last_calc_date` (datetime UTC, optional)
- [ ] Lookup `cr6ca_assetid` criado em `cr6ca_rf_contribution` apontando para `cr6ca_assets` (required, schema: `Cr6ca_AssetId`)
- [ ] Ambas as tabelas verificadas como ativas no ambiente
- [ ] `.datamodel-manifest.json` atualizado com as entradas das duas novas tabelas (conforme template do design)

**Tests**: none
**Gate**: build (`npm run build` no diretório `PersonalApp/`)

---

### T02: Adicionar novos campos nas tabelas existentes (`cr6ca_assets` e `cr6ca_positions`)

**What**: Adicionar os 5 novos campos em `cr6ca_assets` e os 2 novos campos em `cr6ca_positions` no Dataverse.

**Where**: Dataverse + `.datamodel-manifest.json`

**Depends on**: T01 (mesma sessão de alterações Dataverse para garantir consistência)

**Reuses**: Campos existentes como referência de tipo e convenção de nomes

**Requirements**: PTFL-01, PTFL-03, PTFL-06, PTFL-15

**Done when**:
- [ ] `cr6ca_assets` com novos campos: `cr6ca_rf_subtype` (choice: 1=Caixinha, 2=TesouroDireto, 3=CDB, 4=LCI, 5=LCA, 6=Outro), `cr6ca_rf_indexer` (choice: 1=CDI, 2=SELIC, 3=IPCA, 4=TaxaFixa), `cr6ca_rf_rate` (decimal, optional), `cr6ca_price_fetch_error` (boolean, optional), lookup `cr6ca_alloc_categoryid` → `cr6ca_alloc_categories` (optional)
- [ ] `cr6ca_positions` com novos campos: `cr6ca_daily_change` (decimal, optional), `cr6ca_daily_change_pct` (decimal, optional)
- [ ] `.datamodel-manifest.json` NÃO precisa documentar `cr6ca_target_allocation` como removido — apenas marcar como deprecated via comentário ou nota no arquivo

**Tests**: none
**Gate**: build (`npm run build`)

---

### T03: Regenerar models e services gerados (`power-apps generate`)

**What**: Executar o comando de geração de código do Power Apps para regenerar todos os models e services afetados pelas mudanças no Dataverse, e criar os novos arquivos para as duas novas tabelas.

**Where**: `PersonalApp/src/generated/models/` e `PersonalApp/src/generated/services/`

**Depends on**: T01, T02

**Reuses**: Arquivos gerados existentes como referência de estrutura

**Requirements**: PTFL-01, PTFL-03, PTFL-04, PTFL-09

**Done when**:
- [ ] `Cr6ca_assetsModel.ts` regerado com os novos campos RF e `cr6ca_alloc_categoryid`
- [ ] `Cr6ca_positionsModel.ts` regerado com `cr6ca_daily_change` e `cr6ca_daily_change_pct`
- [ ] `Cr6ca_alloc_categoriesModel.ts` criado com interface `Cr6ca_alloc_categories`
- [ ] `Cr6ca_alloc_categoriesService.ts` criado com `create`, `update`, `delete`, `get`, `getAll`
- [ ] `Cr6ca_rf_contributionsModel.ts` criado com interface `Cr6ca_rf_contributions`
- [ ] `Cr6ca_rf_contributionsService.ts` criado com `create`, `update`, `delete`, `get`, `getAll`
- [ ] `src/generated/index.ts` atualizado com exports dos novos arquivos
- [ ] `npm run build` sem erros de TypeScript

**Tests**: none
**Gate**: build (`npm run build`)

---

### T04: Expandir `portfolio-helpers.ts` com funções puras de RF, alocação e redistribuição [P]

**What**: Adicionar todas as novas funções puras ao `portfolio-helpers.ts` conforme definido no design, mantendo as funções existentes intactas. Escrever testes unitários para todas as novas funções.

**Where**: `PersonalApp/src/lib/portfolio-helpers.ts` + `PersonalApp/src/lib/__tests__/portfolio-helpers.test.ts` (novo)

**Depends on**: T03

**Reuses**: `portfolio-helpers.ts` existente (`AssetType`, `assetTypeLabel`, `assetTypeColor`); padrão de testes de `expense-helpers.test.ts`

**Requirements**: PTFL-02, PTFL-05, PTFL-11, PTFL-12, PTFL-13

**Done when**:
- [ ] Tipo `AssetRow` exportado com todos os campos do design
- [ ] Tipo `CategoryAllocation` e `RedistributionSuggestion` exportados
- [ ] `calcRfContribution(c)` — calcula profitLoss e % a partir de `current_value` e `principal`
- [ ] `calcRfAssetSummary(contributions[])` — agrega totais de um ativo RF
- [ ] `calcCategoryAllocations(categories, assetRows, totalValue)` — calcula % atual e desvio por categoria
- [ ] `suggestRedistribution(allocations, availableAmount, totalCurrentValue)` — algoritmo proporcional ao déficit
- [ ] `rfSubtypeLabel(n)` e `rfIndexerLabel(n)` — labels legíveis
- [ ] `isStalePrice(lastUpdated)` — retorna true se > 2 dias sem atualização
- [ ] `nextCategoryColor(usedColors[])` + `CATEGORY_COLOR_PALETTE` — paleta de 8 cores
- [ ] Arquivo de testes `portfolio-helpers.test.ts` criado com cobertura de:
  - `calcRfContribution` (com e sem current_value)
  - `calcRfAssetSummary` (múltiplos aportes, aporte único, lista vazia)
  - `suggestRedistribution` (caso normal, todas categorias no alvo, valor = 0)
  - `isStalePrice` (atualizado hoje, atualizado há 1 dia, atualizado há 3 dias, undefined)
- [ ] `npm run test` passa sem erros

**Tests**: unit (Vitest)
**Gate**: quick (`npm run test`)

---

### T05: Atualizar `.datamodel-manifest.json` com novas tabelas completas [P]

**What**: Garantir que o `.datamodel-manifest.json` na raiz do projeto reflete as duas novas tabelas com todos os campos e relacionamentos, necessário para os serviços gerados funcionarem corretamente.

**Where**: `C:\Users\BRFESOA1\OneDrive - ABB\Projects\PersonalApp\.datamodel-manifest.json`

**Depends on**: T01, T02

**Reuses**: Estrutura existente do arquivo (ver `cr6ca_receivable` como referência)

**Requirements**: PTFL-04, PTFL-09

**Done when**:
- [ ] Entrada `cr6ca_alloc_categories` adicionada com todos os campos e sem relacionamentos
- [ ] Entrada `cr6ca_rf_contribution` adicionada com campos e relacionamento para `cr6ca_assets`
- [ ] JSON válido (sem erros de parsing)
- [ ] `npm run build` sem erros

**Tests**: none
**Gate**: build (`npm run build`)

---

### T06: Refatorar `AssetFormDialog.tsx` [P]

**What**: Refatorar o formulário de ativo para: (1) remover campo `targetAllocation`, (2) adicionar picker de categoria de alocação (obrigatório para todos os tipos), (3) adicionar campos condicionais de RF (`rf_subtype`, `rf_indexer`, `rf_rate`) exibidos apenas quando tipo = Renda Fixa.

**Where**: `PersonalApp/src/components/portfolio/AssetFormDialog.tsx`

**Depends on**: T04

**Reuses**: Estrutura de form existente do arquivo; `Select`, `Input`, `Label` (shadcn); `AssetType` de `portfolio-helpers.ts`

**Requirements**: PTFL-01, PTFL-03, PTFL-10

**Done when**:
- [ ] Campo `targetAllocation` removido do form e do payload
- [ ] Prop `categories: Cr6ca_alloc_categories[]` adicionada à interface `Props`
- [ ] Select de categoria adicionado (obrigatório) com as categorias disponíveis
- [ ] Bloco condicional RF: quando `type === AssetType.RendaFixa`, exibir Select de `rf_subtype`, Select de `rf_indexer`, Input de `rf_rate`
- [ ] Payload de create/update inclui `cr6ca_rf_subtype`, `cr6ca_rf_indexer`, `cr6ca_rf_rate` (quando RF) e lookup de categoria via `"cr6ca_AllocCategory@odata.bind"`
- [ ] Modo de edição popula corretamente todos os novos campos
- [ ] `npm run build` sem erros de TypeScript

**Tests**: none
**Gate**: build (`npm run build`)

---

### T07: Criar `RfContributionFormDialog.tsx` [P]

**What**: Novo dialog para adicionar e editar aportes de renda fixa (`cr6ca_rf_contributions`): campos de valor principal (R$) e data do aporte. Nome do registro é gerado automaticamente.

**Where**: `PersonalApp/src/components/portfolio/RfContributionFormDialog.tsx` (novo arquivo)

**Depends on**: T04

**Reuses**: Padrão de form de `PositionFormDialog.tsx` (estrutura useState + handleSubmit); `Dialog`, `Input`, `Label`, `Button` (shadcn); `Cr6ca_rf_contributionsService`

**Requirements**: PTFL-04

**Done when**:
- [ ] Props: `{ open, onOpenChange, assetId, assetName, contribution: Cr6ca_rf_contributions | null, onSaved }`
- [ ] Campos: `principal` (number input, obrigatório), `contribution_date` (date input, obrigatório, default = hoje)
- [ ] Nome auto-gerado: `"${assetName} — ${contribution_date}"` no payload
- [ ] Create: `Cr6ca_rf_contributionsService.create()` com bind para `cr6ca_assets`
- [ ] Edit: `Cr6ca_rf_contributionsService.update()` com campos alterados
- [ ] Estado de erro exibido inline
- [ ] `npm run build` sem erros

**Tests**: none
**Gate**: build (`npm run build`)

---

### T08: Criar `AllocCategoryFormDialog.tsx` [P]

**What**: Novo dialog para criar e editar categorias de alocação (`cr6ca_alloc_categories`): campos de nome e cor (paleta de 8 cores pré-definidas com fallback de cor automática).

**Where**: `PersonalApp/src/components/portfolio/AllocCategoryFormDialog.tsx` (novo arquivo)

**Depends on**: T04

**Reuses**: Padrão de form existente; `Dialog`, `Input`, `Label`, `Button` (shadcn); `nextCategoryColor`, `CATEGORY_COLOR_PALETTE` de `portfolio-helpers.ts`; `Cr6ca_alloc_categoriesService`

**Requirements**: PTFL-09

**Done when**:
- [ ] Props: `{ open, onOpenChange, category: Cr6ca_alloc_categories | null, onSaved, usedColors: string[] }`
- [ ] Campos: `name` (text input, obrigatório), cor (botões de seleção com as 8 cores da paleta; cor automática pré-selecionada via `nextCategoryColor`)
- [ ] Create: `Cr6ca_alloc_categoriesService.create()`
- [ ] Edit: `Cr6ca_alloc_categoriesService.update()`
- [ ] Estado de erro exibido inline
- [ ] `npm run build` sem erros

**Tests**: none
**Gate**: build (`npm run build`)

---

### T09: Criar `PortfolioKPIs.tsx` [P]

**What**: Extrair os 4 cards de KPI do `PortfolioPage` atual para um componente dedicado que recebe `totalInvested` e `currentValue` como props e calcula/exibe lucro/perda.

**Where**: `PersonalApp/src/components/portfolio/PortfolioKPIs.tsx` (novo arquivo)

**Depends on**: T04

**Reuses**: Código HTML/JSX dos 4 KPI cards que já existe no `PortfolioPage.tsx` atual; `Card`, `CardContent`, `CardHeader`, `CardTitle` (shadcn); `formatBRL`

**Requirements**: PTFL-02, PTFL-05

**Done when**:
- [ ] Props: `{ totalInvested: number; currentValue: number }`
- [ ] Exibe: Total Investido, Valor Atual, Lucro/Perda (R$), Lucro/Perda (%)
- [ ] Lucro positivo = verde, negativo = vermelho (igual ao atual)
- [ ] `npm run build` sem erros

**Tests**: none
**Gate**: build (`npm run build`)

---

### T10: Criar `AllocationCard.tsx` e `RedistributionModal.tsx` [P]

**What**: Criar dois componentes inter-relacionados: (1) `AllocationCard` — exibe dois gráficos Doughnut (alocação atual × meta), tabela de desvios por categoria com indicadores visuais e botão "Sugerir Redistribuição"; (2) `RedistributionModal` — modal com input de valor disponível e tabela de sugestão por categoria.

**Where**:
- `PersonalApp/src/components/portfolio/AllocationCard.tsx` (novo)
- `PersonalApp/src/components/portfolio/RedistributionModal.tsx` (novo)

**Depends on**: T04

**Reuses**: `Doughnut` (chart.js/react-chartjs-2 já registrado); `Card`, `Button`, `Dialog`, `Input`, `Table` (shadcn); `CategoryAllocation`, `suggestRedistribution`, `formatBRL` de `portfolio-helpers.ts`

**Requirements**: PTFL-11, PTFL-12, PTFL-13

**Done when**:
- [ ] `AllocationCard` props: `{ allocations: CategoryAllocation[], totalValue: number, onSuggestRedistribution: () => void, onEditTargets: (categories: Cr6ca_alloc_categories[]) => void }`
- [ ] Dois gráficos Doughnut lado a lado: esquerdo = alocação atual, direito = meta definida
- [ ] Tabela de desvios com badge verde (acima/igual) ou vermelho (abaixo) por categoria
- [ ] Botão "Sugerir Redistribuição" desabilitado quando nenhuma categoria tem `target_pct > 0`
- [ ] `RedistributionModal` props: `{ open, onOpenChange, allocations: CategoryAllocation[], totalCurrentValue: number }`
- [ ] Input de valor disponível (R$) com validação > 0
- [ ] Tabela: categoria | Valor Sugerido | % Atual | % Projetada
- [ ] Mensagem "Carteira alinhada" quando todas categorias estão no alvo ou acima
- [ ] `npm run build` sem erros

**Tests**: none
**Gate**: build (`npm run build`)

---

### T11: Criar `CategoryAssetList.tsx` [P]

**What**: Criar componente de lista de categorias expansíveis com ativos aninhados, incluindo indicadores de preço desatualizado, variação do dia (para Ação/FII), e ações de editar/excluir por ativo. Ativos sem categoria agrupados em seção "Sem Categoria".

**Where**: `PersonalApp/src/components/portfolio/CategoryAssetList.tsx` (novo arquivo)

**Depends on**: T04

**Reuses**: `AssetRow` de `portfolio-helpers.ts`; `Card`, `Button`, `Badge` (shadcn); `Pencil`, `Trash2`, `AlertCircle`, `ChevronDown`, `ChevronRight` (lucide-react); `formatBRL`, `assetTypeLabel`, `assetTypeColor`

**Requirements**: PTFL-14, PTFL-15, PTFL-16

**Done when**:
- [ ] Props: `{ categories: Cr6ca_alloc_categories[], assetRows: AssetRow[], onEdit, onDelete, onAddAsset, onManageRfContributions }`
- [ ] Uma seção por categoria: header clicável com nome, cor, total da categoria em R$ e % do portfólio
- [ ] Toggle expand/collapse por categoria (estado local `Set<string>`)
- [ ] Ativos expandidos: nome/ticker, tipo (badge colorido), valor atual, L/P %, variação do dia (quando disponível), "última atualização em X"
- [ ] Ícone `AlertCircle` (amarelo) em ativos com `isStale = true`
- [ ] Botões Editar e Excluir por ativo
- [ ] Para ativos RF: botão "Ver Aportes" que dispara `onManageRfContributions(assetId)`
- [ ] Seção "Sem Categoria" no final para ativos sem `categoryId`
- [ ] Empty state com CTA quando não há ativos
- [ ] `npm run build` sem erros

**Tests**: none
**Gate**: build (`npm run build`)

---

### T12: Refatorar `PortfolioPage.tsx` para orquestrar novos componentes

**What**: Refatorar o `PortfolioPage` para: (1) carregar 4 tabelas em paralelo, (2) calcular `AssetRow[]` e `CategoryAllocation[]` a partir dos dados brutos, (3) orquestrar todos os novos componentes, (4) gerenciar estado dos dialogs (asset, RF contributions, category), (5) implementar lógica de delete com verificação de ativos vinculados para categorias.

**Where**: `PersonalApp/src/pages/PortfolioPage.tsx`

**Depends on**: T06, T07, T08, T09, T10, T11

**Reuses**: Padrão `refreshKey`, `useState`, `useEffect` existentes; `formatBRL`; todos os novos componentes das tasks anteriores

**Requirements**: PTFL-01, PTFL-02, PTFL-04, PTFL-05, PTFL-09, PTFL-10, PTFL-11, PTFL-12, PTFL-13, PTFL-14, PTFL-15, PTFL-16

**Done when**:
- [ ] `Promise.all` carregando assets, positions, rf_contributions, alloc_categories em paralelo
- [ ] Cálculo de `AssetRow[]` a partir de assets + positions (Ação/FII) + rf_contributions (RF)
- [ ] Cálculo de `totalInvested` e `currentValue` considerando todos os tipos
- [ ] Cálculo de `CategoryAllocation[]` via `calcCategoryAllocations()`
- [ ] `<PortfolioKPIs totalInvested currentValue />` renderizado
- [ ] `<AllocationCard allocations totalValue ... />` renderizado
- [ ] `<CategoryAssetList categories assetRows ... />` renderizado
- [ ] Estado e handlers para `AssetFormDialog`, `RfContributionFormDialog`, `AllocCategoryFormDialog`
- [ ] Delete de categoria: verificar se há ativos vinculados antes de excluir; exibir erro se houver
- [ ] Tabs antigas (`Posições` / `Ativos`) removidas
- [ ] `PositionFormDialog` removido (substituído pelo novo fluxo)
- [ ] `npm run build` sem erros de TypeScript
- [ ] `npm run test` passa

**Tests**: none (componente React, sem test automatizado)
**Gate**: build + test (`npm run build && npm run test`)

---

### T13: Criar Power Automate Flow — Atualização de Cotações (brapi.dev)

**What**: Criar o Flow "FinControl — Atualizar Cotações Diárias" no Power Automate conforme especificado no design: trigger recurrence 18h, busca todos os ativos Ação/FII do Dataverse, chama brapi.dev em lote, atualiza `current_price`, `daily_change`, `daily_change_pct`, `last_updated` nas posições.

**Where**: Power Automate (ambiente Power Platform do projeto)

**Depends on**: T03 (tabelas e campos existem no Dataverse)

**Reuses**: Ambiente Dataverse existente; conector HTTP para brapi.dev; conector Dataverse do Power Automate

**Requirements**: PTFL-06, PTFL-07, PTFL-08, PTFL-15

**Done when**:
- [ ] Flow criado com trigger Recurrence (diário, 18h, fuso UTC-3)
- [ ] Passo "List rows" filtrando `statecode eq 0` e tipo Ação ou FII
- [ ] Token da brapi.dev armazenado como Environment Variable (não hardcoded)
- [ ] Chamada HTTP à brapi.dev com tickers concatenados
- [ ] Loop "Apply to Each" para cada resultado com atualização de posições via Dataverse Update
- [ ] Tratamento de erro por ticker: `cr6ca_price_fetch_error = true` no ativo; não quebra o Flow
- [ ] Log final de execução (Compose ou variável de string com resumo)
- [ ] Testado manualmente com trigger manual: pelo menos 2 ativos atualizados com sucesso no Dataverse

**Tests**: none
**Gate**: teste manual (trigger manual do Flow + verificação no Dataverse)

---

### T14: Criar Power Automate Flow — Cálculo de Rendimento RF (BCB SGS)

**What**: Criar o Flow "FinControl — Calcular Rendimento Renda Fixa" no Power Automate: trigger recurrence 18h30, busca taxas CDI/SELIC/IPCA da API BCB SGS, calcula valor atual de cada `cr6ca_rf_contribution` com base no indexador e taxa do ativo pai, atualiza `current_value` e `last_calc_date`.

**Where**: Power Automate (ambiente Power Platform do projeto)

**Depends on**: T03

**Reuses**: Conector HTTP; conector Dataverse; ambiente existente

**Requirements**: PTFL-05

**Done when**:
- [ ] Flow criado com trigger Recurrence (diário, 18h30, fuso UTC-3)
- [ ] Busca das séries BCB SGS: CDI (série 12), SELIC (série 11), IPCA (série 433) via HTTP
- [ ] List rows de `cr6ca_rf_contributions` com expand do ativo pai para obter `rf_indexer` e `rf_rate`
- [ ] Cálculo do fator de rendimento acumulado por aporte (desde `contribution_date` até hoje)
- [ ] `current_value = principal × fator_acumulado` atualizado via Dataverse Update
- [ ] `last_calc_date` atualizado com `utcNow()`
- [ ] Fallback: se BCB não responde, pular o aporte (não sobrescrever `current_value` existente)
- [ ] Testado manualmente: pelo menos 1 aporte RF com `current_value` > `principal` após execução

**Tests**: none
**Gate**: teste manual (trigger manual + verificação no Dataverse)

---

### T15: Atualizar traceability na spec e registrar decisões no STATE.md

**What**: Atualizar o arquivo `spec.md` com status "Verified" nos requirements implementados, e registrar no `STATE.md` as decisões técnicas relevantes tomadas durante a implementação.

**Where**: `.specs/features/portfolio-reformulation/spec.md` + `.specs/project/STATE.md`

**Depends on**: T12, T13, T14

**Reuses**: —

**Requirements**: todos (PTFL-01 a PTFL-17)

**Done when**:
- [ ] Tabela de Requirement Traceability na spec atualizada: todos os requirements P1 com status "Verified"
- [ ] Requirements P2 e P3 com status atualizado conforme o que foi implementado
- [ ] `STATE.md` com novas entradas em Decisions: token brapi.dev como env var, estratégia de cálculo RF via Flow, remoção gradual de `cr6ca_target_allocation`
- [ ] `ROADMAP.md` com F6 atualizado para "Done" e F20 mantido como "Merged into F6"

**Tests**: none
**Gate**: nenhum (documentação)

---

## Validation Tables

### Check 1: Granularity

| Task | Deliverable | Atomic? |
|---|---|---|
| T01 | 2 tabelas Dataverse + manifest | ✅ (uma operação de schema única) |
| T02 | Campos em 2 tabelas existentes | ✅ (uma operação de schema sequencial a T01) |
| T03 | Regenerar todos os models/services | ✅ (um comando de geração) |
| T04 | portfolio-helpers + testes | ✅ (um arquivo + seu test co-located) |
| T05 | Atualizar manifest (pode ser junto com T01/T02) | ✅ |
| T06 | Um componente refatorado | ✅ |
| T07 | Um componente novo | ✅ |
| T08 | Um componente novo | ✅ |
| T09 | Um componente novo | ✅ |
| T10 | Dois componentes inter-relacionados | ✅ (AllocationCard chama RedistributionModal — inseparáveis) |
| T11 | Um componente novo | ✅ |
| T12 | Uma página refatorada (orquestração) | ✅ |
| T13 | Um Flow no Power Automate | ✅ |
| T14 | Um Flow no Power Automate | ✅ |
| T15 | Documentação (spec + STATE) | ✅ |

### Check 2: Diagram-Definition Cross-Check

| Task | Depends on (diagram) | Depends on (definição) | Match? |
|---|---|---|---|
| T01 | — | Nenhuma | ✅ |
| T02 | T01 | T01 | ✅ |
| T03 | T01, T02 | T01, T02 | ✅ |
| T04 | T03 | T03 | ✅ |
| T05 | T01, T02 | T01, T02 | ✅ |
| T06 | T04 | T04 | ✅ |
| T07 | T04 | T04 | ✅ |
| T08 | T04 | T04 | ✅ |
| T09 | T04 | T04 | ✅ |
| T10 | T04 | T04 | ✅ |
| T11 | T04 | T04 | ✅ |
| T12 | T06–T11 | T06, T07, T08, T09, T10, T11 | ✅ |
| T13 | T03 | T03 | ✅ |
| T14 | T03 | T03 | ✅ |
| T15 | T12, T13, T14 | T12, T13, T14 | ✅ |

### Check 3: Test Co-location

| Task | Cria código puro testável? | Tests field | Correto? |
|---|---|---|---|
| T01 | Não (Dataverse config) | none | ✅ |
| T02 | Não (Dataverse config) | none | ✅ |
| T03 | Não (código gerado) | none | ✅ |
| T04 | Sim — funções puras em helpers | unit (Vitest) | ✅ |
| T05 | Não (JSON config) | none | ✅ |
| T06–T11 | Não (componentes React) | none | ✅ (padrão do projeto: components sem test) |
| T12 | Não (componente React) | none | ✅ |
| T13 | Não (Flow) | teste manual | ✅ |
| T14 | Não (Flow) | teste manual | ✅ |
| T15 | Não (docs) | none | ✅ |
