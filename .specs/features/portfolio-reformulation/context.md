# Portfolio Reformulation — Context

**Gathered:** 2026-08-12
**Spec:** `.specs/features/portfolio-reformulation/spec.md`
**Status:** Ready for Design

---

## Feature Boundary

Reformulação completa do módulo de Carteira de Investimentos: suporte a ações, FIIs e renda fixa com múltiplos aportes, atualização automática de preços via Power Automate + brapi.dev + BCB, sistema de categorias de alocação personalizadas com metas percentuais, e sugestão de redistribuição de aportes dado um valor disponível.

---

## Implementation Decisions

### Atualização de Preços

- **Mecanismo:** Power Automate Flow agendado — o app apenas lê dados do Dataverse, nunca chama API externa diretamente
- **API de cotações:** brapi.dev (`/api/quote/{tickers}`) para ações e FIIs listados na B3
- **Frequência:** Uma vez por dia às 18h (após fechamento do mercado B3)
- **Dados coletados por ativo:** preço atual + variação absoluta do dia (R$) + variação percentual do dia (%)
- **Tratamento de erro:** erros por ticker individual não travam o Flow; são logados e o processo continua
- **Cobertura do Flow:** apenas Ação e FII — Renda Fixa tem lógica separada
- **Renda Fixa:** calculada com a API do Banco Central (BCB SGS) para obter a taxa acumulada desde a data do aporte

### Tipos de Ativo e Renda Fixa

- **Tipos de topo mantidos:** Ação, FII, Renda Fixa, Cripto, Caixa (enum existente preservado)
- **Sub-tipos de Renda Fixa:** Caixinha, Tesouro Direto, CDB, LCI, LCA, Outro
- **Indexadores suportados:** CDI, SELIC, IPCA, Taxa Fixa
- **Taxa:** campo numérico decimal (ex: `115` = 115% CDI; `12.5` = 12,5% a.a. pré-fixado)
- **Modelo de posição RF:** múltiplos aportes com data individual, cada um calculado independentemente; exibição consolidada na UI
- **Fallback BCB:** se API indisponível, usa a última taxa salva no Dataverse e indica a data de referência

### Categorias de Alocação

- **Natureza:** categorias personalizadas criadas pelo usuário (não são os tipos de ativo)
- **CRUD:** criar, editar, excluir (bloqueio de exclusão se houver ativos vinculados)
- **Atribuição:** cada ativo pertence a exatamente uma categoria de alocação
- **Cor:** campo opcional — gerada automaticamente se não informada
- **Acesso:** via Configurações (P1) e modal inline na página de Carteira (P3)
- **Categorias iniciais (exemplos para seed):** "FIIs", "Ações" — usuário pode criar outras livremente

### Metas de Alocação

- **Nível:** por categoria de alocação (não mais por ativo individual)
- **Campo removido:** `cr6ca_target_allocation` da entidade `cr6ca_assets`
- **Validação:** a soma das metas de todas as categorias DEVE ser exatamente 100% para salvar
- **Indicador visual:** categorias acima da meta em cor/destaque diferente das abaixo da meta

### Sugestão de Redistribuição

- **Direção:** apenas compras/aportes — sem sugestão de venda
- **Input do usuário:** valor em R$ disponível para investir
- **Cálculo:** distribuição proporcional do valor disponível entre as categorias que estão abaixo da meta (proporcional ao desvio de cada uma)
- **Output:** valor sugerido em R$ por categoria + % atual → % projetada após aporte
- **Comportamento:** totalmente consultivo — não gera nenhuma operação no sistema
- **Caso especial:** se nenhuma categoria está abaixo da meta → mensagem "Carteira alinhada"

### UI e Navegação

- **Layout principal:** visão por categoria com ativos aninhados (sem abas Ativos/Posições)
- **Estrutura da página:**
  1. KPIs (Total Investido, Valor Atual, Lucro/Perda R$, Lucro/Perda %)
  2. Card de alocação: gráfico de pizza duplo (atual × meta) + desvios por categoria + botão "Sugerir Redistribuição"
  3. Lista de categorias expansíveis com ativos aninhados
- **Indicador de preço desatualizado:** ativo sem atualização há mais de 2 dias exibe ícone/cor de aviso

---

## Specific References

- **brapi.dev**: endpoint `/api/quote/{tickers}` com múltiplos tickers separados por vírgula
- **BCB SGS API**: para obtenção de taxas acumuladas (CDI, SELIC, IPCA) — `https://api.bcb.gov.br/dados/serie/bcdata.sgs.{codigo}/dados`
- **Taxas CDI/SELIC/IPCA no BCB SGS**: códigos 12 (CDI diário), 11 (SELIC diária), 433 (IPCA mensal)
- **Comportamento da Caixinha Nubank**: rende X% do CDI — cadastrado como RF > Caixinha > CDI > 100 (ou 115, 105 etc.)
- **Comportamento do Tesouro Direto SELIC**: rende SELIC + spread — cadastrado como RF > Tesouro Direto > SELIC > taxa informada

---

## Deferred Ideas

- **Sugestão de qual ativo comprar dentro da categoria**: interessante como evolução da sugestão de redistribuição, mas fora deste escopo
- **Cenário com venda na redistribuição**: mencionado implicitamente; decidiu-se começar apenas com aportes
- **Gráfico histórico de evolução patrimonial**: surgiu durante discussão de lucro/perda; fica para próximo ciclo
- **Alerta quando ativo está muito desviado da meta**: mencionado como potencial notificação; depende de F-Notificações
- **Suporte a cripto com cotação automática**: cotações crypto têm APIs próprias (CoinGecko etc.); escopo separado
