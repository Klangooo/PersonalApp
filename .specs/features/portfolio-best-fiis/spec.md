# Melhores FIIs — Especificação

**Data:** 2026-10-23  
**Escopo:** submódulo simples de Carteira.  
**Estado:** implementação publicada em 2026-11-04; validação e ressalvas em [tasks.md](./tasks.md). Aceite autenticado no host pendente.
**Decisões da conversa:** [context.md](./context.md).
**Plano de implementação:** [tasks.md](./tasks.md).

## Objetivo

Registrar manualmente 7 FIIs por mês e produzir um ranking de até 15 tickers com base no mês atual e nos três meses anteriores. Identificar recorrências, novidades e ausências, além de destacar na carteira os FIIs possuídos que estiverem fora do ranking.

O ranking representa somente as listas informadas pelo usuário; não é uma análise automática de qualidade dos fundos.

## Escopo e simplicidade

- Reutilizar o padrão de abas de Receitas: **Carteira** e **Melhores FIIs**.
- Preservar a carteira existente, seus cálculos, ações e automações.
- Persistir apenas os inputs mensais; calcular ranking, contagens e estados a partir deles.
- Não criar configurações de peso, pontuação ajustável, gráficos, integrações externas, notificações push ou rotinas de exclusão.
- Não vincular o input ao cadastro de ativos: um FII pode constar na lista sem estar na carteira.
- A redistribuição usa uma única simulação: mantém as metas das categorias e discrimina por ativo o valor-meta da categoria de FIIs conforme o ranking. Não executa operações.
- Implementação e consultas/alterações necessárias no ambiente autorizadas pelo usuário em 2026-10-23. Deploy e commits não estão incluídos implicitamente.

## Regras de domínio

### Janela e lançamento

1. A janela é sempre de quatro meses de calendário: mês atual e três anteriores, incluindo a virada de ano. Não são as últimas quatro listas preenchidas.
2. Cada mês possui no máximo uma lista salva, com exatamente 7 tickers distintos. Ao editar, a seleção pode ser removida limpando os sete campos; uma submissão parcialmente preenchida é inválida.
3. É permitido criar e editar listas dos meses da janela, mas não de meses futuros ou fora dela.
4. Um mês ausente é **pendente**, não uma lista vazia nem uma rejeição dos FIIs.
5. Meses antigos continuam persistidos, mas não aparecem na tela nem participam dos cálculos após saírem da janela.
6. Inicialmente será preenchido apenas outubro/2026. Não exigir nem inventar listas de julho a setembro.
7. Normalizar tickers removendo espaços nas extremidades, convertendo para maiúsculas e usando o sufixo `.SA` (por exemplo, `VCJR11.SA`). Para compatibilidade, aceitar entradas antigas sem sufixo e canonicalizá-las com `.SA`; rejeitar campos vazios, duplicados após normalização e símbolos incompatíveis. Não consultar API para validar a existência do fundo.
8. O botão Salvar grava a lista completa. Não persistir listas parciais nem descartar a lista anterior quando uma edição falhar.

### Mês de referência

- Com o mês atual salvo, ele é a referência do ranking.
- Enquanto o mês atual estiver pendente, usar a lista salva mais recente **dentro da janela atual** como referência.
- Mostrar explicitamente a janela e o mês de referência, inclusive quando o mês atual estiver pendente.
- Se não existir nenhuma lista salva na janela, o ranking fica vazio.
- Para definir o mês atual, usar a mesma convenção local de calendário do app. Atualizar a janela e a pendência na virada do mês, inclusive com a tela aberta, e ao retornar o foco à aplicação.

### Pontuação final

A regra final usa sequências de presenças e ausências, sem separar o ranking em grupos. O total de aparições continua visível, mas não determina sozinho os pontos.

```text
aparicoes(FII) = quantidade de listas salvas da janela que contêm o ticker

Para cada FII candidato, percorrer as listas salvas da janela em ordem cronológica:
  antes da primeira aparição: sem pontuação; ignorar ausências
  primeira aparição: pontos = 1
  presente, com pontos anteriores > 0: pontos = pontos anteriores + 1
  presente, com pontos anteriores <= 0: pontos = 1
  ausente, com pontos anteriores > 0: pontos = 0
  ausente, com pontos anteriores <= 0: pontos = pontos anteriores - 1

O saldo ao final do percurso é a pontuação do ranking.
```

- Cada mês conta no máximo uma aparição.
- **Novo:** consta na lista de referência e tem somente uma aparição na janela.
- **Repetido:** consta na lista de referência e tem duas ou mais aparições na janela.
- **Não repetido na última lista:** apareceu na janela, mas não consta na lista de referência; fica com zero ou menos pontos, abaixo de qualquer presente.
- A primeira ausência após uma presença zera os pontos, independentemente da pontuação positiva anterior. Cada nova ausência em lista salva reduz mais um ponto: `0, -1, -2`.
- Um FII que retorna após uma ausência sempre recomeça em 1, mesmo se estava com zero ou pontuação negativa. Presenças seguintes elevam a sequência para 2, 3 e 4.
- Um FII pode ser **Repetido** pelo total de aparições e ter apenas 1 ponto por ter retornado após uma ausência.
- “Novo” significa novo na janela de análise, não necessariamente novo em todo o histórico.
- Um mês sem lançamento é ignorado: não soma, não desconta nem interrompe a sequência. Não inventar ausências antes da primeira aparição.
- Recalcular somente a partir da janela atual, inclusive após edição retroativa. Não carregar saldo de meses que saíram da janela. Em quatro meses, os extremos possíveis são 4 e -2; sem aparições na janela, o FII deixa de ser candidato.

### Ordenação e limite

1. Considerar a união dos tickers das listas salvas dentro da janela, sem duplicar FIIs.
2. Ordenar por pontos decrescentes.
3. Em empate, priorizar a aparição mais recente na janela.
4. Persistindo o empate, ordenar pelo ticker em ordem alfabética.
5. Exibir os primeiros `min(15, quantidade de tickers distintos na janela)`.
6. FIIs com zero ou pontos negativos ainda concorrem às posições restantes, ordenados normalmente: `1 > 0 > -1 > -2`. Não há exclusão automática por pontuação nem corte mínimo.
7. Ao ficar fora do top 15, o FII deixa de aparecer no ranking, mas permanece nas listas mensais. Ao não ter mais aparições na janela, deixa de ser candidato.

### Exemplos verificáveis

`P` = presente; `A` = ausente em lista salva; `—` = mês pendente. Sequências da mais antiga para a mais recente.

| Sequência na janela | Evolução dos pontos | Aparições | Pontos finais | Estado |
|---|---|---|---|---|
| P / P / P / P | 1 / 2 / 3 / 4 | 4 | 4 | Repetido |
| A / A / P / P | Sem pontos / sem pontos / 1 / 2 | 2 | 2 | Repetido |
| A / A / A / P | Sem pontos / sem pontos / sem pontos / 1 | 1 | 1 | Novo |
| P / P / P / A | 1 / 2 / 3 / 0 | 3 | 0 | Não repetido na última lista |
| P / P / A / A | 1 / 2 / 0 / -1 | 2 | -1 | Não repetido na última lista |
| P / A / A / A | 1 / 0 / -1 / -2 | 1 | -2 | Não repetido na última lista |
| P / A / A / P | 1 / 0 / -1 / 1 | 2 | 1 | Repetido; retorno reinicia em 1 |
| P / A / P / P | 1 / 0 / 1 / 2 | 3 | 2 | Repetido |
| P / — / P / — | 1 / mantém / 2 / mantém | 2 | 2 | Repetido; referência na última lista salva |

Com outubro salvo e novembro atual pendente, usar outubro como referência, sem penalidade por novembro. Se a única aparição sair da janela, remover o FII dos candidatos, preservando o histórico.

## Histórias e critérios de aceite — todas P1 / MVP

### BFII-01 — Alternar entre Carteira e Melhores FIIs

**História:** Como usuário, quero alternar entre as duas visões sem sair do módulo.

- QUANDO abrir Carteira, ENTÃO o sistema DEVE selecionar a aba **Carteira** por padrão.
- QUANDO selecionar **Melhores FIIs**, ENTÃO o sistema DEVE mostrar o ranking e o estado da seleção do mês atual; o formulário mensal DEVE ser acessado por um botão que abre um modal.
- QUANDO alternar as abas, ENTÃO o sistema DEVE preservar o funcionamento dos recursos atuais da Carteira e usar o componente de abas existente, inclusive navegação por teclado.

**Teste independente:** alternar pelas duas abas e conferir que a carteira continua operável.

### BFII-02 — Salvar e corrigir 7 FIIs por mês

**História:** Como usuário, quero cadastrar e corrigir minha seleção mensal.

- QUANDO acionar o botão de cadastro/edição, ENTÃO o sistema DEVE abrir um modal com a seleção do mês atual por padrão e permitir escolher qualquer mês da janela.
- QUANDO escolher um mês da janela no modal, ENTÃO o sistema DEVE mostrar seus 7 tickers salvos ou um formulário vazio com 7 campos.
- QUANDO os sete campos estiverem vazios, ENTÃO o sistema DEVE remover a seleção salva daquele mês; se o mês ainda não tiver seleção, a operação deve permanecer sem alterações.
- QUANDO somente parte dos campos estiver preenchida, ENTÃO o sistema DEVE impedir a gravação/remoção e explicar que todos os sete tickers devem ser preenchidos ou todos deixados vazios.
- QUANDO tentar salvar uma lista completa com ticker inválido ou duplicado, ENTÃO o sistema DEVE impedir o envio e explicar o erro.
- QUANDO salvar uma lista válida, ENTÃO o sistema DEVE persistir os dados, confirmar o sucesso e recalcular a visão.
- QUANDO editar um mês já salvo, ENTÃO o sistema DEVE atualizar a mesma lista, sem duplicar o mês.
- QUANDO recarregar o aplicativo, ENTÃO o sistema DEVE recuperar as listas persistidas.

**Teste independente:** salvar outubro/2026 com 7 tickers, recarregar, editar um ticker e conferir uma única lista com 7 itens.

### BFII-03 — Aplicar a janela móvel sem excluir histórico

**História:** Como usuário, quero uma análise sempre limitada ao mês atual e aos três anteriores.

- QUANDO o mês atual for outubro/2026, ENTÃO o sistema DEVE usar julho a outubro/2026.
- QUANDO avançar para fevereiro/2027, ENTÃO o sistema DEVE usar novembro/2026 a fevereiro/2027.
- QUANDO um mês sair da janela, ENTÃO o sistema DEVE desconsiderá-lo na interface e nos cálculos, preservando o registro.
- QUANDO houver meses pendentes, ENTÃO o sistema NÃO DEVE buscar meses mais antigos para completar quatro listas.

**Teste independente:** simular virada de mês e de ano, com lacunas entre as listas.

### BFII-04 — Mostrar o estado dos FIIs no ranking

**História:** Como usuário, quero entender recorrências e novidades diretamente no ranking, sem uma seção comparativa separada.

- QUANDO houver dados na janela, ENTÃO cada linha do ranking DEVE mostrar pontos, aparições e situação (novo, repetido ou ausente da última lista salva).
- O sistema NÃO DEVE mostrar uma comparação mensal separada nem listar candidatos que ficaram fora do top 15. Os inputs mensais continuam salvos e participam dos cálculos.
- QUANDO o mês atual estiver sem lista salva, ENTÃO o sistema DEVE indicar a pendência do mês sem confundi-la com ausência de um ticker.
- QUANDO houver apenas outubro preenchido, ENTÃO seus 7 FIIs DEVEM aparecer como novos, cada um com uma aparição.

**Teste independente:** usar listas com repetições, entradas e saídas; conferir pontos, aparições e situação exibidos somente para os FIIs ranqueados, sem seção para os demais candidatos.

### BFII-05 — Calcular o ranking de até 15 FIIs

**História:** Como usuário, quero visualizar a classificação pelas regras finais de pontuação.

- QUANDO calcular o ranking, ENTÃO o sistema DEVE aplicar a fórmula e os desempates desta especificação, mostrando posição, ticker, pontos e aparições.
- QUANDO um FII faltar na primeira lista salva após uma presença, ENTÃO seus pontos DEVEM voltar a zero, independentemente da pontuação positiva anterior.
- QUANDO continuar ausente em listas salvas seguintes, ENTÃO o sistema DEVE reduzir um ponto por lista: `0 → -1 → -2`, enquanto houver aparição na janela.
- QUANDO reaparecer com pontuação anterior menor ou igual a zero, ENTÃO o sistema DEVE atribuir 1 ponto, sem recuperar a pontuação positiva antiga nem carregar a penalidade.
- QUANDO continuar presente nas listas salvas seguintes, ENTÃO o sistema DEVE somar um ponto por lista, limitado ao percurso da janela atual.
- QUANDO um mês estiver pendente, ENTÃO o sistema NÃO DEVE alterar a pontuação nem interromper a sequência por esse mês.
- QUANDO uma edição retroativa mudar presenças/ausências, ENTÃO o sistema DEVE recalcular toda a sequência da janela.
- QUANDO o total de candidatos for menor que 15, ENTÃO o sistema DEVE mostrar somente os existentes, sem linhas fictícias.
- QUANDO houver mais de 15 candidatos, ENTÃO o sistema DEVE mostrar exatamente 15, sem ampliar o limite por empates.
- QUANDO a janela mudar ou uma lista for salva/editada, ENTÃO o sistema DEVE recalcular o ranking sem armazenar uma classificação separada.

**Teste independente:** validar todos os exemplos, ordenação `1 > 0 > -1 > -2`, retorno de zero/negativo para 1, sequência positiva após retorno, meses pendentes, edição retroativa, saída da janela, empates e limites de 0, 7, 15 e 28 tickers distintos.

### BFII-06 — Destacar FIIs possuídos fora do ranking

**História:** Como usuário, quero reconhecer na carteira os FIIs que não estão no top 15.

- QUANDO um ativo for do tipo FII, possuir quantidade total maior que zero e seu ticker normalizado não estiver no ranking, ENTÃO a linha na aba **Carteira** DEVE receber destaque amarelo e identificação textual **Fora do ranking**.
- QUANDO o FII estiver no ranking, mesmo com zero ou pontos negativos, ENTÃO o sistema NÃO DEVE aplicar esse destaque.
- QUANDO o ativo não for FII ou não tiver posição positiva, ENTÃO o sistema NÃO DEVE aplicar esse destaque.
- QUANDO não houver nenhuma lista salva na janela, ENTÃO o sistema NÃO DEVE destacar todos os FIIs como fora do ranking.
- QUANDO a leitura dos dados necessários falhar ou estiver carregando, ENTÃO o sistema NÃO DEVE exibir um destaque baseado em dados incompletos.
- O destaque DEVE aparecer somente na carteira normal, sem aviso/lista adicional de ativos fora do ranking na nova aba; preservar os demais alertas existentes e legibilidade nos temas claro/escuro.

**Teste independente:** conferir FII possuído dentro/fora do top 15, posição zerada, ação, ausência de listas e falha de leitura.

### BFII-07 — Lembrar o lançamento do mês atual

**História:** Como usuário, quero perceber se ainda falta preencher a seleção deste mês.

- QUANDO a leitura confirmar que não há lista salva para o mês atual, ENTÃO o sistema DEVE exibir um pequeno sino vermelho acima/junto ao rótulo **Melhores FIIs**, visível mesmo com a aba Carteira selecionada.
- QUANDO apenas abrir a nova aba ou preencher campos sem salvar, ENTÃO o sino DEVE continuar visível.
- QUANDO salvar com sucesso os 7 FIIs do mês atual, ENTÃO o sino DEVE desaparecer.
- QUANDO salvar um mês anterior, ENTÃO o sino NÃO DEVE desaparecer se o mês atual continuar pendente.
- QUANDO ocorrer a virada do mês sem lista correspondente, ENTÃO o sino DEVE reaparecer.
- O sino DEVE ter descrição acessível, por exemplo **Seleção de FIIs deste mês pendente**, sem depender somente da cor.

**Teste independente:** entrar com mês pendente, abrir a aba, salvar mês anterior, salvar mês atual e simular virada mensal.

### BFII-08 — Tratar falhas sem alterar a carteira

**História:** Como usuário, quero saber se a seleção foi realmente salva e continuar usando minha carteira.

- QUANDO uma consulta falhar, ENTÃO o sistema DEVE mostrar erro explícito e opção de tentar novamente; não tratar falha como lista vazia, mês pendente ou confirmação de sucesso.
- QUANDO uma gravação falhar, ENTÃO o sistema DEVE manter o formulário preenchido, informar o erro e não atualizar ranking/sino como se tivesse salvado.
- QUANDO carregar ou salvar, ENTÃO o sistema DEVE sinalizar o estado e impedir envios duplicados.
- QUANDO o submódulo falhar, ENTÃO o sistema DEVE preservar a utilização da carteira existente; não modificar posições, valores, aportes, resgates ou cotações.

**Teste independente:** simular falhas de leitura e escrita e conferir mensagens, preservação do input e ausência de alterações na carteira.

## Direção de implementação, sem arquitetura adicional

- Abas: seguir [IncomePage.tsx](../../../PersonalApp/src/pages/IncomePage.tsx).
- Integração: [PortfolioPage.tsx](../../../PersonalApp/src/pages/PortfolioPage.tsx), reaproveitando os ativos e posições já carregados.
- Destaque: estender [CategoryAssetList.tsx](../../../PersonalApp/src/components/portfolio/CategoryAssetList.tsx) sem confundir o aviso com problemas de cotação.
- Identificação de FII: reutilizar `AssetType.FII` de [portfolio-helpers.ts](../../../PersonalApp/src/lib/portfolio-helpers.ts). Derivar a quantidade das posições; o `AssetRow` atual não expõe esse campo.
- Persistência: reaproveitar `cr6ca_appsetting`, já conectada ao Code App, conforme contrato abaixo. Não usar apenas armazenamento local do navegador.
- Regra de ranking: função pura e testável, recebendo listas e mês atual, sem acoplar o cálculo ao componente visual.

Não é necessário documento separado de arquitetura. A pedido do usuário, a implementação foi organizada em [tasks.md](./tasks.md), com dependências, verificação por entrega e cobertura dos critérios BFII-01 a BFII-08.

### Contrato de persistência confirmado — T1/T2

- Ambiente: `48fe6f65-19de-eb89-ae65-f3045614b74e`, organização `https://orgde3ea0eb.crm4.dynamics.com/`; confirmado contra a configuração do app e catálogo do PAC, sem trocar o perfil/organização padrão.
- Não criar tabela, campos, chave alternativa, Flow ou nova fonte: a tabela de configurações existente comporta uma pequena lista JSON de sete strings por mês.
- `cr6ca_setting_key`: `best_fiis_YYYY-MM`; `cr6ca_setting_value`: array JSON completo com símbolos canonicalizados, por exemplo `["HGLG11.SA", ...]`; `cr6ca_name`: `Melhores FIIs YYYY-MM`.
- `cr6ca_appsettingid`: UUIDv8 determinístico `b35ff115-0000-8000-8000-000000YYYYMM`, namespace reservado a esta funcionalidade. Toda criação via app para a mesma competência usa a mesma chave primária, impedindo dois registros em criações concorrentes sem adicionar schema.
- Atualização grava o JSON inteiro no mesmo registro. Consultar antes da criação; se houver colisão de criação, informar o erro sem sobrescrever automaticamente a seleção concorrente. Edições simultâneas de um registro existente seguem o CRUD atual do app (última gravação vence), sem novo sistema de versionamento.
- O gerador já fornece leitura/atualização e metadados da fonte; reutilizá-los sem regenerar fontes não alteradas. Na criação, usar o mesmo cliente SDK com input tipado explícito, pois a assinatura gerada omite o ID que esta funcionalidade precisa enviar.
- Consulta usa exatamente as quatro chaves mensais e inclui registros inativos para detectar inconsistência, em vez de tentar criar outro registro para o mesmo mês.
- Validar ID, competência, estado ativo, JSON, sete strings, formato de ticker e duplicação de mês ao ler. Inputs inválidos não são listas vazias.
- Contrato de domínio: `BestFiisMonth { month: string; tickers: string[] }`. Tickers FII aceitos no MVP são quatro letras seguidas de `11.SA`; a normalização também aceita e completa o sufixo ausente para manter compatibilidade com registros anteriores. A comparação com o ticker do ativo da carteira canonicaliza ambos os formatos.
- Fonte local informa limites de 1000 caracteres para a chave e 8000 para o valor. Metadados remotos consultados para confirmar compatibilidade; sete tickers nesse formato ocupam 64 caracteres em JSON.
- Integração controlada via autenticação silenciosa do CLI, sem expor tokens: criação com ID explícito, leitura, atualização, rejeição de ID duplicado e rejeição de valor excedendo o limite preservando a versão salva. Fixture com chave exclusiva `best_fiis_integration_<uuid>` removida pelo próprio ID ao concluir.
- MCP PersonalApp indisponível por desafio OAuth HTTP 401. PAC e API Dataverse autenticada pelo cache do CLI foram usados como alternativa; nenhuma credencial no código do aplicativo ou documentação.

## Extensão — Redistribuição por FII (2026-11-04)

### BFII-09 — Discriminar a meta da categoria por ativo

- Preservar o cálculo existente de metas por categoria sobre `saldo atual + aporte`; aporte zero continua válido. Não fixar 25% no código: usar a meta configurada.
- Dentro da categoria de FIIs, distribuir o valor-meta entre todos os `N` tickers do ranking, inclusive FIIs ainda não cadastrados/possuídos, com pesos `N, N-1, ..., 1`. Exemplo: sete posições usam pesos `7..1`, soma 28.
- Arredondar os valores-meta em centavos pelo maior resto; empate de restos favorece a melhor posição. A soma das metas individuais deve ser exatamente a meta em centavos da categoria.
- Sugerir comprar/vender a diferença entre saldo atual e saldo-meta por ticker, mantendo as linhas já alinhadas. Todo FII possuído fora do ranking tem meta zero e venda integral sugerida.
- Normalizar `.SA` e agregar saldos do mesmo ticker. Quantidades de cotas, custos, impostos e liquidez não fazem parte desta simulação de valores em reais.
- A categoria de FIIs não deve aparecer também como movimentação agregada: substituir sua movimentação pelo detalhamento por ticker. Os totais de compra/aplicação e venda/resgate devem incluir todas as movimentações uma única vez, conservando `aplicar - resgatar = aporte`.
- Reconhecer a categoria existente pelos vínculos dos ativos FII. Se não houver nenhum FII cadastrado, aceitar somente categoria chamada `FII`/`FIIS`. Não vincular por GUID fixo nem inferir tipo apenas da meta percentual.
- Categoria ausente/ambígua, mistura de outros tipos na mesma categoria, inconsistência de saldo ou falta de cotação válida suspendem operações de FIIs com aviso explícito.
- Ranking vazio ou indisponível não é autorização para vender todos os FIIs. Suspender suas operações, manter somente sugestões das outras categorias e rotular a simulação como parcial; não prometer conservação do aporte ou total projetado para essa lista incompleta.
- Com mês atual pendente e ranking disponível, usar a referência já calculada pela janela e informar o mês usado.
- Ao mudar os dados ou ranking com o modal aberto, recalcular o resultado exibido com o aporte já informado; não manter uma sugestão obsoleta.

**Teste independente:** categoria já na meta com troca interna de fundos, aporte zero/positivo, metas diferentes de 25%, vendas integrais fora do top 15, pesos/centavos com 1/7/15 posições, ticker novo, meta zero, falta de ranking/cotação e preservação da redistribuição sem FIIs.

## Rastreabilidade

| ID | Requisito | Estado |
|---|---|---|
| BFII-01 | Abas | Especificado |
| BFII-02 | Cadastro e edição mensal | Especificado |
| BFII-03 | Janela móvel e histórico | Especificado |
| BFII-04 | Estado dos FIIs no ranking, sem comparação separada | Especificado |
| BFII-05 | Pontuação e top 15 | Especificado |
| BFII-06 | Destaque na carteira | Especificado |
| BFII-07 | Sino de pendência | Especificado |
| BFII-08 | Falhas e preservação da carteira | Especificado |
| BFII-09 | Redistribuição categoria → FII por ranking | Implementado; evidências em tasks |

**Cobertura:** requisitos implementados e mapeados em [tasks.md](./tasks.md), com testes de domínio/dados e verificações controladas. Extensão publicada em 2026-11-04; aceite no app hospedado pendente.
