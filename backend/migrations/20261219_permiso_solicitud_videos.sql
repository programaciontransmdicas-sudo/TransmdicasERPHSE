BEGIN;

ALTER TABLE public.usuarios
  ADD COLUMN IF NOT EXISTS puede_crear_solicitudes_video boolean NOT NULL DEFAULT false;

UPDATE public.usuarios
SET puede_crear_solicitudes_video = TRUE
WHERE username = 'kquispe'
  AND LOWER(BTRIM(rol)) = 'ti'
RETURNING id, username;

COMMIT;
