# Patrimônio Acumulado Automatizado — Tasks

**Design**: `.specs/features/accumulated-wealth-tracking/design.md`  
**Status**: Done

---

## Test Setup

- **Framework**: Vitest
- **Escopo de testes automatizados atual**: funções puras em `PersonalApp/src/lib/**`
- **Gate rápido**: `npm run test`
- **Gate build**: `npm run lint && npm run build`
- **Gate full**: `npm run lint && npm run build && npm run test`

> Observação: não há suíte formal de testes para componentes React no projeto; cobertura automatizada desta feature deve focar nos helpers puros da regra de cálculo.

---

## Execution Plan

```text
Phase 1 — Data Foundation (Sequential):
  T1 → T2

Phase 2 — Core Domain (Sequential):
  T2 → T3

Phase 3 — UI Building Blocks (Parallel):
  T3 completo, então:
    ├── T4 [P]
    └── T5 [P]

Phase 4 — Integration (Sequential):
  T4 + T5 completos, então:
    T6 → T7

Phase 5 — Validation (Sequential):
  T7 → T8
```

```text
T1 ──→ T2 ──→ T3 ──┬──→ T4 [P] ──┐
                    └──→ T5 [P] ──┼──→ T6 ──→ T7 ──→ T8
                                   └────────────────────┘
```

---

## Task Breakdown

### T1: Criar estrutura Dataverse para ajustes manuais de patrimônio

**What**: Criar a tabela de ajustes manuais com direção entrada/saída e data de efeito para suportar ACC-03/04/05.  
**Where**:
- Dataverse (tabela `cr6ca_wealthadjustment`)
- `PersonalApp/.power/schemas/dataverse/` (schema da entidade)
- `.datamodel-manifest.json`
**Depends on**: None  
**Reuses**: Padrões de tabelas já usadas em `cr6ca_receivableinstallment` e `cr6ca_rf_contribution`  
**Requirement**: ACC-03, ACC-04, ACC-05

**Campos mínimos**:
- `cr6ca_name`
- `cr6ca_amount`
- `cr6ca_direction` (Entrada/Saída)
- `cr6ca_effective_date`
- `cr6ca_notes`

**Done when**:
- [ ] Tabela `cr6ca_wealthadjustment` criada no Dataverse com campos e tipos previstos no design
- [ ] Manifest atualizado com metadata da nova tabela
- [ ] Schema em `.power/schemas/dataverse` refletindo a entidade
- [ ] Gate build passa: `npm run lint && npm run build`

**Tests**: none  
**Gate**: build

**Commit**: `feat(dataverse): add wealth adjustment table`

---

### T2: Regenerar artifacts tipados da nova tabela

**What**: Gerar model/service da nova entidade Dataverse e expor no índice gerado.  
**Where**:
- `PersonalApp/src/generated/models/Cr6ca_wealthadjustmentsModel.ts`
- `PersonalApp/src/generated/services/Cr6ca_wealthadjustmentsService.ts`
- `PersonalApp/src/generated/index.ts`
**Depends on**: T1  
**Reuses**: Processo atual `power-apps refresh-data-source -n <table>`  
**Requirement**: ACC-03, ACC-04, ACC-05

**Done when**:
- [ ] Model e service da tabela de ajustes manuais gerados
- [ ] Exports no `src/generated/index.ts` atualizados
- [ ] Tipagem compila sem casts desnecessários
- [ ] Gate build passa: `npm run lint && npm run build`

**Tests**: none  
**Gate**: build

**Commit**: `chore(generated): regenerate wealth adjustment artifacts`

---

### T3: Implementar helpers de cálculo de patrimônio acumulado com testes unitários

**What**: Implementar regras puras de composição (fórmula, janela temporal, corte inicial e anti-duplicidade lógica de fonte) e cobertura de testes.  
**Where**:
- `PersonalApp/src/lib/accumulated-wealth-helpers.ts`
- `PersonalApp/src/lib/__tests__/accumulated-wealth-helpers.test.ts`
**Depends on**: T2  
**Reuses**:
- `buildIncomeMonthFilter` (`src/lib/income-helpers.ts`)
- `expenseMonthKey` + `buildMonthFilter` (`src/lib/expense-helpers.ts`)
- `calcRfAssetSummary` (`src/lib/portfolio-helpers.ts`)
- `monthKey` (`src/lib/utils.ts`)
**Requirement**: ACC-06, ACC-07, ACC-08, ACC-09, ACC-10

**Casos obrigatórios de teste**:
- cálculo da fórmula completa com todos os buckets
- corte transacional: ignora itens com data `< 2026-07-26`
- janela de receitas no mês atual (01..fim)
- janela de despesas no ciclo (26..25)
- cenário sem dados (total e buckets zerados)
- cenário com total negativo
- garantia de que fonte de recebíveis confirmados vem de receitas (sem soma duplicada de installments)

**Done when**:
- [ ] Helper exporta constante de corte e funções de cálculo/referência temporal
- [ ] Testes unitários cobrindo casos acima passam
- [ ] Gate rápido passa: `npm run test`
- [ ] Gate build passa: `npm run lint && npm run build`

**Tests**: unit  
**Gate**: quick

**Commit**: `feat(wealth): add accumulated wealth calculation helpers`

---

### T4: Criar componentes de visualização da aba de patrimônio [P]

**What**: Construir superfícies de leitura (cards de total/composição e tabela de ajustes).  
**Where**:
- `PersonalApp/src/components/wealth/WealthSummaryCards.tsx`
- `PersonalApp/src/components/wealth/ManualAdjustmentsTable.tsx`
**Depends on**: T3  
**Reuses**:
- `Card`, `Table`, `Badge` da UI
- `formatBRL`, `formatDateBR`
**Requirement**: ACC-01, ACC-02, ACC-05

**Done when**:
- [ ] Cards exibem total acumulado e 4 blocos mínimos: investimentos, receitas/recebíveis confirmados, entradas manuais, saídas manuais
- [ ] Estrutura mantém blocos com zero (não oculta bucket vazio)
- [ ] Valor negativo é exibido explicitamente
- [ ] Tabela de ajustes manuais lista descrição, tipo, data e valor com ações
- [ ] Gate build passa: `npm run lint && npm run build`

**Tests**: none  
**Gate**: build

**Commit**: `feat(wealth): add summary cards and adjustments table`

---

### T5: Criar diálogos de CRUD de ajustes manuais [P]

**What**: Implementar criação/edição/exclusão de ajustes manuais com validação e feedback explícito.  
**Where**:
- `PersonalApp/src/components/wealth/ManualAdjustmentFormDialog.tsx`
- `PersonalApp/src/components/wealth/DeleteManualAdjustmentDialog.tsx`
**Depends on**: T3  
**Reuses**:
- padrão de `IncomeFormDialog` / `ExpenseFormDialog`
- padrão de confirmação assíncrona de `DeleteExpenseDialog`
- `Cr6ca_wealthadjustmentsService`
**Requirement**: ACC-03, ACC-04, ACC-05

**Done when**:
- [ ] Dialog de formulário exige descrição, tipo, valor > 0 e data
- [ ] Entrada manual persiste como direção de entrada
- [ ] Saída manual persiste como direção de saída
- [ ] Edição atualiza registro e retorna feedback de erro/sucesso consistente
- [ ] Exclusão com confirmação remove registro e trata falha sem sucesso silencioso
- [ ] Gate build passa: `npm run lint && npm run build`

**Tests**: none  
**Gate**: build

**Commit**: `feat(wealth): add manual adjustment CRUD dialogs`

---

### T6: Implementar página de patrimônio com orquestração de fontes e cálculo

**What**: Criar a página principal e integrar fontes de dados + cálculo consolidado + recálculo após eventos.  
**Where**:
- `PersonalApp/src/pages/AccumulatedWealthPage.tsx`
**Depends on**: T4, T5  
**Reuses**:
- `Cr6ca_incomesService`, `Cr6ca_expensesService`, `Cr6ca_assetsService`, `Cr6ca_positionsService`, `Cr6ca_rf_contributionsService`, `Cr6ca_wealthadjustmentsService`
- `accumulated-wealth-helpers`
- padrão `refreshKey` de páginas existentes
**Requirement**: ACC-01, ACC-02, ACC-06, ACC-07, ACC-08, ACC-09, ACC-10, ACC-11

**Done when**:
- [ ] Página carrega todas as origens necessárias e calcula total usando helper central
- [ ] Regra temporal mista (receitas 01..fim, despesas 26..25) aplicada
- [ ] Corte inicial `2026-07-26` aplicado em fontes transacionais
- [ ] Investimentos computados pelo valor atual da carteira (sem corte histórico)
- [ ] Qualquer falha de origem fica explícita na UI e não mascara sucesso de cálculo total
- [ ] Ações de create/update/delete de ajuste manual disparam recálculo
- [ ] Gate build passa: `npm run lint && npm run build`

**Tests**: none  
**Gate**: build

**Commit**: `feat(wealth): implement accumulated wealth page`

---

### T7: Integrar navegação da nova aba no app

**What**: Expor a nova página no roteamento e na sidebar.  
**Where**:
- `PersonalApp/src/App.tsx`
- `PersonalApp/src/components/layout/Sidebar.tsx`
**Depends on**: T6  
**Reuses**: padrão de rotas e itens de navegação existentes  
**Requirement**: ACC-01, ACC-11

**Done when**:
- [ ] Rota `/wealth` adicionada no router principal
- [ ] Item "Patrimônio" (ou rótulo acordado) aparece na sidebar e navega para a nova aba
- [ ] Estado ativo na navegação funciona igual aos demais módulos
- [ ] Gate build passa: `npm run lint && npm run build`

**Tests**: none  
**Gate**: build

**Commit**: `feat(navigation): add accumulated wealth route`

---

### T8: Validar E2E funcional da feature e atualizar rastreabilidade

**What**: Executar validação técnica e funcional final, incluindo rastreabilidade ACC-* e atualização de status da spec.  
**Where**:
- `PersonalApp/` (execução de comandos)
- `.specs/features/accumulated-wealth-tracking/spec.md` (status/coverage pós-validação)
**Depends on**: T7  
**Reuses**: matriz de requisitos ACC-01..ACC-11  
**Requirement**: ACC-01..ACC-11

**Done when**:
- [x] Gate full passa: `npm run build && npm run test`
- [x] Verificação manual confirma: total, composição, corte inicial e recálculo por eventos
- [x] Regra anti-duplicidade entre recebíveis e receitas validada com cenário realista
- [x] Tabela de rastreabilidade da spec atualizada

**Tests**: build + lint + unit + UAT manual  
**Gate**: full

**Commit**: `test(wealth): validate accumulated wealth feature end-to-end`

---

### T9: Atualizar helpers para incluir Metas e evolução histórica mês a mês

**What**: Adicionar suporte a metas (`cr6ca_goals`) no cálculo do patrimônio acumulado e função pura `computeMonthlyWealthEvolution` para gerar pontos mensais de evolução desde o corte `2026-07-26` até a data de referência.  
**Where**:
- `PersonalApp/src/lib/accumulated-wealth-helpers.ts`
- `PersonalApp/src/lib/__tests__/accumulated-wealth-helpers.test.ts`
**Depends on**: T8  
**Requirement**: ACC-01, ACC-06, ACC-12, ACC-14

**Done when**:
- [x] `computeGoalsCurrentValue` soma saldos atuais das metas
- [x] `computeAccumulatedWealth` inclui `goals` no breakdown e no `totalAccumulated`
- [x] `computeMonthlyWealthEvolution` retorna pontos mensais com patrimônio total e fluxo acumulado
- [x] Testes unitários cobrem novas funções e passam no Vitest

**Tests**: unit  
**Gate**: test

**Commit**: `feat(wealth): add goals and monthly evolution helpers`

---

### T10: Atualizar cards de resumo e listagem com Metas

**What**: Remover cards de topo de entradas/saídas manuais e inserir card de Metas; suportar metas na tabela como linhas somente leitura com tag "Meta".  
**Where**:
- `PersonalApp/src/components/wealth/WealthSummaryCards.tsx`
- `PersonalApp/src/components/wealth/ManualAdjustmentsTable.tsx`
**Depends on**: T9  
**Requirement**: ACC-02, ACC-12

**Done when**:
- [x] Cards de topo exibem: Total acumulado, Investimentos, Metas e Receitas/Recebíveis confirmados
- [x] Tabela suporta tipo "goal" com badge "Meta" e ação "Somente leitura"
- [x] Gate build passa: `npm run build`

**Tests**: none  
**Gate**: build

**Commit**: `feat(wealth): update summary cards and table for goals`

---

### T11: Criar componente de gráfico de evolução mensal do patrimônio

**What**: Criar `WealthEvolutionChart` utilizando `react-chartjs-2` (`Line`) para renderizar a curva de evolução patrimonial mês a mês com tooltips formatados em R$.  
**Where**:
- `PersonalApp/src/components/wealth/WealthEvolutionChart.tsx`
**Depends on**: T9  
**Requirement**: ACC-14

**Done when**:
- [x] Gráfico de linha exibe evolução mês a mês com pontos claros e curva suave
- [x] Tooltip exibe valores monetários formatados
- [x] Trata visualmente estado vazio ou com poucos pontos
- [x] Gate build passa: `npm run build`

**Tests**: none  
**Gate**: build

**Commit**: `feat(wealth): add monthly wealth evolution line chart`

---

### T12: Integrar Metas e gráfico na página de Patrimônio e redeploy

**What**: Atualizar `AccumulatedWealthPage` para buscar `cr6ca_goals`, buscar histórico de receitas e despesas desde o corte, computar evolução e renderizar cards, gráfico e tabela.  
**Where**:
- `PersonalApp/src/pages/AccumulatedWealthPage.tsx`
**Depends on**: T9, T10, T11  
**Requirement**: ACC-01..ACC-14

**Done when**:
- [x] Página carrega metas ativas via `Cr6ca_goalsService`
- [x] Gráfico de evolução mensal renderizado
- [x] Build e testes passando
- [x] Deploy Power Apps realizado com sucesso

**Tests**: build + test  
**Gate**: full

**Commit**: `feat(wealth): integrate goals and evolution chart into wealth page`

---

## Parallel Execution Map

```text
T1 → T2 → T3
           ├─→ T4 [P]
           └─→ T5 [P]

T4 + T5 → T6 → T7 → T8 → T9 ──┬──→ T10 [P] ──┐
                               └──→ T11 [P] ──┼──→ T12
                                              └──────┘
```

---

## Requirement Coverage Matrix

| Requirement | Covered by Tasks |
| --- | --- |
| ACC-01 | T4, T6, T7, T8, T9, T12 |
| ACC-02 | T4, T6, T8, T10, T12 |
| ACC-03 | T1, T2, T5, T8 |
| ACC-04 | T1, T2, T5, T8 |
| ACC-05 | T1, T2, T4, T5, T6, T8 |
| ACC-06 | T3, T6, T8, T9, T12 |
| ACC-07 | T3, T6, T8 |
| ACC-08 | T3, T6, T8 |
| ACC-09 | T3, T6, T8 |
| ACC-10 | T3, T6, T8 |
| ACC-11 | T6, T7, T8 |
| ACC-12 | T9, T10, T12 |
| ACC-13 | T9, T12 |
| ACC-14 | T9, T11, T12 |

---

## Validation Results (Execute)

- ✅ `npm run test` (PersonalApp) — 68 testes passando (100% de sucesso)
- ✅ `npm run build` (PersonalApp) — build de produção concluído sem erros
- ✅ Deploy no Power Apps concluído com sucesso (`power-apps push`)

---

### T13: Evitar dupla contagem entre Metas e Investimentos

**What**: Manter o saldo das Metas visível como informação, removendo-o do Total Acumulado e da evolução mensal porque o dinheiro reservado já está contabilizado nos Investimentos.
**Where**:
- `PersonalApp/src/lib/accumulated-wealth-helpers.ts`
- `PersonalApp/src/lib/__tests__/accumulated-wealth-helpers.test.ts`
- `PersonalApp/src/components/wealth/WealthSummaryCards.tsx`
**Depends on**: T12
**Requirement**: ACC-06, ACC-14

**Done when**:
- [x] Total Acumulado não soma `breakdown.goals`
- [x] Evolução mensal não soma metas em `totalWealth`
- [x] Card de Metas informa que o valor já está contemplado nos investimentos
- [x] Testes unitários e build passam

**Tests**: unit + build
**Gate**: full

**Validation**:
- ✅ `npm run test -- src/lib/__tests__/accumulated-wealth-helpers.test.ts` — 9 testes passando
- ✅ `npm run build` — build de produção concluído
