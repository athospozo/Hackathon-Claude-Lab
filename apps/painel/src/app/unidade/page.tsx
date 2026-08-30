"use client";

// D-12 — Painel da unidade: fila de trabalho, não relatório.
// Todo KPI é clicável e leva à lista de pessoas por trás dele; as 6 métricas
// vêm de statusDoProcesso (D-04) — o painel NÃO recalcula nada.

import Link from "next/link";
import { useMemo } from "react";
import { statusDoProcesso } from "@creche/core-metricas";
import { dentroDoEscopo } from "@creche/autorizacao";
import {
  buscarUnidade,
  camposNovosDe,
  fatosDoCiclo,
  opcoesDaUnidade,
} from "@/dominio/dados";
import { derivadosDeContato, historicoDeContato, rotuloJanela } from "@/dominio/contato";
import { usarSessao } from "@/componentes/sessao";

const AGORA = "2026-02-01T09:00:00.000-03:00";

const ROTULO_ESTADO: Record<string, { texto: string; chip: string }> = {
  MATRICULADA: { texto: "Matriculada", chip: "chip-bom" },
  ALOCADA_AGUARDANDO_RESPONSAVEL: { texto: "Aguardando responsável", chip: "chip-atencao" },
  RECUSADA_PELO_RESPONSAVEL: { texto: "Recusada (da vaga)", chip: "chip-neutro" },
  CLASSIFICADA: { texto: "Lista de espera", chip: "chip-info" },
  ENCERRADA_SEM_VAGA: { texto: "Encerrada", chip: "chip-neutro" },
  PRAZO_EXPIRADO: { texto: "Prazo expirado", chip: "chip-grave" },
  PRETERIDA: { texto: "Preterida", chip: "chip-neutro" },
  REMANEJADA: { texto: "Remanejada", chip: "chip-neutro" },
};

export default function PaginaUnidade() {
  const sessao = usarSessao();
  const unidade = sessao.unidadeId ? buscarUnidade(sessao.unidadeId) : undefined;

  const dados = useMemo(() => {
    if (!unidade) return null;
    const fatos = fatosDoCiclo();
    const status = statusDoProcesso({ tipo: "UNIDADE", id: unidade.unidadeId }, fatos, AGORA);
    const opcoes = opcoesDaUnidade(unidade.unidadeId);
    const comContato = opcoes.map((o) => {
      const historico = historicoDeContato(o.inscricaoId, o.unidadeId);
      return { opcao: o, historico, derivados: derivadosDeContato(historico) };
    });
    return {
      status,
      aguardando: comContato
        .filter((c) => c.opcao.estado === "ALOCADA_AGUARDANDO_RESPONSAVEL")
        .sort((a, b) =>
          (a.opcao.prazoMatriculaAte ?? "") < (b.opcao.prazoMatriculaAte ?? "") ? -1 : 1,
        ),
      semContato: comContato.filter(
        (c) =>
          c.opcao.estadoInscricao === "ATIVA" &&
          (c.derivados.nuncaContatado || c.derivados.escaladaParaSre),
      ),
      fila: comContato.filter((c) => c.opcao.estado === "CLASSIFICADA"),
      matriculas: comContato.filter((c) => c.opcao.estado === "MATRICULADA"),
    };
  }, [unidade]);

  if (!sessao.carregada) return null;

  // Escopo (D-09): perfil de unidade só vê a própria unidade; fora do
  // escopo → mensagem genérica, sem confirmar que o alvo existe.
  if (!unidade || !dados) {
    return (
      <section className="cartao">
        <h2>Selecione uma unidade</h2>
        <p className="cartao-descricao">
          Entre pela <Link href="/">página inicial</Link> escolhendo perfil e unidade.
        </p>
      </section>
    );
  }

  const autorizado = dentroDoEscopo(
    { perfil: sessao.perfil, cre: sessao.cre, unidadeId: sessao.unidadeId },
    { unidadeId: unidade.unidadeId, cre: unidade.cre },
  );
  if (!autorizado && (sessao.perfil === "UNIDADE_GESTOR" || sessao.perfil === "UNIDADE_SECRETARIA")) {
    return (
      <section className="cartao">
        <h2>Página não encontrada</h2>
        <p className="cartao-descricao">Verifique o endereço e tente novamente.</p>
      </section>
    );
  }

  const { status } = dados;
  const sufixo = `?perfil=${sessao.perfil}&unidade=${unidade.unidadeId}`;

  return (
    <>
      <section className="cartao">
        <h2>{unidade.nome}</h2>
        <p className="cartao-descricao">
          {unidade.bairro} · CRE {unidade.cre} · microárea {unidade.microarea} · ciclo{" "}
          {status.ciclo} · Status do Processo calculado em D-04 (definição única
          para unidade, CRE e SME).
        </p>

        <div className="kpi-grade">
          <span className="kpi">
            <span className="kpi-rotulo">Vagas totais</span>
            <span className="kpi-valor">{status.vagasTotais}</span>
            <span className="kpi-detalhe">{status.vagasReservadas} reservadas (adm.)</span>
          </span>
          <a className="kpi" href="#matriculas">
            <span className="kpi-rotulo">Matriculados</span>
            <span className="kpi-valor">{dados.matriculas.length}</span>
            <span className="chip chip-bom">✓ confirmadas</span>
          </a>
          <a className="kpi" href="#aguardando">
            <span className="kpi-rotulo">Aguardando responsável</span>
            <span className="kpi-valor">{status.alocadosAguardandoResponsavel}</span>
            <span className="chip chip-atencao">⏱ prazo correndo</span>
          </a>
          <span className="kpi">
            <span className="kpi-rotulo">Vagas ociosas</span>
            <span className="kpi-valor">{status.vagasOciosas}</span>
            {status.sobrealocacao > 0 ? (
              <span className="chip chip-grave">⚠ sobrealocação: {status.sobrealocacao}</span>
            ) : (
              <span className="kpi-detalhe">desconta reserva viva</span>
            )}
          </span>
          <span className="kpi">
            <span className="kpi-rotulo">Recusas (da vaga)</span>
            <span className="kpi-valor">{status.recusas}</span>
            <span className="kpi-detalhe">família segue nas outras opções</span>
          </span>
          <span className="kpi">
            <span className="kpi-rotulo">Desistências (do processo)</span>
            <span className="kpi-valor">{status.desistencias}</span>
            <span className="chip chip-neutro">não somável entre unidades</span>
          </span>
        </div>

        {status.sobrealocacao > 0 ? (
          <div className="caixa-grave">
            ⚠ <strong>Sobrealocação:</strong> há mais matrículas + reservas do que
            vagas ({status.sobrealocacao} além do total). Isso aparece como
            alerta explícito, nunca escondido como "ociosas = 0".
          </div>
        ) : null}
      </section>

      <section className="cartao" id="aguardando">
        <h3>⏱ Quem eu preciso ligar hoje — aguardando responsável, por prazo</h3>
        {dados.aguardando.length === 0 ? (
          <div className="caixa-info">Nenhuma convocação aguardando resposta.</div>
        ) : (
          <table className="tabela">
            <thead>
              <tr>
                <th>Posição</th>
                <th>Candidato</th>
                <th>Prazo</th>
                <th>Melhor hora de ligar</th>
                <th>Contato</th>
                <th aria-label="Ações" />
              </tr>
            </thead>
            <tbody>
              {dados.aguardando.map(({ opcao, derivados }) => {
                const campos = camposNovosDe(opcao.inscricaoId);
                return (
                  <tr key={opcao.inscricaoId}>
                    <td className="num">{opcao.posicao}º</td>
                    <td>
                      {opcao.inscricaoId}
                      <br />
                      <span className="chip chip-info">{opcao.pontuacaoTotal} pts</span>
                    </td>
                    <td>
                      {opcao.prazoVigente ? (
                        <span className="chip chip-atencao">
                          ⏱ até {opcao.prazoMatriculaAte?.slice(0, 10)}
                        </span>
                      ) : (
                        <span className="chip chip-grave">⚠ prazo vencido</span>
                      )}
                    </td>
                    <td>
                      {campos.janelasContato.length === 0
                        ? "sem preferência"
                        : campos.janelasContato.map(rotuloJanela).join(" · ")}
                    </td>
                    <td>
                      {derivados.nuncaContatado ? (
                        <span className="chip chip-grave">nunca contatado</span>
                      ) : derivados.escaladaParaSre ? (
                        <span className="chip chip-grave">
                          ⚠ {derivados.tentativasSemSucesso} tentativas sem sucesso
                        </span>
                      ) : (
                        <span className="chip chip-neutro">
                          {derivados.tentativasSemSucesso} sem sucesso
                        </span>
                      )}
                    </td>
                    <td>
                      <Link href={`/candidato${sufixo}&inscricao=${encodeURIComponent(opcao.inscricaoId)}`}>
                        raio-X →
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section className="cartao">
        <h3>📵 Quem está caindo no vazio — nunca contatados / 3+ tentativas</h3>
        {dados.semContato.length === 0 ? (
          <div className="caixa-info">Nenhuma pendência de contato.</div>
        ) : (
          <ul className="timeline">
            {dados.semContato.slice(0, 8).map(({ opcao, derivados }) => (
              <li key={opcao.inscricaoId}>
                <span className="timeline-quando">{opcao.inscricaoId}</span>
                <span>
                  {derivados.nuncaContatado ? (
                    <span className="chip chip-grave">nunca contatado</span>
                  ) : (
                    <span className="chip chip-grave">⚠ escalada para a SRE</span>
                  )}{" "}
                  <Link href={`/candidato${sufixo}&inscricao=${encodeURIComponent(opcao.inscricaoId)}`}>
                    abrir raio-X →
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="cartao" id="matriculas">
        <h3>✓ Matrículas confirmadas</h3>
        <p className="nota-rodape">
          {dados.matriculas.length} matrícula(s) — pendências de documento têm
          prazo de 30 dias (Res. 542, Art. 10, §2º).
        </p>
      </section>

      <section className="cartao" id="fila">
        <h3>Fila da unidade — com justificativa da escolha</h3>
        <table className="tabela">
          <thead>
            <tr>
              <th>Posição</th>
              <th>Candidato</th>
              <th className="num">Pontuação</th>
              <th>Situação</th>
              <th>Por que escolheu esta unidade</th>
            </tr>
          </thead>
          <tbody>
            {opcoesDaUnidade(unidade.unidadeId).map((opcao) => {
              const rotulo = ROTULO_ESTADO[opcao.estado] ?? { texto: opcao.estado, chip: "chip-neutro" };
              const campos = camposNovosDe(opcao.inscricaoId);
              return (
                <tr key={opcao.inscricaoId}>
                  <td className="num">{opcao.posicao}º</td>
                  <td>
                    <Link href={`/candidato${sufixo}&inscricao=${encodeURIComponent(opcao.inscricaoId)}`}>
                      {opcao.inscricaoId}
                    </Link>
                  </td>
                  <td className="num">{opcao.pontuacaoTotal} pts</td>
                  <td>
                    <span className={`chip ${rotulo.chip}`}>{rotulo.texto}</span>
                  </td>
                  <td>{campos.justificativas[0]?.motivo ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="nota-rodape">
          Pontuação e posição são públicas; os <strong>itens</strong> que compõem a
          pontuação são dado sensível e não aparecem para perfil de unidade
          (LGPD art. 11 · 🟡 D-4).
        </p>
      </section>
    </>
  );
}
