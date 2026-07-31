# A Receber no Módulo de Receitas — Specification

## Problem Statement

O módulo de receitas hoje registra apenas entradas já realizadas. Isso dificulta acompanhar valores que terceiros ainda precisam te pagar, especialmente quando o pagamento acontece em parcelas ao longo de vários meses. A feature "A Receber" adiciona uma visão previsional e operacional dentro de Receitas para mostrar quem deve, quanto falta receber, quando cada parcela vence e quando uma parcela foi de fato recebida.

## Goals

- [ ] Permitir cadastro de valores a receber com devedor, valor total, plano de parcelas e agenda prevista
- [ ] Exibir visão clara de parcelas em aberto, vencidas, recebidas e quantas ainda faltam
- [ ] Permitir confirmação manual de recebimento sem exigir lançamento manual duplicado em Receitas
- [ ] Fazer com que parcelas confirmadas componham os totais de receita do mês de recebimento real

## Out of Scope

| Feature | Reason |
|---------|--------|
| Pagamentos parciais | Fora do primeiro ciclo; MVP considera parcela como recebida apenas quando quitada integralmente |
| Lembretes/notificações de cobrança | Não é necessário para a dor principal atual |
| Cobrança automática, envio de mensagens ou integrações bancárias | Exige integrações externas e foge do fluxo manual desejado |
| Multi-usuário ou compartilhamento de cobranças | Produto segue single-user |
| Relatórios avançados por devedor | Pode entrar em evolução futura, mas não bloqueia o MVP |

---

## User Stories

### P1: Cadastrar um valor a receber parcelado com agenda automática ⭐ MVP

**User Story**: Como usuário, eu quero cadastrar um valor que alguém me deve informando quem deve, valor total, data inicial e quantidade de parcelas, para que o sistema gere automaticamente todas as parcelas previstas.

**Why P1**: Sem esse cadastro estruturado não existe base para acompanhar recebimentos futuros nem parcelas pendentes.

**Acceptance Criteria**:

1. WHEN usuário cria um novo registro em "A Receber" THEN sistema SHALL exigir ao menos descrição, devedor, valor total, quantidade de parcelas e data da primeira parcela
2. WHEN usuário informa quantidade de parcelas maior que 1 THEN sistema SHALL gerar automaticamente todas as parcelas previstas com número da parcela, valor da parcela e data prevista de vencimento
3. WHEN usuário informa apenas 1 parcela THEN sistema SHALL gerar um único recebimento previsto
4. WHEN a geração das parcelas for concluída THEN sistema SHALL manter o vínculo entre as parcelas do mesmo acordo para acompanhamento consolidado

**Independent Test**: Cadastrar "Empréstimo João", total de R$1.200, 6 parcelas, primeira parcela em 2026-08-10 e verificar que o app gera 6 parcelas vinculadas com numeração 1/6 até 6/6.

---

### P1: Acompanhar carteira de valores a receber dentro de Receitas ⭐ MVP

**User Story**: Como usuário, eu quero uma seção/aba "A Receber" dentro da tela de Receitas, para enxergar rapidamente o que ainda falta receber, de quem e em que status está cada parcela.

**Why P1**: Acompanhamento é o principal motivo da feature e precisa ficar perto da visualização já existente de receitas.

**Acceptance Criteria**:

1. WHEN usuário abrir a tela de Receitas THEN sistema SHALL disponibilizar uma seção ou aba dedicada chamada "A Receber"
2. WHEN a seção "A Receber" carregar THEN sistema SHALL mostrar cada parcela com devedor, descrição, parcela N/X, data prevista, valor e status
3. WHEN existirem parcelas em aberto THEN sistema SHALL mostrar quantas parcelas faltam por acordo e o saldo ainda pendente daquele acordo
4. WHEN não existirem valores a receber cadastrados THEN sistema SHALL exibir estado vazio orientando o cadastro do primeiro acordo

**Independent Test**: Abrir Receitas > A Receber e validar que uma dívida parcelada aparece com devedor, parcela atual, vencimento, saldo pendente e quantidade restante.

---

### P1: Confirmar manualmente o recebimento de uma parcela ⭐ MVP

**User Story**: Como usuário, eu quero confirmar manualmente quando uma parcela foi paga, para transformar um valor previsto em receita efetivamente recebida.

**Why P1**: O fluxo desejado depende de confirmação manual; sem isso a aplicação não distingue previsão de dinheiro já recebido.

**Acceptance Criteria**:

1. WHEN usuário confirmar uma parcela em aberto THEN sistema SHALL marcar a parcela como recebida
2. WHEN usuário confirmar uma parcela THEN sistema SHALL registrar a data real de recebimento como a data da confirmação, ou data escolhida no ato se o fluxo permitir preenchimento explícito
3. WHEN parcela for marcada como recebida THEN sistema SHALL impedir nova confirmação duplicada da mesma parcela
4. WHEN parcela já estiver recebida THEN sistema SHALL exibir o status correspondente e a data real do recebimento

**Independent Test**: Confirmar manualmente a parcela 2/6 de um acordo e verificar que ela sai do status em aberto para recebida com data real gravada.

---

### P1: Somar parcelas recebidas aos totais de receita do mês correto ⭐ MVP

**User Story**: Como usuário, eu quero que parcelas confirmadas passem a contar automaticamente nos totais de receita do mês do recebimento real, para não precisar lançar a mesma entrada duas vezes.

**Why P1**: Essa é a integração central com o módulo atual de Receitas e elimina retrabalho manual.

**Acceptance Criteria**:

1. WHEN uma parcela for confirmada como recebida THEN sistema SHALL incluí-la nos totais e listagens de receita do mês da data real de recebimento
2. WHEN uma parcela estiver apenas prevista e ainda não confirmada THEN sistema SHALL NOT somá-la nos totais de receita realizada
3. WHEN parcela prevista para um mês for confirmada em outro mês THEN sistema SHALL contabilizar a receita apenas no mês da confirmação real
4. WHEN usuário visualizar o mês em que ocorreu o recebimento THEN sistema SHALL permitir identificar que aquela entrada veio de um item originalmente cadastrado em "A Receber"

**Independent Test**: Confirmar em setembro uma parcela prevista para agosto e verificar que ela aparece nos totais e listagem de setembro, não de agosto.

---

### P2: Destacar parcelas vencidas e pendências por devedor

**User Story**: Como usuário, eu quero identificar rapidamente parcelas vencidas e concentrar a visão por pessoa, para priorizar cobranças e entender quem ainda me deve.

**Why P2**: Ajuda operacional importante, mas o MVP ainda funciona sem priorização visual mais avançada.

**Acceptance Criteria**:

1. WHEN a data prevista de uma parcela passar e ela continuar sem confirmação THEN sistema SHALL marcá-la como vencida
2. WHEN usuário filtrar ou agrupar a visão THEN sistema SHALL permitir localizar parcelas por devedor
3. WHEN um devedor possuir múltiplos acordos THEN sistema SHALL permitir ver o total pendente consolidado daquele devedor

**Independent Test**: Deixar uma parcela com vencimento no passado sem confirmação e verificar que ela aparece como vencida e associada ao devedor correto.

---

## Edge Cases

- WHEN o valor total não dividir igualmente entre as parcelas THEN sistema SHALL aplicar regra consistente de arredondamento para que a soma final bata com o valor total do acordo
- WHEN a primeira parcela for cadastrada no fim do mês THEN sistema SHALL preservar uma agenda previsível para as parcelas seguintes conforme a regra de data adotada pelo produto
- WHEN um acordo tiver todas as parcelas confirmadas THEN sistema SHALL apresentá-lo como concluído
- WHEN usuário confirmar a última parcela pendente de um acordo THEN sistema SHALL atualizar a contagem de parcelas restantes para zero
- WHEN uma parcela estiver vencida e for confirmada depois THEN sistema SHALL remover o status de vencida e registrar a receita no mês do recebimento real

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
|---|---|---|---|
| REC-01 | P1: Cadastro de acordo a receber com dados mínimos | Execute | Verified |
| REC-02 | P1: Geração automática de parcelas | Execute | Verified |
| REC-03 | P1: Vínculo e acompanhamento consolidado por acordo | Execute | Verified |
| REC-04 | P1: Seção/aba "A Receber" em Receitas | Execute | Verified |
| REC-05 | P1: Visualização de parcela com devedor, vencimento, valor e status | Execute | Verified |
| REC-06 | P1: Exibição de saldo pendente e parcelas restantes | Execute | Verified |
| REC-07 | P1: Confirmação manual de recebimento | Execute | Verified |
| REC-08 | P1: Registro da data real de recebimento | Execute | Verified |
| REC-09 | P1: Bloqueio de confirmação duplicada | Execute | Verified |
| REC-10 | P1: Integração automática com totais de receita | Execute | Verified |
| REC-11 | P1: Contabilização pelo mês de recebimento real | Execute | Verified |
| REC-12 | P1: Identificação da origem "A Receber" nas receitas realizadas | Execute | Verified |
| REC-13 | P2: Marcação de parcelas vencidas | Execute | Verified |
| REC-14 | P2: Localização/consolidação por devedor | Execute | Verified |

**Coverage:** 14 total, 14 mapped to tasks, 14 verified ✅

---

## Success Criteria

- [x] Usuário consegue cadastrar um acordo parcelado e gerar todas as parcelas previstas sem trabalho repetitivo
- [x] Usuário consegue ver, em uma única área, quem deve, quanto falta e quantas parcelas restam
- [x] Confirmar uma parcela recebida atualiza o status e elimina a necessidade de lançar a mesma receita manualmente
- [x] Os totais de Receita refletem apenas valores efetivamente recebidos, usando a data real da confirmação
