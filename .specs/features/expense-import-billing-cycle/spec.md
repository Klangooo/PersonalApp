# Ajustes de Importação e Competência de Despesas — Specification

> Atualização em 2026-10-30: EXP-CYCLE-03 e EXP-CYCLE-04, bem como a orientação de ordenação por ocorrência/mês da fatura, são substituídos por [Despesas por mês-calendário](../expense-calendar-month/spec.md). A nova regra mantém a data original nas parceladas e ordena a lista pela data exibida decrescente. Implementação e validação local concluídas, sem deploy; o restante deste documento permanece como registro histórico.

## Problem Statement

O fluxo de despesas ainda apresenta inconsistências em importação CSV, detecção de duplicidade, competência mensal e exibição de data em despesas parceladas.

## Goals

- [ ] Detectar duplicidade na importação CSV por **mesma data + mesmo valor**
- [ ] Corrigir competência mensal de despesas para ciclo **26..25**
- [ ] Garantir exibição da **data original da compra** em despesas parceladas
- [ ] Modernizar os seletores de data/mês no app

## User Decisions (gray areas resolvidas)

- Duplicidade: `mesmo valor + mesma data`
- Parceladas: manter ordenação por mês da fatura, exibindo data original da compra
- Escopo visual: aplicar novo padrão de seletor em todo o app
- Padrão visual: seletor nativo do sistema com UI mais moderna

## Requirements

| ID | Requirement |
|---|---|
| EXP-CYCLE-01 | Ao importar CSV, o sistema deve marcar possíveis duplicatas quando existir registro ativo com a mesma data e mesmo valor. |
| EXP-CYCLE-02 | A validação de duplicatas deve cobrir linhas simples e linhas parceladas geradas em múltiplas ocorrências. |
| EXP-CYCLE-03 | O mês de despesas deve usar competência 26..25 (dia 25 permanece no mês corrente; dia 26 passa para o mês seguinte). |
| EXP-CYCLE-04 | Filtros e agregações de despesas devem respeitar a mesma regra de competência 26..25. |
| EXP-CYCLE-05 | Para despesas parceladas, a data exibida na tabela deve refletir a data original da compra. |
| EXP-CYCLE-06 | O app deve usar um componente de entrada de data/mês mais moderno e consistente, mantendo seletor nativo. |
