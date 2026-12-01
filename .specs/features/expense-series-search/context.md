# Contexto: ajuste de parcelas e pesquisa de despesas

- Coletado em: 2026-11-05.
- Especificacao: [spec.md](spec.md).
- Estado: implementacao e verificacao local concluidas em 2026-11-05, com ferramentas locais e navegador simulado; evidencias em [tasks.md](tasks.md). Sem deploy/commit.

## Limite da feature

Ajustar ocorrencias ao editar o total de parcelas e pesquisar despesas durante a digitacao por estabelecimento, descricao, data ou valor. Preservar a apresentacao atual da descricao abaixo do estabelecimento.

## Decisoes confirmadas pelo usuario

1. A reducao so pode remover parcelas posteriores a parcela aberta; bloquear total menor que seu numero. Atualizar o denominador em todas as parcelas mantidas, preservando valores historicos.
2. Nao recriar lacunas de parcelas anteriormente excluidas; ao aumentar, criar somente as novas parcelas ao final.
3. Pesquisar dentro do mes, categoria e tipo selecionados.
4. Recalcular cards de resumo com as despesas encontradas.
5. Usar o texto completo como trecho em qualquer um dos quatro campos, sem dividir palavras entre campos.
6. Ignorar caixa e acentos nos textos; aceitar trechos de datas exibidas e valores com virgula ou ponto.
7. Para parceladas, pesquisar a data original exibida, nao a competencia.
8. Remover o pedido original 2 (coluna independente de descricao), pois o conteudo ja aparece abaixo do estabelecimento. A pesquisa por descricao permanece obrigatoria; EXP-SS-07 e EXP-SS-08 foram retirados do escopo.
9. Apos verificar ausencia de atualizacao/exclusao condicional no SDK atual, usuario aceitou exclusividade neste navegador, coordenando abas, sem ajustar a mesma serie simultaneamente em outro dispositivo. Nao ha garantia de exclusao entre dispositivos; bloquear ajuste se a protecao local estiver indisponivel.

## Detalhamentos propostos para revisao

- Confirmacao antes de exclusoes; cancelar nao salva nenhuma parte da edicao.
- Manter consulta ao trocar filtros, limpar com acao acessivel e distinguir pesquisa vazia de erro.
- Indicar que os resumos representam a pesquisa quando ela estiver ativa.
- Novas parcelas recebem dados do formulario; parcelas existentes nao recebem nova propagacao de estabelecimento, descricao ou categoria.
- Validar serie antes de escrever e definir recuperacao verificavel de operacoes parciais antes de implementar.
- Meta de fluidez: p95 de ate 100 ms com 1.000 despesas carregadas, sem consulta remota por tecla.

## Entrega e limites

- Usuario aprovou ferramentas e execucao; testes, lint, build e navegador desktop/mobile concluidos conforme tasks.
- Recuperacao persistente e paginacao implementadas; exclusividade Web Locks limitada a abas compativeis da mesma origem/navegador.
- Publicacao/smoke autenticado em Power Apps nao executados; nao limpar armazenamento local durante operacao pendente.

Implementacao local autorizada; sem autorizacao de escrita financeira real para testes, publicacao ou commit.

## Decisoes confirmadas em 2026-11-06: duplicidade CSV

- Prioridade: estabelecimento completo normalizado + valor de cada parcela com diferenca de ate R$ 0,10 + mesmo total de parcelas.
- Parcela atual pode diferir; ignorar data na regra primaria para cobrir datas de cobranca mensais de outro banco.
- Sem coincidencia primaria, usar regra atual de data da compra + valor exato.
- Sem guarda-chuva ou descricao na comparacao de estabelecimento.
- Desmarcar possiveis duplicatas inicialmente, permitindo selecionar novamente e confirmar explicitamente importacao mesmo assim.
- Nao mudar interpretacao da data/geracao das parcelas neste ajuste.
