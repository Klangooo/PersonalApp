# FinControl

**Vision:** App pessoal de controle financeiro para consolidar despesas, receitas, orçamento, carteira e metas em uma única interface prática.

**For:** Uso pessoal (single-user)

**Current focus:** Operação diária completa no Power Apps Code App com Dataverse como fonte única de dados.

## Goals

- Visibilidade mensal real de entradas, saídas e saldo
- Controle de orçamento por categoria com acompanhamento de consumo
- Gestão de carteira e acompanhamento de evolução patrimonial
- Progresso de metas financeiras com atualização contínua
- Redução de trabalho manual com automações de lançamento

## Tech Stack

**Core:**

- Framework: React 19 + TypeScript 5.9
- Build: Vite 7
- Platform: Power Apps Code App
- Database: Dataverse

**UI e dados:**

- Shadcn/ui + Tailwind para interface
- Serviços/modelos gerados via `@microsoft/power-apps`
- Charts com `chart.js` + `react-chartjs-2`

## Estado Atual (implementado)

- Dashboard consolidado com KPIs, gráficos por categoria/mês e top 5 despesas
- Módulo de despesas com CRUD, filtros, importação CSV e automações:
  - criação em série para despesas fixas
  - criação de todas as parcelas para despesas parceladas
  - propagação de edição para ocorrências futuras
  - exclusão com opção de remover somente uma ou futuras
- Módulo de receitas com CRUD, filtros e lançamento rápido de salário do mês
- Módulo de orçamento mensal com total permitido, gasto, restante e alocação por categoria
- Módulo de carteira com gestão de ativos/posições, KPIs de lucro/prejuízo e alocação por tipo
- Módulo de metas com CRUD, status e aporte incremental
- Módulo de templates de despesa com CRUD e aplicação manual de template
- Configurações com:
  - gestão de categorias (despesa/receita)
  - preferências (salário padrão e dia do salário)
  - carga inicial de categorias padrão

## Out of Scope (por enquanto)

- Integração automática com bancos/corretoras
- Rebalanceamento automático de carteira
- Projeções e simulações financeiras
- Notificações/alertas
- Relatórios exportáveis
- Multi-usuário / compartilhamento

## Constraints

- Timeline: evolução contínua, sem deadline rígida
- Technical: execução dentro do ecossistema Power Platform (Code App + Dataverse)
- Resources: desenvolvedor solo
