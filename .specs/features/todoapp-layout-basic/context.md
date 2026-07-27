# ToDoApp — Context (Discuss Decisions)

## Product Decisions (Acordadas)

- Fluxo padrão de criação: Quick Add na Home.
- Home mostra apenas tarefas de hoje.
- Tarefas futuras ficam em aba separada `Futuras`.
- Aba `Futuras` abre em lista por padrão.
- `Futuras` oferece modo calendário com contagem por dia.
- No calendário, tocar no dia navega para tela de detalhe da data.
- No detalhe do dia, ordenação: pendentes primeiro, concluídas depois.

## Reminder/Notification Decisions

- Se selecionar apenas data, horário padrão: 09:00 local.
- Se usuário negar permissão, tarefa é salva e app volta a pedir permissão ao abrir.
- Ao concluir tarefa antes do horário, lembrete deve ser cancelado.

## UI/UX Decisions

- Estilo: minimalista/flat.
- Paleta: teal + laranja para ações.
- Tipografia: rounded amigável.
- Tabs: ícone + texto.
- Ícones: filled.
- Border radius base: 12px.
- Tema: seguir o sistema (light/dark).
- Haptic: leve, apenas em ações de sucesso.

## Execution Log

- 2026-07-27: Execução iniciada no app Expo em `C:\Users\BRFESOA1\OneDrive - ABB\Projects\PersonalApp\ToDoApp\To-Do`.
- 2026-07-27: T1 concluída (`Todo` type + repositório AsyncStorage com `getAll/upsert/remove`).
- 2026-07-27: T2 concluída (`notification-service` com permissão/agendamento/cancelamento/re-prompt).
- 2026-07-27: T3 concluída (`todo-date-helpers` + testes de normalização 09:00 e validação de passado).
- 2026-07-27: T4 concluída (Home com quick add + lista de Hoje, validação e loading).
- 2026-07-27: T5 concluída (camada lifecycle/hook para create/edit/complete/delete com notificações).
- 2026-07-27: T6 concluída (aba `Futuras` com lista padrão e ordenação por data/hora).
- 2026-07-27: T7 concluída (calendário com contagem por dia + rota de detalhe da data).
- 2026-07-27: T8 concluída (toggle lista/calendário, ajustes UX/A11y, haptic de sucesso).
- 2026-07-27: T9 concluída (traceability em `Verified` + validação técnica via `npx tsc --noEmit` e `npm test`).
- 2026-07-27: Hotfix aplicado para Expo Go Android: guard em notificações evita erro fatal e mantém criação de tarefa com lembrete desativado.
- 2026-07-27: Execução pretendida no device físico via Expo Go (sem emulador); lembretes Android ficam limitados nessa modalidade.
- 2026-07-27: Refatoração de notificações para lazy import do módulo `expo-notifications`, evitando crash no Expo Go Android.
