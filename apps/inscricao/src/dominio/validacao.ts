// Validações de formulário público (esboço §8: CEP 8 dígitos, telefone,
// janela de contato com início < fim).

export function somenteDigitos(valor: string): string {
  return valor.replace(/\D/g, "");
}

export function cpfValido(cpf: string): boolean {
  const d = somenteDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const digito = (fatia: string, pesoInicial: number): number => {
    let soma = 0;
    for (let i = 0; i < fatia.length; i++) {
      soma += Number(fatia[i]) * (pesoInicial - i);
    }
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return (
    digito(d.slice(0, 9), 10) === Number(d[9]) &&
    digito(d.slice(0, 10), 11) === Number(d[10])
  );
}

export function cepValido(cep: string): boolean {
  return somenteDigitos(cep).length === 8;
}

export function telefoneValido(telefone: string): boolean {
  const d = somenteDigitos(telefone);
  return d.length === 10 || d.length === 11;
}

export function emailValido(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function horaValida(hora: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(hora);
}

export function janelaValida(horaInicio: string, horaFim: string): boolean {
  return horaValida(horaInicio) && horaValida(horaFim) && horaInicio < horaFim;
}

export function mascararTelefone(telefone: string): string {
  const d = somenteDigitos(telefone);
  if (d.length < 8) return telefone;
  return `${d.slice(0, 4)}****${d.slice(-4)}`;
}

export function formatarCpf(cpf: string): string {
  const d = somenteDigitos(cpf).slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

export function formatarCep(cep: string): string {
  const d = somenteDigitos(cep).slice(0, 8);
  return d.replace(/(\d{5})(\d)/, "$1-$2");
}

export function formatarTelefone(telefone: string): string {
  const d = somenteDigitos(telefone).slice(0, 11);
  if (d.length <= 10) {
    return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{4})(\d{1,4})$/, "$1-$2");
  }
  return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{5})(\d{1,4})$/, "$1-$2");
}
