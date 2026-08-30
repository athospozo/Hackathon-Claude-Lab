// Validação do formulário de inscrição — função PURA, extraída da interface
// para ser testável sem navegador (regra do esboço §8: toda regra de negócio
// mora em função pura).

import type { DadosInscricao } from "./tipos";
import { indicarGrupamento } from "./grupamento";
import {
  cepValido,
  cpfValido,
  emailValido,
  janelaValida,
  somenteDigitos,
  telefoneValido,
} from "./validacao";

export const MAX_OPCOES = 5; // Res. 542, Art. 6º, §1º, X

export const PASSO_CRIANCA = 0;
export const PASSO_RESPONSAVEL = 1;
export const PASSO_ENDERECOS = 2;
export const PASSO_QUESTIONARIO = 3;
export const PASSO_OPCOES = 4;
export const PASSO_REVISAO = 5;

export function errosDoPasso(passo: number, dados: DadosInscricao): string[] {
  const erros: string[] = [];
  if (passo === PASSO_CRIANCA) {
    if (dados.nomeCrianca.trim().length < 5) erros.push("Nome da criança incompleto.");
    if (!cpfValido(dados.cpfCrianca)) erros.push("CPF da criança inválido.");
    if (!indicarGrupamento(dados.nascimentoCrianca).elegivel)
      erros.push(
        "Data de nascimento fora da faixa da Creche (6 meses a 3 anos e 11 meses em 31/03/2026).",
      );
    if (!dados.redeOrigem) erros.push("Informe a rede escolar de origem.");
    if (dados.gemelar && !dados.inscricaoGemelar.trim())
      erros.push("Informe o número de inscrição do primeiro gemelar.");
  }
  if (passo === PASSO_RESPONSAVEL) {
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
  if (passo === PASSO_ENDERECOS) {
    for (const endereco of dados.enderecos) {
      if (!cepValido(endereco.cep) || !endereco.bairro.trim()) {
        erros.push("Todo endereço precisa de CEP (8 dígitos) e bairro.");
        break;
      }
    }
  }
  if (passo === PASSO_OPCOES) {
    if (dados.opcoes.length === 0) erros.push("Escolha ao menos uma creche.");
    if (dados.opcoes.length > MAX_OPCOES)
      erros.push(`No máximo ${MAX_OPCOES} opções de creche (Res. 542, Art. 6º, §1º, X).`);
    const idsVistos = new Set<string>();
    for (const [indice, opcao] of dados.opcoes.entries()) {
      if (idsVistos.has(opcao.unidadeId))
        erros.push(`A opção ${indice + 1} repete uma unidade já escolhida.`);
      idsVistos.add(opcao.unidadeId);
      const just = opcao.justificativa;
      if (!just.motivo) {
        erros.push(`A opção ${indice + 1} está sem justificativa.`);
        continue;
      }
      if ((just.motivo === "OUTRO" || just.motivo === "PERICULOSIDADE") && !just.texto.trim())
        erros.push(`A opção ${indice + 1} exige descrição em texto para o motivo escolhido.`);
      if (just.motivo === "TRABALHO" && dados.enderecos.every((e) => e.tipo !== "TRABALHO"))
        erros.push(
          `A opção ${indice + 1} justifica "perto do trabalho", mas nenhum endereço de trabalho foi cadastrado.`,
        );
    }
  }
  return erros;
}

/** Valida a inscrição inteira (todos os passos) de uma vez. */
export function errosDaInscricao(dados: DadosInscricao): string[] {
  return [
    ...errosDoPasso(PASSO_CRIANCA, dados),
    ...errosDoPasso(PASSO_RESPONSAVEL, dados),
    ...errosDoPasso(PASSO_ENDERECOS, dados),
    ...errosDoPasso(PASSO_OPCOES, dados),
  ];
}
