// @ts-check
import tseslint from "@typescript-eslint/eslint-plugin";
import tsParser from "@typescript-eslint/parser";

export default [
  {
    ignores: ["**/dist/**", "**/node_modules/**", "**/*.js", "**/.next/**", "**/next-env.d.ts"],
  },
  {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        project: false,
      },
    },
    plugins: {
      "@typescript-eslint": tseslint,
    },
    rules: {
      ...tseslint.configs.recommended.rules,
      "@typescript-eslint/no-explicit-any": "error",
      "no-console": ["error", { allow: ["warn", "error"] }],
    },
  },
  {
    // etl/ é um CLI de dados, packages/fixtures/src/gerar.ts é o script de
    // geração e packages/core-probabilidade/src/medir.ts é a verificação
    // manual de B-02 contra dados reais (mesmo padrão do etl verify) —
    // console.log é a própria saída do programa, não um resíduo de debug.
    files: [
      "etl/**/*.ts",
      "packages/fixtures/src/gerar.ts",
      "packages/core-probabilidade/src/medir.ts",
      "packages/core-probabilidade/src/avaliar.ts",
      "packages/core-probabilidade/src/escolherK.ts",
      "packages/core-probabilidade/src/medirTerritorio.ts",
    ],
    rules: {
      "no-console": "off",
    },
  },
];
