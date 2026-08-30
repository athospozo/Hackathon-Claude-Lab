import type { DadosInscricao, JanelaContato } from "@/dominio/tipos";
import {
  cpfValido,
  emailValido,
  formatarCpf,
  formatarTelefone,
  janelaValida,
  somenteDigitos,
  telefoneValido,
} from "@/dominio/validacao";
import { Campo, Entrada } from "./Campo";

const DIAS_SEMANA = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
] as const;

interface Props {
  dados: DadosInscricao;
  atualizar: (parcial: Partial<DadosInscricao>) => void;
  tentouAvancar: boolean;
}

export function PassoResponsavel({ dados, atualizar, tentouAvancar }: Props) {
  const emergencia = dados.contatoEmergencia;

  const atualizarEmergencia = (
    parcial: Partial<DadosInscricao["contatoEmergencia"]>,
  ) => atualizar({ contatoEmergencia: { ...emergencia, ...parcial } });

  const mesmoTelefone =
    telefoneValido(emergencia.telefone) &&
    somenteDigitos(emergencia.telefone) === somenteDigitos(dados.telefone);

  const adicionarJanela = () => {
    const nova: JanelaContato = { diaSemana: 1, horaInicio: "09:00", horaFim: "12:00" };
    atualizar({ janelas: [...dados.janelas, nova] });
  };

  const atualizarJanela = (indice: number, parcial: Partial<JanelaContato>) => {
    atualizar({
      janelas: dados.janelas.map((j, i) => (i === indice ? { ...j, ...parcial } : j)),
    });
  };

  const removerJanela = (indice: number) => {
    atualizar({ janelas: dados.janelas.filter((_, i) => i !== indice) });
  };

  return (
    <>
      <section className="cartao">
        <h2>Responsável legal</h2>
        <p className="cartao-descricao">
          Dados da filiação ou do responsável legal (Res. 542, Art. 6º, §1º,
          incisos III a VII e XI).
        </p>
        <div className="grade">
          <Entrada
            id="nome-responsavel"
            rotulo="Nome da filiação ou do responsável legal"
            valor={dados.nomeResponsavel}
            aoMudar={(v) => atualizar({ nomeResponsavel: v })}
            erro={
              tentouAvancar && dados.nomeResponsavel.trim().length < 5
                ? "Informe o nome completo."
                : undefined
            }
          />
          <Entrada
            id="cpf-responsavel"
            rotulo="CPF de uma das filiações"
            valor={dados.cpfResponsavel}
            placeholder="000.000.000-00"
            aoMudar={(v) => atualizar({ cpfResponsavel: formatarCpf(v) })}
            erro={
              tentouAvancar && !cpfValido(dados.cpfResponsavel)
                ? "CPF inválido."
                : undefined
            }
          />
          <Entrada
            id="nascimento-responsavel"
            rotulo="Data de nascimento da filiação"
            tipo="date"
            valor={dados.nascimentoResponsavel}
            aoMudar={(v) => atualizar({ nascimentoResponsavel: v })}
            erro={
              tentouAvancar && !dados.nascimentoResponsavel
                ? "Informe a data de nascimento."
                : undefined
            }
          />
          <Entrada
            id="email"
            rotulo="E-mail de acesso regular"
            tipo="email"
            valor={dados.email}
            aoMudar={(v) => atualizar({ email: v })}
            erro={
              tentouAvancar && !emailValido(dados.email) ? "E-mail inválido." : undefined
            }
          />
          <Entrada
            id="telefone"
            rotulo="Telefone celular ou fixo (com DDD), de pronto atendimento"
            valor={dados.telefone}
            placeholder="(21) 99999-9999"
            aoMudar={(v) => atualizar({ telefone: formatarTelefone(v) })}
            erro={
              tentouAvancar && !telefoneValido(dados.telefone)
                ? "Telefone inválido."
                : undefined
            }
          />
          <Entrada
            id="nis"
            rotulo="Número da Inscrição Social (NIS)"
            opcional
            valor={dados.nis}
            aoMudar={(v) => atualizar({ nis: somenteDigitos(v).slice(0, 11) })}
          />
        </div>
        <label className="linha-checkbox">
          <input
            type="checkbox"
            checked={dados.aceitaWhatsappPrincipal}
            onChange={(e) => atualizar({ aceitaWhatsappPrincipal: e.target.checked })}
          />
          <span>Este telefone recebe WhatsApp.</span>
        </label>
      </section>

      <section className="cartao">
        <h2>Contato de emergência</h2>
        <p className="cartao-descricao">
          <strong>Novo:</strong> se a escola não conseguir falar com você na
          convocação, ligará para esta pessoa. Hoje, 38% das vagas ofertadas se
          perdem na etapa de confirmação — muitas por telefone desatualizado.
        </p>
        <div className="grade">
          <Entrada
            id="emergencia-nome"
            rotulo="Nome do contato"
            valor={emergencia.nome}
            aoMudar={(v) => atualizarEmergencia({ nome: v })}
            erro={
              tentouAvancar && emergencia.nome.trim().length < 3
                ? "Obrigatório para contato de emergência."
                : undefined
            }
          />
          <Entrada
            id="emergencia-parentesco"
            rotulo="Parentesco ou relação"
            valor={emergencia.parentesco}
            placeholder="ex.: avó, tio, vizinha"
            aoMudar={(v) => atualizarEmergencia({ parentesco: v })}
            erro={
              tentouAvancar && !emergencia.parentesco.trim()
                ? "Obrigatório para contato de emergência."
                : undefined
            }
          />
          <Entrada
            id="emergencia-telefone"
            rotulo="Telefone (com DDD)"
            valor={emergencia.telefone}
            placeholder="(21) 99999-9999"
            aoMudar={(v) => atualizarEmergencia({ telefone: formatarTelefone(v) })}
            erro={
              tentouAvancar && !telefoneValido(emergencia.telefone)
                ? "Telefone inválido."
                : mesmoTelefone
                  ? "Precisa ser diferente do telefone principal — é o contato de reserva."
                  : undefined
            }
          />
          <Entrada
            id="emergencia-email"
            rotulo="E-mail"
            opcional
            tipo="email"
            valor={emergencia.email}
            aoMudar={(v) => atualizarEmergencia({ email: v })}
          />
        </div>
        <label className="linha-checkbox">
          <input
            type="checkbox"
            checked={emergencia.aceitaWhatsapp}
            onChange={(e) => atualizarEmergencia({ aceitaWhatsapp: e.target.checked })}
          />
          <span>Este telefone recebe WhatsApp.</span>
        </label>
      </section>

      <section className="cartao">
        <h2>Melhor dia e horário para contato</h2>
        <p className="cartao-descricao">
          <strong>Novo:</strong> na convocação, a unidade fará ao menos uma
          tentativa de contato por dia durante 3 dias (Res. 542, Art. 14). Dizer
          quando você consegue atender aumenta muito a chance de a ligação dar
          certo.
        </p>
        {dados.janelas.length > 0 ? (
          <table className="tabela-janelas">
            <thead>
              <tr>
                <th>Dia da semana</th>
                <th>Das</th>
                <th>Até</th>
                <th aria-label="Ações" />
              </tr>
            </thead>
            <tbody>
              {dados.janelas.map((janela, i) => (
                <tr key={i}>
                  <td>
                    <select
                      aria-label={`Dia da semana da janela ${i + 1}`}
                      value={janela.diaSemana}
                      onChange={(e) =>
                        atualizarJanela(i, { diaSemana: Number(e.target.value) })
                      }
                    >
                      {DIAS_SEMANA.map((dia, d) => (
                        <option key={dia} value={d}>
                          {dia}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      type="time"
                      aria-label={`Hora inicial da janela ${i + 1}`}
                      value={janela.horaInicio}
                      onChange={(e) => atualizarJanela(i, { horaInicio: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      type="time"
                      aria-label={`Hora final da janela ${i + 1}`}
                      value={janela.horaFim}
                      onChange={(e) => atualizarJanela(i, { horaFim: e.target.value })}
                    />
                    {!janelaValida(janela.horaInicio, janela.horaFim) ? (
                      <div className="campo-erro">Início deve ser antes do fim.</div>
                    ) : null}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="botao-remover"
                      onClick={() => removerJanela(i)}
                    >
                      remover
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="caixa-info">
            Nenhuma janela declarada — a unidade tentará contato em horário
            comercial, sem preferência.
          </div>
        )}
        <p>
          <button type="button" className="botao-pequeno" onClick={adicionarJanela}>
            + Adicionar dia e horário
          </button>
        </p>
        <div className="grade">
          <Campo id="canal-preferido" rotulo="Canal de contato preferido">
            <select
              id="canal-preferido"
              value={dados.canalPreferido}
              onChange={(e) =>
                atualizar({ canalPreferido: e.target.value as DadosInscricao["canalPreferido"] })
              }
            >
              <option value="WHATSAPP">WhatsApp</option>
              <option value="LIGACAO">Ligação telefônica</option>
              <option value="EMAIL">E-mail</option>
              <option value="SMS">SMS</option>
            </select>
          </Campo>
        </div>
        <label className="linha-checkbox">
          <input
            type="checkbox"
            checked={dados.consentimentoWhatsapp}
            onChange={(e) => atualizar({ consentimentoWhatsapp: e.target.checked })}
          />
          <span>
            Autorizo a SME a me enviar mensagens de WhatsApp sobre esta
            inscrição (posição na fila, convocação e prazos). O consentimento
            pode ser revogado a qualquer momento e fica registrado com data e
            versão do termo (LGPD).
          </span>
        </label>
      </section>
    </>
  );
}
