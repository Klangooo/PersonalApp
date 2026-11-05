# Design — Estabelecimentos e categorização de despesas

**Data:** 2026-10-30.  
**Status:** Expansão aplicada e cliente compatível validado localmente/publicado em 2026-10-30; smoke autenticado e contração pendentes.  
**Contrato:** [spec.md](spec.md). **Decisões:** [context.md](context.md).

Código e schema aditivo implementados após autorização e confirmação de backup pelo usuário. Plano/evidências em [tasks.md](tasks.md). App posteriormente publicado com autorização; sem commit ou exclusão física de Notas. Smoke autenticado e retirada de clientes antigos ainda pendentes. Os nomes inicialmente propostos abaixo foram confirmados na execução, conforme o registro seguinte.

### Contrato remoto confirmado na implementação

- Ambiente atual confirmado; `cr6ca_expense`/`cr6ca_expenses`, nome existente limitado a 100 caracteres e zero registros sem nome no preflight.
- `cr6ca_description`: Memo opcional de 2.000 caracteres, sem backfill. `cr6ca_name` recebeu o rótulo Estabelecimento, sem renomeação lógica.
- `cr6ca_merchant`/`cr6ca_merchants`, ID `cr6ca_merchantid`; nome e chave normalizada de 200 caracteres; Choice `100000000` exato e `100000001` guarda-chuva.
- Lookup `cr6ca_default_category`, navegação `cr6ca_Default_Category@odata.bind`, relacionamento `cr6ca_Category_Merchant_Default` com Delete Restrict. Chave composta confirmada Active.
- Round-trip isolado validou criação, atualização, limpeza explícita de padrão, duplicata rejeitada e exclusão protegida. Fixtures removidas por ID. Nenhuma despesa real foi escrita.
- `cr6ca_notes` e dados/vínculos remotos de templates permanecem. A API de dependências da coluna retornou lista vazia, mas o inventário de clientes/flows externos ainda não está completo.
- Invariantes de contagem e soma financeira conferidos antes/depois; hash canônico estável após expansão. O primeiro hash bruto não era canônico e não comprova igualdade campo a campo contra o estado anterior.

## 1. Decisões centrais

1. Reaproveitar `cr6ca_name` de despesas como Estabelecimento. Alterar seu rótulo, não o nome lógico e não os valores: a migração do conteúdo é semântica, sem regravar o histórico.
2. Adicionar uma coluna opcional própria para Descrição, sem copiar Notas e sem preencher registros anteriores.
3. Criar tabela Dataverse própria para o dicionário; não usar JSON em `appsettings`.
4. Reconhecer apenas nome normalizado exato ou prefixo guarda-chuva literal. Não usar fuzzy matching, IA ou distância de edição.
5. Resolver padrões antes de carregar qualquer histórico destinado à categorização. Um padrão válido evita a leitura histórica.
6. Usar um motor de regras puro compartilhado entre CSV e formulário; páginas coordenam interface e persistência, sem duplicar regras.
7. Carregar histórico completo somente sob demanda e compartilhar essa leitura dentro da sessão do diálogo. Não fazer uma consulta por linha do CSV.
8. Remover Templates da aplicação e excluir fisicamente apenas Notas de despesas, após implantação compatível e conferências.

## 2. Evidências, limites e pesquisa

### Evidência local

| Fonte | Consequência para o design |
|---|---|
| [ExpenseFormDialog](../../../PersonalApp/src/components/expenses/ExpenseFormDialog.tsx) | `cr6ca_name` já guarda o texto a preservar; o payload-base é compartilhado pelas novas ocorrências. Remover escrita/propagação de Notas sem introduzir propagação nova. |
| [csv-import](../../../PersonalApp/src/lib/csv-import.ts) | O CSV já possui Estabelecimento, chamado de `description` no modelo intermediário; separar `merchantName` de `description`. |
| [ImportExpensesDialog](../../../PersonalApp/src/components/expenses/ImportExpensesDialog.tsx) | Manter seleção, edição em lote, duplicidade e geração de parcelas; acrescentar barreira explícita de preparação. |
| [SettingsPage](../../../PersonalApp/src/pages/SettingsPage.tsx) | Reusar padrão de abas, listagem e diálogos, sem redesenho global. |
| [appsettings](../../../PersonalApp/src/lib/appsettings.ts) | Helpers atuais convertem falha em null/ignoram resultados de escrita; não reutilizar esse comportamento para a nova funcionalidade. |
| [best-fiis-data](../../../PersonalApp/src/lib/best-fiis-data.ts) | Há precedente de validar respostas, lançar erros explícitos e validar integridade antes de aceitar dados. |
| [CommonModels](../../../PersonalApp/src/generated/models/CommonModels.ts) e SDK instalado | `getAll` aceita `maxPageSize` e `skipToken`; resultado `IOperationResult` do SDK expõe `skipToken`. |
| [App](../../../PersonalApp/src/App.tsx) e [navigation](../../../PersonalApp/src/components/layout/navigation.ts) | Removidos rota funcional, item de navegação e antigos componentes exclusivos de templates que copiavam Notas para despesas. |
| [package.json](../../../PersonalApp/package.json) | Já há React, TypeScript, Radix/shadcn, Lucide e Vitest; nenhuma dependência nova é necessária. |

O MCP do Dataverse falhou por autenticação HTTP 401 e encerrou o transporte. Não houve consulta bem-sucedida ao schema remoto nem verificação de dependências remotas. Não tentar executar migração com base apenas nos modelos locais.

O CLI `pa` está disponível, mas não foram executadas chamadas remotas por ele nesta etapa. Não existe Context7 entre as ferramentas disponíveis. Após conferir código e documentação do projeto, foram consultadas fontes oficiais:

- [Paginação Dataverse](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/webapi/query/page-results): continuar pelo token; não usar `$skip` como paginação Dataverse.
- [Chaves alternativas](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/define-alternate-keys-entity): limite de tamanho do índice, estado de ativação e restrições de caracteres quando usados na URL.
- [Metadados de colunas](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/entity-attribute-metadata): nome lógico e rótulo são conceitos diferentes; reaproveitar coluna não exige renomear seu nome lógico.

Os nomes novos abaixo são propostas de schema, não nomes existentes verificados. Confirmar disponibilidade, publisher, tipos, limites, permissões e nomes de relacionamento antes de provisionar.

## 3. Modelo de dados

### 3.1 Despesas

| Campo | Tratamento |
|---|---|
| `cr6ca_name` existente | Rótulo Estabelecimento; preservar todos os valores e limite atual confirmado no preflight. Exigir texto não vazio na aplicação. |
| Nova coluna proposta `cr6ca_description` | Texto multilinha opcional, proposta de limite de 2.000 caracteres. Ausência = vazio; não semear o histórico. |
| `cr6ca_notes` existente | Excluir na fase final; nenhum conteúdo migra para Descrição. |
| Categoria, datas, valor, parcelas e grupo | Inalterados. Categoria obrigatória na gravação; null existe apenas na revisão. |
| Origem de template | Preservar dados/vínculo remoto; não excluir tabela ou relacionamento de templates. |

Usar tipos regenerados após criação da coluna. Escrita explícita de `""` para limpar Descrição na edição, com round-trip validado no Dataverse; não omitir o campo nesse caso. No domínio, leitura de null/ausente converte para string vazia.

Não tornar o schema do estabelecimento mais restritivo cegamente: primeiro inventariar legados sem nome. Eles permanecem intactos e devem ser corrigidos ao editar; novos cadastros/importações rejeitam nome vazio. O mecanismo de obrigatoriedade da aplicação não depende apenas do rótulo Business Required do Dataverse.

### 3.2 Dicionário

Nova tabela proposta: `cr6ca_merchant`, nome de exibição **Estabelecimentos**. Entity set, ID e nomes de navegação devem ser obtidos do schema real, não derivados por concatenação.

| Campo proposto | Tipo e regra |
|---|---|
| `cr6ca_name` | Nome/prefixo exibido, texto obrigatório; proposta de 200 caracteres. Não altera nomes de despesas. |
| `cr6ca_match_type` | Choice obrigatório: `exact` ou `prefix` no domínio. Códigos numéricos devem vir do schema criado. |
| `cr6ca_normalized_name` | Texto obrigatório calculado pela aplicação segundo o tipo, até 200 caracteres; não aceitar chave truncada. |
| `cr6ca_default_category` | Lookup opcional para Categorias. Só categoria ativa de Despesa é válida para sugestão. |
| ID, estado, `modifiedon` | Colunas de sistema; somente entradas ativas participam das buscas. |

Chave alternativa composta: `(cr6ca_match_type, cr6ca_normalized_name)`. Verificar tamanho máximo em bytes e ativação do índice antes de liberar CRUD. Os limites propostos ficam abaixo do teto de 900 bytes para texto Unicode de 200 caracteres mais Choice, sujeitos à validação do schema.

CRUD por GUID, não pela URL da chave alternativa: prefixos podem conter `*`, que tem restrições em URLs de alternate key. A chave serve para impedir duplicatas inclusive em criação concorrente.

Não persistir nome normalizado em despesas nem adicionar lookup obrigatório de estabelecimento: nomes livres e texto original continuam válidos. O vínculo com o dicionário é resolvido na busca, não na gravação da despesa.

Configurar relacionamento da categoria para impedir exclusão física enquanto houver entrada referenciando-a, sem cascata para o dicionário ou despesas. A interface de Categorias deve mostrar o erro e orientar remover/trocar o padrão. Inativação ou mudança do tipo da categoria invalida seu uso como padrão, com aviso visível e fallback ao histórico elegível.

### 3.3 Contratos de domínio propostos

Estes contratos orientaram o motor compartilhado implementado:

```typescript
type MerchantMatchType = "exact" | "prefix";

interface MerchantRule {
  id: string;
  name: string;
  normalizedName: string;
  matchType: MerchantMatchType;
  defaultCategoryId: string | null;
}

type MerchantIdentity =
  | { kind: "prefix"; key: string; ruleId: string; label: string }
  | { kind: "exact"; key: string; ruleId: string | null; label: string };

type CategoryResolution =
  | { status: "resolved"; identity: MerchantIdentity;
      categoryId: string; source: "default" | "history" }
  | { status: "unmatched"; identity: MerchantIdentity }
  | { status: "conflict"; identity: MerchantIdentity; categoryIds: string[] };

interface HistoryExpense {
  id: string;
  merchantName: string;
  categoryId: string | null;
}

interface CategorySelection {
  categoryId: string | null;
  origin: "empty" | "automatic" | "manual";
  revision: number;
}
```

Erro de transporte/integridade não é `unmatched`: rejeitar a operação e apresentar erro separado. Retornar junto da preparação avisos de referências inválidas, sem usar categorias inválidas na resolução.

## 4. Normalização e identidade

### Nome exato

1. Aplicar normalização Unicode NFD e retirar marcas combinantes.
2. Converter para minúsculas.
3. Substituir pontuação/símbolos por espaço, preservando letras e números.
4. Colapsar espaços e retirar espaços nas extremidades.
5. Rejeitar entrada cuja chave resulte vazia.

Exemplos: `CAFÉ CENTRAL`, `Cafe Central` e `Café-Central` geram `cafe central`. `Loja123` e `Loja 123` continuam diferentes: não inserir separação onde ela não existia.

### Prefixo guarda-chuva

Aplicar NFD, remoção de marcas, minúsculas e normalização de espaços, **preservando pontuação e símbolos**. Comparar por `startsWith` literal contra o nome tratado da mesma forma. Não interpretar `*`, `%` ou `?` como curingas, não usar regex montada a partir do prefixo.

Escolher o prefixo normalizado aplicável mais longo. Entradas de prefixos normalizados idênticos são impedidas pela chave única. Entrada exata pode coexistir com prefixo, mas não o sobrepõe.

Guarda-chuva sem padrão válido não cai na entrada exata nem no prefixo mais curto: consulta as categorias históricas dos nomes que começam com o prefixo escolhido. Isso mantém o escopo do grupo definido pelo usuário, incluindo nomes cobertos por prefixos mais específicos no histórico, sem herdar padrões dessas entradas.

### Matriz determinística

| Consulta | Referência/regra | Resultado |
|---|---|---|
| `Cafe Central` | Exato `CAFÉ CENTRAL` | Mesma identidade |
| ` Café-Central ` | Exato `Cafe Central` | Mesma identidade |
| `Mercado Centarl` | Exato `Mercado Central` | Diferentes |
| `Carrefur` | Exato `Carrefour` | Diferentes |
| `Loja 123` | Exato `Loja 124` | Diferentes |
| `Mercado Sol` | Exato `Mercado Sul` | Diferentes |
| `Amazon Prime` | Exato `Amazon` | Diferentes |
| `AIRBNB * ABC123` | Prefixo `AIRBNB *` | Mesmo grupo |
| `airbnb * XYZ789` | Prefixo `AIRBNB *` | Mesmo grupo |
| `AIRBNB XYZ789` | Prefixo `AIRBNB *` | Não corresponde |
| `PAGAMENTO AIRBNB * ABC123` | Prefixo `AIRBNB *` | Não corresponde |
| `AIRBNB * BR123` | Prefixos `AIRBNB *` e `AIRBNB * BR` | Vence `AIRBNB * BR` |
| `AIRBNB * ABC123` | Prefixo sem padrão e entrada exata com padrão | Usar histórico do prefixo |

## 5. Arquitetura e fluxo de consulta

### Camadas e responsabilidades

| Superfície proposta | Responsabilidade e reutilização |
|---|---|
| `src/lib/merchant-categorization.ts` | Funções puras de normalização, reconhecimento, agrupamento e resolução; sem React, HTTP ou escrita. |
| `src/lib/merchant-data.ts` | Adaptador tipado para serviço gerado do dicionário, paginação, validação de respostas e CRUD. Leitura de histórico mínimo pelo serviço de despesas existente. |
| `src/hooks/useMerchantCategorization.ts` | Coordenar sessão do diálogo, dados compartilhados, carregamento lazy do histórico, revisões e invalidação após alterações locais. Não persistir cache no navegador. |
| `src/components/expenses/CategoryConflictDialog.tsx` | Seleção entre candidatos, checkbox de padrão e gravação explícita da preferência. |
| `src/components/settings/MerchantSettings.tsx` | Listagem e diálogo de CRUD embutidos na aba Estabelecimentos de Configurações. |
| Formulário e importador existentes | Consumir o mesmo hook/motor; controlar campos e gravação das despesas. |

Manter funções e tipos pequenos nesses módulos; não criar nova biblioteca genérica, context global, framework de regras ou store compartilhado para este escopo.

### Fluxo comum

1. Validar o nome antes de buscar.
2. Carregar dicionário ativo completo e categorias ativas de despesa. Não disparar histórico em paralelo com o dicionário.
3. Reconhecer o guarda-chuva mais longo; se não houver, localizar entrada exata pela chave normalizada.
4. Se a identidade reconhecida tiver padrão válido, produzir `resolved/default` imediatamente.
5. Se o padrão estiver inválido, emitir aviso; se não houver padrão, prosseguir normalmente.
6. Para identidades não resolvidas, solicitar uma única leitura compartilhada de todo o histórico ativo mínimo, sem filtro de mês.
7. Agrupar categorias por nome exato normalizado ou prefixo escolhido. Desconsiderar categorias não elegíveis e nomes vazios.
8. Deduplicar IDs de categoria: zero = `unmatched`; uma = `resolved/history`; duas ou mais = `conflict`.

No caso sem entrada no dicionário, criar apenas identidade de domínio, sem gravação automática. Só salvar entrada quando o usuário confirmar um padrão ou usar o CRUD de Configurações.

### Paginação e completude

- Dicionário, categorias e histórico novos desta funcionalidade devem consumir todas as páginas, com ordenação estável por ID e tamanho de página de até 5.000.
- Passar o `skipToken` recebido para a página seguinte, mantendo filtro/select/order. Não usar `skip`, não usar `count` limitado como prova de completude e não encerrar por tamanho de página menor que o solicitado quando houver continuação.
- Verificar `success`, formato de `data`, IDs e token repetido. Qualquer falha invalida a leitura inteira; não sugerir com histórico parcial.
- Seleção histórica mínima: `cr6ca_expenseid`, `cr6ca_name`, `_cr6ca_category_value`; filtro `statecode eq 0`. Não carregar valores, Notas, nova Descrição ou datas para categorizar.
- O dicionário usa os campos necessários ao domínio, incluindo lookup e tipo; nomes lógicos exatos serão confirmados na geração.
- Não reutilizar a lista do mês da página nem o recorte de datas usado pela duplicidade.

### Desempenho verificável

- Todos os nomes resolvidos por padrão: **zero consultas históricas para categorização**, inclusive em CSV.
- CSV com nomes sem padrão: **uma leitura lógica completa do histórico**, compartilhada por todas as linhas; quantidade de chamadas de rede corresponde às páginas, não à quantidade de linhas.
- Colapsar buscas concorrentes sobre a mesma Promise dentro da sessão; descartar essa referência em falha para permitir nova tentativa.
- Indexar histórico exato com `Map<normalizedName, Set<categoryId>>`; avaliar cada prefixo distinto pendente uma vez por leitura, reutilizando o resultado para suas linhas.
- Não prometer latência fixa sem dados e medição reais; o critério obrigatório é ordem/quantidade de consultas e ausência de leitura histórica no caminho com padrão.
- Duplicidade do CSV continua independente: suas consultas de despesas não contam como consultas de categorização e não são dispensadas pelo padrão.

### Validade do cache

Cache somente na sessão aberta do diálogo. Reabrir carrega dados atuais. Após CRUD do dicionário ou alteração de categorias no mesmo app, invalidar o snapshot correspondente. Após salvar padrão pelo pop-up, recarregar/confirmar o dicionário antes de recalcular linhas.

Após importação parcial, invalidar histórico antes de nova análise, pois alguns registros podem ter sido criados. Não redesenhar a política de retomada da importação neste escopo. Não oferecer garantia de sincronização entre abas ou snapshot transacional: app de uso pessoal, sem escrita multiusuário presumida.

## 6. Estados da interface e concorrência

### Cadastro manual

- Ordem: Estabelecimento, Descrição opcional, Valor, Data, Categoria, Tipo e campos de parcelas. Sem Notas.
- Categoria tem seletor e botão Lucide `Search` ao lado; a lupa executa consulta, não o `onChange`/`onBlur`.
- Na edição, carregar categoria salva como escolha manual, sem consulta automática. A lupa pode reutilizar o mesmo fluxo se exposta na edição; não é necessária para cumprir o cadastro novo.
- Estado da busca: `idle | loading | ready | error`; resultado independente da seleção atual.
- No clique, capturar revisão de nome, seleção e sessão. Se nenhuma escolha manual ocorrer depois, aplicar o resultado mesmo sobre seleção anterior. Isso torna o clique uma solicitação explícita de substituição.
- Mudar nome incrementa revisão, descarta conflito/sugestão anteriores e limpa apenas seleção automática. Não inicia nova busca.
- Selecionar categoria incrementa revisão e marca `manual`; resposta pendente não a altera.
- Fechar ou salvar invalida a sessão; retorno tardio não atualiza formulário reaberto.
- Falha mostra mensagem junto ao campo e permite tentar novamente ou selecionar manualmente.

### CSV

Estados: `empty → preparing → ready → importing`; `preparing` pode ir para `error`, com nova tentativa explícita.

- `preparing` cobre leitura, parse, categorização de todas as linhas válidas e verificação de duplicidade. Somente publicar uma prévia editável quando todas terminarem com sucesso.
- Durante preparação: região `aria-busy`, indicação “Analisando estabelecimentos e duplicatas…”, controles de revisão desabilitados e botão Cancelar disponível.
- Novo arquivo/cancelamento incrementa ID da sessão; ignorar todas as respostas antigas. Não pressupor suporte a `AbortSignal` que não consta dos serviços gerados.
- Cada linha guarda `merchantName`, `description`, seleção com origem/revisão, resultado e estado de busca.
- Alterar Estabelecimento refaz a categorização da linha; não altera Descrição. Categoria manual é preservada; automática é invalidada.
- Prévia pode continuar editável nas outras linhas durante recálculo pontual; Importar fica bloqueado enquanto qualquer linha selecionada estiver pendente ou inválida.
- Seleção em lote marca todas as linhas atingidas como `manual`, inclusive as desmarcadas se esse for o comportamento do controle existente.
- Ao concluir padrão no pop-up, recalcular linhas equivalentes sem escolha manual; não mudar status de inclusão, tipo, duplicidade ou texto original.
- Durante gravação de despesas, bloquear edições/novo padrão para manter payloads consistentes. Ignorar callbacks antigos após fechamento.

### Estado comum da categoria

| Situação | Campo e feedback |
|---|---|
| Sem busca no cadastro | null, “Selecione uma categoria” |
| Padrão ou histórico único | Categoria preenchida, indicação discreta da origem |
| Sem correspondência | null, “Nenhuma categoria encontrada. Selecione uma categoria.” |
| Conflito | null, warning clicável e texto “Mais de uma categoria encontrada” |
| Escolha manual | Seleção mantida; conflito deixa de bloquear a despesa, sem novo padrão |
| Padrão com referência inválida | Aviso explícito e resultado do histórico elegível, se consulta tiver sucesso |
| Erro | Mensagem e ação de nova tentativa; não apresentar como ausência de correspondência |

## 7. Diálogos e Configurações

### Resolução de conflito

- Reusar `Dialog`, `Select`, `Button` e labels existentes; título “Resolver categoria”.
- Mostrar nome original e identidade alvo: “Padrão para AIRBNB * (guarda-chuva)” ou o estabelecimento exato.
- Listar somente categorias distintas e válidas do conflito, ordenadas por nome para leitura; ordenação não implica preferência.
- Opção “Usar como categoria padrão deste estabelecimento” desmarcada por padrão, usando checkbox nativo estilizado, sem instalar dependência.
- Sem checkbox, confirmar só aplica categoria à linha atual como manual.
- Com checkbox, criar/atualizar exatamente a regra da identidade reconhecida; guardar padrão no prefixo se ele existir, nunca numa entrada exata subordinada.
- Se não houver entrada exata, usar nome da despesa para exibição e sua chave normalizada para identidade. Confirmação de conflito de chave concorrente exige recarregar e informar o usuário; não sobrescrever silenciosamente.
- Não fechar antes da confirmação de gravação e releitura. Falha mantém seleção e diálogo aberto.
- Persistência bem-sucedida com falha na atualização das outras linhas deve informar “Padrão salvo; não foi possível atualizar a prévia” e permitir recálculo, sem fingir rollback da gravação.
- Desabilitar confirmação duplicada durante escrita. Categoria excluída/inativada enquanto o diálogo está aberto exige nova validação antes de gravar.

### Aba Estabelecimentos

- Inserir em Configurações, mantendo Categorias e preferências existentes.
- Tabela desktop e cards mobile: Nome/prefixo, Tipo, Categoria padrão, Editar e Excluir.
- Botão “Novo estabelecimento”. Formulário: Nome/prefixo obrigatório, Tipo obrigatório, Categoria padrão opcional com opção “Sem padrão”.
- Ajuda contextual de guarda-chuva com exemplo `AIRBNB *`; esclarecer que `*` faz parte do prefixo literal.
- Validar nome, chave normalizada não vazia, limite real e duplicata antes do envio; a chave alternativa fornece a proteção definitiva no banco.
- Ao editar tipo/nome, recalcular chave e explicar mudança do alcance das sugestões; não regravar despesas.
- Excluir pede confirmação “Remover regra? As despesas existentes não serão alteradas.”
- Entradas com categoria inválida exibem aviso e permitem corrigir/remover padrão. Nenhuma seleção fictícia.
- Mostrar loading, estado vazio, erro de leitura com retry e erro de escrita no próprio diálogo.

### Acessibilidade e continuidade visual

Manter paleta, tipografia, tema e componentes atuais. As recomendações da skill UI/UX servem para acessibilidade/interação, não justificam trocar identidade visual ou adicionar React Hook Form/Zod.

- Estabelecimento recebe foco inicial pelo mecanismo do Dialog; ordem de Tab acompanha a ordem visual.
- Lupa: botão com nome acessível “Buscar categoria pelo estabelecimento”; warning: “Resolver conflito de categoria”. Ícone pequeno dentro de alvo de toque de pelo menos 44 × 44 px.
- Dialog de conflito devolve foco ao acionador ao fechar; foco preso no diálogo ativo.
- Não depender só da cor para conflito/erro; texto associado por `aria-describedby`, anúncio de resultado/erro e foco visível.
- Em mobile, campos empilhados; informações longas quebram linha. Manter a rolagem própria da prévia CSV, sem provocar overflow na página.
- Preservar tema claro/escuro e respeitar redução de movimento; nenhum efeito visual novo necessário.

## 8. CSV, gravação e superfícies existentes

Alterar `CsvImportRow` para separar `merchantName` e `description`; não manter o antigo `description` com dois sentidos. Validar quatro ou cinco colunas posicionais e preservar dados originais de estabelecimento, exceto o trim já existente na importação.

O parser atual faz `split(";")`; com Descrição livre isso pode truncar conteúdo. Adaptar tokenização local para CSV com delimitador `;`, aspas duplas, escape `""` e quebras dentro de campo entre aspas. Não instalar biblioteca só para esse escopo. Rejeitar aspas não fechadas e quantidade inesperada de colunas com mensagem/linha, em vez de truncar silenciosamente.

Preservar BOM, line endings, arquivo legado, cabeçalho, linhas vazias, parsing financeiro, exclusão de valores não positivos e regras de parcelas. Descrição ausente/vazia é válida. Testar `Descrição = "Itens; limpeza"` e aspas escapadas, além do formato bancário atual.

Revisar as superfícies:

| Superfície | Ajuste |
|---|---|
| Formulário | Novo estado `merchantName`/`description`; payload tipado, sem casts amplos novos; limpar descrição explicitamente. |
| Geração fixa/parcelada | Copiar os dois campos e categoria do payload-base para novas ocorrências; preservar datas/grupos/quantidades. |
| Edição de séries | Retirar Notas da propagação; manter propagação de valor existente, sem propagar os novos campos/categoria. |
| Importador | Ambos os campos editáveis; manter checagem de duplicidade por data/valor independente dos textos. |
| Lista desktop/mobile | Estabelecimento como principal; Descrição secundária quando preenchida; ler a nova coluna e retirar Notas do select/render. |
| Ranking do Dashboard | Trocar rótulo Descrição por Estabelecimento; `cr6ca_name` continua como fonte, sem exigir carregar a descrição opcional. |
| Orçamento/Patrimônio | Não adicionar consultas de categorização. Não remover Notas de metas/ajustes/receitas por busca textual indiscriminada. |
| Configurações/Categorias | Inserir dicionário e apresentar corretamente bloqueio de exclusão por referência. |
| Templates | Remover página, formulário exclusivo, rota funcional, item/imports e fonte gerada não usada por outros consumidores. Redirecionar `#/templates` para `#/expenses` com replace, sem disponibilizar criação por template. |

Desconectar fonte de templates pelo CLI e regenerar exports/configurações, sem excluir tabela remota nem vínculo de origem das despesas. Preservar artefatos gerados que ainda sejam necessários por relacionamento; não remover campos remotos só para evitar nomes de template no contrato.

## 9. Plano de migração e implantação

### M0 — Preflight obrigatório, somente leitura

Confirmar ambiente alvo explicitamente na execução, permissões, publisher e schema real; não confiar em manifesto antigo. Inventariar:

- Tipo, tamanho, obrigatoriedade e rótulos reais de `cr6ca_name`/`cr6ca_notes`.
- Contagem de despesas ativas/inativas, nomes vazios, Notas preenchidas, IDs, valores, datas, categorias, grupos, parcelas e vínculo de origem.
- Dependências da coluna Notas de despesas: forms, views, regras, soluções, automações/flows e clientes mantidos.
- Existência/conflito dos nomes novos propostos e política de exclusão do lookup de categoria.
- Clientes/versões antigos que precisem sair de uso antes da remoção física.

Falha de autenticação ou dependência não tratada bloqueia a operação destrutiva. Não é uma autorização para remover/desativar flows ou dependências desconhecidas.

### M1 — Backup e expansão

1. Fazer backup recuperável do ambiente/schema e exportação controlada dos dados relevantes, incluindo Notas; conferir contagens e recuperação antes da exclusão.
2. Armazenar backup fora do Git e com proteção apropriada aos dados pessoais; documentar localização/acesso sem copiar conteúdo financeiro para a especificação.
3. Criar Descrição opcional vazia e a tabela/lookup/chave do dicionário. Aguardar chave ativa e validar permissões CRUD.
4. Atualizar somente rótulo de `cr6ca_name` para Estabelecimento. Não mass-update dos registros, não popular nova Descrição, não limpar Notas ainda.
5. Gerar fontes/modelos/serviços via ferramenta do projeto e conferir compatibilidade de assinaturas com o SDK instalado.

### M2 — Cliente compatível e verificação

1. Publicar versão que usa Estabelecimento/Descrição e dicionário, não consulta/grava Notas de despesas e não expõe Templates.
2. Validar fluxos essenciais e preservar backup. Durante transição, Notas pode continuar no contrato gerado sem consumo pelo app até a exclusão.
3. Garantir retirada/recarregamento de clientes antigos e resolver dependências autorizadas antes de contrair schema.
4. Bloquear exclusão se houver cliente mantido ou dependência ainda usando a coluna; não garantir compatibilidade com versão antiga.

### M3 — Exclusão e geração final

1. Somente após os gates anteriores e autorização de execução, excluir fisicamente `cr6ca_notes` **da tabela de despesas** e publicar customizações.
2. Regenerar contrato de despesas sem a coluna, construir/publicar versão final conforme processo do projeto e executar smoke test.
3. Conferir igualdade dos dados financeiros e nomes, contagens e vínculos antes/depois; confirmar nova Descrição vazia nos registros anteriores, salvo edições legítimas feitas após M2.
4. Confirmar que tabelas e registros de templates e Notas de outras entidades permanecem intactos.

As etapas de publicação são um plano futuro; nenhuma delas é executada pela criação deste documento.

### Recuperação

- Antes de M3, restaurar versão compatível e corrigir novos componentes sem perda dos nomes originais.
- Depois de M3, retornar ao cliente antigo exige restaurar schema e conteúdo de Notas pelo backup verificado, com plano explícito para preservar escritas posteriores. Recriar coluna vazia não recupera dados.
- Não descrever exclusão como reversível sem restauração. Não prometer restauração granular se o mecanismo de backup disponível só permitir restaurar ambiente.

## 10. Tratamento de erros

| Cenário | Resposta |
|---|---|
| Dicionário/categorias indisponíveis | Não buscar histórico como fallback silencioso; manual permite seleção direta, CSV mantém preparação em erro com retry. |
| Padrão válido e histórico indisponível | Não consultar histórico; resolução por padrão continua independente. Duplicidade do CSV pode falhar separadamente. |
| Falha em página do histórico | Descartar leitura parcial; nenhuma inferência com dados incompletos. |
| Categoria do padrão inválida | Avisar, desconsiderar padrão e consultar histórico elegível, respeitando guarda-chuva. |
| Duplicata de identidade no banco | Erro explícito de integridade, sem escolher “primeiro”; CRUD informa entrada existente após recarregar. |
| Escrita falhou | Não fechar diálogo nem anunciar sucesso; preservar dados para correção/retry. |
| Gravação confirmou, releitura falhou | Informar estado confirmado e falha de atualização; verificar antes de repetir create. |
| Nome vazio/inválido | Erro junto ao campo, sem busca/gravação. |
| Resultado assíncrono obsoleto | Descartar por revisão/sessão; não mostrar erro de uma sessão encerrada. |
| Dependência remota de Notas | Parar a exclusão e apresentar dependências; não remover recursos não autorizados. |

## 11. Verificação planejada

Usar Vitest, build/type-check e lint existentes. Não adicionar infraestrutura de teste ou dependências. Validação visual futura com serviços simulados pode testar desktop/mobile sem gravar finanças reais; validação de schema/CRUD remoto deve usar fixtures isoladas autorizadas e removê-las de forma direcionada.

| Área | Critérios mensuráveis |
|---|---|
| Normalização | Matriz da seção 4 completa, incluindo acentos, espaços, pontuação, Unicode e rejeição de erros de escrita. |
| Precedência | Prefixo vence exato; mais longo vence curto; prefixo sem padrão busca seu histórico e não herda padrão subordinado. |
| Resolução | Zero/uma/múltiplas categorias; categorias inválidas fora do conjunto; parcelas repetidas não influenciam por frequência. |
| Consulta | Zero histórico com padrão válido; uma leitura lógica paginada para CSV misto; ordem dicionário → histórico. |
| Paginação | Pelo menos duas páginas, token repetido, falha posterior e categoria conflitante existente só na última página. |
| Estado | Troca de nome/arquivo/fechamento, seleção em lote, edição manual durante busca e nenhuma sobrescrita tardia. |
| Conflito | Seleção local vs padrão, falha de escrita, releitura e propagação apenas às linhas não manuais. |
| CSV | Legado/novo, descrição vazia, campo com `;`/aspas/quebra entre aspas e ausência de truncamento silencioso. |
| Séries | Campos em todas as novas ocorrências; edição não propaga estabelecimento/descrição/categoria; duplicidade inalterada. |
| Dicionário | CRUD persistente, nome vazio, duplicatas, chave ativa, referência inválida e exclusão protegida de categoria. |
| Migração | Contagens e dados invariantes, coluna nova sem backfill, ausência física de Notas de despesas, demais Notas intactas. |
| Templates | Ausente em menus e rota redirecionada; tabela/vínculos remotos preservados. |
| Acessibilidade | Foco inicial, teclado, nomes dos botões, anúncios, alvos de toque e temas claro/escuro. |

A conferência deste Design é documental. Nenhum desses testes funcionais ou de migração foi executado nesta etapa.

## 12. Rastreabilidade

| Requisitos | Seções do Design |
|---|---|
| EXP-MER-01 a 04 | 3.1, 6, 8, 9 |
| EXP-MER-05 | 6, 8, 11 |
| EXP-MER-06 | 8, 9 |
| EXP-MER-07 a 10 | 3, 4, 5 |
| EXP-MER-11 e 12 | 5, 6, 10 |
| EXP-MER-13 e 14 | 5, 6 |
| EXP-MER-15 a 17 | 6, 7 |
| EXP-MER-18 e 19 | 3.2, 5, 7, 10 |

Cobertura: 19 requisitos mapeados; nenhum implementado.

## 13. Gates antes de Tasks/execução

- Design aceito como base para tasks pelo pedido do usuário em 2026-10-30; manter normalização/prefixos documentados.
- Na execução, restaurar acesso de leitura ao ambiente e verificar schema/dependências antes de provisionar ou excluir.
- Confirmar nomes reais e limites, criação/ativação da chave e política de referência de categoria.
- Verificar backup/recuperação e retirada de clientes incompatíveis antes de excluir Notas.
- Tasks atômicas e dependências criadas em [tasks.md](tasks.md): schema expansivo, regras/adaptador, UI/CSV, remoção de Templates e migração final com seus gates. Aprovar execução separadamente; o plano não executa operações.
