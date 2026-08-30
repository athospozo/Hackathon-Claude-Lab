import { readFile } from "node:fs/promises";
import { criarRng, hashString, SEED_FIXA } from "../seed.js";
import { escreverFixture, DIR_DATA } from "../lib/saida.js";

const MOTIVOS = ["RESIDENCIA", "TRABALHO", "PERICULOSIDADE", "OUTRO"] as const;
const BAIRROS_SINTETICOS = ["Campo Grande", "Bangu", "Santa Cruz", "Guaratiba", "Realengo"];

interface EnderecoSintetico {
  id: string;
  tipo: "RESIDENCIA" | "TRABALHO" | "OUTRO";
  cep: string;
  bairro: string;
  rotulo: string | null;
  usarNoRanking: boolean;
  sintetico: true;
}

interface JustificativaSintetica {
  ordemOpcao: number;
  motivo: (typeof MOTIVOS)[number];
  enderecoReferenciaId: string | null;
  texto: string | null;
  sintetico: true;
}

interface ContatoSintetico {
  tipo: "EMERGENCIA";
  nome: string;
  parentesco: string;
  telefone: string;
  email: null;
  aceitaWhatsapp: boolean;
  verificadoEm: null;
  sintetico: true;
}

interface JanelaSintetica {
  diaSemana: number;
  horaInicio: string;
  horaFim: string;
  sintetico: true;
}

interface CamposNovosFixture {
  inscricaoId: string;
  enderecos: EnderecoSintetico[];
  justificativas: JustificativaSintetica[];
  contatoEmergencia: ContatoSintetico;
  janelasContato: JanelaSintetica[];
}

function cepSintetico(rng: () => number): string {
  return `23${Math.floor(rng() * 900000 + 100000)}`;
}

function telefoneSintetico(rng: () => number): string {
  return `+5521${Math.floor(rng() * 900000000 + 100000000)}`;
}

/**
 * Endereços, contato de emergência e janela de contato são a única exceção
 * declarada em S0-04: as bases anonimizadas não trazem telefone nem
 * endereço completo, então este bloco é sintético, gerado por seed fixa, e
 * `sintetico: true` em cada registro — nenhum teste de indicador pode
 * consumir isto como dado real.
 */
export async function gerarCamposNovos(): Promise<void> {
  const bruto = await readFile(`${DIR_DATA}inscricoes-2025.json`, "utf-8");
  const inscricoes: Array<{ inscricaoId: string; opcoes: Array<{ ordemOpcao: number }> }> = JSON.parse(bruto);
  const amostra = inscricoes.slice(0, 50);

  const registros: CamposNovosFixture[] = amostra.map(({ inscricaoId, opcoes }) => {
    const rng = criarRng((hashString(`${SEED_FIXA}:campos-novos:${inscricaoId}`) >>> 0) || 1);
    const numEnderecos = 1 + Math.floor(rng() * 3); // 1..3

    const enderecos: EnderecoSintetico[] = [
      {
        id: `${inscricaoId}:end-1`,
        tipo: "RESIDENCIA",
        cep: cepSintetico(rng),
        bairro: BAIRROS_SINTETICOS[Math.floor(rng() * BAIRROS_SINTETICOS.length)]!,
        rotulo: null,
        usarNoRanking: true,
        sintetico: true,
      },
    ];
    for (let i = 1; i < numEnderecos; i++) {
      enderecos.push({
        id: `${inscricaoId}:end-${i + 1}`,
        tipo: i === 1 ? "TRABALHO" : "OUTRO",
        cep: cepSintetico(rng),
        bairro: BAIRROS_SINTETICOS[Math.floor(rng() * BAIRROS_SINTETICOS.length)]!,
        rotulo: i === 1 ? "trabalho do responsável" : "outro ponto de referência",
        usarNoRanking: rng() > 0.3,
        sintetico: true,
      });
    }

    const justificativas: JustificativaSintetica[] = opcoes.map((o, i) => {
      const motivo = MOTIVOS[(o.ordemOpcao + i) % MOTIVOS.length]!;
      const precisaTexto = motivo === "OUTRO" || motivo === "PERICULOSIDADE";
      return {
        ordemOpcao: o.ordemOpcao,
        motivo,
        enderecoReferenciaId: enderecos[i % enderecos.length]!.id,
        texto: precisaTexto ? `justificativa sintética para ${motivo.toLowerCase()}` : null,
        sintetico: true,
      };
    });

    const contatoEmergencia: ContatoSintetico = {
      tipo: "EMERGENCIA",
      nome: "Contato Sintético",
      parentesco: "tia",
      telefone: telefoneSintetico(rng),
      email: null,
      aceitaWhatsapp: rng() > 0.5,
      verificadoEm: null,
      sintetico: true,
    };

    const janelasContato: JanelaSintetica[] = [
      { diaSemana: 1 + Math.floor(rng() * 5), horaInicio: "09:00", horaFim: "12:00", sintetico: true },
    ];

    return { inscricaoId, enderecos, justificativas, contatoEmergencia, janelasContato };
  });

  await escreverFixture("campos-novos.json", registros);
}
