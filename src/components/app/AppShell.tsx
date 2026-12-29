import { Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, LayoutDashboard, Receipt, CalendarClock, User, LogOut, Menu, PiggyBank, Car, ChartNoAxesCombined, ShieldCheck, X, ChevronRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useSession } from '@/hooks/useSession';
import { useFinanceAccess } from '@/hooks/useFinanceAccess';
import { meuPerfilQuery } from '@/lib/gastos';
import { Button } from '@/components/ui/button';
import { NovaCompraDialog } from './NovaCompraDialog';
import { ReminderCenter } from './ReminderCenter';
const nav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/fatura', label: 'Divisão da fatura', icon: Receipt },
  { to: '/compras', label: 'Compras', icon: CreditCard },
  { to: '/futuro', label: 'Parcelas futuras', icon: CalendarClock },
  { to: '/cartoes', label: 'Cartões', icon: CreditCard },
  { to: '/gastos', label: 'Gastos do mês', icon: PiggyBank, area: 'gastos' },
  { to: '/carro', label: 'Meu Carro 🚗', icon: Car, area: 'carro' },
  { to: '/meu-financeiro', label: 'Meu financeiro', icon: User },
  { to: '/relatorios', label: 'Relatórios', icon: ChartNoAxesCombined },
  { to: '/acessos', label: 'Acessos e histórico', icon: ShieldCheck, area: 'admin' },
] as const;
export function AppShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const { session, loading } = useSession();
  const { data: perfil } = useQuery(meuPerfilQuery);
  const access = useFinanceAccess(); const qc = useQueryClient();
  const navigate = useNavigate(); const [open, setOpen] = useState(false);
  useEffect(() => { if (!loading && !session) navigate({ to: '/auth' }); }, [loading, session, navigate]);
  if (loading || !session) return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Carregando…</div>;
  return <div className="min-h-screen bg-background lg:flex">
    {open?<button aria-label="Fechar menu" className="fixed inset-0 z-40 bg-foreground/30 backdrop-blur-sm lg:hidden" onClick={()=>setOpen(false)}/>:null}
    <aside className={`${open?'translate-x-0':'-translate-x-full'} fixed inset-y-0 left-0 z-50 w-64 bg-sidebar text-sidebar-foreground transition-transform lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0 print:hidden`}>
      <div className="flex h-full flex-col px-4 py-7">
        <div className="px-3"><div className="flex items-center justify-between"><p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-sidebar-primary">Controle familiar</p><Button variant="ghost" size="icon" aria-label="Fechar navegação" className="lg:hidden" onClick={()=>setOpen(false)}><X className="size-4"/></Button></div><h2 className="mt-2 text-lg font-semibold tracking-tight">Cartões & Faturas<span className="text-sidebar-primary">.</span></h2><p className="mt-1 text-xs text-sidebar-foreground/50">Mais clareza para o seu dinheiro.</p></div>
        <p className="mb-3 mt-10 px-3 text-[10px] uppercase tracking-[0.2em] text-sidebar-foreground/40">Sua organização</p>
        <nav aria-label="Menu principal" className="flex flex-col gap-1 overflow-y-auto">{nav.filter(item=>!('area' in item)||access[item.area]).map(item=><Link key={item.to} to={item.to} onClick={()=>setOpen(false)} activeOptions={{exact:item.to==='/'}} activeProps={{className:'bg-sidebar-accent text-sidebar-primary'}} className="group flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-medium text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"><item.icon className="size-[18px] shrink-0"/><span>{item.label}</span><ChevronRight className="ml-auto size-3 opacity-30"/></Link>)}</nav>
        <div className="mt-auto border-t border-sidebar-border pt-5"><div className="flex items-center gap-3 px-3"><div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-sm font-semibold text-sidebar-primary">{perfil?.nome?.slice(0,1)??'U'}</div><div className="min-w-0"><p className="truncate text-xs font-medium">{perfil?.nome??'Minha conta'}</p><p className="mt-1 text-[10px] text-sidebar-foreground/50">{access.admin?'Administradora':'Conta da família'}</p></div></div><button onClick={async()=>{await qc.cancelQueries();qc.clear();await supabase.auth.signOut();navigate({to:'/auth',replace:true});}} className="mt-3 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-sidebar-foreground/50 hover:bg-sidebar-accent"><LogOut className="size-4"/> Sair da conta</button></div>
      </div>
    </aside>
    <main className="min-w-0 flex-1">
      <header className="sticky top-0 z-30 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border/70 bg-card/95 px-4 py-4 backdrop-blur-md sm:flex lg:px-8 lg:py-5 print:hidden"><div className="flex min-w-0 flex-1 items-center gap-3"><Button variant="ghost" size="icon" aria-label="Abrir menu" className="shrink-0 lg:hidden" onClick={()=>setOpen(v=>!v)}><Menu className="size-5"/></Button><div className="min-w-0"><h1 className="text-lg font-semibold tracking-tight lg:text-xl">{title}</h1>{subtitle?<p className="mt-1 truncate text-xs text-muted-foreground">{subtitle}</p>:null}</div></div><ReminderCenter/><div className="col-span-2 sm:col-span-1"><NovaCompraDialog/></div></header>
      <div className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8 print:p-0">{children}</div>
    </main>
  </div>;
}
