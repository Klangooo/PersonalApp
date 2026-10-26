# Contexto — Resgates da carteira

**Data:** 2026-10-21
**Especificação:** [spec.md](spec.md)
**Status:** Implementação autorizada; andamento em [tasks](tasks.md).

## Decisões do usuário

1. Incluir renda fixa e vendas de ações/FIIs.
2. Usar automaticamente a data em que o resgate é concluído; não perguntar a data.
3. Preservar as taxas do ativo; rendimentos futuros usam saldo atual menos resgate.
4. RF deve funcionar pelo montante total, não por escolha ou consumo de aportes. Nas palavras do usuário: “o resgate deverá afetar apenas o montante final. Aportes devem servir apenas para somar ao montante e calcular o valor real do ativo com base na data em que foi feito.”
5. Venda de ações/FIIs informa quantidade e preço unitário efetivo; manter preço médio das unidades restantes.
6. Sugerir redistribuição por categoria; o usuário escolhe o ativo.
7. Permitir aporte novo zero e simular retiradas e reaplicações entre categorias.
8. O valor resgatado deixa de compor o patrimônio: “É como se o valor resgatado deixasse de ser parte do meu patrimônio.”
9. Decisão revisada em 21/10/2026: não é mais necessário limpar dados. Não excluir registros; remover apenas schema sem uso e a fila antiga se vazia e sem dependências.
10. Manter a funcionalidade simples, sem complicar o que já funciona.
11. Testes conduzidos pelos usuários; não incluir condução de testes na etapa de tasks.
12. Flow como referência para alinhar o cálculo manual; preservar CDI/Selic.
13. Taxa fixa passa a juros compostos anuais proporcionais ao período; adicional anual do IPCA deve respeitar o tempo transcorrido.
14. Não adicionar conector, plugin ou outra infraestrutura de concorrência: o usuário informa que os Flows executam às 23:30 das sextas-feiras e que não usará o app nesse horário.
15. Exibir lembrete no topo da carteira às sextas-feiras das 23:30 às 23:40. Aviso informativo, não trava de operações; risco residual de simultaneidade aceito.
16. Criação de tasks autorizada em 21/10/2026; o usuário reforçou que não é necessário nenhum teste de interface.
17. Implementação do Flow ativo e remoção do schema obsoleto autorizadas; deploy do app continua com o usuário.
18. Autorizado manter juros compostos por cálculo numérico nativo no Flow (mais etapas), sem novos conectores ou infraestrutura.

## Delimitação desta entrega

Este arquivo registra as decisões da especificação e suas revisões durante a implementação. O estado real do ambiente, artefatos locais e verificações está em [tasks](tasks.md).

## Encaminhamento para design

- Definir a persistência mínima do saldo/data-base RF e custo remanescente sem manter o cálculo antigo como uma segunda fonte de verdade.
- Aproveitar campos existentes se forem adequados; descartar somente estrutura comprovadamente sem uso.
- Definir cálculo consolidado de lucro/prejuízo remanescente e fronteira de datas; não criar proteção de concorrência além das proteções locais e do lembrete acordado.
- Verificar dependências Dataverse antes da remoção de colunas ou da fila antiga.

Esses pontos foram tratados no [design](design.md), sem seleção de lotes ou motor de operações. A proposta anterior de adaptador condicional foi retirada a pedido do usuário.
