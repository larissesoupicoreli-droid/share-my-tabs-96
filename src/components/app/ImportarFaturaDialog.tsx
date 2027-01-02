import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileUp } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { cartoesQuery, comprasQuery, parcelasQuery, responsaveisQuery } from '@/lib/data';
import { invoiceDuplicate, parseInvoiceLines, validInvoiceCandidate, type InvoiceCandidate } from '@/lib/financial-tools';
import { money } from '@/lib/finance';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export function ImportarFaturaDialog({ mes }: { mes: string }) {
  const [open, setOpen] = useState(false); const [card, setCard] = useState(''); const [person, setPerson] = useState('sem');
  const [text, setText] = useState(''); const [rows, setRows] = useState<InvoiceCandidate[]>([]); const [reference, setReference] = useState(mes);
  const qc = useQueryClient();
  const cards = useQuery(cartoesQuery); const people = useQuery(responsaveisQuery); const purchases = useQuery(comprasQuery); const parts = useQuery(parcelasQuery);
  const duplicates = useMemo(() => rows.map(row => invoiceDuplicate(row, card, reference, purchases.data ?? [], parts.data ?? [])), [rows, card, reference, purchases.data, parts.data]);
  const selected = rows.filter((r, i) => r.selected && !duplicates[i]);
  const invalid = selected.some(row => !validInvoiceCandidate(row));
  const read = useMutation({ mutationFn: async (file: File) => {
    if (file.type !== 'application/pdf' || !file.size || file.size > 10 * 1024 * 1024) throw new Error('Escolha um PDF de até 10 MB.');
    const pdfjs = await import('pdfjs-dist');
    const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url'); pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    try {
      const doc = await loadingTask.promise;
      if (doc.numPages > 50) throw new Error('Use uma fatura de até 50 páginas.');
      const lines: string[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i); const content = await page.getTextContent();
        let line = ''; let lastY: number | undefined;
        for (const item of content.items) {
          if (!('str' in item)) continue;
          const y = item.transform[5];
          if (lastY !== undefined && y !== undefined && Math.abs(y - lastY) > 3 && line) { lines.push(line); line = ''; }
          line += `${item.str} `; lastY = y;
          if (item.hasEOL) { lines.push(line); line = ''; lastY = undefined; }
        }
        if (line) lines.push(line);
      }
      return lines.join('\n');
    } finally { await loadingTask.destroy(); }
  }, onSuccess: value => { setText(value); setRows([]); toast.success('Texto extraído. Clique em Revisar lançamentos.'); }, onError: () => toast.error('Não foi possível ler o PDF. Use um PDF com texto ou cole as linhas da fatura abaixo.') });
  const save = useMutation({ mutationFn: async () => {
    if (!card || !selected.length || selected.length > 100) throw new Error('Escolha o cartão e de 1 a 100 compras para importar.');
    if (invalid) throw new Error('Revise descrição, data, valor e número das parcelas antes de confirmar.');
    // The SQL function accepts NULL; generated RPC argument types omit that nullability.
    const responsible = person === 'sem' ? null as unknown as string : person;
    const { data, error } = await supabase.rpc('import_reviewed_invoice', { _card: card, _month: reference, _person: responsible, _rows: selected.map(({ selected: _, ...row }) => row) });
    if (error) throw new Error('Não foi possível importar. Confira os dados e suas permissões. Nenhum lançamento parcial foi salvo.');
    return data;
  }, onSuccess: async data => { await qc.invalidateQueries(); toast.success(`Importação concluída: ${typeof data === 'object' && data !== null && !Array.isArray(data) ? data['importadas'] : ''} compras. Duplicidades foram ignoradas.`); setOpen(false); setRows([]); setText(''); }, onError: (e: Error) => toast.error(e.message) });
  const update = (index: number, patch: Partial<InvoiceCandidate>) => setRows(old => old.map((r, i) => i === index ? { ...r, ...patch } : r));
  return <Dialog open={open} onOpenChange={value => { if (save.isPending || read.isPending) return; setOpen(value); if (value) { setReference(mes); setRows([]); setText(''); } }}><DialogTrigger asChild><Button variant="outline"><FileUp className="size-4" /> Importar fatura PDF</Button></DialogTrigger><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl"><DialogHeader><DialogTitle>Importar fatura com revisão</DialogTitle><DialogDescription>O PDF é lido no seu navegador. Nada é salvo até você revisar e confirmar. PDFs sem texto precisam de transcrição manual.</DialogDescription></DialogHeader>
    <div className="grid gap-3 sm:grid-cols-3"><div><label className="text-xs" htmlFor="import-card">Cartão</label><Select value={card} onValueChange={setCard}><SelectTrigger id="import-card"><SelectValue placeholder="Selecione o cartão" /></SelectTrigger><SelectContent>{cards.data?.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent></Select></div><div><label className="text-xs" htmlFor="import-reference">Fatura de referência</label><Input id="import-reference" type="month" value={reference.slice(0, 7)} onChange={e => { if (e.target.value) { setReference(`${e.target.value}-01`); setRows([]); } }} /></div><div><label className="text-xs" htmlFor="import-person">Responsável pelas compras</label><Select value={person} onValueChange={setPerson}><SelectTrigger id="import-person"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="sem">Sem responsável</SelectItem>{people.data?.map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}</SelectContent></Select></div></div>
    <Input aria-label="Selecionar PDF da fatura" type="file" accept="application/pdf" disabled={read.isPending || save.isPending} onChange={e => { const file = e.target.files?.[0]; if (file) read.mutate(file); e.target.value = ''; }} />
    {read.isPending ? <p role="status">Lendo PDF…</p> : null}
    <label htmlFor="invoice-text" className="text-sm font-medium">Texto da fatura</label><Textarea id="invoice-text" rows={5} value={text} placeholder="09/12 Mercado 123,45" onChange={e => { setText(e.target.value); setRows([]); }} />
    <p className="text-xs text-muted-foreground">Formato: DD/MM descrição valor. Parcelas: DD/MM descrição 03/12 123,45. Revise as datas: quando o ano não aparece, ele é estimado pela fatura. O valor total da compra é estimado como parcela × quantidade. Só a parcela atual e as seguintes serão criadas; as anteriores não são recriadas.</p>
    <Button variant="outline" disabled={!text.trim() || read.isPending} onClick={() => { const parsed = parseInvoiceLines(text.split('\n'), reference); setRows(parsed); if (!parsed.length) toast.error('Nenhum lançamento reconhecido. Ajuste as linhas para o formato indicado.'); }}>Revisar lançamentos</Button>
    {invalid ? <p role="alert" className="text-sm text-destructive">Revise descrição, data, valor e número das parcelas antes de confirmar.</p> : null}
    {selected.length > 100 ? <p role="alert" className="text-sm text-destructive">Selecione até 100 compras por importação.</p> : null}
    {rows.length ? <><p className="text-sm">{rows.length} linhas reconhecidas · {selected.length} selecionadas · {money(selected.reduce((s, r) => s + r.valor, 0))} nesta fatura</p><div className="space-y-3">{rows.map((r, i) => <div key={i} className="grid items-center gap-2 rounded-xl border border-border p-3 sm:grid-cols-[auto_minmax(0,1fr)_130px_100px_60px_60px]"><Checkbox aria-label={`Importar linha ${i + 1}`} checked={r.selected && !duplicates[i]} disabled={duplicates[i]} onCheckedChange={v => update(i, { selected: v === true })} /><Input aria-label={`Descrição da linha ${i + 1}`} value={r.descricao} onChange={e => update(i, { descricao: e.target.value })} /><Input aria-label={`Data da linha ${i + 1}`} type="date" value={r.data} onChange={e => update(i, { data: e.target.value })} /><Input aria-label={`Valor da linha ${i + 1}`} type="number" min="0.01" step="0.01" value={r.valor} onChange={e => update(i, { valor: Number(e.target.value) })} /><Input aria-label={`Parcela da linha ${i + 1}`} type="number" min={1} value={r.numero} onChange={e => update(i, { numero: Number(e.target.value) })} /><Input aria-label={`Total de parcelas da linha ${i + 1}`} type="number" min={1} max={120} value={r.total} onChange={e => update(i, { total: Number(e.target.value) })} />{duplicates[i] ? <p className="text-xs text-warning sm:col-span-6">Já consta nesta fatura — não será importada.</p> : null}</div>)}</div><Button disabled={save.isPending || read.isPending || invalid || selected.length > 100 || !selected.length || !card || !purchases.isSuccess || !parts.isSuccess} onClick={() => save.mutate()}>{save.isPending ? 'Importando…' : 'Confirmar importação'}</Button></> : null}
  </DialogContent></Dialog>;
}