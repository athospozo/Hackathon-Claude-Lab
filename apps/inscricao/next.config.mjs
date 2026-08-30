/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Pacotes do workspace publicam TS fonte direto (main: "./src/index.ts"),
  // sem build prévio — o Next precisa passá-los pelo próprio SWC, senão
  // tenta exigi-los como se já fossem JS compilado.
  transpilePackages: ["@creche/contracts", "@creche/geo"],
  // O navegador fala sempre com a própria origem (:3000) em /api/* e o Next
  // repassa para a API da Trilha B (:3333). Evita CORS e deixa a URL da API
  // configurável por ambiente sem recompilar o cliente.
  async rewrites() {
    const api = process.env.API_URL ?? "http://localhost:3333";
    return [{ source: "/api/:caminho*", destination: `${api}/:caminho*` }];
  },
  webpack(config) {
    // Esses pacotes escrevem imports relativos com extensão .js (padrão
    // NodeNext do tsconfig.base.json), apontando para arquivos-fonte .ts —
    // funciona no tsc/vitest/Node ESM, mas o webpack não remapeia .js → .ts
    // sozinho. `extensionAlias` ensina o resolvedor a tentar .ts primeiro.
    config.resolve.extensionAlias = {
      ...(config.resolve.extensionAlias ?? {}),
      ".js": [".ts", ".tsx", ".js"],
    };
    return config;
  },
};

export default nextConfig;
