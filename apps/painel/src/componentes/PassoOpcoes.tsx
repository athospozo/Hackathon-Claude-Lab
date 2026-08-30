import { useMemo, useState } from "react";
import type {
  DadosInscricao,
  MotivoJustificativa,
  OpcaoCreche,
  Unidade,
} from "@/dominio/tipos";
import { UNIDADES, vagas2025 } from "@/dominio/unidades";
import { estimarProbabilidade, formatarPercentual } from "@/dominio/probabilidade";
import { calcularPontuacao } from "@/dominio/regua2026";
import { indicarGrupamento } from "@/dominio/grupamento";
import { MAX_OPCOES } from "@/dominio/validarInscricao";
import {
  CEPS_EXEMPLO,
  cepParaLocal,
  distanciaKmUnidade,
  enderecosDeRanking,
  formatarKm,
  microrregiaoDoBairro,
  type LocalCep,
} from "@/dominio/geo";
import { Campo } from "./Campo";

const ROTULO_MOTIVO: Record<MotivoJustificativa, string> = {
  RESIDENCIA: "É perto de onde a criança mora",
  TRABALHO: "É perto do trabalho do responsável",
  PERICULOSIDADE: "O trajeto/região das alternativas é área de risco",
  APOIO_FAMILIAR: "É perto de quem ajuda a cuidar da criança",
  TRANSPORTE: "É de fácil acesso por transporte",
  IRMAO_NA_UNIDADE: "Tem irmão na unidade",
  SAUDE: "Questões de saúde (tratamento próximo, etc.)",
  OUTRO: "Outro motivo",
};

const ROTULO_FAIXA = { alta: "chance alta", media: "chance média", baixa: "chance baixa" } as const;

interface Props {
  dados: DadosInscricao;
  atualizar: (parcial: Partial<DadosInscricao>) => void;
  tentouAvancar: boolean;
}

export function PassoOpcoes({ dados, atualizar, tentouAvancar }: Props) {
  const [busca, setBusca] = useState("");

  const pontuacao = calcularPontuacao(dados.respostas).total;
  const grupamento = indicarGrupamento(dados.nascimentoCrianca).grupamento;

  // Locais reconhecidos a partir dos CEPs dos endereços de ranking
  // (fallback por centroide de bairro — 🟡 B-2 do esboço).
  const locais = useMemo(
    () =>
      enderecosDeRanking(dados.enderecos)
        .map((endereco) => cepParaLocal(endereco.cep))
        .filter((local): local is LocalCep => local !== null),
    [dados.enderecos],
  );

  const microrregioes = useMemo(() => new Set(locais.map((l) => l.microrregiao)), [locais]);
  const bairrosProximos = useMemo(() => new Set(locais.map((l) => l.bairro)), [locais]);

  const proximaOrdem = dados.opcoes.length + 1;

  // Regra do painel: só aparecem creches da(s) MICRORREGIÃO(ÕES) dos CEPs
  // informados, ordenadas pela menor distância média (centro do bairro).
  const unidadesOrdenadas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return UNIDADES.filter((u) => {
      const micro = microrregiaoDoBairro(u.bairro);
      return (
        micro !== null &&
        microrregioes.has(micro) &&
        (!grupamento || u.grupamentos.includes(grupamento)) &&
        (!termo ||
          u.nome.toLowerCase().includes(termo) ||
          u.bairro.toLowerCase().includes(termo))
      );
    })
      .map((u) => ({
        unidade: u,
        distanciaKm: distanciaKmUnidade(u, locais),
        perto: bairrosProximos.has(u.bairro),
        prob: estimarProbabilidade({
          unidadeId: u.id,
          pontuacao,
          ordemOpcao: Math.min(proximaOrdem, MAX_OPCOES),
        }),
      }))
      .sort((a, b) => {
        // distância desconhecida vai para o fim — nunca vira 0 (regra da A-07)
        if (a.distanciaKm === null && b.distanciaKm !== null) return 1;
        if (a.distanciaKm !== null && b.distanciaKm === null) return -1;
        if (
          a.distanciaKm !== null &&
          b.distanciaKm !== null &&
          a.distanciaKm !== b.distanciaKm
        )
          return a.distanciaKm - b.distanciaKm;
        if (b.prob.p !== a.prob.p) return b.prob.p - a.prob.p;
        return a.unidade.nome.localeCompare(b.unidade.nome);
      });
  }, [busca, grupamento, microrregioes, bairrosProximos, locais, pontuacao, proximaOrdem]);

  const selecionar = (unidade: Unidade) => {
    if (dados.opcoes.length >= MAX_OPCOES) return;
    if (dados.opcoes.some((o) => o.unidadeId === unidade.id)) return;
    const nova: OpcaoCreche = {
      unidadeId: unidade.id,
      horario: "Integral",
      justificativa: { motivo: "", enderecoReferenciaId: null, texto: "" },
    };
    atualizar({ opcoes: [...dados.opcoes, nova] });
  };

  const remover = (unidadeId: string) => {
    atualizar({ opcoes: dados.opcoes.filter((o) => o.unidadeId !== unidadeId) });
  };

  const atualizarOpcao = (unidadeId: string, parcial: Partial<OpcaoCreche>) => {
    atualizar({
      opcoes: dados.opcoes.map((o) => (o.unidadeId === unidadeId ? { ...o, ...parcial } : o)),
    });
  };

  const enderecosParaMotivo = (motivo: MotivoJustificativa | "") => {
    if (motivo === "TRABALHO") return dados.enderecos.filter((e) => e.tipo === "TRABALHO");
    if (motivo === "RESIDENCIA") return dados.enderecos.filter((e) => e.tipo === "RESIDENCIA");
    return dados.enderecos;
  };

  return (
    <>
      <section className="cartao">
        <h2>Escolha até {MAX_OPCOES} creches, por ordem de preferência</h2>
        <p className="cartao-descricao">
          São exibidas apenas as creches da <strong>microrregião</strong> dos
          CEPs que você informou, ordenadas pela <strong>distância</strong> (média
          pelo centro do bairro). Ao lado de cada uma, a{" "}
          <strong>chance estimada</strong> de conseguir a vaga com a sua
          pontuação atual ({pontuacao} pontos).
        </p>
        {locais.length > 0 ? (
          <div className="caixa-info">
            📍 Microrregião{microrregioes.size > 1 ? "s" : ""} dos seus endereços:{" "}
            <strong>{[...microrregioes].join(" · ")}</strong>
          </div>
        ) : (
          <div className="caixa-alerta">
            Nenhum CEP dos seus endereços foi reconhecido na área coberta pelo
            protótipo. Volte ao passo <strong>Endereços</strong> e use um
            CEP como:{" "}
            {CEPS_EXEMPLO.map((exemplo) => `${exemplo.cep} (${exemplo.bairro})`).join(" · ")}.
          </div>
        )}
        <div className="caixa-alerta">
          A estimativa usa dados anonimizados de 2021–2025 e{" "}
          <strong>não é promessa de vaga</strong>. Ela existe para ajudar a
          escolher bem a 1ª opção — historicamente, 38% das primeiras opções são
          confirmadas, contra 7,5% das quintas.
        </div>
        <div className="grade">
          <Campo id="busca" rotulo="Buscar por nome ou bairro">
            <input
              id="busca"
              type="search"
              placeholder="ex.: Tijuca, EDI, Creche…"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </Campo>
        </div>
        <div className="lista-unidades">
          {unidadesOrdenadas.map(({ unidade, perto, prob, distanciaKm }) => {
            const jaSelecionada = dados.opcoes.some((o) => o.unidadeId === unidade.id);
            return (
              <div
                key={unidade.id}
                className={`cartao-unidade ${jaSelecionada ? "selecionada" : ""}`}
              >
                <div>
                  <div className="unidade-nome">{unidade.nome}</div>
                  <div className="unidade-meta">
                    {distanciaKm !== null ? (
                      <span className="etiqueta etiqueta-km">≈ {formatarKm(distanciaKm)}</span>
                    ) : (
                      <span className="etiqueta etiqueta-gestao">distância indisponível</span>
                    )}
                    {perto ? <span className="etiqueta etiqueta-perto">perto de você</span> : null}
                    <span className="etiqueta etiqueta-gestao">{unidade.tipoGestao}</span>
                    {unidade.bairro}
                  </div>
                </div>
                <div className={`prob prob-${prob.faixa}`}>
                  <div className="prob-valor">{formatarPercentual(prob.p)}</div>
                  <span className="prob-faixa">
                    {ROTULO_FAIXA[prob.faixa]} · como {proximaOrdem <= MAX_OPCOES ? `${proximaOrdem}ª` : `${MAX_OPCOES}ª`} opção
                  </span>
                  <div className="prob-explicacao">
                    {(() => {
                      const vagasReais = vagas2025(unidade.id);
                      return vagasReais !== null
                        ? `2025: ${vagasReais} matrículas (dado real de oferta-vagas)`
                        : `2025: ~${prob.vagasEstimadas} vagas (estimativa)`;
                    })()}
                    ; última convocada tinha {prob.notaDeCorteEstimada} pts — você
                    tem {pontuacao}.
                  </div>
                </div>
                <button
                  type="button"
                  className="botao-pequeno"
                  disabled={jaSelecionada || dados.opcoes.length >= MAX_OPCOES}
                  onClick={() => selecionar(unidade)}
                >
                  {jaSelecionada ? "Adicionada" : "Adicionar"}
                </button>
              </div>
            );
          })}
          {unidadesOrdenadas.length === 0 ? (
            <div className="caixa-info">
              {locais.length === 0
                ? "Informe um CEP reconhecido no passo Endereços para ver as creches da sua microrregião."
                : "Nenhuma unidade encontrada para esta busca na sua microrregião."}
            </div>
          ) : null}
        </div>
        <p className="nota-rodape-lista">
          Distâncias aproximadas pelo centro do bairro (média) — o protótipo não
          geocodifica o endereço exato. Unidade sem geolocalização aparece no fim
          da lista como &quot;distância indisponível&quot;, nunca como 0 km.
        </p>
      </section>

      <section className="cartao">
        <h2>Suas opções e justificativas</h2>
        <p className="cartao-descricao">
          <strong>Novo:</strong> cada opção precisa de uma justificativa — a 1ª
          pode ser perto de casa e a 3ª perto do trabalho. Essa informação
          orienta a alocação de vagas e o planejamento da rede, e{" "}
          <strong>não altera a sua pontuação</strong>.
        </p>
        {dados.opcoes.length === 0 ? (
          <div className="caixa-info">Nenhuma creche selecionada ainda.</div>
        ) : null}
        {dados.opcoes.map((opcao, indice) => {
          const unidade = UNIDADES.find((u) => u.id === opcao.unidadeId);
          if (!unidade) return null;
          const prob = estimarProbabilidade({
            unidadeId: unidade.id,
            pontuacao,
            ordemOpcao: indice + 1,
          });
          const precisaTexto =
            opcao.justificativa.motivo === "OUTRO" ||
            opcao.justificativa.motivo === "PERICULOSIDADE";
          const enderecos = enderecosParaMotivo(opcao.justificativa.motivo);
          return (
            <div className="opcao-selecionada" key={opcao.unidadeId}>
              <div className="opcao-cabecalho">
                <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="opcao-ordem">{indice + 1}</span>
                  <span>
                    <strong>{unidade.nome}</strong>
                    <span className="unidade-meta"> · {unidade.bairro}</span>
                  </span>
                </span>
                <span className={`prob prob-${prob.faixa}`} style={{ minWidth: 0 }}>
                  <span className="prob-faixa">
                    {formatarPercentual(prob.p)} nesta posição
                  </span>
                </span>
                <button
                  type="button"
                  className="botao-remover"
                  onClick={() => remover(opcao.unidadeId)}
                >
                  remover
                </button>
              </div>
              <div className="opcao-corpo">
                <div className="grade">
                  <Campo id={`horario-${opcao.unidadeId}`} rotulo="Turno pretendido">
                    <select
                      id={`horario-${opcao.unidadeId}`}
                      value={opcao.horario}
                      onChange={(e) =>
                        atualizarOpcao(opcao.unidadeId, {
                          horario: e.target.value as OpcaoCreche["horario"],
                        })
                      }
                    >
                      <option value="Integral">Integral</option>
                      <option value="Parcial">Parcial</option>
                    </select>
                  </Campo>
                  <Campo
                    id={`motivo-${opcao.unidadeId}`}
                    rotulo="Por que esta creche?"
                    erro={
                      tentouAvancar && !opcao.justificativa.motivo
                        ? "A justificativa é obrigatória para cada opção."
                        : undefined
                    }
                  >
                    <select
                      id={`motivo-${opcao.unidadeId}`}
                      value={opcao.justificativa.motivo}
                      aria-invalid={
                        tentouAvancar && !opcao.justificativa.motivo ? true : undefined
                      }
                      onChange={(e) =>
                        atualizarOpcao(opcao.unidadeId, {
                          justificativa: {
                            ...opcao.justificativa,
                            motivo: e.target.value as MotivoJustificativa | "",
                            enderecoReferenciaId: null,
                          },
                        })
                      }
                    >
                      <option value="">Selecione o motivo…</option>
                      {(Object.keys(ROTULO_MOTIVO) as MotivoJustificativa[]).map((m) => (
                        <option key={m} value={m}>
                          {ROTULO_MOTIVO[m]}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  {opcao.justificativa.motivo &&
                  opcao.justificativa.motivo !== "OUTRO" &&
                  enderecos.length > 0 ? (
                    <Campo
                      id={`endereco-${opcao.unidadeId}`}
                      rotulo="Qual endereço sustenta o motivo?"
                      opcional
                    >
                      <select
                        id={`endereco-${opcao.unidadeId}`}
                        value={opcao.justificativa.enderecoReferenciaId ?? ""}
                        onChange={(e) =>
                          atualizarOpcao(opcao.unidadeId, {
                            justificativa: {
                              ...opcao.justificativa,
                              enderecoReferenciaId: e.target.value || null,
                            },
                          })
                        }
                      >
                        <option value="">Selecione…</option>
                        {enderecos.map((endereco) => (
                          <option key={endereco.id} value={endereco.id}>
                            {endereco.rotulo ||
                              `${endereco.tipo === "RESIDENCIA" ? "Residência" : endereco.tipo === "TRABALHO" ? "Trabalho" : "Referência"} — ${endereco.bairro}`}
                          </option>
                        ))}
                      </select>
                    </Campo>
                  ) : null}
                </div>
                {opcao.justificativa.motivo === "TRABALHO" &&
                dados.enderecos.every((e) => e.tipo !== "TRABALHO") ? (
                  <div className="caixa-alerta">
                    Você indicou &quot;perto do trabalho&quot;, mas não cadastrou
                    endereço de trabalho no passo 3. Volte e cadastre para que o
                    motivo seja considerado.
                  </div>
                ) : null}
                {precisaTexto ? (
                  <>
                    <div className="campo" style={{ marginTop: 10 }}>
                      <label htmlFor={`texto-${opcao.unidadeId}`}>
                        Descreva o motivo (obrigatório)
                      </label>
                      <textarea
                        id={`texto-${opcao.unidadeId}`}
                        rows={3}
                        maxLength={500}
                        value={opcao.justificativa.texto}
                        aria-invalid={
                          tentouAvancar && !opcao.justificativa.texto.trim()
                            ? true
                            : undefined
                        }
                        onChange={(e) =>
                          atualizarOpcao(opcao.unidadeId, {
                            justificativa: {
                              ...opcao.justificativa,
                              texto: e.target.value,
                            },
                          })
                        }
                      />
                      {tentouAvancar && !opcao.justificativa.texto.trim() ? (
                        <span className="campo-erro">
                          Este motivo exige descrição em texto.
                        </span>
                      ) : null}
                    </div>
                    {opcao.justificativa.motivo === "PERICULOSIDADE" ? (
                      <div className="caixa-sensivel">
                        🔒 Este relato é tratado como <strong>dado sensível</strong>:
                        a unidade escolar vê apenas a categoria; o texto fica
                        restrito à Coordenadoria Regional (CRE/SRE).
                      </div>
                    ) : null}
                  </>
                ) : null}
              </div>
            </div>
          );
        })}
        {dados.opcoes.length > 0 && dados.opcoes.length < MAX_OPCOES ? (
          <div className="caixa-info">
            Você pode adicionar mais {MAX_OPCOES - dados.opcoes.length} opção(ões).
            A convocação segue a ordem da lista: a primeira unidade a convocar é
            onde a matrícula será feita (Art. 6º, §3º).
          </div>
        ) : null}
      </section>
    </>
  );
}
