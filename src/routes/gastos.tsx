import { useFinanceAccess } from "@/hooks/useFinanceAccess";
import { AnexosDialog } from "@/components/app/AnexosDialog";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/app/AppShell";
import { MonthPicker } from "@/components/app/MonthPicker";
import { GastoDialog } from "@/components/app/GastoDialog";
import { RecebivelDialog } from "@/components/app/RecebivelDialog";
import { recebiveisQuery } from "@/lib/recebiveis";
import { readAllPages } from "@/lib/readAllPages";
import { carroParcelasQuery, parcelaStatus } from "@/lib/carro";
import { Link } from "@tanstack/react-router";
import { cartoesQuery, comprasQuery, parcelasQuery, rateiosQuery, responsaveisQuery, shareRows } from "@/lib/data";
import { gastoCategoriasQuery, gastosQuery, meuPerfilQuery, paymentLabel } from "@/lib/gastos";
import { dateLabel, money, monthLabel } from "@/lib/finance";
import { downloadFile, safeCsv } from "@/lib/financial-tools";
import { useMesAtivo } from "@/hooks/useMesAtivo";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/gastos")({
  head: () => ({
    meta: [
      { title: "Gastos do mês fora do cartão" },
      {
        name: "description",
        content:
          "Lance os gastos pagos por Pix, débito, boleto ou dinheiro e veja o fechamento do mês somando cartões e gastos fora do cartão.",
      },
      { property: "og:title", content: "Gastos do mês fora do cartão" },
      { property: "og:description", content: "Controle mensal de gastos fora do cartão com fechamento automático." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GastosPage,
});

function GastosPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [mes, setMes] = useMesAtivo();
  const [filtro, setFiltro] = useState("todas");
  const [ordem, setOrdem] = useState<"asc" | "desc">("asc");

  const { data: perfil, isLoading: perfilLoading } = useQuery(meuPerfilQuery);
  const access = useFinanceAccess();
  const isLarisse = access.gastos;

  useEffect(() => {
    if (access.ready && !isLarisse) navigate({ to: "/" });
  }, [access.ready, isLarisse, navigate]);

  const qcFatura = useQueryClient();
  const { data: gastos = [], isSuccess: gastosLoaded } = useQuery(gastosQuery);
  const { data: categorias = [], isSuccess: categoriesLoaded } = useQuery(gastoCategoriasQuery);
  const { data: parcelasAll = [], isSuccess: partsLoaded } = useQuery(parcelasQuery);
  const { data: compras = [], isSuccess: purchasesLoaded } = useQuery(comprasQuery);
  const { data: rateios = [], isSuccess: splitsLoaded } = useQuery(rateiosQuery);
  const { data: cartoes = [], isSuccess: cardsLoaded } = useQuery(cartoesQuery);
  const { data: responsaveis = [], isSuccess: peopleLoaded } = useQuery(responsaveisQuery);
  const { data: recebiveis = [], isSuccess: incomeLoaded } = useQuery(recebiveisQuery);
  const { data: carroParcelas = [], isSuccess: carLoaded } = useQuery(carroParcelasQuery);

  // Controle da Larisse: cartões mostram somente a parte dela em cada fatura.
  const larisseId = responsaveis.find((r) => r.nome.trim().toLowerCase() === "larisse")?.id ?? null;

  const catNome = (id: string | null) => categorias.find((c) => c.id === id)?.nome ?? "Sem categoria";

  const doMes = useMemo(
    () =>
      gastos
        .filter((g) => g.mes_referencia === mes)
        .filter((g) => filtro === "todas" || g.categoria_id === filtro)
        .sort((a, b) =>
          ordem === "asc" ? a.data_gasto.localeCompare(b.data_gasto) : b.data_gasto.localeCompare(a.data_gasto),
        ),
    [gastos, mes, filtro, ordem],
  );

  const totalFora = useMemo(
    () => gastos.filter((g) => g.mes_referencia === mes).reduce((s, g) => s + Number(g.valor), 0),
    [gastos, mes],
  );

  const porCategoria = useMemo(() => {
    const map = new Map<string, number>();
    for (const g of gastos.filter((x) => x.mes_referencia === mes)) {
      const nome = catNome(g.categoria_id);
      map.set(nome, (map.get(nome) ?? 0) + Number(g.valor));
    }
    for (const p of carroParcelas.filter((x) => x.data_vencimento.slice(0, 7) === mes.slice(0, 7))) {
      map.set("Carro", (map.get("Carro") ?? 0) + Number(p.valor_previsto));
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gastos, mes, categorias, carroParcelas]);

  const porCartao = useMemo(() => {
    const doMesParcelas = parcelasAll.filter((p) => p.mes_referencia === mes && p.status !== "cancelado");
    const sharesLarisse = shareRows(doMesParcelas, compras, rateios).filter(
      (s) => s.responsavel_id === larisseId,
    );
    return cartoes
      .map((c) => ({
        id: c.id,
        nome: c.nome,
        total: sharesLarisse
          .filter((s) => s.parcela.cartao_id === c.id)
          .reduce((sum, s) => sum + s.valor, 0),
      }))
      .filter((c) => c.total > 0);
  }, [parcelasAll, compras, rateios, cartoes, mes, larisseId]);

  const totalCartoes = porCartao.reduce((s, c) => s + c.total, 0);
  const { data: faturasPagas = [] } = useQuery({
    queryKey: ["fatura_pagamentos"],
    queryFn: async () => readAllPages<{ id: string; cartao_id: string; mes_referencia: string; data_pagamento: string }>((from, to) =>
      supabase.from("fatura_pagamentos").select("id,cartao_id,mes_referencia,data_pagamento").order("id").range(from, to)),
  });
  const pagoDe = (cartaoId: string) =>
    faturasPagas.find((f) => f.cartao_id === cartaoId && f.mes_referencia.slice(0, 7) === mes.slice(0, 7));
  const toggleFatura = useMutation({
    mutationFn: async (cartaoId: string) => {
      const atual = pagoDe(cartaoId);
      const { error } = atual
        ? await supabase.from("fatura_pagamentos").delete().eq("id", atual.id)
        : await supabase.from("fatura_pagamentos").insert({ cartao_id: cartaoId, mes_referencia: mes.slice(0, 7) + "-01" });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qcFatura.invalidateQueries({ queryKey: ["fatura_pagamentos"] }),
    onError: (e: Error) => toast.error(e.message),
  });
  const hojeStr = new Date().toISOString().slice(0, 10);
  const carroMes = carroParcelas.filter((p) => p.data_vencimento.slice(0, 7) === mes.slice(0, 7));
  const totalCarro = carroMes.reduce((s, p) => s + Number(p.valor_previsto), 0);
  const totalMes = totalFora + totalCartoes + totalCarro;
  const possivelDuplicado =
    carroMes.length > 0 &&
    gastos.some((g) => g.mes_referencia === mes && catNome(g.categoria_id).toLowerCase() === "carro" && g.descricao.toLowerCase().includes("carro"));
  const statusLabel = { pago: "Pago", pendente: "Pendente", atrasado: "Atrasado" } as const;

  const receitasMes = useMemo(
    () =>
      recebiveis
        .filter((r) => r.mes_referencia === mes)
        .sort((a, b) => a.data_prevista.localeCompare(b.data_prevista)),
    [recebiveis, mes],
  );
  const totalRecebido = receitasMes
    .filter((r) => r.status === "recebido")
    .reduce((s, r) => s + Number(r.valor), 0);
  const totalAReceber = receitasMes
    .filter((r) => r.status === "a_receber")
    .reduce((s, r) => s + Number(r.valor), 0);
  const saldoMes = totalRecebido - totalMes;
  const exportReady = gastosLoaded && categoriesLoaded && partsLoaded && purchasesLoaded && splitsLoaded && cardsLoaded && peopleLoaded && incomeLoaded && carLoaded;
  const exportMonth = () => downloadFile(safeCsv([
    ["Fechamento", monthLabel(mes), "Valor"],
    ["Cartões (parte da Larisse)", null, totalCartoes],
    ["Fora do cartão", null, totalFora], ["Carro", null, totalCarro],
    ["Total de despesas", null, totalMes], ["Recebido", null, totalRecebido],
    ["A receber", null, totalAReceber], ["Saldo (recebido menos despesas)", null, saldoMes],
    [], ["Tipo", "Descrição", "Valor", "Data", "Categoria / situação"],
    ...porCartao.map(c => ["Cartão", c.nome, c.total, mes, "Parte da Larisse"]),
    ...gastos.filter(g => g.mes_referencia === mes).map(g => ["Gasto", g.descricao, Number(g.valor), g.data_gasto, catNome(g.categoria_id)]),
    ...carroMes.map(p => ["Carro", `Parcela ${p.numero}/${p.total}`, Number(p.valor_previsto), p.data_vencimento, statusLabel[parcelaStatus(p, hojeStr)]]),
    ...receitasMes.map(r => ["Receita", r.descricao, Number(r.valor), r.data_prevista, r.status === "recebido" ? "Recebido" : "A receber"]),
  ]), `fechamento-${mes.slice(0, 7)}.csv`);

  const excluirReceita = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from("recebiveis").delete().eq("id", id).select("id");
      if (error) throw new Error(error.message);
      if (!data?.length) throw new Error("Não foi possível excluir (sem permissão para esta receita).");
    },
    onSuccess: () => {
      toast.success("Receita excluída.");
      qc.invalidateQueries({ queryKey: ["recebiveis"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });


  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from("gastos").delete().eq("id", id).select("id");
      if (error) throw new Error(error.message);
      if (!data?.length) throw new Error("Não foi possível excluir (sem permissão para este gasto).");
    },
    onSuccess: () => {
      toast.success("Gasto excluído.");
      qc.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!access.ready || !isLarisse) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Carregando…
      </div>
    );
  }

  return (
    <AppShell title="Gastos do mês" subtitle={`Controle da Larisse — ${monthLabel(mes)}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthPicker value={mes} onChange={setMes} />
        <div className="flex flex-wrap gap-2 print:hidden"><Button variant="outline" disabled={!exportReady} onClick={exportMonth}>Exportar fechamento CSV</Button><Button variant="outline" disabled={!exportReady} onClick={() => window.print()}>Imprimir / salvar PDF</Button><GastoDialog mes={mes} /></div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <div className="surface-card gradient-brand p-5 text-primary-foreground">
          <p className="text-xs uppercase tracking-[0.16em] opacity-80">Total gasto no mês</p>
          <p className="num mt-2 text-2xl font-semibold">{money(totalMes)}</p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Fora do cartão</p>
          <p className="num mt-2 text-2xl font-semibold">{money(totalFora)}</p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Cartões (parte da Larisse)</p>
          <p className="num mt-2 text-2xl font-semibold">{money(totalCartoes)}</p>
        </div>
      </div>

      {carroMes.length > 0 ? (
        <div className="surface-card mt-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Meu Carro 🚗</h3>
            <Link to="/carro" className="text-xs font-medium text-primary underline-offset-4 hover:underline">
              Marcar pagamento no Meu Carro
            </Link>
          </div>
          <div className="mt-3 grid gap-2">
            {carroMes.map((p) => {
              const st = parcelaStatus(p, hojeStr);
              return (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>
                    Parcela {String(p.numero).padStart(2, "0")}/{p.total} · vence {dateLabel(p.data_vencimento)}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${st === "pago" ? "bg-secondary text-foreground" : st === "atrasado" ? "bg-destructive/10 text-destructive" : "bg-accent/15 text-foreground"}`}>
                      {statusLabel[st]}
                    </span>
                    <span className="num font-medium">{money(Number(p.valor_previsto))}</span>
                  </span>
                </div>
              );
            })}
          </div>
          {possivelDuplicado ? (
            <p className="mt-3 text-xs text-destructive">
              Parece que o carro também foi lançado como gasto neste mês. Exclua esse lançamento para não somar duas vezes.
            </p>
          ) : null}
        </div>
      ) : null}


      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="surface-card p-5">
          <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Recebido no mês</p>
          <p className="num mt-2 text-2xl font-semibold">{money(totalRecebido)}</p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Ainda a receber</p>
          <p className="num mt-2 text-2xl font-semibold">{money(totalAReceber)}</p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Saldo do mês</p>
          <p className={`num mt-2 text-2xl font-semibold ${saldoMes < 0 ? "text-destructive" : ""}`}>
            {money(saldoMes)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Recebido menos todos os gastos do mês.</p>
        </div>
      </div>

      <div className="surface-card mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold">Recebíveis — {monthLabel(mes)}</h3>
            <p className="text-xs text-muted-foreground">Salário, comissões, extras e outras receitas do mês.</p>
          </div>
          <RecebivelDialog mes={mes} />
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data prevista</TableHead>
                <TableHead>Receita</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {receitasMes.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="num">{dateLabel(r.data_prevista)}</TableCell>
                  <TableCell>
                    <p className="font-medium">{r.descricao}</p>
                    {r.observacao ? <p className="text-xs text-muted-foreground">{r.observacao}</p> : null}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {r.status === "recebido"
                      ? `Recebido${r.data_recebimento ? ` em ${dateLabel(r.data_recebimento)}` : ""}`
                      : "A receber"}
                  </TableCell>
                  <TableCell className="num text-right font-medium">{money(Number(r.valor))}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <AnexosDialog entityType="recebivel" entityId={r.id} />
                      <RecebivelDialog
                        mes={mes}
                        recebivel={r}
                        modo="editar"
                        trigger={
                          <Button size="icon" variant="outline" aria-label="Editar receita">
                            <Pencil className="size-4" />
                          </Button>
                        }
                      />
                      <RecebivelDialog
                        mes={mes}
                        recebivel={r}
                        modo="duplicar"
                        trigger={
                          <Button size="icon" variant="outline" aria-label="Duplicar receita">
                            <Copy className="size-4" />
                          </Button>
                        }
                      />
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button size="icon" variant="outline" aria-label="Excluir receita">
                            <Trash2 className="size-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Excluir receita</AlertDialogTitle>
                            <AlertDialogDescription>
                              “{r.descricao}” de {money(Number(r.valor))} será removida deste mês.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction onClick={() => excluirReceita.mutate(r.id)}>Excluir</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {receitasMes.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">
            Nenhuma receita neste mês. Use “Adicionar receita” para lançar salário, comissões e extras.
          </p>
        ) : (
          <div className="flex justify-between border-t border-border px-4 py-3 text-sm">
            <span className="font-medium">Total de receitas</span>
            <span className="num font-semibold">{money(totalRecebido + totalAReceber)}</span>
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Select value={filtro} onValueChange={setFiltro}>
          <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas as categorias</SelectItem>
            {categorias.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => setOrdem((o) => (o === "asc" ? "desc" : "asc"))}>
          Data {ordem === "asc" ? "↑" : "↓"}
        </Button>
      </div>

      <div className="surface-card mt-4 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Descrição</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead>Pagamento</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {doMes.map((g) => (
              <TableRow key={g.id}>
                <TableCell className="num">{dateLabel(g.data_gasto)}</TableCell>
                <TableCell>
                  <p className="font-medium">{g.descricao}</p>
                  {g.observacao ? <p className="text-xs text-muted-foreground">{g.observacao}</p> : null}
                </TableCell>
                <TableCell className="text-muted-foreground">{catNome(g.categoria_id)}</TableCell>
                <TableCell className="text-muted-foreground">{paymentLabel(g.forma_pagamento)}</TableCell>
                <TableCell className="num text-right font-medium">{money(Number(g.valor))}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <AnexosDialog entityType="gasto" entityId={g.id} />
                    <GastoDialog
                      mes={mes}
                      gasto={g}
                      modo="editar"
                      trigger={
                        <Button size="icon" variant="outline" aria-label="Editar gasto">
                          <Pencil className="size-4" />
                        </Button>
                      }
                    />
                    <GastoDialog
                      mes={mes}
                      gasto={g}
                      modo="duplicar"
                      trigger={
                        <Button size="icon" variant="outline" aria-label="Duplicar gasto">
                          <Copy className="size-4" />
                        </Button>
                      }
                    />
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="icon" variant="outline" aria-label="Excluir gasto">
                          <Trash2 className="size-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Excluir gasto</AlertDialogTitle>
                          <AlertDialogDescription>
                            “{g.descricao}” de {money(Number(g.valor))} será removido deste mês.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction onClick={() => excluir.mutate(g.id)}>Excluir</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {doMes.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">
            Nenhum gasto neste mês. Use “Adicionar gasto” para lançar o que realmente aconteceu.
          </p>
        ) : (
          <div className="flex justify-between border-t border-border px-4 py-3 text-sm">
            <span className="font-medium">Total de gastos fora do cartão</span>
            <span className="num font-semibold">{money(doMes.reduce((s, g) => s + Number(g.valor), 0))}</span>
          </div>
        )}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="surface-card p-5">
          <h3 className="text-sm font-semibold">Fechamento — {monthLabel(mes)}</h3>
          <div className="mt-4 grid gap-2 text-sm">
            <div className="flex justify-between">
              <span>Gastos fora do cartão</span>
              <span className="num font-medium">{money(totalFora)}</span>
            </div>
            {porCartao.map((c) => (
              <label key={c.id} className="flex cursor-pointer items-center justify-between gap-2 text-muted-foreground">
                <span className="flex items-center gap-2 pl-3">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={!!pagoDe(c.id)}
                    onChange={() => toggleFatura.mutate(c.id)}
                  />
                  <span className={pagoDe(c.id) ? "line-through" : ""}>{c.nome}</span>
                  {pagoDe(c.id) ? (
                    <span className="text-xs text-primary">pago em {dateLabel(pagoDe(c.id)!.data_pagamento)}</span>
                  ) : null}
                </span>
                <span className="num">{money(c.total)}</span>
              </label>
            ))}
            <div className="flex justify-between">
              <span>Total nos cartões</span>
              <span className="num font-medium">{money(totalCartoes)}</span>
            </div>
            {totalCarro > 0 ? (
              <div className="flex justify-between">
                <span>Carro (parcela do mês)</span>
                <span className="num font-medium">{money(totalCarro)}</span>
              </div>
            ) : null}
            <div className="mt-2 flex justify-between border-t border-border pt-3 text-base">
              <span className="font-semibold">Total gasto no mês</span>
              <span className="num font-semibold">{money(totalMes)}</span>
            </div>
            <div className="mt-2 flex justify-between border-t border-border pt-3">
              <span>Receitas recebidas</span>
              <span className="num font-medium">{money(totalRecebido)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Ainda a receber</span>
              <span className="num">{money(totalAReceber)}</span>
            </div>
            <div className="mt-2 flex justify-between border-t border-border pt-3 text-base">
              <span className="font-semibold">Saldo do mês</span>
              <span className={`num font-semibold ${saldoMes < 0 ? "text-destructive" : ""}`}>{money(saldoMes)}</span>
            </div>
          </div>
        </div>

        <div className="surface-card p-5">
          <h3 className="text-sm font-semibold">Fora do cartão por categoria</h3>
          <div className="mt-4 grid gap-3">
            {porCategoria.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sem lançamentos neste mês.</p>
            ) : null}
            {porCategoria.map(([nome, valor]) => (
              <div key={nome}>
                <div className="flex justify-between text-sm">
                  <span>{nome}</span>
                  <span className="num font-medium">{money(valor)}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${totalFora + totalCarro ? (valor / (totalFora + totalCarro)) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
