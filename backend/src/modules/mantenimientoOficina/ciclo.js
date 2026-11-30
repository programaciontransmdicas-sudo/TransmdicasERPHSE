import { fechaValida } from './programacion.js';
const DIA=86400000;
// Dos mantenimientos por jueves después del primer ciclo, sin asignar fechas pasadas.
export function fechaSiguiente({ultima, hoy, ocupacion, contieneInicial}) {
  if (!fechaValida(hoy) || (ultima && !fechaValida(ultima))) throw new Error('Fecha de programación inválida');
  if (ultima && ultima >= hoy && !contieneInicial && ocupacion < 2) return ultima;
  const base=Date.parse(`${ultima && ultima>hoy?ultima:hoy}T00:00:00Z`);
  const dias=(4-new Date(base).getUTCDay()+7)%7 || 7;
  return new Date(base+dias*DIA).toISOString().slice(0,10);
}
export async function crearSiguienteVisita(c, visita, usuarioId) {
  const r=await c.query(`SELECT max(fecha_programada)::text AS ultima,
    (now() AT TIME ZONE 'America/Lima')::date::text AS hoy
    FROM ti_oficina_visita WHERE estado <> 'CANCELADO'`);
  const {ultima,hoy}=r.rows[0];
  const slots=ultima ? (await c.query(`SELECT count(*)::int AS ocupacion,
    COALESCE(bool_or(ciclo=1),false) AS contiene_inicial FROM ti_oficina_visita
    WHERE fecha_programada=$1 AND estado <> 'CANCELADO'`,[ultima])).rows[0] : {ocupacion:0,contiene_inicial:false};
  const fecha=fechaSiguiente({ultima,hoy,ocupacion:slots.ocupacion,contieneInicial:slots.contiene_inicial});
  const siguiente=(await c.query(`INSERT INTO ti_oficina_visita(equipo_id,fecha_original,fecha_programada,creado_por,ciclo,origen_visita_id)
    VALUES ($1,$2,$2,$3,$4,$5) RETURNING id,fecha_programada,ciclo`,[visita.equipo_id,fecha,usuarioId,visita.ciclo+1,visita.id])).rows[0];
  await c.query(`INSERT INTO ti_oficina_auditoria(visita_id,usuario_id,accion,detalles)
    VALUES($1,$2,'PROGRAMAR_SIGUIENTE',jsonb_build_object('visita_anterior',$3::bigint,'fecha',$4::text,'ciclo',$5::integer))`,[siguiente.id,usuarioId,visita.id,fecha,siguiente.ciclo]);
  return siguiente;
}
