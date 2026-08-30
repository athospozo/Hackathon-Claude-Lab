import { K_PADRAO_MISTURA, misturarComCicloAtual, type EstimativaBaseline } from "@creche/core-probabilidade";
import type { ArmazenamentoEstado } from "./estado.js";

export interface AtualizacaoCiclo {
  readonly chave: string;
  readonly nAtual: number;
  readonly pCicloAtual: number;
}

/** Porta de leitura do ciclo corrente — quem implementa decide de onde vêm os dados (fila, banco, etc). */
export interface FonteDadosCiclo {
  buscarAtualizacoes(): Promise<readonly AtualizacaoCiclo[]>;
}

export interface CacheInvalidavelPorChave {
  invalidar(chave: string): void;
}

export interface ResultadoRecalculo {
  readonly unidadesAfetadas: readonly string[];
  readonly versao: number;
}

/**
 * Job de recálculo do B2 (B-13). Recomputa do zero, a cada rodada, a
 * mistura histórico↔ciclo (B-12) para cada chave que tem dado novo —
 * nunca acumula incrementalmente por cima do estado anterior, e é isso
 * que garante idempotência: rodar 3× com o mesmo `fonteCiclo` produz
 * exatamente o mesmo estado final, não um estado 3× misturado.
 *
 * Se `fonteCiclo.buscarAtualizacoes()` ou o cálculo de qualquer chave
 * lançar, `armazenamento.publicar` nunca é chamado — o estado anterior
 * fica íntegro (falha no meio não deixa half-write).
 */
export async function rodarRecalculo(
  armazenamento: ArmazenamentoEstado,
  historicoPorChave: ReadonlyMap<string, EstimativaBaseline>,
  fonteCiclo: FonteDadosCiclo,
  cache: CacheInvalidavelPorChave,
  k = K_PADRAO_MISTURA,
): Promise<ResultadoRecalculo> {
  const atualizacoes = await fonteCiclo.buscarAtualizacoes();

  const estadoAtual = armazenamento.ler();
  const novoPorChave = new Map(estadoAtual.porChave);
  const unidadesAfetadas: string[] = [];

  for (const atualizacao of atualizacoes) {
    const historico = historicoPorChave.get(atualizacao.chave);
    if (!historico) continue; // sem baseline para essa chave — nada a misturar ainda
    const misto = misturarComCicloAtual(historico, atualizacao.pCicloAtual, atualizacao.nAtual, k);
    novoPorChave.set(atualizacao.chave, misto);
    unidadesAfetadas.push(atualizacao.chave);
  }

  const novaVersao = estadoAtual.versao + 1;
  armazenamento.publicar({ porChave: novoPorChave, versao: novaVersao, atualizadoEm: new Date().toISOString() });

  // Seletivo, nunca `invalidarTudo()`: só as chaves que de fato mudaram.
  for (const chaveAfetada of unidadesAfetadas) cache.invalidar(chaveAfetada);

  return { unidadesAfetadas, versao: novaVersao };
}
