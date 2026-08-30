// MODO DEBUG (temporário — teste e apresentação).
// Índice de TODAS as visualizações do site, com links que já entram
// preenchidos com a inscrição de exemplo. Remover antes de qualquer piloto.

import Link from "next/link";
import { PASSOS } from "@/componentes/Stepper";
import { DADOS_EXEMPLO } from "@/dominio/exemplo";
import { gerarProtocolo } from "@/dominio/consulta";
import { somenteDigitos } from "@/dominio/validacao";

export const metadata = { title: "Modo debug — todas as visualizações" };

export default function PaginaDebug() {
  const protocoloExemplo = gerarProtocolo(
    DADOS_EXEMPLO.cpfCrianca,
    DADOS_EXEMPLO.nascimentoCrianca,
  );
  const cpfExemplo = somenteDigitos(DADOS_EXEMPLO.cpfResponsavel);

  return (
    <>
      <section className="cartao">
        <h2>🐞 Modo debug — todas as visualizações</h2>
        <p className="cartao-descricao">
          Modo <strong>temporário</strong> para teste e apresentação. Como ativar:
          acrescente <code>?debug=1</code> a qualquer URL do site (ex.:{" "}
          <code>http://localhost:3000/?debug=1</code>). No formulário de
          inscrição, isso exibe uma barra flutuante que pula para qualquer passo
          com dados de exemplo válidos. Os links abaixo já entram preenchidos.
        </p>

        <h3>Fluxo de inscrição (passo a passo, com dados de exemplo)</h3>
        <ul>
          {PASSOS.map((titulo, i) => (
            <li key={titulo}>
              <Link href={`/?debug=1&passo=${i + 1}`}>
                Passo {i + 1} — {titulo}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/?debug=1&comprovante=1">
              Comprovante de inscrição (protocolo {protocoloExemplo})
            </Link>
          </li>
          <li>
            <Link href="/?debug=1">Formulário vazio (com a barra de debug)</Link>
          </li>
        </ul>

        <h3>Demais abas</h3>
        <ul>
          <li>
            <Link href="/escolas?debug=1&cep=20251210">
              Escolas por Região — CEP 20251-210 (Tijuca, CRE 2)
            </Link>
          </li>
          <li>
            <Link href="/escolas?debug=1&cep=23013290">
              Escolas por Região — CEP 23013-290 (Campo Grande, CRE 9)
            </Link>
          </li>
          <li>
            <Link
              href={`/consulta?debug=1&protocolo=${protocoloExemplo}&cpf=${cpfExemplo}`}
            >
              Consulta Inscrição — protocolo e CPF do exemplo, já consultados
            </Link>
          </li>
          <li>
            <Link
              href={`/resultado?debug=1&unidade=208601&grupamento=${encodeURIComponent(
                "Berçário II",
              )}&horario=Integral`}
            >
              Resultado Creche — fila da Creche Municipal Casa Branca — Professor
              Paulo Freire (Tijuca, Berçário II, Integral)
            </Link>
          </li>
        </ul>

        <h3>Estados de erro (para demonstrar as validações)</h3>
        <ul>
          <li>
            <Link href="/?debug=1&passo=5">
              Passo 5 → remova a justificativa de uma opção e clique em Continuar
            </Link>
          </li>
          <li>
            <Link href="/escolas?debug=1&cep=22041001">
              Escolas por Região — CEP fora da cobertura (Copacabana)
            </Link>
          </li>
          <li>
            <Link href="/consulta?debug=1&protocolo=ABC-123&cpf=52998224725">
              Consulta Inscrição — protocolo malformado
            </Link>
          </li>
        </ul>

        <div className="caixa-alerta">
          Este modo não existe em produção: é um atalho de demonstração sobre os
          mesmos componentes e regras do fluxo real — nenhuma validação é
          desligada, apenas os dados chegam pré-preenchidos.
        </div>
      </section>
    </>
  );
}
