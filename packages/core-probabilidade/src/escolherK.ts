// B-12 🟡: "k e a frequência de recálculo... esta pode ser decidida pelo
// agente com dado: escolha o k que minimiza o Brier score na validação de
// B-09 e registre o número no model card." Não entra em `pnpm test` (regra
// invíolável #7) — roda com:
// pnpm -F @creche/core-probabilidade run escolher-k
//
// Simulação: para cada (unidade, grupamento, horario) de 2025, ordena as
// opções por `data_criacao` real e, pra cada uma, usa só as que chegaram
// ANTES dela no mesmo grupo como "ciclo atual conhecido até aquele momento"
// — nunca espia o próprio resultado nem o futuro do ciclo. O histórico
// (p_historico) vem de 2024, treinado uma vez, igual a B-09.
import { iterarQueryA } from "@creche/etl";
import { agregarHistorico, brierScore, misturarComCicloAtual, estimarBaseline, type OpcaoHistorica } from "./index.js";

const ANO_TREINO = 2024;
const ANO_TESTE = 2025;
const CANDIDATOS_K = [1, 2, 5, 10, 15, 20, 30, 50, 100, 200, 400];

interface LinhaComData extends OpcaoHistorica {
  dataCriacao: string;
}

function chave(o: Pick<OpcaoHistorica, "unidadeId" | "grupamento" | "horario">): string {
  return `${o.unidadeId}|${o.grupamento}|${o.horario}`;
}

async function main(): Promise<void> {
  const treino: OpcaoHistorica[] = [];
  const teste: LinhaComData[] = [];

  for await (const { linha } of iterarQueryA()) {
    if (linha.ano !== ANO_TREINO && linha.ano !== ANO_TESTE) continue;
    const opcao: LinhaComData = {
      ano: linha.ano,
      unidadeId: linha.unidadeId,
      grupamento: linha.grupamento as OpcaoHistorica["grupamento"],
      horario: linha.horario as OpcaoHistorica["horario"],
      ordemOpcao: linha.opcao,
      situacao: linha.situacao as OpcaoHistorica["situacao"],
      dataCriacao: linha.dataCriacao,
    };
    if (linha.ano === ANO_TREINO) treino.push(opcao);
    else teste.push(opcao);
  }

  const agregadosTreino = agregarHistorico(treino);
  const porChaveTreino = new Map(agregadosTreino.map((a) => [chave(a), a]));
  const totalOpcoesTreino = agregadosTreino.reduce((s, a) => s + a.opcoesRecebidas, 0);
  const totalConfirmadasTreino = agregadosTreino.reduce((s, a) => s + a.confirmadas, 0);
  const contextoMicroarea = { pMicroarea: totalConfirmadasTreino / totalOpcoesTreino, amostraMicroarea: totalOpcoesTreino };

  const porGrupo = new Map<string, LinhaComData[]>();
  for (const linha of teste) {
    const grupo = porGrupo.get(chave(linha)) ?? [];
    grupo.push(linha);
    porGrupo.set(chave(linha), grupo);
  }
  for (const grupo of porGrupo.values()) grupo.sort((a, b) => a.dataCriacao.localeCompare(b.dataCriacao));

  console.log(`Treino (${ANO_TREINO}): ${treino.length} linhas. Teste (${ANO_TESTE}): ${teste.length} linhas.\n`);

  let melhorK = CANDIDATOS_K[0]!;
  let melhorBrier = Infinity;

  for (const k of CANDIDATOS_K) {
    const amostras: { p: number; confirmado: boolean }[] = [];
    for (const grupo of porGrupo.values()) {
      const agregado = porChaveTreino.get(chave(grupo[0]!)) ?? { opcoesRecebidas: 0, confirmadas: 0, notaDeCorte: null };
      const historico = estimarBaseline(agregado, contextoMicroarea);

      let confirmadasAteAqui = 0;
      for (let i = 0; i < grupo.length; i += 1) {
        const nAtual = i; // quantas opções deste grupo já chegaram antes desta
        const pCicloAtual = nAtual === 0 ? historico.p : confirmadasAteAqui / nAtual;
        const misto = misturarComCicloAtual(historico, pCicloAtual, nAtual, k);
        const confirmado = grupo[i]!.situacao === "CONFIRMADO";
        amostras.push({ p: misto.p, confirmado });
        if (confirmado) confirmadasAteAqui += 1;
      }
    }

    const brier = brierScore(amostras);
    console.log(`k=${k}\tBrier=${brier.toFixed(5)}`);
    if (brier < melhorBrier) {
      melhorBrier = brier;
      melhorK = k;
    }
  }

  console.log(`\nMelhor k: ${melhorK} (Brier=${melhorBrier.toFixed(5)})`);
}

await main();
