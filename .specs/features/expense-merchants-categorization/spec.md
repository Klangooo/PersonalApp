# Estabelecimentos e categorização de despesas

## Status

- Data: 2026-10-30.
- Fase: Versão compatível implementada, validada localmente e publicada em 2026-10-30; smoke autenticado e contração pendentes.
- Porte: Complex, por envolver migração, reconhecimento de nomes, conflitos e persistência de padrões.
- Decisões confirmadas: [context.md](context.md).
- Usuário autorizou implementação e expansão aditiva no ambiente atual, confirmando backup recuperável. Schema expansivo aplicado; histórico não foi regravado.
- Design: [design.md](design.md), implementado conforme [tasks.md](tasks.md). Publicação autorizada e confirmada pelo CLI; contração física de Notas e commits não executados. Gates de smoke autenticado/retirada de clientes continuam obrigatórios.

## Problema e objetivos

O campo Descrição mistura o estabelecimento com o detalhamento da compra. A categorização manual também repete decisões já presentes no histórico, sobretudo na importação de faturas.

Separar os conceitos sem perder os nomes existentes e reduzir o preenchimento repetitivo por sugestões explicáveis, mantendo a decisão final com o usuário.

## Conceitos

- **Estabelecimento:** nome obrigatório que identifica onde a compra foi feita; preserva o texto original informado ou importado.
- **Descrição:** detalhamento opcional da compra, independente do estabelecimento.
- **Nome normalizado:** representação para comparação, sem alterar o texto salvo/exibido; ignora caixa, acentos, pontuação e espaços redundantes.
- **Variações reconhecidas:** apenas nomes iguais após normalização ou cobertos por guarda-chuva. No Design, o usuário descartou tolerância a erros de escrita; não haverá busca aproximada, algoritmo fuzzy ou limiar de similaridade.
- **Guarda-chuva:** entrada do dicionário que agrupa estabelecimentos por início do nome. Exemplo: prefixo `AIRBNB *` reconhece `AIRBNB * ABC123` e `AIRBNB * XYZ789`.
- **Categoria padrão:** preferência explícita persistente, opcional em cada entrada do dicionário; não é aprendida silenciosamente a partir de uma seleção comum.
- **Histórico elegível:** despesas ativas de qualquer mês, inclusive ocorrências futuras já registradas, com estabelecimento preenchido e categoria de despesa ativa.
- **Categoria null:** ausência real de seleção durante formulário/prévia, sem categoria fictícia ou escolha automática da primeira opção.

## Etapa 1 — Separação dos campos

### P1: Registrar e consultar estabelecimento e descrição

Como usuário, quero distinguir onde comprei do que comprei, sem perder as informações existentes.

| ID | Requisito |
|---|---|
| EXP-MER-01 | Preservar integralmente o conteúdo hoje usado como Descrição em Estabelecimento; a nova Descrição deve começar vazia nos registros existentes. |
| EXP-MER-02 | Estabelecimento deve ser obrigatório, primeiro campo do cadastro e foco inicial ao criar despesa; Descrição deve ser opcional. |
| EXP-MER-03 | Cadastro, edição, listagem desktop/mobile e demais superfícies que identificam despesas devem usar corretamente os dois conceitos, sem chamar o estabelecimento de Descrição. |
| EXP-MER-04 | Remover Notas de despesas da interface, leituras, gravações e propagações; excluir definitivamente a coluna e seu conteúdo do banco na futura implantação. |
| EXP-MER-05 | Adaptar a importação para Estabelecimento e nova Descrição, mantendo compatibilidade com CSV antigo. |
| EXP-MER-06 | Remover o módulo de templates da aplicação, incluindo navegação, rota, telas e ação de gerar despesas. |

**Critérios de aceite**

- QUANDO uma despesa existente tiver o texto `Mercado Central`, ENTÃO Estabelecimento DEVE exibir exatamente esse texto e a nova Descrição DEVE estar vazia.
- QUANDO houver Notas antigas, ENTÃO elas NÃO DEVEM ser copiadas para a nova Descrição nem para Estabelecimento.
- QUANDO abrir Nova despesa, ENTÃO Estabelecimento DEVE ser o primeiro campo visual e o primeiro campo focado.
- QUANDO Estabelecimento estiver vazio ou contiver apenas espaços, ENTÃO o sistema DEVE bloquear a gravação e indicar o campo obrigatório.
- QUANDO Descrição estiver vazia, ENTÃO o sistema DEVE permitir salvar, desde que os demais campos obrigatórios estejam válidos.
- QUANDO uma descrição preenchida for apagada na edição, ENTÃO o valor persistido DEVE ser limpo, sem reaparecer ao reabrir.
- QUANDO forem geradas ocorrências de uma despesa fixa ou parcelada, ENTÃO cada ocorrência DEVE receber Estabelecimento, Descrição e categoria da criação.
- QUANDO uma despesa for editada, ENTÃO a mudança NÃO DEVE introduzir nova propagação de estabelecimento, descrição ou categoria para outras ocorrências; preservar o comportamento de edição de séries, retirando apenas a propagação de Notas.
- QUANDO o app apresentar despesas na lista ou no ranking do Dashboard, ENTÃO o identificador principal DEVE ser Estabelecimento. A nova Descrição DEVE ser consultável na lista de despesas e editável no formulário, sem se tornar obrigatória no Dashboard.
- QUANDO a implantação for concluída, ENTÃO a coluna Notas de despesas NÃO DEVE existir no banco e nenhum consumidor mantido DEVE consultá-la ou gravá-la.
- QUANDO o usuário navegar no app, ENTÃO Templates NÃO DEVE aparecer nos menus desktop/mobile e sua antiga URL NÃO DEVE abrir o módulo ou permitir gerar despesas.

**Teste independente:** comparar registros antes/depois da migração, criar e editar despesa com e sem descrição, conferir séries, lista e Dashboard, ausência de Notas e inacessibilidade de Templates.

### Contrato do CSV

Formato legado:

```csv
Data;Estabelecimento;Valor;Parcela
30/10/2026;Mercado Central;R$ 150,00;
```

Novo formato:

```csv
Data;Estabelecimento;Valor;Parcela;Descrição
30/10/2026;Mercado Central;R$ 150,00;;Compra da semana
```

- QUANDO o arquivo tiver quatro colunas, ENTÃO a Descrição DEVE iniciar vazia.
- QUANDO a quinta coluna existir, ENTÃO seu conteúdo DEVE preencher somente a nova Descrição; célula vazia continua válida.
- QUANDO a prévia estiver disponível, ENTÃO Estabelecimento e Descrição DEVEM ser campos distintos e editáveis; o antigo campo da prévia chamado Descrição passa a se chamar Estabelecimento.
- QUANDO uma linha selecionada não tiver Estabelecimento válido, ENTÃO a importação DEVE ser bloqueada com indicação da linha.
- QUANDO uma linha gerar parcelas, ENTÃO todas DEVEM receber o estabelecimento e a descrição revisados naquela linha.
- QUANDO o app explicar o formato esperado, ENTÃO DEVE documentar os dois formatos e a opcionalidade da quinta coluna.
- Preservar regras de valores, datas, parcelas, exclusão de pagamentos/estornos e duplicidade; não adicionar categoria como coluna do CSV neste escopo.

## Etapa 2 — Sugestão de categoria

### P1: Reconhecer estabelecimentos com precedência previsível

Como usuário, quero aproveitar as categorias do histórico e cadastrar agrupamentos por prefixo para nomes variáveis de fatura.

| ID | Requisito |
|---|---|
| EXP-MER-07 | Reconhecer somente nomes normalizados exatos ou guarda-chuvas, usando todo o histórico elegível quando necessário, não apenas o mês aberto; não tolerar erros de escrita. |
| EXP-MER-08 | Reconhecer guarda-chuvas por prefixo literal, com prioridade sobre regra exata cadastrada. |
| EXP-MER-09 | Buscar primeiro no dicionário de estabelecimentos com categoria padrão definida e consultar o histórico para categorização somente quando não houver padrão válido aplicável. Um padrão resolutivo deve encerrar a busca sem consultar despesas históricas; preservar a prioridade dos guarda-chuvas. |
| EXP-MER-10 | Sem padrão aplicável, preencher somente quando houver exatamente uma categoria distinta elegível; zero resulta em null e múltiplas resultam em conflito. |

**Ordem de busca para reduzir consultas**

1. Consultar primeiro o dicionário, identificando o guarda-chuva aplicável e buscando estabelecimentos com padrões válidos definidos. A prioridade é guarda-chuva aplicável (prefixo mais longo), depois entrada comum com nome normalizado exato.
2. Se houver padrão resolutivo, retornar a categoria imediatamente, sem buscar ou aguardar histórico de despesas para categorização.
3. Duplicatas de identidade no dicionário são erro de integridade, não motivo para escolher arbitrariamente um padrão ou consultar histórico para desempatar; devem ser impedidas pela chave única.
4. Somente sem padrão válido aplicável, consultar o histórico elegível: primeiro o grupo guarda-chuva reconhecido; na ausência dele, nome normalizado exato.

Esta ordem vale tanto para CSV quanto para a lupa manual. Não há terceira fase de busca aproximada.

Não misturar candidatos de níveis inferiores quando um nível superior resolver a identidade. A identificação de guarda-chuva considera também entradas sem padrão: um guarda-chuva sem categoria padrão consulta o histórico de todos os nomes cobertos pelo prefixo; não herda o padrão de uma entrada exata subordinada nem de um prefixo menor.

Sem padrão válido, considerar todas as categorias distintas do histórico correspondente, sem escolher arbitrariamente a primeira ou a mais frequente.

**Critérios de aceite**

- QUANDO a busca for por `Cafe Central` e houver `CAFÉ CENTRAL` com apenas Alimentação, ENTÃO o sistema DEVE sugerir Alimentação.
- QUANDO não existir correspondência elegível, ENTÃO a categoria DEVE permanecer null.
- QUANDO houver dez despesas em Alimentação e uma em Lazer para o estabelecimento, sem padrão, ENTÃO o sistema DEVE apresentar conflito, não escolher a mais frequente.
- QUANDO houver padrão Alimentação para o estabelecimento reconhecido e histórico também em Lazer, ENTÃO o sistema DEVE sugerir Alimentação.
- QUANDO iniciar a categorização por CSV ou lupa, ENTÃO o sistema DEVE verificar os padrões cadastrados antes de iniciar qualquer consulta ao histórico destinada à categorização.
- QUANDO encontrar padrão válido resolutivo, ENTÃO o sistema DEVE retornar a categoria sem consultar o histórico, mesmo que nele exista outra categoria para o mesmo estabelecimento.
- QUANDO nenhum padrão válido for aplicável, ENTÃO o sistema DEVE prosseguir para o histórico, respeitando o guarda-chuva reconhecido. Consultas de duplicidade do CSV continuam independentes e não são dispensadas por um padrão.
- QUANDO `AIRBNB *` for guarda-chuva, ENTÃO `AIRBNB * ABC123` e `AIRBNB * XYZ789` DEVEM pertencer ao mesmo grupo, preservando esses textos originais nas despesas.
- QUANDO o guarda-chuva tiver padrão Viagem e uma entrada exata `AIRBNB * ABC123` tiver padrão Lazer, ENTÃO a sugestão DEVE ser Viagem.
- QUANDO houver prefixos `AIRBNB *` e `AIRBNB * BR`, ENTÃO `AIRBNB * BR123` DEVE usar o segundo.
- QUANDO o nome for `PAGAMENTO AIRBNB * ABC123`, ENTÃO o guarda-chuva `AIRBNB *` NÃO DEVE corresponder: a regra é início, não ocorrência em qualquer posição.
- QUANDO um prefixo contiver `*`, ENTÃO esse caractere DEVE ser literal, não curinga ou expressão regular. Na comparação de prefixos, normalizar caixa, acentos e espaços redundantes, mas preservar a pontuação significativa do prefixo.
- QUANDO um nome não cumprir um prefixo, ENTÃO o sistema NÃO DEVE usar busca aproximada para contornar essa restrição e herdar seu padrão.
- QUANDO uma categoria estiver excluída, inativa ou for de receita, ENTÃO ela NÃO DEVE ser sugerida nem oferecida como resolução válida.

**Contrato de reconhecimento:** usar somente normalização exata e prefixo literal, conforme decisão no Design. `Mercado Centarl` não corresponde a `Mercado Central`; `Carrefur` não corresponde a `Carrefour`. Códigos, filiais e intermediadores só são agrupados quando cobertos explicitamente por guarda-chuva.

**Teste independente:** matriz de nomes, prefixos sobrepostos, categorias históricas e padrões; verificar categoria sugerida, ausência ou conflito e os candidatos que justificam o resultado. Registrar ordem e quantidade de chamadas: padrão resolutivo deve produzir zero consultas históricas para categorização; ausência de padrão deve acionar o histórico somente após a análise do dicionário. Duplicatas no dicionário devem gerar erro de integridade.

### P1: Categorizar antes de liberar a prévia CSV

Como usuário, quero receber a fatura já analisada antes de revisar as linhas.

| ID | Requisito |
|---|---|
| EXP-MER-11 | Iniciar a categorização automaticamente a cada leitura de CSV e impedir interação com a prévia/importação até terminar a análise inicial. |
| EXP-MER-12 | Permitir sobrescrever sugestões por linha ou pelos controles em lote, sem uma resposta automática tardia desfazer decisões manuais. |

**Critérios de aceite**

- QUANDO um CSV for selecionado, ENTÃO o sistema DEVE analisar todas as linhas válidas, inclusive as inicialmente identificadas como duplicatas, sem exigir clique de busca.
- QUANDO leitura, categorização ou verificação inicial de duplicidade estiverem pendentes, ENTÃO o sistema DEVE mostrar processamento e bloquear campos da prévia, seleção de linhas, ações em lote e importação. Fechar/cancelar pode continuar disponível.
- QUANDO terminar a análise, ENTÃO cada linha DEVE estar em um estado explícito: sugerida, sem correspondência ou conflito; categoria ausente/conflitante DEVE ser null.
- QUANDO o usuário selecionar outra categoria, inclusive em lote, ENTÃO sua escolha DEVE prevalecer e NÃO DEVE criar/alterar padrão automaticamente.
- QUANDO Estabelecimento de uma linha for alterado, ENTÃO o sistema DEVE refazer a busca para essa linha, invalidando sua sugestão/conflito anteriores. Uma categoria já escolhida manualmente DEVE ser preservada; a nova busca não pode sobrescrevê-la.
- QUANDO uma linha selecionada estiver sem categoria, ENTÃO importar DEVE ser bloqueado. Linhas desmarcadas não exigem resolução.
- QUANDO falhar a leitura do histórico ou do dicionário, ENTÃO o sistema DEVE distinguir falha de ausência de correspondência, exibir erro com opção de tentar novamente e não liberar uma prévia como se a análise tivesse terminado com sucesso.
- QUANDO o usuário fechar, trocar o arquivo ou editar um nome durante uma busca, ENTÃO respostas obsoletas NÃO DEVEM alterar a sessão/linha atual.

**Teste independente:** importar os dois formatos com nomes conhecidos, desconhecidos e conflitantes; simular lentidão, falha e troca de arquivo; confirmar bloqueio inicial e preservação das decisões manuais.

### P1: Buscar categoria no cadastro manual

Como usuário, quero consultar o histórico sob demanda sem perder o controle da categoria.

| ID | Requisito |
|---|---|
| EXP-MER-13 | Disponibilizar lupa ao lado de Categoria na criação manual; a busca ocorre por clique, não automaticamente ao digitar ou sair de Estabelecimento. |
| EXP-MER-14 | Permitir seleção manual antes ou depois da busca; exigir categoria válida para salvar a despesa. |

**Critérios de aceite**

- QUANDO abrir Nova despesa, ENTÃO a categoria DEVE iniciar sem seleção.
- QUANDO clicar na lupa com Estabelecimento válido, ENTÃO o sistema DEVE executar a mesma regra usada pelo CSV e preencher a categoria se houver resultado único.
- QUANDO a busca explicitamente solicitada não encontrar categoria ou encontrar conflito, ENTÃO o resultado DEVE ser null, com indicação correspondente. O clique solicita substituir a seleção atual pelo resultado da consulta.
- QUANDO faltar Estabelecimento, ENTÃO o sistema DEVE orientar seu preenchimento, sem consultar um nome vazio.
- QUANDO houver busca pendente, ENTÃO o sistema DEVE indicar processamento e impedir nova busca concorrente; uma escolha manual realizada depois do início NÃO DEVE ser sobrescrita pela resposta.
- QUANDO Estabelecimento mudar, ENTÃO a sugestão/conflito do nome anterior DEVE ser invalidada sem buscar automaticamente. Limpar categoria anterior apenas se ela tiver origem automática; preservar escolha manual.
- QUANDO selecionar outra categoria válida, ENTÃO o usuário DEVE poder salvar mesmo que ela seja diferente da sugestão ou do padrão.
- QUANDO uma busca falhar, ENTÃO mostrar erro explícito e permitir nova tentativa ou seleção manual; não tratar erro como estabelecimento desconhecido.

**Teste independente:** criar uma despesa, consultar pela lupa, sobrescrever resultado, mudar nome e simular resposta tardia; confirmar persistência da escolha final.

### P1: Resolver conflitos e definir padrões

Como usuário, quero escolher entre as categorias históricas e, se desejar, tornar a escolha reutilizável.

| ID | Requisito |
|---|---|
| EXP-MER-15 | Mostrar pequeno warning clicável junto a Categoria quando houver conflito não resolvido, tanto no formulário quanto por linha do CSV. |
| EXP-MER-16 | Abrir pop-up com categorias distintas que causaram o conflito e opção explícita de tornar a seleção padrão para o estabelecimento reconhecido. |
| EXP-MER-17 | Definir padrão somente por confirmação explícita, sem recategorizar despesas já persistidas; atualizar outras linhas equivalentes da prévia que não tenham escolha manual. |

**Critérios de aceite**

- QUANDO a busca encontrar múltiplas categorias sem padrão resolutivo, ENTÃO nenhuma DEVE ser selecionada e o warning DEVE ficar acessível por mouse e teclado, com nome acessível.
- QUANDO clicar no warning, ENTÃO o pop-up DEVE identificar o estabelecimento/grupo e listar uma vez cada categoria válida que originou o conflito, inclusive padrões conflitantes quando aplicável.
- QUANDO confirmar uma categoria sem marcar como padrão, ENTÃO apenas a despesa/linha atual DEVE receber a seleção, sem gravar preferência.
- QUANDO marcar como padrão e confirmar, ENTÃO o sistema DEVE persistir a preferência para a identidade reconhecida; se for guarda-chuva, para o grupo, e se não houver entrada, criar a entrada comum correspondente.
- QUANDO resolver um conflito, ENTÃO o pop-up DEVE explicitar a identidade normalizada ou o guarda-chuva ao qual a preferência será vinculada; não alterar silenciosamente outras entradas.
- QUANDO o padrão for salvo com sucesso, ENTÃO outras linhas equivalentes na prévia, ainda não alteradas manualmente, DEVEM ser recalculadas segundo a precedência, sem sobrescrever escolha manual.
- QUANDO salvar o padrão falhar, ENTÃO informar que ele não foi persistido, manter o pop-up com a seleção e permitir nova tentativa; não anunciar sucesso nem atualizar outras linhas como se o padrão existisse.
- QUANDO cancelar o pop-up, ENTÃO o conflito e a seleção anterior DEVEM permanecer.
- QUANDO resolver diretamente pelo seletor comum de categoria, ENTÃO o warning DEVE deixar de exigir resolução naquela despesa, sem criar padrão.
- QUANDO um padrão for definido, alterado ou removido, ENTÃO despesas já salvas NÃO DEVEM mudar de categoria.

**Teste independente:** provocar conflito, resolver sem padrão, repetir com padrão, reabrir o app e consultar novamente; verificar persistência, propagação limitada na prévia e falha de gravação.

### P1: Gerenciar o dicionário em Configurações

Como usuário, quero consultar e manter os estabelecimentos e seus padrões em uma interface simples, semelhante à gestão de Categorias.

| ID | Requisito |
|---|---|
| EXP-MER-18 | Criar dicionário persistente com nome, tipo comum/guarda-chuva e categoria padrão opcional, permitindo listar, criar, editar e excluir entradas. |
| EXP-MER-19 | Validar nomes, prefixos e categorias, impedir duplicidades equivalentes e impedir uso silencioso de referências inválidas. |

**Critérios de aceite**

- QUANDO abrir o dicionário, ENTÃO cada entrada DEVE mostrar nome/prefixo, tipo e categoria padrão ou ausência de padrão.
- QUANDO criar um guarda-chuva sem padrão, ENTÃO ele DEVE ser válido e agrupar o histórico pelo prefixo na próxima consulta.
- QUANDO houver prefixo vazio ou somente espaços, ENTÃO o sistema DEVE rejeitar a entrada; ele não pode corresponder a todos os estabelecimentos.
- QUANDO criar duplicata do mesmo tipo segundo sua regra de normalização, ENTÃO o sistema DEVE bloquear e indicar a entrada existente. Entrada comum e guarda-chuva podem coexistir, respeitando a precedência.
- QUANDO selecionar categoria padrão, ENTÃO somente categorias ativas de despesa DEVEM estar disponíveis.
- QUANDO uma categoria referenciada deixar de ser válida, ENTÃO o dicionário DEVE indicar a pendência e não usar esse padrão; a busca pode usar o histórico elegível, sem ocultar o problema.
- QUANDO editar ou excluir uma entrada, ENTÃO a alteração DEVE valer nas próximas consultas, sem modificar nomes nem categorias de despesas existentes.
- QUANDO remover apenas o padrão e manter a entrada, ENTÃO a próxima consulta DEVE voltar à inferência pelo histórico.
- QUANDO excluir uma entrada, ENTÃO o sistema DEVE solicitar confirmação e explicar que o histórico financeiro não será excluído.
- QUANDO recarregar ou reabrir o app, ENTÃO entradas e padrões DEVEM permanecer disponíveis, sem depender de armazenamento exclusivo do navegador.

**Teste independente:** CRUD de entrada comum e guarda-chuva, padrão vazio, duplicidade, prefixos sobrepostos, categoria inválida e persistência após recarga.

## Segurança da migração e preservação

- O resultado funcional obrigatório é preservar o texto antigo em Estabelecimento e introduzir Descrição vazia. O Design decidirá se é necessário mover fisicamente valores ou reaproveitar/renomear a coluna existente, sem inventar nomes lógicos ainda não confirmados no Dataverse.
- Antes da exclusão física de Notas, inventariar dependências no banco, app e automações. A inspeção realizada nesta fase foi local; dependências remotas ainda não foram verificadas.
- Planejar cópia de segurança recuperável e conferir sua integridade antes da operação destrutiva. A exclusão será definitiva no banco operacional; não assumir recuperação sem backup.
- Preparar ordem de implantação que evite clientes mantidos consultando colunas removidas. Atualizar/regenerar contratos pelo mecanismo do projeto, não editar manualmente arquivos gerados como solução final.
- Conferir antes/depois: quantidade de despesas, nomes, IDs, valores, datas, categorias, vínculos e grupos. A mudança estrutural não pode perder, duplicar ou recategorizar registros.
- Registros legados sem nome devem ser inventariados; não fabricar estabelecimentos nem descartar despesas. Exigir correção ao editar/importar novos dados; definir tratamento da obrigatoriedade no schema durante o Design.
- Remover Templates da aplicação não autoriza excluir sua tabela, registros, coluna de origem ou dados remotos. Manter esses dados fora do fluxo do app até uma autorização específica de limpeza.
- Notas de receitas, metas, patrimônio e outras entidades NÃO fazem parte da exclusão.
- Preservar competência por mês-calendário, data original das parceladas, ordenação pela data exibida, valores, parcelas, recorrências e duplicidade do CSV.

## Fora de escopo

- Reclassificar automaticamente despesas existentes ao criar padrões.
- IA externa, integração bancária, busca na internet ou inferência pelo conteúdo da nova Descrição.
- Criar padrões automaticamente por frequência ou por qualquer escolha manual.
- Redesenhar ou substituir templates; o módulo será removido.
- Excluir tabelas/dados remotos de templates ou campos Notas de outras entidades.
- Alterar regras financeiras, fechamento de fatura ou filtros dos outros módulos.

## Rastreabilidade e verificação

| Requisitos | Entrega verificável | Estado |
|---|---|---|
| EXP-MER-01 a 04 | Campos, migração e remoção de Notas | Em Design |
| EXP-MER-05 | CSV legado/novo, prévia e persistência | Em Design |
| EXP-MER-06 | Remoção do módulo Templates | Em Design |
| EXP-MER-07 a 10 | Reconhecimento exato, precedência e matriz determinística | Em Design; busca aproximada descartada pelo usuário |
| EXP-MER-11 e 12 | Análise CSV, bloqueio e sobrescrita | Em Design |
| EXP-MER-13 e 14 | Lupa e controle manual | Em Design |
| EXP-MER-15 a 17 | Conflitos e padrões | Em Design |
| EXP-MER-18 e 19 | Dicionário em Configurações | Em Design |

Cobertura: 19 requisitos funcionais, todos mapeados em [tasks.md](tasks.md); nenhum implementado.

## Critérios de sucesso

- Todos os textos antigos preservados como Estabelecimento e todas as novas descrições legadas vazias.
- Nenhum campo Notas de despesas no banco operacional nem consumo desse campo no app após a implantação.
- CSV legado e novo importáveis, sem revisão liberada antes da análise inicial.
- Resultados reproduzíveis para ausência, categoria única, conflito, padrão e guarda-chuva.
- Nenhuma escolha manual sobrescrita por processamento tardio.
- Padrões persistidos entre sessões, sem reclassificação retroativa.
- Templates ausente da aplicação, mantendo intactos dados remotos não autorizados para exclusão.
- Na implementação futura: testes direcionados das regras, build/type-check e validação dos fluxos desktop/mobile, além da conferência da migração.
