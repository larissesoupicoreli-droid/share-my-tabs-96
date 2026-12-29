CREATE FUNCTION public.has_finance_area(_area text) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$ SELECT auth.uid() IS NOT NULL AND (public.has_role(auth.uid(), 'admin'::public.app_role) OR EXISTS (SELECT 1 FROM public.finance_area_permissions WHERE user_id=auth.uid() AND area=_area)); $$;
REVOKE ALL ON FUNCTION public.has_finance_area(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_finance_area(text) TO authenticated, service_role;
CREATE POLICY gastos_area_gate ON public.gastos AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.has_finance_area('gastos'))) WITH CHECK ((SELECT public.has_finance_area('gastos')));
CREATE POLICY recebiveis_area_gate ON public.recebiveis AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.has_finance_area('gastos'))) WITH CHECK ((SELECT public.has_finance_area('gastos')));
CREATE POLICY carro_objetivos_area_gate ON public.carro_objetivos AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.has_finance_area('carro'))) WITH CHECK ((SELECT public.has_finance_area('carro')));
CREATE POLICY carro_parcelas_area_gate ON public.carro_parcelas AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.has_finance_area('carro'))) WITH CHECK ((SELECT public.has_finance_area('carro')));

CREATE TABLE public.financeiro_historico (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid, entity_type text NOT NULL, entity_id uuid NOT NULL, action text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.financeiro_historico TO authenticated;
GRANT ALL ON public.financeiro_historico TO service_role;
ALTER TABLE public.financeiro_historico ENABLE ROW LEVEL SECURITY;
CREATE POLICY financeiro_historico_read ON public.financeiro_historico FOR SELECT TO authenticated USING (actor_id=(SELECT auth.uid()) OR public.has_role((SELECT auth.uid()),'admin'::public.app_role));
CREATE INDEX financeiro_historico_actor_date_idx ON public.financeiro_historico(actor_id,created_at DESC);
CREATE INDEX financeiro_historico_date_idx ON public.financeiro_historico(created_at DESC,id);
CREATE FUNCTION public.record_financial_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN INSERT INTO public.financeiro_historico(actor_id,entity_type,entity_id,action) VALUES(auth.uid(),TG_TABLE_NAME,CASE WHEN TG_OP='DELETE' THEN OLD.id ELSE NEW.id END,TG_OP); RETURN COALESCE(NEW,OLD); END; $$;
REVOKE ALL ON FUNCTION public.record_financial_change() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER audit_compras AFTER INSERT OR UPDATE OR DELETE ON public.compras FOR EACH ROW EXECUTE FUNCTION public.record_financial_change();
CREATE TRIGGER audit_gastos AFTER INSERT OR UPDATE OR DELETE ON public.gastos FOR EACH ROW EXECUTE FUNCTION public.record_financial_change();
CREATE TRIGGER audit_recebiveis AFTER INSERT OR UPDATE OR DELETE ON public.recebiveis FOR EACH ROW EXECUTE FUNCTION public.record_financial_change();
CREATE TRIGGER audit_carro_parcelas AFTER UPDATE ON public.carro_parcelas FOR EACH ROW EXECUTE FUNCTION public.record_financial_change();
CREATE TRIGGER audit_area_permissions AFTER INSERT OR UPDATE OR DELETE ON public.finance_area_permissions FOR EACH ROW EXECUTE FUNCTION public.record_financial_change();

CREATE FUNCTION public.validate_financial_attachment() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ DECLARE valid boolean := false; BEGIN
IF NEW.file_path NOT LIKE NEW.created_by::text || '/%' OR NEW.mime_type NOT IN ('application/pdf','image/jpeg','image/png','image/webp') THEN RAISE EXCEPTION 'Arquivo inválido'; END IF;
CASE NEW.entity_type WHEN 'compra' THEN SELECT EXISTS(SELECT 1 FROM compras WHERE id=NEW.entity_id) INTO valid; WHEN 'gasto' THEN SELECT EXISTS(SELECT 1 FROM gastos WHERE id=NEW.entity_id) INTO valid; WHEN 'recebivel' THEN SELECT EXISTS(SELECT 1 FROM recebiveis WHERE id=NEW.entity_id) INTO valid; WHEN 'carro_parcela' THEN SELECT EXISTS(SELECT 1 FROM carro_parcelas WHERE id=NEW.entity_id) INTO valid; ELSE valid:=false; END CASE;
IF NOT valid THEN RAISE EXCEPTION 'Registro indisponível'; END IF; RETURN NEW; END; $$;
CREATE TRIGGER validate_finance_attachment BEFORE INSERT OR UPDATE ON public.financeiro_anexos FOR EACH ROW EXECUTE FUNCTION public.validate_financial_attachment();

CREATE VIEW public.finance_installment_shares WITH (security_invoker=true) AS
WITH parts AS (SELECT p.id AS parcela_id,p.mes_referencia,p.cartao_id,p.valor,p.status,p.responsavel_id AS original_resp,r.responsavel_id,r.valor AS rateio_valor,
SUM(r.valor) OVER(PARTITION BY p.id) AS rateio_total,
ROW_NUMBER() OVER(PARTITION BY p.id ORDER BY r.id) AS rn,COUNT(r.id) OVER(PARTITION BY p.id) AS cnt
FROM public.parcelas p LEFT JOIN public.rateios r ON r.compra_id=p.compra_id),
rounded AS (SELECT *,ROUND(valor*100*rateio_valor/NULLIF(rateio_total,0)) AS cents FROM parts)
SELECT parcela_id,mes_referencia,cartao_id,status,CASE WHEN cnt=0 OR COALESCE(rateio_total,0)<=0 THEN original_resp ELSE responsavel_id END AS responsavel_id,
CASE WHEN cnt=0 OR COALESCE(rateio_total,0)<=0 THEN valor WHEN rn=cnt THEN (ROUND(valor*100)-COALESCE(SUM(cents) OVER(PARTITION BY parcela_id ORDER BY rn ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0))/100 ELSE cents/100 END AS valor_responsavel FROM rounded;
GRANT SELECT ON public.finance_installment_shares TO authenticated,service_role;

CREATE FUNCTION public.finance_year_summary(_year integer,_responsavel uuid) RETURNS TABLE(mes date,cartoes numeric,cartoes_pessoais numeric,fora numeric,carro numeric,recebido numeric,a_receber numeric) LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
WITH months AS(SELECT generate_series(make_date(_year,1,1),make_date(_year,12,1),interval '1 month')::date AS mes),
c AS(SELECT mes_referencia,SUM(valor) AS total FROM parcelas WHERE status<>'cancelado' AND mes_referencia>=make_date(_year,1,1) AND mes_referencia<make_date(_year+1,1,1) GROUP BY 1),
cp AS(SELECT mes_referencia,SUM(valor_responsavel) AS total FROM finance_installment_shares WHERE status<>'cancelado' AND responsavel_id=_responsavel AND mes_referencia>=make_date(_year,1,1) AND mes_referencia<make_date(_year+1,1,1) GROUP BY 1),
g AS(SELECT mes_referencia,SUM(valor) AS total FROM gastos WHERE mes_referencia>=make_date(_year,1,1) AND mes_referencia<make_date(_year+1,1,1) GROUP BY 1),
v AS(SELECT date_trunc('month',data_vencimento)::date AS mes,SUM(valor_previsto) AS total FROM carro_parcelas WHERE data_vencimento>=make_date(_year,1,1) AND data_vencimento<make_date(_year+1,1,1) GROUP BY 1),
r AS(SELECT mes_referencia,SUM(valor) FILTER(WHERE status='recebido') AS recebido,SUM(valor) FILTER(WHERE status='a_receber') AS a_receber FROM recebiveis WHERE mes_referencia>=make_date(_year,1,1) AND mes_referencia<make_date(_year+1,1,1) GROUP BY 1)
SELECT m.mes,COALESCE(c.total,0),COALESCE(cp.total,0),COALESCE(g.total,0),COALESCE(v.total,0),COALESCE(r.recebido,0),COALESCE(r.a_receber,0) FROM months m LEFT JOIN c ON c.mes_referencia=m.mes LEFT JOIN cp ON cp.mes_referencia=m.mes LEFT JOIN g ON g.mes_referencia=m.mes LEFT JOIN v ON v.mes=m.mes LEFT JOIN r ON r.mes_referencia=m.mes ORDER BY m.mes; $$;
REVOKE ALL ON FUNCTION public.finance_year_summary(integer,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.finance_year_summary(integer,uuid) TO authenticated,service_role;

CREATE FUNCTION public.edit_finance_series(_table text,_id uuid,_future boolean,_payload jsonb) RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ DECLARE source_month date; source_series uuid; changed integer; BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre novamente'; END IF;
IF _table NOT IN ('gastos','recebiveis') OR length(trim(_payload->>'descricao')) NOT BETWEEN 1 AND 500 OR (_payload->>'valor')::numeric<=0 THEN RAISE EXCEPTION 'Dados inválidos'; END IF;
IF _table='gastos' THEN
SELECT mes_referencia,recorrencia_id INTO source_month,source_series FROM gastos WHERE id=_id FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Gasto indisponível'; END IF;
UPDATE gastos SET descricao=trim(_payload->>'descricao'),valor=(_payload->>'valor')::numeric,categoria_id=NULLIF(_payload->>'categoria_id','')::uuid,forma_pagamento=(_payload->>'forma_pagamento')::payment_method,responsavel_id=NULLIF(_payload->>'responsavel_id','')::uuid,observacao=NULLIF(_payload->>'observacao',''),data_gasto=CASE WHEN id=_id THEN (_payload->>'data_gasto')::date ELSE data_gasto END,mes_referencia=CASE WHEN id=_id THEN (_payload->>'mes_referencia')::date ELSE mes_referencia END WHERE id=_id OR (_future AND source_series IS NOT NULL AND recorrencia_id=source_series AND mes_referencia>source_month);
ELSE
SELECT mes_referencia,recorrencia_id INTO source_month,source_series FROM recebiveis WHERE id=_id FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Receita indisponível'; END IF;
UPDATE recebiveis SET descricao=trim(_payload->>'descricao'),valor=(_payload->>'valor')::numeric,observacao=NULLIF(_payload->>'observacao',''),data_prevista=CASE WHEN id=_id THEN (_payload->>'data_prevista')::date ELSE data_prevista END,mes_referencia=CASE WHEN id=_id THEN (_payload->>'mes_referencia')::date ELSE mes_referencia END,status=CASE WHEN id=_id THEN (_payload->>'status')::receivable_status ELSE status END,data_recebimento=CASE WHEN id=_id THEN NULLIF(_payload->>'data_recebimento','')::date ELSE data_recebimento END WHERE id=_id OR (_future AND source_series IS NOT NULL AND recorrencia_id=source_series AND mes_referencia>source_month AND status='a_receber');
END IF;
GET DIAGNOSTICS changed=ROW_COUNT;
IF changed=0 THEN RAISE EXCEPTION 'Nenhuma alteração autorizada'; END IF; RETURN changed; END; $$;
REVOKE ALL ON FUNCTION public.edit_finance_series(text,uuid,boolean,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.edit_finance_series(text,uuid,boolean,jsonb) TO authenticated,service_role;