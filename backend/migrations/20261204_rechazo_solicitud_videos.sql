-- Conserva las solicitudes históricas; los nuevos rechazos exigirán motivo y fotografía en el backend.
BEGIN;
ALTER TABLE public.solicitudes_descarga_videos
  ADD COLUMN IF NOT EXISTS motivo_rechazo text,
  ADD COLUMN IF NOT EXISTS evidencia_rechazo_url text,
  ADD COLUMN IF NOT EXISTS rechazado_por integer,
  ADD COLUMN IF NOT EXISTS fecha_rechazo timestamptz;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.solicitudes_descarga_videos'::regclass AND conname='fk_solicitud_video_rechazado_por') THEN
    ALTER TABLE public.solicitudes_descarga_videos ADD CONSTRAINT fk_solicitud_video_rechazado_por
      FOREIGN KEY (rechazado_por) REFERENCES public.usuarios(id) ON DELETE SET NULL;
  END IF;
END $$;
COMMIT;