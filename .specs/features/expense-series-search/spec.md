# Despesas: ajuste de parcelas e pesquisa

## Status

- Data: 2026-11-05.
- Fase: Execute concluida localmente em 2026-11-05; evidencias em [tasks.md](tasks.md). Sem deploy ou commit.
- Porte: Medium, com cuidados de integridade na edicao de series.
- Decisoes de comportamento confirmadas em [context.md](context.md).
- Escopo autorizado: implementacao e verificacao local com dados simulados, sem escrita financeira real, deploy ou commit.
- Complementa [expense-improvements](../expense-improvements/spec.md), [estabelecimentos e categorizacao](../expense-merchants-categorization/spec.md) e [competencia mensal](../expense-calendar-month/spec.md).

## Problema

A edicao do total de parcelas altera apenas o registro aberto, sem ajustar a quantidade de ocorrencias da compra. A consulta de despesas depende dos filtros estruturados e nao oferece pesquisa livre durante a digitacao. A descricao ja aparece abaixo do estabelecimento e sua apresentacao atual sera preservada, mas ela tambem deve ser pesquisavel.

## Objetivos

- Ajustar a quantidade e a identificacao das parcelas de uma mesma compra com seguranca.
- Localizar despesas por estabelecimento, descricao, data ou valor em um unico campo, sem selecionar o tipo de pesquisa.

## Conceitos e regras preservadas

- Serie: registros ativos vinculados pelo mesmo `cr6ca_group_id`; nomes semelhantes nao identificam uma serie.
- Parcela atual: registro aberto para edicao, com numero N; total anterior T; novo total X.
- Posteriores, para permitir a reducao: parcelas com numero maior que N, nao meses posteriores ao dia de hoje.
- Competencia: mes-calendario da ocorrencia persistida. A pesquisa nao muda a regra mensal.
- Data pesquisavel: data exibida na lista; para parceladas, a data original resolvida pelo comportamento existente.
- Valor informado: valor de cada parcela, nao valor total da compra.
- Preservar a propagacao existente de valor para ocorrencias futuras em edicoes comuns. Nao introduzir propagacao de estabelecimento, descricao ou categoria para registros ja existentes.
- Concorrencia: usuario confirmou edicao exclusiva neste navegador, com coordenacao entre abas da versao compativel, e que nao ajustara a mesma serie simultaneamente em outros dispositivos. Nao garantir exclusao entre dispositivos, origens ou clientes antigos.
- Se a protecao local necessaria nao estiver disponivel, bloquear ajuste antes de escrever; nao substituir por consulta previa e presumir exclusao mutua.

## Fora do escopo

| Item | Motivo |
|---|---|
| Pesquisa global em todos os meses | Usuario escolheu pesquisar dentro dos filtros atuais |
| Busca aproximada, correcao de escrita ou seletores de campo | Pesquisa por trecho, sem inferencia de intencao |
| Recriar parcelas anteriormente excluidas | Usuario escolheu preservar lacunas antigas |
| Recalcular valor por parcela ao mudar o total | Valor informado continua sendo por parcela |
| Conversao entre tipos ou renumeracao da parcela aberta | Ajuste pedido e do total de uma despesa ja parcelada |
| Migracao de historico, novo schema ou exclusao de Notas | Nao necessarios para estes requisitos |
| Alteracao da data original reconstruida no fim do mes | Limitacao anterior; nao regravar datas existentes para corrigi-la |
| Pesquisa no Dashboard, CSV, Receitas ou outras telas | Escopo da pesquisa e a pagina Despesas |
| Coluna independente ou novo layout para Descricao | Pedido original 2 removido pelo usuario; preservar a exibicao atual abaixo do estabelecimento |

## Historias e criterios de aceite

As duas historias sao P1 e podem ser entregues e demonstradas independentemente.

### P1: Ajustar o total de parcelas de uma compra

Como usuario, quero que alterar o total ajuste as ocorrencias vinculadas, sem precisar criar ou excluir cada parcela manualmente.

| ID | Requisito |
|---|---|
| EXP-SS-01 | Ao aumentar T para X, criar somente numeros T+1 ate X que ainda nao existam na serie ativa. |
| EXP-SS-02 | Ao reduzir T para X, remover somente parcelas com numero maior que X, desde que X seja maior ou igual a N. |
| EXP-SS-03 | Validar o ajuste antes de qualquer escrita e apresentar confirmacao quando houver parcelas a excluir. |
| EXP-SS-04 | Atualizar o total X em todas as parcelas ativas mantidas, inclusive anteriores, preservando seu numero, identidade e dados historicos fora da edicao/propagacao ja existentes. |
| EXP-SS-05 | Preservar lacunas antigas e criar novas parcelas com dados, vinculo e calendario consistentes. |
| EXP-SS-06 | Exibir falhas explicitamente, atualizar a leitura apos operacao parcial e permitir nova tentativa sem duplicar parcelas ja criadas. |

**Criterios de aceite**

- QUANDO editar a parcela 3/6 e mudar o total para 10, ENTAO o sistema DEVE criar 7, 8, 9 e 10, manter os IDs de 1 a 6 e mostrar o denominador 10 em todas as parcelas ativas.
- QUANDO editar a parcela 3/10 e reduzir para 6, ENTAO o sistema DEVE apresentar confirmacao informando a quantidade e os numeros a remover; apos confirmar, excluir somente 7 a 10 da mesma serie e atualizar as parcelas mantidas para N/6.
- QUANDO cancelar a confirmacao de reducao, ENTAO o sistema NAO DEVE gravar nenhuma parte da edicao e DEVE manter o formulario aberto com os valores informados.
- QUANDO X for menor que N, vazio, nao inteiro ou menor que 1, ENTAO o sistema DEVE bloquear antes de qualquer escrita e explicar a validacao no formulario.
- QUANDO N=1 e X=1, ENTAO o sistema DEVE aceitar a reducao, mantendo a despesa como Parcelada 1/1.
- QUANDO o total nao mudar, ENTAO o sistema NAO DEVE criar, excluir ou recompor parcelas.
- QUANDO houver lacunas antigas entre 1 e T, ENTAO aumentar o total NAO DEVE recria-las. Exemplo: serie 1, 2, 4, 5, 6 com T=6; aumentar para 8 cria apenas 7 e 8.
- QUANDO houver parcelas mantidas anteriores a N, ENTAO a mudanca do denominador DEVE preservar seus valores, datas, estabelecimento, descricao e categoria.
- QUANDO gerar novas parcelas, ENTAO elas DEVEM receber o grupo da compra, numeros corretos, novo total e estabelecimento, descricao, categoria e valor do formulario confirmado.
- QUANDO calcular datas das novas parcelas, ENTAO o sistema DEVE continuar o calendario mensal da serie, respeitando virada de ano e limite de dias do mes; NAO DEVE deslocar datas das parcelas existentes. A implementacao deve reutilizar a logica de ocorrencias e documentar a ancora usada, sem prometer recuperacao de um dia original nao persistido.
- QUANDO a serie nao puder ser identificada pelo grupo ou houver ambiguidade estrutural, como numeros duplicados ou totais conflitantes sem explicacao por tentativa parcial identificada, ENTAO o sistema DEVE bloquear o ajuste e explicar o problema, sem agrupar por nome.
- QUANDO algum carregamento, criacao, atualizacao ou exclusao falhar, ENTAO o sistema NAO DEVE anunciar sucesso nem fechar o formulario como salvo; DEVE indicar se houve alteracao parcial, reler o estado persistido e mostrar as pendencias.
- QUANDO repetir uma operacao parcialmente concluida, ENTAO o sistema DEVE reconciliar com o estado persistido, sem criar novamente um numero ativo ja existente nem tentar remover registros ja ausentes. A estrategia para reconhecer a tentativa parcial e evitar concorrencia deve ser verificada antes da implementacao.
- QUANDO ajustar o total, ENTAO o sistema DEVE coordenar abas do mesmo navegador/origem, preservar identificacao da tentativa pendente para recuperacao e informar que edicoes simultaneas em outros dispositivos nao sao protegidas; falha da protecao ou do armazenamento necessario DEVE bloquear antes de qualquer escrita.
- QUANDO concluir o ajuste com sucesso, ENTAO a listagem e seus resumos DEVEM refletir a nova serie sem exigir recarregamento manual; ao reabrir a despesa, os dados DEVEM corresponder ao que foi salvo.

**Teste independente:** criar uma serie de seis parcelas em dados isolados; aumentar para dez; reduzir de volta para seis; verificar IDs, quantidades, numeros, totais, datas e valores. Repetir com lacuna antiga, parcela N maior que X, virada de ano e falha simulada seguida de nova tentativa.

### P1: Pesquisar despesas enquanto digito

Como usuario, quero digitar o que lembro da compra e localizar despesas imediatamente, sem escolher qual campo pesquisar.

| ID | Requisito |
|---|---|
| EXP-SS-09 | Oferecer campo unico de pesquisa livre, acessivel por teclado, com filtragem durante a digitacao e acao de limpar. |
| EXP-SS-10 | Pesquisar o texto completo por trecho em estabelecimento OU descricao OU data exibida OU valor, ignorando caixa e acentos nos textos. |
| EXP-SS-11 | Aplicar pesquisa sobre o conjunto do mes, categoria e tipo atuais; recalcular os tres cards com o resultado e preservar ordenacao. |
| EXP-SS-12 | Manter fluidez mensuravel, sem consulta remota por tecla, diferenciando ausencia de resultados de erro de carregamento. |

**Criterios de aceite**

- QUANDO digitar ou apagar caracteres, ENTAO tabela e cards mobile DEVEM atualizar sem Enter, botao de buscar ou seletor de tipo; foco e cursor DEVEM permanecer no campo.
- QUANDO consultar `cafe`, ENTAO despesas com `Cafe` ou `Café` no estabelecimento ou descricao DEVEM corresponder. Espacos externos da consulta DEVEM ser ignorados, sem alterar textos persistidos.
- QUANDO a consulta corresponder somente a `cr6ca_description`, ENTAO a despesa DEVE ser encontrada, mesmo sem correspondencia no estabelecimento; a descricao DEVE continuar na apresentacao atual abaixo do estabelecimento, sem coluna nova.
- QUANDO consultar `mercado central`, ENTAO o trecho completo DEVE corresponder em um dos quatro campos; NAO DEVE dividir as palavras para procurar parte no estabelecimento e parte na descricao.
- QUANDO consultar datas, ENTAO o sistema DEVE aceitar trechos da representacao `dd/mm/aaaa`, como `05/11` e `2026`. Datas ISO e nomes de meses nao sao obrigatorios neste escopo.
- QUANDO pesquisar uma parcelada, ENTAO a data usada DEVE ser a mesma exibida na lista, nao a data de ocorrencia usada no filtro mensal.
- QUANDO pesquisar valor de R$ 1.500,50, ENTAO `1.500,50`, `1500,50`, `1500.50` e `R$ 1.500,50` DEVEM encontrar a despesa; consulta parcial `1500` tambem DEVE corresponder. As representacoes devem respeitar os centavos exibidos.
- QUANDO a consulta corresponder em qualquer campo, ENTAO a despesa DEVE aparecer uma unica vez. Campos ausentes NAO DEVEM causar erro nem gerar correspondencias artificiais com o marcador visual de ausencia.
- QUANDO pesquisar, ENTAO resultados DEVEM continuar restritos ao mes, categoria e tipo selecionados, sem buscar historico externo aos filtros; a ordem por data exibida DEVE permanecer.
- QUANDO houver consulta ativa e mudar mes, categoria ou tipo, ENTAO o texto DEVE permanecer e ser aplicado ao novo conjunto carregado; dados do conjunto anterior NAO DEVEM ser apresentados como resultados do novo.
- QUANDO a pesquisa reduzir os resultados, ENTAO Total, Compras parceladas e Categoria com maior despesa DEVEM ser calculados sobre as mesmas despesas exibidas. O resumo DEVE indicar que representa resultados da pesquisa para nao sugerir total mensal completo.
- QUANDO a consulta estiver vazia ou somente com espacos, ENTAO o sistema DEVE restaurar todas as despesas dos filtros atuais e os resumos correspondentes.
- QUANDO nao houver correspondencia em um conjunto carregado, ENTAO o sistema DEVE mostrar "Nenhuma despesa encontrada para esta pesquisa.", totais zero e categoria em estado vazio, mantendo campo e filtros disponiveis.
- QUANDO houver falha no carregamento, ENTAO o erro DEVE permanecer visivel, sem ser substituido por uma mensagem que sugira pesquisa bem-sucedida sem resultados.
- QUANDO usar teclado ou leitor de tela, ENTAO o campo DEVE ter nome acessivel e orientacao de que busca estabelecimento, descricao, data ou valor; a acao de limpar DEVE ter nome acessivel e preservar o foco no campo.
- QUANDO o conjunto estiver carregado, ENTAO digitar NAO DEVE disparar novas consultas ao Dataverse. Com fixture de 1.000 despesas e 50 alteracoes de consulta, o percentil 95 entre alteracao e renderizacao dos resultados DEVE ser no maximo 100 ms em navegador desktop de referencia, registrando ambiente e medicao; nao inclui latencia do carregamento mensal.

**Teste independente:** fixture com correspondencias isoladas nos quatro campos, acentos, valores formatados, datas originais de parceladas e meses diferentes. Digitar, apagar, limpar e combinar filtros; conferir lista, ordem, cards, ausencia de chamadas por tecla e tempo de atualizacao.

## Rastreabilidade

| IDs | Historia | Estado |
|---|---|---|
| EXP-SS-01 a EXP-SS-06 | Ajuste de parcelas | Pending |
| EXP-SS-07 a EXP-SS-08 | Coluna/bloco independente de descricao | Removidos a pedido do usuario |
| EXP-SS-09 a EXP-SS-12 | Pesquisa livre | Pending |

Cobertura: 10 requisitos ativos implementados e verificados localmente conforme [tasks.md](tasks.md), sob contrato de exclusividade local aprovado; 2 removidos, com IDs preservados para rastreabilidade. Publicacao nao executada.

## Referencias verificadas no codigo

- [ExpensesPage.tsx](../../../PersonalApp/src/pages/ExpensesPage.tsx): filtros remotos por mes/categoria/tipo, resumos, tabela e cards; carrega descricao, mas a coloca junto ao estabelecimento; sem pesquisa livre.
- [ExpenseFormDialog.tsx](../../../PersonalApp/src/components/expenses/ExpenseFormDialog.tsx): edicao atualiza registro aberto e propaga somente valor para futuras; criacao gera todas as parcelas; edicao nao reconcilia quantidade.
- [expense-helpers.ts](../../../PersonalApp/src/lib/expense-helpers.ts): competencia mensal, data exibida, ordenacao e geracao de ocorrencias com ajuste ao ultimo dia do mes.
- [package.json](../../../PersonalApp/package.json): Vitest, build TypeScript/Vite e lint disponiveis para a futura implementacao.

## Criterios de sucesso

- [x] Aumento/reducao ajustam a serie persistida simulada sem duplicar parcelas ou apagar anteriores a parcela aberta.
- [x] Lacunas antigas e dados historicos permanecem preservados, salvo denominador e edicao ja prevista.
- [x] Pesquisa encontra correspondencias exclusivas na descricao, preservando sua exibicao atual.
- [x] Um unico campo encontra despesas pelos quatro campos com lista e cards coerentes.
- [x] Fluidez atende ao limite no ensaio de producao documentado e nao depende de consultas por tecla.
- [x] Falhas parciais, entrada invalida e ausencia de resultados sao explicitas e testadas.

## Adendo 2026-11-06: duplicidade na importacao de parceladas

Usuario confirmou ajuste para CSVs que informam a data de cobranca mensal de cada parcela, sem mudar a geracao de ocorrencias ou a interpretacao da data no cadastro.

| ID | Requisito e criterio de aceite |
|---|---|
| EXP-CSV-DUP-01 | QUANDO uma linha parcelada coincidir em estabelecimento completo normalizado e total de parcelas, com diferenca absoluta de ate 10 centavos no valor de cada parcela, ENTAO sinalizar possivel duplicata independentemente da data e da parcela atual (2/10 pode coincidir com 3/10). Comparar centavos inteiros e incluir o limite de R$ 0,10. |
| EXP-CSV-DUP-02 | QUANDO comparar estabelecimento, ENTAO reutilizar normalizacao de caixa, acentos, pontuacao e espacos, sem descricao, semelhanca aproximada ou guarda-chuva. Nome/total ausentes nao sustentam a regra primaria. |
| EXP-CSV-DUP-03 | QUANDO nao houver coincidencia primaria, ENTAO aplicar a regra anterior de data exibida da compra e valor exato; preservar comportamento de linhas nao parceladas. Verificar banco paginado e linhas anteriores do proprio CSV. |
| EXP-CSV-DUP-04 | QUANDO detectar possivel duplicata, ENTAO desmarcar por seguranca; permitir selecionar novamente e exigir confirmacao explicita apos nova checagem antes de escrever. Cancelar desmarca coincidencias sem gravar; confirmar avisa que todas as parcelas podem ser geradas novamente. |
| EXP-CSV-DUP-05 | QUANDO estabelecimento/tipo forem revisados na previa, ENTAO a checagem final deve considerar esses valores atuais; falha de leitura/paginacao deve impedir importacao sem declarar ausencia de duplicatas. |

Risco aceito: compras legitimas podem coincidir em estabelecimento, total e valor. A deteccao e um alerta revisavel, nao uma identidade infalivel. Nao unir series, alterar dados existentes ou escolher automaticamente qual compra manter.
