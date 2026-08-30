import type { ChangeEvent, ReactNode } from "react";

interface CampoProps {
  id: string;
  rotulo: string;
  opcional?: boolean;
  erro?: string;
  children: ReactNode;
}

export function Campo({ id, rotulo, opcional, erro, children }: CampoProps) {
  return (
    <div className="campo">
      <label htmlFor={id}>
        {rotulo} {opcional ? <span className="opcional">(opcional)</span> : null}
      </label>
      {children}
      {erro ? <span className="campo-erro">{erro}</span> : null}
    </div>
  );
}

interface EntradaProps {
  id: string;
  rotulo: string;
  valor: string;
  aoMudar: (valor: string) => void;
  tipo?: string;
  placeholder?: string;
  opcional?: boolean;
  erro?: string;
  max?: string;
}

export function Entrada({
  id,
  rotulo,
  valor,
  aoMudar,
  tipo = "text",
  placeholder,
  opcional,
  erro,
  max,
}: EntradaProps) {
  return (
    <Campo id={id} rotulo={rotulo} opcional={opcional} erro={erro}>
      <input
        id={id}
        type={tipo}
        value={valor}
        placeholder={placeholder}
        max={max}
        aria-invalid={erro ? true : undefined}
        onChange={(e: ChangeEvent<HTMLInputElement>) => aoMudar(e.target.value)}
      />
    </Campo>
  );
}
