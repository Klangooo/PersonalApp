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
