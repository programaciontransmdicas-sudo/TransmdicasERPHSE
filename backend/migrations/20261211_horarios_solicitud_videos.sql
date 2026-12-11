-- Aplicar antes de desplegar el backend y el frontend.
BEGIN;

CREATE TABLE IF NOT EXISTS public.solicitud_descarga_video_horarios (
  solicitud_id bigint NOT NULL,
  placa varchar(20) NOT NULL,
  fecha_descarga date NOT NULL,
  hora_inicio time without time zone NOT NULL,
  hora_fin time without time zone NOT NULL,
  PRIMARY KEY (solicitud_id, placa, fecha_descarga, hora_inicio, hora_fin),
  FOREIGN KEY (solicitud_id, placa)
    REFERENCES public.solicitud_descarga_video_placas (solicitud_id, placa)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CHECK (hora_fin > hora_inicio)
);

INSERT INTO public.solicitud_descarga_video_horarios (
  solicitud_id, placa, fecha_descarga, hora_inicio, hora_fin
)
SELECT solicitud_id, placa, fecha_descarga, hora_inicio, hora_fin
FROM public.solicitud_descarga_video_placas
ON CONFLICT DO NOTHING;

COMMIT;
