import type { DadosInscricao } from "@/dominio/tipos";
import { indicarGrupamento } from "@/dominio/grupamento";
import { cpfValido, formatarCpf } from "@/dominio/validacao";
import { Campo, Entrada } from "./Campo";

interface Props {
  dados: DadosInscricao;
  atualizar: (parcial: Partial<DadosInscricao>) => void;
  tentouAvancar: boolean;
}

export function PassoCrianca({ dados, atualizar, tentouAvancar }: Props) {
  const resultado = indicarGrupamento(dados.nascimentoCrianca);

  return (
    <section className="cartao">
      <h2>Dados da criança</h2>
      <p className="cartao-descricao">
        Informações cadastrais exigidas pela Resolução SME nº 542/2025 (Art. 6º,
        §1º). O CPF é obrigatório no momento da inscrição (§3º do Art. 1º).
      </p>
      <div className="grade">
        <Entrada
          id="nome-crianca"
          rotulo="Nome completo do candidato"
          valor={dados.nomeCrianca}
          aoMudar={(v) => atualizar({ nomeCrianca: v })}
          erro={
            tentouAvancar && dados.nomeCrianca.trim().length < 5
              ? "Informe o nome completo."
              : undefined
          }
        />
        <Entrada
          id="cpf-crianca"
          rotulo="CPF do candidato"
          valor={dados.cpfCrianca}
          placeholder="000.000.000-00"
          aoMudar={(v) => atualizar({ cpfCrianca: formatarCpf(v) })}
          erro={
            tentouAvancar && !cpfValido(dados.cpfCrianca)
              ? "CPF inválido."
              : undefined
          }
        />
        <Entrada
          id="nascimento-crianca"
          rotulo="Data de nascimento"
          tipo="date"
          max="2026-03-31"
          valor={dados.nascimentoCrianca}
          aoMudar={(v) => atualizar({ nascimentoCrianca: v })}
          erro={
            tentouAvancar && !resultado.elegivel
              ? resultado.mensagem || "Informe a data de nascimento."
              : undefined
          }
        />
        <Campo id="rede-origem" rotulo="Rede escolar de origem">
          <select
            id="rede-origem"
            value={dados.redeOrigem}
            aria-invalid={tentouAvancar && !dados.redeOrigem ? true : undefined}
            onChange={(e) =>
              atualizar({ redeOrigem: e.target.value as DadosInscricao["redeOrigem"] })
            }
          >
            <option value="">Selecione…</option>
            <option value="NUNCA_ESTUDOU">Nunca estudou</option>
            <option value="PUBLICA">Rede pública</option>
            <option value="PARCEIRA">Rede parceira/conveniada</option>
            <option value="PRIVADA">Rede privada</option>
          </select>
        </Campo>
      </div>

      {resultado.elegivel && resultado.grupamento ? (
        <div className="caixa-info">
          <strong>Grupamento indicado pelo sistema: {resultado.grupamento}.</strong>{" "}
          {resultado.mensagem} O grupamento é definido pela data de nascimento
          (Art. 6º, §2º) e será aplicado a todas as opções de creche.
        </div>
      ) : dados.nascimentoCrianca && resultado.mensagem ? (
        <div className="caixa-alerta">{resultado.mensagem}</div>
      ) : null}

      <label className="linha-checkbox">
        <input
          type="checkbox"
          checked={dados.gemelar}
          onChange={(e) => atualizar({ gemelar: e.target.checked })}
        />
        <span>
          O candidato é <strong>gemelar</strong> e o irmão já foi inscrito neste
          processo (Art. 6º, §6º).
        </span>
      </label>
      {dados.gemelar ? (
        <div className="grade">
          <Entrada
            id="inscricao-gemelar"
            rotulo="Número de inscrição do primeiro gemelar"
            valor={dados.inscricaoGemelar}
            aoMudar={(v) => atualizar({ inscricaoGemelar: v })}
            erro={
              tentouAvancar && dados.gemelar && !dados.inscricaoGemelar.trim()
                ? "Informe o número de inscrição do primeiro gemelar."
                : undefined
            }
          />
        </div>
      ) : null}
    </section>
  );
}
