import type { DadosInscricao } from "@/dominio/tipos";
import { REGUA_2026, SOMA_MAXIMA_REGUA, calcularPontuacao } from "@/dominio/regua2026";

interface Props {
  dados: DadosInscricao;
  atualizar: (parcial: Partial<DadosInscricao>) => void;
}

export function PassoQuestionario({ dados, atualizar }: Props) {
  const responder = (id: string, valor: boolean) => {
    atualizar({ respostas: { ...dados.respostas, [id]: valor } });
  };

  const pontuacao = calcularPontuacao(dados.respostas);
  const pontuados = REGUA_2026.filter((c) => !c.ehDesempate);
  const desempates = REGUA_2026.filter((c) => c.ehDesempate);
  const respondidas = REGUA_2026.filter(
    (c) => dados.respostas[c.id] !== null && dados.respostas[c.id] !== undefined,
  ).length;

  return (
    <>
      <section className="cartao">
        <h2>Questionário socioeconômico — processo 2026</h2>
        <p className="cartao-descricao">
          Critérios classificatórios do Procedimento Público Classificatório
          (Res. SME nº 542/2025, Art. 6º, §4º). As pontuações só valem se
          comprovadas por documentação no local e data indicados no comprovante
          de inscrição (Art. 7º).
        </p>
        {pontuados.map((criterio) => {
          const resposta = dados.respostas[criterio.id];
          return (
            <div className="criterio" key={criterio.id}>
              <div className="criterio-texto">
                <strong>{criterio.alinea})</strong> {criterio.texto}
                {criterio.dica ? (
                  <span className="criterio-dica">{criterio.dica}</span>
                ) : null}
              </div>
              <span className="criterio-pontos">{criterio.pontos} pts</span>
              <div className="criterio-botoes">
                <button
                  type="button"
                  className={`botao-sim-nao ${resposta === true ? "selecionado-sim" : ""}`}
                  onClick={() => responder(criterio.id, true)}
                >
                  Sim
                </button>
                <button
                  type="button"
                  className={`botao-sim-nao ${resposta === false ? "selecionado-nao" : ""}`}
                  onClick={() => responder(criterio.id, false)}
                >
                  Não
                </button>
              </div>
            </div>
          );
        })}
      </section>

      <section className="cartao">
        <h2>Critérios de desempate</h2>
        <p className="cartao-descricao">
          Não somam pontos: são usados, nesta ordem, para ordenar candidatos com
          pontuação idêntica (Art. 6º, §8º).
        </p>
        {desempates.map((criterio) => {
          const resposta = dados.respostas[criterio.id];
          return (
            <div className="criterio" key={criterio.id}>
              <div className="criterio-texto">
                <strong>{criterio.alinea}.</strong> {criterio.texto}
              </div>
              <span className="criterio-pontos">desempate</span>
              <div className="criterio-botoes">
                <button
                  type="button"
                  className={`botao-sim-nao ${resposta === true ? "selecionado-sim" : ""}`}
                  onClick={() => responder(criterio.id, true)}
                >
                  Sim
                </button>
                <button
                  type="button"
                  className={`botao-sim-nao ${resposta === false ? "selecionado-nao" : ""}`}
                  onClick={() => responder(criterio.id, false)}
                >
                  Não
                </button>
              </div>
            </div>
          );
        })}
      </section>

      <div className="placar-pontuacao" role="status">
        <div>
          <div className="placar-total">
            {pontuacao.total} / {SOMA_MAXIMA_REGUA} pontos
          </div>
          <div className="placar-detalhe">
            {respondidas} de {REGUA_2026.length} perguntas respondidas
            {pontuacao.chavesDesempate.length > 0
              ? ` · ${pontuacao.chavesDesempate.length} critério(s) de desempate`
              : ""}
          </div>
        </div>
        <div className="placar-detalhe">
          Pergunta sem resposta não pontua e não conta como &quot;Não&quot;.
        </div>
      </div>
    </>
  );
}
