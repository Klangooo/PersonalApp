# A Receber no Módulo de Receitas — Context

**Gathered:** 2026-07-30
**Spec:** `.specs/features/income-receivables-tracking/spec.md`
**Status:** Ready for design

---

## Feature Boundary

Adicionar uma seção/aba "A Receber" dentro da tela de Receitas para cadastrar acordos de valores a receber, gerar parcelas previstas automaticamente, acompanhar parcelas em aberto/vencidas/recebidas e confirmar manualmente cada recebimento para que ele passe a compor as receitas realizadas.

---

## Implementation Decisions

### Posicionamento na experiência

- A feature deve viver dentro da tela de Receitas.
- O formato preferido é uma seção/aba dedicada chamada "A Receber", e não uma mistura direta na lista atual de receitas.

### Modelagem funcional do acordo

- Ao cadastrar um valor parcelado, o usuário informa o total e a quantidade de parcelas.
- O sistema deve gerar automaticamente toda a agenda de parcelas previstas.
- As parcelas de um mesmo acordo precisam permanecer vinculadas para acompanhamento consolidado.

### Confirmação do recebimento

- O usuário confirma manualmente quando uma parcela foi paga.
- Ao confirmar, a parcela deixa de ser apenas prevista e passa a ser considerada receita recebida.
- Uma parcela não deve aceitar confirmação duplicada depois de já recebida.

### Regra contábil da receita

- A parcela confirmada deve contar automaticamente nos totais de receita.
- A data válida para a receita realizada é a data real da confirmação do recebimento.
- Se o pagamento acontecer em mês diferente do previsto, o valor entra no mês real do recebimento.

### Escopo do primeiro ciclo

- Não haverá suporte a pagamentos parciais no MVP.
- Cada parcela será tratada como recebida apenas quando estiver quitada integralmente.

### Agent's Discretion

- Definir a melhor apresentação visual para KPIs, tabela, filtros e agrupamentos iniciais dentro da aba "A Receber".
- Definir se a confirmação manual usa a data atual por padrão ou abre um pequeno fluxo para ajuste explícito da data real, desde que a data real fique clara para o usuário.

---

## Specific References

- O usuário quer resolver o cenário recorrente de "sempre existem pessoas me devendo dinheiro".
- O acompanhamento precisa responder claramente: quanto devo receber, de quem, quando e quantas parcelas faltam.
- O fluxo desejado é registrar a dívida uma vez e depois apenas confirmar manualmente cada pagamento conforme ele acontecer.

---

## Deferred Ideas

- Pagamentos parciais por parcela
- Múltiplos recebimentos vinculados à mesma parcela
- Notificações/lembretes de cobrança
- Relatórios analíticos por devedor
