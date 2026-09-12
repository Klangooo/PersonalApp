# Patrimônio Acumulado Automatizado — Context

**Gathered:** 2026-08-25  
**Spec:** `.specs/features/accumulated-wealth-tracking/spec.md`  
**Status:** Ready for design

---

## Feature Boundary

Criar uma nova aba de Patrimônio Acumulado para exibir o total consolidado de dinheiro do usuário com composição por origem e permitir ajustes manuais, evoluindo para máxima automação sem integrações externas no MVP.

---

## Implementation Decisions

### Fórmula oficial do Total Acumulado

- Regra confirmada:
  - `Total Acumulado = Investimentos + Entradas Manuais + Receitas/Recebíveis Confirmados - Despesas Efetivamente Pagas - Saídas Manuais`
- Ajustes manuais devem ser permanentes no histórico até edição/exclusão.

### Regra temporal de apuração

- Receitas consideradas no período atual:
  - mês calendário atual (`01..último dia do mês`)
- Despesas consideradas para abatimento:
  - ciclo de fatura padrão (`26 do mês anterior..25 do mês atual`)
- Corte inicial de histórico no MVP:
  - desconsiderar lançamentos transacionais com data anterior a `2026-07-26` (janela de referência inicial: despesas de `26/07..25/08`)
- Escopo do corte:
  - aplica em receitas, recebíveis confirmados, despesas e ajustes manuais
  - **não** aplica em investimentos, que seguem valor atual da carteira

### Fontes automáticas no MVP

- Considerar automaticamente:
  - receitas já lançadas
  - parcelas confirmadas de "A Receber"
  - valor atual dos investimentos
- Salário não terá regra automática especial:
  - só entra quando já estiver lançado em Receitas.

### Tratamento de duplicidade entre Receitas e A Receber

- Evitar dupla contagem obrigatoriamente.
- Parcela confirmada de "A Receber" deve contar apenas uma vez, via receita realizada vinculada.

### Visualização mínima obrigatória

- Nova aba deve exibir:
  - Total Acumulado
  - Quebra por origem com os blocos:
    - Investimentos
    - Receitas/Recebíveis confirmados
    - Ajustes manuais de entrada
    - Ajustes manuais de saída

### Redução manual do montante

- Forma principal no MVP:
  - criar ajuste manual do tipo saída (valor negativo no efeito do total), com possibilidade de editar/excluir depois.

### Agent's Discretion

- Definir melhor hierarquia visual dos cards e tabela/lista de ajustes na aba.
- Definir se a composição por origem terá comparação visual adicional (ex.: barras) desde que não altere a regra de cálculo.

---

## Specific References

- O usuário quer "visualizar facilmente quanto e onde está meu dinheiro da forma mais automatizada possível".
- Exemplo de regra temporal dado pelo usuário:
  - despesas de 26/08 a 25/09 reduzindo as entradas de 01/09 a 30/09.
- Regra de partida do histórico:
  - não contabilizar inserções anteriores ao ciclo iniciado em 26/07.

---

## Deferred Ideas

- Automação 100% via integrações bancárias/corretoras (sem lançamentos manuais)
- Quebra por conta/instituição com granularidade completa na mesma aba
- Projeções de patrimônio futuro com cenários
