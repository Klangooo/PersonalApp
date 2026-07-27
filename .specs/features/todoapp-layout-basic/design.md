# ToDoApp — Layout + To-Do Básico com Agendamento (Design)

**Spec**: `.specs/features/todoapp-layout-basic/spec.md`  
**Status**: Draft

---

## Architecture Overview

A implementação parte da base existente em Expo Router e substitui as telas de exemplo por uma Home funcional de to-dos.

```mermaid
graph TD
    A[src/app/_layout.tsx - Tabs] --> B[Home Hoje]
    A --> C[Aba Futuras]
    B --> D[QuickAddCard]
    B --> E[TodayList]
    C --> F[FutureListView]
    C --> G[FutureCalendarView]

    D --> H[TodoRepository]
    E --> H
    F --> H
    G --> H

    D --> I[NotificationService]
    E --> I
    F --> I

    H --> J[AsyncStorage]
    I --> K[expo-notifications]
```

---

## Proposed Components

### `src/app/index.tsx` (refactor)

- Tela principal com composição de:
  - `QuickAddCard`
  - `TodayList`
  - feedback global de erro/sucesso curto

### `src/app/futures.tsx` (novo)

- Aba dedicada para tarefas futuras:
  - view padrão: lista (`FutureListView`)
  - view alternativa: calendário (`FutureCalendarView`)
  - alternador Lista/Calendário
  - tab com ícone + texto

### `src/components/todo/QuickAddCard.tsx` (novo)

- Input de título
- Ações rápidas:
  - salvar para hoje
  - abrir date/time picker opcional
- Estado `saving` para prevenir clique duplo

### `src/components/todo/TodoItem.tsx` (novo)

- Render de item com:
  - checkbox de conclusão
  - título
  - data/hora formatadas
  - badge de lembrete (`Ativo` / `Sem lembrete`)

### `src/components/todo/TodayList.tsx` (novo)

- Lista de tarefas do dia
- Ordenação: pendentes > concluídas

### `src/components/todo/FutureListView.tsx` (novo)

- Lista de tarefas futuras
- Ordenação por `scheduledAt` ascendente

### `src/components/todo/FutureCalendarView.tsx` (novo)

- Grade mensal
- Número de contagem central abaixo da data
- Seleção de dia para navegar à tela `FutureDayDetail`

### `src/app/futures/[date].tsx` (novo)

- Tela de detalhe do dia selecionado no calendário
- Lista todas as tarefas agendadas para a data
- Permite concluir/editar/excluir tarefas do dia
- Ordenação: pendentes primeiro, concluídas depois

---

## Data Model

```ts
type Todo = {
  id: string;
  title: string;
  completed: boolean;
  createdAt: string;              // ISO
  scheduledAt?: string;           // ISO local convertido
  reminderEnabled: boolean;
  reminderNotificationId?: string;
};
```

### Regras de domínio

- `scheduledAt` opcional:
  - ausente => tarefa para hoje, sem lembrete automático
  - presente e futuro => tenta agendar notificação
- `reminderEnabled` representa estado real (após tentativa de permissão/agendamento)

---

## Notification Design (Expo)

### Dependências

- `expo-notifications` (novo)
- `expo-device` (já presente)

### Serviço sugerido

`src/services/notification-service.ts`

Métodos:

- `requestPermissionsIfNeeded(): Promise<boolean>`
- `scheduleTodoReminder(todo: Todo): Promise<string>`
- `cancelTodoReminder(notificationId: string): Promise<void>`

### Fluxo

1. Criar/editar to-do com `scheduledAt` futuro
2. Solicitar permissão (se necessário)
3. Se permitido, agendar notificação e salvar `reminderNotificationId`
4. Se negado, salvar to-do sem lembrete e informar usuário
5. Em edição/exclusão/conclusão: cancelar notificação anterior quando existir
6. Em toda abertura do app: se ainda sem permissão, tentar solicitar novamente

---

## Storage Design

`src/repositories/todo-repository.ts`:

- `getAll()`
- `saveAll(todos)`
- `upsert(todo)`
- `remove(todoId)`

Implementação com AsyncStorage para MVP local/offline-first.

---

## UX / Accessibility Constraints

- Tap targets >= 44x44
- Gap mínimo de 8px entre ações lado a lado
- Feedback explícito de erro de permissão/notificação
- Loading state em salvar/agendar
- Contraste mínimo 4.5:1 no modo claro e escuro
- Haptic leve apenas em ações de sucesso
- Tipografia rounded/friendly: `Varela Round` + `Nunito Sans`
- Ícones filled (preenchidos) em navegação e ações
- Border radius padrão: 12px
- Tema padrão: seguir esquema do sistema (light/dark)

---

## Technical Decisions

| Decisão | Escolha | Rationale |
|---|---|---|
| Armazenamento inicial | AsyncStorage | Simples, offline, sem backend no MVP |
| Alarmes | Notificação local via `expo-notifications` | Funciona sem serviço externo |
| Criação rápida | Data default = hoje, sem modal obrigatório | Reduz fricção no fluxo principal |
| Data sem hora | Hora padrão 09:00 local | Comportamento previsível |
| Falha de permissão | Salva tarefa mesmo sem lembrete | Não bloqueia produtividade |
| Home | Exibe apenas tarefas de hoje | Foco em execução diária |
| Futuras | Aba separada com lista como padrão | Clareza de navegação |
| Calendário | Modo alternativo com contagem por dia | Planejamento visual de carga |
| Navegação em abas | Ícone + texto | Melhor clareza para uso diário |
| Tipografia | Varela Round + Nunito Sans | Tom amigável e arredondado |
| Ícones | Filled (preenchidos) | Melhor presença visual para o estilo escolhido |
| Border radius | 12px | Equilíbrio entre moderno e limpo |
| Tema | Seguir tema do sistema | Consistência nativa com preferência do usuário |

---

## Validation Plan (quando for para Execute)

- Unit: parser/normalização de datas e filtros Hoje/Próximas
- Integration: create/edit/delete com ciclo de notificação
- Manual UAT:
  - criar rápido
  - criar com data/hora
  - validar notificação no device
  - editar e confirmar reagendamento
  - concluir/excluir e confirmar cancelamento
