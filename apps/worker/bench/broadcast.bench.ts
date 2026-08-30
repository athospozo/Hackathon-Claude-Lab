// C-07 / portão de saída — broadcast simulado de 70.000 destinos com o
// provedor fake, medindo throughput e estabilidade de memória.
//
// Uso: pnpm -F @creche/worker run bench:broadcast
// Sai com código != 0 se a memória crescer além do teto ou se algum envio
// se perder — o portão da trilha depende disto.

import { ProvedorFake } from "@creche/notificacao";
import {
  RegistroEnviosMemoria,
  dryRunBroadcast,
  executarBroadcast,
  type ConfigBroadcast,
  type DestinatarioBroadcast,
} from "../src/notificacao/broadcast.js";

const TOTAL = 70_000;
const TETO_CRESCIMENTO_MB = 200;

const escrever = (linha: string): void => {
  process.stdout.write(`${linha}\n`);
};

const config: ConfigBroadcast = {
  template: "status_inscricao",
  ciclo: "bench",
  porSegundo: 10_000, // ritmo alto: o bench mede o motor, não a espera
  maxTentativas: 3,
  tamanhoLote: 500,
};

function gerarDestinatarios(total: number): DestinatarioBroadcast[] {
  const lista: DestinatarioBroadcast[] = [];
  for (let i = 0; i < total; i++) {
    lista.push({
      inscricaoId: `bench-${i}`,
      telefone: `+55219${String(i).padStart(8, "0")}`,
      consentimentoWhatsapp: { concedido: true, revogadoEm: null },
      vars: { nome_unidade: "EM Bench", posicao: String(i), link_acompanhamento: "https://exemplo/x" },
    });
  }
  return lista;
}

const destinatarios = gerarDestinatarios(TOTAL);
const fake = new ProvedorFake();
const registro = new RegistroEnviosMemoria();

const deps = {
  provedor: fake,
  registro,
  espera: () => Promise.resolve(),
  rng: () => 0.5,
};

globalThis.gc?.();
const heapAntesMb = process.memoryUsage().heapUsed / 1024 / 1024;
const inicio = performance.now();

const comprovante = dryRunBroadcast(destinatarios, config, registro, new Date());
escrever(`dry-run: ${comprovante.totalElegiveis} elegíveis, amostra ${comprovante.amostraInscricoes.join(", ")}`);

const resultado = await executarBroadcast(destinatarios, config, comprovante, deps);

const duracaoS = (performance.now() - inicio) / 1000;
globalThis.gc?.();
const heapDepoisMb = process.memoryUsage().heapUsed / 1024 / 1024;
const crescimentoMb = heapDepoisMb - heapAntesMb;

escrever(`enviados: ${resultado.enviados} de ${TOTAL} em ${duracaoS.toFixed(1)}s`);
escrever(`throughput: ${Math.round(resultado.enviados / duracaoS)} msg/s (provedor fake)`);
escrever(`heap: ${heapAntesMb.toFixed(1)} MB → ${heapDepoisMb.toFixed(1)} MB (Δ ${crescimentoMb.toFixed(1)} MB)`);

let falhou = false;
if (resultado.enviados !== TOTAL) {
  escrever(`ERRO: ${TOTAL - resultado.enviados} envios perdidos`);
  falhou = true;
}
if (crescimentoMb > TETO_CRESCIMENTO_MB) {
  escrever(`ERRO: crescimento de heap ${crescimentoMb.toFixed(1)} MB acima do teto de ${TETO_CRESCIMENTO_MB} MB`);
  falhou = true;
}
if (fake.enviados.length !== TOTAL) {
  escrever(`ERRO: fake registrou ${fake.enviados.length}, esperado ${TOTAL}`);
  falhou = true;
}

process.exit(falhou ? 1 : 0);
