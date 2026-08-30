import type { DadosInscricao } from "@/dominio/tipos";
import { UNIDADES } from "@/dominio/unidades";
import { calcularPontuacao, SOMA_MAXIMA_REGUA } from "@/dominio/regua2026";
import { indicarGrupamento } from "@/dominio/grupamento";
import { estimarProbabilidade, formatarPercentual } from "@/dominio/probabilidade";
import { mascararTelefone } from "@/dominio/validacao";

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;

export function PassoRevisao({ dados }: { dados: DadosInscricao }) {
  const pontuacao = calcularPontuacao(dados.respostas);
  const grupamento = indicarGrupamento(dados.nascimentoCrianca).grupamento;

  return (
    <section className="cartao">
      <h2>Revise antes de enviar</h2>
      <p className="cartao-descricao">
        Confira os dados. Após o envio, você receberá o comprovante com o local
        e a data para <strong>comprovação documental</strong> dos critérios
        declarados (11 a 17/12/2025) — critério não comprovado perde a pontuação
        (Art. 7º).
      </p>
      <dl className="resumo">
        <dt>Criança</dt>
        <dd>
          {dados.nomeCrianca} · CPF {dados.cpfCrianca} · nascimento{" "}
          {dados.nascimentoCrianca} · grupamento <strong>{grupamento}</strong>
          {dados.gemelar ? ` · gemelar (inscrição ${dados.inscricaoGemelar})` : ""}
        </dd>
        <dt>Responsável</dt>
        <dd>
          {dados.nomeResponsavel} · CPF {dados.cpfResponsavel} · {dados.email} ·{" "}
          {mascararTelefone(dados.telefone)}
          {dados.nis ? ` · NIS ${dados.nis}` : ""}
        </dd>
        <dt>Contato de emergência</dt>
        <dd>
          {dados.contatoEmergencia.nome} ({dados.contatoEmergencia.parentesco}) ·{" "}
          {mascararTelefone(dados.contatoEmergencia.telefone)}
          {dados.contatoEmergencia.aceitaWhatsapp ? " · WhatsApp" : ""}
        </dd>
        <dt>Melhor dia e horário para contato</dt>
        <dd>
          {dados.janelas.length === 0
            ? "Sem preferência declarada"
            : dados.janelas
                .map((j) => `${DIAS[j.diaSemana] ?? "?"} ${j.horaInicio}–${j.horaFim}`)
                .join(" · ")}{" "}
          · canal preferido: {dados.canalPreferido}
          {dados.consentimentoWhatsapp ? " · consentimento WhatsApp registrado" : ""}
        </dd>
        <dt>Endereços de referência</dt>
        <dd>
          {dados.enderecos
            .map(
              (e) =>
                `${e.tipo === "RESIDENCIA" ? "Residência" : e.rotulo || e.tipo} (${e.bairro}${e.usarNoRanking ? ", no ranking" : ""})`,
            )
            .join(" · ")}
        </dd>
        <dt>Pontuação declarada</dt>
        <dd>
          <strong>
            {pontuacao.total} / {SOMA_MAXIMA_REGUA} pontos
          </strong>
          {pontuacao.chavesDesempate.length > 0
            ? ` · ${pontuacao.chavesDesempate.length} critério(s) de desempate`
            : ""}
          {pontuacao.semResposta.length > 0
            ? ` · ${pontuacao.semResposta.length} pergunta(s) sem resposta`
            : ""}
        </dd>
        <dt>Opções de creche</dt>
        <dd>
          <ol style={{ margin: "4px 0 0", paddingLeft: 20 }}>
            {dados.opcoes.map((opcao, indice) => {
              const unidade = UNIDADES.find((u) => u.id === opcao.unidadeId);
              const prob = estimarProbabilidade({
                unidadeId: opcao.unidadeId,
                pontuacao: pontuacao.total,
                ordemOpcao: indice + 1,
              });
              return (
                <li key={opcao.unidadeId}>
                  {unidade?.nome ?? opcao.unidadeId} ({unidade?.bairro}) ·{" "}
                  {opcao.horario} · motivo: {opcao.justificativa.motivo || "—"} ·{" "}
                  <span className={`prob-faixa faixa-${prob.faixa}`}>
                    chance {formatarPercentual(prob.p)}
                  </span>
                </li>
              );
            })}
          </ol>
        </dd>
      </dl>
      <div className="caixa-alerta">
        As probabilidades exibidas são estimativas baseadas no histórico
        anonimizado de 2021–2025 e serão registradas com data e hora junto à
        inscrição. Elas não garantem nem negam vaga.
      </div>
    </section>
  );
}
