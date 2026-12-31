import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AppShell } from '@/components/app/AppShell';
import { useFinanceAccess } from '@/hooks/useFinanceAccess';
import { supabase } from '@/integrations/supabase/client';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';

export const Route = createFileRoute('/acessos')({
  head: () => ({ meta: [
    { title: 'Acessos e histórico — Cartões & Faturas' },
    { name: 'description', content: 'Controle de acessos por conta e histórico das alterações financeiras.' },
    { property: 'og:title', content: 'Acessos e histórico — Cartões & Faturas' },
    { property: 'og:description', content: 'Permissões individuais e histórico financeiro.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: AccessPage,
});

function AccessPage() {
  return <AppShell title="Acessos e histórico" subtitle="Mais segurança para as informações da família"><AccessGate /></AppShell>;
}
function AccessGate() {
  const access = useFinanceAccess();
  if (!access.ready) return <p role="status">Consultando acessos…</p>;
  if (!access.admin) return <p role="alert" className="surface-card p-6">Esta área é exclusiva para administradoras.</p>;
  return <AccessContent />;
}
function AccessContent() {
  const qc = useQueryClient();
  const accounts = useQuery({ queryKey: ['access-accounts'], queryFn: async () => {
    const [profiles, permissions, roles] = await Promise.all([supabase.from('profiles').select('id,nome'), supabase.from('finance_area_permissions').select('*'), supabase.from('user_roles').select('user_id,role')]);
    if (profiles.error || permissions.error || roles.error) throw new Error('Não foi possível consultar as contas.');
    return { profiles: profiles.data, permissions: permissions.data, roles: roles.data };
  } });
  const history = useQuery({ queryKey: ['finance-history'], queryFn: async () => {
    const { data, error } = await supabase.from('financeiro_historico').select('*').order('created_at', { ascending: false }).order('id').limit(100);
    if (error) throw new Error('Não foi possível consultar o histórico.'); return data;
  } });
  const change = useMutation({ mutationFn: async ({ userId, area, enabled }: { userId: string; area: 'gastos' | 'carro'; enabled: boolean }) => {
    const permission = accounts.data?.permissions.find(p => p.user_id === userId && p.area === area);
    const result = enabled ? await supabase.from('finance_area_permissions').insert({ user_id: userId, area }).select('id') : await supabase.from('finance_area_permissions').delete().eq('id', permission?.id ?? '').select('id');
    if (result.error || !result.data?.length) throw new Error('Não foi possível alterar o acesso.');
  }, onSuccess: async () => { await Promise.all([qc.invalidateQueries({ queryKey: ['access-accounts'] }), qc.invalidateQueries({ queryKey: ['finance-access'] }), qc.invalidateQueries({ queryKey: ['finance-history'] })]); toast.success('Acesso atualizado.'); }, onError: (e: Error) => toast.error(e.message) });
  return <div className="space-y-5">
    <section className="surface-card p-5"><h2 className="font-semibold">Permissões por conta</h2><p className="mt-2 text-sm text-muted-foreground">Ative o menu para cada pessoa. Isso não transfere os seus lançamentos: os dados pessoais continuam protegidos por conta. Administradoras têm acesso às duas áreas.</p>
      {accounts.isError ? <p role="alert">Não foi possível consultar as contas.</p> : !accounts.isSuccess ? <p role="status">Carregando contas…</p> : <div className="mt-5 divide-y divide-border">{accounts.data.profiles.map(p => {
        const admin = accounts.data.roles.some(r => r.user_id === p.id && r.role === 'admin');
        return <div key={p.id} className="grid gap-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]"><div className="min-w-0"><p className="font-medium">{p.nome}</p><p className="text-xs text-muted-foreground">{admin ? 'Administradora' : 'Conta da família'}</p></div>{(['gastos', 'carro'] as const).map(area => <label key={area} className="flex items-center gap-3 text-sm"><Switch aria-label={`${area === 'gastos' ? 'Gastos do mês' : 'Meu Carro'} de ${p.nome}`} checked={admin || accounts.data.permissions.some(a => a.user_id === p.id && a.area === area)} disabled={admin || change.isPending} onCheckedChange={enabled => change.mutate({ userId: p.id, area, enabled })} />{area === 'gastos' ? 'Gastos do mês' : 'Meu Carro'}</label>)}</div>;
      })}</div>}
    </section>
    <section className="surface-card p-5"><div className="flex items-center justify-between gap-3"><h2 className="font-semibold">Últimas alterações</h2><Button variant="outline" onClick={() => history.refetch()}>Atualizar histórico</Button></div><p className="mt-2 text-xs text-muted-foreground">Até 100 registros mais recentes. Os registros anteriores permanecem guardados.</p>
      {history.isError ? <p role="alert">Não foi possível consultar o histórico.</p> : !history.isSuccess ? <p role="status">Carregando histórico…</p> : !history.data.length ? <p className="mt-5 text-sm text-muted-foreground">Nenhuma alteração registrada desde a ativação do histórico.</p> : <div className="mt-5 divide-y divide-border">{history.data.map(h => <div key={h.id} className="grid gap-1 py-3 sm:grid-cols-[minmax(0,1fr)_auto]"><div><p className="text-sm font-medium">{h.action === 'INSERT' ? 'Cadastro' : h.action === 'DELETE' ? 'Exclusão' : 'Atualização'} · {({ compras: 'Compra', gastos: 'Gasto', recebiveis: 'Receita', carro_parcelas: 'Parcela do carro', finance_area_permissions: 'Permissão' } as Record<string, string>)[h.entity_type] ?? h.entity_type}</p><p className="text-xs text-muted-foreground">{accounts.data?.profiles.find(p => p.id === h.actor_id)?.nome ?? 'Sistema'} · registro {h.entity_id.slice(0, 8)}</p></div><time className="text-xs text-muted-foreground">{new Date(h.created_at).toLocaleString('pt-BR')}</time></div>)}</div>}
    </section>
  </div>;
}