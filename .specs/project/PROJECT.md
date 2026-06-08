# FinControl

**Vision:** App pessoal de controle financeiro que centraliza gastos, receitas, investimentos e metas em uma interface moderna e automatizada, eliminando a falta de visibilidade sobre onde o dinheiro está indo e se os investimentos estão rendendo.

**For:** Uso pessoal (único usuário)

**Solves:** Ausência total de controle sobre despesas, sem visibilidade de categorização de gastos e sem acompanhamento real de retorno de investimentos.

## Goals

- Saber exatamente quanto posso gastar por mês após despesas fixas e investimentos
- Visualizar de forma clara onde estou gastando mais (por categoria/período)
- Acompanhar se meus investimentos estão dando retorno real
- Avançar em metas financeiras concretas (viagens, compras, reserva de emergência)
- Minimizar entrada manual de dados com automações

## Tech Stack

**Core:**

- Framework: React 19 + TypeScript 5.9
- Build: Vite 7
- Platform: Power Apps Code App
- Database: Dataverse

**Key dependencies:**

- @microsoft/power-apps (SDK)
- @microsoft/power-apps-vite (build plugin)
- Biblioteca de UI (a definir — Fluent UI recomendado para Power Platform)

## Scope

**v1 includes:**

- Cadastro de despesas fixas e variáveis com categorização
- Registro de receitas (salário, proventos de investimentos)
- Dashboard de gastos por categoria e por mês
- Orçamento mensal (quanto posso gastar)
- Carteira de investimentos (ativos, valores atuais, % alocação)
- Metas financeiras (viagens, compras, reserva de emergência) com progresso
- Automatizações para facilitar entrada de dados (despesas recorrentes, duplicação, etc.)

**Explicitly out of scope:**

- Integração automática com bancos/corretoras
- Sugestão de rebalanceamento de carteira
- Projeções e simulações
- Notificações/alertas
- Relatórios exportáveis
- Multi-usuário / compartilhamento

## Constraints

- Timeline: Sem prazo fixo — desenvolvimento no tempo livre
- Technical: Deve rodar como Power Apps Code App no Power Platform
- Resources: Desenvolvedor solo
