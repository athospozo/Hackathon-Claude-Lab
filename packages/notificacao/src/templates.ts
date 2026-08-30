// C-06 — Templates de mensagem do WhatsApp.
//
// Mensagem iniciada pelo negócio fora da janela de 24 h só sai como template
// pré-aprovado pela Meta. Os corpos abaixo são o texto submetido — mudar uma
// vírgula aqui exige nova submissão e nova espera de ~1 semana, então o corpo
// é dado versionado, não string de código.
//
// A Meta usa parâmetros POSICIONAIS ({{1}}, {{2}}, …). `variaveis` é a ordem
// canônica: variaveis[0] preenche {{1}}. O adaptador (C-05) e o render abaixo
// derivam tudo desta lista — não existe segunda fonte de ordem.
//
// Regras de conteúdo (C-04) valem aqui também: linguagem simples, nenhuma
// promessa de vaga, nenhum PII fora das variáveis declaradas.

import type { TemplateId } from "./provedor.js";

export interface DefinicaoTemplate {
  /** Corpo submetido à Meta, com placeholders posicionais. */
  readonly corpo: string;
  /** Nomes das variáveis na ordem posicional exata. */
  readonly variaveis: readonly string[];
  readonly categoria: "UTILITY";
  readonly uso: string;
}

export class ErroTemplate extends Error {
  constructor(
    readonly template: TemplateId,
    detalhe: string,
  ) {
    super(`template ${template}: ${detalhe}`);
    this.name = "ErroTemplate";
  }
}

export const TEMPLATES: Record<TemplateId, DefinicaoTemplate> = {
  status_inscricao: {
    corpo:
      "Olá! Aqui é a Secretaria Municipal de Educação. Atualização da inscrição na creche: " +
      "a posição na fila da {{1}} hoje é {{2}}. " +
      "Para ver os detalhes e manter seu telefone atualizado, acesse: {{3}}",
    variaveis: ["nome_unidade", "posicao", "link_acompanhamento"],
    categoria: "UTILITY",
    uso: "Broadcast de status do ciclo (C-07)",
  },
  admissao_documentos: {
    corpo:
      "Boa notícia! Há uma vaga disponível para a criança na {{1}}. " +
      "Para confirmar a matrícula, leve estes documentos até {{2}}: {{3}}. " +
      "Se não puder ir, procure a creche ou a CRE. Detalhes: {{4}}",
    variaveis: ["nome_unidade", "prazo", "documentos", "link_acompanhamento"],
    categoria: "UTILITY",
    uso: "Disparo 1:1 no evento candidato.admitido (C-09)",
  },
  lembrete_prazo_d1: {
    corpo:
      "Lembrete: o prazo para levar os documentos à {{1}} termina em {{2}}. " +
      "Sem os documentos, a matrícula não é confirmada. Detalhes: {{3}}",
    variaveis: ["nome_unidade", "prazo", "link_acompanhamento"],
    categoria: "UTILITY",
    uso: "Cadência pós-admissão, dia seguinte (C-09)",
  },
  ultimo_aviso_d2: {
    corpo:
      "Último aviso: {{2}} é o último dia para levar os documentos à {{1}}. " +
      "Se você não puder ir, procure a creche hoje para não perder o lugar na fila. Detalhes: {{3}}",
    variaveis: ["nome_unidade", "prazo", "link_acompanhamento"],
    categoria: "UTILITY",
    uso: "Cadência pós-admissão, manhã do último dia (C-09)",
  },
};

export const IDS_TEMPLATES = Object.keys(TEMPLATES) as readonly TemplateId[];

/** Ordem posicional por template — é isto que a composição entrega ao adaptador C-05. */
export const VARIAVEIS_POR_TEMPLATE: Record<TemplateId, readonly string[]> = Object.fromEntries(
  Object.entries(TEMPLATES).map(([id, def]) => [id, def.variaveis]),
) as Record<TemplateId, readonly string[]>;

/**
 * Renderiza o corpo com as variáveis nomeadas. Variável faltando ou sobrando
 * lança `ErroTemplate` — e como a suíte de C-06 exercita todos os templates
 * com todas as combinações, o erro aparece em tempo de teste, não em produção.
 */
export function renderTemplate(id: TemplateId, vars: Record<string, string>): string {
  const def = TEMPLATES[id];
  const faltando = def.variaveis.filter((nome) => !(nome in vars));
  if (faltando.length > 0) throw new ErroTemplate(id, `variáveis faltando: ${faltando.join(", ")}`);
  const sobrando = Object.keys(vars).filter((nome) => !def.variaveis.includes(nome));
  if (sobrando.length > 0) throw new ErroTemplate(id, `variáveis desconhecidas: ${sobrando.join(", ")}`);

  return def.corpo.replace(/\{\{(\d+)\}\}/g, (_, indice: string) => {
    const nome = def.variaveis[Number(indice) - 1];
    if (nome === undefined) throw new ErroTemplate(id, `placeholder {{${indice}}} sem variável declarada`);
    return vars[nome] ?? "";
  });
}
