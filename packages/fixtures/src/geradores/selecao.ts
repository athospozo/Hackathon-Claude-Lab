import { readFile } from "node:fs/promises";
import { escreverFixture, DIR_DATA } from "../lib/saida.js";

interface CasoSelecao {
  caso: string;
  descricao: string;
  inscricaoId: string;
  unidadeId: string | null;
  dado: Record<string, unknown>;
  sintetico: true;
}

/**
 * 7 cenários da máquina de estados de seleção/matrícula que não existem
 * ainda nos dados reais (a alocação é da Trilha D, que ainda não rodou) —
 * sintéticos por definição, não uma amostra de nada. Cobrem exatamente os
 * casos listados em S0-04: as duas respostas da pergunta discriminadora
 * recusa×desistência, prazo expirado, sobrealocação, unidade com
 * oferta/fila desequilibradas nos dois sentidos, e contato sem janela.
 */
export async function gerarCasosLimiteSelecao(): Promise<void> {
  const bruto = await readFile(`${DIR_DATA}unidades-com-geo.json`, "utf-8");
  const unidades: Array<{ unidadeId: string }> = JSON.parse(bruto);
  const unidadeA = unidades[0]!.unidadeId;
  const unidadeB = unidades[1]!.unidadeId;
  const unidadeC = unidades[2]!.unidadeId;
  const unidadeD = unidades[3]!.unidadeId;

  const casos: CasoSelecao[] = [
    {
      caso: "RECUSA_CONTINUA_NA_FILA",
      descricao: 'Família recusa a vaga oferecida e responde "sim" a continuar na fila das outras opções (D-01).',
      inscricaoId: "fixture-selecao:recusa-continua",
      unidadeId: unidadeA,
      dado: { estadoOpcao: "RECUSADA_PELO_RESPONSAVEL", continuarNaFila: true, estadoInscricao: "ATIVA" },
      sintetico: true,
    },
    {
      caso: "RECUSA_E_DESISTENCIA",
      descricao: 'Família recusa a vaga e responde "não" a continuar — desistência do processo inteiro, não só da vaga (D-01).',
      inscricaoId: "fixture-selecao:recusa-desiste",
      unidadeId: unidadeA,
      dado: { estadoOpcao: "RECUSADA_PELO_RESPONSAVEL", continuarNaFila: false, estadoInscricao: "DESISTENCIA" },
      sintetico: true,
    },
    {
      caso: "PRAZO_EXPIRADO",
      descricao: "Convocação sem resposta da família dentro do prazo — a opção volta a CLASSIFICADA com a posição original preservada (A-12).",
      inscricaoId: "fixture-selecao:prazo-expirado",
      unidadeId: unidadeB,
      dado: { estadoOpcao: "PRAZO_EXPIRADO", posicaoOriginalPreservada: true, prazoMatriculaAte: "2025-03-10T23:59:59.000-03:00" },
      sintetico: true,
    },
    {
      caso: "SOBREALOCACAO",
      descricao: "Unidade recebeu mais matrículas confirmadas do que vagas totais — sobrealocacao > 0, vagasOciosas nunca negativo (StatusDoProcesso).",
      inscricaoId: "fixture-selecao:sobrealocacao",
      unidadeId: unidadeB,
      dado: { vagasTotais: 20, matriculados: 23, vagasOciosas: 0, sobrealocacao: 3 },
      sintetico: true,
    },
    {
      caso: "UNIDADE_COM_OFERTA_E_FILA_ZERO",
      descricao: "Unidade com vagas ofertadas mas nenhum candidato na fila — vaga ociosa estrutural (C-11 mapa de desequilíbrio).",
      inscricaoId: "fixture-selecao:oferta-sem-fila",
      unidadeId: unidadeC,
      dado: { vagasTotais: 15, tamanhoFila: 0 },
      sintetico: true,
    },
    {
      caso: "UNIDADE_COM_FILA_E_SEM_OFERTA",
      descricao: "Unidade com candidatos na fila mas nenhuma vaga ofertada no ciclo — demanda que a rede não consegue atender ali.",
      inscricaoId: "fixture-selecao:fila-sem-oferta",
      unidadeId: unidadeD,
      dado: { vagasTotais: 0, tamanhoFila: 12 },
      sintetico: true,
    },
    {
      caso: "SEM_JANELA_DE_CONTATO",
      descricao: 'Candidato sem nenhuma janela de contato declarada — deve responder "sem preferência", nunca uma janela padrão inventada (A-09).',
      inscricaoId: "fixture-selecao:sem-janela",
      unidadeId: null,
      dado: { janelasContato: [], resultadoEsperado: "SEM_PREFERENCIA" },
      sintetico: true,
    },
  ];

  await escreverFixture("casos-limite-selecao.json", casos);
}
