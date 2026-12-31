CREATE FUNCTION public.import_reviewed_invoice(_card uuid, _month date, _person uuid, _rows jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE item jsonb; purchase_id uuid; purchase_date date; descr text; amount numeric; part_no integer; part_total integer; due_day integer; i integer; ref date; due_date date; added integer:=0; skipped integer:=0;
BEGIN
IF auth.uid() IS NULL OR NOT public.can_read_shared_finances() THEN RAISE EXCEPTION 'Acesso não autorizado'; END IF;
IF _month IS NULL OR _month <> date_trunc('month',_month)::date OR _month < date '2000-01-01' OR _month > date '2100-12-01' OR jsonb_typeof(_rows) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Dados inválidos'; END IF;
IF jsonb_array_length(_rows) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Revise até 100 compras por importação'; END IF;
SELECT dia_vencimento INTO due_day FROM public.cartoes WHERE id=_card; IF NOT FOUND THEN RAISE EXCEPTION 'Cartão indisponível'; END IF;
IF _person IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.responsaveis WHERE id=_person) THEN RAISE EXCEPTION 'Responsável indisponível'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(_card::text||_month::text,0));
FOR item IN SELECT value FROM jsonb_array_elements(_rows) LOOP
 descr:=trim(item->>'descricao'); amount:=(item->>'valor')::numeric; part_no:=(item->>'numero')::integer; part_total:=(item->>'total')::integer; purchase_date:=(item->>'data')::date;
 IF descr IS NULL OR char_length(descr) NOT BETWEEN 1 AND 500 OR amount IS NULL OR amount<=0 OR amount>10000000 OR amount<>round(amount,2) OR part_no IS NULL OR part_total IS NULL OR part_no<1 OR part_no>part_total OR part_total>120 OR purchase_date IS NULL OR purchase_date<date '2000-01-01' OR purchase_date>date '2100-12-31' THEN RAISE EXCEPTION 'Compra inválida na revisão'; END IF;
 IF EXISTS(SELECT 1 FROM public.compras c JOIN public.parcelas p ON p.compra_id=c.id WHERE p.cartao_id=_card AND p.mes_referencia=_month AND lower(trim(c.descricao))=lower(descr) AND c.data_compra=purchase_date AND p.numero=part_no AND round(p.valor,2)=amount) THEN skipped:=skipped+1; CONTINUE; END IF;
 INSERT INTO public.compras(descricao,valor_total,data_compra,tipo,qtd_parcelas,cartao_id,responsavel_id,created_by,observacao) VALUES(descr,amount*part_total,purchase_date,CASE WHEN part_total=1 THEN 'avista'::purchase_type ELSE 'parcelada'::purchase_type END,part_total,_card,_person,auth.uid(),'Importada após revisão da fatura; valor total estimado pelo valor da parcela.') RETURNING id INTO purchase_id;
 FOR i IN part_no..part_total LOOP
 ref:=(_month + make_interval(months=>i-part_no))::date;
 due_date:=ref+(least(due_day,extract(day FROM (ref+interval '1 month - 1 day'))::integer)-1);
 INSERT INTO public.parcelas(compra_id,cartao_id,responsavel_id,numero,total,valor,mes_referencia,data_prevista,status) VALUES(purchase_id,_card,_person,i,part_total,amount,ref,due_date,'pendente');
 END LOOP; added:=added+1;
END LOOP;
RETURN jsonb_build_object('importadas',added,'duplicadas',skipped);
END; $$;
REVOKE ALL ON FUNCTION public.import_reviewed_invoice(uuid,date,uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.import_reviewed_invoice(uuid,date,uuid,jsonb) TO authenticated,service_role;