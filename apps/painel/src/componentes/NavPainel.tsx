"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const ABAS = [
  { href: "/", rotulo: "Início" },
  { href: "/unidade", rotulo: "Painel da Unidade" },
  { href: "/cre", rotulo: "Painel da CRE" },
] as const;

/** Preserva perfil/unidade/cre na navegação entre abas. */
export function NavPainel() {
  const pathname = usePathname();
  const [sufixo, setSufixo] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const preservar = new URLSearchParams();
    for (const chave of ["perfil", "unidade", "cre"]) {
      const valor = params.get(chave);
      if (valor) preservar.set(chave, valor);
    }
    const texto = preservar.toString();
    setSufixo(texto ? `?${texto}` : "");
  }, [pathname]);

  return (
    <nav className="cabecalho-nav" aria-label="Seções do painel">
      {ABAS.map((aba) => {
        const ativa = aba.href === "/" ? pathname === "/" : pathname.startsWith(aba.href);
        return (
          <Link
            key={aba.href}
            href={`${aba.href}${sufixo}`}
            className={`nav-item ${ativa ? "nav-ativo" : ""}`}
            aria-current={ativa ? "page" : undefined}
          >
            {aba.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
