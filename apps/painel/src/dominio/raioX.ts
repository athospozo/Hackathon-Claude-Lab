// D-10 — Raio-X do candidato: o payload que a unidade vê.
// A minimização (D-09) é aplicada AQUI, na montagem do objeto — campo
// proibido não entra no payload; o front nunca é a barreira.

import type { Perfil, RegistroContato } from "@creche/contracts";
import { minimizarPayload, podeVerCampo } from "@creche/autorizacao";
import {
  buscarUnidade,
  camposNovosDe,
  hashEstavel,
  OPCOES_DERIVADAS,
  type OpcaoDerivada,
} from "./dados";
import { derivadosDeContato, historicoDeContato, type DerivadosContato } from "./contato";

export interface RaioX {
  identificacao?: {
    codigoAluno: string; // anonimizado — padrão aluno_NNNNNNN das bases
    nascimentoAnoMes: string;
    grupamento: string;
    horario: string;
    unidadeNome: string;
  };
  contatos?: {
    telefonePrincipalMascarado: string;
    emergencia: {
      nome: string;
      parentesco: string;
      telefoneMascarado: string;
      aceitaWhatsapp: boolean;
      verificadoEm: string | null;
      possivelmenteDesatualizado: boolean; // verificadoEm > 12 meses ou nulo
    } | null;
  };
  janelasContato?: Array<{ diaSemana: number; horaInicio: string; horaFim: string }>;
  justificativaCategoria?: string | null;
  justificativaTexto?: string | null; // só chega para perfil SRE
  pontuacaoTotal?: number;
  posicaoNaFila?: number;
  itensPontuacao?: Array<{ pergId: number; resposta: string }>; // só SRE, acesso auditado
  historicoContato?: RegistroContato[];
  estadoOpcao?: {
    estado: string;
    prazoMatriculaAte: string | null;
    prazoVigente: boolean;
  };
}

export interface RaioXCompleto {
  raioX: Partial<RaioX>;
  derivados: DerivadosContato;
  opcao: OpcaoDerivada;
  avisos: string[];
}

function mascarar(telefone: string): string {
  const digitos = telefone.replace(/\D/g, "");
  return digitos.length >= 8 ? `${digitos.slice(0, 4)}****${digitos.slice(-4)}` : "****";
}

/** Monta o raio-X de uma inscrição já MINIMIZADO para o perfil — ou null se a inscrição não existe. */
export function montarRaioX(inscricaoId: string, perfil: Perfil): RaioXCompleto | null {
  const opcao = OPCOES_DERIVADAS.find((o) => o.inscricaoId === inscricaoId);
  if (!opcao) return null;

  const unidade = buscarUnidade(opcao.unidadeId);
  const campos = camposNovosDe(inscricaoId);
  const h = hashEstavel(`raiox|${inscricaoId}`);

  const emergencia = campos.contatoEmergencia;
  const historico = historicoDeContato(inscricaoId, opcao.unidadeId);
  const justificativa = campos.justificativas[0] ?? null;

  const payloadCompleto: RaioX = {
    identificacao: {
      codigoAluno: `aluno_${String(1_000_000 + (h % 9_000_000))}`,
      nascimentoAnoMes: `202${4 + (h % 2)}-${String(1 + (h % 12)).padStart(2, "0")}`,
      grupamento: opcao.grupamento,
      horario: opcao.horario,
      unidadeNome: unidade?.nome ?? opcao.unidadeId,
    },
    contatos: {
      telefonePrincipalMascarado: mascarar(`+55219${String(h % 100_000_000).padStart(8, "0")}`),
      emergencia: emergencia
        ? {
            nome: emergencia.nome ?? "não informado",
            parentesco: emergencia.parentesco ?? "não informado",
            telefoneMascarado: mascarar(emergencia.telefone),
            aceitaWhatsapp: emergencia.aceitaWhatsapp,
            verificadoEm: emergencia.verificadoEm,
            possivelmenteDesatualizado: emergencia.verificadoEm === null,
          }
        : null,
    },
    janelasContato: campos.janelasContato,
    justificativaCategoria: justificativa?.motivo ?? null,
    // Texto livre de periculosidade: SENSÍVEL — só entra no payload se o
    // perfil puder vê-lo, e mesmo assim o protótipo não o exibe (D-15
    // exigiria auditoria de leitura antes).
    justificativaTexto:
      justificativa?.motivo === "PERICULOSIDADE" ? "[restrito — acesso auditado no nível SRE]" : null,
    pontuacaoTotal: opcao.pontuacaoTotal,
    posicaoNaFila: opcao.posicao,
    itensPontuacao: [
      // Itens FICTÍCIOS derivados por hash — nunca exibidos a perfil de unidade.
      { pergId: 28, resposta: h % 2 === 0 ? "SIM" : "NAO" },
      { pergId: 31, resposta: h % 5 === 0 ? "SIM" : "NAO" },
    ],
    historicoContato: historico,
    estadoOpcao: {
      estado: opcao.estado,
      prazoMatriculaAte: opcao.prazoMatriculaAte,
      prazoVigente: opcao.prazoVigente,
    },
  };

  const raioX = minimizarPayload(perfil, payloadCompleto);

  const avisos = [
    "Dados anonimizados/sintéticos — protótipo; nenhum número representa a realidade.",
    "Interpretação de situação histórica não validada pela SME (🟡 D-5).",
  ];
  if (!podeVerCampo(perfil, "itensPontuacao")) {
    avisos.push(
      "Itens da pontuação não disponíveis para o seu perfil (LGPD art. 11 — 🟡 D-4).",
    );
  }

  return { raioX, derivados: derivadosDeContato(historico), opcao, avisos };
}
