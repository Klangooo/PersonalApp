# Melhores FIIs — Decisões da conversa

**Data:** 2026-10-23  
**Especificação:** [spec.md](./spec.md)  
**Estado:** decisões capturadas; implementação autorizada pelo usuário em 2026-10-23.

## Fronteira

Adicionar uma aba simples dentro de Carteira para input manual de 7 FIIs por mês, ranking de até 15 em uma janela de quatro meses e sinalizações. A seleção mensal é acessada por botão em um modal; a aba exibe o ranking como única lista de FIIs.

## Decisões explícitas do usuário

- Nome da nova aba: **Melhores FIIs**; alternância como em Receitas.
- Exatamente 7 tickers por mês, permitindo editar os meses ainda dentro da janela.
- Usar mês atual e três anteriores; inicialmente, somente outubro/2026 preenchido.
- Enquanto o mês atual estiver pendente, manter o ranking dos dados disponíveis e mostrar o sino vermelho.
- Destaque amarelo somente na carteira normal, para FIIs possuídos fora do ranking.
- Manter meses antigos persistidos, mas fora da tela e dos cálculos.
- Retirar um FII do ranking não apaga seus inputs históricos.
- Primeira ausência após presença: voltar para zero pontos, independentemente da pontuação positiva anterior.
- Ausências seguintes em listas salvas: reduzir para -1, -2, enquanto o FII continuar candidato na janela.
- Ao reaparecer, recomeçar em 1, independentemente de estar com zero ou pontos negativos.
- O usuário confirmou que presenças seguintes somam pontos por sequência: `1 → 2 → 3 → 4`. Exemplo confirmado: presença, ausência, presença, presença resulta em `1 → 0 → 1 → 2`.

## Propostas substituídas

- A perda gradual a partir dos pontos positivos foi substituída pelo reset para zero na primeira ausência, seguido de pontuação negativa nas ausências seguintes.
- A ordenação em três grupos foi substituída pela pontuação direta.
- A regra provisória de manter todas as ausências em zero foi substituída pela sequência `0 → -1 → -2`.
- A regra de recuperar todas as aparições ao retornar foi substituída pelo reinício em 1.
- Não usar `aparicoes - ausencias` nem o total de aparições como pontuação; contar as transições de presença/ausência.

## Detalhamento operacional da especificação

Para tornar o comportamento implementável e testável sem novas configurações:

- Percorrer as listas salvas da janela em ordem cronológica, iniciando a pontuação na primeira aparição de cada FII; ignorar ausências anteriores a ela.
- Mês pendente: ignorar no cálculo, sem somar, descontar ou interromper sequência. Se for o mês atual, a referência é a última lista salva da janela.
- Recalcular a sequência a partir da janela atual, sem carregar saldos dos meses anteriores a ela; extremos possíveis de 4 e -2.
- Empates: aparição mais recente, depois ticker alfabético.
- Zero e pontos negativos permanecem elegíveis ao top 15; não foi solicitado corte mínimo de pontuação. Ordem: `1 > 0 > -1 > -2`.
- Sem listas na janela: ranking vazio e nenhum destaque de “fora do ranking” na carteira.
- FIIs possuídos: tipo FII e quantidade positiva; o valor de mercado não determina posse.
- Mostrar recorrência, aparições e situação nos próprios itens do ranking; não exibir comparação mensal separada nem candidatos fora do top 15. Esta decisão substitui explicitamente a proposta anterior de mostrar todos os candidatos.

## Ajuste posterior de interface

- O usuário pediu que a seleção mensal apareça somente após acionar um botão, em modal.
- A aba não deve conter uma seção de comparação dos quatro meses nem outra lista para FIIs fora do ranking; o ranking é a única lista de resultados.
- A lista mensal permanece editável no modal para todos os meses da janela; remover candidatos da exibição não remove seus dados persistidos nem altera as regras de ranking/destaque da carteira.
- Tickers da nova aba devem usar a convenção da API de cotações com sufixo `.SA`. Entradas legadas sem sufixo continuam aceitas e são normalizadas para `.SA`; a comparação de destaque canonicaliza também os tickers já salvos na carteira.
- Para corrigir/remover uma lista mensal, o usuário pode salvar os sete campos preenchidos ou limpar todos os sete para excluir a seleção daquele mês. Um envio parcialmente preenchido não deve alterar a seleção existente.

Esses detalhes estão explícitos na especificação para revisão; não representam funcionalidades adicionais já implementadas.

## Decisões técnicas de execução

- Reutilizar a tabela de configurações Dataverse com uma lista JSON por competência, evitando schema e fontes extras.
- Usar UUIDv8 mensal determinístico em namespace reservado para unicidade de criação e salvar o conjunto de sete tickers em uma operação.
- Não usar os helpers genéricos de configurações que retornam null em falhas ou não conferem resultado de gravação; o adaptador desta funcionalidade trata erros explicitamente.
- Reutilizar componentes e tokens visuais atuais. Recomendações genéricas de portfolio criativo da skill de UI não se aplicam ao painel financeiro; não introduzir fontes, animações ou nova identidade visual.
- Manter o painel montado ao alternar abas para preservar input não salvo. O ranking/sino só refletem gravações confirmadas.
- Sem alterações de Flows, deploy ou commits implícitos.

## Redistribuição por ranking — 2026-11-04

- O usuário confirmou pesos decrescentes conforme posição no ranking, incluindo todos os tickers ranqueados, mesmo ainda não possuídos.
- FIIs possuídos fora do ranking devem ter venda integral sugerida.
- A proposta inicial de manter o valor atual em FIIs foi substituída explicitamente por **Categoria > ativo**: uma única simulação, primeiro a meta da categoria e depois as metas individuais dos FIIs. Os demais tipos continuam por categoria.
- Ranking indisponível/vazio suspende sugestões de FIIs, mas permite visualizar as outras categorias com aviso de resultado parcial.
- Consulta MCP Dataverse confirmou uma categoria `FIIS` com meta 25% e os 19 ativos FII ativos vinculados a ela. O código usa os vínculos/meta atuais, sem fixar ID/percentual. PAC não estava disponível nos caminhos locais consultados; o MCP autenticado permitiu a consulta sem alterações remotas.
- Pesos lineares `N..1` materializam a preferência por posição; centavos seguem maior resto com desempate pela posição. A simulação não calcula número de cotas nem executa compras/vendas.

## Fora de escopo

Recomendação automática de investimentos, busca de FIIs por API, pesos configuráveis, compra/venda automática, exclusão automática de histórico, gráficos, exportação, notificações externas e novo item no menu principal. A integração do ranking à sugestão de rebalanceamento foi autorizada posteriormente em 2026-11-04.
