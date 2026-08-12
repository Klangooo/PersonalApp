# State — FinControl

## Decisions

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-05-28 | Dataverse como banco de dados | Já integrado ao Power Platform, sem necessidade de backend extra |
| 2026-05-28 | Metas financeiras na v1 | Essencial para motivação e planejamento do usuário |
| 2026-05-28 | Rebalanceamento na v2 | Complexo, pode ser feito manualmente na v1 |
| 2026-07-27 | Frontend em React + Vite dentro de Power Apps Code App | Mantém produtividade web sem sair do stack Power Platform |
| 2026-07-27 | Agrupamento de despesas recorrentes via `cr6ca_group_id` | Permite propagação de edição e exclusão de ocorrências futuras |
| 2026-07-27 | Salário padrão/dia padrão salvos em app settings | Acelera lançamento mensal de receitas recorrentes |
| 2026-07-30 | "A Receber" ficará dentro de Receitas como seção/aba dedicada | Mantém previsão de recebimentos próxima da receita realizada sem poluir a lista atual |
| 2026-07-30 | Acordos parcelados de recebimento gerarão agenda completa de parcelas | Dá visibilidade imediata do que falta receber e quantas parcelas restam |
| 2026-07-30 | Receita de um recebimento confirmado usará a data real da confirmação | Evita lançamento manual duplicado e mantém totais mensais coerentes com o dinheiro efetivamente recebido |
| 2026-07-31 | Orçamento reformulado: plano único sem vínculo mês/ano | Elimina reconfiguração mensal; mês selecionado serve apenas para comparar gastos reais com o plano fixo |
| 2026-07-31 | Campo `cr6ca_total_allowed` descartado do orçamento | Substituído pela soma das alocações por categoria, que é mais preciso e sem redundância |
| 2026-07-31 | Remoção de categoria do orçamento via inativação (statecode=1) | Preserva histórico sem exclusão física; categorias removidas geram seção "Fora do Planejamento" |
| 2026-07-31 | Auto-save on blur no orçamento, sem botão Salvar explícito | Elimina fricção; o plano salva automaticamente ao sair de cada campo |
| 2026-07-31 | "Fora do Planejamento" exibe apenas total agrupado | Sem detalhar por categoria; inclui despesas sem categoria e de categorias removidas |
| 2026-07-31 | Categorias com alocação = 0 ficam visíveis com badge "Sem alocação" | Mantém o plano completo; usuário vê o que precisa preencher |
| 2026-07-31 | Cards ordenados por percentual gasto no mês (maior primeiro) | Prioriza o que está mais crítico; categorias sem gasto ficam ao final |
| 2026-07-31 | Migração dos dados antigos de orçamento: começar do zero | Usuário prefere preencher o novo plano manualmente; registros antigos são ignorados |
| 2026-07-31 | Plano global identificado por nome "Orçamento Padrão" + month/year nulos | Convenção simples sem mudança de schema no Dataverse |
| 2026-07-31 | Workaround padrão de deploy para erro TLS local no `power-apps push` | Em caso de `UNABLE_TO_GET_ISSUER_CERT_LOCALLY`, executar deploy com `NODE_TLS_REJECT_UNAUTHORIZED=0` no terminal da sessão |

## Blockers

_Nenhum no momento._

## Lessons Learned

- Estado de roadmap/spec pode ficar desatualizado rapidamente quando o código evolui em paralelo.
- Isolar lógica financeira em helpers com testes (`expense-helpers`) reduz risco nas automações.
- Manter models/services gerados do Dataverse acelera integração e reduz boilerplate.
- Para features novas em Dataverse, validar com precheck de existência da tabela antes de criar evita conflitos e retrabalho.
- Em ambientes com cadeia de certificado corporativa incompleta, o `power-apps push` pode exigir workaround TLS temporário para concluir deploy.

## Deferred Ideas

- Notificações/alertas de orçamento (descartado — sem necessidade)
- Relatórios exportáveis (descartado — sem necessidade)
- Integração automática com bancos/corretoras (adiado para v2)
- Projeções e simulações financeiras (adiado para v2)
- Pagamentos parciais em valores a receber (adiado para evolução futura)

## Preferences

- Produto principal: foco em entregas incrementais e utilizáveis no dia a dia
- Preferência por UX simples e direta com feedback visual em KPI/cards/tabelas

---

## Current Snapshot (2026-07-30)

- Projeto principal está funcional de ponta a ponta para:
  - despesas
  - receitas
  - orçamento
  - carteira
  - metas
  - dashboard
  - templates
  - configurações
- Existe automação relevante já em produção para despesas fixas/parceladas e lançamento de salário.
- Cobertura de testes existe para helpers de despesas; ainda há espaço para ampliar testes de componentes/fluxos.
- Módulo "A Receber" foi implementado com:
  - tabelas `cr6ca_receivable` e `cr6ca_receivableinstallment` no Dataverse
  - geração automática de parcelas
  - confirmação manual que cria receita em `cr6ca_incomes` com origem "A Receber"
  - integração por aba na tela de Receitas
  - testes unitários para regras puras de recebíveis (`receivable-helpers`)

---
