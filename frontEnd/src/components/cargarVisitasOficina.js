// No se publica una lista parcial si falla una de las páginas.
export async function cargarVisitasOficina(solicitar) {
  const visitas = [];
  let cursor = null;
  do {
    const data = await solicitar(`/programa${cursor ? `?despues=${encodeURIComponent(cursor)}` : ''}`);
    if (!Array.isArray(data.visitas)) throw new Error('La respuesta del programa no es válida.');
    visitas.push(...data.visitas);
    if (data.siguiente && (!/^\d+$/.test(data.siguiente) || (cursor && BigInt(data.siguiente) <= BigInt(cursor)))) {
      throw new Error('No se pudo completar la carga del programa.');
    }
    cursor = data.siguiente;
  } while (cursor);
  return visitas.sort((a, b) => a.ciclo - b.ciclo || String(a.fecha_programada || '').localeCompare(String(b.fecha_programada || '')) || (BigInt(a.visita_id) < BigInt(b.visita_id) ? -1 : BigInt(a.visita_id) > BigInt(b.visita_id) ? 1 : 0));
}
