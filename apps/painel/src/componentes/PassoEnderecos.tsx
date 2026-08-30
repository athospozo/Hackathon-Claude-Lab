import type { DadosInscricao, EnderecoReferencia, TipoEndereco } from "@/dominio/tipos";
import { cepValido, formatarCep } from "@/dominio/validacao";
import { CEPS_EXEMPLO, cepParaLocal } from "@/dominio/geo";
import { Campo, Entrada } from "./Campo";

interface Props {
  dados: DadosInscricao;
  atualizar: (parcial: Partial<DadosInscricao>) => void;
  tentouAvancar: boolean;
}

const ROTULO_TIPO: Record<TipoEndereco, string> = {
  RESIDENCIA: "Residência",
  TRABALHO: "Trabalho",
  OUTRO: "Outro ponto de referência",
};

export function PassoEnderecos({ dados, atualizar, tentouAvancar }: Props) {
  const atualizarEndereco = (id: string, parcial: Partial<EnderecoReferencia>) => {
    atualizar({
      enderecos: dados.enderecos.map((e) => (e.id === id ? { ...e, ...parcial } : e)),
    });
  };

  const adicionarEndereco = (tipo: TipoEndereco) => {
    const novo: EnderecoReferencia = {
      id: `end-${dados.enderecos.length + 1}-${tipo.toLowerCase()}`,
      tipo,
      cep: "",
      bairro: "",
      rotulo: "",
      usarNoRanking: true,
    };
    atualizar({ enderecos: [...dados.enderecos, novo] });
  };

  const removerEndereco = (id: string) => {
    atualizar({ enderecos: dados.enderecos.filter((e) => e.id !== id) });
  };

  // Ao digitar um CEP coberto pelo protótipo, o bairro é preenchido sozinho.
  const aoMudarCep = (id: string, valor: string) => {
    const cep = formatarCep(valor);
    const local = cepParaLocal(cep);
    atualizarEndereco(id, local ? { cep, bairro: local.bairro } : { cep });
  };

  const nenhumNoRanking = dados.enderecos.every((e) => !e.usarNoRanking);

  return (
    <section className="cartao">
      <h2>Endereços de referência</h2>
      <p className="cartao-descricao">
        <strong>Novo:</strong> além da residência, você pode cadastrar o
        endereço do trabalho e outros pontos da sua rotina. As creches serão
        ordenadas pela proximidade a <em>qualquer</em> endereço marcado — uma
        creche ao lado do trabalho pode ser melhor do que uma longe de tudo.
      </p>

      {dados.enderecos.map((endereco) => (
        <div className="opcao-selecionada" key={endereco.id}>
          <div className="opcao-cabecalho">
            <strong>{ROTULO_TIPO[endereco.tipo]}</strong>
            {endereco.tipo !== "RESIDENCIA" ? (
              <button
                type="button"
                className="botao-remover"
                onClick={() => removerEndereco(endereco.id)}
              >
                remover
              </button>
            ) : (
              <span className="unidade-meta">obrigatório</span>
            )}
          </div>
          <div className="opcao-corpo">
            <div className="grade">
              <Entrada
                id={`${endereco.id}-cep`}
                rotulo="CEP"
                valor={endereco.cep}
                placeholder="00000-000"
                aoMudar={(v) => aoMudarCep(endereco.id, v)}
                erro={
                  tentouAvancar && !cepValido(endereco.cep)
                    ? "CEP deve ter 8 dígitos."
                    : undefined
                }
              />
              <Entrada
                id={`${endereco.id}-bairro`}
                rotulo="Bairro"
                valor={endereco.bairro}
                placeholder="ex.: Caju"
                aoMudar={(v) => atualizarEndereco(endereco.id, { bairro: v })}
                erro={
                  tentouAvancar && !endereco.bairro.trim()
                    ? "Informe o bairro."
                    : undefined
                }
              />
              {endereco.tipo !== "RESIDENCIA" ? (
                <Entrada
                  id={`${endereco.id}-rotulo`}
                  rotulo="Identificação"
                  opcional
                  placeholder='ex.: "trabalho da mãe"'
                  valor={endereco.rotulo}
                  aoMudar={(v) => atualizarEndereco(endereco.id, { rotulo: v.slice(0, 60) })}
                />
              ) : null}
            </div>
            <label className="linha-checkbox">
              <input
                type="checkbox"
                checked={endereco.usarNoRanking}
                onChange={(e) =>
                  atualizarEndereco(endereco.id, { usarNoRanking: e.target.checked })
                }
              />
              <span>Usar este endereço para ordenar as creches próximas.</span>
            </label>
            {(() => {
              const local = cepParaLocal(endereco.cep);
              if (local) {
                return (
                  <p className="nota-rodape-lista">
                    📍 Microrregião detectada: <strong>{local.microrregiao}</strong> — as
                    creches exibidas no passo 5 serão as desta região.
                  </p>
                );
              }
              if (cepValido(endereco.cep)) {
                return (
                  <p className="nota-rodape-lista">
                    ⚠️ CEP fora da área coberta pelo protótipo (CRE 1). Exemplos:{" "}
                    {CEPS_EXEMPLO.map((exemplo) => `${exemplo.cep} (${exemplo.bairro})`).join(" · ")}.
                  </p>
                );
              }
              return null;
            })()}
          </div>
        </div>
      ))}

      {nenhumNoRanking ? (
        <div className="caixa-alerta">
          Nenhum endereço marcado para o ranking — a ordenação vai considerar a
          residência.
        </div>
      ) : null}

      <p>
        <button
          type="button"
          className="botao-pequeno"
          onClick={() => adicionarEndereco("TRABALHO")}
        >
          + Endereço de trabalho
        </button>{" "}
        <button
          type="button"
          className="botao-pequeno"
          onClick={() => adicionarEndereco("OUTRO")}
        >
          + Outro ponto de referência
        </button>
      </p>

      <Campo id="nota-privacidade" rotulo="">
        <p className="cartao-descricao">
          Os endereços são usados apenas para ordenar creches próximas e para o
          casamento de vagas; não são exibidos às unidades além do necessário.
        </p>
      </Campo>
    </section>
  );
}
