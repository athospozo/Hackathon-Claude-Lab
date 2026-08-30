// Cache em memória chaveada por (ano, unidadeId, grupamento, horario) —
// nunca pelo pedido inteiro: dois candidatos, ou duas opções da mesma
// família, na mesma unidade/grupamento/horario compartilham o mesmo
// histórico. Genérico em `T` para caber tanto a estimativa isolada quanto
// o pacote completo (estimativa + confirmadas + notaDeCorte) que o serviço
// precisa para montar a explicação sem voltar ao repositório.

export interface ChaveCache {
  ano: number;
  unidadeId: string;
  grupamento: string;
  horario: string;
}

export function chaveCache(chave: ChaveCache): string {
  return `${chave.ano}|${chave.unidadeId}|${chave.grupamento}|${chave.horario}`;
}

export interface CacheProbabilidade<T> {
  obter(chave: ChaveCache): T | undefined;
  definir(chave: ChaveCache, valor: T): void;
  invalidar(chave: ChaveCache): void;
  invalidarTudo(): void;
}

interface Entrada<T> {
  valor: T;
  expiraEm: number;
}

/** Cache TTL em memória. `agora` entra por parâmetro para não depender de `Date.now()` interno. */
export function criarCacheEmMemoria<T>(ttlMs: number, agora: () => number = Date.now): CacheProbabilidade<T> {
  const armazenamento = new Map<string, Entrada<T>>();

  return {
    obter(chave) {
      const k = chaveCache(chave);
      const entrada = armazenamento.get(k);
      if (!entrada) return undefined;
      if (entrada.expiraEm <= agora()) {
        armazenamento.delete(k);
        return undefined;
      }
      return entrada.valor;
    },
    definir(chave, valor) {
      armazenamento.set(chaveCache(chave), { valor, expiraEm: agora() + ttlMs });
    },
    invalidar(chave) {
      armazenamento.delete(chaveCache(chave));
    },
    invalidarTudo() {
      armazenamento.clear();
    },
  };
}
