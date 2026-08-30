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
    // etl/ é um CLI de dados, e packages/fixtures/src/gerar.ts é o script
    // de geração — console.log é a própria saída do programa, não um
    // resíduo de debug.
    files: ["etl/**/*.ts", "packages/fixtures/src/gerar.ts"],
    rules: {
      "no-console": "off",
    },
  },
];
