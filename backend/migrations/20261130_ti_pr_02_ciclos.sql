-- TI-PR-02: vincula cada nueva visita con la anterior y conserva el técnico de cierre.
BEGIN;
ALTER TABLE public.ti_oficina_visita ADD COLUMN IF NOT EXISTS ciclo integer NOT NULL DEFAULT 1 CHECK (ciclo >= 1);
ALTER TABLE public.ti_oficina_visita ADD COLUMN IF NOT EXISTS origen_visita_id bigint REFERENCES public.ti_oficina_visita(id);
CREATE UNIQUE INDEX IF NOT EXISTS ti_oficina_visita_siguiente_unica ON public.ti_oficina_visita(origen_visita_id) WHERE origen_visita_id IS NOT NULL;
ALTER TABLE public.ti_oficina_orden ADD COLUMN IF NOT EXISTS tecnico_persona_id integer REFERENCES public.personal(id);
ALTER TABLE public.ti_oficina_orden ADD COLUMN IF NOT EXISTS tecnico_dni text;
COMMIT;
