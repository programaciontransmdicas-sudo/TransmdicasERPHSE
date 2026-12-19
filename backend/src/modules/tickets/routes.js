import {
  Router
} from 'express';
import { rateLimit } from 'express-rate-limit';

import {
  requireAdmin,
  requirePermiso
} from '../../middlewares/auth.js';

import {
  upload,
  receiveTicketEvidence,
  receiveTicketClosureEvidence
} from '../../middlewares/upload.js';

import {
  exportarSoporteExcel,
  opcionesTickets,
  opcionesReportePulseras,
  crearReportePulsera,
  createSupportTicket,
  listarTickets,
  actualizarTicket,
  eliminarTicket,
  opcionesSolicitudDescargaVideos,
  crearSolicitudDescargaVideos,
  listarSolicitudesDescargaVideos,
  cambiarEstadoSolicitudDescargaVideos,
  listarReportesPulseras,
  cambiarEstadoReportePulsera,
  cerrarReportePulseraSinCambio,
  eliminarReportePulsera,
eliminarSolicitudDescargaVideos,
} from './controller.js';

// ==========================================
// /api/incidentes
// ==========================================

const router = Router();

router.post('/reportes/excel', requirePermiso('tickets', 'ver'), exportarSoporteExcel);

router.get(
  '/opciones',
  opcionesTickets
);
// Opciones para reporte de pulseras
router.get(
  '/pulseras/opciones',
  requirePermiso('tickets', 'crear'),
  opcionesReportePulseras
);

// Crear reporte de pulsera
router.post(
  '/pulseras',
  requirePermiso('tickets', 'crear'),
  upload.single('evidencia'),
  crearReportePulsera
);
router.get(
  '/pulseras',
  requirePermiso(
    'tickets',
    'ver'
  ),
  listarReportesPulseras
);

router.post(
  '/pulseras/:id/cerrar-sin-cambio',
  requirePermiso('tickets', 'gestionar'),
  upload.single('evidencia'),
  cerrarReportePulseraSinCambio
);

router.patch(
  '/pulseras/:id/estado',
  requirePermiso(
    'tickets',
    'gestionar'
  ),
  cambiarEstadoReportePulsera
);
// Opciones para solicitudes de descarga de videos
router.get(
  '/solicitudes-descarga-videos/opciones',
  requirePermiso(
    'tickets',
    'crearVideos'
  ),
  opcionesSolicitudDescargaVideos
);

// Crear solicitud de descarga de videos
router.post(
  '/solicitudes-descarga-videos',
  requirePermiso(
    'tickets',
    'crearVideos'
  ),
  crearSolicitudDescargaVideos
);
// Listar solicitudes de descarga
router.get(
  '/solicitudes-descarga-videos',
  requirePermiso(
    'tickets',
    'ver'
  ),
  listarSolicitudesDescargaVideos
);

// Atender o rechazar una solicitud
router.patch(
  '/solicitudes-descarga-videos/:id/estado',
  requirePermiso(
    'tickets',
    'gestionar'
  ),
  upload.single('evidencia'),
  cambiarEstadoSolicitudDescargaVideos
);

router.get(
  '/',
  listarTickets
);

router.put(
  '/:id',
  receiveTicketClosureEvidence,
  actualizarTicket
);
router.delete(
  '/pulseras/:id',
  requireAdmin,
  eliminarReportePulsera
);

router.delete(
  '/solicitudes-descarga-videos/:id',
  requireAdmin,
  eliminarSolicitudDescargaVideos
);
router.delete(
  '/:id',
  requireAdmin,
  eliminarTicket
);

// ==========================================
// /api/incidentes_soporte
// ==========================================

export const protectedTicketCreationRoutes =
  Router();

protectedTicketCreationRoutes.post(
  '/',
  requirePermiso(
    'tickets',
    'crear'
  ),
  receiveTicketEvidence,
  createSupportTicket
);

// ==========================================
// /api/public
// ==========================================

export const publicTicketCreationRoutes =
  Router();

const limitarTicketsPublicos = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes. Inténtelo nuevamente más tarde.' }
});

let cargasPublicasActivas = 0;
const limitarCargasPublicas = (_req, res, next) => {
  if (cargasPublicasActivas >= 2) {
    return res.status(503).json({ error: 'El servicio está ocupado. Inténtelo nuevamente en unos momentos.' });
  }
  cargasPublicasActivas += 1;
  let liberada = false;
  const liberar = () => {
    if (!liberada) { liberada = true; cargasPublicasActivas -= 1; }
  };
  res.once('finish', liberar);
  res.once('close', liberar);
  next();
};

publicTicketCreationRoutes.post(
  '/incidentes-soporte',
  limitarTicketsPublicos,
  limitarCargasPublicas,
  receiveTicketEvidence,
  createSupportTicket
);

export default router;
