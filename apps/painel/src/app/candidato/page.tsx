"use client";

// D-10 — Raio-X do candidato: a tela que hoje não existe. A unidade recebe
// um nome numa lista e não sabe como falar com a família; aqui estão os
// contatos, a melhor hora de ligar, a justificativa e o histórico.
// Regra de conteúdo: nenhum campo vazio sem explicação.

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { DesfechoContato } from "@creche/contracts";
import { montarRaioX } from "@/dominio/raioX";
import {
  ROTULO_DESFECHO,
  estaEmJanelaDeContato,
  rotuloJanela,
} from "@/dominio/contato";
import { usarSessao } from "@/componentes/sessao";

// Relógio do protótipo, injetado (nunca Date.now() na regra): sábado não —
// domingo=0; 2026-02-03 é uma terça (diaSemana 2), 10:30 em America/Sao_Paulo.
const AGORA_DIA_SEMANA = 2;
const AGORA_HORA = "10:30";
const AGORA_ROTULO = "terça, 03/02/2026, 10:30 (America/Sao_Paulo)";

const DESFECHOS_RAPIDOS: DesfechoContato[] = [
  "FALOU_COM_RESPONSAVEL",
  "NAO_ATENDEU",
  "NUMERO_INVALIDO",
  "PROMETEU_COMPARECER",
];

export default function PaginaCandidato() {
  const sessao = usarSessao();
  const [inscricaoId, setInscricaoId] = useState<string | null>(null);
  const [registrosManuais, setRegistrosManuais] = useState<
    Array<{ desfecho: DesfechoContato; quando: string }>
  >([]);

  useEffect(() => {
    setInscricaoId(new URLSearchParams(window.location.search).get("inscricao"));
  }, []);

  const resultado = useMemo(
    () => (inscricaoId && sessao.carregada ? montarRaioX(inscricaoId, sessao.perfil) : null),
    [inscricaoId, sessao.carregada, sessao.perfil],
  );

  if (!sessao.carregada || inscricaoId === null) return null;

  if (!resultado) {
    // 404 genérico — não confirma se a inscrição existe (D-09).
    return (
      <section className="cartao">
        <h2>Página não encontrada</h2>
        <p className="cartao-descricao">Verifique o endereço e tente novamente.</p>
      </section>
    );
  }

  const { raioX, derivados, avisos } = resultado;
  const janelas = raioX.janelasContato ?? [];
  const naJanela = estaEmJanelaDeContato(AGORA_DIA_SEMANA, AGORA_HORA, janelas);

  const registrar = (desfecho: DesfechoContato) => {
    // 2 interações, observação opcional — o requisito de UX da D-11.
    setRegistrosManuais((atual) => [{ desfecho, quando: AGORA_ROTULO }, ...atual]);
  };

  return (
    <>
      <section className="cartao">
        <h2>Raio-X do candidato</h2>
        <p className="cartao-descricao">
          {inscricaoId} · perfil: {sessao.perfil} · relógio do protótipo:{" "}
          {AGORA_ROTULO}
        </p>
        <dl className="resumo">
          <dt>Identificação</dt>
          <dd>
            {raioX.identificacao ? (
              <>
                {raioX.identificacao.codigoAluno} · nascimento{" "}
                {raioX.identificacao.nascimentoAnoMes} (ano-mês) ·{" "}
                {raioX.identificacao.grupamento} · {raioX.identificacao.horario} ·{" "}
                {raioX.identificacao.unidadeNome}
              </>
            ) : (
              "não disponível para o seu perfil"
            )}
          </dd>

          <dt>Contatos</dt>
          <dd>
            {raioX.contatos ? (
              <>
                Principal: {raioX.contatos.telefonePrincipalMascarado}
                {raioX.contatos.emergencia ? (
                  <>
                    {" · "}Emergência: {raioX.contatos.emergencia.nome} (
                    {raioX.contatos.emergencia.parentesco}) ·{" "}
                    {raioX.contatos.emergencia.telefoneMascarado}
                    {raioX.contatos.emergencia.aceitaWhatsapp ? " · WhatsApp" : ""}
                    {raioX.contatos.emergencia.possivelmenteDesatualizado ? (
                      <>
                        {" "}
                        <span className="chip chip-atencao">
                          ⚠ possivelmente desatualizado (nunca verificado)
                        </span>
                      </>
                    ) : null}
                  </>
                ) : (
                  " · Contato de emergência: não informado — solicitar à família na próxima conversa"
                )}
              </>
            ) : (
              "não disponível para o seu perfil"
            )}
          </dd>

          <dt>Melhor hora de ligar</dt>
          <dd>
            {janelas.length === 0 ? (
              "Sem preferência declarada — tentar em horário comercial"
            ) : (
              <>
                {janelas.map(rotuloJanela).join(" · ")}{" "}
                {naJanela === true ? (
                  <span className="chip chip-bom">✓ está na janela AGORA</span>
                ) : naJanela === false ? (
                  <span className="chip chip-neutro">fora da janela agora</span>
                ) : null}
              </>
            )}
          </dd>

          <dt>Por que esta unidade</dt>
          <dd>
            {raioX.justificativaCategoria ?? "justificativa não informada"}
            {raioX.justificativaCategoria === "PERICULOSIDADE" ? (
              <>
                {" "}
                <span className="chip chip-grave">
                  🔒 texto restrito ao nível SRE (acesso auditado)
                </span>
              </>
            ) : null}
          </dd>

          <dt>Classificação</dt>
          <dd>
            <strong>{raioX.pontuacaoTotal} pontos</strong> · {raioX.posicaoNaFila}º na fila
            {raioX.itensPontuacao ? (
              <>
                {" "}
                <span className="chip chip-atencao">
                  itens visíveis — acesso de nível SRE, auditado (D-15)
                </span>
              </>
            ) : (
              <>
                {" "}
                <span className="chip chip-neutro">itens não visíveis para este perfil</span>
              </>
            )}
          </dd>

          <dt>Status do processo</dt>
          <dd>
            {raioX.estadoOpcao ? (
              <>
                {raioX.estadoOpcao.estado}
                {raioX.estadoOpcao.prazoMatriculaAte ? (
                  raioX.estadoOpcao.prazoVigente ? (
                    <span className="chip chip-atencao">
                      {" "}⏱ prazo até {raioX.estadoOpcao.prazoMatriculaAte.slice(0, 10)}
                    </span>
                  ) : (
                    <span className="chip chip-grave"> ⚠ prazo vencido</span>
                  )
                ) : null}
              </>
            ) : (
              "não disponível"
            )}
          </dd>
        </dl>
      </section>

      <section className="cartao">
        <h3>Registrar contato agora — 2 cliques, observação opcional</h3>
        <p className="cartao-descricao">
          Botões de desfecho pré-definidos (D-11): formulário com texto
          obrigatório garante histórico vazio em três semanas.
        </p>
        <p>
          {DESFECHOS_RAPIDOS.map((desfecho) => (
            <button
              key={desfecho}
              type="button"
              className="botao-desfecho"
              style={{ marginRight: 8 }}
              onClick={() => registrar(desfecho)}
            >
              {ROTULO_DESFECHO[desfecho]}
            </button>
          ))}
        </p>

        <h3>Histórico de contato</h3>
        {derivados.nuncaContatado && registrosManuais.length === 0 ? (
          <div className="caixa-grave">
            📵 <strong>Nunca contatado.</strong> Nenhuma tentativa registrada para
            esta família — este é exatamente o caso que o histórico existe para
            expor.
          </div>
        ) : null}
        {derivados.escaladaParaSre ? (
          <div className="caixa-grave">
            ⚠ <strong>3+ tentativas sem sucesso</strong> — pendência escalada para
            a SRE.
          </div>
        ) : null}
        <ul className="timeline">
          {registrosManuais.map((registro, i) => (
            <li key={`manual-${i}`}>
              <span className="timeline-quando">agora</span>
              <span>
                <span className="chip chip-info">LIGACAO · UNIDADE</span>{" "}
                {ROTULO_DESFECHO[registro.desfecho]}{" "}
                <span className="chip chip-bom">✓ registrado</span>
              </span>
            </li>
          ))}
          {(raioX.historicoContato ?? []).map((registro, i) => (
            <li key={i}>
              <span className="timeline-quando">
                {registro.quando.slice(0, 10)} {registro.quando.slice(11, 16)}
              </span>
              <span>
                <span className="chip chip-info">
                  {registro.canal} · {registro.autor.tipo}
                  {registro.direcao === "ENTRADA" ? " · ↩ a família procurou" : ""}
                </span>{" "}
                {ROTULO_DESFECHO[registro.desfecho]}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="cartao">
        {avisos.map((aviso) => (
          <p className="nota-rodape" key={aviso}>
            ⚠️ {aviso}
          </p>
        ))}
        <p className="nota-rodape">
          Em produção, abrir esta tela gera registro de auditoria de leitura
          (D-15): quem viu os dados desta criança, quando e por quê.
        </p>
        <p>
          <Link className="botao botao-secundario" href={`/unidade?perfil=${sessao.perfil}&unidade=${sessao.unidadeId ?? ""}`}>
            ← Voltar ao painel
          </Link>
        </p>
      </section>
    </>
  );
}
