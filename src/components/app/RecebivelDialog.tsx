import { parseValor } from "@/lib/finance";
import { recurringReceiptState } from "@/lib/financial-tools";
import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Recebivel, RecebivelStatus } from "@/lib/recebiveis";
import { monthLabel, addMonths, addMonthsToDate } from "@/lib/finance";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function RecebivelDialog({
  mes,
  recebivel,
  modo = "novo",
  trigger,
}: {
  mes: string;
  recebivel?: Recebivel;
  modo?: "novo" | "editar" | "duplicar";
  trigger?: ReactNode;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editarFuturos, setEditarFuturos] = useState(false);
  const inicial = () => ({
    descricao: recebivel?.descricao ?? "",
    valor: recebivel ? String(recebivel.valor).replace(".", ",") : "",
    dataPrevista: recebivel?.data_prevista ?? `${mes.slice(0, 7)}-01`,
    mesRef: recebivel && modo === "editar" ? recebivel.mes_referencia : mes,
    status: (recebivel?.status ?? "a_receber") as RecebivelStatus,
    dataRecebimento: recebivel?.data_recebimento ?? "",
    observacao: recebivel?.observacao ?? "",
    recorrente: false,
    meses: "12",
  });
  const [f, setF] = useState(inicial);
  const set = <K extends keyof ReturnType<typeof inicial>>(key: K, value: ReturnType<typeof inicial>[K]) =>
    setF((previous) => ({ ...previous, [key]: value }));

  useEffect(() => {
    if (open) { setF(inicial()); setEditarFuturos(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mes, recebivel?.id]);

  const salvar = useMutation({
    mutationFn: async () => {
      const valor = parseValor(f.valor);
      if (!f.descricao.trim()) throw new Error("Informe a descrição da receita.");
      if (valor <= 0) throw new Error("Informe o valor da receita.");
      const payload = {
        descricao: f.descricao.trim(),
        valor,
        data_prevista: f.dataPrevista,
        mes_referencia: `${f.mesRef.slice(0, 7)}-01`,
        status: f.status,
        data_recebimento: f.status === "recebido" ? f.dataRecebimento || f.dataPrevista : null,
        observacao: f.observacao.trim() || null,
      };

      if (modo === "editar" && recebivel) {
        const { data, error } = await supabase.rpc("edit_finance_series", { _table: "recebiveis", _id: recebivel.id, _future: editarFuturos, _payload: payload });
        if (error) throw new Error(error.message);
        if (!data) throw new Error("Não foi possível salvar esta receita.");
        return;
      }

      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) throw new Error("Entre novamente para salvar a receita.");
      if (f.recorrente && (!Number.isInteger(Number(f.meses)) || Number(f.meses) < 2 || Number(f.meses) > 120)) {
        throw new Error("Informe uma quantidade entre 2 e 120 meses.");
      }
      const totalMeses = f.recorrente ? Number(f.meses) : 1;
      const serieId = f.recorrente ? crypto.randomUUID() : null;
      const rows = Array.from({ length: totalMeses }, (_, index) => ({
        ...payload,
        ...recurringReceiptState(index, payload.status, payload.data_recebimento),
        data_prevista: addMonthsToDate(f.dataPrevista, index),
        mes_referencia: addMonths(`${f.mesRef.slice(0, 7)}-01`, index),
        created_by: userData.user.id,
        recorrencia_id: serieId,
        recorrencia_numero: f.recorrente ? index + 1 : null,
        recorrencia_total: f.recorrente ? totalMeses : null,
      }));
      const { error } = await supabase.from("recebiveis").insert(rows);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success(modo === "editar" ? "Receita atualizada." : f.recorrente ? `${f.meses} receitas mensais criadas.` : "Receita lançada.");
      qc.invalidateQueries();
      setOpen(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? <Button size="lg" className="gap-2"><Plus className="size-4" /> Adicionar receita</Button>}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{modo === "editar" ? "Editar receita" : modo === "duplicar" ? "Duplicar receita" : "Nova receita do mês"}</DialogTitle>
          <DialogDescription>Registre o que já recebeu e o que ainda tem a receber no mês.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2 sm:col-span-2">
            <Label>Descrição</Label>
            <Input aria-label="Descrição" value={f.descricao} onChange={(event) => set("descricao", event.target.value)} placeholder="Salário, comissão, extras…" />
          </div>
          <div className="grid gap-2">
            <Label>Valor (R$)</Label>
            <Input aria-label="Valor (R$)" value={f.valor} onChange={(event) => set("valor", event.target.value)} inputMode="decimal" placeholder="3.500,00" />
          </div>
          <div className="grid gap-2">
            <Label>Data prevista</Label>
            <Input aria-label="Data prevista" type="date" value={f.dataPrevista} onChange={(event) => set("dataPrevista", event.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label>Mês do controle</Label>
            <Input aria-label="Mês do controle" type="month" value={f.mesRef.slice(0, 7)} onChange={(event) => set("mesRef", event.target.value ? `${event.target.value}-01` : f.mesRef)} />
            <p className="text-xs text-muted-foreground">Entra no fechamento de {monthLabel(f.mesRef)}.</p>
          </div>
          <div className="grid gap-2">
            <Label>Situação</Label>
            <Select value={f.status} onValueChange={(value) => set("status", value as RecebivelStatus)}>
              <SelectTrigger aria-label="Situação"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="a_receber">A receber</SelectItem>
                <SelectItem value="recebido">Recebido</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {f.status === "recebido" ? (
            <div className="grid gap-2">
              <Label>Data do recebimento</Label>
              <Input aria-label="Data do recebimento" type="date" value={f.dataRecebimento} onChange={(event) => set("dataRecebimento", event.target.value)} />
            </div>
          ) : null}
          <div className="grid gap-2 sm:col-span-2">
            <Label>Observação</Label>
            <Textarea aria-label="Observação" value={f.observacao} onChange={(event) => set("observacao", event.target.value)} rows={2} />
          </div>
          {modo !== "editar" ? (
            <div className="flex items-center justify-between gap-4 border-t border-border pt-4 sm:col-span-2">
              <div>
                <Label htmlFor="receita-recorrente">Receita recorrente</Label>
                <p className="text-xs text-muted-foreground">Cria um lançamento separado em cada mês.</p>
              </div>
              <Switch id="receita-recorrente" checked={f.recorrente} onCheckedChange={(checked) => set("recorrente", checked)} />
            </div>
          ) : null}
          {modo !== "editar" && f.recorrente ? (
            <div className="grid gap-2 sm:col-span-2">
              <Label>Quantidade de meses</Label>
              <Input type="number" min={2} max={120} value={f.meses} onChange={(event) => set("meses", event.target.value)} />
              <p className="text-xs text-muted-foreground">Exemplo: 12 cria esta receita no mês escolhido e nos 11 meses seguintes.</p>
            </div>
          ) : null}
          {modo === "editar" && recebivel?.recorrencia_id ? <div className="grid gap-2 sm:col-span-2"><Label htmlFor="receita-edit-scope">Aplicar alterações</Label><Select value={editarFuturos ? "futuros" : "mes"} onValueChange={v => setEditarFuturos(v === "futuros")}><SelectTrigger id="receita-edit-scope"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="mes">Somente este mês</SelectItem><SelectItem value="futuros">Este mês e os próximos da série</SelectItem></SelectContent></Select><p className="text-xs text-muted-foreground">Nos próximos meses, altera descrição, valor e observação, sem mexer nas datas ou nas receitas já recebidas. A situação de recebimento muda somente neste mês.</p></div> : null}
        </div>
        <Button size="lg" onClick={() => salvar.mutate()} disabled={salvar.isPending}>
          {salvar.isPending ? "Salvando…" : modo === "editar" ? "Salvar alterações" : "Salvar receita"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}