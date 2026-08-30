"use client";

import { useState } from "react";
import type { DadosInscricao } from "@/dominio/tipos";
import { indicarGrupamento } from "@/dominio/grupamento";
import {
  cepValido,
  cpfValido,
  emailValido,
  janelaValida,
  somenteDigitos,
  telefoneValido,
} from "@/dominio/validacao";
import { hashEstavel } from "@/dominio/probabilidade";
import { Stepper } from "./Stepper";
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

function errosDoPasso(passo: number, dados: DadosInscricao): string[] {
  const erros: string[] = [];
  if (passo === 0) {
    if (dados.nomeCrianca.trim().length < 5) erros.push("Nome da criança incompleto.");
    if (!cpfValido(dados.cpfCrianca)) erros.push("CPF da criança inválido.");
    if (!indicarGrupamento(dados.nascimentoCrianca).elegivel)
      erros.push("Data de nascimento fora da faixa da Creche (6 meses a 3 anos e 11 meses em 31/03/2026).");
    if (!dados.redeOrigem) erros.push("Informe a rede escolar de origem.");
    if (dados.gemelar && !dados.inscricaoGemelar.trim())
      erros.push("Informe o número de inscrição do primeiro gemelar.");
  }
  if (passo === 1) {
    if (dados.nomeResponsavel.trim().length < 5) erros.push("Nome do responsável incompleto.");
    if (!cpfValido(dados.cpfResponsavel)) erros.push("CPF do responsável inválido.");
    if (!dados.nascimentoResponsavel) erros.push("Data de nascimento do responsável.");
    if (!emailValido(dados.email)) erros.push("E-mail inválido.");
    if (!telefoneValido(dados.telefone)) erros.push("Telefone principal inválido.");
    const emergencia = dados.contatoEmergencia;
    if (emergencia.nome.trim().length < 3 || !emergencia.parentesco.trim())
      erros.push("Contato de emergência precisa de nome e parentesco.");
    if (!telefoneValido(emergencia.telefone))
      erros.push("Telefone do contato de emergência inválido.");
    else if (somenteDigitos(emergencia.telefone) === somenteDigitos(dados.telefone))
      erros.push("O contato de emergência precisa ter telefone diferente do principal.");
    if (dados.janelas.some((j) => !janelaValida(j.horaInicio, j.horaFim)))
      erros.push("Há janela de contato com horário inválido (início deve ser antes do fim).");
  }
  if (passo === 2) {
    for (const endereco of dados.enderecos) {
      if (!cepValido(endereco.cep) || !endereco.bairro.trim()) {
        erros.push("Todo endereço precisa de CEP (8 dígitos) e bairro.");
        break;
      }
    }
  }
  if (passo === 4) {
    if (dados.opcoes.length === 0) erros.push("Escolha ao menos uma creche.");
    for (const [indice, opcao] of dados.opcoes.entries()) {
      const just = opcao.justificativa;
      if (!just.motivo) {
        erros.push(`A opção ${indice + 1} está sem justificativa.`);
        continue;
      }
      if ((just.motivo === "OUTRO" || just.motivo === "PERICULOSIDADE") && !just.texto.trim())
        erros.push(`A opção ${indice + 1} exige descrição em texto para o motivo escolhido.`);
      if (
        just.motivo === "TRABALHO" &&
        dados.enderecos.every((e) => e.tipo !== "TRABALHO")
      )
        erros.push(
          `A opção ${indice + 1} justifica "perto do trabalho", mas nenhum endereço de trabalho foi cadastrado.`,
        );
    }
  }
  return erros;
}

export function FormularioInscricao() {
  const [dados, setDados] = useState<DadosInscricao>(DADOS_INICIAIS);
  const [passo, setPasso] = useState(0);
  const [tentouAvancar, setTentouAvancar] = useState(false);
  const [protocolo, setProtocolo] = useState<string | null>(null);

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
    // Protótipo: o protocolo é derivado de forma determinística dos dados
    // (sem Math.random), no formato usado nos comprovantes do matricula.rio.
    const semente = `${somenteDigitos(dados.cpfCrianca)}|${dados.nascimentoCrianca}`;
    const numero = String(hashEstavel(semente) % 1_000_000).padStart(6, "0");
    setProtocolo(`CRE-2026-${numero}`);
  };

  if (protocolo) {
    return (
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
        <button
          type="button"
          className="botao botao-secundario"
          onClick={() => {
            setDados(DADOS_INICIAIS);
            setPasso(0);
            setProtocolo(null);
          }}
        >
          Nova inscrição
        </button>
      </div>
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
    </>
  );
}
