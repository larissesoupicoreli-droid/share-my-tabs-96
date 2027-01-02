import { describe, it } from 'node:test';
import { deepStrictEqual, strictEqual } from 'node:assert';
import { installmentShares } from './finance';
import { invoiceDuplicate, parseInvoiceLines, recurringReceiptState, reminderState, safeCsv, seriesTargets, validInvoiceCandidate } from './financial-tools';

describe('regras do controle financeiro', () => {
  it('rateio mantém o total exato em centavos e independe do titular do cartão', () => {
    const shares = installmentShares(100, 'titular', [{ responsavel_id: 'larisse', valor: 1 }, { responsavel_id: 'matheus', valor: 1 }, { responsavel_id: 'mae', valor: 1 }]);
    deepStrictEqual(shares, [{ responsavel_id: 'larisse', valor: 33.33 }, { responsavel_id: 'matheus', valor: 33.33 }, { responsavel_id: 'mae', valor: 33.34 }]);
    strictEqual(shares.reduce((s, r) => s + Math.round(r.valor * 100), 0), 10000);
  });
  it('editar somente o mês ou os próximos exclui receitas já recebidas e meses anteriores', () => {
    const source = { id: 'atual', recorrencia_id: 'serie', mes_referencia: '2026-10-01', status: 'a_receber' };
    const rows = [source, { ...source, id: 'anterior', mes_referencia: '2026-09-01' }, { ...source, id: 'futura', mes_referencia: '2026-11-01' }, { ...source, id: 'recebida', mes_referencia: '2026-12-01', status: 'recebido' }];
    deepStrictEqual(seriesTargets(rows, source, false).map(r => r.id), ['atual']);
    deepStrictEqual(seriesTargets(rows, source, true).map(r => r.id), ['atual', 'futura']);
  });
  it('receitas dos meses futuros começam a receber, sem data de pagamento', () => {
    deepStrictEqual(recurringReceiptState(0, 'recebido', '2026-10-09'), { status: 'recebido', data_recebimento: '2026-10-09' });
    deepStrictEqual(recurringReceiptState(1, 'recebido', '2026-10-09'), { status: 'a_receber', data_recebimento: null });
  });
  it('lembretes excluem pagamentos e mostram atrasos e os próximos sete dias', () => {
    strictEqual(reminderState('2026-12-01', '2026-12-02', true), null);
    strictEqual(reminderState('2026-12-01', '2026-12-02', false), 'atrasado');
    strictEqual(reminderState('2026-12-09', '2026-12-02', false), 'proximo');
    strictEqual(reminderState('2026-12-10', '2026-12-02', false), null);
  });
  it('importação reconhece valores e parcelas e descarta pagamento e datas inválidas', () => {
    deepStrictEqual(parseInvoiceLines(['09/12 Loja 03/12 1.234,56', '09/12 Pagamento 500,00', '31/11 Loja 15,00'], '2026-12-01'), [{ descricao: 'Loja', data: '2026-12-09', valor: 1234.56, numero: 3, total: 12, selected: true }]);
  });
  it('duplicidade considera cartão, fatura, data, descrição, valor e número da parcela', () => {
    const row = { descricao: ' Loja ', data: '2026-12-09', valor: 1234.56, numero: 3, total: 12, selected: true };
    const purchases = [{ id: 'c', descricao: 'loja', data_compra: row.data }];
    const parts = [{ compra_id: 'c', cartao_id: 'card', mes_referencia: '2026-12-01', numero: 3, valor: 1234.56 }];
    strictEqual(invoiceDuplicate(row, 'card', '2026-12-01', purchases, parts), true);
    strictEqual(invoiceDuplicate(row, 'card', '2027-01-01', purchases, parts), false);
  });
  it('CSV protege fórmulas e preserva aspas e números', () => {
    strictEqual(safeCsv([['=1+1', 'a"b', 12]]), '\uFEFF"\'=1+1";"a""b";"12"');
  });
  it('a revisão bloqueia datas, valores e parcelas inválidos antes de importar', () => {
    const row = { descricao: 'Loja', data: '2027-01-02', valor: 123.45, numero: 1, total: 3, selected: true };
    strictEqual(validInvoiceCandidate(row), true);
    for (const patch of [{ descricao: ' ' }, { data: '2027-02-30' }, { valor: NaN }, { valor: 1.234 }, { numero: 0 }, { numero: 4 }, { total: 121 }, { total: 1.5 }]) {
      strictEqual(validInvoiceCandidate({ ...row, ...patch }), false);
    }
  });
});