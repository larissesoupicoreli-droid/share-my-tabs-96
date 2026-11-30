// Guarda o mês da navegação nesta guia, inclusive após recarregar a página.
const STORAGE_KEY = "cartoes-faturas:mes-ativo";

export function mesValido(mes: string | null): mes is string {
  return mes !== null && /^\d{4}-(0[1-9]|1[0-2])-01$/.test(mes);
}

export function setMesAtivo(mes: string) {
  if (typeof window === "undefined" || !mesValido(mes)) return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, mes);
  } catch {
    // A navegação continua funcionando quando o navegador bloqueia armazenamento.
  }
}

export function getMesAtivo() {
  if (typeof window === "undefined") return null;
  try {
    const mes = window.sessionStorage.getItem(STORAGE_KEY);
    return mesValido(mes) ? mes : null;
  } catch {
    return null;
  }
}
