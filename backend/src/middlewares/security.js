import {
  isPublicRoute,
  verifyToken,
  requireAdmin,
  requirePermiso
} from './auth.js';

const PERMISSION_ROUTES = [
  { pattern: /^\/api\/(?:configuracion-listas|opciones-listas)(?:\/|$)/, allowAuthenticated: true },
    {
    pattern: /^\/api\/notificaciones(?:\/|$)/,
    allowAuthenticated: true
  },
  {
    pattern: /^\/api\/usuarios(?:\/|$)/,
    modules: ['usuarios']
  },
  { pattern: /^\/api\/maestro-pulseras(?:\/|$)/, modules: ['personal'] },
  {
    pattern: /^\/api\/personal(?:\/|$)/,
    modules: ['personal']
  },
  {
    pattern: /^\/api\/maestro(?:\/|$)/,
    modules: ['flota']
  },
  {
    pattern: /^\/vehiculos(?:\/|$)/,
    modules: ['flota']
  },
  {
    pattern: /^\/inspecciones(?:\/|$)/,
    modules: ['dashboard']
  },
  {
    pattern: /^\/api\/incidentes(?:\/|$)/,
    modules: ['tickets']
  },
  {
    pattern: /^\/api\/incidentes_soporte(?:\/|$)/,
    modules: ['tickets']
  },
  {
    pattern: /^\/mantenimientos(?:\/|$)/,
    modules: ['mantenimiento']
  },
  {
    pattern: /^\/api\/entregas(?:\/|$)/,
    modules: ['entregas', 'devoluciones']
  },
  {
    pattern: /^\/entregas(?:\/|$)/,
    modules: ['entregas', 'devoluciones']
  },
  {
    pattern: /^\/api\/reportes(?:\/|$)/,
    modules: ['reportes']
  },
  {
    pattern: /^\/reportes(?:\/|$)/,
    modules: ['reportes']
  },
  {
    pattern: /^\/stats(?:\/|$)/,
    modules: ['resumen']
  },
  {
    // TI-PR-01. Mismo modulo de permiso que /mantenimientos: es el mismo
    // dominio de negocio y ya existe en los permisos de usuario.
    pattern: /^\/api\/programas-mantenimiento(?:\/|$)/,
    modules: ['mantenimiento']
  },
  {
  pattern: /^\/api\/seguridad-patrimonial(?:\/|$)/,
  modules: ['seguridad']
},
];

export const authenticateRequest = (
  req,
  res,
  next
) => {
  if (
    req.method === 'OPTIONS' ||
    isPublicRoute(req)
  ) {
    return next();
  }

  return verifyToken(req, res, next);
};

export const authorizeRequest = (
  req,
  res,
  next
) => {
  if (isPublicRoute(req)) {
    return next();
  }

  if (/^\/api\/programas-mantenimiento\/oficina(?:\/|$)/.test(req.path) &&
      !['admin', 'administrador', 'ti', 'gerencia'].includes(String(req.user?.rol || '').trim().toLowerCase())) {
    return res.status(403).json({ error: 'Acceso reservado a TI, administración y gerencia' });
  }

  if (String(req.user?.rol || '').trim().toLowerCase() === 'seguridad' &&
      !/^\/api\/(?:seguridad-patrimonial|configuracion-listas\/seguridad|opciones-listas\/seguridad)(?:\/|$)/.test(req.path)) {
    return res.status(403).json({ error: 'Este rol solo accede a Seguridad Patrimonial' });
  }

  // Gerencia es exclusivamente de consulta, incluso en rutas que admiten cualquier
  // usuario autenticado. OPTIONS queda disponible para el preflight del navegador.
  const esGerencia = String(req.user?.rol || '').trim().toLowerCase() === 'gerencia';
  if (esGerencia && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return res.status(403).json({ error: 'Gerencia solo tiene acceso de consulta' });
  }

  const rule = PERMISSION_ROUTES.find(
    ({ pattern }) => pattern.test(req.path)
  );

  if (!rule) {
  return res.status(404).json({
    error: 'Ruta no encontrada'
  });
}

  // El supervisor consulta el historial general de mantenimiento sin editarlo.
  // Permite detalle, checklist y fotografías de OT; bloquea auditoría y escrituras.
  if (
    String(req.user?.rol || '').trim().toLowerCase() === 'supervisor' &&
    rule.modules?.includes('mantenimiento') &&
    !(req.method === 'GET' &&
      (/^\/api\/programas-mantenimiento\/historial-supervisor\/?$/.test(req.path) ||
       /^\/api\/programas-mantenimiento\/[1-9]\d*\/programacion\/[1-9]\d*\/ordenes-trabajo\/[1-9]\d*(?:\/checklist|\/evidencias(?:\/[1-9]\d*\/imagen)?)?\/?$/.test(req.path)))
  ) {
    return res.status(403).json({
      error: 'Solo puedes consultar el historial de mantenimientos'
    });
  }

  if (rule.adminOnly) {
    return requireAdmin(req, res, next);
  }
  if(rule.allowAuthenticated){
    return next();
  }

  if (req.method === 'POST' && /^\/api\/incidentes\/solicitudes-descarga-videos\/?$/i.test(req.path)) {
    return requirePermiso('tickets', 'crearVideos')(req, res, next);
  }

  const esCreacionTicket =
    req.method === 'POST' &&
    /^\/api\/(?:incidentes_soporte|incidentes\/pulseras)\/?$/i.test(req.path);
  const accion = esCreacionTicket
    ? 'crear'
    : (
      req.method === 'GET' ||
      req.method === 'HEAD'
        ? 'ver'
        : 'editar'
    );

  return requirePermiso(
    rule.modules,
    accion
  )(req, res, next);
};
