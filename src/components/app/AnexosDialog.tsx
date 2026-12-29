import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Paperclip, Download, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { readAllPages } from '@/lib/readAllPages';
export function AnexosDialog({ entityType, entityId }: { entityType: 'compra' | 'gasto' | 'recebivel' | 'carro_parcela'; entityId: string }) {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const key = ['anexos', entityType, entityId];
  const list = useQuery({ queryKey: key, enabled: open, queryFn: () => readAllPages((from, to) => supabase.from('financeiro_anexos').select('*').eq('entity_type', entityType).eq('entity_id', entityId).order('id').range(from, to)) });
  const upload = useMutation({ mutationFn: async (file: File) => {
    if (file.size === 0 || file.size > 10 * 1024 * 1024) throw new Error('Escolha um arquivo de até 10 MB.');
    if (!['application/pdf','image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Use PDF, JPG, PNG ou WebP.');
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw new Error('Entre novamente.');
    const path = `${auth.user.id}/${entityType}/${entityId}/${crypto.randomUUID()}`;
    const stored = await supabase.storage.from('comprovantes').upload(path, file, { contentType: file.type });
    if (stored.error) throw new Error('Não foi possível enviar o arquivo.');
    const saved = await supabase.from('financeiro_anexos').insert({ entity_type: entityType, entity_id: entityId, file_path: path, file_name: file.name.slice(0,255), mime_type: file.type, size_bytes: file.size, created_by: auth.user.id });
    if (saved.error) { await supabase.storage.from('comprovantes').remove([path]); throw new Error('Não foi possível vincular o comprovante.'); }
  }, onSuccess: () => { qc.invalidateQueries({ queryKey: key }); toast.success('Comprovante anexado.'); }, onError: (e: Error) => toast.error(e.message) });
  const remove = useMutation({ mutationFn: async (item: { id: string; file_path: string }) => {
    const stored = await supabase.storage.from('comprovantes').remove([item.file_path]);
    if (stored.error) throw new Error('Não foi possível remover o arquivo.');
    const saved = await supabase.from('financeiro_anexos').delete().eq('id',item.id).select('id');
    if (saved.error || !saved.data.length) throw new Error('Não foi possível remover o vínculo.');
  }, onSuccess: () => qc.invalidateQueries({ queryKey: key }), onError: (e: Error) => toast.error(e.message) });
  const download = useMutation({ mutationFn: async (item: { file_path: string; file_name: string }) => {
    const { data, error } = await supabase.storage.from('comprovantes').createSignedUrl(item.file_path,60,{ download: item.file_name });
    if (error || !data) throw new Error('Não foi possível abrir o comprovante.');
    const a = document.createElement('a'); a.href = data.signedUrl; a.target = '_blank'; a.rel = 'noopener'; a.click();
  }, onError: (e: Error) => toast.error(e.message) });
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button size="icon" variant="ghost" aria-label="Comprovantes"><Paperclip className="size-4" /></Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>Comprovantes e notas</DialogTitle><DialogDescription>Arquivos privados. Você e as administradoras podem consultar seus anexos.</DialogDescription></DialogHeader>
    <Input aria-label="Adicionar comprovante" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" disabled={upload.isPending} onChange={e => { const f=e.target.files?.[0]; if(f) upload.mutate(f); e.target.value=''; }} />
    <p className="text-xs text-muted-foreground">PDF, JPG, PNG ou WebP · até 10 MB por arquivo</p>
    {upload.isPending ? <p role="status">Enviando comprovante…</p> : null}
    {list.isPending ? <p>Carregando anexos…</p> : list.isError ? <p role="alert">Não foi possível carregar os anexos.</p> : !list.data?.length ? <p className="py-4 text-sm text-muted-foreground">Nenhum comprovante anexado.</p> : list.data.map(item => <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-xl bg-muted/50 p-3"><span className="truncate text-sm">{item.file_name}</span><Button size="icon" variant="ghost" aria-label={`Baixar ${item.file_name}`} disabled={download.isPending} onClick={() => download.mutate(item)}><Download className="size-4" /></Button><Button size="icon" variant="ghost" aria-label={`Remover ${item.file_name}`} disabled={remove.isPending} onClick={() => { if(window.confirm('Remover este comprovante?')) remove.mutate(item); }}><Trash2 className="size-4" /></Button></div>)}
  </DialogContent></Dialog>;
}
