BEGIN;

CREATE TABLE IF NOT EXISTS public.maestro_pulseras_base (
  dni varchar(20) PRIMARY KEY,
  nombre text NOT NULL,
  operacion text,
  modelo text,
  fecha_entrega date,
  fecha_renovacion date,
  estado_inicial text NOT NULL CHECK (estado_inicial IN ('Asignada', 'Devuelta', 'Sin registro')),
  fecha_corte date NOT NULL
);

CREATE TABLE IF NOT EXISTS public.maestro_pulseras_historial_excel (
  fila integer PRIMARY KEY,
  dni varchar(20) NOT NULL REFERENCES public.maestro_pulseras_base(dni),
  fecha date,
  modelo text,
  movimiento text NOT NULL CHECK (movimiento IN ('Entrega', 'Devolución')),
  fuente text NOT NULL,
  revision text
);

CREATE INDEX IF NOT EXISTS maestro_pulseras_historial_dni_idx
  ON public.maestro_pulseras_historial_excel(dni);

COMMIT;
