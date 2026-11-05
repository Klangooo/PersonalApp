# Context — Ajustes de Importação e Competência de Despesas

> Decisões atualizadas em 2026-10-30: o ciclo 26..25 e a ordenação por ocorrência/mês da fatura foram substituídos pelo mês-calendário e pela ordenação por data exibida decrescente. A data original das parceladas permanece. Ver [novo contexto](../expense-calendar-month/context.md) e [nova especificação](../expense-calendar-month/spec.md). Implementação e validação local concluídas, sem deploy; as decisões abaixo registram o contexto anterior.

## Decisões do usuário

1. Regra de duplicidade na importação CSV: **mesmo valor + mesma data**.
2. Despesas parceladas devem continuar ordenadas por mês da fatura.
3. Mesmo ordenando por mês da fatura, a data mostrada da parcelada deve ser a data original da compra.
4. Modernização de date pickers deve ser aplicada em **todo o app**.
5. O padrão visual preferido é seletor **nativo do sistema** com UI mais moderna.
