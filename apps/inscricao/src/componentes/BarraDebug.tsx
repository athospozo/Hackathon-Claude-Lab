// Barra do MODO DEBUG (temporário — teste e apresentação).
// Ativada por ?debug=1 na URL. Permite pular para qualquer passo do
// formulário com dados de exemplo válidos, gerar o comprovante e navegar
// para todas as visualizações do site. Remover antes de qualquer piloto.

import Link from "next/link";
import { PASSOS } from "./Stepper";

interface Props {
  passoAtual: number;
  aoIrPara: (passo: number) => void;
  aoPreencher: () => void;
  aoComprovante: () => void;
  aoLimpar: () => void;
}

export function BarraDebug({ passoAtual, aoIrPara, aoPreencher, aoComprovante, aoLimpar }: Props) {
  return (
    <aside className="barra-debug" aria-label="Modo debug">
      <h4>🐞 MODO DEBUG (temporário)</h4>
      <div className="linha-botoes">
        {PASSOS.map((titulo, i) => (
          <button
            key={titulo}
            type="button"
            title={titulo}
            className={i === passoAtual ? "botao-passo-ativo" : ""}
            onClick={() => aoIrPara(i)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div className="linha-botoes">
        <button type="button" onClick={aoPreencher}>
          Preencher exemplo
        </button>
        <button type="button" onClick={aoComprovante}>
          Comprovante
        </button>
        <button type="button" onClick={aoLimpar}>
          Limpar
        </button>
      </div>
      <div className="linha-botoes">
        <Link href="/debug">todas as visualizações →</Link>
      </div>
    </aside>
  );
}
