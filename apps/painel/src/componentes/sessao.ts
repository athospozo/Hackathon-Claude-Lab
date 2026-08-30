"use client";

// "Sessão" do protótipo: perfil e escopo vêm da URL (?perfil=...&unidade=...
// ou &cre=...). Em produção, o vínculo vem do banco (D-09: "escopo vem do
// vínculo do usuário, nunca de parâmetro da requisição") — aqui o parâmetro
// simula o login para demonstração, e a barra deixa isso explícito.

import { useEffect, useState } from "react";
import { Perfil } from "@creche/contracts";

export interface SessaoPainel {
  perfil: Perfil;
  unidadeId: string | null;
  cre: number | null;
  carregada: boolean;
}

export const ROTULO_PERFIL: Record<Perfil, string> = {
  SME_ADMIN: "SME (administração central)",
  SRE_GESTOR: "Gestor regional (SRE/CRE)",
  SRE_TECNICO: "Técnico regional (SRE/CRE)",
  UNIDADE_GESTOR: "Direção da unidade",
  UNIDADE_SECRETARIA: "Secretaria da unidade",
};

export function usarSessao(): SessaoPainel {
  const [sessao, setSessao] = useState<SessaoPainel>({
    perfil: "UNIDADE_SECRETARIA",
    unidadeId: null,
    cre: null,
    carregada: false,
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const perfilParam = params.get("perfil");
    const resultado = Perfil.safeParse(perfilParam);
    const creParam = Number(params.get("cre"));
    setSessao({
      perfil: resultado.success ? resultado.data : "UNIDADE_SECRETARIA",
      unidadeId: params.get("unidade"),
      cre: Number.isInteger(creParam) && creParam >= 1 && creParam <= 11 ? creParam : null,
      carregada: true,
    });
  }, []);

  return sessao;
}
