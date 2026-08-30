// MODO DEBUG (temporário — teste e apresentação). Mesmo padrão da Trilha A:
// índice de todas as visualizações, com perfis e escopos pré-selecionados.
// Remover antes de qualquer piloto.

import Link from "next/link";
import { FILA } from "@/dominio/dados";

export const metadata = { title: "Modo debug — todas as visualizações do painel" };

export default function PaginaDebug() {
  const inscricaoExemplo = FILA[0]?.inscricaoId ?? "";
  const inscricaoCodificada = encodeURIComponent(inscricaoExemplo);

  return (
    <section className="cartao">
      <h2>🐞 Modo debug — todas as visualizações</h2>
      <p className="cartao-descricao">
        Links diretos para cada tela do painel com perfil e escopo já
        selecionados — para teste e roteiro de apresentação. O perfil na URL
        simula o login; em produção o vínculo vem do banco (D-09).
      </p>

      <h3>Painel da unidade (D-12)</h3>
      <ul>
        <li>
          <Link href="/unidade?perfil=UNIDADE_SECRETARIA&unidade=208601">
            Secretaria — Creche Municipal Casa Branca (Tijuca, CRE 2)
          </Link>
        </li>
        <li>
          <Link href="/unidade?perfil=UNIDADE_GESTOR&unidade=734802">
            Direção — EDI Senhora Perciliana (Jacarepaguá, CRE 7)
          </Link>
        </li>
      </ul>

      <h3>Raio-X do candidato (D-10)</h3>
      <ul>
        <li>
          <Link href={`/candidato?perfil=UNIDADE_SECRETARIA&unidade=209008&inscricao=${inscricaoCodificada}`}>
            Visão da UNIDADE — sem itens da pontuação (🟡 D-4 restritivo)
          </Link>
        </li>
        <li>
          <Link href={`/candidato?perfil=SRE_GESTOR&cre=2&inscricao=${inscricaoCodificada}`}>
            Visão do SRE — com itens (acesso auditado em produção, D-15)
          </Link>
        </li>
      </ul>

      <h3>Painel do SRE/CRE (D-13)</h3>
      <ul>
        <li>
          <Link href="/cre?perfil=SRE_GESTOR&cre=2">Gestor regional — CRE 2 (Tijuca e entorno)</Link>
        </li>
        <li>
          <Link href="/cre?perfil=SRE_TECNICO&cre=7">
            Técnico regional — CRE 7 (simula remanejamento, não aplica)
          </Link>
        </li>
        <li>
          <Link href="/cre?perfil=SME_ADMIN">SME — panorama municipal (todas as CREs da amostra)</Link>
        </li>
      </ul>

      <h3>Estados de erro e fronteiras de acesso (D-09)</h3>
      <ul>
        <li>
          <Link href="/unidade?perfil=UNIDADE_SECRETARIA&unidade=734802&intruso=209008">
            Unidade acessando outra unidade → página não encontrada (404 genérico)
          </Link>{" "}
          — troque o parâmetro <code>unidade</code> por uma unidade que não é a
          sua para ver a recusa
        </li>
        <li>
          <Link href="/candidato?perfil=UNIDADE_SECRETARIA&inscricao=nao-existe">
            Inscrição inexistente → página não encontrada (sem confirmar existência)
          </Link>
        </li>
      </ul>

      <div className="caixa-alerta">
        Este modo não desliga nenhuma regra: a minimização de payload (D-09) e
        as métricas (D-04) são as mesmas do fluxo normal — os links só
        pré-selecionam perfil e escopo.
      </div>
    </section>
  );
}
