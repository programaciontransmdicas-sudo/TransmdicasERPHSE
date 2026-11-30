export function filtrarVisitas(visitas, {busqueda='', criticidad='', ubicacion='', area='', estado=''}) {
  const termino=busqueda.trim().toLocaleLowerCase('es');
  return visitas.filter(v=>`${v.codigo||''} ${v.nombre_usuario||''} ${v.area||''}`.toLocaleLowerCase('es').includes(termino)
    && (!criticidad || v.criticidad===criticidad) && (!ubicacion || v.ubicacion===ubicacion)
    && (!area || v.area===area) && (!estado || v.estado_visita===estado));
}
