# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

It is preconfigured to work with Power Apps Code Apps.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

## Deploy (Power Apps)

### Carteira: Melhores FIIs

- A aba **Melhores FIIs** permite salvar exatamente 7 tickers diferentes por mês e corrigir os meses da janela atual (mês corrente + três anteriores). Um ticker não precisa estar cadastrado na carteira.
- Ao editar, deixe os sete campos vazios para remover a seleção daquele mês; se a lista for mantida, preencha todos os sete campos. Submissões parcialmente preenchidas são rejeitadas.
- Os tickers são normalizados com o sufixo `.SA` (por exemplo, `VCJR11.SA`); entradas históricas sem `.SA` são aceitas e canonicalizadas ao carregar/salvar. A comparação de destaque trata os tickers da carteira com e sem o sufixo como equivalentes.
- Presenças seguidas somam `1 → 2 → 3 → 4`; a primeira ausência zera os pontos, as seguintes reduzem para `-1 → -2`. Ao reaparecer, o FII recomeça em 1. Mês sem lista salva não altera a sequência.
- O ranking contém até 15 FIIs, inclusive com pontos não positivos se houver posições disponíveis. Desempates usam última aparição e ticker. A situação (novo, repetido ou ausente da última lista salva), as aparições e os pontos são mostrados no próprio ranking; candidatos fora do top 15 não aparecem na aba.
- O cadastro/edição dos 7 tickers é acessado pelo botão da aba e abre um modal com seletor limitado aos quatro meses da janela.
- A sugestão de redistribuição mantém as metas das categorias; dentro de FIIs, distribui a meta entre os fundos do ranking com pesos `N..1` por posição, incluindo fundos ainda não possuídos. Sugere venda integral dos FIIs fora do ranking, sem executar operações ou calcular cotas.
- O detalhamento por FII substitui a sugestão agregada daquela categoria nos totais, sem dupla contagem. Valores-meta individuais somam exatamente a meta da categoria em centavos; a meta de FIIs continua configurável (não fixa em 25%).
- Sem ranking ou cotação válida, as operações de FIIs são suspensas e a simulação das outras categorias é identificada como parcial. Com mês atual pendente e ranking disponível, a referência usada aparece no aviso.
- Enquanto faltar a seleção do mês atual, um sino vermelho aparece na aba. O ranking usa a última lista salva dentro da janela. Na carteira normal, FIIs com posição positiva fora do ranking recebem indicação amarela; nenhum destaque é aplicado sem listas ou durante falha de leitura.
- Persistência reutiliza a fonte `fcappsettings` já conectada, sem novo schema ou Flow: uma linha `best_fiis_YYYY-MM` com array JSON dos tickers e ID mensal determinístico. Não excluir/inativar essas linhas como se fossem configurações descartáveis. Meses antigos ficam salvos, fora da tela e do cálculo.
- Para publicar, manter a fonte Dataverse de configurações e as permissões de leitura/criação/atualização existentes. Não é necessária migração nem preenchimento automático: outubro/2026 pode ser o primeiro mês.
- Contrato, decisões e evidências: [especificação](../.specs/features/portfolio-best-fiis/spec.md), [contexto](../.specs/features/portfolio-best-fiis/context.md) e [tasks](../.specs/features/portfolio-best-fiis/tasks.md).

### Carteira: saldo consolidado RF

- A sugestão de redistribuição abre com aporte novo `0`, permitindo simular retiradas e reaplicações do saldo atual sem dinheiro adicional. A simulação não registra operações; aporte negativo ou campo vazio bloqueiam o cálculo.
- O Flow RF atualiza saldo/data-base no ativo; aportes registram entradas e não são reprocessados pelo agendamento. Resgates preservam taxas e reduzem o saldo e o custo remanescente.
- O Flow de cotações preserva quantidade e preço médio. Ambos mantêm o agendamento semanal de sexta-feira às 23:30 no fuso de São Paulo.
- A limpeza de registros foi cancelada. A remoção de schema foi restrita aos seis campos obsoletos e à fila antiga, que estava vazia. Não executar scripts de limpeza no deploy.
- Publicar este app antes de cadastrar novos ativos RF: a versão antiga depende de campos de aportes removidos. O deploy do app e o aceite funcional ficam com o usuário.
- Depois de regenerar `fcassets` ou `fcrfcontributions` com o CLI atual, conferir `update`/`delete` dos services: o gerador inclui `partitionId`, mas o SDK instalado não aceita esse argumento. Manter as assinaturas de três argumentos em `updateRecordAsync` e dois em `deleteRecordAsync`, como nos demais services; não alterar dependências apenas para essa incompatibilidade do gerador.
- Contrato financeiro e detalhes do cálculo composto nativo: [design da melhoria](../.specs/features/portfolio-withdrawals/design.md).

1. Build:

```powershell
npm run build
```

2. Deploy:

```powershell
npx power-apps push
```

### Certificado TLS (quando ocorrer `UNABLE_TO_GET_ISSUER_CERT_LOCALLY`)

Usar a cadeia de certificados corporativa do sistema no mesmo terminal/sessão, mantendo a validação TLS:

```powershell
$env:NODE_TLS_REJECT_UNAUTHORIZED='1'
$env:NODE_USE_SYSTEM_CA='1'
npx power-apps push
```

Se a cadeia continuar indisponível, corrigir os certificados com o administrador. Não desabilitar a validação TLS.

## Estabelecimentos e categorias de despesas

- **Estabelecimento** é obrigatório e recebe o foco inicial. Os textos históricos foram preservados nesse campo; a nova **Descrição** é opcional e começa vazia. Notas não é mais exibido nem gravado em despesas.
- A lupa ao lado de Categoria busca sob demanda; digitar não inicia a busca no formulário. Uma seleção manual sempre prevalece, inclusive diante de uma resposta atrasada.
- O dicionário em **Configurações → Estabelecimentos** permite criar, editar e remover nomes comuns ou guarda-chuvas, com categoria padrão opcional. Alterações não modificam despesas já salvas.
- Nomes comuns são comparados sem diferenças de caixa, acentos, pontuação e espaços. Não há tolerância a erros de escrita. Guarda-chuvas usam prefixo literal: `AIRBNB *` reconhece `AIRBNB * ABC123`; o `*` não é um curinga. O prefixo mais longo prevalece sobre nomes exatos e prefixos menores.
- Um padrão válido é consultado **antes** do histórico e evita a consulta histórica de categorização. Sem padrão válido, a busca considera todas as despesas ativas, de qualquer mês, e categorias ativas de Despesa.
- Uma categoria histórica é sugerida; nenhuma correspondência deixa o campo vazio. Mais de uma categoria gera um aviso clicável: escolha uma para a despesa e, opcionalmente, marque-a como padrão. A escolha comum não cria um padrão silenciosamente.
- A prévia CSV só fica editável depois da categorização e da checagem independente de duplicidade. Salvar um padrão atualiza as linhas equivalentes que não tenham escolha manual. Categoria continua obrigatória para salvar/importar.

CSV com separador `;`, nos dois formatos:

```csv
Data;Estabelecimento;Valor;Parcela
30/10/2026;Mercado Central;R$ 50,00;
```

```csv
Data;Estabelecimento;Valor;Parcela;Descrição
30/10/2026;Mercado Central;R$ 50,00;;"Frutas; legumes"
```

Aspas, aspas escapadas (`""`) e quebras dentro de campos entre aspas são aceitas. Limites: Estabelecimento de despesa 100 caracteres, Descrição 2.000 e nome/prefixo do dicionário 200. Valores negativos/zero continuam ignorados; parcelas mantêm o formato `N de M`.

### Publicação em etapas

1. A expansão autorizada já criou `cr6ca_description` e `cr6ca_merchant`, com chave composta ativa e proteção de categorias referenciadas. O nome lógico `cr6ca_name` e os valores históricos não foram regravados.
2. Cliente compatível publicado com autorização em 30/10/2026. Ele não depende de Notas nem do módulo Templates. O endereço antigo de Templates redireciona para Despesas; tabela, registros e vínculos remotos de templates permanecem. [Abrir aplicativo](https://apps.powerapps.com/play/e/48fe6f65-19de-eb89-ae65-f3045614b74e/app/16517052-9248-4e2a-a08f-a21a60efdb33). Smoke autenticado ainda pendente; navegador integrado não concluiu o login.
3. Só depois de retirar clientes antigos, inventariar dependências e confirmar backup recuperável/autorização destrutiva, excluir fisicamente `cr6ca_notes` de despesas. **Essa exclusão ainda não foi executada.**
4. Regenerar os contratos e publicar a versão final. Recriar uma coluna vazia não recupera Notas; a restauração depende do backup e deve considerar escritas posteriores.

Após regenerar despesas/estabelecimentos, conferir a incompatibilidade conhecida do gerador com `partitionId`: SDK instalado aceita três argumentos no update e dois no delete.

Contrato, plano e evidências: [spec](../.specs/features/expense-merchants-categorization/spec.md), [design](../.specs/features/expense-merchants-categorization/design.md) e [tasks](../.specs/features/expense-merchants-categorization/tasks.md).

## Competência e ordenação de despesas

- Despesas fixas, variáveis e parceladas são contabilizadas pelo mês-calendário da ocorrência: uma despesa de 28/10 pertence a outubro, sem corte no dia 26.
- A mesma regra vale para Despesas, Dashboard, Orçamento e Patrimônio, inclusive no histórico. Não há migração, regravação de datas ou necessidade de reimportar despesas. Os marcos históricos próprios do Patrimônio permanecem.
- Uma compra parcelada em 28/09 tem a primeira parcela em setembro, a segunda em outubro e a terceira em novembro. A data exibida nas parcelas continua sendo a data original da compra, pela funcionalidade existente.
- A lista de Despesas, em desktop e mobile, usa a data exibida em ordem decrescente. Assim, a parcela de outubro de uma compra em 20/09 fica abaixo das compras de outubro, não entre os dias 19/10 e 21/10.
- Cadastro, geração de séries e detecção de duplicidade no CSV permanecem inalterados. Rankings por valor no Dashboard continuam ordenados por valor.
- Contrato, decisões e evidências: [especificação](../.specs/features/expense-calendar-month/spec.md), [contexto](../.specs/features/expense-calendar-month/context.md) e [tasks](../.specs/features/expense-calendar-month/tasks.md).

## Pesquisa de despesas

- A pesquisa filtra enquanto você digita, sem Enter ou seleção de campo, dentro do mês, categoria e tipo selecionados.
- Busca trechos completos de estabelecimento, descrição, data exibida ou valor. Ignora caixa e acentos; não divide palavras entre campos.
- Exemplos: `cafe`, `05/11`, `1500,50`, `1500.50` ou `R$ 1.500,50`. Nas parceladas, a data pesquisada é a original exibida, não a competência.
- A descrição permanece abaixo do estabelecimento, sem coluna nova, e também é pesquisável.
- Lista desktop/mobile e os três resumos usam os mesmos resultados. Limpar a pesquisa restaura as despesas dos filtros atuais; trocar filtros preserva o texto digitado.
- A filtragem é local após carregar todas as páginas do conjunto; digitar não consulta o Dataverse.
- Contrato e evidências: [especificação](../.specs/features/expense-series-search/spec.md), [contexto](../.specs/features/expense-series-search/context.md) e [tasks](../.specs/features/expense-series-search/tasks.md).

## Edição do total de parcelas

- Aumentar o total adiciona somente as parcelas ao final da série; parcelas anteriormente excluídas não são recriadas.
- Reduzir o total remove números acima do novo limite, com confirmação, e não permite um total menor que o número da parcela aberta. Cancelar a confirmação não salva nenhum campo.
- Todas as parcelas mantidas recebem o novo denominador. Valores históricos permanecem; o valor editado continua sendo por parcela e a propagação existente para futuras é preservada.
- A edição de séries e a exclusão de parcelas usam exclusividade entre abas compatíveis do mesmo navegador/origem. **Não ajuste a mesma série simultaneamente em outros dispositivos ou clientes antigos**: não há proteção entre dispositivos.
- Se o navegador não oferecer Web Locks ou o armazenamento necessário estiver indisponível, o ajuste é bloqueado antes de gravar.
- Falhas parciais mantêm a operação pendente no armazenamento local. Reabra uma parcela da série e use **Retomar ajuste pendente**; não limpe os dados do navegador durante a recuperação. Novas edições/exclusões ficam bloqueadas enquanto houver ajuste pendente.
- Retomadas reutilizam os IDs das novas parcelas e verificam o estado persistido antes de concluir. Não há transação global ou rollback automático.
- A descrição continua no layout atual. Não é necessário alterar schema para estas melhorias.

## Importação de fatura CSV (despesas parceladas)

- Ao importar uma linha marcada como parcelada (`N de M`), o app gera automaticamente todas as parcelas da compra (da `1` até a `M`), distribuídas mês a mês.
- A descrição de cada linha pode ser editada antes da importação (o valor inicial vem do CSV).
- Para parceladas, a checagem prioriza **estabelecimento completo normalizado + total de parcelas + valor de cada parcela com diferença de até R$ 0,10**, inclusive. Ignora caixa, acentos, pontuação e espaços redundantes; não usa descrição nem guarda-chuvas de categoria. A parcela atual pode ser diferente (`2/10` e `3/10`), assim como as datas de cobrança.
- Se não houver coincidência nessa regra, mantém **data exibida da compra + valor exato em centavos** como alternativa. A regra de despesas não parceladas permanece inalterada. Ambas também verificam linhas anteriores do próprio CSV.
- A consulta percorre todas as páginas e inclui parcelas armazenadas depois da janela de datas do arquivo, para reconhecer compras com parcelas restantes em outros meses. Mantém a limitação existente de reconstrução da data original no fim do mês.
- Possíveis duplicatas são sinalizadas e desmarcadas por segurança. Para importar uma compra legítima coincidente, selecione a linha novamente: antes de gravar, a checagem será repetida com o estabelecimento/tipo revisados e exigirá confirmação explícita para importar mesmo assim. Cancelar desmarca as coincidências e não grava nada. Confirmar pode gerar novamente todas as parcelas; a regra é um alerta, não uma identificação infalível da compra.
- O modal de conflito recebe categorias com tipo e estado explícitos pela mesma consulta paginada usada na categorização, evitando lista vazia por projeção incompleta.
