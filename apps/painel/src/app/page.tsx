"use client";

// Início: seleção de perfil e escopo (login simulado do protótipo).
// Em produção o vínculo vem do banco — ver componentes/sessao.ts.

import { useMemo, useState } from "react";
import Link from "next/link";
import { Perfil } from "@creche/contracts";
import { CRES, UNIDADES } from "@/dominio/dados";
import { ROTULO_PERFIL } from "@/componentes/sessao";

export default function PaginaInicio() {
  const [perfil, setPerfil] = useState<Perfil>("UNIDADE_SECRETARIA");
  const [unidadeId, setUnidadeId] = useState("208601");
  const [cre, setCre] = useState(2);

  const ehUnidade = perfil === "UNIDADE_GESTOR" || perfil === "UNIDADE_SECRETARIA";
  const destino = useMemo(() => {
    const params = new URLSearchParams({ perfil });
    if (ehUnidade) {
      params.set("unidade", unidadeId);
      return `/unidade?${params.toString()}`;
    }
    params.set("cre", String(cre));
    return `/cre?${params.toString()}`;
  }, [perfil, ehUnidade, unidadeId, cre]);

  return (
    <>
      <section className="cartao">
        <h2>Entrar no painel</h2>
        <p className="cartao-descricao">
          Dois níveis de acesso (D-09): a <strong>unidade</strong> vê os próprios
          candidatos; o <strong>SRE/CRE</strong> vê o panorama da região. Itens
          sensíveis da pontuação nunca chegam ao perfil de unidade (LGPD art. 11,
          🟡 D-4). Neste protótipo, o perfil é escolhido aqui — em produção, vem
          do vínculo do usuário no banco.
        </p>
        <div className="grade">
          <div className="campo">
            <label htmlFor="perfil">Perfil</label>
            <select
              id="perfil"
              value={perfil}
              onChange={(e) => setPerfil(e.target.value as Perfil)}
            >
              {Perfil.options.map((p) => (
                <option key={p} value={p}>
                  {ROTULO_PERFIL[p]}
                </option>
              ))}
            </select>
          </div>
          {ehUnidade ? (
            <div className="campo">
              <label htmlFor="unidade">Unidade escolar</label>
              <select
                id="unidade"
                value={unidadeId}
                onChange={(e) => setUnidadeId(e.target.value)}
              >
                {UNIDADES.map((u) => (
                  <option key={u.unidadeId} value={u.unidadeId}>
                    {u.nome} — {u.bairro} (CRE {u.cre})
                  </option>
                ))}
              </select>
            </div>
          ) : perfil === "SME_ADMIN" ? null : (
            <div className="campo">
              <label htmlFor="cre">CRE</label>
              <select id="cre" value={cre} onChange={(e) => setCre(Number(e.target.value))}>
                {CRES.map((c) => (
                  <option key={c} value={c}>
                    CRE {c}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        <p>
          <Link className="botao botao-primario" href={perfil === "SME_ADMIN" ? `/cre?perfil=SME_ADMIN&cre=${cre}` : destino}>
            Entrar →
          </Link>
        </p>
        <p className="nota-rodape">
          Atalhos de demonstração em <Link href="/debug">/debug</Link>.
        </p>
      </section>

      <section className="cartao">
        <h3>O que este painel resolve</h3>
        <p className="cartao-descricao">
          Das 311.386 opções que receberam oferta de vaga em 2021–2025,{" "}
          <strong>38,2% morreram na etapa de confirmação</strong> — vaga aberta,
          família escolhida, e nada aconteceu. Este painel dá à secretária da
          creche a fila de trabalho do dia (quem ligar, que prazo vence) e ao
          gestor regional o panorama de vagas ociosas × fila para agir a tempo.
        </p>
      </section>
    </>
  );
}
