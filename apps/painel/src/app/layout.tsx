import type { Metadata } from "next";
import type { ReactNode } from "react";
import { NavPainel } from "@/componentes/NavPainel";
import "./globals.css";

export const metadata: Metadata = {
  title: "Painel do Gestor — Inscrição Creche 2026 | SME-Rio",
  description:
    "Painel operacional da seleção e matrícula em creche (unidade e SRE/CRE) — protótipo da Trilha D do Hackathon SME-Rio.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="faixa-prototipo" role="note">
          ⚠️ Protótipo com dados anonimizados/sintéticos — números ilustrativos.
          Interpretação de <code>situacao</code> histórica{" "}
          <strong>não validada pela SME</strong> (🟡 D-5).
        </div>
        <header className="cabecalho">
          <div className="cabecalho-conteudo">
            <div className="marca">
              <span className="marca-rio">Rio</span>
              <span className="marca-prefeitura">PREFEITURA</span>
            </div>
            <div className="cabecalho-titulo">
              <h1>Painel do Gestor — Inscrição Creche 2026</h1>
              <p>Seleção, matrícula e remanejamento · SME · uso interno</p>
            </div>
          </div>
          <NavPainel />
        </header>
        <main className="conteudo">{children}</main>
        <footer className="rodape">
          <p>
            <strong>Secretaria Municipal de Educação do Rio de Janeiro</strong>
          </p>
          <p>Protótipo do Hackathon SME-Rio + Rio Impact Lab 2026 — Trilha D</p>
        </footer>
      </body>
    </html>
  );
}
