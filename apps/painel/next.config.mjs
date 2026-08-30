/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Pacotes do workspace publicam TS fonte direto (main: "./src/index.ts").
  transpilePackages: [
    "@creche/contracts",
    "@creche/geo",
    "@creche/core-alocacao",
    "@creche/core-metricas",
    "@creche/autorizacao",
  ],
  webpack(config) {
    // Imports relativos com extensão .js (padrão NodeNext) apontando para
    // fontes .ts — o webpack precisa do extensionAlias para resolver.
    config.resolve.extensionAlias = {
      ...(config.resolve.extensionAlias ?? {}),
      ".js": [".ts", ".tsx", ".js"],
    };
    return config;
  },
};

export default nextConfig;
