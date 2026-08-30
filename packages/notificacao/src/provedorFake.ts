// Fake do provedor — grava em memória, inspecionável. É contra ele que o
// broadcast de 70 mil roda em teste e bench (C-07), então cada registro é
// mínimo de propósito.

import type { TelefoneE164 } from "@creche/contracts";
import { FalhaProvedor, type EnvioId, type ProvedorWhatsapp, type TemplateId, type TipoErroProvedor } from "./provedor.js";

export interface EnvioRegistrado {
  readonly destino: TelefoneE164;
  readonly template: TemplateId;
  readonly vars: Record<string, string>;
  readonly envioId: EnvioId;
}

interface FalhaProgramada {
  readonly tipo: TipoErroProvedor;
  readonly recuperavel: boolean;
  /** Quantas vezes falhar antes de passar a aceitar (para testar retry). */
  vezesRestantes: number;
}

export class ProvedorFake implements ProvedorWhatsapp {
  readonly enviados: EnvioRegistrado[] = [];
  private readonly falhas = new Map<string, FalhaProgramada>();
  private sequencia = 0;

  /** Programa falha para um destino. `vezes = Infinity` = falha permanente. */
  falharCom(destino: TelefoneE164, tipo: TipoErroProvedor, recuperavel: boolean, vezes = Number.POSITIVE_INFINITY): void {
    this.falhas.set(destino, { tipo, recuperavel, vezesRestantes: vezes });
  }

  enviarTemplate(destino: TelefoneE164, template: TemplateId, vars: Record<string, string>): Promise<EnvioId> {
    const falha = this.falhas.get(destino);
    if (falha !== undefined && falha.vezesRestantes > 0) {
      falha.vezesRestantes -= 1;
      return Promise.reject(new FalhaProvedor(falha.tipo, falha.recuperavel, "falha programada no fake"));
    }
    this.sequencia += 1;
    const envioId: EnvioId = `fake-${this.sequencia}`;
    this.enviados.push({ destino, template, vars, envioId });
    return Promise.resolve(envioId);
  }
}
