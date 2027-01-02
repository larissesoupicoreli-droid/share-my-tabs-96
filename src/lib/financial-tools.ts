import { addMonths, dateLabel, money, parseValor } from './finance';
import type { Compra, Parcela } from './data';

export function safeCsv(rows: (string | number | null)[][]) {
  return '\uFEFF' + rows.map(row => row.map(value => {
    let text = String(value ?? '');
    if (/^[\s]*[=+@-]/.test(text) && typeof value !== 'number') text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }).join(';')).join('\r\n');
}
export function downloadFile(contents: string, name: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement('a'); link.href = url; link.download = name;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
export type InvoiceCandidate = { descricao: string; data: string; valor: number; numero: number; total: number; selected: boolean };
export function validInvoiceCandidate(row: InvoiceCandidate) {
  const date = new Date(`${row.data}T00:00:00Z`);
  return row.descricao.trim().length > 0 && row.descricao.trim().length <= 500
    && /^\d{4}-\d{2}-\d{2}$/.test(row.data) && !isNaN(date.getTime())
    && date.toISOString().slice(0, 10) === row.data && row.data >= '2000-01-01' && row.data <= '2100-12-31'
    && Number.isFinite(row.valor) && row.valor > 0 && row.valor <= 10000000
    && Math.abs(row.valor * 100 - Math.round(row.valor * 100)) < 0.000001
    && Number.isInteger(row.numero) && Number.isInteger(row.total)
    && row.numero >= 1 && row.numero <= row.total && row.total <= 120;
}
export function parseInvoiceLines(lines: string[], referenceMonth: string): InvoiceCandidate[] {
  const year = Number(referenceMonth.slice(0, 4));
  const month = Number(referenceMonth.slice(5, 7));
  return lines.flatMap(line => {
    const match = line.trim().match(/^(\d{2})[\/\.](\d{2})(?:[\/\.](\d{4}))?\s+(.+?)\s+(?:R\$\s*)?([\d.]+,\d{2})\s*$/);
    if (!match) return [];
    const [, day, mon, explicitYear, rawDescription, amount] = match;
    if (!day || !mon || !rawDescription || !amount) return [];
    if (/pagamento|saldo anterior|total da fatura|limite|crédito|credito recebido/i.test(rawDescription)) return [];
    const purchaseYear = explicitYear ? Number(explicitYear) : Number(mon) > month ? year - 1 : year;
    const date = `${purchaseYear}-${mon}-${day}`;
    const parsedDate = new Date(date + 'T00:00:00Z');
    if (isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) return [];
    const installment = rawDescription.match(/(?:\s|^)(\d{1,3})\s*\/\s*(\d{1,3})(?:\s|$)/);
    const numero = installment ? Number(installment[1]) : 1;
    const total = installment ? Number(installment[2]) : 1;
    const valor = parseValor(amount);
    if (valor <= 0 || numero < 1 || numero > total || total > 120) return [];
    return [{ descricao: rawDescription.replace(/(?:\s|^)\d{1,3}\s*\/\s*\d{1,3}(?:\s|$)/, ' ').trim(), data: date, valor, numero, total, selected: true }];
  });
}
export function seriesTargets<T extends { id: string; recorrencia_id: string | null; mes_referencia: string; status?: string }>(rows: T[], source: T, future: boolean) {
  return rows.filter(row => row.id === source.id || (future && source.recorrencia_id !== null && row.recorrencia_id === source.recorrencia_id && row.mes_referencia > source.mes_referencia && row.status !== 'recebido'));
}
export function invoiceDuplicate(row: InvoiceCandidate, card: string, month: string, purchases: Pick<Compra, 'id' | 'descricao' | 'data_compra'>[], parts: Pick<Parcela, 'compra_id' | 'cartao_id' | 'mes_referencia' | 'numero' | 'valor'>[]) {
  return parts.some(p => p.cartao_id === card && p.mes_referencia === month && p.numero === row.numero && Math.round(Number(p.valor) * 100) === Math.round(row.valor * 100) && purchases.some(c => c.id === p.compra_id && c.descricao.trim().toLowerCase() === row.descricao.trim().toLowerCase() && c.data_compra === row.data));
}
export function recurringReceiptState(index: number, status: 'recebido' | 'a_receber', date: string | null) {
  return { status: index === 0 ? status : 'a_receber' as const, data_recebimento: index === 0 ? date : null };
}
export function reminderState(date: string, today: string, paid: boolean): 'atrasado' | 'proximo' | null {
  if (paid) return null;
  const days = Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000);
  return days < 0 ? 'atrasado' : days <= 7 ? 'proximo' : null;
}
export function reportMonths(year: number) { return Array.from({ length: 12 }, (_, i) => addMonths(`${year}-01-01`, i)); }
export function invoiceExport(rows: { descricao: string; responsavel: string; valor: number; data: string; parcela: string; status: string }[]) {
  return safeCsv([['Descrição','Responsável','Valor','Data da compra','Parcela','Situação'], ...rows.map(r => [r.descricao,r.responsavel,r.valor,dateLabel(r.data),r.parcela,r.status])]);
}
