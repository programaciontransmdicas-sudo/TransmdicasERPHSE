// Los valores que determinan flujos se mantienen fuera de estas listas.
export const CATALOGOS = Object.freeze({
  seguridad_activos_area: { area: 'seguridad', titulo: 'Activos: área responsable' },
  seguridad_activos_documento: { area: 'seguridad', titulo: 'Activos: documento de sustento' },
  seguridad_terceros_area: { area: 'seguridad', titulo: 'Terceros: área / operación' },
  entregas_condicion: { area: 'ti', titulo: 'Entregas: condición del equipo', protegidos: ['NUEVO'] },
  entregas_tipo_equipo: { area: 'ti', titulo: 'Entregas: tipo de dispositivo', protegidos: ['PULSERA'] },
  soporte_tipo_solicitud: { area: 'ti', titulo: 'Soporte: tipo de solicitud', protegidos: ['Soporte Técnico'] },
  soporte_implemento: { area: 'ti', titulo: 'Soporte: implemento' },
  mantenimiento_motivo_reprogramacion: { area: 'ti', titulo: 'Mantenimiento: motivo de reprogramación' }
});

const rolesLectura = { seguridad: ['admin', 'administrador', 'gerencia', 'seguridad'], ti: ['admin', 'administrador', 'gerencia', 'ti'] };
export function puedeAdministrarCatalogos(rol, area, editar = false) {
  const r = String(rol || '').trim().toLowerCase();
  return Boolean(rolesLectura[area]?.includes(r) && (!editar || r !== 'gerencia'));
}
export function opcionProtegida(catalogo, valor) {
  return Boolean(CATALOGOS[catalogo]?.protegidos?.some(v => v.toLocaleLowerCase('es') === String(valor || '').trim().toLocaleLowerCase('es')));
}
