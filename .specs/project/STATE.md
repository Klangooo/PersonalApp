# State — FinControl

## Decisions

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-05-28 | Dataverse como banco de dados | Já integrado ao Power Platform, sem necessidade de backend extra |
| 2026-05-28 | Metas financeiras na v1 | Essencial para motivação e planejamento do usuário |
| 2026-05-28 | Rebalanceamento na v2 | Complexo, pode ser feito manualmente na v1 |

## Blockers

_Nenhum no momento._

## Lessons Learned

_Sessão inicial — nenhuma lição ainda._

## Deferred Ideas

- Notificações/alertas de orçamento (descartado — sem necessidade)
- Relatórios exportáveis (descartado — sem necessidade)

## Preferences

- Modelo: tarefas leves (validação, estado) funcionam bem com modelos rápidos/baratos

---

## ToDoApp — Session Notes (2026-07-27)

### Decisions

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-07-27 | MVP do ToDoApp começa por layout + to-do básico com agendamento | Entrega o fluxo principal de valor já no primeiro ciclo |
| 2026-07-27 | Notificação local apenas quando houver data/hora futura definida | Evita ruído para tarefas sem lembrete |
| 2026-07-27 | Diretriz visual inicial: Flat Design, paleta teal + laranja, tipografia clean | Maximiza legibilidade e velocidade de implementação no mobile |
| 2026-07-27 | Home exibe apenas tarefas de hoje; Futuras fica em aba separada | Mantém foco diário e reduz poluição visual na tela inicial |
| 2026-07-27 | Aba Futuras abre em lista e oferece modo calendário com contagem por dia | Atende planejamento sem sacrificar velocidade de uso |
| 2026-07-27 | Em negação de permissão, app tenta solicitar novamente em toda abertura | Mantém chance contínua de ativar lembretes sem bloquear uso |
| 2026-07-27 | UI com estilo minimalista/flat, paleta teal+laranja, fonte rounded amigável | Direção visual acordada com usuário para o MVP |
| 2026-07-27 | Ícones filled, raio 12px e tema seguindo sistema | Consistência visual nativa e clara no uso diário |
| 2026-07-27 | No calendário, toque no dia abre tela de detalhe da data | Melhor foco por dia e escalabilidade para edição de tarefas |
| 2026-07-27 | No detalhe do dia, tarefas devem ordenar pendentes primeiro | Priorização de execução antes do histórico concluído |
| 2026-07-27 | Implementação será aplicada no app Expo fora do worktree (`To-Do`) | Repositório de especificação está separado do código-fonte executável |
| 2026-07-27 | Baseline: `npx tsc --noEmit` passou; `expo lint` falhou por certificado ao tentar auto-config | Gate de lint depende de rede/certificado no ambiente atual |
| 2026-07-27 | T1-T5 executadas com subagentes e gates de TypeScript/Teste verdes | Fluxo spec-driven em ondas, com paralelismo controlado |
| 2026-07-27 | T6-T9 concluídas com integração de calendário e haptic no app Expo | MVP implementado ponta a ponta conforme decisões de especificação |
| 2026-07-27 | `expo-haptics` instalado por npm devido falha TLS no `expo install` | Contorno necessário do ambiente sem impactar comportamento |
| 2026-07-27 | Guard de ambiente adicionado para Expo Go Android em `expo-notifications` | SDK 53+ remove suporte necessário no Expo Go; app não deve quebrar ao abrir |
| 2026-07-27 | Execução alvo mudou para Expo Go no celular físico | Sem emulador; notificações Android ficam limitadas no Expo Go |
| 2026-07-27 | Notificações refatoradas para import dinâmico em runtime | Evita crash de inicialização no Expo Go Android |

### Blockers

_Nenhum no momento._
