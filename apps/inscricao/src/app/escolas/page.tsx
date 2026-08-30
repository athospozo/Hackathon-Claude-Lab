"use client";

// Aba "Escolas por Região": digite um CEP e veja SOMENTE as unidades da
// microrregião correspondente, com a distância média (centro do bairro).

import { useEffect, useMemo, useState } from "react";
import {
  CEPS_EXEMPLO,
  bairrosDaMicrorregiao,
  cepParaLocal,
  distanciaKmUnidade,
  formatarKm,
  microrregiaoDoBairro,
} from "@/dominio/geo";
import { UNIDADES } from "@/dominio/unidades";
import { cepValido, formatarCep } from "@/dominio/validacao";
import { Campo } from "@/componentes/Campo";

export default function PaginaEscolas() {
  const [cep, setCep] = useState("");

  // Prefill via query (?cep=20931004) — usado pelo modo debug/apresentação.
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("cep");
    if (param) setCep(formatarCep(param));
  }, []);

  const local = useMemo(() => cepParaLocal(cep), [cep]);

  const unidadesDaRegiao = useMemo(() => {
    if (!local) return [];
    return UNIDADES.filter((u) => microrregiaoDoBairro(u.bairro) === local.microrregiao)
      .map((u) => ({ unidade: u, distanciaKm: distanciaKmUnidade(u, [local]) }))
      .sort((a, b) => {
        if (a.distanciaKm === null && b.distanciaKm !== null) return 1;
        if (a.distanciaKm !== null && b.distanciaKm === null) return -1;
        if (a.distanciaKm !== null && b.distanciaKm !== null)
          return a.distanciaKm - b.distanciaKm;
        return a.unidade.nome.localeCompare(b.unidade.nome);
      });
  }, [local]);

  return (
    <section className="cartao">
      <h2>Escolas por Região</h2>
      <p className="cartao-descricao">
        Informe o seu CEP para ver as creches e EDIs da sua{" "}
        <strong>microrregião</strong>, ordenadas pela distância média (pelo
        centro do bairro — o protótipo não geocodifica o endereço exato).
      </p>
      <div className="grade">
        <Campo id="cep-busca" rotulo="CEP">
          <input
            id="cep-busca"
            type="search"
            placeholder="00000-000"
            value={cep}
            aria-invalid={cep.length > 0 && cepValido(cep) && !local ? true : undefined}
            onChange={(e) => setCep(formatarCep(e.target.value))}
          />
        </Campo>
      </div>

      {!cep ? (
        <div className="caixa-info">
          Experimente um CEP de exemplo:{" "}
          {CEPS_EXEMPLO.map((exemplo) => (
            <button
              key={exemplo.cep}
              type="button"
              className="chip-cep"
              onClick={() => setCep(exemplo.cep)}
            >
              {exemplo.cep} · {exemplo.bairro}
            </button>
          ))}
        </div>
      ) : null}

      {cep && cepValido(cep) && !local ? (
        <div className="caixa-alerta">
          CEP fora da área coberta pelo protótipo (bairros com unidade de
          creche real em @creche/fixtures: Tijuca, Engenho Novo, Piedade,
          Inhaúma, Campo Grande, Cosmos, Inhoaíba, Paciência, Cidade de Deus,
          Jacarepaguá, Realengo). Use um dos exemplos:{" "}
          {CEPS_EXEMPLO.map((exemplo) => exemplo.cep).join(" · ")}.
        </div>
      ) : null}

      {local ? (
        <>
          <div className="caixa-info">
            📍 Bairro <strong>{local.bairro}</strong> · Microrregião{" "}
            <strong>{local.microrregiao}</strong> (
            {bairrosDaMicrorregiao(local.microrregiao).join(", ")}) —{" "}
            {unidadesDaRegiao.length} unidade(s) na região.
          </div>
          <div className="lista-unidades">
            {unidadesDaRegiao.map(({ unidade, distanciaKm }) => (
              <div key={unidade.id} className="cartao-unidade">
                <div>
                  <div className="unidade-nome">{unidade.nome}</div>
                  <div className="unidade-meta">
                    <span className="etiqueta etiqueta-gestao">{unidade.tipoGestao}</span>
                    {!unidade.ofertaReal ? (
                      <span className="etiqueta etiqueta-gestao">grupamentos estimados</span>
                    ) : null}
                    {unidade.bairro} · CRE {unidade.cre} · microárea{" "}
                    {unidade.microarea} · {unidade.grupamentos.join(" · ")}
                  </div>
                </div>
                <div className="prob">
                  {distanciaKm !== null ? (
                    <>
                      <div className="prob-valor" style={{ color: "var(--azul)" }}>
                        ≈ {formatarKm(distanciaKm)}
                      </div>
                      <div className="prob-explicacao">distância média pelo bairro</div>
                    </>
                  ) : (
                    <div className="prob-explicacao">distância indisponível</div>
                  )}
                </div>
              </div>
            ))}
          </div>
          <p className="nota-rodape-lista">
            Unidades e coordenadas de @creche/fixtures (unidades-com-geo.json,
            S0-04); grupamentos e vagas de oferta-vagas.json quando
            disponíveis para 2025. Em produção, a lista vem de
            GET /unidades-proximas (Trilha A, A-07).
          </p>
        </>
      ) : null}
    </section>
  );
}
