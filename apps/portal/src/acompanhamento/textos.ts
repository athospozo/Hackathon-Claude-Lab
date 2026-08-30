// Todo texto que o responsável lê passa por aqui. Um lugar só, versionado —
// é daqui que C-04 monta `docs/conteudo-responsavel.md`.
//
// Regras de escrita, sem exceção:
// 1. Nenhum texto promete vaga. Nem "sua vaga", nem "você será chamado".
// 2. Nada de jargão: sem "deferimento", "classificação prévia", "indeferido".
// 3. Chance em frequência ("20 de cada 100"), não em porcentagem — porcentagem
//    é mal compreendida justamente por quem mais precisa entender.

export const TEXTOS = {
  titulo: "Acompanhe sua inscrição na creche",

  avisoAnonimizacao:
    "Atenção: este sistema está em construção e usa dados anonimizados para teste. " +
    "As informações desta página não representam a situação real de nenhuma criança.",

  avisoSemPromessa:
    "Estar na fila não garante vaga. Esta página mostra sua posição e uma estimativa, " +
    "não uma reserva.",

  posicaoConhecida: (posicao: number, total: number): string =>
    `Você está na posição ${posicao} de ${total} nesta creche.`,

  posicaoDesconhecida:
    "A posição nesta creche ainda não foi calculada. Assim que a classificação sair, ela aparece aqui.",

  chance: {
    ALTA: "Chance alta",
    MEDIA: "Chance média",
    BAIXA: "Chance baixa",
    SEM_BASE: "Sem base suficiente para estimar",
  },

  // Frequência natural, com o intervalo de confiança de 80 % do estimador de B
  // traduzido para linguagem de gente.
  faixaTexto: (menor: number, maior: number): string =>
    `Em anos parecidos, entre ${menor} e ${maior} de cada 100 famílias nesta situação conseguiram vaga.`,

  faixaSemBase:
    "Não houve casos parecidos o bastante nos anos anteriores para fazer uma estimativa. " +
    "Isso não quer dizer chance zero — quer dizer que não sabemos.",

  explicacaoAusente:
    "A estimativa desta creche ainda está sendo calculada. Volte a esta página mais tarde.",

  turma: (grupamento: string, horario: string): string => `${grupamento}, horário ${horario}`,

  prazo: {
    convocado: (unidade: string, data: string): string =>
      `Você foi chamado para a ${unidade}. Leve os documentos até ${data}.`,
    expirado: (unidade: string, data: string): string =>
      `O prazo para levar os documentos à ${unidade} terminou em ${data}. ` +
      `Procure a creche ou a CRE da sua região para saber o que fazer agora.`,
    documentosTitulo: "Documentos que você precisa levar",
  },

  passos: {
    matriculado: "Matrícula confirmada. Não é preciso fazer mais nada.",
    convocado: "Leve os documentos à creche dentro do prazo. Sem isso, a vaga não é garantida.",
    prazoExpirado: "Procure a creche onde você foi chamado ou a CRE da sua região.",
    naFila: "Você está na fila. Não é preciso fazer nada agora.",
    mantenhaContato:
      "Mantenha seu telefone atualizado nesta página. É por ele que a creche vai avisar você.",
    semOpcoes: "Não encontramos creches escolhidas nesta inscrição. Procure a CRE da sua região.",
  },

  rotulos: {
    opcoes: "Creches que você escolheu",
    opcao: (ordem: number): string => `${ordem}ª opção`,
    posicao: "Sua posição na fila",
    chance: "Estimativa de chance",
    proximosPassos: "O que acontece agora",
  },

  // C-10 — resposta à convocação pelo portal. A pergunta que separa recusa de
  // desistência é a peça mais importante: nunca inferir uma da outra.
  convocacao: {
    diasRestantes: (dias: number): string =>
      dias === 0 ? "O prazo termina hoje." : dias === 1 ? "Falta 1 dia." : `Faltam ${dias} dias.`,
    botaoAceitar: "Quero esta vaga",
    botaoRecusar: "Não quero esta vaga",
    consequenciaAceite:
      "Ao confirmar, você se compromete a levar os documentos à creche dentro do prazo. " +
      "A matrícula só é concluída com os documentos entregues.",
    perguntaContinuidade: "Você não quer esta vaga. Quer continuar na fila das suas outras opções?",
    continuidadeSim: "Sim, quero continuar na fila das outras creches",
    continuidadeNao: "Não, quero sair do processo",
    consequenciaRecusa:
      "Você abre mão da vaga nesta creche e continua na fila das suas outras opções. " +
      "Esta creche específica não será oferecida de novo neste ciclo.",
    consequenciaDesistencia:
      "Atenção: você vai sair da fila de TODAS as creches deste processo, não só desta. " +
      "Para voltar, será preciso fazer uma nova inscrição no próximo período.",
    confirmacaoFinalDesistencia:
      "Última confirmação: tem certeza de que quer sair do processo inteiro? " +
      "Depois deste passo, o portal não consegue desfazer.",
    comprovanteDesistencia:
      "Sua saída do processo foi registrada. Guarde este comprovante. " +
      "Se mudar de ideia, procure a CRE da sua região.",
    conviteForaDasOpcoes:
      "Existe uma vaga disponível em uma creche que você não escolheu. É um convite: " +
      "recusar não muda sua posição na fila das creches que você escolheu.",
    remanejamentoAviso:
      "A vaga da criança mudou de creche. Veja abaixo o antes e o depois. " +
      "Se isso for um problema para a família, você pode contestar.",
    remanejamentoContestar: "Falar com a CRE sobre esta mudança",
  },
} as const;

const NOME_GRUPAMENTO: Record<string, string> = {
  BERCARIO: "Berçário",
  MATERNAL_I: "Maternal I",
  MATERNAL_II: "Maternal II",
};

const NOME_HORARIO: Record<string, string> = {
  INTEGRAL: "integral",
  PARCIAL: "parcial",
};

export function nomeGrupamento(grupamento: string): string {
  return NOME_GRUPAMENTO[grupamento] ?? grupamento;
}

export function nomeHorario(horario: string): string {
  return NOME_HORARIO[horario] ?? horario.toLowerCase();
}
