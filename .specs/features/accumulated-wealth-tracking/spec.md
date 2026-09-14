# Patrimônio Acumulado Automatizado — Specification

**Created:** 2026-08-25  
**Status:** Ready for Design

---

## Problem Statement

Hoje o app possui dados de investimentos, receitas/recebíveis e despesas em módulos separados, mas não existe uma visão única e objetiva para responder "quanto dinheiro eu tenho acumulado agora". Isso gera esforço manual para consolidar fontes diferentes e dificulta entender rapidamente de onde vem o total.

Esta feature cria uma nova aba de Patrimônio Acumulado com cálculo automático e visão por origem, permitindo também ajustes manuais (entrada/saída) para cobrir valores que ainda não estejam automatizados.

## Goals

- [ ] Exibir um Total Acumulado único, atualizado automaticamente a partir das fontes financeiras existentes
- [ ] Permitir ajustes manuais de entrada e saída com histórico editável/excluível
- [ ] Mostrar claramente a composição do total por origem para facilitar leitura rápida
- [ ] Reduzir retrabalho manual de consolidação entre módulos

## Out of Scope

| Feature | Reason |
|---|---|
| Integrações automáticas com bancos/corretoras no MVP | Exige integrações externas fora do ciclo atual |
| Classificação por conta/instituição/ativo detalhado na nova aba | MVP prioriza quebra por origem consolidada |
| Regras automáticas especiais de lançamento de salário | Salário conta apenas quando já estiver lançado em Receitas |
| Projeções futuras de patrimônio | Escopo atual é visão acumulada atual, não simulação |

---

## User Stories

### P1: Visualizar total acumulado com quebra por origem ⭐ MVP

**User Story**: Como usuário, eu quero abrir uma aba dedicada de patrimônio acumulado e ver imediatamente o total e sua composição por origem, para entender quanto tenho e de onde vem esse valor.

**Why P1**: Entrega o valor central da feature com leitura rápida e acionável.

**Acceptance Criteria**:

1. WHEN usuário abrir a aba de Patrimônio Acumulado THEN sistema SHALL exibir o Total Acumulado consolidado
2. WHEN a aba carregar THEN sistema SHALL exibir os cards de resumo de topo com: Investimentos, Metas e Receitas/Recebíveis Confirmados (removendo indicadores de topo de entradas/saídas manuais)
3. WHEN a tabela carregar THEN sistema SHALL listar de forma consolidada os Investimentos (somente leitura), as Metas (somente leitura) e os Ajustes Manuais
4. WHEN não existir dado em alguma origem THEN sistema SHALL exibir valor zero nessa origem sem ocultar a estrutura de composição
5. WHEN o total acumulado for negativo THEN sistema SHALL exibir o valor negativo de forma explícita (sem truncar para zero)

**Independent Test**: Abrir a nova aba com dados reais em pelo menos duas origens e validar total consolidado + cards de composição e listagem.

---

### P1: Registrar e manter ajustes manuais de entrada/saída ⭐ MVP

**User Story**: Como usuário, eu quero adicionar entradas e saídas manuais na própria aba para corrigir o total acumulado com valores fora das automações, podendo editar ou remover depois.

**Why P1**: Garante controle total no curto prazo enquanto a automação ainda não cobre 100% dos cenários.

**Acceptance Criteria**:

1. WHEN usuário criar ajuste manual THEN sistema SHALL exigir tipo (entrada/saída), valor positivo, data e descrição mínima
2. WHEN ajuste manual for do tipo entrada THEN sistema SHALL somar o valor ao total acumulado
3. WHEN ajuste manual for do tipo saída THEN sistema SHALL subtrair o valor do total acumulado
4. WHEN usuário editar ou excluir ajuste manual THEN sistema SHALL recalcular imediatamente total e composição
5. WHEN ajuste manual for salvo THEN sistema SHALL tratá-lo como evento permanente no histórico até eventual edição/exclusão

**Independent Test**: Criar uma entrada manual, criar uma saída manual, editar uma delas e excluir a outra; validar recálculo correto em cada ação.

---

### P1: Calcular automaticamente o total acumulado com regra financeira definida ⭐ MVP

**User Story**: Como usuário, eu quero que o total acumulado seja calculado automaticamente com base em investimentos, receitas e despesas, sem duplicar os valores reservados para metas, para não depender de consolidação manual.

**Why P1**: É a regra contábil principal da feature e a base para automação contínua.

**Acceptance Criteria**:

1. WHEN sistema calcular o Total Acumulado THEN SHALL usar a fórmula:  
   `Total Acumulado = Investimentos + Entradas Manuais + Receitas/Recebíveis Confirmados - Despesas Efetivamente Pagas - Saídas Manuais`
2. WHEN sistema compor "Metas" THEN SHALL somar o saldo atual (`cr6ca_current_amount`) das metas ativas (`statecode eq 0`) apenas para visualização, sem adicioná-lo ao Total Acumulado ou à evolução mensal, pois esse dinheiro já está representado em Investimentos
3. WHEN sistema compor "Receitas/Recebíveis Confirmados" THEN SHALL evitar duplicidade entre receita realizada e parcela confirmada de "A Receber", contando apenas uma vez via receita realizada vinculada
4. WHEN sistema apurar despesas para abatimento THEN SHALL considerar o ciclo de fatura padrão `26 do mês anterior até 25 do mês atual`
5. WHEN sistema apurar receitas para composição do período atual THEN SHALL considerar `01 até o último dia do mês calendário atual`
6. WHEN sistema apurar fontes transacionais (receitas, recebíveis confirmados, despesas e ajustes manuais) THEN SHALL desconsiderar lançamentos com data anterior a `2026-07-26` (corte inicial do MVP)
7. WHEN alguma fonte estiver indisponível no momento da consulta THEN sistema SHALL exibir erro explícito de carregamento da origem afetada (sem mascarar falha com sucesso silencioso)

**Independent Test**: Validar cálculo com massa de dados controlada onde receitas do mês (01..fim), metas ativas e despesas do ciclo (26..25) sejam conhecidas e comparar resultado esperado x exibido.

---

### P1: Visualizar gráfico de evolução mensal do patrimônio ⭐ MVP

**User Story**: Como usuário, eu quero visualizar um gráfico de linha mostrando a evolução do meu patrimônio mês a mês desde o início do período considerado, para acompanhar meu progresso financeiro no tempo.

**Why P1**: Facilita a análise de tendência e histórico do patrimônio acumulado.

**Acceptance Criteria**:

1. WHEN usuário abrir a aba de Patrimônio Acumulado THEN sistema SHALL exibir um gráfico de linha com os pontos mês a mês a partir do corte inicial (agosto/2026) até o mês de referência atual
2. WHEN o usuário passar o cursor sobre os pontos do gráfico THEN sistema SHALL exibir tooltip com o valor monetário formatado (R$)
3. WHEN houver alteração em qualquer lançamento ou investimento THEN o gráfico de evolução SHALL recalcular os valores mensais correspondentes
4. WHEN houver alteração apenas no saldo de uma meta THEN o gráfico SHALL manter o patrimônio inalterado para evitar dupla contagem do valor já investido

**Independent Test**: Validar que o gráfico renderiza pontos mensais contínuos com valores consolidados corretos por mês.

---

### P2: Atualização contínua da aba após eventos financeiros

**User Story**: Como usuário, eu quero que o total acumulado reflita automaticamente novos eventos (receita lançada, recebível confirmado, despesa registrada e ajuste manual), para manter a visão sempre atual sem retrabalho.

**Why P2**: Aumenta confiabilidade operacional e reduz necessidade de conferência manual.

**Acceptance Criteria**:

1. WHEN novo lançamento de receita elegível for persistido THEN sistema SHALL refletir o novo valor no total acumulado
2. WHEN parcela de "A Receber" for confirmada e gerar receita realizada THEN sistema SHALL refletir impacto único no total acumulado
3. WHEN nova despesa entrar no intervalo válido do ciclo THEN sistema SHALL reduzir o total acumulado conforme regra vigente
4. WHEN ajuste manual for criado/editado/excluído THEN sistema SHALL atualizar total e composição sem exigir ação adicional do usuário

**Independent Test**: Executar um evento de cada origem e validar atualização do total após refresh da aba.

---

## Edge Cases

- WHEN receitas do mês atual forem zero e despesas do ciclo forem maiores que zero THEN sistema SHALL exibir total acumulado com abatimento correto, mesmo negativo
- WHEN houver parcela confirmada de "A Receber" sem vínculo válido para receita realizada THEN sistema SHALL sinalizar inconsistência e não duplicar valor no total
- WHEN usuário tentar salvar ajuste manual com valor zero THEN sistema SHALL bloquear com validação explícita
- WHEN mês virar (troca de competência) THEN sistema SHALL recalcular automaticamente as janelas de receitas (01..fim) e despesas (26..25)
- WHEN existir lançamento transacional anterior ao corte inicial (`2026-07-26`) THEN sistema SHALL ignorar esse lançamento no cálculo do total acumulado
- WHEN todos os dados de origem estiverem vazios THEN sistema SHALL exibir total zero e composição zerada

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
|---|---|---|---|
| ACC-01 | P1: Exibir Total Acumulado consolidado | Execute | Implementing |
| ACC-02 | P1: Exibir composição por origem (4 blocos mínimos) | Execute | Implementing |
| ACC-03 | P1: Permitir ajustes manuais de entrada | Execute | Implementing |
| ACC-04 | P1: Permitir ajustes manuais de saída | Execute | Implementing |
| ACC-05 | P1: Permitir editar/excluir ajuste manual com recálculo | Execute | Implementing |
| ACC-06 | P1: Aplicar fórmula oficial do total acumulado | Execute | Implementing |
| ACC-07 | P1: Aplicar janela de receitas (01..fim do mês atual) | Execute | Implementing |
| ACC-08 | P1: Aplicar janela de despesas (26..25) | Execute | Implementing |
| ACC-09 | P1: Evitar duplicidade entre A Receber confirmado e receita realizada | Execute | Implementing |
| ACC-10 | P1: Aplicar corte inicial de dados transacionais em 2026-07-26 | Execute | Implementing |
| ACC-11 | P2: Atualizar total automaticamente após novos eventos financeiros | Execute | Implementing |

**Coverage:** 11 total, 11 mapped to tasks, 0 unmapped ✅

---

## Success Criteria

- [ ] Usuário consegue identificar o total acumulado atual em até 10 segundos ao abrir a aba
- [ ] Usuário consegue explicar a composição do total usando apenas os blocos de origem exibidos
- [ ] Ajustes manuais de entrada/saída impactam o total de forma imediata e previsível
- [ ] Não há contagem dupla entre recebíveis confirmados e receitas realizadas
