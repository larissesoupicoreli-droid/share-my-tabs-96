import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { readAllPages } from '@/lib/readAllPages';
import { downloadFile } from '@/lib/financial-tools';

export function FinancialBackup() {
  const backup = useMutation({ mutationFn: async () => {
    const tables = ['cartoes', 'responsaveis', 'categorias', 'gasto_categorias', 'compras', 'parcelas', 'rateios', 'gastos', 'recebiveis', 'carro_objetivos', 'carro_parcelas', 'fatura_pagamentos', 'fatura_responsavel_pagamentos', 'financeiro_anexos'] as const;
    const entries = await Promise.all(tables.map(async table => [table, await readAllPages((a, b) => supabase.from(table).select('*').order('id').range(a, b))]));
    return JSON.stringify({ formato: 'cartoes-faturas-v1', exportado_em: new Date().toISOString(), dados: Object.fromEntries(entries) }, null, 2);
  }, onError: () => toast.error('Não foi possível preparar a cópia. Nenhum arquivo incompleto será baixado.') });
  return <div className="flex max-w-sm flex-wrap gap-2"><Button variant="outline" disabled={backup.isPending} onClick={() => backup.mutate()}>{backup.isPending ? 'Preparando cópia…' : 'Preparar cópia dos lançamentos'}</Button>{backup.data ? <Button variant="outline" onClick={() => downloadFile(backup.data, 'copia-financeira.json', 'application/json')}>Baixar cópia JSON</Button> : null}<span className="text-xs text-muted-foreground">Somente lançamentos acessíveis à sua conta, sem os arquivos dos comprovantes. Sem restauração automática.</span></div>;
}