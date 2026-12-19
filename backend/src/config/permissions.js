export const ROLE_MODULES = [
  'resumen',
  'flota',
  'personal',
  'dashboard',
  'tickets',
  'entregas',
  'devoluciones',
  'mantenimiento',
  'reportes',
  'usuarios',
  'seguridad'
];

export const ROLE_PERMISSIONS = {
  seguridad: {
    ...Object.fromEntries(ROLE_MODULES.map(modulo => [modulo, { ver: false, editar: false }])),
    seguridad: { ver: true, editar: true }
  },
  admin: {
    ...Object.fromEntries(
      ROLE_MODULES.map(modulo => [
        modulo,
        {
          ver: true,
          editar: true
        }
      ])
    ),

    tickets: {
      ver: true,
      editar: true,
      crear: true,
      crearVideos: true,
      gestionar: true
    }
  },

  gerencia: {
    ...Object.fromEntries(ROLE_MODULES.map(modulo => [modulo, { ver: true, editar: false }])),
    tickets: { ver: true, editar: false, crear: false, gestionar: false }
  },

  supervisor: {
    resumen: {
      ver: true,
      editar: false
    },

    flota: {
      ver: true,
      editar: false
    },

    personal: {
      ver: false,
      editar: false
    },

    dashboard: {
      ver: true,
      editar: true
    },

    tickets: {
      ver: true,
      editar: false,
      crear: true,
      crearVideos: true,
      gestionar: false
    },

    entregas: {
      ver: true,
      editar: true
    },

    devoluciones: {
      ver: false,
      editar: false
    },

    mantenimiento: {
      ver: true,
      editar: false
    },

    reportes: {
      ver: false,
      editar: false
    },

    usuarios: {
      ver: false,
      editar: false
    }
  },

  ti: {
    resumen: {
      ver: true,
      editar: false
    },

    flota: {
      ver: true,
      editar: true
    },

    personal: {
      ver: true,
      editar: true
    },

    dashboard: {
      ver: true,
      editar: true
    },

    tickets: {
      ver: true,
      editar: true,
      crear: false,
      gestionar: true
    },

    entregas: {
      ver: true,
      editar: true
    },

    devoluciones: {
      ver: true,
      editar: true
    },

    mantenimiento: {
      ver: true,
      editar: true
    },

    reportes: {
      ver: false,
      editar: false
    },

    usuarios: {
      ver: false,
      editar: false
    }
  }
};

export const obtenerPermisosUsuario = (rol, usuario) => {
  const permisos = ROLE_PERMISSIONS[rol];

  if (rol === 'ti' && usuario.puede_crear_solicitudes_video === true) {
    return {
      ...permisos,
      tickets: { ...permisos.tickets, crearVideos: true }
    };
  }

  return permisos;
};
