# A Receber no Módulo de Receitas — Tasks

**Design**: Inline a partir de `.specs/features/income-receivables-tracking/spec.md` e `.specs/features/income-receivables-tracking/context.md`
**Status**: Done

---

## Test Setup

- **Framework atual**: Vitest
- **Escopo atual de testes automatizados**: funções puras em `src/lib/**`
- **Gate rápido**: `npm run test`
- **Gate build**: `npm run lint && npm run build`
- **Gate full**: `npm run lint && npm run build && npm run test`

> Observação: o projeto ainda não possui suíte de testes para componentes React. Nesta feature, testes automatizados ficam co-localizados apenas nas helpers puras adicionadas ao domínio de recebíveis.

---

## Execution Plan

```
Phase 1 — Data Foundation (Sequential):
  T1 → T2 → T3

Phase 2 — Core Domain (Sequential + Parallel):
  T3 completo, então:
    T4

  T4 completo, então em paralelo:
    ├── T5 [P]
    └── T6 [P]

Phase 3 — Income Integration (Sequential):
  T4 + T5 + T6 completos, então:
    T7 → T8

Phase 4 — Validation (Sequential):
  T8 → T9
```

```
T1 ──→ T2 ──→ T3 ──→ T4 ──┬──→ T5 [P] ──┐
                          └──→ T6 [P] ──┼──→ T7 ──→ T8 ──→ T9
                                         └───────────────┘
```

---

## Task Breakdown

### T1: Criar tabela Dataverse de acordos a receber

**What**: Criar a entidade base dos acordos a receber no Dataverse para armazenar o cabeçalho de cada dívida
**Where**:
- Dataverse
- `PersonalApp/.power/schemas/dataverse/fcreceivables.Schema.json`
**Depends on**: None
**Reuses**: Convenções já usadas nas entidades `fcincomes` e `fcexpenses`
**Requirement**: REC-01, REC-03

**Campos mínimos**:
- `cr6ca_name` (descrição do acordo)
- `cr6ca_debtor_name` (quem deve)
- `cr6ca_total_amount`
- `cr6ca_total_installments`
- `cr6ca_first_due_date`
- `cr6ca_notes`

**Done when**:
- [ ] Tabela de acordos criada no Dataverse com os campos mínimos do cadastro
- [ ] Schema `fcreceivables.Schema.json` refletindo a nova entidade existe no projeto
- [ ] Estrutura suporta vínculo 1:N com parcelas
- [ ] Gate build passa: `npm run lint && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `feat(dataverse): add receivables agreement table`

---

### T2: Criar tabela Dataverse de parcelas a receber

**What**: Criar a entidade de parcelas previstas/recebidas vinculada ao acordo, com campos suficientes para agenda, status derivado e prevenção de duplicidade
**Where**:
- Dataverse
- `PersonalApp/.power/schemas/dataverse/fcreceivableinstallments.Schema.json`
**Depends on**: T1
**Reuses**: Padrões de valor/data/lookup já usados nas entidades geradas do Dataverse
**Requirement**: REC-01, REC-02, REC-03, REC-07, REC-08, REC-09

**Campos mínimos**:
- lookup para acordo a receber
- `cr6ca_name`
- `cr6ca_amount`
- `cr6ca_installment_number`
- `cr6ca_total_installments`
- `cr6ca_due_date`
- `cr6ca_received_date` (opcional)
- `cr6ca_income_id` (opcional, id da receita criada na confirmação)

**Done when**:
- [ ] Tabela de parcelas criada com relacionamento ao acordo
- [ ] Campos permitem distinguir parcela em aberto, vencida e recebida a partir dos dados
- [ ] Campo `cr6ca_income_id` existe para bloquear confirmação duplicada e rastrear a receita gerada
- [ ] Schema `fcreceivableinstallments.Schema.json` refletindo a nova entidade existe no projeto
- [ ] Gate build passa: `npm run lint && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `feat(dataverse): add receivable installments table`

---

### T3: Regenerar models/services e expor novas entidades

**What**: Regenerar os artefatos tipados do Dataverse e expor as novas entidades/serviços no índice gerado
**Where**:
- `PersonalApp/src/generated/models/Cr6ca_receivablesModel.ts`
- `PersonalApp/src/generated/models/Cr6ca_receivableinstallmentsModel.ts`
- `PersonalApp/src/generated/services/Cr6ca_receivablesService.ts`
- `PersonalApp/src/generated/services/Cr6ca_receivableinstallmentsService.ts`
- `PersonalApp/src/generated/index.ts`
**Depends on**: T2
**Reuses**: Processo atual de geração já usado para `Cr6ca_incomes` e `Cr6ca_expenses`
**Requirement**: REC-01, REC-03

**Done when**:
- [ ] Models das duas novas entidades foram gerados
- [ ] Services das duas novas entidades foram gerados
- [ ] `src/generated/index.ts` exporta os novos models e services
- [ ] Tipos das lookups e campos monetários/datas compilam sem casts adicionais
- [ ] Gate build passa: `npm run lint && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `chore(generated): regenerate receivables dataverse artifacts`

---

### T4: Implementar helpers puras de agenda e resumo de recebíveis [P]

**What**: Criar a base de regras puras do domínio de recebíveis com testes unitários completos
**Where**:
- `PersonalApp/src/lib/receivable-helpers.ts`
- `PersonalApp/src/lib/__tests__/receivable-helpers.test.ts`
**Depends on**: T4
**Reuses**: `monthKey`, `formatBRL` e padrões de testes existentes em `src/lib/__tests__/expense-helpers.test.ts`
**Requirement**: REC-02, REC-06, REC-11, REC-13, REC-14

**Funções esperadas**:
- `buildReceivableInstallments(...)`
- `getReceivableInstallmentStatus(...)`
- `calculateReceivableAgreementSummary(...)`
- `groupInstallmentsByAgreement(...)`
- `buildReceivableIncomePayload(...)`

**Casos de teste obrigatórios**:
- geração de N parcelas a partir da primeira data
- arredondamento que preserva a soma final do total do acordo
- parcela em aberto no futuro
- parcela vencida sem recebimento
- parcela recebida com data real
- consolidação de saldo pendente e parcelas restantes por acordo
- payload de receita usando a data real de recebimento

**Done when**:
- [ ] Helpers implementadas e exportadas com tipos explícitos
- [ ] Testes unitários cobrindo geração, status, consolidação e payload de receita foram adicionados
- [ ] Gate rápido passa: `npm run test`
- [ ] Gate build passa: `npm run lint && npm run build`

**Tests**: unit
**Gate**: quick

**Commit**: `feat(receivables): add receivable domain helper functions`

---

### T5: Criar formulário de cadastro de acordos a receber [P]

**What**: Criar o diálogo de cadastro/edição do acordo a receber e salvar a agenda inicial de parcelas geradas automaticamente
**Where**:
- `PersonalApp/src/components/incomes/ReceivableFormDialog.tsx`
**Depends on**: T4
**Reuses**: padrões de `IncomeFormDialog.tsx`, `Dialog`, `Input`, `Textarea`, `Cr6ca_receivablesService`, `Cr6ca_receivableinstallmentsService`
**Requirement**: REC-01, REC-02, REC-03

**Comportamento esperado**:
- descrição, devedor, valor total, quantidade de parcelas e primeira data são obrigatórios
- criação de 1 acordo + N parcelas em sequência
- edição do acordo altera apenas metadados do cabeçalho no primeiro ciclo (sem reescrever agenda já criada)

**Done when**:
- [ ] Diálogo valida os campos mínimos do acordo
- [ ] Criação de um acordo gera automaticamente todas as parcelas previstas usando as helpers de T4
- [ ] Parcelas ficam vinculadas ao mesmo acordo criado no Dataverse
- [ ] Fluxo de edição não perde o vínculo entre acordo e parcelas existentes
- [ ] Gate build passa: `npm run lint && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `feat(receivables): add receivable agreement form dialog`

---

### T6: Criar visão de carteira e lista operacional de parcelas [P]

**What**: Criar os componentes de visualização de "A Receber" com resumo por acordo/devedor e tabela de parcelas com status
**Where**:
- `PersonalApp/src/components/incomes/ReceivablesSummaryCards.tsx`
- `PersonalApp/src/components/incomes/ReceivablesTable.tsx`
**Depends on**: T4
**Reuses**: `Card`, `Table`, `Badge`, `Input`, helpers de T4 e padrões visuais de `IncomePage.tsx`
**Requirement**: REC-05, REC-06, REC-13, REC-14

**Comportamento esperado**:
- mostrar parcela N/X, devedor, descrição, data prevista, valor e status
- destacar parcelas vencidas
- mostrar saldo pendente e parcelas restantes por acordo/devedor
- permitir filtro textual por devedor ou descrição

**Done when**:
- [ ] Cards de resumo exibem total pendente, parcelas em aberto/vencidas e acordos em andamento
- [ ] Tabela mostra corretamente devedor, descrição, parcela, vencimento, valor e status derivado
- [ ] Filtro por devedor/descrição localiza registros sem recarregar a página
- [ ] Estado vazio orienta o cadastro do primeiro acordo
- [ ] Gate build passa: `npm run lint && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `feat(receivables): add receivables summary and table components`

---

### T7: Implementar confirmação manual com criação automática de receita

**What**: Criar o fluxo de confirmação de parcela recebida, gerando uma receita real e marcando a parcela como recebida sem duplicidade
**Where**:
- `PersonalApp/src/components/incomes/ConfirmReceivablePaymentDialog.tsx`
- `PersonalApp/src/lib/receivable-helpers.ts`
**Depends on**: T4, T5, T6
**Reuses**: `Cr6ca_incomesService`, `Cr6ca_receivableinstallmentsService`, `IncomeType.Outro`, `Dialog`
**Requirement**: REC-07, REC-08, REC-09, REC-10, REC-11, REC-12

**Comportamento esperado**:
- usar data atual como default para recebimento, com ajuste explícito se necessário
- criar uma receita real na tabela de incomes usando a data real de recebimento
- marcar a parcela com `received_date` e `income_id`
- impedir nova confirmação se a parcela já tiver `income_id` ou `received_date`

**Done when**:
- [ ] Diálogo de confirmação mostra claramente a parcela, o devedor, o valor e a data real de recebimento
- [ ] Confirmar cria uma receita no módulo atual de incomes sem exigir lançamento manual duplicado
- [ ] Receita criada fica identificável como originada de "A Receber"
- [ ] Parcela confirmada não aceita nova confirmação duplicada
- [ ] Gate build passa: `npm run lint && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `feat(receivables): confirm installments into realized income`

---

### T8: Integrar a aba "A Receber" na página de Receitas

**What**: Conectar carregamento, abas, componentes e refresh da feature dentro da tela de Receitas
**Where**:
- `PersonalApp/src/pages/IncomePage.tsx`
**Depends on**: T7
**Reuses**: `Tabs` de `src/components/ui/tabs.tsx`, `IncomeFormDialog`, novos componentes de recebíveis
**Requirement**: REC-04, REC-05, REC-06, REC-10, REC-11, REC-12

**Mudanças esperadas**:
- separar visualização entre "Receitas" e "A Receber"
- manter os KPIs de receitas realizadas na aba atual
- recarregar dados de recebíveis após criar acordo ou confirmar parcela
- fazer a aba de receitas refletir automaticamente a nova receita criada na confirmação

**Done when**:
- [ ] A página de Receitas expõe aba/seção dedicada "A Receber"
- [ ] A aba atual de receitas continua funcionando sem regressão
- [ ] Confirmar uma parcela atualiza tanto a lista de recebíveis quanto os totais/listagem de receitas
- [ ] Origem da receita vinda de "A Receber" fica visível na UI de receitas realizadas
- [ ] Gate full passa: `npm run lint && npm run build && npm run test`

**Tests**: none
**Gate**: full

**Commit**: `feat(income-page): integrate receivables tracking tab`

---

### T9: Smoke test manual e atualização de traceability

**What**: Validar o fluxo fim a fim manualmente e atualizar a rastreabilidade da spec para refletir requisitos verificados
**Where**:
- App em execução
- `PersonalApp/.specs/features/income-receivables-tracking/spec.md`
**Depends on**: T8
**Reuses**: checklist da própria spec
**Requirement**: REC-01 a REC-14

**Checklist mínimo**:
- [ ] cadastrar acordo de 1 parcela
- [ ] cadastrar acordo parcelado e validar agenda completa
- [ ] visualizar parcelas em aberto e vencidas
- [ ] confirmar parcela no mês previsto
- [ ] confirmar parcela em mês diferente do previsto
- [ ] verificar entrada automática em receitas realizadas
- [ ] validar que parcela recebida não pode ser confirmada de novo
- [ ] atualizar `Requirement Traceability` para `Verified`

**Done when**:
- [ ] Fluxo principal foi validado manualmente ponta a ponta
- [ ] Requisitos da spec foram marcados com status final coerente
- [ ] Nenhuma regressão evidente na tela de Receitas ficou pendente

**Tests**: manual
**Gate**: manual

**Commit**: `docs(specs): mark receivables tracking requirements as verified`

---

## Parallel Execution Map

```
Phase 1 (Sequential):
  T1 ──→ T2 ──→ T3

Phase 2 (Parallel):
  T3 completo → T4

  T4 completo, então:
    ├── T5 [P]
    └── T6 [P]

Phase 3 (Sequential):
  T4 + T5 + T6 completos → T7 → T8

Phase 4 (Sequential):
  T8 → T9
```

---

## Task Granularity Check

| Task | Escopo | Status |
|---|---|---|
| T1: Tabela de acordos | 1 entidade Dataverse | ✅ Granular |
| T2: Tabela de parcelas | 1 entidade Dataverse + relacionamento | ✅ Granular |
| T3: Regenerar artefatos | 1 operação coesa de geração | ✅ Granular |
| T4: Helpers de domínio + testes | 1 arquivo de produção + 1 arquivo de testes co-localizados | ✅ Granular |
| T5: Formulário de acordo | 1 componente de cadastro | ✅ Granular |
| T6: Resumo + tabela operacional | 2 componentes da mesma superfície de leitura | ✅ Granular |
| T7: Confirmação de recebimento | 1 fluxo de confirmação | ✅ Granular |
| T8: Integração em IncomePage | 1 página integradora | ✅ Granular |
| T9: Smoke test + spec | 1 validação final + 1 atualização documental | ✅ Granular |

---

## Diagram-Definition Cross-Check

| Task | Depends On (body) | Diagrama mostra | Status |
|---|---|---|---|
| T1 | None | Início | ✅ |
| T2 | T1 | T1 → T2 | ✅ |
| T3 | T2 | T2 → T3 | ✅ |
| T4 | T3 | T3 → T4 | ✅ |
| T5 [P] | T4 | T4 → T5 | ✅ |
| T6 [P] | T4 | T4 → T6 | ✅ |
| T7 | T4, T5, T6 | T4 + T5 + T6 → T7 | ✅ |
| T8 | T7 | T7 → T8 | ✅ |
| T9 | T8 | T8 → T9 | ✅ |

---

## Test Co-location Validation

| Task | Camada criada/modificada | Matriz atual requer | Task diz | Status |
|---|---|---|---|---|
| T1 | Dataverse schema | none | none | ✅ |
| T2 | Dataverse schema/lookup | none | none | ✅ |
| T3 | Código gerado | none | none | ✅ |
| T4 | Helpers puras em `src/lib/` | unit | unit | ✅ |
| T5 | Componente React + create flow | none (sem harness atual para UI) | none | ✅ |
| T6 | Componentes React de leitura | none (sem harness atual para UI) | none | ✅ |
| T7 | Componente React + integração Dataverse/incomes | none (sem harness atual para UI) | none | ✅ |
| T8 | Página React integradora | none (sem harness atual para UI) | none | ✅ |
| T9 | Validação manual + documentação | manual | manual | ✅ |

---

## Requirement Traceability (Tasks)

| Requirement ID | Story | Implementado em |
|---|---|---|
| REC-01 | Cadastro de acordo a receber com dados mínimos | T1, T2, T5 |
| REC-02 | Geração automática de parcelas | T2, T4, T5 |
| REC-03 | Vínculo e acompanhamento consolidado por acordo | T1, T2, T5, T6 |
| REC-04 | Seção/aba "A Receber" em Receitas | T8 |
| REC-05 | Visualização de parcela com devedor, vencimento, valor e status | T6, T8 |
| REC-06 | Exibição de saldo pendente e parcelas restantes | T4, T6, T8 |
| REC-07 | Confirmação manual de recebimento | T2, T7, T8 |
| REC-08 | Registro da data real de recebimento | T2, T7 |
| REC-09 | Bloqueio de confirmação duplicada | T2, T7 |
| REC-10 | Integração automática com totais de receita | T7, T8 |
| REC-11 | Contabilização pelo mês de recebimento real | T4, T7, T8 |
| REC-12 | Identificação da origem "A Receber" nas receitas realizadas | T7, T8 |
| REC-13 | Marcação de parcelas vencidas | T4, T6 |
| REC-14 | Localização/consolidação por devedor | T4, T6 |

**Coverage**: 14/14 mapeados ✅
