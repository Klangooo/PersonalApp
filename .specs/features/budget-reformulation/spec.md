# Budget Reformulation — Specification

## Problem Statement

A tela de orçamento mensal atual exige que o usuário configure um orçamento separado para cada mês, o que torna a funcionalidade impraticável no dia a dia. Além disso, o layout de lista vertical permite visualizar poucas categorias ao mesmo tempo, exigindo muito scroll. O resultado é que a funcionalidade simplesmente não é usada.

O objetivo desta reformulação é transformar o orçamento em um **plano fixo e reutilizável**: o usuário define uma vez quanto planeja gastar por categoria, e a tela passa a mostrar o consumo real de qualquer mês selecionado contra esse plano.

## Goals

- [ ] Eliminar a necessidade de recriar o orçamento todo mês
- [ ] Permitir visualizar rapidamente (em cards) o quanto foi gasto vs planejado por categoria, para um mês selecionado
- [ ] Permitir remover categorias do plano, sinalizando gastos nessas categorias como "fora do planejamento"
- [ ] Maximizar a densidade visual com layout em grid de cards

## Out of Scope

| Feature | Reason |
|---------|--------|
| Múltiplos planos de orçamento simultâneos | Single-user; um único plano é suficiente |
| Orçamentos diferentes por mês | Contradiz o objetivo de "configure uma vez" |
| Notificações/alertas de estouro | Descartado anteriormente (STATE.md) |
| Relatórios exportáveis | Fora do escopo do projeto |
| Total geral permitido (campo separado) | Substituído pela soma das alocações por categoria, que é mais preciso e elimina campo redundante |
| Migração automática de dados antigos | Usuário prefere começar do zero com plano vazio |
| Detalhamento de categorias na seção "Fora do Planejamento" | Apenas total agrupado é suficiente |

---

## User Stories

### P1: Plano de Orçamento Único ⭐ MVP

**User Story**: Como usuário, quero definir meu orçamento uma única vez com o valor mensal alocado por categoria de despesa, para que eu não precise reconfigurá-lo todo mês.

**Why P1**: Sem isso, a funcionalidade continua inútil para uso diário.

**Acceptance Criteria**:

1. WHEN o usuário acessa a tela de Orçamento THEN o sistema SHALL carregar um único plano de orçamento global (sem vínculo com mês/ano específico), identificado pelo nome `"Orçamento Padrão"` e `month`/`year` nulos
2. WHEN não existe nenhum plano cadastrado THEN o sistema SHALL exibir estado vazio com botão para adicionar categorias ao plano
3. WHEN o usuário altera o valor alocado de uma categoria e sai do campo (blur) THEN o sistema SHALL salvar automaticamente a alteração no plano global — sem botão Salvar explícito
4. WHEN o usuário retorna à tela em qualquer mês futuro THEN o sistema SHALL exibir o mesmo plano com os mesmos valores alocados

**Independent Test**: Definir alocações em Julho → trocar seletor para Agosto → os valores alocados permanecem idênticos, apenas os valores gastos mudam.

---

### P1: Comparativo Mensal de Execução ⭐ MVP

**User Story**: Como usuário, quero selecionar um mês e ver quanto gastei por categoria naquele mês comparado ao plano, para acompanhar a execução do meu orçamento.

**Why P1**: A utilidade do orçamento está na comparação com o real; sem isso não há valor.

**Acceptance Criteria**:

1. WHEN o usuário seleciona um mês THEN o sistema SHALL buscar as despesas daquele mês e exibir o valor gasto por categoria nos cards do plano
2. WHEN uma categoria tem gasto superior ao alocado THEN o card SHALL exibir barra de progresso vermelha e badge "Estourado"
3. WHEN uma categoria tem gasto entre 80%-100% do alocado THEN o card SHALL exibir badge de alerta (amarelo/laranja)
4. WHEN uma categoria não tem despesas no mês selecionado THEN o card SHALL exibir R$ 0,00 gasto e barra em 0%
5. WHEN o usuário troca o mês selecionado THEN o sistema SHALL recarregar apenas os dados de despesa, sem alterar o plano
6. WHEN o usuário está com um campo de alocação em edição (foco ativo) e troca o mês THEN o sistema SHALL exibir banner discreto "Alterações não salvas" antes de trocar

**Independent Test**: Lançar despesas em diversas categorias em Julho → selecionar Julho → verificar que cada card mostra o valor correto gasto.

---

### P1: Layout em Grid de Cards ⭐ MVP

**User Story**: Como usuário, quero ver todas as categorias do orçamento simultaneamente em um grid de cards compactos, para ter uma visão panorâmica rápida sem precisar rolar a página.

**Why P1**: O layout atual de lista é o principal limitador de usabilidade.

**Acceptance Criteria**:

1. WHEN a tela de orçamento é exibida THEN o sistema SHALL renderizar os cards em grid responsivo: 1 coluna em mobile, 2 colunas em tablet, 3 colunas em desktop (≥1024px)
2. WHEN um card é exibido THEN ele SHALL conter: ícone + nome da categoria (com cor), valor alocado (editável inline), valor gasto no mês, barra de progresso e badge percentual
3. WHEN o usuário edita o valor alocado diretamente no card e sai do campo THEN o sistema SHALL salvar automaticamente (auto-save on blur)
4. WHEN há mais de 9 categorias no plano THEN todas SHALL ser visíveis sem scroll excessivo graças ao grid
5. WHEN uma categoria está no plano com valor alocado = R$ 0 THEN o card SHALL ser exibido com barra zerada e badge "Sem alocação"
6. WHEN os cards são renderizados THEN eles SHALL ser ordenados por percentual gasto no mês (maior primeiro), com categorias sem gasto ao final

**Independent Test**: Com 12 categorias no plano em desktop, verificar que todas cabem sem scroll (ou com scroll mínimo) em grid de 3 colunas.

---

### P1: Remover Categoria do Plano ⭐ MVP

**User Story**: Como usuário, quero remover uma categoria do meu plano de orçamento, para que gastos nessa categoria apareçam como "fora do planejamento" em vez de dentro do plano.

**Why P1**: O controle de quais categorias fazem parte do plano é essencial para manter o orçamento significativo.

**Acceptance Criteria**:

1. WHEN o usuário clica em remover uma categoria do plano THEN o sistema SHALL exibir confirmação antes de remover
2. WHEN a remoção é confirmada THEN o sistema SHALL inativar o registro `cr6ca_budgetcategories` correspondente (statecode = 1)
3. WHEN uma categoria é removida do plano THEN gastos nessa categoria no mês selecionado SHALL ser somados na seção "Fora do Planejamento" como total agrupado (sem detalhar por categoria)
4. WHEN a seção "Fora do Planejamento" tem valor > 0 THEN ela SHALL ser exibida com destaque visual no final da tela (inclui gastos de categorias removidas E despesas sem categoria)
5. WHEN a seção "Fora do Planejamento" tem valor = 0 no mês selecionado THEN ela SHALL ficar oculta

**Independent Test**: Remover "Lazer" do plano → lançar despesa em Lazer → verificar que ela aparece na seção "Fora do Planejamento" e não nos cards do plano.

---

### P2: Adicionar Categoria ao Plano

**User Story**: Como usuário, quero adicionar uma categoria de despesa ao meu plano de orçamento com um valor mensal alocado, para expandir o controle orçamentário.

**Why P2**: Necessário para construir e manter o plano, mas implícito na P1 — sem add, não tem plano.

**Acceptance Criteria**:

1. WHEN o usuário clica em "Adicionar Categoria" THEN o sistema SHALL exibir uma lista de categorias de despesa que ainda não estão no plano (excluindo inativas)
2. WHEN o usuário seleciona uma categoria THEN o sistema SHALL criar um registro `cr6ca_budgetcategories` vinculado ao plano global com valor alocado = 0
3. WHEN a categoria é adicionada THEN um novo card SHALL aparecer imediatamente no grid com campo de alocação focado para edição
4. WHEN todas as categorias de despesa já estão no plano THEN o botão "Adicionar Categoria" SHALL estar desabilitado

**Independent Test**: Com categorias disponíveis, adicionar "Saúde" → verificar que um novo card aparece no grid.

---

### P2: Resumo do Orçamento (Header KPIs)

**User Story**: Como usuário, quero ver no topo da tela um resumo rápido com total planejado, total gasto no mês e saldo restante.

**Why P2**: Dá contexto imediato antes de detalhar por categoria.

**Acceptance Criteria**:

1. WHEN a tela carrega THEN o sistema SHALL exibir 3 KPIs no topo: "Total Planejado" (soma das alocações), "Gasto no Mês" (total de despesas do mês selecionado) e "Saldo" (planejado − gasto)
2. WHEN o saldo for negativo THEN ele SHALL ser exibido em vermelho
3. WHEN o saldo for positivo THEN ele SHALL ser exibido em verde
4. WHEN o mês selecionado muda THEN os KPIs SHALL atualizar automaticamente

**Independent Test**: Com alocações somando R$ 3.000 e despesas de R$ 2.200 no mês selecionado, verificar que os KPIs exibem R$ 3.000 / R$ 2.200 / R$ 800 (verde).

---

### P3: Reativação de Categoria Removida

**User Story**: Como usuário, quero poder reativar uma categoria que removi do plano, para restaurá-la caso mude de ideia.

**Why P3**: Nice-to-have — pode ser feito simplesmente adicionando novamente via P2.

**Acceptance Criteria**:

1. WHEN o usuário adiciona uma categoria que já existia anteriormente (inativa) THEN o sistema SHALL reativar o registro existente (statecode = 0) em vez de criar um novo

---

## Edge Cases

- WHEN não existe nenhum plano cadastrado e o usuário adiciona a primeira categoria THEN o sistema SHALL criar automaticamente o registro `cr6ca_budgets` com nome `"Orçamento Padrão"` e `month`/`year` nulos
- WHEN o sistema encontra registros antigos de `cr6ca_budgets` com `month`/`year` definidos THEN ele SHALL ignorá-los e procurar especificamente pelo registro com nome `"Orçamento Padrão"` e campos nulos
- WHEN uma despesa não tem categoria associada THEN ela SHALL ser contabilizada na seção "Fora do Planejamento" junto com as de categorias removidas (total único agrupado)
- WHEN o valor alocado de um card é salvo como 0 ou vazio THEN o sistema SHALL manter a categoria no plano com badge "Sem alocação" — sem removê-la do plano
- WHEN o usuário tem foco em um campo de alocação e altera o mês no seletor THEN o sistema SHALL exibir banner discreto de "Alterações não salvas" (o campo em edição ainda não foi salvo via blur)
- WHEN uma categoria previamente removida (inativa) é adicionada novamente THEN o sistema SHALL reativar o registro existente (statecode = 0) em vez de criar um duplicado

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
|----------------|-------|-------|--------|
| BDGT-01 | P1: Plano Único — carregamento global | Verified | Verified |
| BDGT-02 | P1: Plano Único — persistência sem mês/ano | Verified | Verified |
| BDGT-03 | P1: Comparativo Mensal — gasto por categoria | Verified | Verified |
| BDGT-04 | P1: Comparativo Mensal — estados visuais de progresso | Verified | Verified |
| BDGT-05 | P1: Grid de Cards — layout responsivo | Verified | Verified |
| BDGT-06 | P1: Grid de Cards — conteúdo do card | Verified | Verified |
| BDGT-07 | P1: Grid de Cards — edição inline | Verified | Verified |
| BDGT-08 | P1: Remover Categoria — inativar budgetcategory | Verified | Verified |
| BDGT-09 | P1: Remover Categoria — seção "Fora do Planejamento" | Verified | Verified |
| BDGT-10 | P2: Adicionar Categoria — seleção e criação | Verified | Verified |
| BDGT-11 | P2: KPIs de Resumo — total planejado / gasto / saldo | Verified | Verified |
| BDGT-12 | P3: Reativação de categoria removida | Verified | Verified |

**Coverage:** 12 total, 12 mapeados para tasks, 0 pendentes

---

## Data Model Changes

### `cr6ca_budgets` — comportamento alterado
- Passa a ser usado com **um único registro ativo** sem `cr6ca_month`/`cr6ca_year` definidos
- Nome padrão: `"Orçamento Padrão"`
- O campo `cr6ca_total_allowed` se torna opcional/ignorado (substituído pela soma das alocações)
- Registros antigos com month/year são ignorados pela nova lógica de carga

### `cr6ca_budgetcategories` — sem mudança estrutural
- Continua vinculando budget ↔ category com `cr6ca_allocated_amount`
- Remoção do plano → `statecode = 1` (inativo) — sem exclusão física

### Nenhuma nova tabela necessária

---

## Success Criteria

- [ ] Usuário define o plano uma única vez e nunca mais precisa reconfigurá-lo mês a mês
- [ ] Com 10+ categorias no plano, todas são visíveis em desktop sem scroll significativo
- [ ] Gastos em categorias fora do plano aparecem claramente na seção dedicada
- [ ] O fluxo completo (ver plano → selecionar mês → ver execução) leva menos de 10 segundos
