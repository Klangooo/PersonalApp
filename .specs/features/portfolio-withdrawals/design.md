# Design — Resgates e redistribuição da carteira

**Data:** 2026-10-21
**Spec:** [spec.md](spec.md)
**Contexto:** [context.md](context.md)
**Status:** Implementação em consolidação. Flow ativo atualizado por autorização do usuário; andamento em [tasks](tasks.md).

## 1. Abordagem

Preservar a estrutura atual do app e usar **o próprio ativo como fonte única do saldo RF**. Aportes passam a ser entradas incorporadas ao saldo, não parcelas recalculadas e somadas indefinidamente.

- RF: saldo atual, data-base e custo remanescente no ativo.
- Ações/FIIs: quantidade, preço médio e cotação na posição existente.
- Redistribuição: cálculo local por categoria, sem persistência.
- Atualização manual e Flow RF: mesma regra de evolução do saldo, usando os serviços existentes.
- Sem fila, motor de ordens, seleção de aportes, caixa compensatório ou backend de cálculo novo.

**Revisão de escopo aprovada pelo usuário:** não adicionar conector, Custom API, plugin ou adaptador de gravação condicional. O usuário informa que os Flows rodam às sextas-feiras às 23:30 e que não usa o app nesse horário. Um lembrete informativo será exibido no topo da carteira entre 23:30 e 23:40 de sexta-feira, no fuso de negócio. O risco residual de operações simultâneas é aceito; o aviso não é um bloqueio ou uma trava transacional.

## 2. Modelo de dados mínimo

### Ativo RF — reaproveitar campos existentes

| Campo | Uso |
|---|---|
| `cr6ca_rf_balance` | Saldo vigente em reais, arredondado a centavos. |
| `cr6ca_rf_balance_date` | Data-base do saldo: início do dia de negócio a partir do qual ainda deve render. |
| `cr6ca_rf_remaining_cost` | Custo de aquisição ainda representado no saldo. Permite exibir lucro da posição remanescente sem tratar retirada como perda. |
| `cr6ca_rf_subtype`, `cr6ca_rf_indexer`, `cr6ca_rf_rate` | Condições contratuais existentes, preservadas pelo resgate. |

O inventário atualizado com o PAC CLI confirmou que os três campos de saldo já existem no Dataverse. Não adicionar colunas para a última operação: na RF, a data-base marca o novo período; em ações/FIIs, a venda altera apenas a quantidade atual.

Novo ativo RF começa com saldo/custo zero e data-base do dia. O primeiro aporte preenche o montante; cadastro sem aporte não inventa rendimento.

O saldo não é obtido somando `cr6ca_current_value` dos aportes. Campos nulos em um ativo RF novo ou já inicializado são inconsistência a informar, não sinal para retornar ao cálculo antigo. Não criar modo legacy/consolidated. A limpeza de registros foi cancelada pelo usuário; na conferência anterior à alteração do Flow não havia ativos RF.

### Aportes — manter apenas como registro de entrada

Reaproveitar `cr6ca_rf_contribution` com identificador, nome, vínculo com ativo, principal e data do aporte. Ao confirmar, incorporar a entrada ao saldo e criar o registro pelos serviços existentes, com tratamento explícito de falha parcial descrito na seção 5.

- O registro não volta a ser processado pelo Flow.
- `cr6ca_current_value` e `cr6ca_last_calc_date` deixam de ter finalidade e são candidatos à remoção após retirar todos os consumidores.
- Colunas monetárias-base associadas são tratadas pelo mecanismo de schema do Dataverse; não excluir campos de sistema isoladamente.
- Não expor edição/exclusão de aporte incorporado: exigiria estorno/reprocessamento fora do escopo. O caminho atual da carteira abre apenas Novo Aporte; remover a possibilidade não utilizada de editar pelo componente, sem construir uma tela de histórico.
- Ao excluir um ativo pela ação explícita da carteira, excluir antes todos os aportes vinculados; bloquear a exclusão do ativo se houver posição vinculada. Informar claramente falhas parciais, sem apresentar a operação como concluída.

### Posição de ações/FIIs

Preservar quantidade decimal, preço médio, cotação, variações e observações. A venda atualiza somente a quantidade; quantidade vendida, preço efetivo e data automática existem somente no contexto da operação/confirmação. Não criar histórico nem novas colunas de venda, pois não alteram o cálculo futuro da posição.

O valor de mercado é quantidade × cotação atual; preço médio serve apenas ao custo investido e ao lucro/prejuízo. Cotação ausente não pode ser substituída pelo preço médio: sinalizar a posição e tratar os totais como incompletos. A atualização só grava cotações confirmadas em BRL; câmbio de ativos estrangeiros requer conversão explícita, não presumida.

O botão usa o Flow instantâneo `4aeda9a0-f5e6-4c45-b679-c18321b128f1`, separado do Flow semanal `d235e5a4-2b32-b548-4570-00913241e307`. O Flow consulta Tigzig/Yahoo Finance e devolve preços e variações normalizados em BRL; tickers `.SW` são convertidos de CHF por Frankfurter. O app chama o Flow pelo serviço gerado do Code App e persiste somente os dados de cotação, sem expor credenciais no navegador. O Flow instantâneo consulta a taxa CHF→BRL mesmo em lotes sem tickers `.SW`; uma falha de Frankfurter pode, portanto, interromper também a atualização de ativos brasileiros.

### Conclusão do resgate RF

A data-base existente registra o dia econômico do saldo restante e é atualizada junto com saldo e custo. Valor e timestamp da confirmação não precisam de persistência separada; não criar histórico ou colunas de última operação.

## 3. Regras financeiras

### Datas e atualização RF

Usar `America/Sao_Paulo` como dia de negócio da carteira. Datas de aporte/data-base são Date Only; timestamps de conclusão são armazenados em UTC e apresentados no fuso de negócio.

Definir `F(D0, D1)` como o fator acumulado do **início de D0 até o início de D1**, janela `[D0, D1)`. Uma atualização repetida para a mesma data tem fator 1.

1. Ler saldo S e data-base D0.
2. Obter as observações necessárias para evoluir até D1, sem preencher falhas com taxas padrão.
3. Calcular `S1 = roundCentavos(S × F(D0, D1))`.
4. Persistir S1 e D1 juntos na atualização do ativo pelos serviços existentes.
5. Preservar custo remanescente e condições contratuais.

Não usar o principal/data original dos aportes para recalcular o ativo. Saldo zero continua zero, sem consulta desnecessária de séries.

**Fronteira do resgate:** atualizar o saldo até o início do dia da conclusão, retirar o valor e manter esse dia como nova data-base. O rendimento desse dia, quando disponível, pertence ao saldo restante. Não existe remuneração intradiária nesta melhoria.

Fins de semana/feriados sem observação diária não são automaticamente falhas. A ausência de observação esperada ou indisponibilidade da fonte é diferente: bloquear a conclusão que dependa de uma atualização confiável, mantendo o último saldo persistido.

A SGS pode responder HTTP 200 com `erro.statusCode = 404` e detalhe `Value(s) not found` quando a janela não tem observações. Normalizar somente essa resposta para uma lista vazia e aplicar as mesmas regras de calendário/indexador de uma lista vazia regular. Se faltarem taxas diárias em uma janela com dia útil, informar as datas e orientar a aguardar a publicação no BCB, sem estimar rendimento nem concluir a operação dependente. Outros erros ou respostas inválidas continuam bloqueando o cálculo.

### Compatibilidade dos indexadores

Preservar CDI contratual, Selic a 100%, IPCA com taxa contratual e taxa fixa. O helper deve receber séries datadas, não somente a última taxa para todo o passado.

O usuário escolheu o Flow como referência, com duas correções explicitamente aprovadas:

- CDI: preservar o produto das taxas diárias efetivas do BCB com o percentual contratado, como no Flow.
- Selic: preservar o produto das taxas diárias efetivas a 100%, como no Flow.
- Taxa fixa: substituir os juros simples do Flow por juros compostos anuais proporcionais ao período: `F = (1 + taxaAnual/100)^(dias/365)`. Não criar uma data de referência adicional para preservar juros simples.
- IPCA: preservar as observações mensais efetivas usadas pelo Flow; corrigir o adicional anual para `(1 + taxaAnual/100)^(dias/365)`, em vez de aplicar a taxa anual inteira em qualquer intervalo.

Manual e agendado devem usar os mesmos fatores e a janela `[D0, D1)`, sem aplicar uma observação duas vezes. Para IPCA, a seleção das observações datadas deve manter a mesma convenção nos dois caminhos; não inventar um índice mensal ainda não publicado nem substituir o histórico pela última taxa.

Para não reaplicar IPCA já incorporado sem criar coluna, `cr6ca_rf_rate_reference` armazena a data ISO da última observação mensal aplicada ao saldo consolidado. Avançar a referência somente ao aplicar uma observação nova; observações publicadas com atraso ainda podem ser aplicadas quando posteriores ao cursor. O Flow deverá seguir a mesma regra antes do corte.

### Resgate RF

Depois de atualizar o saldo até D:

- Validar `0 < R ≤ S`.
- Novo saldo: `S' = S − R`.
- Novo custo: `C' = roundCentavos(C × S' / S)`.
- Resgate integral: S' e C' exatamente zero.
- Lucro remanescente: `S' − C'`; percentual relativo a C', ou zero se C' for zero.
- Persistir saldo, custo e data-base em uma única atualização do ativo.

O ajuste proporcional é **somente do custo consolidado** para exibição de lucro; não distribui resgate entre aportes nem cria regra de lotes.

Exemplo: saldo 1.100, custo 1.000, resgate 220 → saldo 880, custo 800, lucro remanescente 80 (10%). O resgate não vira prejuízo de 220.

### Novo aporte RF

- Aceitar data do aporte menor ou igual ao dia atual; bloquear data futura nesta entrada efetiva.
- Atualizar o saldo existente até a referência D.
- Calcular separadamente `entradaAtualizada = principal × F(dataAporte, D)`.
- Novo saldo = saldo atualizado + entrada atualizada.
- Novo custo = custo remanescente + principal.
- Criar o registro do aporte e atualizar o ativo pelos serviços existentes, respeitando o tratamento de falha parcial da seção 5.

Para permitir o aporte antes da publicação mais recente do CDI/Selic, somente este caminho autoriza usar a última taxa diária publicada no final ainda sem observações. Consultar também os 14 dias anteriores ao início da janela para obter uma referência anterior; aplicar o percentual contratado sobre essa taxa. Estender apenas as datas de segunda a sexta após a última observação, sem preencher lacunas históricas internas nem remunerar sábados/domingos. Sem calendário de feriados, essa aproximação também pode remunerar um feriado no final ainda sem observações. A regra não se aplica a IPCA/taxa fixa, resgates ou atualização manual. Falhas HTTP/respostas inválidas e ausência completa de taxa anterior continuam bloqueando o aporte.

Persistir a data-base atual junto com o saldo que usou a taxa anterior: essa remuneração fica incorporada e não é reaplicada ou corrigida retroativamente quando a taxa efetiva for publicada. A regra é uma aproximação autorizada pelo usuário, não uma nova série oficial do BCB.

Um aporte antigo informa uma entrada adicional ainda não incorporada, não uma reconstrução retroativa dos resgates. Não alterar nem remunerar novamente o restante do ativo.

### Venda

Validar quantidade q e preço p positivos, com q não superior à quantidade mantida Q. Persistir `Q' = Q − q` na posição. O preço efetivo e o instante automático são usados na confirmação, não são persistidos: sem histórico de operações, não influenciam qualquer cálculo futuro.

Não modificar preço médio ou cotação. O Flow de cotações continua gravando apenas preços/variações. Venda integral mantém o cadastro e a posição zerada.

## 4. Componentes e reaproveitamento

| Superfície | Mudança |
|---|---|
| [portfolio-helpers.ts](../../../PersonalApp/src/lib/portfolio-helpers.ts) | Cálculos puros de saldo/custo remanescente, venda e redistribuição. Substituir agregação RF por leitura do saldo consolidado. |
| `src/lib/portfolio-operations.ts` — novo | Orquestrar leitura atualizada, validação e persistência de aporte/resgate/venda. Não criar uma abstração genérica de comandos. |
| `src/components/portfolio/AssetWithdrawalDialog.tsx` — novo | Um diálogo: RF pede valor; ação/FII pede quantidade e preço efetivo. Mostrar saldo/posição atual e restante, erro e confirmação em processamento. Sem data, lotes ou execução de sugestão. |
| [CategoryAssetList.tsx](../../../PersonalApp/src/components/portfolio/CategoryAssetList.tsx) | Ação Resgatar para RF e Vender para ação/FII, sem redesenhar cards. |
| [RfContributionFormDialog.tsx](../../../PersonalApp/src/components/portfolio/RfContributionFormDialog.tsx) | Reaproveitar valor/data e tratamento de erro; encaminhar confirmação ao serviço de operações em vez de gravar apenas um aporte solto. |
| [AssetFormDialog.tsx](../../../PersonalApp/src/components/portfolio/AssetFormDialog.tsx) | Inicializar RF zerada; não permitir mudança de tipo com saldo/posição não zero. |
| [quotes-service.ts](../../../PersonalApp/src/lib/quotes-service.ts) | Atualização RF passa a usar montante/data-base; remover recálculo de aportes e taxas-padrão no caminho novo. Manter atualização de cotações fora da alteração RF. |
| [PortfolioPage.tsx](../../../PersonalApp/src/pages/PortfolioPage.tsx) | Carregar saldo/custo/data-base; abrir diálogo e recarregar dados após confirmação persistida. Exibir o lembrete semanal no topo, sem criar componente ou configuração desnecessários. |
| [RedistributionModal.tsx](../../../PersonalApp/src/components/portfolio/RedistributionModal.tsx) | Aceitar zero, exibir ação e valores; apresentar pendências sem resultado enganoso. |
| [useDashboardSnapshot.ts](../../../PersonalApp/src/hooks/useDashboardSnapshot.ts), [DashboardPage.tsx](../../../PersonalApp/src/pages/DashboardPage.tsx), [AccumulatedWealthPage.tsx](../../../PersonalApp/src/pages/AccumulatedWealthPage.tsx), [accumulated-wealth-helpers.ts](../../../PersonalApp/src/lib/accumulated-wealth-helpers.ts) | Selecionar e consumir a mesma fonte RF, sem somar aportes antigos; preservar as fórmulas dos demais componentes patrimoniais. |

### Contratos internos propostos

Contratos de aplicação, não APIs já existentes:

```typescript
interface RfBalance {
  assetId: string;
  balance: number;
  balanceDate: string;
  remainingCost: number;
}

interface RedistributionRow {
  categoryId: string;
  action: "apply" | "withdraw";
  amount: number;
  currentPct: number;
  projectedPct: number;
}
```

Operações explícitas: `withdrawRf(assetId, amount)`, `addRfContribution(assetId, principal, contributionDate)` e `sellPosition(positionId, quantity, unitPrice)`. Retornam o resultado persistido; falhas são propagadas com mensagem, nunca convertidas em saldo zero ou sucesso parcial.

Durante uma operação, conservar seus valores de origem e o identificador do aporte criado para lidar com falhas sem repetição cega.

## 5. Persistência e concorrência

### Decisão de simplicidade

Usar o CRUD gerado já integrado ao app. Não exigir ETag, changeset, conector novo, plugin, fila ou backend. A investigação confirmou controle de concorrência habilitado nas três tabelas e ETag na leitura Web API, mas o usuário optou por não adicionar infraestrutura para explorá-los.

O cenário operacional assumido é uso pessoal, sem movimentações durante a execução semanal informada. Não há garantia de exclusão mútua entre abas, atualização manual e Flow. O aviso não acompanha o estado real das execuções; um Flow atrasado ou com duração superior a dez minutos não estende automaticamente a janela.

### Proteções locais e erros

- Recarregar o ativo/posição antes de calcular a operação.
- Desabilitar confirmação repetida e atualização manual enquanto a operação estiver em processamento na mesma página.
- Gravar campos de saldo/custo/data juntos no mesmo update do ativo; campos de venda juntos no mesmo update da posição.
- Não repetir automaticamente uma operação financeira após timeout. Recarregar dados e informar resultado incerto se não puder confirmar a persistência.
- Aporte: criar o registro de entrada antes de atualizar o ativo, conservando seu ID. Se a atualização falhar de forma confirmada, remover essa entrada não incorporada; se a remoção também falhar, informar explicitamente a falha parcial e o registro envolvido. Se o resultado da atualização for incerto, não excluir ou reaplicar às cegas. O registro de aporte nunca é processado pelo Flow.

Esse fluxo usa compensação simples, não uma transação distribuída nem garantia de atomicidade. Não apresentar sucesso completo em falha parcial.

### Lembrete semanal

- Local: topo da carteira, após o título e antes dos indicadores.
- Visibilidade: sexta-feira, de 23:30 inclusive até 23:40 exclusive, no fuso `America/Sao_Paulo`.
- Texto: “Atualização automática semanal prevista entre 23:30 e 23:40. Evite realizar movimentações na carteira durante esse período.”
- Calcular ao abrir a página, atualizar a cada minuto e ao retornar o foco à aba; remover listeners/timer ao desmontar.
- Aparecer e desaparecer sem exigir recarga da página. Às 23:40 o aviso deixa de ser exibido.
- Apenas informativo, com semântica acessível de aviso; não bloquear botões, consultar execuções ou alterar o agendamento dos Flows.

## 6. Atualizações agendadas

No Flow RF existente `48866893-25eb-fa61-017c-a289868aaa9b`:

- Listar ativos RF com saldo positivo, não contribuições.
- Ler saldo, data-base e condições de cada ativo.
- Calcular apenas a janela ainda não remunerada, segundo o contrato da seção 3.
- Gravar saldo/data-base pelo conector Dataverse existente, sem voltar ao principal anterior ao resgate.
- Registrar erro por ativo e manter o último saldo válido quando a fonte falhar.
- Remover filtro `cr6ca_balance_mode` e todas as escritas em valores dos aportes.

Preservar o Flow semanal de cotações `d235e5a4-2b32-b548-4570-00913241e307` e seu agendamento. O botão chama o Flow instantâneo `4aeda9a0-f5e6-4c45-b679-c18321b128f1`; ambos atualizam somente preços/variações, sem escrever quantidade ou preço médio.

As fórmulas serão implementadas em TS e nas expressões do Flow, por limitação das plataformas. Documentar um único contrato de fator e fronteira de datas; não criar um serviço remoto de cálculo apenas para eliminar essa duplicação.

### Potência composta com ações nativas

Power Automate não disponibiliza potência fracionária nas expressões WDL. O usuário autorizou implementação numérica nativa, mantendo a fórmula composta:

1. Normalizar a base anual positiva para `[1,2)`, registrando o expoente de 2.
2. Calcular seu logaritmo por `2 × soma(y^(2n+1)/(2n+1))`, com `y=(base-1)/(base+1)` e 20 termos; somar o expoente de 2 multiplicado por `ln(2)`.
3. Multiplicar pelo período em dias/365 e reduzir o expoente por divisões por 2 até `[-0,5;0,5]`.
4. Calcular a exponencial com 20 termos da série de Taylor e restaurar o expoente por quadrados sucessivos.
5. Arredondar somente o saldo monetário final a centavos.

Os argumentos reduzidos limitam o erro de truncamento abaixo da precisão de ponto flutuante. Loops são sequenciais e limitados; falha de convergência/entrada/série não grava saldo. Falhas por ativo são acumuladas e encerram a execução com erro explícito, sem impedir o tratamento dos demais. O update Dataverse não tem retentativa automática para evitar reaplicação sobre resultado incerto. Esta abordagem usa mais ações por ativo; o lembrete de dez minutos continua informativo, não garante duração máxima do Flow.

## 7. Redistribuição

Trabalhar em centavos:

1. Validar aporte novo finito e não negativo, metas e cobertura do saldo por categorias.
2. Total projetado = carteira atual + aporte novo.
3. Distribuir o total projetado entre as metas, arredondando os valores-meta pelo método dos maiores restos; desempate estável pelo identificador da categoria.
4. Para cada categoria, delta = valor-meta − valor atual.
5. Delta positivo → Aplicar; negativo → Resgatar; zero → nenhuma operação.
6. Percentual projetado usa o valor-meta arredondado dividido pelo total projetado.

As metas devem totalizar 100% na precisão configurada do campo; não aceitar “quase 100%” normalizando silenciosamente. Ativos sem categoria com saldo positivo impedem uma sugestão completa.

Exibir totais a aplicar/resgatar e a mensagem de simulação. Nenhuma ação do modal chama o serviço de operações. O método dos maiores restos garante que os valores-meta somem exatamente o total projetado, sem resgates negativos ou centavos criados.

## 8. Remoção controlada de schema, sem limpeza de registros

Somente na implementação e após os pré-requisitos:

1. Confirmar ambiente, registros existentes e dependências de colunas/tabelas, incluindo formulário e view Dataverse.
2. Conferir ausência de execuções em andamento; não executar Flows para validar.
3. Atualizar o Flow RF para o saldo consolidado, preservando estado, conexões e agendamento. Conferir que o Flow de cotações não escreve quantidade/preço médio.
4. Remover referências ao campo de meta antiga no formulário/view, publicar e conferir dependências novamente.
5. Remover somente as colunas aprovadas sem consumidores; remover a fila apenas se vazia e sem dependências. Nenhuma exclusão de registros.
6. Regenerar schemas/models/services, executar build e conferir as contagens das tabelas preservadas. Deploy do app fica com o usuário.

Remoções previstas, condicionadas à análise de dependências:

- Ativo: `cr6ca_target_allocation`, `cr6ca_balance_revision`, `cr6ca_rf_valuation_status`; `cr6ca_balance_mode` somente depois da migração do Flow. Manter `cr6ca_rf_rate_reference` como cursor da última observação IPCA aplicada.
- Aporte: `cr6ca_current_value`, `cr6ca_last_calc_date` e artefatos associados que deixarem de existir no schema.
- Fila `cr6ca_portfolio_request`: remover a tabela inteira somente se vazia e comprovadamente sem consumidor. Se houver registros, interromper; a autorização não inclui limpeza de dados.

Preservar o saldo/data-base/custo RF reaproveitado e todos os campos efetivamente usados de posições/categorias. Se houver dependência externa não contemplada, registrar impedimento; não forçar exclusão nem simular conclusão.

Falha durante alteração interrompe o procedimento e exige informar o estágio/impacto; não alegar rollback de schema já excluído. A remoção não roda automaticamente na inicialização ou nos deploys seguintes.

## 9. Erros e experiência

| Situação | Tratamento |
|---|---|
| Saldo sem referência confiável ou fonte indisponível | Manter saldo salvo, explicar e bloquear conclusão dependente da atualização. |
| Valor/quantidade/preço inválido ou excedente | Validação no diálogo e no serviço, sem escrita. |
| Falha parcial no aporte | Executar compensação somente em falha confirmada; informar erro ou pendência de forma explícita, sem sucesso aparente. |
| Timeout com resultado desconhecido | Sem repetição cega; recarregar e informar incerteza. |
| Falha ao carregar saldo/posição/categoria | Exibir erro; não converter ausência de dados em carteira zerada. |
| Redistribuição sem metas válidas ou saldo sem categoria | Informar o ajuste necessário, sem apresentar plano incompleto como válido. |

Preservar a apresentação atual; reutilizar Dialog, Input, Button, Label e feedback de erro. Não criar nova página de operações ou histórico.

## 10. Rastreabilidade e próximo gate

| Requisitos | Seções |
|---|---|
| RES-01 a RES-05 | 2, 3, 4, 6 |
| RES-06 e RES-07 | 2, 3, 4 |
| RES-08 a RES-12 | 3, 4, 5, 9 |
| RES-13 a RES-17 | 7 |
| RES-18 a RES-20 | 5, 6, 8 |
| RES-21 | 4, 5 |

**Avanço autorizado:** design revisado aprovado para criação de tasks em 2026-10-21. A exigência de adaptador condicional foi retirada por decisão explícita do usuário; os indexadores foram definidos com o Flow como referência e correções aprovadas para taxa fixa/IPCA.

**Na implementação:** build/type-check e conferências de schema/dependências. Não criar tarefas de testes automatizados nem conduzir UAT pelo agente. O aceite funcional de RES-01 a RES-21 permanece com os usuários.

## Fontes verificadas

- Código local: serviços gerados e declarações públicas de `@microsoft/power-apps` instaladas no projeto; não inferir parâmetros de cabeçalho inexistentes em `updateRecordAsync`.
- [Conectar Code Apps a dados e conectores](https://learn.microsoft.com/en-us/power-apps/developer/code-apps/how-to/connect-to-data).
- [Operações condicionais do Dataverse Web API](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/webapi/perform-conditional-operations-using-web-api).
- [Batch e changesets transacionais do Dataverse](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/webapi/execute-batch-operations-using-web-api).
- [Gerenciar Flows de solução por código e `clientdata`](https://learn.microsoft.com/en-us/power-automate/manage-flows-with-code).
- [Funções disponíveis em expressões WDL](https://learn.microsoft.com/en-us/azure/logic-apps/expression-functions-reference).
- [Consultar dependências antes de remover componentes](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/webapi/reference/retrievedependenciesfordelete).
