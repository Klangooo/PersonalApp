# Roadmap — FinControl

## v1 — Controle Básico Completo

> Ter visibilidade total de gastos, receitas, investimentos e progresso de metas.

### Features

| ID | Feature | Complexidade | Status |
|----|---------|-------------|--------|
| F1 | Modelo de dados (Dataverse) | Medium | Pending |
| F2 | Cadastro e gestão de despesas | Medium | Pending |
| F3 | Cadastro e gestão de receitas | Small | Pending |
| F4 | Dashboard de gastos (categorias/mês) | Large | Pending |
| F5 | Orçamento mensal | Medium | Pending |
| F6 | Carteira de investimentos | Medium | Pending |
| F7 | Metas financeiras | Medium | Pending |
| F8 | Automatizações (recorrências, atalhos) | Medium | Pending |
| F9 | UI/UX base (navegação, layout, tema) | Large | Pending |

### Dependency Order

```
F1 (dados) → F9 (UI base) → F2, F3, F5, F6, F7 (features) → F4 (dashboard) → F8 (automações)
```

---

## v2 — Inteligência e Importação

| ID | Feature | Status |
|----|---------|--------|
| F10 | Sugestão de rebalanceamento de carteira | Planned |
| F11 | Integração com bancos/corretoras | Planned |
| F12 | Projeções e simulações | Planned |

---

## Subprojeto — ToDoApp (React Native + Expo)

## v1 — Núcleo Produtivo

> Captura rápida de tarefas e execução diária com lembretes confiáveis.

### Áreas / Features

| ID | Área | Complexidade | Status |
|----|------|--------------|--------|
| TDA-F1 | UI base (layout mobile, tema, navegação principal) | Large | In Specify |
| TDA-F2 | To-do básico (criar, editar, concluir, excluir) | Medium | In Specify |
| TDA-F3 | Agenda e horário (hoje + futuro) | Medium | In Specify |
| TDA-F4 | Notificações locais agendadas | Medium | In Specify |
| TDA-F5 | Persistência local offline-first | Medium | Backlog |
| TDA-F6 | Filtros básicos (Hoje, Próximas, Concluídas) | Small | Backlog |
| TDA-F7 | UX de captura rápida (atalhos + fluxo em 1 toque) | Medium | Backlog |

### Dependency Order

```
TDA-F1 (UI base) → TDA-F2 (CRUD) → TDA-F3 (agenda) → TDA-F4 (notificações)
                              ↘ TDA-F5 (persistência) ↗
Depois: TDA-F6 + TDA-F7
```

## v2 — Organização e Inteligência

| ID | Área | Status |
|----|------|--------|
| TDA-F8 | Prioridades, tags e categorias | Planned |
| TDA-F9 | Tarefas recorrentes | Planned |
| TDA-F10 | Busca global e filtros avançados | Planned |
| TDA-F11 | Estatísticas de produtividade | Planned |
| TDA-F12 | Sincronização em nuvem / multi-dispositivo | Planned |
