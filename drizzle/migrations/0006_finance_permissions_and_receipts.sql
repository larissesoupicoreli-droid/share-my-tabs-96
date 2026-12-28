CREATE TABLE public.finance_area_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  area text NOT NULL CHECK (area IN ('gastos', 'carro')),
  granted_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, area)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_area_permissions TO authenticated;
GRANT ALL ON public.finance_area_permissions TO service_role;
ALTER TABLE public.finance_area_permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY finance_area_permissions_read ON public.finance_area_permissions
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY finance_area_permissions_insert ON public.finance_area_permissions
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY finance_area_permissions_update ON public.finance_area_permissions
  FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY finance_area_permissions_delete ON public.finance_area_permissions
  FOR DELETE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE INDEX finance_area_permissions_user_area_idx ON public.finance_area_permissions (user_id, area);

INSERT INTO public.finance_area_permissions (user_id, area)
SELECT p.id, a.area
FROM public.profiles p
CROSS JOIN (VALUES ('gastos'), ('carro')) AS a(area)
WHERE p.nome ILIKE 'larisse%'
ON CONFLICT (user_id, area) DO NOTHING;

CREATE TABLE public.financeiro_anexos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL CHECK (entity_type IN ('compra', 'gasto', 'recebivel', 'carro_parcela')),
  entity_id uuid NOT NULL,
  file_path text NOT NULL UNIQUE,
  file_name text NOT NULL CHECK (char_length(file_name) BETWEEN 1 AND 255),
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financeiro_anexos TO authenticated;
GRANT ALL ON public.financeiro_anexos TO service_role;
ALTER TABLE public.financeiro_anexos ENABLE ROW LEVEL SECURITY;
CREATE POLICY financeiro_anexos_read ON public.financeiro_anexos
  FOR SELECT TO authenticated
  USING (created_by = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY financeiro_anexos_insert ON public.financeiro_anexos
  FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()));
CREATE POLICY financeiro_anexos_update ON public.financeiro_anexos
  FOR UPDATE TO authenticated
  USING (created_by = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (created_by = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY financeiro_anexos_delete ON public.financeiro_anexos
  FOR DELETE TO authenticated
  USING (created_by = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE INDEX financeiro_anexos_entity_idx ON public.financeiro_anexos (entity_type, entity_id);
CREATE INDEX financeiro_anexos_owner_idx ON public.financeiro_anexos (created_by, created_at DESC);

CREATE POLICY comprovantes_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'comprovantes'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    )
  );
CREATE POLICY comprovantes_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'comprovantes'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );
CREATE POLICY comprovantes_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'comprovantes'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    )
  )
  WITH CHECK (
    bucket_id = 'comprovantes'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    )
  );
CREATE POLICY comprovantes_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'comprovantes'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    )
  );