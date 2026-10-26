# Resgates e redistribuição da carteira

**Data:** 2026-10-21
**Status:** Implementação em consolidação; Flow RF atualizado; deploy do app e aceite funcional pendentes.
**Escopo:** Melhoria incremental da carteira existente. Execução em [tasks](tasks.md).

## Problema e objetivo

A carteira precisa permitir resgates de renda fixa e vendas de ações/FIIs, sem que uma atualização posterior restaure valores já retirados. O rendimento de RF deve continuar com as mesmas condições contratuais, mas sobre o saldo restante a partir da conclusão do resgate.

A redistribuição deve considerar retiradas de categorias acima da meta e aplicações nas categorias abaixo dela. A limpeza de registros foi cancelada pelo usuário; remover somente schema comprovadamente obsoleto, preservando os dados das tabelas mantidas.

## Decisões confirmadas

- Resgates em RF e vendas em ações/FIIs.
- Data automática da conclusão; nenhum campo de data de resgate/venda.
- RF é operada pelo montante total: não escolher aportes nem consumir lotes.
- Aportes somam ao montante, considerando sua própria data para calcular o valor atual.
- Venda informa quantidade e preço unitário efetivo; o preço médio das unidades restantes permanece.
- Redistribuição por categoria, sem escolher ativos nem executar operações.
- Permitir simulação com aporte novo igual a zero.
- Ajuste confirmado em 23/10/2026: o modal deve iniciar e reabrir com aporte `0` e cálculo habilitado, sem exigir digitação adicional. Campo vazio ou negativo não permite calcular; valores negativos exibem validação explícita.
- O dinheiro resgatado deixa de compor o patrimônio; não registrar receita, caixa ou ajuste patrimonial compensatório.
- Não executar limpeza de registros (decisão revisada em 21/10/2026). A fila antiga só pode ser removida se estiver vazia e sem dependências; preservar ativos, aportes, posições, categorias e metas.
- Testes funcionais conduzidos pelos usuários; a futura etapa de tasks não deve criar nem executar tarefas de testes.
- Não adicionar infraestrutura de concorrência: o usuário não utiliza o app durante os Flows, que informa executar às sextas-feiras às 23:30. Adicionar lembrete informativo até 23:40, sem bloquear operações.
- Usar o cálculo do Flow como referência; por decisão explícita, taxa fixa passa a juros compostos anuais e o adicional anual do IPCA passa a respeitar o período.
- O usuário autorizou cálculo numérico nativo no Flow para a potência fracionária, sem novos conectores ou infraestrutura; não substituir juros compostos por simples.

## Histórias e critérios de aceite

### P1 — Resgatar renda fixa

Como investidor, quero informar quanto retirei de um ativo para acompanhar o saldo e seus rendimentos posteriores.

| ID | Critério de aceite |
|---|---|
| RES-01 | QUANDO abrir a ação Resgatar de um ativo RF, ENTÃO o sistema DEVE exibir saldo disponível, valor a resgatar e saldo restante, sem pedir data ou seleção de aportes. |
| RES-02 | QUANDO concluir um resgate de valor R sobre saldo atualizado S, ENTÃO o sistema DEVE persistir saldo S − R e assumir automaticamente a data da conclusão como marco da nova base de rendimento. |
| RES-03 | QUANDO atualizar rendimentos após o resgate, ENTÃO o sistema DEVE preservar subtipo, indexador e taxa e remunerar apenas o saldo restante pelo período posterior ao marco; não reaplicar sobre ele rendimentos anteriores ao resgate. |
| RES-04 | QUANDO houver vários aportes, ENTÃO o resgate DEVE afetar somente o montante consolidado, sem regra de escolha, proporcionalização ou consumo de aportes. |
| RES-05 | QUANDO registrar novo aporte, ENTÃO o sistema DEVE acrescentar ao montante seu valor corrigido desde a data informada, sem remunerar esse dinheiro antes dessa data e sem desfazer resgates anteriores. |

**Exemplo:** saldo atualizado de R$ 1.100,00; resgate de R$ 200,00 concluído em 21/10/2026; novo saldo de R$ 900,00. O próximo rendimento incide sobre R$ 900,00, somente pelo período posterior ao marco. Com fator posterior de 1,01, o saldo será R$ 909,00. Atualizar novamente a mesma referência não poderá aplicar o fator duas vezes.

**Exemplo de aporte:** após esse resgate, um aporte de R$ 100,00 na mesma referência eleva o saldo a R$ 1.000,00, não a R$ 1.200,00. Um aporte com data anterior acrescenta apenas seu próprio valor corrigido até a referência atual.

### P1 — Vender ações e FIIs

Como investidor, quero registrar a quantidade vendida para que a carteira represente somente a posição restante.

| ID | Critério de aceite |
|---|---|
| RES-06 | QUANDO registrar uma venda, ENTÃO o sistema DEVE solicitar quantidade e preço unitário efetivo, considerar automaticamente o instante da confirmação e reduzir a quantidade mantida, preservando o preço médio das unidades restantes. Preço e instante aparecem na confirmação, sem criar histórico persistente. |
| RES-07 | QUANDO concluir a venda, ENTÃO o valor retirado DEVE ser quantidade vendida × preço efetivo; o valor da posição restante DEVE continuar sendo quantidade restante × cotação atual. O preço efetivo da venda não substitui a cotação atual. |

**Exemplo:** posição de 100 unidades, preço médio R$ 10,00 e cotação R$ 12,00. Venda de 20 unidades a R$ 11,50: retirada de R$ 230,00; permanecem 80 unidades, preço médio R$ 10,00 e posição avaliada em R$ 960,00. O componente de investimentos diminui R$ 240,00 pela cotação atual; os R$ 230,00 não são adicionados a outro componente do patrimônio.

### P1 — Coerência e simplicidade das operações

| ID | Critério de aceite |
|---|---|
| RES-08 | QUANDO houver resgate/venda integral, ENTÃO o saldo/quantidade DEVE zerar, sem excluir automaticamente o cadastro. RF zerada não gera rendimento e o ativo pode voltar a receber aporte/posição pelo fluxo existente. |
| RES-09 | QUANDO concluir uma operação, ENTÃO carteira, categorias, KPIs, dashboard e patrimônio DEVE(M) refletir a mesma posição restante, inclusive após recarregar o app e executar atualizações manuais ou agendadas. |
| RES-10 | QUANDO retirar valor da carteira, ENTÃO o sistema NÃO DEVE criar receita, ajuste patrimonial, saldo de caixa ou transferência automática. Lucro/prejuízo exibido deve representar a posição remanescente, sem tratar retirada como prejuízo; apuração fiscal e relatório de lucro realizado ficam fora do escopo. |
| RES-11 | QUANDO o valor RF for inválido, não positivo ou superior ao saldo disponível, ou a quantidade vendida for inválida/não positiva/superior à posição ou seu preço não for positivo, ENTÃO o sistema DEVE bloquear a operação com mensagem explícita. |
| RES-12 | QUANDO cancelar antes da submissão ou repetir o clique de confirmação durante o processamento na mesma página, ENTÃO o sistema DEVE impedir submissão indevida/duplicada. Em falha ou timeout, informar o erro ou resultado incerto, sem sucesso aparente nem repetição automática. Não exigir proteção transacional contra escritores simultâneos; o risco residual foi aceito pelo usuário. |
| RES-21 | QUANDO for sexta-feira entre 23:30 inclusive e 23:40 exclusive, no fuso America/Sao_Paulo, ENTÃO o sistema DEVE exibir no topo da carteira um lembrete para evitar movimentações durante a atualização automática. O aviso DEVE aparecer/desaparecer com a página aberta, sem bloquear operações nem depender de consulta ao estado do Flow. |

Saldo disponível precisa estar atualizado para a conclusão: se não for possível obter uma referência confiável, informar o erro e não concluir com saldo fictício. Valores monetários usam precisão de centavos; quantidades respeitam a precisão já suportada pelas posições. A data usa a convenção de negócio do app, sem deslocamento indevido por conversão UTC.

### P1 — Sugerir redistribuição com resgates

Como investidor, quero enxergar de quais categorias retirar e em quais aplicar para aproximar a carteira das metas.

| ID | Critério de aceite |
|---|---|
| RES-13 | QUANDO simular com aporte novo A ≥ 0, ENTÃO o sistema DEVE calcular total projetado T = saldo atual da carteira + A e, para cada categoria, valor-meta = T × percentual-meta / 100. |
| RES-14 | QUANDO o valor atual superar o valor-meta, ENTÃO o sistema DEVE sugerir Resgatar a diferença; quando estiver abaixo, DEVE sugerir Aplicar a diferença. Mostrar categoria, ação, valor, percentual atual e percentual projetado. |
| RES-15 | QUANDO calcular uma simulação válida, ENTÃO a soma dos aportes sugeridos DEVE equivaler ao aporte novo mais os resgates sugeridos, com ajuste explícito de arredondamento em centavos. Nenhum resgate sugerido pode exceder o saldo de sua categoria. |
| RES-16 | QUANDO simular sem aporte novo, ENTÃO o sistema DEVE permitir redistribuir apenas o dinheiro sugerido para resgate. A simulação NÃO DEVE persistir operações; o usuário escolhe os ativos e registra resgates/vendas e aportes separadamente. |
| RES-17 | QUANDO o valor de entrada for inválido/negativo, as metas não somarem 100% ou houver saldo sem categoria impedindo a distribuição completa, ENTÃO o sistema DEVE explicar a pendência e não apresentar um plano aparentemente completo. Se o total projetado for zero, explicar a ausência de saldo; se já estiver alinhado, indicar que não há movimentação necessária. |

**Exemplo sem aporte:** carteira de R$ 10.000,00; categorias A/B com R$ 7.000,00/R$ 3.000,00 e metas 50%/50%. Sugerir resgatar R$ 2.000,00 de A e aplicar R$ 2.000,00 em B; projeção 50%/50%.

**Exemplo com aporte:** mesma carteira e aporte novo de R$ 1.000,00. Total projetado R$ 11.000,00; sugerir resgatar R$ 1.500,00 de A e aplicar R$ 2.500,00 em B.

O total projetado permanece constante dentro da simulação porque os resgates são considerados reaplicados. Na execução manual, o patrimônio diminui ao registrar a retirada e volta a refletir os investimentos quando o usuário registrar os novos aportes.

### P1 — Remover schema obsoleto preservando registros

| ID | Critério de aceite |
|---|---|
| RES-18 | QUANDO implementar a simplificação, ENTÃO NÃO executar limpeza de registros. Preservar ativos, aportes, posições, categorias, metas e dados dos demais módulos. A tabela da fila antiga só pode ser removida se estiver vazia e sem dependências. |
| RES-19 | ANTES de excluir dados ou colunas, o executor DEVE conferir ambiente, relacionamentos, dependências e conjunto de registros; coordenar as automações para que não escrevam durante a alteração. Remover dependências antes das colunas, sem excluir campos obrigatórios/de sistema nem confiar apenas na ausência de uso no frontend. |
| RES-20 | QUANDO concluir a simplificação, ENTÃO banco, fluxos, schemas, models/services, consultas e documentação DEVE(M) estar coerentes, sem leitura/escrita de campos removidos, execução de solicitações antigas ou dupla fonte de saldo RF. Falha de dependência deve ser informada, não ocultada. |

## Análise das tabelas e integrações existentes

Inventário inicial somente leitura realizado em 21/10/2026. As contagens abaixo são históricas, não uma lista fixa para exclusão. Na execução revisada, não havia ativos RF nem registros na fila antiga; o agente não realizou limpeza de registros.

| Tabela lógica | Estado observado | Diretriz |
|---|---|---|
| `cr6ca_asset` | 4 registros; cadastro/condições RF usados pelo app; campos adicionais de saldo consolidado não consumidos pelo frontend atual | Preservar cadastro, classificação, categoria e condições RF; definir uma única fonte do montante e sua data-base antes de remover campos. |
| `cr6ca_rf_contribution` | 1 registro; app e Flow de RF calculam valores por aporte | Aportes continuam servindo para entradas datadas. Não continuar somando seu histórico bruto como saldo vigente depois de resgates. Adequar o cálculo manual e agendado juntos. |
| `cr6ca_position` | 0 registros; estrutura usada por ações/FIIs e pelo Flow de cotações | Preservar vínculo, quantidade, preço médio, cotação e variações. `cr6ca_notes` é usado pelo formulário de posição e não é lixo de schema. |
| `cr6ca_alloc_category` | Nome, cor e percentual-meta usados pela carteira | Preservar tabela e registros integralmente. |
| `cr6ca_portfolio_request` | 9 registros no inventário inicial; zero no inventário de execução revisado | Não limpar solicitações. Remover a fila somente vazia e sem dependências; não adotar seu mecanismo nesta melhoria. |

### Colunas a revisar

| Local | Campos | Conclusão nesta fase |
|---|---|---|
| Ativo | `cr6ca_target_allocation` | Candidato à remoção: meta por ativo foi substituída por `cr6ca_target_pct` da categoria; ainda aparece nos artefatos gerados. |
| Ativo | `cr6ca_balance_mode` | Não consumido pelo frontend, mas **usado no filtro do Flow RF ativo**. Só remover depois de adaptar esse Flow e eliminar o modelo duplo. |
| Ativo | `cr6ca_balance_revision`, `cr6ca_rf_valuation_status` | Sem consumo encontrado no código local ou nos dois Flows da carteira inspecionados. Candidatos a descarte, sujeitos à verificação de dependências Dataverse. |
| Ativo | `cr6ca_rf_rate_reference` | Campo existente a reutilizar como cursor ISO da última observação IPCA aplicada ao saldo consolidado; manter no schema e adaptar o Flow antes do corte. |
| Ativo | `cr6ca_rf_balance`, `cr6ca_rf_balance_date`, `cr6ca_rf_remaining_cost` | Sem consumo pelo frontend atual, mas saldo/data-base/custo remanescente podem atender à solução simples. Não excluir para recriar equivalentes; decidir no design. |
| Solicitação | Campos da tabela `cr6ca_portfolio_request` | Não remover coluna por coluna sem decidir o destino da fila. Se ficar sem uso e não houver dependências, remover a estrutura obsoleta em conjunto. |
| Demais tabelas | Campos de negócio usados e campos de sistema/moeda | Preservar; não há coluna adicional comprovadamente descartável nessas tabelas nesta análise. |

**Limite da evidência:** foram inspecionados o código local, metadados das cinco tabelas e definições dos dois Flows da carteira. Dependências completas de soluções, plugins e outros consumidores do ambiente precisam ser verificadas na implementação antes da exclusão física.

### Superfícies que precisam permanecer coerentes

- [Carteira](../../../PersonalApp/src/pages/PortfolioPage.tsx), [lista de ativos](../../../PersonalApp/src/components/portfolio/CategoryAssetList.tsx) e formulários existentes.
- [Cálculos da carteira](../../../PersonalApp/src/lib/portfolio-helpers.ts) e [atualização manual](../../../PersonalApp/src/lib/quotes-service.ts).
- [Redistribuição](../../../PersonalApp/src/components/portfolio/RedistributionModal.tsx).
- [Dashboard](../../../PersonalApp/src/pages/DashboardPage.tsx), [snapshot](../../../PersonalApp/src/hooks/useDashboardSnapshot.ts), [patrimônio](../../../PersonalApp/src/pages/AccumulatedWealthPage.tsx) e [cálculos patrimoniais](../../../PersonalApp/src/lib/accumulated-wealth-helpers.ts).
- Flow RF `48866893-25eb-fa61-017c-a289868aaa9b`: atualizado para saldo/data-base consolidados e cursor IPCA; sem processamento de aportes ou filtro de modo antigo.
- Flow de cotações `d235e5a4-2b32-b548-4570-00913241e307`: deve continuar atualizando preços sem modificar/restaurar quantidades vendidas.

## Direção para o design, sem ampliar o escopo

Reaproveitar o cadastro, categorias, posições, formulários e infraestrutura de atualização. Manter um único saldo RF com referência temporal coerente; aportes entram nesse montante e resgates saem dele. Não criar escolha de lotes, motor de ordens, fila de comandos ou migração de saldos descartados.

A preservação do lucro/prejuízo da posição RF remanescente precisa ser definida no design, em nível consolidado, sem ratear operações entre aportes. Uma retirada não pode aparecer como perda nem apagar o rendimento do saldo restante.

## Fora do escopo

- Ordens reais em bancos/corretoras, liquidação pendente, agendamento e data retroativa de resgate.
- Escolha de lotes, FIFO, tributação, taxas de negociação e apuração fiscal.
- Redistribuição automática ou indicação de ativos específicos.
- Caixa compensatório, integração com receitas ou preservação automática do patrimônio resgatado.
- Histórico contábil completo, edição/estorno de resgates e migração dos ativos da tentativa falha.
- Reformulação visual geral e mudanças nas fórmulas econômicas dos indexadores além do necessário para respeitar saldo e período.

## Validação e rastreabilidade

Os exemplos e critérios RES-01 a RES-21 são critérios de aceite para validação funcional pelos usuários, não resultados já verificados.

| Requisitos | Entrega | Estado |
|---|---|---|
| RES-01 a RES-05 | RF por montante e rendimento após resgate | Especificado |
| RES-06 e RES-07 | Venda de ações/FIIs | Especificado |
| RES-08 a RES-12 | Coerência, integrações e erros | Especificado |
| RES-13 a RES-17 | Redistribuição com resgates | Especificado |
| RES-18 a RES-20 | Limpeza pontual e schema coerente | Especificado |
| RES-21 | Lembrete da atualização semanal | Especificado |

**Cobertura:** 21 requisitos mapeados em [tasks](tasks.md); implementação e verificações técnicas registradas nas tasks. A tabela acima expressa o escopo especificado, não o aceite funcional.

Na futura etapa de tasks, não incluir criação/execução de testes automatizados nem rodada de UAT conduzida pelo agente. Build/type-check e conferência de dependências/schema são verificações técnicas da implementação, não substituem o aceite dos usuários. Não executar testes nem limpar dados nesta etapa documental.
