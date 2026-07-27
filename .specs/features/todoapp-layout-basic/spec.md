# ToDoApp — Layout + To-Do Básico com Agendamento (Specification)

## Problem Statement

A base atual do app está no template padrão do Expo e ainda não oferece o fluxo principal de produtividade: capturar tarefas rapidamente para hoje, planejar tarefas futuras com data/hora e receber lembretes no celular no momento certo.

## Goals

- [ ] Permitir criação de to-do em até poucos toques (captura rápida para hoje)
- [ ] Permitir agendamento opcional de data e horário futuros
- [ ] Disparar notificação local no horário agendado
- [ ] Definir layout mobile com Home focada em Hoje + aba separada Futuras
- [ ] Incluir visualização de calendário com contagem de tarefas por dia

## Out of Scope (neste ciclo)

| Feature | Reason |
|---------|--------|
| Sincronização em nuvem | Não bloqueia o MVP local |
| Tarefas recorrentes | Fica para próxima feature |
| Prioridades/tags avançadas | Não essencial no primeiro fluxo |
| Estatísticas e relatórios | Depende de volume de uso e histórico |

---

## User Stories

### P1: Captura rápida de tarefa para hoje ⭐ MVP

**User Story**: Como usuário, eu quero adicionar uma tarefa com título em um campo rápido e salvar instantaneamente para hoje, para não perder ideias ou compromissos.

**Acceptance Criteria**:

1. WHEN usuário preenche título e toca em "Adicionar" THEN sistema SHALL criar to-do com data de hoje
2. WHEN título estiver vazio THEN sistema SHALL bloquear criação e exibir mensagem de validação
3. WHEN to-do for criado com sucesso THEN input SHALL ser limpo e foco retorna ao campo de texto

**Independent Test**: Criar "Comprar ração" no quick add e verificar que aparece na lista de Hoje imediatamente.

---

### P1: Agendamento opcional de data/hora futura ⭐ MVP

**User Story**: Como usuário, eu quero opcionalmente escolher data e horário ao criar uma tarefa, para planejar ações futuras.

**Acceptance Criteria**:

1. WHEN usuário seleciona data futura sem horário THEN sistema SHALL salvar com horário padrão (09:00 local)
2. WHEN usuário seleciona data e horário THEN sistema SHALL salvar exatamente os valores escolhidos
3. WHEN usuário tenta escolher data/hora no passado THEN sistema SHALL impedir e orientar correção

**Independent Test**: Criar tarefa para amanhã às 14:30 e validar que foi salva com timestamp local correto.

---

### P1: Notificação local no horário agendado ⭐ MVP

**User Story**: Como usuário, eu quero receber uma notificação local no horário da tarefa agendada, para ser lembrado no momento certo.

**Acceptance Criteria**:

1. WHEN to-do possui data/hora futura THEN sistema SHALL agendar notificação local
2. WHEN permissão de notificação não foi concedida THEN sistema SHALL solicitar permissão antes de agendar
3. WHEN usuário negar permissão THEN sistema SHALL salvar o to-do e exibir status "sem lembrete"
4. WHEN usuário negar permissão THEN sistema SHALL tentar solicitar permissão novamente em toda abertura do app
5. WHEN to-do é editado (data/hora alterada) THEN sistema SHALL cancelar notificação anterior e agendar nova
6. WHEN to-do é excluído THEN sistema SHALL cancelar notificação vinculada

**Independent Test**: Criar to-do para +2 minutos, receber push local; editar para +4 minutos e confirmar re-agendamento.

---

### P1: Layout inicial do app (Home focada apenas em Hoje) ⭐ MVP

**User Story**: Como usuário, eu quero uma tela inicial clara e rápida de usar, para adicionar e concluir tarefas sem fricção.

**Acceptance Criteria**:

1. WHEN Home carregar THEN layout SHALL mostrar: cabeçalho, quick add e lista de tarefas de Hoje
2. WHEN item for tocável THEN touch target SHALL ser no mínimo 44x44
3. WHEN ação assíncrona ocorrer (salvar/agendar) THEN UI SHALL mostrar estado de loading e prevenção de toque duplicado
4. WHEN modo claro/escuro alternar THEN contraste SHALL permanecer legível (mínimo 4.5:1 em texto principal)

**Independent Test**: Navegar pela Home em device mobile e validar legibilidade, tap targets, loading e estados de erro.

---

### P1: Aba Futuras com Lista + Calendário ⭐ MVP

**User Story**: Como usuário, eu quero uma aba separada de tarefas futuras e também um modo calendário com contagem por dia, para planejar melhor os próximos compromissos.

**Acceptance Criteria**:

1. WHEN usuário abrir a aba Futuras THEN visualização padrão SHALL ser lista ordenada por data/hora
2. WHEN usuário alternar para modo Calendário THEN sistema SHALL exibir os dias do mês com indicador numérico de quantidade de tarefas
3. WHEN usuário tocar em um dia no calendário THEN sistema SHALL exibir as tarefas futuras daquele dia
4. WHEN um dia não tiver tarefas THEN sistema SHALL exibir contagem zero (ou sem badge)
5. WHEN usuário abrir detalhe de um dia THEN tarefas SHALL aparecer com pendentes primeiro e concluídas depois

**Independent Test**: Criar tarefas em dias diferentes e validar a contagem diária no calendário.

---

## UX / UI Baseline (ui-ux-pro-max)

### Direção visual

- **Style**: Flat Design (mobile-first, performance alta)
- **Paleta base**:
  - Primary: `#0D9488`
  - Secondary: `#14B8A6`
  - CTA: `#F97316`
  - Background: `#F0FDFA`
  - Text: `#134E4A`
- **Tipografia**:
  - Heading: `Varela Round`
  - Body: `Nunito Sans`
- **Navegação de abas**: ícone + texto
- **Estilo de ícones**: filled (preenchidos)
- **Raio padrão**: 12px em cards e botões
- **Tema**: seguir automaticamente o tema do sistema (claro/escuro)
- **Feedback tátil**: haptic leve em ações de sucesso (salvar/concluir)

### Estrutura da Home (wireframe funcional)

1. **Header**
   - Saudação curta + data atual
   - Ação secundária (filtro simples)
2. **Quick Add Card**
   - Input de título (1 linha)
   - Botão "Hoje"
   - Botão "Data/Hora" (abre picker)
   - CTA "Adicionar"
3. **Lista Hoje**
   - Itens pendentes no topo, concluídos abaixo
   - Checkbox/toggle para concluir
4. **Home sem futuras**
   - A Home exibe somente tarefas de hoje
5. **Aba Futuras**
   - Lista ordenada por data/hora (padrão)
   - Alternância para modo Calendário com contagem por dia
   - Contagem no calendário: número central abaixo da data do dia
   - Toque no dia navega para tela de detalhe daquele dia

### Regras críticas de UX

- Touch target mínimo 44x44
- Espaçamento mínimo de 8px entre ações adjacentes
- Mensagens de erro claras, próximas ao campo afetado
- Feedback de loading para operações >300ms
- Sem falhas silenciosas em agendamento de notificação
- Haptic opcional e leve apenas em sucesso (sem excesso)

---

## Edge Cases

- WHEN usuário seleciona apenas data THEN app define 09:00 no fuso local
- WHEN app recebe mudança de fuso horário do sistema THEN alarmes futuros devem manter horário local esperado
- WHEN permissão de notificação é revogada após tarefas agendadas THEN app sinaliza lembrete desativado na próxima abertura
- WHEN múltiplos to-dos têm mesmo horário THEN todos devem manter notificação individual
- WHEN tarefa é marcada como concluída antes do horário THEN notificação deve ser cancelada
- WHEN usuário abrir o app sem conceder permissão THEN app pede permissão novamente sem bloquear uso das tarefas

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
|---|---|---|---|
| TDA-01 | Captura rápida com data de hoje | Execute | Verified |
| TDA-02 | Validação de título obrigatório | Execute | Verified |
| TDA-03 | Seleção opcional de data/hora futura | Execute | Verified |
| TDA-04 | Bloqueio de data/hora no passado | Execute | Verified |
| TDA-05 | Agendamento de notificação para to-do futuro | Execute | Verified |
| TDA-06 | Fluxo de permissão de notificação | Execute | Verified |
| TDA-07 | Re-prompt de permissão em toda abertura do app | Execute | Verified |
| TDA-08 | Reagendamento em edição | Execute | Verified |
| TDA-09 | Cancelamento de notificação na exclusão/conclusão | Execute | Verified |
| TDA-10 | Layout Home com Quick Add + Hoje (somente hoje) | Execute | Verified |
| TDA-11 | Aba Futuras em lista como padrão | Execute | Verified |
| TDA-12 | Calendário com contagem de tasks por dia | Execute | Verified |
| TDA-13 | Regras de acessibilidade/touch/loading | Execute | Verified |

**Coverage:** 13 total, 13 mapped to tasks, 13 verified ✅

---

## Success Criteria

- [x] Criar to-do para hoje em fluxo rápido e estável
- [x] Criar to-do futuro com data/hora válidas
- [x] Notificação local dispara no horário definido
- [x] Edição/exclusão/conclusão mantém ciclo de notificação consistente
- [x] Layout inicial está pronto para evolução das próximas features
