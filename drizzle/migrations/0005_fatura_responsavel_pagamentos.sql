CREATE TABLE public.fatura_responsavel_pagamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cartao_id uuid NOT NULL REFERENCES public.cartoes(id) ON DELETE CASCADE,
  mes_referencia date NOT NULL,
  responsavel_key text NOT NULL,
  data_pagamento date NOT NULL DEFAULT CURRENT_DATE,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cartao_id, mes_referencia, responsavel_key)
);
GRANT SELECT, INSERT, DELETE ON public.fatura_responsavel_pagamentos TO authenticated;
GRANT ALL ON public.fatura_responsavel_pagamentos TO service_role;
ALTER TABLE public.fatura_responsavel_pagamentos ENABLE ROW LEVEL SECURITY;
CREATE POLICY frp_read ON public.fatura_responsavel_pagamentos FOR SELECT TO authenticated USING ((SELECT public.can_read_shared_finances()));
CREATE POLICY frp_insert ON public.fatura_responsavel_pagamentos FOR INSERT TO authenticated WITH CHECK ((SELECT public.can_read_shared_finances()) AND created_by = (SELECT auth.uid()));
CREATE POLICY frp_delete ON public.fatura_responsavel_pagamentos FOR DELETE TO authenticated USING ((SELECT public.can_read_shared_finances()));