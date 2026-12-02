import {
  Router
} from 'express';
import { rateLimit } from 'express-rate-limit';

import {
  obtenerStatsPublicos,
  consultarUnidadPublica
} from './controller.js';

const router =
  Router();

// Limita consultas públicas costosas sin afectar las rutas autenticadas.
router.use(rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Demasiadas consultas. Inténtelo nuevamente en un minuto.' }
}));

router.get(
  '/stats',
  obtenerStatsPublicos
);

router.get(
  '/consulta/:placa',
  consultarUnidadPublica
);

export default router;
