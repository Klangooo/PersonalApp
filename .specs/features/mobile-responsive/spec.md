# Aplicação Responsiva para Celular — Especificação

## Problem Statement

A aplicação foi organizada para desktop: em telas estreitas a navegação lateral desaparece, enquanto espaçamentos, grades, tabelas, gráficos e diálogos podem exigir espaço que o celular não oferece. O objetivo é permitir o uso completo das áreas e operações existentes em um Samsung Galaxy S22 Ultra, sem transformar a aplicação em um produto separado nem complicar fluxos que já funcionam.

## Goals

- [ ] Tornar as nove áreas existentes acessíveis e operáveis por toque no S22 Ultra, em orientação retrato e paisagem.
- [ ] Ajustar conteúdo e controles a telas estreitas sem rolagem horizontal da página e sem ocultar dados ou ações existentes.
- [ ] Preservar os fluxos, dados, regras financeiras, aparência e comportamento desktop atuais, exceto pelos ajustes de apresentação necessários à responsividade.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Aplicativo nativo Android ou iOS | A entrega permanece uma aplicação web responsiva |
| PWA, modo offline ou notificações push | Não são necessários para o objetivo de uso mobile |
| Novas funcionalidades financeiras, integrações ou mudanças no Dataverse | O escopo é adaptação de interface, não mudança funcional |
| Redesign visual ou alteração dos temas existentes | Preservar a identidade e os padrões que já funcionam |
| Reformulação dos fluxos desktop | Desktop deve continuar funcionando como hoje |

---

## Premissas e decisões

- O S22 Ultra é o dispositivo de referência; a validação usa a largura CSS reportada pelo navegador no dispositivo, não sua resolução física.
- A interface deve funcionar a partir de **360 px CSS de largura**, além de ser validada no S22 Ultra real.
- A navegação mobile usa um menu recolhível acessível a partir do cabeçalho. As nove áreas continuam disponíveis; selecionar uma área fecha o menu e indica a rota atual.
- Listas e tabelas densas tornam-se cartões ou linhas adaptadas em telas estreitas. Os dados e as ações existentes permanecem disponíveis, sem rolagem horizontal da página.
- A aplicação continua sendo a mesma aplicação web e mantém seus fluxos atuais.

## User Stories

### P1: Navegar entre as áreas no celular ⭐ MVP

**User Story**: Como usuário da aplicação no S22 Ultra, quero abrir qualquer área pelo celular para continuar usando a aplicação sem depender do menu desktop.

**Why P1**: Sem navegação acessível, nenhuma outra funcionalidade pode ser usada de forma completa no celular.

**Acceptance Criteria**:

1. WHEN a aplicação é aberta em viewport estreita THEN o menu lateral desktop SHALL ser substituído por um controle de navegação mobile visível e operável por toque.
2. WHEN o usuário abre a navegação mobile THEN o menu SHALL oferecer acesso às nove áreas: Dashboard, Despesas, Receitas, Orçamento, Carteira, Patrimônio, Metas, Templates e Configurações.
3. WHEN o usuário seleciona uma área THEN a aplicação SHALL abrir a rota correspondente, indicar a área atual e fechar o menu.
4. WHEN o usuário está em qualquer rota mobile THEN SHALL existir uma forma visível de voltar a abrir a navegação.

**Independent Test**: No S22 Ultra, percorrer as nove áreas usando somente toque e confirmar que cada rota abre e a navegação permanece disponível.

---

### P1: Concluir os fluxos existentes por toque ⭐ MVP

**User Story**: Como usuário no celular, quero consultar e alterar meus dados financeiros pelos mesmos fluxos já existentes, sem precisar de um computador.

**Why P1**: O objetivo é uso completo no celular, não apenas leitura ou visualização de um dashboard.

**Acceptance Criteria**:

1. WHEN qualquer uma das nove áreas é aberta em viewport de 360 px CSS ou na largura reportada pelo S22 Ultra THEN o conteúdo SHALL ajustar-se à largura disponível, sem rolagem horizontal da página, corte de conteúdo ou controles inacessíveis.
2. WHEN uma lista ou tabela é exibida em tela estreita THEN os registros SHALL ser apresentados em cartões ou linhas adaptadas, preservando os dados e ações disponíveis na versão desktop.
3. WHEN o usuário executa operações existentes — incluindo criar, editar, excluir, filtrar, confirmar ou importar quando aplicável — THEN os campos e ações SHALL permanecer acessíveis por toque e concluir o mesmo fluxo funcional da versão desktop.
4. WHEN o usuário navega por Dashboard, Despesas, Receitas, Orçamento, Carteira, Patrimônio, Metas, Templates ou Configurações THEN SHALL ser possível acessar as informações e ações principais específicas daquela área, sem depender de hover ou de uma interação exclusiva de mouse.
5. WHEN uma tela contém abas, filtros, seletores, gráficos ou ações secundárias THEN esses controles SHALL continuar visíveis ou ter um acesso mobile claramente identificável, sem remoção de funcionalidades.

**Independent Test**: Em cada uma das nove áreas, carregar a tela em largura estreita e verificar seus dados e ações principais. Completar operações existentes representativas: criar/editar uma despesa, consultar e confirmar um recebível, ajustar uma alocação do orçamento, abrir uma operação da carteira, registrar um ajuste de patrimônio, aportar em uma meta, aplicar um template e alterar uma preferência.

---

### P1: Usar formulários, diálogos e gráficos no celular ⭐ MVP

**User Story**: Como usuário no celular, quero preencher formulários, confirmar operações e interpretar os gráficos sem que o teclado ou a tela estreita bloqueiem a tarefa.

**Why P1**: Esses componentes fazem parte dos fluxos atuais e não podem se tornar barreiras no mobile.

**Acceptance Criteria**:

1. WHEN um formulário é exibido em viewport estreita THEN seus campos SHALL se organizar em uma coluna quando necessário, manter rótulos e validações legíveis e permitir alcançar as ações de confirmar e cancelar.
2. WHEN um diálogo é aberto no celular THEN ele SHALL caber na área visível, ajustar sua altura à viewport e permitir rolagem de seu conteúdo sem mover ou ocultar permanentemente as ações de confirmação e cancelamento.
3. WHEN o teclado virtual é aberto durante o preenchimento THEN o campo ativo e as ações necessárias para concluir o formulário SHALL continuar acessíveis, com rolagem quando necessária.
4. WHEN um gráfico é exibido em tela estreita THEN ele SHALL adaptar sua largura ao contêiner e manter legíveis os dados, rótulos e interações que já oferece.
5. WHEN controles de toque são exibidos THEN seus alvos SHALL ter, sempre que o layout permitir, ao menos 44 × 44 px CSS, com espaço suficiente para reduzir toques acidentais.

**Independent Test**: No S22 Ultra, abrir formulários e diálogos usados nos fluxos acima, preencher campos com o teclado virtual, concluir e cancelar operações; verificar também a leitura e interação com gráficos.

---

### P1: Preservar a experiência desktop ⭐ MVP

**User Story**: Como usuário da aplicação em desktop, quero continuar usando as telas e fluxos atuais sem regressões causadas pela adaptação mobile.

**Why P1**: A responsividade deve ampliar os dispositivos suportados, não prejudicar o uso existente.

**Acceptance Criteria**:

1. WHEN a aplicação é usada em viewport desktop THEN a navegação lateral e a disposição desktop existentes SHALL permanecer disponíveis.
2. WHEN a viewport muda entre estreita e ampla THEN conteúdo, dados e operações SHALL continuar consistentes, sem exigir uma versão ou fluxo separado.
3. WHEN a aplicação é usada em orientação retrato ou paisagem no celular THEN o conteúdo SHALL se reorganizar para a largura disponível sem perda de funcionalidades.

**Independent Test**: Repetir verificações de navegação e apresentação em desktop após validar o mobile; girar o S22 Ultra entre retrato e paisagem e confirmar que as ações permanecem acessíveis.

---

## Edge Cases

- WHEN a viewport tem exatamente 360 px CSS de largura THEN a página SHALL continuar sem rolagem horizontal global e sem controles cortados.
- WHEN o S22 Ultra está em paisagem THEN navegação, conteúdo e diálogos SHALL continuar utilizáveis na altura reduzida.
- WHEN o teclado virtual ocupa parte da viewport THEN o campo em edição e a ação de concluir SHALL poder ser alcançados por rolagem.
- WHEN uma lista contém textos longos ou muitos campos THEN os dados SHALL quebrar ou reorganizar-se sem sobrepor ações e sem desaparecer.
- WHEN um gráfico ou uma área tabular não puder ser reorganizado sem prejudicar a leitura THEN qualquer rolagem horizontal SHALL ficar restrita ao próprio componente e ser claramente perceptível; a página em si não deve rolar horizontalmente.
- WHEN uma rota não tem dados ou está carregando THEN seus estados vazios e indicadores SHALL continuar visíveis e utilizáveis em tela estreita.

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
|---------------|-------|-------|--------|
| MOB-01 | P1: Navegar entre as áreas no celular | Tasks | In Tasks |
| MOB-02 | P1: Concluir os fluxos existentes por toque | Tasks | In Tasks |
| MOB-03 | P1: Concluir os fluxos existentes por toque | Tasks | In Tasks |
| MOB-04 | P1: Usar formulários, diálogos e gráficos no celular | Tasks | In Tasks |
| MOB-05 | P1: Usar formulários, diálogos e gráficos no celular | Tasks | In Tasks |
| MOB-06 | P1: Preservar a experiência desktop | Tasks | In Tasks |
| MOB-07 | P1: Preservar a experiência desktop | Tasks | In Tasks |

**Coverage:** 7 requisitos, detalhados no design e mapeados para `.specs/features/mobile-responsive/tasks.md`.

## Success Criteria

- [ ] As nove áreas podem ser abertas e usadas no S22 Ultra em retrato e paisagem, por toque.
- [ ] Em 360 px CSS e na largura CSS reportada pelo S22 Ultra, nenhuma tela apresenta rolagem horizontal global, dados cortados ou ações principais inacessíveis.
- [ ] Listas e tabelas mantêm seus dados e ações em apresentação adaptada para celular.
- [ ] Formulários, diálogos e gráficos podem ser usados com o teclado virtual aberto e não bloqueiam a conclusão de operações.
- [ ] A experiência e os fluxos existentes em desktop permanecem disponíveis.
