import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer, TrendingUp } from 'lucide-react';
import { AppShell } from '@/components/app/AppShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { responsaveisQuery } from '@/lib/data';
import { money, monthLabel } from '@/lib/finance';
import { downloadFile, safeCsv } from '@/lib/financial-tools';
import { useFinanceAccess } from '@/hooks/useFinanceAccess';
import { FinancialBackup } from '@/components/app/FinancialBackup';

export const Route = createFileRoute('/relatorios')({
  validateSearch: (s: Record<string, unknown>): { ano?: number } => typeof s['ano'] === 'number' ? { ano: s['ano'] } : {},
  head: () => ({ meta: [
    { title: 'Relatórios — Cartões & Faturas' },
    { name: 'description', content: 'Visão anual das faturas e do controle pessoal, com exportação.' },
    { property: 'og:title', content: 'Relatórios — Cartões & Faturas' },
    { property: 'og:description', content: 'Acompanhe suas finanças mês a mês.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: ReportsPage,
});

function ReportsPage() {
  return <AppShell title="Relatórios" subtitle="Seu ano financeiro, com clareza"><ReportsContent /></AppShell>;
}

function ReportsContent() {
  const search = Route.useSearch(); const navigate = Route.useNavigate();
  const year = Math.max(2000, Math.min(2100, Math.trunc(search.ano ?? new Date().getFullYear())));
  const access = useFinanceAccess();
  const people = useQuery(responsaveisQuery);
  const larisse = people.data?.find(p => p.nome.trim().toLowerCase() === 'larisse');
  const report = useQuery({ queryKey: ['finance-year', year, larisse?.id], enabled: access.ready && people.isSuccess,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('finance_year_summary', { _year: year, _responsavel: larisse?.id ?? '00000000-0000-0000-0000-000000000000' });
      if (error) throw new Error('Não foi possível carregar o relatório.');
      return data;
    },
  });
  const rows = (report.data ?? []).map(r => ({ ...r, despesas: Number(r.cartoes_pessoais) + Number(r.fora) + Number(r.carro) }));
  const totals = rows.reduce((t, r) => ({ cards: t.cards + Number(r.cartoes), expenses: t.expenses + r.despesas, income: t.income + Number(r.recebido) }), { cards: 0, expenses: 0, income: 0 });
  const max = Math.max(1, ...rows.map(r => access.gastos ? r.despesas : Number(r.cartoes)));
  const exportCsv = () => downloadFile(safeCsv([
    access.gastos ? ['Mês', 'Faturas da família', 'Cartões Larisse', 'Fora do cartão', 'Carro', 'Recebido', 'A receber', 'Saldo'] : ['Mês', 'Faturas da família'],
    ...rows.map(r => access.gastos ? [monthLabel(r.mes), Number(r.cartoes), Number(r.cartoes_pessoais), Number(r.fora), Number(r.carro), Number(r.recebido), Number(r.a_receber), Number(r.recebido) - r.despesas] : [monthLabel(r.mes), Number(r.cartoes)]),
  ]), `relatorio-${year}.csv`);
  return <div className="space-y-5">
    <h1 className="hidden text-xl font-semibold print:block">Relatório financeiro · {year}</h1>
    <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
      <div className="flex items-center gap-3"><label htmlFor="report-year" className="text-sm font-medium">Ano</label><Input id="report-year" type="number" min={2000} max={2100} value={year} className="w-28" onChange={e => { const ano = Number(e.target.value); if (Number.isInteger(ano)) navigate({ to: '.', search: { ano }, replace: true }); }} /></div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={!report.isSuccess} onClick={exportCsv}><Download className="size-4" /> Exportar CSV</Button><Button variant="outline" disabled={!report.isSuccess} onClick={() => window.print()}><Printer className="size-4" /> Imprimir / salvar PDF</Button><FinancialBackup /></div>
    </div>
    <p className="text-xs text-muted-foreground print:hidden">Para PDF, escolha “Salvar como PDF” na janela de impressão. O saldo usa apenas receitas recebidas.</p>
    {report.isError ? <div role="alert" className="surface-card p-6"><p>Não foi possível carregar o relatório.</p><Button variant="outline" onClick={() => report.refetch()}>Tentar novamente</Button></div> : !report.isSuccess ? <p role="status">Carregando relatório…</p> : <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Summary title="Faturas da família" value={totals.cards} />
        {access.gastos ? <><Summary title="Despesas da Larisse" value={totals.expenses} /><Summary title="Saldo anual da Larisse" value={totals.income - totals.expenses} /></> : null}
      </div>
      <section className="surface-card p-5"><h2 className="flex items-center gap-2 font-semibold"><TrendingUp className="size-4 text-primary" /> Evolução de {year}</h2><p className="mt-1 text-xs text-muted-foreground">{access.gastos ? 'Cartões da Larisse + gastos fora do cartão + parcelas do carro no mês do vencimento.' : 'Total mensal das faturas compartilhadas.'}</p>
        <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-6 xl:grid-cols-12 print:grid-cols-6" aria-label="Despesas por mês">{rows.map(r => <div key={r.mes} className="flex min-w-0 flex-col items-center gap-2"><div className="flex h-32 w-full items-end rounded-lg bg-muted"><div className="w-full rounded-lg bg-primary" style={{ height: `${(access.gastos ? r.despesas : Number(r.cartoes)) / max * 100}%` }} /></div><span className="text-xs">{monthLabel(r.mes).slice(0, 3)}</span><span className="num text-[10px]">{money(access.gastos ? r.despesas : Number(r.cartoes))}</span></div>)}</div>
      </section>
      <section className="surface-card overflow-x-auto print:break-inside-auto print:overflow-visible"><table className="w-full text-sm"><caption className="p-5 text-left font-semibold">Fechamento mensal · {year}</caption><thead className="bg-muted/50"><tr>{['Mês', 'Faturas da família', ...(access.gastos ? ['Despesas Larisse', 'Recebido', 'A receber', 'Saldo Larisse'] : [])].map(h => <th key={h} className="whitespace-nowrap p-4 text-left">{h}</th>)}</tr></thead><tbody>{rows.map(r => <tr key={r.mes} className="border-t border-border"><td className="whitespace-nowrap p-4">{monthLabel(r.mes)}</td><td className="num p-4">{money(Number(r.cartoes))}</td>{access.gastos ? <><td className="num p-4">{money(r.despesas)}</td><td className="num p-4 text-success">{money(Number(r.recebido))}</td><td className="num p-4">{money(Number(r.a_receber))}</td><td className="num p-4">{money(Number(r.recebido) - r.despesas)}</td></> : null}</tr>)}</tbody></table></section>
    </>}
  </div>;
}

function Summary({ title, value }: { title: string; value: number }) {
  return <div className="surface-card p-5"><p className="text-xs text-muted-foreground">{title}</p><p className="num mt-2 text-2xl font-semibold">{money(value)}</p></div>;
}