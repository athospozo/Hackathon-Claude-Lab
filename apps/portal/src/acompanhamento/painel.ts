// C-02 — As regras de exibição da página de acompanhamento.
//
// Função pura: recebe o dado das trilhas A e B mais o relógio, devolve o painel
// pronto. Sem I/O, sem `Date.now()`, sem acesso a rede. Toda a suíte de C-02
// roda contra isto, sem A e sem B implementadas.

import { formatarDataCurtaSaoPaulo } from "@creche/notificacao";
import type { Probabilidade } from "@creche/contracts";
import type {
  ChanceExibida,
  EntradaPainel,
  OpcaoEscolhida,
  OpcaoExibida,
  PainelAcompanhamento,
  PosicaoExibida,
  PrazoExibido,
} from "./modelo.js";
import { TEXTOS, nomeGrupamento, nomeHorario } from "./textos.js";


/**
 * A MESMA função que formata a data do WhatsApp (C-09) formata a do portal —
 * "a data no portal e a do WhatsApp são a mesma" é garantia estrutural, não
 * teste de coincidência. Fuso fixo de São Paulo: deixar no fuso do navegador
 * produz divergência de um dia para quem acessa de madrugada.
 */
export function formatarData(iso: string): string {
  return formatarDataCurtaSaoPaulo(iso);
}

/**
 * Sem base é diferente de chance zero, e a diferença é a coisa mais importante
 * desta tela. `amostra = 0` com faixa "ALTA" continua sendo sem base — na
 * dúvida entre o rótulo e o tamanho da amostra, o tamanho da amostra manda.
 */
function semBase(p: Probabilidade): boolean {
  return p.amostra === 0 || p.baseadoEm === "SEM_BASE" || p.faixa === "INSUFICIENTE";
}

function chanceSemBase(): ChanceExibida {
  return {
    rotulo: TEXTOS.chance.SEM_BASE,
    faixaTexto: TEXTOS.faixaSemBase,
    explicacao: TEXTOS.explicacaoAusente,
    temBase: false,
  };
}

function emCadaCem(valor: number): number {
  const limitado = Math.min(1, Math.max(0, valor));
  return Math.round(limitado * 100);
}

export function montarChance(probabilidade: Probabilidade | null): ChanceExibida {
  if (probabilidade === null || semBase(probabilidade)) return chanceSemBase();

  const [a, b] = probabilidade.ic80;
  const menor = Math.min(emCadaCem(a), emCadaCem(b));
  const maior = Math.max(emCadaCem(a), emCadaCem(b));
  const rotulo =
    probabilidade.faixa === "ALTA"
      ? TEXTOS.chance.ALTA
      : probabilidade.faixa === "MEDIA"
        ? TEXTOS.chance.MEDIA
        : TEXTOS.chance.BAIXA;

  // A explicação vem de B e é obrigatória no contrato. Se chegar vazia, a tela
  // não fica sem explicação: cai no texto de "ainda calculando". Número sem
  // explicação é o que produz processo judicial.
  const explicacao =
    probabilidade.explicacao.trim() === "" ? TEXTOS.explicacaoAusente : probabilidade.explicacao;

  return { rotulo, faixaTexto: TEXTOS.faixaTexto(menor, maior), explicacao, temBase: true };
}

function montarPosicao(opcao: OpcaoEscolhida): PosicaoExibida {
  if (opcao.posicaoNaFila === null) {
    return { conhecida: false, texto: TEXTOS.posicaoDesconhecida };
  }
  const { posicao, total } = opcao.posicaoNaFila;
  return { conhecida: true, texto: TEXTOS.posicaoConhecida(posicao, total) };
}

function montarOpcao(opcao: OpcaoEscolhida): OpcaoExibida {
  return {
    ordem: opcao.ordemOpcao,
    // Unidade sem nome no cadastro aparece pelo código, não como "undefined".
    unidade: opcao.nomeUnidade ?? `Unidade ${opcao.unidadeId}`,
    turma: TEXTOS.turma(nomeGrupamento(opcao.grupamento), nomeHorario(opcao.horario)),
    posicao: montarPosicao(opcao),
    chance: montarChance(opcao.probabilidade),
  };
}

function montarPrazo(entrada: EntradaPainel, agora: Date, nomePorUnidade: Map<string, string>): PrazoExibido | null {
  if (entrada.convocacao === null) return null;
  const { unidadeId, prazoMatriculaAte, documentos } = entrada.convocacao;
  return {
    unidade: nomePorUnidade.get(unidadeId) ?? `Unidade ${unidadeId}`,
    dataTexto: formatarData(prazoMatriculaAte),
    expirado: Date.parse(prazoMatriculaAte) <= agora.getTime(),
    documentos: [...documentos],
  };
}

function montarProximosPassos(entrada: EntradaPainel, prazo: PrazoExibido | null): string[] {
  if (entrada.matriculaEfetivada) return [TEXTOS.passos.matriculado];
  if (prazo !== null) {
    return prazo.expirado
      ? [TEXTOS.passos.prazoExpirado, TEXTOS.passos.mantenhaContato]
      : [TEXTOS.passos.convocado, TEXTOS.passos.mantenhaContato];
  }
  if (entrada.opcoes.length === 0) return [TEXTOS.passos.semOpcoes];
  return [TEXTOS.passos.naFila, TEXTOS.passos.mantenhaContato];
}

export function montarPainel(entrada: EntradaPainel, agora: Date): PainelAcompanhamento {
  const nomePorUnidade = new Map<string, string>();
  for (const o of entrada.opcoes) {
    if (o.nomeUnidade !== null) nomePorUnidade.set(o.unidadeId, o.nomeUnidade);
  }

  const opcoes = [...entrada.opcoes]
    .sort((a, b) => a.ordemOpcao - b.ordemOpcao)
    .map(montarOpcao);
  const prazo = montarPrazo(entrada, agora, nomePorUnidade);

  return {
    titulo: TEXTOS.titulo,
    opcoes,
    prazo,
    proximosPassos: montarProximosPassos(entrada, prazo),
    avisoAnonimizacao: TEXTOS.avisoAnonimizacao,
    avisoSemPromessa: TEXTOS.avisoSemPromessa,
  };
}
