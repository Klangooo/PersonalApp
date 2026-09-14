# Roadmap — FinControl

## v1 — Controle Básico Completo

> Ter visibilidade total de gastos, receitas, investimentos e progresso de metas.

### Features

| ID | Feature | Complexidade | Status |
|----|---------|-------------|--------|
| F1 | Modelo de dados Dataverse + serviços gerados | Medium | Done |
| F2 | Cadastro e gestão de despesas | Medium | Done |
| F3 | Cadastro e gestão de receitas | Small | Done |
| F4 | Dashboard consolidado (KPIs + gráficos) | Large | Done |
| F5 | Orçamento mensal e alocação por categoria | Medium | Done |
| F6 | Carteira de investimentos (ativos/posições) | Medium | **Done (Reformulation)** |
| F7 | Metas financeiras | Medium | Done |
| F8 | Automatizações de lançamentos | Medium | In Progress |
| F9 | UI/UX base (navegação, layout, tema) | Large | Done |
| F10 | Configurações (categorias + preferências + seed) | Medium | Done |

### Dependency Order

```
F1 → F9 → F2/F3/F5/F6/F7/F10 → F4 → F8
```

---

## Próximo ciclo (v1.1)

| ID | Feature | Status |
|----|---------|--------|
| F11 | Completar automações pendentes (templates/recorrências avançadas) | Planned |
| F12 | Melhorar robustez de validação e tratamento de erro de formulários | Planned |
| F13 | Expandir cobertura de testes além de helpers | Planned |
| F14 | Acompanhar valores a receber e parcelas dentro de Receitas | Done |
| F15 | Aba de patrimônio acumulado com consolidação automática + ajustes manuais | Planned |
| F16 | Reformulação do dashboard (navegação de meses, correção de Total investido, Patrimônio total, gráfico de linha 12 meses) | Specified |

---

## v2 — Inteligência Financeira

| ID | Feature | Status |
|----|---------|--------|
| F20 | Sugestão de rebalanceamento de carteira | **Merged into F6-Reformulation** |
| F21 | Integração com bancos/corretoras | Planned |
| F22 | Projeções e simulações | Planned |
