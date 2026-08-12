# Portfolio Reformulation — Specification

**Created:** 2026-08-12
**Status:** Ready for Design

---

## Problem Statement

O módulo de Carteira atual (F6) foi implementado com um modelo genérico de Ativos + Posições que não suporta bem a diversidade real de investimentos brasileiros (renda fixa com indexadores, múltiplos aportes, caixinhas de banco etc.). Os valores precisam de atualização manual, não há automação de cotações, e a meta de alocação existe apenas por ativo individual — sem visão por categoria. O resultado é um módulo pouco útil no dia a dia.

Esta reformulação substitui completamente a lógica da carteira para suportar os principais tipos de ativos do investidor brasileiro, atualização automática de preços via brapi.dev + API BCB, e um sistema de metas de alocação por categoria personalizável com sugestão de redistribuição de aportes.

## Goals

- [ ] Suportar ações e FIIs com cotação automática diária via brapi.dev (Power Automate Flow)
- [ ] Suportar renda fixa (Caixinha, Tesouro Direto, CDB, LCI/LCA etc.) com cálculo de rendimento via taxa informada + indexadores da API do BCB
- [ ] Permitir múltiplos aportes por ativo de renda fixa, consolidados numa visão única
- [ ] Exibir lucro/perda (R$ e %) por ativo, por categoria e total da carteira
- [ ] Permitir criação de categorias de alocação personalizadas com meta percentual por categoria
- [ ] Oferecer sugestão de redistribuição de aportes dado um valor disponível para investir
- [ ] Reformular completamente a UI: visão por categoria com ativos aninhados

## Out of Scope

| Feature | Reason |
|---|---|
| Integração automática com corretoras/bancos | F21 do roadmap |
| Sugestão de qual ativo comprar dentro da categoria | Aumenta complexidade; próximo ciclo |
| Cenário com venda de ativos na redistribuição | Decisão: apenas aportes |
| Histórico de cotações / gráficos de evolução temporal | Próximo ciclo |
| Suporte a cripto com cotação automática | Fora do escopo desta reformulação |
| Projeções e simulações | F22 do roadmap |
| Variação do dia de renda fixa (RF não tem variação intraday relevante) | Sem API adequada |
| Meta de alocação por ativo individual | Substituída por meta por categoria |

---

## User Stories

### P1: Registrar ativo de ações/FII com cotação automática ⭐ MVP

**User Story**: Como investidor, quero cadastrar ações e FIIs informando ticker, preço médio de compra e quantidade, para que o sistema calcule meu lucro/perda automaticamente com o preço atual.

**Why P1**: Base da carteira. Sem isso nada funciona.

**Acceptance Criteria**:

1. WHEN o usuário cria/edita um ativo de tipo Ação ou FII THEN o sistema SHALL solicitar: ticker (obrigatório), nome (obrigatório), categoria de alocação (obrigatório)
2. WHEN o usuário cria uma posição de ação/FII THEN o sistema SHALL solicitar: quantidade (obrigatório), preço médio de compra (obrigatório)
3. WHEN o sistema exibe a posição THEN SHALL mostrar: valor investido (qtd × preço médio), valor atual (qtd × preço atual), lucro/perda em R$, lucro/perda em %
4. WHEN o preço atual não foi ainda atualizado pelo Flow THEN o sistema SHALL usar o preço médio como fallback e indicar visualmente que o preço está desatualizado
5. WHEN o usuário exclui um ativo THEN o sistema SHALL excluir também todas as posições/aportes vinculados

**Independent Test**: Cadastrar PETR4 com 100 cotas a R$32,00 preço médio e preço atual de R$35,00 → ver lucro de R$300 (9,38%)

---

### P1: Registrar ativo de renda fixa com múltiplos aportes ⭐ MVP

**User Story**: Como investidor, quero cadastrar ativos de renda fixa (Caixinha, Tesouro Direto, CDB etc.) informando sub-tipo, indexador e taxa, e poder registrar múltiplos aportes com datas diferentes, para que o sistema calcule o valor atual acumulado.

**Why P1**: Renda fixa é parte essencial da carteira brasileira.

**Acceptance Criteria**:

1. WHEN o usuário cria um ativo de tipo Renda Fixa THEN o sistema SHALL solicitar: nome, sub-tipo (Caixinha, Tesouro Direto, CDB, LCI, LCA, Outro), indexador (CDI, SELIC, IPCA, Taxa Fixa), percentual/taxa (ex: 115 para "115% CDI", ou 12.5 para "12.5% a.a."), categoria de alocação
2. WHEN o usuário adiciona um aporte a um ativo RF THEN o sistema SHALL solicitar: valor principal (R$), data do aporte
3. WHEN o sistema calcula o valor atual de um aporte RF THEN SHALL usar: principal × (1 + taxa_acumulada_desde_data_aporte), onde a taxa acumulada é obtida da API do Banco Central (BCB SGS)
4. WHEN o sistema exibe o ativo RF THEN SHALL mostrar: total principal investido (soma de aportes), valor atual acumulado (soma de valores calculados), lucro total em R$ e %
5. WHEN não for possível obter a taxa do BCB THEN o sistema SHALL usar a última taxa disponível e indicar visualmente a data de referência

**Independent Test**: Registrar Caixinha Nubank — 115% CDI, aporte de R$1.000 em 01/01/2025 → ver valor atual estimado com base no CDI acumulado

---

### P1: Power Automate Flow — Atualização diária de cotações ⭐ MVP

**User Story**: Como investidor, quero que os preços de ações e FIIs sejam atualizados automaticamente todo dia às 18h, sem precisar entrar manualmente, para que minha carteira reflita sempre o valor real.

**Why P1**: Sem atualização automática, a carteira perde utilidade diária.

**Acceptance Criteria**:

1. WHEN o Flow roda (18h diariamente) THEN SHALL buscar na tabela `cr6ca_assets` todos os ativos com tipo = Ação ou FII e status ativo
2. WHEN o Flow consulta a brapi.dev THEN SHALL usar o endpoint `/api/quote/{tickers}` passando os tickers em lote (máx 50 por chamada)
3. WHEN a brapi.dev retorna resultado para um ticker THEN o Flow SHALL atualizar na tabela de posições do ativo: `cr6ca_current_price`, `cr6ca_daily_change` (variação absoluta do dia), `cr6ca_daily_change_pct` (variação %), `cr6ca_last_updated` (timestamp da atualização)
4. WHEN a brapi.dev retorna erro para um ticker específico THEN o Flow SHALL logar o erro e continuar os demais (não falhar o Flow inteiro)
5. WHEN o Flow conclui THEN SHALL registrar em log: quantidade de ativos atualizados, falhas, timestamp

**Independent Test**: Triggerar o Flow manualmente e verificar que `cr6ca_last_updated` foi atualizado para todos os ativos Ação/FII com hora próxima de agora

---

### P1: Criação e gestão de categorias de alocação ⭐ MVP

**User Story**: Como investidor, quero criar categorias de alocação personalizadas (ex: "FIIs", "Ações BR") e associar cada ativo a uma categoria, para montar minha estratégia de alocação.

**Why P1**: Sem categorias não é possível definir metas nem calcular redistribuição.

**Acceptance Criteria**:

1. WHEN o usuário acessa as configurações da carteira THEN SHALL poder criar/editar/excluir categorias de alocação com: nome (obrigatório), cor (opcional, gerada automaticamente se omitida)
2. WHEN o usuário tenta excluir uma categoria que possui ativos vinculados THEN o sistema SHALL bloquear a exclusão e informar quantos ativos estão associados
3. WHEN o usuário cria/edita um ativo THEN SHALL poder selecionar a categoria de alocação de uma lista das categorias criadas
4. WHEN não existem categorias cadastradas THEN o sistema SHALL exibir mensagem orientando o usuário a criar uma categoria primeiro

**Independent Test**: Criar categoria "FIIs", associar HGLG11, verificar que aparece agrupado sob "FIIs" na visão principal

---

### P1: Meta de alocação por categoria ⭐ MVP

**User Story**: Como investidor, quero definir um percentual meta para cada categoria (ex: FIIs = 30%, Ações = 50%, RF = 20%) totalizando 100%, para monitorar se minha carteira está alinhada com minha estratégia.

**Why P1**: Central para a feature de redistribuição.

**Acceptance Criteria**:

1. WHEN o usuário edita a meta de alocação THEN o sistema SHALL exibir todas as categorias com campo para % meta
2. WHEN o usuário tenta salvar as metas THEN o sistema SHALL validar que a soma é exatamente 100% e bloquear com mensagem de erro caso contrário
3. WHEN as metas estão salvas THEN o sistema SHALL exibir no card de alocação: gráfico de pizza duplo (alocação atual × meta) e o desvio de cada categoria (atual% − meta%)
4. WHEN uma categoria tem alocação atual > meta THEN o sistema SHALL indicar visualmente (cor/ícone) que está acima do alvo
5. WHEN uma categoria tem alocação atual < meta THEN o sistema SHALL indicar visualmente que está abaixo do alvo

**Independent Test**: Definir metas FII=30%, Ações=50%, RF=20% → verificar gráfico mostrando posição atual vs meta com desvios

---

### P1: Sugestão de redistribuição de aportes ⭐ MVP

**User Story**: Como investidor, quero informar quanto tenho disponível para investir e receber uma sugestão de quanto aportar em cada categoria para me aproximar da meta de alocação, para tomar decisões de investimento mais rápidas.

**Why P1**: Feature principal solicitada, fecha o ciclo de utilidade da carteira.

**Acceptance Criteria**:

1. WHEN o usuário clica em "Sugerir Redistribuição" THEN o sistema SHALL exibir um input para o valor disponível (R$)
2. WHEN o usuário informa o valor e confirma THEN o sistema SHALL calcular: para cada categoria abaixo da meta, proporcionalmente quanto do valor disponível deve ser aportado para minimizar o desvio da meta
3. WHEN o sistema exibe a sugestão THEN SHALL mostrar por categoria: valor sugerido (R$), % atual antes do aporte, % projetada após o aporte
4. WHEN todas as categorias estão no alvo ou acima THEN o sistema SHALL informar "Sua carteira está alinhada com a meta — nenhum aporte necessário"
5. WHEN o usuário fecha/descarta a sugestão THEN o sistema SHALL NÃO realizar nenhuma operação — é apenas consultivo

**Independent Test**: Com FIIs abaixo da meta em 10%, informar R$1.000 disponíveis → ver sugestão de aporte proporcional nas categorias abaixo da meta

---

### P2: Visão reformulada — por categoria com ativos aninhados

**User Story**: Como investidor, quero ver minha carteira organizada por categoria, com os ativos agrupados abaixo de cada uma, para ter uma visão estruturada de onde está meu dinheiro.

**Why P2**: UX principal da reformulação, mas os dados precisam estar corretos primeiro (P1).

**Acceptance Criteria**:

1. WHEN o usuário acessa a página de Carteira THEN SHALL ver: KPIs no topo (Total Investido, Valor Atual, Lucro/Perda R$, Lucro/Perda %), card de alocação atual vs meta com gráfico, lista de categorias expansíveis com ativos aninhados
2. WHEN o usuário expande uma categoria THEN SHALL ver os ativos da categoria com: nome/ticker, valor atual, lucro/perda %, variação do dia (para ações/FIIs), último preço atualizado em
3. WHEN o usuário clica em um ativo THEN SHALL poder editar ou excluir
4. WHEN não há ativos cadastrados THEN o sistema SHALL exibir empty state com CTA para adicionar primeiro ativo
5. WHEN o preço de um ativo está desatualizado (> 2 dias sem atualização) THEN o sistema SHALL indicar visualmente com ícone/cor de aviso

**Independent Test**: Ver página com pelo menos uma categoria e dois ativos de tipos diferentes corretamente agrupados

---

### P2: Variação do dia para ações e FIIs

**User Story**: Como investidor, quero ver a variação do dia (% e R$) de cada ação e FII na minha carteira, para acompanhar o desempenho em tempo real após a atualização diária.

**Why P2**: Valor adicional, depende do Flow (P1) funcionar.

**Acceptance Criteria**:

1. WHEN o Flow atualizou o preço do dia THEN o sistema SHALL exibir ao lado do ativo: `+0,85%` ou `-1,20%` com cor verde/vermelho
2. WHEN a variação do dia ainda não foi atualizada THEN o campo de variação SHALL ficar vazio ou exibir `—`

**Independent Test**: Após rodar o Flow, verificar variações visíveis na lista de ativos

---

### P3: Configurações de categorias dentro da página de Carteira

**User Story**: Como investidor, quero acessar o gerenciamento de categorias de alocação diretamente dentro da página de Carteira (não apenas em Configurações), para não sair do contexto ao montar a estratégia.

**Why P3**: Conveniência; o acesso via Configurações já é suficiente para MVP.

**Acceptance Criteria**:

1. WHEN o usuário clica em "Gerenciar Categorias" na página de Carteira THEN SHALL abrir um modal/drawer com CRUD de categorias
2. WHEN o usuário salva uma nova categoria THEN o sistema SHALL atualizar a lista de categorias disponíveis no formulário de ativos sem recarregar a página

---

## Modelo de Dados — Mudanças Necessárias

### Entidades existentes a modificar

| Entidade | Campo | Mudança |
|---|---|---|
| `cr6ca_assets` | `cr6ca_type` | Manter (Ação, FII, RF, Cripto, Caixa) |
| `cr6ca_assets` | `cr6ca_target_allocation` | **Remover** — substituído por meta na categoria |
| `cr6ca_assets` | `cr6ca_rf_subtype` | **Novo** — enum: Caixinha, Tesouro Direto, CDB, LCI, LCA, Outro |
| `cr6ca_assets` | `cr6ca_rf_indexer` | **Novo** — enum: CDI, SELIC, IPCA, TaxaFixa |
| `cr6ca_assets` | `cr6ca_rf_rate` | **Novo** — decimal (ex: 115 para 115% CDI, 12.5 para 12.5% a.a.) |
| `cr6ca_positions` | `cr6ca_daily_change` | **Novo** — variação absoluta do dia (R$) |
| `cr6ca_positions` | `cr6ca_daily_change_pct` | **Novo** — variação percentual do dia |

### Entidades novas a criar

| Entidade | Campos | Descrição |
|---|---|---|
| `cr6ca_alloc_categories` | id, name, color, target_pct | Categorias de alocação personalizadas |
| `cr6ca_rf_contributions` | id, asset_id, principal, contribution_date, current_value, last_calc_date | Aportes individuais de renda fixa |

### Relacionamento novo

- `cr6ca_assets` → `cr6ca_alloc_categories` (N:1) — cada ativo pertence a uma categoria

---

## Edge Cases

- WHEN o ticker informado não é encontrado na brapi.dev THEN o Flow SHALL marcar o ativo com flag `cr6ca_price_fetch_error = true` e o app SHALL exibir aviso ao usuário
- WHEN a API do BCB não responde THEN o app SHALL usar a última taxa salva localmente (cache no Dataverse) e indicar a data de referência
- WHEN o usuário tenta excluir uma categoria com ativos vinculados THEN o sistema SHALL bloquear e listar os ativos vinculados
- WHEN a soma das metas de alocação é diferente de 100% THEN o sistema SHALL mostrar a soma atual e quantos % faltam/sobram
- WHEN um ativo RF tem múltiplos aportes em datas diferentes THEN o cálculo de rendimento SHALL ser feito individualmente por aporte (cada um com seu período de capitalização)
- WHEN o valor disponível para redistribuição é R$0 ou negativo THEN o sistema SHALL rejeitar com mensagem de validação
- WHEN nenhuma categoria tem meta definida THEN o botão "Sugerir Redistribuição" SHALL ficar desabilitado

---

## Requirement Traceability

| Requirement ID | Story | Status |
|---|---|---|
| PTFL-01 | P1: Registrar ativo Ação/FII | ✅ Verified |
| PTFL-02 | P1: Posição Ação/FII com cálculo lucro/perda | ✅ Verified |
| PTFL-03 | P1: Registrar ativo Renda Fixa com sub-tipo/indexador/taxa | ✅ Verified |
| PTFL-04 | P1: Múltiplos aportes RF com data | ✅ Verified |
| PTFL-05 | P1: Cálculo de valor atual RF via API BCB | ⏳ Aguardando Flow (T14) |
| PTFL-06 | P1: Power Automate Flow — busca diária brapi.dev | ⏳ Aguardando criação manual do Flow (T13) |
| PTFL-07 | P1: Flow — salvar preço atual + variação dia no Dataverse | ⏳ Aguardando criação manual do Flow (T13) |
| PTFL-08 | P1: Flow — tratamento de erro por ticker | ⏳ Aguardando criação manual do Flow (T13) |
| PTFL-09 | P1: CRUD de categorias de alocação | ✅ Verified |
| PTFL-10 | P1: Associar ativo a categoria de alocação | ✅ Verified |
| PTFL-11 | P1: Definição de metas percentuais por categoria (soma = 100%) | ✅ Verified |
| PTFL-12 | P1: Gráfico alocação atual vs meta | ✅ Verified |
| PTFL-13 | P1: Sugestão de redistribuição dado valor disponível | ✅ Verified |
| PTFL-14 | P2: UI reformulada — visão por categoria com ativos aninhados | ✅ Verified |
| PTFL-15 | P2: Variação do dia em ativos Ação/FII | ✅ Verified (campo presente; populado pelo Flow) |
| PTFL-16 | P2: Indicador visual de preço desatualizado | ✅ Verified |
| PTFL-17 | P3: Gerenciamento de categorias inline na página de Carteira | ✅ Verified |

**Coverage:** 17 total, 14 Verified, 3 aguardando Flows manuais (T13/T14)

---

## Success Criteria

- [ ] Usuário consegue cadastrar ação, FII e produto de renda fixa em menos de 2 minutos cada
- [ ] Preços de ações/FIIs são atualizados automaticamente sem interação do usuário
- [ ] Lucro/perda em R$ e % é calculado corretamente para todos os tipos de ativo
- [ ] Usuário consegue configurar metas de alocação e ver o desvio atual vs meta de forma visual
- [ ] Sugestão de redistribuição retorna valores corretos e proporcionais para o aporte informado
- [ ] Nenhum dado da carteira anterior (ativos/posições existentes) é perdido durante a migração
