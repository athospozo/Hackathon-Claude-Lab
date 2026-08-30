"use client";

// D-13 — Painel do SRE/CRE: panorama da região e ação sobre o desequilíbrio.
// Nomenclatura: o pedido fala SRE; o dado fala CRE — mesmo nível (11 no
// município). O código usa CRE; o rótulo é configurável num lugar só.

import Link from "next/link";
import { useMemo } from "react";
import { statusDoProcesso } from "@creche/core-metricas";
import { dentroDoEscopo } from "@creche/autorizacao";
import { UNIDADES, fatosDoCiclo, opcoesDaUnidade } from "@/dominio/dados";
import { derivadosDeContato, historicoDeContato } from "@/dominio/contato";
import { usarSessao } from "@/componentes/sessao";

const AGORA = "2026-02-01T09:00:00.000-03:00";
const ROTULO_NIVEL_REGIONAL = "CRE"; // configurável num lugar só (SRE=CRE)

export default function PaginaCre() {
  const sessao = usarSessao();

  const dados = useMemo(() => {
    if (!sessao.carregada) return null;
    const cre = sessao.cre;
    if (cre === null && sessao.perfil !== "SME_ADMIN") return null;
    const fatos = fatosDoCiclo();
    const unidadesDaCre = UNIDADES.filter((u) => (cre === null ? true : u.cre === cre));
    const statusRegiao =
      cre === null
        ? statusDoProcesso({ tipo: "MUNICIPIO", id: "" }, fatos, AGORA)
        : statusDoProcesso({ tipo: "CRE", id: String(cre) }, fatos, AGORA);
    const porUnidade = unidadesDaCre
      .map((unidade) => {
        const status = statusDoProcesso({ tipo: "UNIDADE", id: unidade.unidadeId }, fatos, AGORA);
        const fila = opcoesDaUnidade(unidade.unidadeId).filter(
          (o) => o.estado === "CLASSIFICADA",
        ).length;
        const escaladas = opcoesDaUnidade(unidade.unidadeId).filter((o) => {
          const derivados = derivadosDeContato(historicoDeContato(o.inscricaoId, o.unidadeId));
          return o.estadoInscricao === "ATIVA" && derivados.escaladaParaSre;
        }).length;
        return { unidade, status, fila, escaladas };
      })
      // Ranking de desequilíbrio: ociosidade × fila — o que corrigir primeiro.
      .sort((a, b) => b.status.vagasOciosas - a.status.vagasOciosas);
    return { statusRegiao, porUnidade, cre };
  }, [sessao]);

  if (!sessao.carregada) return null;

  if (!dados) {
    return (
      <section className="cartao">
        <h2>Selecione uma {ROTULO_NIVEL_REGIONAL}</h2>
        <p className="cartao-descricao">
          Entre pela <Link href="/">página inicial</Link> escolhendo perfil e{" "}
          {ROTULO_NIVEL_REGIONAL}.
        </p>
      </section>
    );
  }

  // Escopo (D-09): SRE da CRE 3 não vê a CRE 7.
  if (
    (sessao.perfil === "SRE_GESTOR" || sessao.perfil === "SRE_TECNICO") &&
    dados.cre !== null &&
    !dentroDoEscopo(
      { perfil: sessao.perfil, cre: sessao.cre, unidadeId: null },
      { unidadeId: "", cre: dados.cre },
    )
  ) {
    return (
      <section className="cartao">
        <h2>Página não encontrada</h2>
        <p className="cartao-descricao">Verifique o endereço e tente novamente.</p>
      </section>
    );
  }

  const { statusRegiao, porUnidade } = dados;
  const escopoRotulo = dados.cre === null ? "Município (todas as CREs)" : `${ROTULO_NIVEL_REGIONAL} ${dados.cre}`;
  const totalEscaladas = porUnidade.reduce((soma, u) => soma + u.escaladas, 0);
  const desequilibrio = porUnidade.filter((u) => u.status.vagasOciosas > 0 && u.fila > 0);

  return (
    <>
      <section className="cartao">
        <h2>Panorama — {escopoRotulo}</h2>
        <p className="cartao-descricao">
          {porUnidade.length} unidade(s) na amostra do protótipo · as métricas
          são as MESMAS que a unidade vê (D-04 é a definição única — teste
          cruzado D-12×D-13).
        </p>
        <div className="kpi-grade">
          <span className="kpi">
            <span className="kpi-rotulo">Vagas totais</span>
            <span className="kpi-valor">{statusRegiao.vagasTotais}</span>
            <span className="kpi-detalhe">{statusRegiao.vagasReservadas} reservadas</span>
          </span>
          <span className="kpi">
            <span className="kpi-rotulo">Matriculados</span>
            <span className="kpi-valor">{statusRegiao.matriculados}</span>
            <span className="chip chip-bom">✓ confirmadas</span>
          </span>
          <span className="kpi">
            <span className="kpi-rotulo">Aguardando responsável</span>
            <span className="kpi-valor">{statusRegiao.alocadosAguardandoResponsavel}</span>
            <span className="chip chip-atencao">⏱ prazo correndo</span>
          </span>
          <span className="kpi">
            <span className="kpi-rotulo">Vagas ociosas</span>
            <span className="kpi-valor">{statusRegiao.vagasOciosas}</span>
            {statusRegiao.sobrealocacao > 0 ? (
              <span className="chip chip-grave">⚠ sobrealocação {statusRegiao.sobrealocacao}</span>
            ) : null}
          </span>
          <a className="kpi" href="#escaladas">
            <span className="kpi-rotulo">Escaladas de contato</span>
            <span className="kpi-valor">{totalEscaladas}</span>
            <span className="chip chip-grave">⚠ 3+ tentativas</span>
          </a>
          <span className="kpi">
            <span className="kpi-rotulo">Desistências</span>
            <span className="kpi-valor">{statusRegiao.desistencias}</span>
            <span className="chip chip-neutro">contagem distinta de inscrição</span>
          </span>
        </div>
      </section>

      <section className="cartao">
        <h3>Ranking de desequilíbrio — ociosidade × fila (o que corrigir primeiro)</h3>
        {desequilibrio.length === 0 ? (
          <div className="caixa-info">
            Nenhuma unidade com vaga ociosa e fila ao mesmo tempo nesta região.
          </div>
        ) : (
          <div className="caixa-alerta">
            ⚠ {desequilibrio.length} unidade(s) com vaga ociosa E fila de espera —
            o descompasso território/turno que o remanejamento (D-14) existe
            para drenar, sem furar prioridade.
          </div>
        )}
        <table className="tabela">
          <thead>
            <tr>
              <th>Unidade</th>
              <th className="num">Vagas</th>
              <th className="num">Matric.</th>
              <th className="num">Aguard.</th>
              <th className="num">Ociosas</th>
              <th className="num">Fila</th>
              <th className="num">Escaladas</th>
              <th aria-label="Ações" />
            </tr>
          </thead>
          <tbody>
            {porUnidade.map(({ unidade, status, fila, escaladas }) => (
              <tr key={unidade.unidadeId}>
                <td>
                  {unidade.nome}
                  <br />
                  <span className="nota-rodape">
                    {unidade.bairro} · microárea {unidade.microarea}
                    {dados.cre === null ? ` · CRE ${unidade.cre}` : ""}
                  </span>
                </td>
                <td className="num">{status.vagasTotais}</td>
                <td className="num">{status.matriculados}</td>
                <td className="num">{status.alocadosAguardandoResponsavel}</td>
                <td className="num">
                  {status.vagasOciosas}
                  {status.sobrealocacao > 0 ? (
                    <>
                      {" "}
                      <span className="chip chip-grave">⚠ +{status.sobrealocacao}</span>
                    </>
                  ) : null}
                </td>
                <td className="num">{fila}</td>
                <td className="num">
                  {escaladas > 0 ? (
                    <span className="chip chip-grave">⚠ {escaladas}</span>
                  ) : (
                    "0"
                  )}
                </td>
                <td>
                  <Link href={`/unidade?perfil=${sessao.perfil}&cre=${sessao.cre ?? ""}&unidade=${unidade.unidadeId}`}>
                    abrir →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="nota-rodape">
          Desistências não são somadas entre unidades (a mesma família aparece
          em até 5 filas) — agregação usa contagem distinta de inscrição
          (`naoSomavel`, D-04).
        </p>
      </section>

      <section className="cartao" id="escaladas">
        <h3>Simulação de remanejamento (D-14)</h3>
        <p className="cartao-descricao">
          {sessao.perfil === "SRE_TECNICO" ? (
            <>
              O seu perfil <strong>simula</strong> remanejamento, mas não aplica
              (D-09). A aplicação exige perfil de gestor, plano simulado
              aprovado e auditoria do antes/depois de cada candidato.
            </>
          ) : (
            <>
              Remanejar exige <strong>simulação obrigatória</strong> antes de
              aplicar: o plano mostra origem, destino, ganho decomposto e quem
              foi afetado indiretamente. Nenhum remanejamento fura a ordem de
              prioridade (property central da D-06/D-14).
            </>
          )}
        </p>
        <p>
          <span className="botao botao-secundario" aria-disabled="true">
            Simular remanejamento — não implementado no protótipo (D-14)
          </span>
        </p>
      </section>
    </>
  );
}
