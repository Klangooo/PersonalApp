# Melhorias no Cadastro de Despesas — Specification

## Problem Statement

O fluxo atual de despesas não automatiza o preenchimento de meses futuros para contas fixas e parceladas, exigindo entrada manual repetitiva. Além disso, os destaques do dashboard (cards de resumo) não mostram informações úteis — "maior despesa" e "quantidade de despesas" são genéricos demais e não ajudam na tomada de decisão financeira.

## Goals

- [ ] Eliminar entrada manual repetitiva para despesas fixas (preenchimento automático 7 meses)
- [ ] Eliminar entrada manual repetitiva para despesas parceladas (preenchimento total de parcelas)
- [ ] Substituir destaques genéricos por informações acionáveis (categoria dominante + total em parcelas)
- [ ] Simplificar os tipos de despesa removendo "Pontual"

## Out of Scope

| Feature | Reason |
|---------|--------|
| Notificações de vencimento | Fora do escopo v1 |
| Importação automática de parcelas via fatura | Complexidade de integração com bancos |
| Projeção de gastos futuros baseada em fixas/parceladas | Feature separada (v2) |
| Agrupamento/filtro avançado por categoria | Feature de dashboard (F4) |

---

## User Stories

### P1: Preenchimento Automático de Despesas Fixas ⭐ MVP

**User Story**: Como usuário, eu quero que ao cadastrar uma despesa fixa ela seja automaticamente replicada para o mês atual + 6 meses futuros, para não precisar lançar manualmente a mesma despesa todo mês.

**Why P1**: Despesas fixas são a maior fonte de repetição manual. Automatizar elimina o atrito principal.

**Acceptance Criteria**:

1. WHEN usuário cadastra despesa fixa no mês M THEN sistema SHALL criar 7 registros: mês M até mês M+6
2. WHEN usuário edita o valor de uma despesa fixa no mês M THEN sistema SHALL atualizar apenas os registros de meses futuros (M+1 em diante), mantendo meses passados inalterados
3. WHEN usuário exclui uma despesa fixa THEN sistema SHALL exibir confirmação perguntando se deseja remover também as ocorrências futuras
4. WHEN usuário confirma exclusão com remoção de futuras THEN sistema SHALL excluir o registro atual e todos os registros futuros vinculados
5. WHEN usuário cancela a confirmação de exclusão THEN sistema SHALL excluir apenas o registro selecionado

**Independent Test**: Cadastrar "Aluguel R$2000" no mês 5 → verificar que meses 5-11 têm o registro. Editar valor para R$2100 no mês 7 → meses 5,6 mantêm R$2000, meses 7-11 passam para R$2100.

---

### P1: Preenchimento Automático de Despesas Parceladas ⭐ MVP

**User Story**: Como usuário, eu quero que ao declarar uma parcela de compra parcelada o sistema preencha automaticamente todas as parcelas (passadas e futuras), para ter visibilidade completa do compromisso financeiro.

**Why P1**: Parcelamentos são o principal ponto cego — sem visibilidade de todas as parcelas, é impossível planejar.

**Acceptance Criteria**:

1. WHEN usuário cadastra parcela N de X no mês M com valor V THEN sistema SHALL criar X registros distribuídos: parcela 1 no mês (M - N + 1), parcela 2 no mês (M - N + 2)... parcela X no mês (M - N + X)
2. WHEN parcelas retroativas caem em meses passados THEN sistema SHALL registrá-las normalmente nesses meses
3. WHEN usuário edita o valor de uma parcela no mês M THEN sistema SHALL atualizar apenas as parcelas de meses futuros (M+1 em diante)
4. WHEN todas as parcelas são geradas THEN cada registro SHALL exibir "Parcela N/X" para identificação clara

**Independent Test**: Declarar parcela 2/10 de R$100 no mês 5 → verificar parcela 1 no mês 4, parcela 2 no mês 5, parcela 3 no mês 6... parcela 10 no mês 1 do próximo ano. Cada registro mostra "Parcela N/10".

---

### P1: Remoção do Tipo "Pontual" ⭐ MVP

**User Story**: Como usuário, eu quero que o tipo de despesa "Pontual" seja removido para simplificar a categorização.

**Why P1**: Tipo redundante que não agrega valor à classificação.

**Acceptance Criteria**:

1. WHEN sistema carrega tipos de despesa THEN "Pontual" SHALL NOT aparecer como opção disponível
2. WHEN existem despesas históricas do tipo "Pontual" THEN sistema SHALL migrá-las para o tipo padrão (variável)

**Independent Test**: Abrir formulário de nova despesa → tipo "Pontual" não aparece na lista.

---

### P1: Card "Categoria com Maior Despesa" ⭐ MVP

**User Story**: Como usuário, eu quero ver qual categoria concentra mais gastos no mês, para identificar rapidamente onde estou gastando mais.

**Why P1**: Substituição direta de um destaque existente por informação acionável.

**Acceptance Criteria**:

1. WHEN mês tem despesas registradas THEN card SHALL exibir nome da categoria com maior soma total e o valor agregado
2. WHEN mês não tem despesas THEN card SHALL exibir estado vazio (ex: "Sem despesas este mês")
3. WHEN há empate entre categorias THEN sistema SHALL exibir qualquer uma das empatadas (primeira encontrada)

**Independent Test**: Mês com Alimentação R$500, Transporte R$300, Lazer R$200 → card mostra "Alimentação — R$500,00".

---

### P1: Card "Compras Parceladas" ⭐ MVP

**User Story**: Como usuário, eu quero ver o total gasto em parcelas no mês, para ter noção de quanto do meu orçamento está comprometido com parcelamentos.

**Why P1**: Substituição direta de um destaque existente por informação financeira relevante.

**Acceptance Criteria**:

1. WHEN mês tem despesas parceladas THEN card SHALL exibir o valor total (soma de todas as parcelas daquele mês)
2. WHEN mês não tem despesas parceladas THEN card SHALL exibir "R$0,00" ou estado vazio
3. WHEN cálculo é feito THEN sistema SHALL somar apenas despesas do tipo "Parcelada" no mês selecionado

**Independent Test**: Mês com 3 parcelas (R$100 + R$50 + R$200) → card mostra "Compras Parceladas — R$350,00".

---

## Edge Cases

- WHEN usuário cadastra despesa fixa no mês 11 (novembro) THEN sistema SHALL criar registros que cruzam para o ano seguinte (nov → mai do próximo ano)
- WHEN usuário cadastra parcela 1/3 no mês 1 THEN sistema SHALL criar parcelas nos meses 1, 2, 3 (sem retroativas)
- WHEN usuário cadastra parcela 10/10 no mês 5 THEN sistema SHALL criar parcelas retroativas nos meses 5 até mês -4 (agosto do ano anterior se mês 5 = maio)
- WHEN despesa fixa é excluída e não há futuras (último mês) THEN sistema SHALL excluir apenas o registro sem exibir confirmação de futuras
- WHEN valor editado de parcelada no último mês de parcela THEN sistema SHALL não alterar nenhuma outra (não há futuras)

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
|---|---|---|---|
| EXP-01 | P1: Preenchimento Auto Fixas | Specify | Pending |
| EXP-02 | P1: Edição propaga para futuras (fixas) | Specify | Pending |
| EXP-03 | P1: Exclusão com confirmação (fixas) | Specify | Pending |
| EXP-04 | P1: Preenchimento Auto Parceladas | Specify | Pending |
| EXP-05 | P1: Parcelas retroativas registradas | Specify | Pending |
| EXP-06 | P1: Edição propaga para futuras (parceladas) | Specify | Pending |
| EXP-07 | P1: Identificação "Parcela N/X" | Specify | Pending |
| EXP-08 | P1: Remoção tipo Pontual | Specify | Pending |
| EXP-09 | P1: Card categoria com maior despesa | Specify | Pending |
| EXP-10 | P1: Card compras parceladas | Specify | Pending |

**Coverage:** 10 total, 0 mapped to tasks, 10 unmapped ⚠️

---

## Success Criteria

- [ ] Cadastrar despesa fixa preenche 7 meses automaticamente sem intervenção manual
- [ ] Cadastrar parcela gera todas as parcelas (passadas e futuras) corretamente
- [ ] Edição de valor em fixas/parceladas propaga apenas para registros futuros
- [ ] Cards de destaque mostram "Categoria com maior despesa" e "Compras parceladas" com valores corretos
- [ ] Tipo "Pontual" não aparece mais na interface
