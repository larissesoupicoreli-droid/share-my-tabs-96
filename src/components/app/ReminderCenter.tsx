import { useQuery } from '@tanstack/react-query';
import { Bell, CalendarClock } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { cartoesQuery, comprasQuery, parcelasQuery, rateiosQuery, responsaveisQuery, shareRows } from '@/lib/data';
import { carroParcelasQuery } from '@/lib/carro';
import { recebiveisQuery } from '@/lib/recebiveis';
import { useFinanceAccess } from '@/hooks/useFinanceAccess';
import { readAllPages } from '@/lib/readAllPages';
import { dateLabel, dueDateFor, money } from '@/lib/finance';
import { reminderState } from '@/lib/financial-tools';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
export function ReminderCenter() {
  const access=useFinanceAccess();
  const {data:cards=[]}=useQuery(cartoesQuery); const {data:parts=[]}=useQuery(parcelasQuery);
  const {data:purchases=[]}=useQuery(comprasQuery); const {data:splits=[]}=useQuery(rateiosQuery); const {data:people=[]}=useQuery(responsaveisQuery);
  const car=useQuery({...carroParcelasQuery,enabled:access.carro}); const income=useQuery({...recebiveisQuery,enabled:access.gastos});
  const paid=useQuery({queryKey:['fatura_pagamentos'],queryFn:()=>readAllPages((a,b)=>supabase.from('fatura_pagamentos').select('*').order('id').range(a,b))});
  const today=new Date().toISOString().slice(0,10);
  const larisse=people.find(p=>p.nome.toLowerCase().trim()==='larisse')?.id;
  const personal=access.gastos ? shareRows(parts.filter(p=>p.status!=='cancelado'),purchases,splits).filter(s=>s.responsavel_id===larisse) : [];
  const entries: {key:string;title:string;date:string;value:number;to:'/fatura'|'/carro'|'/gastos';state:'atrasado'|'proximo'}[]=[];
  for(const card of cards) for(const month of [...new Set(parts.map(p=>p.mes_referencia))]) {
    const value=access.gastos ? personal.filter(s=>s.parcela.cartao_id===card.id&&s.parcela.mes_referencia===month).reduce((v,s)=>v+s.valor,0) : parts.filter(p=>p.cartao_id===card.id&&p.mes_referencia===month&&p.status==='pendente').reduce((v,p)=>v+Number(p.valor),0);
    const date=dueDateFor(month,card.dia_vencimento); const state=reminderState(date,today,(paid.data??[]).some(p=>p.cartao_id===card.id&&p.mes_referencia===month));
    if(value>0&&state) entries.push({key:card.id+month,title:card.nome,date,value,to:access.gastos?'/gastos':'/fatura',state});
  }
  for(const part of car.data??[]) {const state=reminderState(part.data_vencimento,today,part.pago);if(state)entries.push({key:part.id,title:`Carro · parcela ${part.numero}/${part.total}`,date:part.data_vencimento,value:Number(part.valor_previsto),to:'/carro',state});}
  for(const r of income.data??[]) {const state=reminderState(r.data_prevista,today,r.status==='recebido');if(state)entries.push({key:r.id,title:`A receber · ${r.descricao}`,date:r.data_prevista,value:Number(r.valor),to:'/gastos',state});}
  entries.sort((a,b)=>a.date.localeCompare(b.date));
  return <Popover><PopoverTrigger asChild><Button variant="outline" size="icon" className="relative shrink-0" aria-label="Central de lembretes"><Bell className="size-4" />{entries.length?<span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-destructive ring-2 ring-card" />:null}</Button></PopoverTrigger><PopoverContent align="end" className="w-80 max-w-[90vw] p-0"><div className="border-b border-border p-4"><h3 className="font-semibold">Seus lembretes</h3><p className="mt-1 text-xs text-muted-foreground">Pendências e vencimentos nos próximos 7 dias.</p></div><div className="max-h-96 overflow-auto p-2">{entries.length?entries.map(e=><Link key={e.key} to={e.to} className="flex gap-3 rounded-xl p-3 hover:bg-muted"><CalendarClock className={`mt-1 size-4 shrink-0 ${e.state==='atrasado'?'text-destructive':'text-warning'}`} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{e.title}</p><p className="mt-1 text-xs text-muted-foreground">{e.state==='atrasado'?'Em atraso':'Vence em'} · {dateLabel(e.date)}</p><p className="num mt-1 text-sm font-semibold">{money(e.value)}</p></div></Link>):<p className="p-5 text-sm text-muted-foreground">Nenhuma pendência próxima. Tudo em dia por aqui.</p>}</div><p className="border-t border-border p-3 text-xs text-muted-foreground">Avisos somente na plataforma. Gastos sem situação de pagamento não geram lembretes.</p></PopoverContent></Popover>;
}
