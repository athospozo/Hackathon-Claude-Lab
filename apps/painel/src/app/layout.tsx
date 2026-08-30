import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Matrícula Digital 2026 — Inscrição Creche | Prefeitura do Rio",
  description:
    "Painel de inscrição para a Educação Infantil (modalidade Creche) da Rede Pública e Parceira do Rio de Janeiro — protótipo do Hackathon SME-Rio.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="faixa-prototipo" role="note">
          ⚠️ Protótipo com dados anonimizados — as probabilidades exibidas são
          ilustrativas e <strong>não representam promessa de vaga</strong>.
        </div>
        <header className="cabecalho">
          <div className="cabecalho-conteudo">
            <div className="marca">
              <span className="marca-rio">Rio</span>
              <span className="marca-prefeitura">PREFEITURA</span>
            </div>
            <div className="cabecalho-titulo">
              <h1>Matrícula Digital 2026</h1>
              <p>Inscrição Creche · Secretaria Municipal de Educação</p>
            </div>
          </div>
          <nav className="cabecalho-nav" aria-label="Seções do portal">
            <span className="nav-item nav-ativo">Inscrição</span>
            <span className="nav-item">Escolas por Região</span>
            <span className="nav-item">Consulta Inscrição</span>
            <span className="nav-item">Resultado Creche</span>
          </nav>
        </header>
        <main className="conteudo">{children}</main>
        <footer className="rodape">
          <p>
            <strong>Secretaria Municipal de Educação do Rio de Janeiro</strong>
          </p>
          <p>
            Resolução SME nº 542, de 18/11/2025 · Inscrições Creche: 09 a
            12/12/2025 · matricula.rio
          </p>
          <p className="rodape-nota">
            Protótipo do Hackathon SME-Rio + Rio Impact Lab 2026 — não é o site
            oficial.
          </p>
        </footer>
      </body>
    </html>
  );
}
