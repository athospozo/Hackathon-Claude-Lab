// C-14 — Modelo de exibição do formulário de autoatendimento de contato.
//
// Mesma separação de C-02: este módulo decide o que o formulário mostra e
// como nomeia cada campo — os cinco campos editáveis de `contato.ts` (API),
// nada mais. A submissão em si é responsabilidade da API; aqui só existe o
// que a família vê antes de clicar em salvar e a mensagem depois de salvar.

import type { CanalContato, ContatoResponsavel, JanelaContato } from "@creche/contracts";

// Espelha `CAMPOS_EDITAVEIS` de apps/api/src/acompanhamento/contato.ts. Não é
// importado de lá — apps são pares, não uma depende da outra como biblioteca.
// Os dois lados enumeram os mesmos cinco nomes; um teste checa a igualdade.
export type CampoEditavelNome =
  | "telefonePrincipal"
  | "emailPrincipal"
  | "contatoAdicional"
  | "janelasContato"
  | "canalPreferido";

export interface SubcampoTexto {
  readonly nomeCampoHtml: string;
  readonly rotulo: string;
  readonly valorAtual: string;
}

export interface CampoFormulario {
  readonly nome: CampoEditavelNome;
  readonly rotulo: string;
  readonly ajuda: string;
  /**
   * Um único input de texto (telefone, e-mail, janela, canal) tem exatamente
   * um subcampo. `contatoAdicional` é o único campo composto — a API espera
   * `{ nome, parentesco, telefone }`, não uma string só, então o formulário
   * expõe as três partes como inputs próprios, todos sob o mesmo `nome`.
   */
  readonly subcampos: readonly SubcampoTexto[];
}

export interface FormularioAutoatendimento {
  readonly titulo: string;
  readonly aviso: string;
  readonly campos: readonly CampoFormulario[];
  readonly janelasContato: readonly JanelaContato[];
  readonly canalPreferido: CanalContato;
}

export interface ConfirmacaoAlteracao {
  readonly titulo: string;
  readonly mensagem: string;
}

const DIAS_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

function formatarJanela(j: JanelaContato): string {
  return `${DIAS_SEMANA[j.diaSemana]}, das ${j.horaInicio} às ${j.horaFim}`;
}

export function montarFormulario(
  principal: ContatoResponsavel | null,
  adicional: ContatoResponsavel | null,
  janelasContato: readonly JanelaContato[],
  canalPreferido: CanalContato,
): FormularioAutoatendimento {
  return {
    titulo: "Meus dados de contato",
    aviso:
      "Mantenha seu telefone e e-mail atualizados. É por eles que a creche e a CRE avisam você " +
      "quando houver novidade na sua inscrição.",
    campos: [
      {
        nome: "telefonePrincipal",
        rotulo: "Meu telefone",
        ajuda: "Formato: +55 seguido do DDD e do número, por exemplo +5521999998888.",
        subcampos: [
          { nomeCampoHtml: "telefonePrincipal", rotulo: "Meu telefone", valorAtual: principal?.telefone ?? "" },
        ],
      },
      {
        nome: "emailPrincipal",
        rotulo: "Meu e-mail",
        ajuda: "Opcional. Usamos só para reforçar avisos importantes.",
        subcampos: [{ nomeCampoHtml: "emailPrincipal", rotulo: "Meu e-mail", valorAtual: principal?.email ?? "" }],
      },
      {
        nome: "contatoAdicional",
        rotulo: "Contato adicional (alguém que também pode ser avisado)",
        ajuda: "Use para um parente ou responsável que continua alcançável se você trocar de número.",
        subcampos: [
          { nomeCampoHtml: "contatoAdicional.nome", rotulo: "Nome", valorAtual: adicional?.nome ?? "" },
          { nomeCampoHtml: "contatoAdicional.parentesco", rotulo: "Parentesco", valorAtual: adicional?.parentesco ?? "" },
          { nomeCampoHtml: "contatoAdicional.telefone", rotulo: "Telefone", valorAtual: adicional?.telefone ?? "" },
        ],
      },
      {
        nome: "canalPreferido",
        rotulo: "Como você prefere ser avisado",
        ajuda: "WhatsApp, ligação, e-mail, SMS ou presencial.",
        subcampos: [{ nomeCampoHtml: "canalPreferido", rotulo: "Como você prefere ser avisado", valorAtual: canalPreferido }],
      },
      {
        nome: "janelasContato",
        rotulo: "Melhor horário para te ligarem",
        ajuda: "Opcional. Ajuda a creche a te encontrar sem tentar em hora errada.",
        subcampos: [
          {
            nomeCampoHtml: "janelasContato",
            rotulo: "Melhor horário para te ligarem",
            valorAtual: janelasContato.map(formatarJanela).join("; "),
          },
        ],
      },
    ],
    janelasContato,
    canalPreferido,
  };
}

export function confirmacaoAlteracao(campo: CampoEditavelNome): ConfirmacaoAlteracao {
  const NOMES: Record<CampoEditavelNome, string> = {
    telefonePrincipal: "seu telefone",
    emailPrincipal: "seu e-mail",
    contatoAdicional: "seu contato adicional",
    janelasContato: "seu melhor horário de contato",
    canalPreferido: "seu canal preferido de contato",
  };
  return {
    titulo: "Dados atualizados",
    mensagem:
      `Atualizamos ${NOMES[campo]}. Se você não fez essa alteração, procure a creche ou a CRE da sua ` +
      `região imediatamente.`,
  };
}
