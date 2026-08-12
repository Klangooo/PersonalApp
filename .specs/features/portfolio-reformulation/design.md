# Portfolio Reformulation — Design

**Spec**: `.specs/features/portfolio-reformulation/spec.md`
**Context**: `.specs/features/portfolio-reformulation/context.md`
**Status**: Draft

---

## Architecture Overview

A reformulação tem três camadas independentes que se integram:

1. **Dataverse** — três novas tabelas + campos adicionais nas existentes
2. **Power Automate Flow** — atualiza preços diariamente, totalmente desacoplado do frontend
3. **Frontend React** — `PortfolioPage` reestruturada com novos componentes, helpers e lógica de cálculo

```mermaid
graph TD
    BRAPI[brapi.dev API]
    BCB[BCB SGS API]
    FLOW[Power Automate Flow\n18h diário]
    DV_ASSETS[(cr6ca_assets\nexpandida)]
    DV_ALLOC[(cr6ca_alloc_categories\nnova)]
    DV_POSITIONS[(cr6ca_positions\nexpandida)]
    DV_RF[(cr6ca_rf_contributions\nnova)]

    BRAPI --> FLOW
    BCB --> FLOW
    FLOW -->|atualiza current_price\ndaily_change| DV_POSITIONS
    FLOW -->|lê tickers| DV_ASSETS

    PAGE[PortfolioPage]
    KPIS[PortfolioKPIs]
    ALLOC[AllocationCard]
    REDISTR[RedistributionModal]
    CATLIST[CategoryAssetList]
    ASSETFORM[AssetFormDialog\nrefatorado]
    RFFORM[RfContributionFormDialog\nnovo]
    CATFORM[AllocCategoryFormDialog\nnovo]

    PAGE --> KPIS
    PAGE --> ALLOC
    PAGE --> CATLIST
    ALLOC --> REDISTR
    CATLIST --> ASSETFORM
    CATLIST --> RFFORM
    PAGE --> CATFORM

    DV_ASSETS --> PAGE
    DV_ALLOC --> PAGE
    DV_POSITIONS --> PAGE
    DV_RF --> PAGE
```

---

## Dataverse Schema

### Tabela: `cr6ca_assets` — campos novos / modificados

| Campo | Tipo | Descrição | Ação |
|---|---|---|---|
| `cr6ca_target_allocation` | decimal | Alocação alvo por ativo | **Remover** (substituído por meta na categoria) |
| `cr6ca_rf_subtype` | choice | Sub-tipo RF: Caixinha(1), TD(2), CDB(3), LCI(4), LCA(5), Outro(6) | **Novo** |
| `cr6ca_rf_indexer` | choice | CDI(1), SELIC(2), IPCA(3), TaxaFixa(4) | **Novo** |
| `cr6ca_rf_rate` | decimal | Taxa: 115 = 115% CDI; 12.5 = 12,5% a.a. | **Novo** |
| `cr6ca_price_fetch_error` | boolean | Flag: falha na última busca de cotação | **Novo** |
| `cr6ca_alloc_category` | lookup → `cr6ca_alloc_categories` | Categoria de alocação | **Novo** |

> **Nota de migração:** `cr6ca_target_allocation` não será deletado do schema Dataverse imediatamente (breaking change). Será ignorado no código novo e marcado como deprecated no `.datamodel-manifest.json`. Remoção física fica para ciclo posterior.

---

### Tabela: `cr6ca_positions` — campos novos

| Campo | Tipo | Descrição | Ação |
|---|---|---|---|
| `cr6ca_daily_change` | decimal | Variação absoluta do dia em R$ | **Novo** |
| `cr6ca_daily_change_pct` | decimal | Variação percentual do dia | **Novo** |

> Os campos existentes (`cr6ca_quantity`, `cr6ca_average_price`, `cr6ca_current_price`, `cr6ca_last_updated`) são mantidos e continuam sendo a posição principal para Ação/FII.

---

### Tabela nova: `cr6ca_alloc_categories`

| Campo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `cr6ca_alloc_categoryid` | primarykey (guid) | — | PK |
| `cr6ca_name` | string(100) | ✓ | Nome da categoria (ex: "FIIs") |
| `cr6ca_color` | string(7) | — | Hex color (ex: "#8b5cf6"); gerado se omitido |
| `cr6ca_target_pct` | decimal | — | Meta % de alocação (0–100) |
| `statecode` / `statuscode` | standard | — | Ativo/Inativo |

---

### Tabela nova: `cr6ca_rf_contributions`

| Campo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `cr6ca_rf_contributionid` | primarykey (guid) | — | PK |
| `cr6ca_name` | string(100) | ✓ | Nome auto-gerado (ex: "CDB Banco X — 2025-01-15") |
| `cr6ca_principal` | money | ✓ | Valor aportado em R$ |
| `cr6ca_contribution_date` | date-only | ✓ | Data do aporte |
| `cr6ca_current_value` | money | — | Valor atual calculado (atualizado pelo sistema) |
| `cr6ca_last_calc_date` | datetime | — | Quando `current_value` foi calculado pela última vez |
| `cr6ca_asset` | lookup → `cr6ca_assets` | ✓ | Ativo RF pai |
| `statecode` / `statuscode` | standard | — | Ativo/Inativo |

**Relacionamento:** `cr6ca_assets` (1) → (N) `cr6ca_rf_contributions`

---

### `.datamodel-manifest.json` — entradas a adicionar

```json
"cr6ca_alloc_categories": {
  "entitySetName": "cr6ca_alloc_categoriess",
  "primaryId": "cr6ca_alloc_categoryid",
  "primaryName": "cr6ca_name",
  "columns": {
    "cr6ca_name": { "type": "string", "required": true, "maxLength": 100, "primaryName": true },
    "cr6ca_color": { "type": "string", "required": false, "maxLength": 7 },
    "cr6ca_target_pct": { "type": "decimal", "required": false }
  }
},
"cr6ca_rf_contribution": {
  "entitySetName": "cr6ca_rf_contributions",
  "primaryId": "cr6ca_rf_contributionid",
  "primaryName": "cr6ca_name",
  "columns": {
    "cr6ca_name": { "type": "string", "required": true, "maxLength": 100, "primaryName": true },
    "cr6ca_principal": { "type": "money", "required": true },
    "cr6ca_contribution_date": { "type": "datetime", "required": true, "format": "date-only", "behavior": "user-local" },
    "cr6ca_current_value": { "type": "money", "required": false },
    "cr6ca_last_calc_date": { "type": "datetime", "required": false, "format": "date-time", "behavior": "utc" }
  },
  "relationships": [
    {
      "schemaName": "Cr6ca_Asset_RfContribution",
      "type": "one-to-many",
      "referencedEntity": "cr6ca_assets",
      "referencingEntity": "cr6ca_rf_contribution",
      "lookup": {
        "logicalName": "cr6ca_assetid",
        "schemaName": "Cr6ca_AssetId",
        "displayName": "Asset",
        "required": true
      }
    }
  ]
}
```

---

## Power Automate Flow Design

### Flow: `FinControl — Atualizar Cotações Diárias`

**Trigger:** Recurrence — todos os dias às 18:00 (horário de Brasília, UTC-3)

**Passos:**

```
1. [Dataverse] List rows — cr6ca_assets
   Filter: statecode eq 0 AND (cr6ca_type eq 100000000 OR cr6ca_type eq 100000001)
   Select: cr6ca_assetid, cr6ca_ticker
   → output: lista de {assetId, ticker}

2. [Compose] Montar string de tickers
   → join(output.body.value[*].cr6ca_ticker, ',')
   → ex: "PETR4,HGLG11,VALE3,MXRF11"

3. [HTTP] GET brapi.dev
   URI: https://brapi.dev/api/quote/@{tickers}?token=@{secret_token}
   → output: array de resultados por ticker

4. [Apply to Each] Para cada resultado do brapi:
   4a. [Filter Array] achar o asset correspondente pelo ticker
   4b. [Condition] se resultado tem regularMarketPrice (não é erro):
       → [Dataverse] List rows cr6ca_positions (filter: _cr6ca_asset_value eq assetId AND statecode eq 0)
       → [Apply to Each posição]:
           [Dataverse] Update row cr6ca_positions:
             cr6ca_current_price = regularMarketPrice
             cr6ca_daily_change = regularMarketChange
             cr6ca_daily_change_pct = regularMarketChangePercent
             cr6ca_last_updated = utcNow()
       → [Dataverse] Update row cr6ca_assets:
             cr6ca_price_fetch_error = false
   4c. Else (ticker com erro):
       → [Dataverse] Update row cr6ca_assets: cr6ca_price_fetch_error = true
       → [Append to string variable] log de erros: "@{ticker}: fetch error"

5. [Compose] Log final
   → "Concluído: @{count} ativos atualizados. Erros: @{error_log}"
```

**Secrets:** token da brapi.dev armazenado como Environment Variable no Power Platform (não hardcoded no Flow).

---

### Flow: `FinControl — Calcular Rendimento Renda Fixa`

**Trigger:** Recurrence — diariamente após o Flow de cotações (ex: 18:30)

**Passos:**

```
1. [HTTP] GET BCB SGS — CDI diário
   URI: https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados?formato=json&dataInicial=@{dataInicial}&dataFinal=@{hoje}
   → salva em variável bcb_cdi

2. [HTTP] GET BCB SGS — SELIC diária (série 11)
3. [HTTP] GET BCB SGS — IPCA mensal (série 433)

4. [Dataverse] List rows cr6ca_rf_contributions
   Filter: statecode eq 0
   Expand: cr6ca_Asset($select=cr6ca_rf_indexer,cr6ca_rf_rate)

5. [Apply to Each aporte]:
   → Calcular taxa acumulada desde contribution_date até hoje
     (produto das taxas diárias do BCB para o indexador correspondente,
      multiplicado pelo percentual/taxa informada)
   → current_value = principal × (1 + taxa_acumulada)
   → [Dataverse] Update cr6ca_rf_contributions:
       cr6ca_current_value = current_value
       cr6ca_last_calc_date = utcNow()
```

> **Nota técnica:** O cálculo de taxa acumulada no Power Automate é limitado (sem loops eficientes). Estratégia: o Flow buscará a taxa acumulada no período diretamente via endpoint de série temporal do BCB, calculará o fator composto com expressão `float()` e `mul()` do Power Automate. Para períodos longos, pode ser necessário paginar a resposta do BCB (máx 500 registros por chamada).

---

## Frontend — Estrutura de Arquivos

```
src/
├── components/
│   └── portfolio/
│       ├── AssetFormDialog.tsx          # refatorado (RF fields, category picker, sem target_allocation)
│       ├── RfContributionFormDialog.tsx # NOVO — aporte de renda fixa
│       ├── AllocCategoryFormDialog.tsx  # NOVO — CRUD de categoria de alocação
│       ├── AllocationCard.tsx           # NOVO — gráfico atual×meta + desvios
│       ├── RedistributionModal.tsx      # NOVO — input valor + sugestão
│       ├── CategoryAssetList.tsx        # NOVO — lista por categoria com ativos aninhados
│       └── PortfolioKPIs.tsx            # NOVO — 4 cards de KPI extraídos do PortfolioPage
├── pages/
│   └── PortfolioPage.tsx                # refatorado — orquestra os novos componentes
├── lib/
│   └── portfolio-helpers.ts             # expandido com helpers de RF, alocação e redistribuição
└── generated/
    ├── models/
    │   ├── Cr6ca_assetsModel.ts         # regerado com novos campos
    │   ├── Cr6ca_positionsModel.ts      # regerado com daily_change fields
    │   ├── Cr6ca_alloc_categoriesModel.ts  # NOVO — gerado
    │   └── Cr6ca_rf_contributionsModel.ts  # NOVO — gerado
    └── services/
        ├── Cr6ca_assetsService.ts       # regerado
        ├── Cr6ca_positionsService.ts    # regerado
        ├── Cr6ca_alloc_categoriesService.ts  # NOVO — gerado
        └── Cr6ca_rf_contributionsService.ts  # NOVO — gerado
```

---

## Componentes Frontend

### `PortfolioPage.tsx` — refatorado

- **Purpose**: Orquestrador da página. Carrega todos os dados em paralelo, distribui para sub-componentes via props, gerencia `refreshKey`.
- **Location**: `src/pages/PortfolioPage.tsx`
- **Data loading**:
  ```ts
  Promise.all([
    Cr6ca_assetsService.getAll(...),           // ativos (com expand category)
    Cr6ca_positionsService.getAll(...),         // posições (ação/FII)
    Cr6ca_rf_contributionsService.getAll(...),  // aportes RF
    Cr6ca_alloc_categoriesService.getAll(...),  // categorias
  ])
  ```
- **Layout**:
  ```
  <PortfolioKPIs />
  <AllocationCard />
  <CategoryAssetList />
  ```
- **State**: `assets`, `positions`, `rfContributions`, `categories`, `loading`, `error`, `refreshKey`
- **Reuses**: padrão de `refreshKey` (igual ao atual), `formatBRL`, `formatDateBR`

---

### `PortfolioKPIs.tsx` — novo

- **Purpose**: Exibe os 4 cards de KPI: Total Investido, Valor Atual, Lucro/Perda (R$ e %).
- **Location**: `src/components/portfolio/PortfolioKPIs.tsx`
- **Interface**:
  ```ts
  interface Props {
    totalInvested: number;  // soma de (qtd × preço médio) para ações/FIIs + soma de principal para RF
    currentValue: number;   // soma de (qtd × preço atual) para ações/FIIs + soma de current_value para RF
  }
  ```
- **Reuses**: `Card`, `CardContent`, `CardHeader`, `CardTitle` (shadcn), `formatBRL` — extrai código que já existe no `PortfolioPage` atual

---

### `AllocationCard.tsx` — novo

- **Purpose**: Gráfico de pizza duplo (alocação atual vs. meta por categoria), tabela de desvios, botão "Sugerir Redistribuição".
- **Location**: `src/components/portfolio/AllocationCard.tsx`
- **Interface**:
  ```ts
  interface CategoryAllocation {
    categoryId: string;
    name: string;
    color: string;
    currentValue: number;   // soma dos ativos da categoria
    currentPct: number;     // currentValue / totalPortfolio * 100
    targetPct: number;      // meta definida pelo usuário
    deviation: number;      // currentPct - targetPct
  }
  interface Props {
    allocations: CategoryAllocation[];
    totalValue: number;
    onSuggestRedistribution: () => void;
    onEditTargets: () => void;  // abre modal de edição de metas
  }
  ```
- **Charts**: dois `Doughnut` do `react-chartjs-2` lado a lado (atual | meta)
- **Indicadores de desvio**: badge verde se atual ≥ meta, vermelho se abaixo
- **Reuses**: `Doughnut` (já registrado), `Card`, `Button`, `formatBRL`

---

### `RedistributionModal.tsx` — novo

- **Purpose**: Modal para input do valor disponível e exibição da sugestão de redistribuição por categoria.
- **Location**: `src/components/portfolio/RedistributionModal.tsx`
- **Interface**:
  ```ts
  interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    allocations: CategoryAllocation[];  // recebe do AllocationCard via PortfolioPage
    totalCurrentValue: number;
  }
  ```
- **Lógica de cálculo** (em `portfolio-helpers.ts`, não no componente):
  ```ts
  function suggestRedistribution(
    allocations: CategoryAllocation[],
    availableAmount: number,
    totalCurrentValue: number
  ): RedistributionSuggestion[]
  ```
- **Output exibido**: tabela com coluna por categoria: Valor Sugerido (R$), % Atual, % Projetada
- **Reuses**: `Dialog`, `Input`, `Table` (shadcn)

---

### `CategoryAssetList.tsx` — novo

- **Purpose**: Lista de categorias expansíveis com ativos aninhados e suas posições/aportes.
- **Location**: `src/components/portfolio/CategoryAssetList.tsx`
- **Interface**:
  ```ts
  interface AssetRow {
    assetId: string;
    ticker: string;
    name: string;
    type: number;            // AssetType enum
    categoryId: string;
    currentValue: number;
    investedValue: number;
    profitLoss: number;
    profitLossPct: number;
    dailyChangePct?: number; // só para Ação/FII
    lastUpdated?: string;
    isStale: boolean;        // true se last_updated > 2 dias atrás
    rfSubtype?: number;      // só para RF
  }
  interface Props {
    categories: Cr6ca_alloc_categories[];
    assetRows: AssetRow[];   // pré-calculado no PortfolioPage
    onEdit: (assetId: string) => void;
    onDelete: (assetId: string) => void;
    onAddAsset: () => void;
    onManageRfContributions: (assetId: string) => void;
  }
  ```
- **Expansão**: estado local `Set<string>` de categorias expandidas; toggle por clique no header
- **Uncategorized section**: ativos sem categoria agrupados em seção "Sem Categoria" no final
- **Reuses**: `Card`, `Badge`, `Button`, `Pencil`/`Trash2` icons

---

### `AssetFormDialog.tsx` — refatorado

- **Purpose**: CRUD de ativos. Adaptado para mostrar campos de RF (sub-tipo, indexador, taxa) quando tipo = Renda Fixa, e picker de categoria de alocação para todos os tipos. Remove campo `targetAllocation`.
- **Location**: `src/components/portfolio/AssetFormDialog.tsx`
- **Interface**: mantém `{ open, onOpenChange, asset, onSaved }` + novo prop `categories: Cr6ca_alloc_categories[]`
- **Campos condicionais**:
  - Se `type === AssetType.RendaFixa`: exibir sub-tipo, indexador, taxa
  - Todos os tipos: picker de categoria (obrigatório)
  - Ação/FII: ticker obrigatório; RF: ticker opcional (identificador interno)
- **Reuses**: estrutura de form existente, `Select`, `Input`, `Label`, `Dialog`

---

### `RfContributionFormDialog.tsx` — novo

- **Purpose**: Adicionar/editar um aporte de renda fixa vinculado a um ativo RF.
- **Location**: `src/components/portfolio/RfContributionFormDialog.tsx`
- **Interface**:
  ```ts
  interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    assetId: string;
    assetName: string;
    contribution: Cr6ca_rf_contributions | null;
    onSaved: () => void;
  }
  ```
- **Campos**: valor principal (R$), data do aporte
- **Auto-nome**: `"${assetName} — ${contributionDate}"` gerado automaticamente
- **Reuses**: padrão de form dos outros dialogs

---

### `AllocCategoryFormDialog.tsx` — novo

- **Purpose**: CRUD de categorias de alocação.
- **Location**: `src/components/portfolio/AllocCategoryFormDialog.tsx`
- **Interface**:
  ```ts
  interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    category: Cr6ca_alloc_categories | null;
    onSaved: () => void;
  }
  ```
- **Campos**: nome, cor (color picker simples ou paleta de 8 cores pré-definidas)
- **Reuses**: padrão de form existente

---

### `portfolio-helpers.ts` — expandido

Funções novas a adicionar (mantendo as existentes):

```ts
// --- Cálculo RF ---
interface RfContributionCalc {
  principal: number;
  currentValue: number;     // lido do Dataverse (calculado pelo Flow)
  profitLoss: number;
  profitLossPct: number;
}
function calcRfContribution(c: Cr6ca_rf_contributions): RfContributionCalc

// --- Agregação de ativo RF ---
interface RfAssetSummary {
  totalPrincipal: number;
  totalCurrentValue: number;
  totalProfitLoss: number;
  totalProfitLossPct: number;
}
function calcRfAssetSummary(contributions: Cr6ca_rf_contributions[]): RfAssetSummary

// --- Alocação por categoria ---
function calcCategoryAllocations(
  categories: Cr6ca_alloc_categories[],
  assetRows: AssetRow[],
  totalValue: number
): CategoryAllocation[]

// --- Sugestão de redistribuição ---
interface RedistributionSuggestion {
  categoryId: string;
  name: string;
  color: string;
  suggestedAmount: number;
  currentPct: number;
  projectedPct: number;
}
function suggestRedistribution(
  allocations: CategoryAllocation[],
  availableAmount: number,
  totalCurrentValue: number
): RedistributionSuggestion[]

// --- Helpers de display RF ---
function rfSubtypeLabel(n: number | undefined): string
function rfIndexerLabel(n: number | undefined): string
function isStalePrice(lastUpdated: string | undefined): boolean  // > 2 dias

// --- Cor automática de categoria ---
const CATEGORY_COLOR_PALETTE: string[]  // 8 cores distintas
function nextCategoryColor(usedColors: string[]): string
```

**Algoritmo de redistribuição:**
```
1. Calcular total projetado = totalCurrentValue + availableAmount
2. Para cada categoria:
   a. valor_meta = total_projetado × (targetPct / 100)
   b. deficit = max(0, valor_meta - currentValue)
3. total_deficit = soma de todos os deficits
4. Para cada categoria com deficit > 0:
   suggestedAmount = availableAmount × (deficit / total_deficit)
5. projectedPct = (currentValue + suggestedAmount) / total_projetado × 100
```

---

## Lógica de Cálculo — Resumo

| Tipo de ativo | Valor Investido | Valor Atual | L/P |
|---|---|---|---|
| Ação / FII | `qty × average_price` | `qty × current_price` (fallback: avg) | `atual - investido` |
| Renda Fixa | `SUM(contributions.principal)` | `SUM(contributions.current_value)` | `atual - investido` |
| Cripto / Caixa | `qty × average_price` | `qty × current_price` (manual) | `atual - investido` |

---

## Code Reuse Analysis

| Componente / Padrão | Localização | Como reusar |
|---|---|---|
| `refreshKey` pattern | `PortfolioPage.tsx` atual | Manter exatamente igual |
| `Card`, `CardHeader`, `CardContent` | shadcn/ui | Todos os novos cards |
| `Dialog`, `DialogFooter`, `DialogHeader` | shadcn/ui | Todos os novos dialogs |
| `Table`, `TableHead`, `TableRow`, etc. | shadcn/ui | `CategoryAssetList`, `RedistributionModal` |
| `Doughnut` (chart.js) | já registrado em `PortfolioPage` | `AllocationCard` — não re-registrar |
| `formatBRL`, `formatDateBR` | `src/lib/utils.ts` | Todos os componentes |
| `assetTypeLabel`, `assetTypeColor` | `portfolio-helpers.ts` | Manter e expandir no mesmo arquivo |
| Form pattern (useState + handleSubmit) | `AssetFormDialog`, `PositionFormDialog` | Mesma estrutura em `RfContributionFormDialog`, `AllocCategoryFormDialog` |
| `Cr6ca_*Service.getAll()` com `filter`/`select`/`orderBy` | serviços gerados | Mesma interface para os 2 novos serviços |

---

## Error Handling Strategy

| Cenário | Tratamento no Flow | Tratamento no Frontend |
|---|---|---|
| brapi.dev não retorna ticker | Flag `cr6ca_price_fetch_error = true` no ativo | Badge "Cotação indisponível" no ativo |
| BCB SGS não responde | Flow usa `current_value` anterior (não atualiza) | Exibe data da última atualização do aporte |
| Preço desatualizado > 2 dias | — | `isStalePrice()` retorna true; ícone de aviso `AlertCircle` no ativo |
| Soma das metas ≠ 100% | — | Bloquear save no `AllocationCard`; exibir "Soma atual: X%" |
| Excluir categoria com ativos | — | Verificar antes da exclusão; exibir erro com lista de ativos |
| Valor disponível ≤ 0 | — | Validação no `RedistributionModal`; botão Calcular desabilitado |
| Nenhuma categoria abaixo da meta | — | Mensagem "Sua carteira está alinhada com a meta" |
| Dataverse request falhou | — | Banner de erro padrão (padrão atual do app) |

---

## Tech Decisions

| Decisão | Escolha | Rationale |
|---|---|---|
| Cálculo de valor atual RF | Feito pelo Flow, armazenado no Dataverse | O frontend não chama a API do BCB diretamente; mantém o app offline-resiliente e centraliza a lógica de taxa |
| `target_allocation` no ativo | Não deletar fisicamente do Dataverse agora | Schema change destrutivo; ignorar no código e remover em ciclo posterior evita risco desnecessário |
| Gráfico de alocação | Dois Doughnut separados (atual + meta) | Mais legível que um gráfico combinado para comparar proporções; Doughnut já está disponível no projeto |
| Cores de categoria | Paleta de 8 cores pré-definidas + geração automática | Evita color picker complexo; cores consistentes e visualmente distintas |
| `AssetRow` pré-calculado no `PortfolioPage` | Sim — PortfolioPage computa os dados, passa como props | Centraliza cálculos; sub-componentes ficam puros (display only) |
| Aportes RF exibidos consolidados | Sim — `RfContributionFormDialog` abre a partir de um botão dentro do ativo expandido | Evita confusão de dois formulários separados no mesmo fluxo |

---

## Ordem de Implementação (sugestão para Tasks)

1. **Dataverse** — criar tabelas e campos novos; regenerar models/services
2. **`portfolio-helpers.ts`** — novas funções puras (testáveis sem UI)
3. **`AllocCategoryFormDialog`** + **Settings integration** — CRUD de categorias
4. **`AssetFormDialog`** — refatorar com campos RF e category picker
5. **`RfContributionFormDialog`** — novo
6. **`PortfolioKPIs`** e **`CategoryAssetList`** — novos componentes de display
7. **`AllocationCard`** + **`RedistributionModal`** — alocação e redistribuição
8. **`PortfolioPage`** — refatorar para orquestrar tudo
9. **Power Automate Flows** — criar e testar os dois flows
