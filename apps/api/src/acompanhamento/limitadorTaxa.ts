// Limitador de taxa por token, para C-07 (webhook/broadcast) e C-14
// (autoatendimento). Sem ele o link de acompanhamento vira ferramenta de
// enumeração (tentar seletores em sequência) ou de spam (reenviar a mesma
// atualização sem parar).
//
// Janela fixa, não deslizante: mais simples, e para este caso — poucos
// pedidos por família por dia — a imprecisão de borda não importa.
// Função pura: estado do limitador entra e sai por parâmetro, relógio entra
// por parâmetro. Quem chama decide onde persistir o estado entre chamadas.

export interface ConfigLimitador {
  readonly maxPedidos: number;
  readonly janelaMs: number;
}

export const LIMITE_PADRAO_AUTOATENDIMENTO: ConfigLimitador = {
  maxPedidos: 5,
  janelaMs: 60 * 60 * 1000, // 5 alterações por hora — sobra para uso legítimo, não para varredura
};

interface ContadorJanela {
  readonly inicioJanela: number;
  readonly contagem: number;
}

export interface EstadoLimitador {
  readonly janelas: ReadonlyMap<string, ContadorJanela>;
}

export function limitadorVazio(): EstadoLimitador {
  return { janelas: new Map() };
}

export interface ResultadoLimite {
  readonly permitido: boolean;
  readonly estado: EstadoLimitador;
}

/**
 * Verifica e já consome uma unidade de cota, atômico numa única chamada — não
 * existe "verificar" separado de "consumir", que abriria uma janela de corrida
 * entre checar o limite e gastar a cota.
 */
export function verificarEConsumir(
  estado: EstadoLimitador,
  chave: string,
  agora: Date,
  config: ConfigLimitador = LIMITE_PADRAO_AUTOATENDIMENTO,
): ResultadoLimite {
  const agoraMs = agora.getTime();
  const atual = estado.janelas.get(chave);
  const dentroDaJanela = atual !== undefined && agoraMs - atual.inicioJanela < config.janelaMs;

  if (!dentroDaJanela) {
    const janelas = new Map(estado.janelas);
    janelas.set(chave, { inicioJanela: agoraMs, contagem: 1 });
    return { permitido: true, estado: { janelas } };
  }

  if (atual.contagem >= config.maxPedidos) {
    // Não conta a tentativa recusada contra a cota — recusar não deveria
    // acelerar o próprio esgotamento, é o oposto do que o limite protege.
    return { permitido: false, estado };
  }

  const janelas = new Map(estado.janelas);
  janelas.set(chave, { inicioJanela: atual.inicioJanela, contagem: atual.contagem + 1 });
  return { permitido: true, estado: { janelas } };
}
