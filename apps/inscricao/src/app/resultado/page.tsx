"use client";

// Aba "Resultado Creche": lista de convocação por unidade/grupamento/turno.
// Protótipo sem backend — fila DETERMINÍSTICA (espelha o read model ItemFila
// da A-15: sem nome de criança e sem itens da régua, que são dado sensível).

import { useEffect, useMemo, useState } from "react";
import { gerarFila } from "@/dominio/fila";
import { UNIDADES } from "@/dominio/unidades";
import type { Grupamento, Horario } from "@/dominio/tipos";
import { Campo } from "@/componentes/Campo";

const GRUPAMENTOS: readonly Grupamento[] = [
  "Berçário I (Lactário)",
  "Berçário II",
  "Maternal I",
  "Maternal II",
];

export default function PaginaResultado() {
  const [unidadeId, setUnidadeId] = useState("");
  const [grupamento, setGrupamento] = useState<Grupamento>("Berçário II");
  const [horario, setHorario] = useState<Horario>("Integral");

  // Prefill via query (?unidade=...&grupamento=...&horario=...) — modo debug.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const unidadeParam = params.get("unidade");
    const grupamentoParam = params.get("grupamento") as Grupamento | null;
    const horarioParam = params.get("horario") as Horario | null;
    if (unidadeParam && UNIDADES.some((u) => u.id === unidadeParam)) setUnidadeId(unidadeParam);
    if (grupamentoParam && GRUPAMENTOS.includes(grupamentoParam)) setGrupamento(grupamentoParam);
    if (horarioParam === "Integral" || horarioParam === "Parcial") setHorario(horarioParam);
  }, []);

  const unidade = UNIDADES.find((u) => u.id === unidadeId);
  const fila = useMemo(
    () => (unidade ? gerarFila(unidade.id, grupamento, horario) : null),
    [unidade, grupamento, horario],
  );

  return (
    <section className="cartao">
      <h2>Resultado Creche — lista de convocação</h2>
      <p className="cartao-descricao">
        A listagem de convocação de cada unidade, grupamento e turno, ordenada
        pelo Procedimento Público Classificatório (Res. 542, Arts. 11 e 14).
        Candidatos aparecem apenas pelo código anonimizado — a pontuação é
        pública, os critérios que a compõem não (LGPD, art. 11).
      </p>
      <div className="grade">
        <Campo id="unidade" rotulo="Unidade escolar">
          <select
            id="unidade"
            value={unidadeId}
            onChange={(e) => setUnidadeId(e.target.value)}
          >
            <option value="">Selecione a unidade…</option>
            {UNIDADES.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nome} — {u.bairro}
              </option>
            ))}
          </select>
        </Campo>
        <Campo id="grupamento" rotulo="Grupamento">
          <select
            id="grupamento"
            value={grupamento}
            onChange={(e) => setGrupamento(e.target.value as Grupamento)}
          >
            {GRUPAMENTOS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </Campo>
        <Campo id="horario" rotulo="Turno">
          <select
            id="horario"
            value={horario}
            onChange={(e) => setHorario(e.target.value as Horario)}
          >
            <option value="Integral">Integral</option>
            <option value="Parcial">Parcial</option>
          </select>
        </Campo>
      </div>

      {!unidade ? (
        <div className="caixa-info">
          Selecione uma unidade para ver a lista de convocação.
        </div>
      ) : null}

      {unidade && fila ? (
        <>
          <div className="caixa-info">
            <strong>{unidade.nome}</strong> · {grupamento} · {horario} —{" "}
            <strong>{fila.vagas} vagas</strong> · nota de corte atual:{" "}
            <strong>{fila.notaDeCorte} pontos</strong> ·{" "}
            {fila.itens.length - fila.vagas} em lista de espera
          </div>
          <table className="tabela-janelas">
            <thead>
              <tr>
                <th>Posição</th>
                <th>Candidato</th>
                <th>Pontuação</th>
                <th>Situação</th>
                <th>Inscrição</th>
              </tr>
            </thead>
            <tbody>
              {fila.itens.map((item) => (
                <tr key={item.posicao}>
                  <td>{item.posicao}º</td>
                  <td>{item.codigoAluno}</td>
                  <td>{item.pontuacao} pts</td>
                  <td>
                    <span
                      className={`prob-faixa ${
                        item.situacao === "Confirmado"
                          ? "faixa-alta"
                          : item.situacao === "Selecionado"
                            ? "faixa-media"
                            : "faixa-baixa"
                      }`}
                    >
                      {item.situacao}
                    </span>
                  </td>
                  <td>{item.dataInscricao}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="nota-rodape-lista">
            ⚠️ Fila fictícia e determinística, para demonstração — em produção,
            este é o GET /fila paginado (Trilha A, A-07), com auditoria imutável
            de toda mudança de posição (A-13). &quot;Selecionado&quot; = convocado,
            aguardando confirmação da família.
          </p>
        </>
      ) : null}
    </section>
  );
}
