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

### Workaround de certificado TLS (quando ocorrer `UNABLE_TO_GET_ISSUER_CERT_LOCALLY`)

Quando o `power-apps push` falhar com erro de certificado local, usar o workaround abaixo no mesmo terminal/sessão:

```powershell
$env:NODE_TLS_REJECT_UNAUTHORIZED='0'
npx power-apps push
```

> Observação: esse workaround desabilita validação TLS nessa execução e deve ser usado apenas quando o erro de certificado bloquear o deploy.

## Importação de fatura CSV (despesas parceladas)

- Ao importar uma linha marcada como parcelada (`N de M`), o app gera automaticamente todas as parcelas da compra (da `1` até a `M`), distribuídas mês a mês.
- A descrição de cada linha pode ser editada antes da importação (o valor inicial vem do CSV).
- Antes de importar, o app valida possíveis duplicidades de parcelas já cadastradas com base em:
  - valor da parcela,
  - proximidade da data da parcela,
  - número da parcela e total de parcelas,
  - e similaridade da descrição (quando aplicável).
- Quando há possível duplicidade, a linha fica sinalizada e exige confirmação explícita do usuário (`Importar mesmo assim`) antes da gravação.
