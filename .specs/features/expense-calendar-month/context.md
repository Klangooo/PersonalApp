# Contexto — Despesas por mês-calendário

## Decisões confirmadas em 2026-10-30

1. Substituir a competência 26..25 por mês-calendário: uma ocorrência em 28/10 pertence a outubro.
2. Aplicar a regra em todas as telas que contabilizam despesas: Despesas, Dashboard, Orçamento e Patrimônio.
3. Recalcular também todo o histórico pela nova regra, sem alterar registros persistidos.
4. Uma compra em 28/09/2026 tem a parcela 1 em setembro e a parcela 2 em outubro. As duas continuam exibindo 28/09/2026 como data original.
5. Ordenar a lista de Despesas pela data exibida em ordem decrescente, não pelo dia da ocorrência mensal da parcela.
6. Exemplo adicional do usuário: a parcela de outubro de uma compra em 20/09/2026 deve ficar abaixo das compras de outubro, e não entre compras de 19/10 e 21/10.
7. Na etapa inicial, persistir a especificação sem implementar. Após a criação das tasks, o usuário autorizou a implementação em 2026-10-30.

## Separação essencial

A data da ocorrência determina em qual mês a parcela entra. A data original determina o que é exibido e a posição na lista de Despesas. Usar a data original para filtrar o mês removeria indevidamente as parcelas dos meses seguintes.

## Impacto no histórico

Os registros permanecem intactos, mas sua distribuição mensal e os totais derivados podem mudar. Isso é parte intencional da alteração, não uma migração de dados. Regras próprias de cada tela, como os marcos históricos do Patrimônio, permanecem.

## Referência

Requisitos, exemplos, limites e critérios de aceite: [spec.md](spec.md).
