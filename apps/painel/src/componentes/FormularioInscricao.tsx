"use client";

import { useEffect, useState } from "react";
import type { DadosInscricao } from "@/dominio/tipos";
import { errosDoPasso } from "@/dominio/validarInscricao";
import { gerarProtocolo } from "@/dominio/consulta";
import { clonarExemplo } from "@/dominio/exemplo";
import { Stepper } from "./Stepper";
import { BarraDebug } from "./BarraDebug";
import { PassoCrianca } from "./PassoCrianca";
import { PassoResponsavel } from "./PassoResponsavel";
import { PassoEnderecos } from "./PassoEnderecos";
import { PassoQuestionario } from "./PassoQuestionario";
import { PassoOpcoes } from "./PassoOpcoes";
import { PassoRevisao } from "./PassoRevisao";

const DADOS_INICIAIS: DadosInscricao = {
  nomeCrianca: "",
  cpfCrianca: "",
  nascimentoCrianca: "",
  redeOrigem: "",
  gemelar: false,
  inscricaoGemelar: "",
  nomeResponsavel: "",
  cpfResponsavel: "",
  nascimentoResponsavel: "",
  email: "",
  telefone: "",
  nis: "",
  aceitaWhatsappPrincipal: true,
  consentimentoWhatsapp: false,
  contatoEmergencia: {
    tipo: "EMERGENCIA",
    nome: "",
    parentesco: "",
    telefone: "",
    email: "",
    aceitaWhatsapp: false,
  },
  janelas: [],
  canalPreferido: "WHATSAPP",
  enderecos: [
    {
      id: "end-residencia",
      tipo: "RESIDENCIA",
      cep: "",
      bairro: "",
      rotulo: "",
      usarNoRanking: true,
    },
  ],
  respostas: {},
  opcoes: [],
};

export function FormularioInscricao() {
  const [dados, setDados] = useState<DadosInscricao>(DADOS_INICIAIS);
  const [passo, setPasso] = useState(0);
  const [tentouAvancar, setTentouAvancar] = useState(false);
  const [protocolo, setProtocolo] = useState<string | null>(null);
  const [debug, setDebug] = useState(false);

  // Modo debug temporário: ?debug=1 [&passo=1..6 | &comprovante=1]
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("debug") !== "1") return;
    setDebug(true);
    const passoParam = Number(params.get("passo"));
    if (passoParam >= 1 && passoParam <= 6) {
      setDados(clonarExemplo());
      setPasso(passoParam - 1);
    }
    if (params.get("comprovante") === "1") {
      const exemplo = clonarExemplo();
      setDados(exemplo);
      setProtocolo(gerarProtocolo(exemplo.cpfCrianca, exemplo.nascimentoCrianca));
    }
  }, []);

  const atualizar = (parcial: Partial<DadosInscricao>) =>
    setDados((atual) => ({ ...atual, ...parcial }));

  const erros = errosDoPasso(passo, dados);

  const avancar = () => {
    if (erros.length > 0) {
      setTentouAvancar(true);
      return;
    }
    setTentouAvancar(false);
    setPasso((p) => Math.min(p + 1, 5));
  };

  const voltar = () => {
    setTentouAvancar(false);
    setPasso((p) => Math.max(p - 1, 0));
  };

  const enviar = () => {
    setProtocolo(gerarProtocolo(dados.cpfCrianca, dados.nascimentoCrianca));
  };

  const limpar = () => {
    setDados(DADOS_INICIAIS);
    setPasso(0);
    setTentouAvancar(false);
    setProtocolo(null);
  };

  // Ações do modo debug: pular de passo preenche o exemplo se o formulário
  // ainda estiver vazio, para as validações não travarem a demonstração.
  const debugIrPara = (novoPasso: number) => {
    setDados((atual) => (atual.nomeCrianca ? atual : clonarExemplo()));
    setTentouAvancar(false);
    setProtocolo(null);
    setPasso(novoPasso);
  };

  const debugPreencher = () => {
    setDados(clonarExemplo());
    setTentouAvancar(false);
    setProtocolo(null);
  };

  const debugComprovante = () => {
    const exemplo = clonarExemplo();
    setDados(exemplo);
    setProtocolo(gerarProtocolo(exemplo.cpfCrianca, exemplo.nascimentoCrianca));
  };

  const barraDebug = debug ? (
    <BarraDebug
      passoAtual={passo}
      aoIrPara={debugIrPara}
      aoPreencher={debugPreencher}
      aoComprovante={debugComprovante}
      aoLimpar={limpar}
    />
  ) : null;

  if (protocolo) {
    return (
      <>
        <div className="cartao comprovante">
          <h2>Inscrição registrada ✅</h2>
          <p className="comprovante-numero">{protocolo}</p>
          <p>
            Guarde este número. A comprovação documental dos critérios declarados
            será de <strong>11 a 17/12/2025</strong> na creche/EDI indicada no
            comprovante; o resultado sai em <strong>21/01/2026</strong> no
            matricula.rio (Anexo II da Res. 542).
          </p>
          <p className="cartao-descricao">
            Você receberá as atualizações por {dados.canalPreferido.toLowerCase()}
            {dados.consentimentoWhatsapp ? " (consentimento WhatsApp registrado)" : ""}.
            Em protótipo, nenhum dado foi enviado a servidor algum.
          </p>
          <button type="button" className="botao botao-secundario" onClick={limpar}>
            Nova inscrição
          </button>
        </div>
        {barraDebug}
      </>
    );
  }

  return (
    <>
      <Stepper passoAtual={passo} />

      {passo === 0 ? (
        <PassoCrianca dados={dados} atualizar={atualizar} tentouAvancar={tentouAvancar} />
      ) : null}
      {passo === 1 ? (
        <PassoResponsavel dados={dados} atualizar={atualizar} tentouAvancar={tentouAvancar} />
      ) : null}
      {passo === 2 ? (
        <PassoEnderecos dados={dados} atualizar={atualizar} tentouAvancar={tentouAvancar} />
      ) : null}
      {passo === 3 ? <PassoQuestionario dados={dados} atualizar={atualizar} /> : null}
      {passo === 4 ? (
        <PassoOpcoes dados={dados} atualizar={atualizar} tentouAvancar={tentouAvancar} />
      ) : null}
      {passo === 5 ? <PassoRevisao dados={dados} /> : null}

      {tentouAvancar && erros.length > 0 ? (
        <div className="caixa-sensivel" role="alert">
          <strong>Corrija antes de continuar:</strong>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
            {erros.map((erro) => (
              <li key={erro}>{erro}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="acoes">
        <button
          type="button"
          className="botao botao-secundario"
          onClick={voltar}
          disabled={passo === 0}
        >
          ← Voltar
        </button>
        {passo < 5 ? (
          <button type="button" className="botao botao-primario" onClick={avancar}>
            Continuar →
          </button>
        ) : (
          <button type="button" className="botao botao-primario" onClick={enviar}>
            Enviar inscrição
          </button>
        )}
      </div>

      {barraDebug}
    </>
  );
}
