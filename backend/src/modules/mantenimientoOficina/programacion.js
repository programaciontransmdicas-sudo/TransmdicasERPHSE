// TI-PR-02: proyección por jueves; no confirma ejecución ni altera el inventario.
const prioritarios = new Set(['ALTA', 'ALTO', 'GRAVE']);
const permitidas = new Set(['ALTA', 'ALTO', 'GRAVE', 'MEDIA', 'BAJA']);
const DAY = 86400000;

export function fechaValida(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const ms = Date.parse(`${texto}T00:00:00.000Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === texto;
}

export function proyectarPrograma(equipos, inicio) {
  if (!fechaValida(inicio) || new Date(`${inicio}T00:00:00Z`).getUTCDay() !== 4) {
    throw new Error('La fecha de inicio debe ser un jueves válido');
  }
  if (!Array.isArray(equipos)) throw new Error('La lista de equipos no es válida');
  const vistos = new Set();
  const pendientes = [];
  for (const equipo of equipos) {
    const codigo = String(equipo.codigo || '').trim().toUpperCase();
    const prioridad = String(equipo.criticidad || '').trim().toUpperCase();
    if (!codigo || vistos.has(codigo)) throw new Error(`Código vacío o duplicado: ${codigo}`);
    if (!permitidas.has(prioridad)) throw new Error(`Criticidad inválida para ${codigo}`);
    vistos.add(codigo);
    if (!equipo.ejecutado) pendientes.push({ ...equipo, codigo, criticidad: prioridad });
  }
  // El orden del Excel se conserva dentro de cada etapa.
  const altas = pendientes.filter(e => prioritarios.has(e.criticidad));
  const normales = pendientes.filter(e => !prioritarios.has(e.criticidad));
  const base = Date.parse(`${inicio}T00:00:00Z`);
  return [...altas, ...normales].map((equipo, indice) => {
    const semana = indice < altas.length ? indice : altas.length + Math.floor((indice - altas.length) / 2);
    return { ...equipo, fecha_propuesta: new Date(base + semana * 7 * DAY).toISOString().slice(0, 10), proyectada: true };
  });
}
