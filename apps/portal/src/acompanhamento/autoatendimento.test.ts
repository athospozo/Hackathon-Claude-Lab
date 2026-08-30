import { describe, expect, it } from "vitest";
import type { ContatoResponsavel } from "@creche/contracts";
import { PARES_USADOS, razaoDeContraste } from "./cores.js";
import { confirmacaoAlteracao, montarFormulario, type CampoEditavelNome } from "./autoatendimento.js";
import { escaparHtml, renderizarFormularioAutoatendimento } from "./render.js";

function principal(parcial: Partial<ContatoResponsavel> = {}): ContatoResponsavel {
  return {
    tipo: "PRINCIPAL",
    nome: null,
    parentesco: null,
    telefone: "+5521988887777",
    email: "mae@exemplo.com",
    aceitaWhatsapp: true,
    verificadoEm: "2026-01-10T00:00:00.000Z",
    ...parcial,
  };
}

describe("montarFormulario — o que a família vê", () => {
  it("preenche telefone e e-mail com o contato principal vigente", () => {
    const form = montarFormulario(principal(), null, [], "WHATSAPP");
    const telefone = form.campos.find((c) => c.nome === "telefonePrincipal");
    const email = form.campos.find((c) => c.nome === "emailPrincipal");
    expect(telefone?.subcampos[0]?.valorAtual).toBe("+5521988887777");
    expect(email?.subcampos[0]?.valorAtual).toBe("mae@exemplo.com");
  });

  it("sem contato cadastrado ainda, os campos ficam vazios, não 'null' escrito", () => {
    const form = montarFormulario(null, null, [], "WHATSAPP");
    for (const campo of form.campos) {
      for (const sub of campo.subcampos) {
        expect(sub.valorAtual).not.toContain("null");
        expect(sub.valorAtual).not.toBe("undefined");
      }
    }
  });

  it("contato adicional expõe nome, parentesco e telefone como subcampos próprios", () => {
    const adicional = principal({ tipo: "ADICIONAL", nome: "Maria", parentesco: "Tia", telefone: "+5521977776666" });
    const form = montarFormulario(principal(), adicional, [], "WHATSAPP");
    const campo = form.campos.find((c) => c.nome === "contatoAdicional");
    expect(campo?.subcampos.map((s) => s.rotulo)).toEqual(["Nome", "Parentesco", "Telefone"]);
    expect(campo?.subcampos.map((s) => s.valorAtual)).toEqual(["Maria", "Tia", "+5521977776666"]);
  });

  it("expõe exatamente os cinco campos editáveis, na mesma lista do lado da API", () => {
    const form = montarFormulario(principal(), null, [], "WHATSAPP");
    const nomes = form.campos.map((c) => c.nome);
    const esperado: CampoEditavelNome[] = [
      "telefonePrincipal",
      "emailPrincipal",
      "contatoAdicional",
      "canalPreferido",
      "janelasContato",
    ];
    expect(new Set(nomes)).toEqual(new Set(esperado));
  });

  it("formata a janela de contato em linguagem simples", () => {
    const form = montarFormulario(principal(), null, [{ diaSemana: 1, horaInicio: "08:00", horaFim: "12:00" }], "WHATSAPP");
    const janela = form.campos.find((c) => c.nome === "janelasContato");
    expect(janela?.subcampos[0]?.valorAtual).toBe("segunda, das 08:00 às 12:00");
  });
});

describe("confirmação da alteração", () => {
  it("nomeia o campo alterado em linguagem simples, para cada um dos cinco", () => {
    const campos: CampoEditavelNome[] = [
      "telefonePrincipal",
      "emailPrincipal",
      "contatoAdicional",
      "janelasContato",
      "canalPreferido",
    ];
    for (const campo of campos) {
      const confirmacao = confirmacaoAlteracao(campo);
      expect(confirmacao.mensagem.length).toBeGreaterThan(0);
      expect(confirmacao.mensagem.toLowerCase()).not.toContain("undefined");
    }
  });

  it("avisa a família a procurar a creche se ela não fez a alteração", () => {
    const confirmacao = confirmacaoAlteracao("telefonePrincipal");
    expect(confirmacao.mensagem.toLowerCase()).toContain("não fez essa alteração");
  });
});

describe("formulário renderizado — acessível e legível em 360 px", () => {
  const form = montarFormulario(principal(), null, [{ diaSemana: 2, horaInicio: "09:00", horaFim: "11:00" }], "WHATSAPP");
  const html = renderizarFormularioAutoatendimento(form);

  it("cada input tem label associado por for/id", () => {
    const ids = [...html.matchAll(/id="(campo-[a-zA-Z.]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      expect(html).toContain(`for="${id}"`);
    }
  });

  it("agrupa contato adicional num fieldset com legend, não em três inputs soltos", () => {
    expect(html).toContain("<fieldset");
    expect(html).toContain("<legend>");
  });

  it("não exige login em nenhum campo do formulário", () => {
    expect(html.toLowerCase()).not.toContain("senha");
    expect(html.toLowerCase()).not.toContain("password");
    expect(html.toLowerCase()).not.toContain('type="password"');
  });

  it("não permite editar campos que afetam classificação — não existe input para eles", () => {
    for (const proibido of ["opcoes", "pontuacaoTotal", "respostas", "enderecoReferencia", "justificativa"]) {
      expect(html).not.toContain(`name="${proibido}"`);
    }
  });

  it("mantém contraste AA nos elementos do formulário (usa a mesma paleta validada)", () => {
    for (const par of PARES_USADOS) {
      expect(razaoDeContraste(par.frente, par.fundo)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("não fixa largura em px", () => {
    expect(html).not.toMatch(/width:\s*\d+px/);
  });

  it("escapa valor perigoso vindo do contato salvo", () => {
    const perigoso = montarFormulario(
      principal({ telefone: "+5521988887777" as ContatoResponsavel["telefone"], email: `"><script>x</script>` }),
      null,
      [],
      "WHATSAPP",
    );
    const htmlPerigoso = renderizarFormularioAutoatendimento(perigoso);
    expect(htmlPerigoso).not.toContain("<script>");
    expect(htmlPerigoso).toContain(escaparHtml(`"><script>x</script>`));
  });
});
