// C-03 — Registro da estimativa exibida.
//
// Se o sistema mostrou "chance alta" e a vaga não veio, precisamos responder
// com exatidão o que aquela família viu e quando. Isto é defesa jurídica, não
// telemetria — por isso o registro é imutável nas duas camadas:
//
// 1. Nesta biblioteca: o diário é append-only. Não existe função que altere ou
//    remova um registro (há teste varrendo os exports), e cada registro sai
//    congelado com Object.freeze.
// 2. No banco: o DDL abaixo revoga UPDATE/DELETE do papel da aplicação e ainda
//    instala um trigger que aborta qualquer tentativa — cinto e suspensório,
//    porque um GRANT distraído não pode reabrir o buraco.
//
// Função pura: relógio entra por parâmetro; persistência é de quem chama.

import type { Probabilidade } from "@creche/contracts";

export interface EstimativaExibida {
  readonly inscricaoId: string;
  readonly unidadeId: string;
  readonly ordemOpcao: number;
  /** O que foi mostrado, campo a campo — não uma referência recalculável. */
  readonly p: number;
  readonly ic80: readonly [number, number];
  readonly faixa: Probabilidade["faixa"];
  readonly amostra: number;
  readonly baseadoEm: Probabilidade["baseadoEm"];
  /**
   * Versão do estimador de B que produziu o número. Vem por parâmetro porque
   * o contrato `Probabilidade` ainda não carrega a versão — quando B a
   * adicionar (commit CONTRACT: dela), este parâmetro passa a ecoar o campo.
   */
  readonly versaoEstimador: string;
  readonly explicacao: string;
  readonly exibidaEm: string;
}

export interface DiarioEstimativas {
  readonly registros: readonly EstimativaExibida[];
}

export function diarioVazio(): DiarioEstimativas {
  return { registros: [] };
}

export interface ExibicaoParaRegistro {
  readonly inscricaoId: string;
  readonly unidadeId: string;
  readonly ordemOpcao: number;
  readonly probabilidade: Probabilidade;
  readonly versaoEstimador: string;
}

export function registrarExibicao(
  diario: DiarioEstimativas,
  exibicao: ExibicaoParaRegistro,
  agora: Date,
): DiarioEstimativas {
  const { probabilidade } = exibicao;
  const registro: EstimativaExibida = Object.freeze({
    inscricaoId: exibicao.inscricaoId,
    unidadeId: exibicao.unidadeId,
    ordemOpcao: exibicao.ordemOpcao,
    p: probabilidade.p,
    ic80: Object.freeze([probabilidade.ic80[0], probabilidade.ic80[1]] as const),
    faixa: probabilidade.faixa,
    amostra: probabilidade.amostra,
    baseadoEm: probabilidade.baseadoEm,
    versaoEstimador: exibicao.versaoEstimador,
    explicacao: probabilidade.explicacao,
    exibidaEm: agora.toISOString(),
  });
  return { registros: [...diario.registros, registro] };
}

const FUSO = "America/Sao_Paulo";

/** Dia civil (YYYY-MM-DD) em São Paulo — o dia que a família viveu, não o UTC. */
export function diaCivil(iso: string): string {
  const formatado = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: FUSO,
  }).format(new Date(iso));
  return formatado;
}

/**
 * Responde "o que esta família viu no dia X?" — a pergunta que a defesa
 * jurídica faz. `dia` no formato YYYY-MM-DD, interpretado no fuso de São Paulo.
 */
export function oQueEstaFamiliaViu(
  diario: DiarioEstimativas,
  inscricaoId: string,
  dia: string,
): readonly EstimativaExibida[] {
  return diario.registros.filter((r) => r.inscricaoId === inscricaoId && diaCivil(r.exibidaEm) === dia);
}

/**
 * DDL da tabela. A imutabilidade é imposta pelo banco, não confiada à
 * aplicação: REVOKE de UPDATE/DELETE no papel da API e trigger que aborta
 * qualquer UPDATE/DELETE, venha de onde vier.
 */
export const DDL_REGISTRO_ESTIMATIVA = `
CREATE TABLE registro_estimativa (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  inscricao_id    text        NOT NULL,
  unidade_id      text        NOT NULL,
  ordem_opcao     smallint    NOT NULL,
  p               numeric     NOT NULL,
  ic80_inferior   numeric     NOT NULL,
  ic80_superior   numeric     NOT NULL,
  faixa           text        NOT NULL,
  amostra         integer     NOT NULL,
  baseado_em      text        NOT NULL,
  versao_estimador text       NOT NULL,
  explicacao      text        NOT NULL,
  exibida_em      timestamptz NOT NULL
);

REVOKE UPDATE, DELETE ON registro_estimativa FROM api_creche;
GRANT INSERT, SELECT ON registro_estimativa TO api_creche;

CREATE FUNCTION impedir_alteracao_registro_estimativa() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'registro_estimativa é imutável: % negado', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER registro_estimativa_imutavel
  BEFORE UPDATE OR DELETE ON registro_estimativa
  FOR EACH ROW EXECUTE FUNCTION impedir_alteracao_registro_estimativa();
`;
