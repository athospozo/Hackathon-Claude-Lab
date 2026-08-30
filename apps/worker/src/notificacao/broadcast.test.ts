import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ProvedorFake } from "@creche/notificacao";
import {
  ErroBroadcast,
  RegistroEnviosMemoria,
  dryRunBroadcast,
  executarBroadcast,
  type ConfigBroadcast,
  type DependenciasBroadcast,
  type DestinatarioBroadcast,
} from "./broadcast.js";

const AGORA = new Date("2026-03-02T14:00:00.000Z");

const CONFIG: ConfigBroadcast = {
  template: "status_inscricao",
  ciclo: "2026",
  porSegundo: 50,
  maxTentativas: 4,
  tamanhoLote: 100,
};

function destinatario(n: number, parcial: Partial<DestinatarioBroadcast> = {}): DestinatarioBroadcast {
  return {
    inscricaoId: `insc-${n}`,
    telefone: `+55219${String(n).padStart(8, "0")}`,
    consentimentoWhatsapp: { concedido: true, revogadoEm: null },
    vars: { nome_unidade: "EM Madrid", posicao: String(n), link_acompanhamento: "https://exemplo/x" },
    ...parcial,
  };
}

function criarDeps(
  overrides: Partial<Omit<DependenciasBroadcast, "registro">> & { registro?: RegistroEnviosMemoria } = {},
): DependenciasBroadcast & {
  fake: ProvedorFake;
  registro: RegistroEnviosMemoria;
  atrasos: number[];
} {
  const fake = new ProvedorFake();
  const registro = new RegistroEnviosMemoria();
  const atrasos: number[] = [];
  return {
    provedor: fake,
    registro,
    espera: (ms) => {
      atrasos.push(ms);
      return Promise.resolve();
    },
    rng: () => 0,
    fake,
    atrasos,
    ...overrides,
  };
}

function comprovanteDe(destinatarios: DestinatarioBroadcast[], deps: { registro: RegistroEnviosMemoria }) {
  return dryRunBroadcast(destinatarios, CONFIG, deps.registro, AGORA);
}

describe("consentimento (A-10)", () => {
  it("responsável SEM consentimento → envio rejeitado com motivo tipado, provedor intocado", async () => {
    const deps = criarDeps();
    const dests = [destinatario(1, { consentimentoWhatsapp: { concedido: false, revogadoEm: null } })];
    const resultado = await executarBroadcast(dests, CONFIG, comprovanteDe(dests, deps), deps);
    expect(resultado.rejeitados).toEqual([{ inscricaoId: "insc-1", motivo: "SEM_CONSENTIMENTO" }]);
    expect(resultado.enviados).toBe(0);
    expect(deps.fake.enviados).toHaveLength(0);
  });

  it("consentimento revogado → rejeitado, mesmo com concedido=true no passado", async () => {
    const deps = criarDeps();
    const dests = [
      destinatario(1, { consentimentoWhatsapp: { concedido: true, revogadoEm: "2026-01-01T00:00:00.000Z" } }),
    ];
    const resultado = await executarBroadcast(dests, CONFIG, comprovanteDe(dests, deps), deps);
    expect(resultado.rejeitados[0]?.motivo).toBe("CONSENTIMENTO_REVOGADO");
    expect(deps.fake.enviados).toHaveLength(0);
  });
});

describe("idempotência por (inscricaoId, template, ciclo)", () => {
  it("enfileirar 3× envia 1×", async () => {
    const deps = criarDeps();
    const dests = [destinatario(1), destinatario(2)];
    const comprovante = comprovanteDe(dests, deps);
    await executarBroadcast(dests, CONFIG, comprovante, deps);
    await executarBroadcast(dests, CONFIG, comprovante, deps);
    const terceira = await executarBroadcast(dests, CONFIG, comprovante, deps);
    expect(deps.fake.enviados).toHaveLength(2);
    expect(terceira.enviados).toBe(0);
    expect(terceira.puladosJaEnviados).toBe(2);
  });

  it("reprocessar após falha parcial não reenvia quem já recebeu", async () => {
    const deps = criarDeps();
    const dests = [destinatario(1), destinatario(2), destinatario(3)];
    // o 2 falha de forma definitiva na primeira rodada
    deps.fake.falharCom(dests[1]!.telefone, "NUMERO_INVALIDO", false);
    const primeira = await executarBroadcast(dests, CONFIG, comprovanteDe(dests, deps), deps);
    expect(primeira.enviados).toBe(2);
    expect(primeira.falhasDefinitivas).toEqual([{ inscricaoId: "insc-2", tipo: "NUMERO_INVALIDO" }]);

    // número corrigido; reprocessa o job inteiro
    const depois = criarDeps({ registro: deps.registro });
    const segunda = await executarBroadcast(dests, CONFIG, comprovanteDe(dests, depois), depois);
    expect(segunda.enviados).toBe(1); // só o 2
    expect(depois.fake.enviados.map((e) => e.destino)).toEqual([dests[1]!.telefone]);
  });

  it("mesmo destinatário em ciclo diferente é envio novo — a chave inclui o ciclo", async () => {
    const deps = criarDeps();
    const dests = [destinatario(1)];
    await executarBroadcast(dests, CONFIG, comprovanteDe(dests, deps), deps);
    const outroCiclo = { ...CONFIG, ciclo: "2027" };
    const comprovante2 = dryRunBroadcast(dests, outroCiclo, deps.registro, AGORA);
    const resultado = await executarBroadcast(dests, outroCiclo, comprovante2, deps);
    expect(resultado.enviados).toBe(1);
  });
});

describe("rate limit e backoff", () => {
  it("respeita a tier do número: pausa de 1s a cada `porSegundo` envios", async () => {
    const deps = criarDeps();
    const config = { ...CONFIG, porSegundo: 2 };
    const dests = [1, 2, 3, 4, 5].map((n) => destinatario(n));
    await executarBroadcast(dests, config, dryRunBroadcast(dests, config, deps.registro, AGORA), deps);
    expect(deps.atrasos.filter((ms) => ms === 1000)).toHaveLength(2); // após o 2º e o 4º
  });

  it("429 gera backoff exponencial: 1s, 2s, 4s com rng=0", async () => {
    const deps = criarDeps();
    const dests = [destinatario(1)];
    deps.fake.falharCom(dests[0]!.telefone, "LIMITE_EXCEDIDO", true, 3);
    const resultado = await executarBroadcast(dests, CONFIG, comprovanteDe(dests, deps), deps);
    expect(resultado.enviados).toBe(1); // 4ª tentativa passa
    expect(deps.atrasos).toEqual([1000, 2000, 4000]);
  });

  it("o backoff tem jitter — rng entra na soma", async () => {
    const deps = criarDeps({ rng: () => 0.5 });
    const dests = [destinatario(1)];
    deps.fake.falharCom(dests[0]!.telefone, "LIMITE_EXCEDIDO", true, 1);
    await executarBroadcast(dests, CONFIG, comprovanteDe(dests, deps), deps);
    expect(deps.atrasos).toEqual([1500]);
  });

  it("falha NÃO recuperável não gera retry nem espera", async () => {
    const deps = criarDeps();
    const dests = [destinatario(1)];
    deps.fake.falharCom(dests[0]!.telefone, "NUMERO_INVALIDO", false);
    const resultado = await executarBroadcast(dests, CONFIG, comprovanteDe(dests, deps), deps);
    expect(resultado.falhasDefinitivas).toHaveLength(1);
    expect(deps.atrasos).toEqual([]);
  });
});

describe("dry-run obrigatório", () => {
  it("dry-run devolve contagem e amostra e NÃO envia nada — verificado pelo fake", () => {
    const deps = criarDeps();
    const dests = [
      ...[1, 2, 3, 4, 5, 6, 7].map((n) => destinatario(n)),
      destinatario(8, { consentimentoWhatsapp: { concedido: false, revogadoEm: null } }),
    ];
    const comprovante = dryRunBroadcast(dests, CONFIG, deps.registro, AGORA);
    expect(comprovante.totalElegiveis).toBe(7);
    expect(comprovante.semConsentimento).toBe(1);
    expect(comprovante.amostraInscricoes).toEqual(["insc-1", "insc-2", "insc-3", "insc-4", "insc-5"]);
    expect(deps.fake.enviados).toHaveLength(0);
  });

  it("a amostra do dry-run não contém telefone — ela vai para tela e log", () => {
    const deps = criarDeps();
    const dests = [destinatario(1)];
    const comprovante = dryRunBroadcast(dests, CONFIG, deps.registro, AGORA);
    expect(JSON.stringify(comprovante)).not.toContain("+55");
  });

  it("broadcast sem dry-run prévio é recusado", async () => {
    const deps = criarDeps();
    await expect(executarBroadcast([destinatario(1)], CONFIG, null, deps)).rejects.toBeInstanceOf(ErroBroadcast);
    expect(deps.fake.enviados).toHaveLength(0);
  });

  it("comprovante de outro template ou ciclo é recusado", async () => {
    const deps = criarDeps();
    const dests = [destinatario(1)];
    const deOutroCiclo = dryRunBroadcast(dests, { ...CONFIG, ciclo: "2020" }, deps.registro, AGORA);
    await expect(executarBroadcast(dests, CONFIG, deOutroCiclo, deps)).rejects.toThrow(/COMPROVANTE_DIVERGENTE/);
  });
});

describe("parada de emergência (runbook C-13) — testada de verdade", () => {
  it("pararAgora=true interrompe no limite do lote seguinte, sem enviar o resto", async () => {
    let lotesProcessados = 0;
    const deps = criarDeps({
      pararAgora: () => lotesProcessados >= 1,
    });
    const config = { ...CONFIG, tamanhoLote: 2, porSegundo: 1000 };
    const dests = [1, 2, 3, 4, 5, 6].map((n) => destinatario(n));
    const registroOriginal = deps.registro;
    // conta lotes via wrapper do registro (marcado a cada envio do lote)
    const depsComContagem: DependenciasBroadcast = {
      ...deps,
      registro: {
        jaEnviado: (c) => registroOriginal.jaEnviado(c),
        marcarEnviado: (c, id) => {
          registroOriginal.marcarEnviado(c, id);
          if (registroOriginal.tamanho % config.tamanhoLote === 0) lotesProcessados += 1;
        },
      },
    };
    const resultado = await executarBroadcast(
      dests,
      config,
      dryRunBroadcast(dests, config, registroOriginal, AGORA),
      depsComContagem,
    );
    expect(resultado.interrompido).toBe(true);
    expect(resultado.enviados).toBe(2); // só o primeiro lote
    expect(deps.fake.enviados).toHaveLength(2);
  });
});

describe("proibições estruturais", () => {
  it("o motor não usa Promise.all sobre destinatários", () => {
    const fonte = readFileSync(new URL("./broadcast.ts", import.meta.url), "utf-8");
    expect(fonte).not.toContain("Promise.all");
    expect(fonte).not.toContain("Promise.allSettled");
  });
});
