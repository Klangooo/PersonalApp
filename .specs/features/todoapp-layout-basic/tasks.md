# ToDoApp — Layout + To-Do Básico com Agendamento (Tasks)

**Spec**: `.specs/features/todoapp-layout-basic/spec.md`  
**Design**: `.specs/features/todoapp-layout-basic/design.md`  
**Status**: Draft

---

## Execution Plan

```
T1 → T2 → T3
T3 completo:
  ├── T4 [P]
  └── T5 [P]
T4 + T5 completos:
  ├── T6 [P]
  └── T7 [P]
T6 + T7 → T8 → T9
```

---

## Task Breakdown

### T1: Definir domínio e storage de tarefas

**What**: Criar tipo `Todo` e repositório local (AsyncStorage) com operações CRUD básicas  
**Where**: `src/types/todo.ts`, `src/repositories/todo-repository.ts`  
**Depends on**: None  
**Requirement**: TDA-01, TDA-03

**Done when**:
- [x] Tipo `Todo` implementado
- [x] Funções `getAll`, `upsert`, `remove` implementadas
- [x] Erros de storage propagados de forma explícita

---

### T2: Implementar serviço de notificações locais

**What**: Implementar permissão, agendamento e cancelamento via `expo-notifications`  
**Where**: `src/services/notification-service.ts`  
**Depends on**: T1  
**Requirement**: TDA-05, TDA-06, TDA-07, TDA-08, TDA-09

**Done when**:
- [x] Solicitação de permissão implementada
- [x] Agendamento para data/hora futura implementado
- [x] Cancelamento por `notificationId` implementado
- [x] API para re-prompt na abertura do app exposta

---

### T3: Criar utilitários de data e filtros

**What**: Implementar helpers para "hoje", "futuras", normalização 09:00 e bloqueio de passado  
**Where**: `src/lib/todo-date-helpers.ts` (+ testes no mesmo domínio)  
**Depends on**: T1  
**Requirement**: TDA-03, TDA-04, TDA-10, TDA-11

**Done when**:
- [x] `isToday`, `isFuture`, `normalizeDateTime`, `validateFutureDateTime` implementados
- [x] Regra de horário padrão 09:00 coberta
- [x] Validação de data/hora no passado coberta

---

### T4 [P]: Implementar Home (Hoje) com Quick Add

**What**: Substituir tela inicial por header + quick add + lista de hoje  
**Where**: `src/app/index.tsx`, `src/components/todo/QuickAddCard.tsx`, `src/components/todo/TodayList.tsx`  
**Depends on**: T3  
**Requirement**: TDA-01, TDA-02, TDA-10, TDA-13

**Done when**:
- [x] Home mostra apenas tarefas de hoje
- [x] Quick Add cria tarefa com título obrigatório
- [x] Loading evita toque duplicado
- [x] Conclusão da tarefa atualiza lista de hoje

---

### T5 [P]: Integrar ciclo de notificação no fluxo de tarefa

**What**: Conectar create/edit/complete/delete ao serviço de notificação  
**Where**: componentes de criação/edição e camada de actions/state  
**Depends on**: T2, T3  
**Requirement**: TDA-05, TDA-06, TDA-07, TDA-08, TDA-09

**Done when**:
- [x] Criar tarefa futura agenda notificação
- [x] Editar data/hora reage com cancelamento + novo agendamento
- [x] Concluir/excluir cancela notificação vinculada
- [x] Sem permissão: salva tarefa e marca sem lembrete

---

### T6 [P]: Criar aba Futuras (lista padrão)

**What**: Adicionar aba separada com listagem futura ordenada por data/hora  
**Where**: `src/app/_layout.tsx`, `src/app/futures.tsx`, `src/components/todo/FutureListView.tsx`  
**Depends on**: T4  
**Requirement**: TDA-11

**Done when**:
- [x] Aba `Futuras` acessível pela navegação principal
- [x] Visualização inicial da aba é lista
- [x] Ordenação por data/hora ascendente

---

### T7 [P]: Implementar modo calendário com contagem por dia

**What**: Adicionar visualização calendário mensal na aba Futuras  
**Where**: `src/components/todo/FutureCalendarView.tsx`, `src/app/futures/[date].tsx`  
**Depends on**: T3, T6  
**Requirement**: TDA-12

**Done when**:
- [x] Calendário mostra contagem de tarefas por dia
- [x] Seleção de dia navega para tela de detalhe do dia
- [x] Dias sem tarefas aparecem sem badge (ou zero)

---

### T8: UX polishing + acessibilidade mobile

**What**: Ajustar touch targets, espaçamento, contraste e mensagens de erro  
**Where**: componentes de todo e estilos de tela  
**Depends on**: T4, T6, T7  
**Requirement**: TDA-13

**Done when**:
- [x] Tap targets >= 44x44
- [x] Gap mínimo >= 8px em ações adjacentes
- [x] Contraste legível em tema claro/escuro
- [x] Erros próximos ao campo/contexto afetado
- [x] Tabs com ícone + texto
- [x] Ícones filled nas tabs e ações
- [x] Tipografia aplicada (`Varela Round` heading, `Nunito Sans` body)
- [x] Haptic leve em salvar/concluir (somente sucesso)
- [x] Border radius padrão de 12px aplicado em cards/botões
- [x] Tema seguindo preferências do sistema (light/dark)

---

### T9: Validação final e traceability

**What**: Executar smoke test funcional e atualizar status de requirements  
**Where**: app em execução + `spec.md`  
**Depends on**: T5, T8  
**Requirement**: TDA-01 a TDA-13

**Done when**:
- [x] Fluxo Hoje OK
- [x] Fluxo Futuras (lista + calendário) OK
- [x] Fluxo de notificação/permissão/reagendamento/cancelamento OK
- [x] Requirement Traceability atualizado para `Verified`

---

## Requirement Traceability (Tasks)

| Requirement ID | Implementado em |
|---|---|
| TDA-01 | T1, T4 |
| TDA-02 | T4 |
| TDA-03 | T3, T5 |
| TDA-04 | T3 |
| TDA-05 | T2, T5 |
| TDA-06 | T2, T5 |
| TDA-07 | T2 |
| TDA-08 | T5 |
| TDA-09 | T5 |
| TDA-10 | T3, T4 |
| TDA-11 | T6 |
| TDA-12 | T7 |
| TDA-13 | T8 |

**Coverage**: 13/13 mapeados ✅
