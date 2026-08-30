"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const ABAS = [
  { href: "/", rotulo: "Inscrição" },
  { href: "/escolas", rotulo: "Escolas por Região" },
  { href: "/consulta", rotulo: "Consulta Inscrição" },
  { href: "/resultado", rotulo: "Resultado Creche" },
] as const;

export function NavPrincipal() {
  const pathname = usePathname();
  const [debug, setDebug] = useState(false);

  useEffect(() => {
    setDebug(new URLSearchParams(window.location.search).get("debug") === "1");
  }, [pathname]);

  const comDebug = (href: string) => (debug ? `${href}?debug=1` : href);

  return (
    <nav className="cabecalho-nav" aria-label="Seções do portal">
      {ABAS.map((aba) => {
        const ativa = aba.href === "/" ? pathname === "/" : pathname.startsWith(aba.href);
        return (
          <Link
            key={aba.href}
            href={comDebug(aba.href)}
            className={`nav-item ${ativa ? "nav-ativo" : ""}`}
            aria-current={ativa ? "page" : undefined}
          >
            {aba.rotulo}
          </Link>
        );
      })}
      {debug ? (
        <Link
          href="/debug"
          className={`nav-item nav-debug ${pathname.startsWith("/debug") ? "nav-ativo" : ""}`}
        >
          🐞 Debug
        </Link>
      ) : null}
    </nav>
  );
}
