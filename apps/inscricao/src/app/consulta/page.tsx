"use client";

// Aba "Consulta Inscrição": acompanhamento pelo protocolo do comprovante.
// Protótipo sem backend — o andamento exibido é DERIVADO deterministicamente
// do protocolo + CPF, apenas para demonstrar a tela (GET /inscricoes/:id, A-07).

import { useEffect, useState } from "react";
import {
  REGEX_PROTOCOLO,
  consultarInscricao,
  type ResultadoConsulta,
} from "@/dominio/consulta";
import { cpfValido, formatarCpf } from "@/dominio/validacao";
import { Campo } from "@/componentes/Campo";

export default function PaginaConsulta() {
  const [protocolo, setProtocolo] = useState("");
  const [cpf, setCpf] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoConsulta | null>(null);

  const consultar = (protocoloAtual: string, cpfAtual: string) => {
    setResultado(null);
    if (!REGEX_PROTOCOLO.test(protocoloAtual.trim().toUpperCase())) {
      setErro("Protocolo inválido — o formato é CRE-2026-000000 (veja o comprovante).");
      return;
    }
    if (!cpfValido(cpfAtual)) {
      setErro("CPF do responsável inválido.");
      return;
    }
    setErro(null);
    setResultado(consultarInscricao(protocoloAtual, cpfAtual));
  };

  // Prefill via query (?protocolo=...&cpf=...) — modo debug/apresentação.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const protocoloParam = params.get("protocolo");
    const cpfParam = params.get("cpf");
    if (protocoloParam) setProtocolo(protocoloParam.toUpperCase());
    if (cpfParam) setCpf(formatarCpf(cpfParam));
    if (protocoloParam && cpfParam) consultar(protocoloParam, cpfParam);
  }, []);

  return (
    <section className="cartao">
      <h2>Consulta Inscrição</h2>
      <p className="cartao-descricao">
        Acompanhe a sua inscrição com o número do protocolo do comprovante e o
        CPF do responsável. A listagem de convocação fica disponível durante
        todo o ano letivo (Res. 542, Art. 11).
      </p>
      <div className="grade">
        <Campo id="protocolo" rotulo="Número do protocolo">
          <input
            id="protocolo"
            type="text"
            placeholder="CRE-2026-000000"
            value={protocolo}
            onChange={(e) => setProtocolo(e.target.value.toUpperCase())}
          />
        </Campo>
        <Campo id="cpf-consulta" rotulo="CPF do responsável">
          <input
            id="cpf-consulta"
            type="text"
            placeholder="000.000.000-00"
            value={cpf}
            onChange={(e) => setCpf(formatarCpf(e.target.value))}
          />
        </Campo>
      </div>
      <p>
        <button
          type="button"
          className="botao botao-primario"
          onClick={() => consultar(protocolo, cpf)}
        >
          Consultar
        </button>
      </p>

      {erro ? (
        <div className="caixa-sensivel" role="alert">
          {erro}
        </div>
      ) : null}

      {resultado ? (
        <>
          <div className="caixa-info">
            <strong>Protocolo {resultado.protocolo}</strong> · Pontuação no
            Procedimento Público Classificatório:{" "}
            <strong>{resultado.pontuacao} pontos</strong>
            <br />
            Etapa atual: {resultado.etapaAtual}.
          </div>
          <table className="tabela-janelas">
            <thead>
              <tr>
                <th>Opção</th>
                <th>Unidade</th>
                <th>Turno</th>
                <th>Situação</th>
                <th>Posição na fila</th>
              </tr>
            </thead>
            <tbody>
              {resultado.opcoes.map((opcao) => (
                <tr key={opcao.ordem}>
                  <td>{opcao.ordem}ª</td>
                  <td>
                    {opcao.unidade.nome}
                    <span className="unidade-meta"> · {opcao.unidade.bairro}</span>
                  </td>
                  <td>{opcao.horario}</td>
                  <td>
                    <span
                      className={`prob-faixa ${
                        opcao.situacao === "Selecionado" ? "faixa-alta" : "faixa-media"
                      }`}
                    >
                      {opcao.situacao}
                    </span>
                  </td>
                  <td>{opcao.posicaoNaFila !== null ? `${opcao.posicaoNaFila}º` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="nota-rodape-lista">
            ⚠️ Andamento fictício, gerado deterministicamente para demonstração —
            este protótipo não tem backend. Em produção, os dados vêm de
            GET /inscricoes/:id (Trilha A, A-07), com posição e probabilidade por
            opção.
          </p>
        </>
      ) : null}
    </section>
  );
}
