# Contexto — Estabelecimentos e categorização

**Data:** 2026-10-30.
**Especificação:** [spec.md](spec.md).
**Status:** Expansão aditiva aplicada e versão compatível validada localmente/publicada; smoke autenticado e contração pendentes. Evidências em [tasks.md](tasks.md).

## Limite da entrega atual

Implementar as duas etapas no código e aplicar a expansão aditiva autorizada. Deploy posteriormente autorizado e concluído em 30/10/2026. Sem commits, exclusão física de Notas ou limpeza de templates.

### Autorização de execução

- Após aprovar o plano, o usuário pediu para iniciar a implementação.
- Confirmou backup recuperável e autorizou alterações aditivas no ambiente atual e as ferramentas propostas.
- Essa confirmação permite a expansão, mas não equivale a teste de restauração executado pelo agente. Localização, retenção e detalhes operacionais do backup não foram auditados.
- A exclusão definitiva de Notas continua condicionada à publicação compatível, retirada dos clientes antigos, inventário completo de dependências e confirmação do gate destrutivo. Não foi executada.

## Decisões confirmadas pelo usuário

### Campos

- O conteúdo atual de Descrição passa a ser Estabelecimento obrigatório.
- Criar Descrição opcional, inicialmente vazia no histórico.
- Estabelecimento é o primeiro campo preenchido na criação.
- Excluir definitivamente campo e conteúdo de Notas das despesas, não apenas ocultar.
- Categoria continua obrigatória ao salvar/importar; pode ser null durante revisão.

### CSV

- Aceitar formato antigo de quatro colunas e novo com Descrição opcional na quinta.
- Ausência da coluna resulta em Descrição vazia.
- Analisar categorias sempre e antes de permitir interação com a prévia.
- Usuário pode sobrescrever sugestões por seleção manual.

### Reconhecimento e guarda-chuva

- O exemplo `CAFÉ CENTRAL` / `Cafe Central` é uma correspondência válida.
- Adicionar tipo de estabelecimento guarda-chuva em Configurações.
- Guarda-chuva corresponde ao início do nome, por exemplo `AIRBNB *` para códigos variáveis em `AIRBNB * XXX`.
- Aprovação da estrutura: nome, tipo comum/guarda-chuva e categoria padrão opcional.
- Preservar texto original da despesa; reconhecimento não renomeia o lançamento.
- Guarda-chuva prevalece inclusive sobre entrada exata cadastrada.
- Entre prefixos sobrepostos, usar o mais longo, conforme proposta mantida.
- A decisão inicial permitia padrão por nomes semelhantes, mas foi substituída no Design: o usuário escolheu somente nome normalizado exato e guarda-chuva, sem tolerar erros de escrita.
- Complemento confirmado pelo usuário: buscar primeiro nos estabelecimentos com padrões definidos para reduzir o trabalho da busca; consultar o histórico para categorização somente se nenhum padrão válido for aplicável. Padrão resolutivo encerra a busca sem consulta histórica, tanto no CSV quanto na lupa.
- Não usar algoritmo fuzzy, distância de edição ou limiar de similaridade. A matriz do Design deve verificar normalização exata, prefixos e rejeição de erros de escrita.

### Persistência

- Usuário aprovou tabela Dataverse própria para o dicionário, com nome, tipo, chave normalizada única e vínculo opcional à categoria.
- Não armazenar o dicionário como JSON em configurações existentes.

### Histórico e conflitos

- Usar despesas ativas de qualquer mês e categorias de despesa ativas.
- Padrão afeta sugestões, não modifica despesas já salvas.
- Se houver mais de uma categoria sem padrão resolutivo, nenhuma fica selecionada.
- Warning clicável abre pop-up para escolha entre categorias encontradas e permite tornar a escolha padrão.
- Definir padrão recalcula outras linhas equivalentes da prévia ainda não alteradas manualmente.
- Selecionar categoria comum não cria padrão implicitamente.

### Templates

- Na primeira resposta, o usuário não desejava adaptar templates.
- Após identificar a dependência com Notas de despesas, o usuário decidiu: “Pode excluir templates da aplicação, eles não são usados”.
- A decisão substitui a proposta de compatibilidade mínima: remover o módulo da aplicação.
- Não houve autorização para excluir tabela, registros ou vínculos remotos de templates.

## Propostas de fechamento registradas na especificação

Os seguintes detalhes tornam os fluxos testáveis, mas ainda dependem da revisão do documento:

- Prefixo é literal, incluindo `*`, e não curinga; normaliza caixa, acentos e espaços sem eliminar sua pontuação significativa.
- Não contornar uma regra de prefixo por semelhança para herdar seu padrão.
- Não misturar candidatos de precedência inferior quando uma identidade superior for reconhecida.
- A antiga proposta de conflito entre padrões semelhantes deixou de se aplicar após a exclusão da busca aproximada. Conflitos funcionais vêm das categorias históricas de uma identidade; duplicatas no dicionário são erro de integridade.
- Busca manual explicitamente acionada pode substituir seleção atual; resposta tardia não desfaz escolha feita depois do início da busca.
- Mudança de estabelecimento invalida sugestão automática anterior, preservando categoria escolhida manualmente.
- No CSV, falha de consulta não equivale a ausência de correspondência: bloquear revisão até repetir a análise com sucesso.
- Exclusão de Notas exige inventário de dependências, backup recuperável e ordem de implantação segura.

## Pontos para Design

- Persistência do dicionário e integridade de referências, conforme padrões existentes do projeto.
- Contrato determinístico de normalização e prefixos, sem tolerância a erros de escrita.
- Estratégia de consulta prioritária dos padrões, com leitura do histórico apenas quando necessária, paginação e estados assíncronos sem respostas obsoletas. Verificar ordem das chamadas e ausência de consulta histórica para resultados já resolvidos pelos padrões.
- Migração de campos, nomes lógicos exatos, tratamento de registros legados sem nome e regeneração de modelos/serviços.
- Dependências remotas da coluna Notas e sequência de publicação/exclusão.
- Destino de navegação da antiga URL de Templates, sem reexpor o módulo.

## Referências locais verificadas

- [Formulário de despesas](../../../PersonalApp/src/components/expenses/ExpenseFormDialog.tsx): `cr6ca_name` recebe a descrição atual; Notas são gravadas e propagadas.
- [Parser CSV](../../../PersonalApp/src/lib/csv-import.ts): arquivo já recebe Estabelecimento, mas o modelo intermediário o chama de `description`.
- [Importação](../../../PersonalApp/src/components/expenses/ImportExpensesDialog.tsx): revisão, categoria por linha/em lote, parcelas e checagem de duplicidade.
- [Despesas](../../../PersonalApp/src/pages/ExpensesPage.tsx) e [Dashboard](../../../PersonalApp/src/pages/DashboardPage.tsx): exibem o nome atual da despesa como Descrição.
- [Configurações](../../../PersonalApp/src/pages/SettingsPage.tsx): padrão local de gerenciamento de categorias.
- Templates (página/formulário removidos na implementação): a aplicação anterior copiava nome, categoria e Notas para despesa.
- [Rotas](../../../PersonalApp/src/App.tsx) e [navegação](../../../PersonalApp/src/components/layout/navigation.ts): expõem Templates.
- [Modelo gerado de despesas](../../../PersonalApp/src/generated/models/Cr6ca_expensesModel.ts): contém `cr6ca_name`, `cr6ca_notes` e vínculo de origem de template; ainda sem campo próprio da nova Descrição.

Estas referências documentam o fluxo descoberto sem duplicar o código. O schema e as dependências remotas não foram consultados nesta fase.

## Ideias adiadas

- Limpeza física dos dados e schema remoto de templates: requer escopo/autorização próprios.
- Recategorização retroativa em lote: fora desta melhoria.
