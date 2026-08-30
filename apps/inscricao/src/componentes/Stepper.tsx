export const PASSOS = [
  "Criança",
  "Responsável e contatos",
  "Endereços",
  "Questionário",
  "Escolha das creches",
  "Revisão",
] as const;

export function Stepper({ passoAtual }: { passoAtual: number }) {
  return (
    <div className="stepper" role="list" aria-label="Etapas da inscrição">
      {PASSOS.map((titulo, i) => (
        <div
          key={titulo}
          role="listitem"
          className={`stepper-item ${
            i === passoAtual ? "ativo" : i < passoAtual ? "completo" : ""
          }`}
          aria-current={i === passoAtual ? "step" : undefined}
        >
          <span className="stepper-numero">{i < passoAtual ? "✓" : i + 1}</span>
          {titulo}
        </div>
      ))}
    </div>
  );
}
