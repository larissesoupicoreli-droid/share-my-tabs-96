import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useSession } from './useSession';
export function useFinanceAccess() {
  const { user } = useSession();
  const query = useQuery({
    queryKey: ['finance-access', user?.id], enabled: !!user,
    queryFn: async () => {
      if (!user) return { admin: false, gastos: false, carro: false };
      const [roles, permissions] = await Promise.all([
        supabase.from('user_roles').select('role').eq('user_id', user.id),
        supabase.from('finance_area_permissions').select('area').eq('user_id', user.id),
      ]);
      if (roles.error || permissions.error) throw new Error('Não foi possível consultar seus acessos.');
      const admin = roles.data.some(r => r.role === 'admin');
      return { admin, gastos: admin || permissions.data.some(p => p.area === 'gastos'), carro: admin || permissions.data.some(p => p.area === 'carro') };
    },
  });
  return { ...query, admin: query.data?.admin ?? false, gastos: query.data?.gastos ?? false, carro: query.data?.carro ?? false, ready: !!user && query.isSuccess };
}
