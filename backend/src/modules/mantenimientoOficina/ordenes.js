import { fechaValida } from './programacion.js';
import { crearSiguienteVisita } from './ciclo.js';

import secciones from './actividades.json' with { type: 'json' };
const actividades = secciones.flatMap(seccion => seccion.actividades);

export class ErrorOficina extends Error {
  constructor(mensaje, status = 400) { super(mensaje); this.status = status; }
}
const idValido = v => Number.isSafeInteger(Number(v)) && Number(v) > 0;
const texto = (valor, max) => typeof valor === 'string' && valor.length <= max ? valor.trim() : null;

export async function transaccion(pool, funcion) {
  const c = await pool.connect();
  try { await c.query('BEGIN'); const valor = await funcion(c); await c.query('COMMIT'); return valor; }
  catch (error) { try { await c.query('ROLLBACK'); } catch {} throw error; }
  finally { c.release(); }
}

export async function abrirOrden(pool, visitaId, usuarioId) {
  if (!idValido(visitaId) || !idValido(usuarioId)) throw new ErrorOficina('Identificación inválida');
  return transaccion(pool, async c => {
    const v = (await c.query(`SELECT v.*, e.criticidad, e.requiere_revision FROM ti_oficina_visita v JOIN ti_oficina_equipo e ON e.id=v.equipo_id WHERE v.id=$1 FOR UPDATE OF v`, [visitaId])).rows[0];
    if (!v) throw new ErrorOficina('Visita no encontrada',404);
    if (!['PROGRAMADO','REPROGRAMADO'].includes(v.estado)) throw new ErrorOficina('La visita no admite una orden',409);
    if (v.requiere_revision) throw new ErrorOficina('El equipo requiere revisión antes de abrir una orden',409);
    const existente = (await c.query(`SELECT * FROM ti_oficina_orden WHERE visita_id=$1 AND estado <> 'ANULADA'`, [visitaId])).rows[0];
    if (existente) return existente;
    if (v.ciclo > 1) {
      const iniciales=(await c.query(`SELECT count(*)::int AS cantidad FROM ti_oficina_visita WHERE ciclo=1 AND estado IN ('PROGRAMADO','REPROGRAMADO')`)).rows[0].cantidad;
      if (iniciales) throw new ErrorOficina('Primero deben terminarse los mantenimientos del primer ciclo',409);
    }
    if (v.ciclo === 1 && !['ALTA','ALTO','GRAVE'].includes(v.criticidad)) {
      const pendientes = (await c.query(`SELECT count(*)::int AS cantidad FROM ti_oficina_visita v JOIN ti_oficina_equipo e ON e.id=v.equipo_id WHERE e.activo AND v.ciclo=1 AND e.criticidad IN ('ALTA','ALTO','GRAVE') AND v.estado IN ('PROGRAMADO','REPROGRAMADO')`)).rows[0].cantidad;
      if (pendientes) throw new ErrorOficina('Primero deben finalizarse los mantenimientos de criticidad alta o grave',409);
    }
    const orden = (await c.query(`INSERT INTO ti_oficina_orden (visita_id,creado_por) VALUES ($1,$2) RETURNING *`,[visitaId,usuarioId])).rows[0];
    await c.query(`INSERT INTO ti_oficina_auditoria (visita_id,orden_id,usuario_id,accion) VALUES ($1,$2,$3,'ABRIR_ORDEN')`,[visitaId,orden.id,usuarioId]);
    return orden;
  });
}

export async function guardarOrden(pool, ordenId, usuarioId, datos, cerrar = false) {
  if (!idValido(ordenId) || !idValido(usuarioId) || !datos || typeof datos !== 'object') throw new ErrorOficina('Datos inválidos');
  const diagnostico=texto(datos.diagnostico,5000), observaciones=texto(datos.observaciones,5000);
  if (diagnostico === null || observaciones === null) throw new ErrorOficina('Revisa los campos de texto');
  if (!Number.isInteger(datos.revision) || datos.revision < 1) throw new ErrorOficina('La revisión de la orden es obligatoria');
  const fecha=datos.fecha_ejecucion || null;
  if (fecha && !fechaValida(fecha)) throw new ErrorOficina('Fecha de ejecución inválida');
  const minutos=datos.duracion_minutos == null || datos.duracion_minutos === '' ? null : Number(datos.duracion_minutos);
  if (minutos !== null && (!Number.isInteger(minutos) || minutos < 1 || minutos > 1440)) throw new ErrorOficina('La duración debe estar entre 1 y 1440 minutos');
  const checklist=datos.checklist;
  if (!checklist || Array.isArray(checklist) || typeof checklist !== 'object' || Object.keys(checklist).length > 100 || JSON.stringify(checklist).length > 64000) throw new ErrorOficina('Checklist inválido');
  const estados = ['', 'Realizado', 'Con observación', 'No aplica', 'Conforme'];
  for (const [campo, valor] of Object.entries(checklist)) {
    if (campo === '__hallazgos_adicionales') {
      if (typeof valor !== 'string' || valor.length > 5000) throw new ErrorOficina('Revisa los hallazgos adicionales');
    } else if (campo === '__hay_hallazgos') {
      if (!['SI','NO',''].includes(valor)) throw new ErrorOficina('Indica si se encontraron hallazgos adicionales');
    } else if (typeof valor === 'string') {
      if (!estados.includes(valor)) throw new ErrorOficina('Checklist inválido');
    } else if (!valor || Array.isArray(valor) || typeof valor !== 'object' || !estados.includes(valor.estado) || typeof valor.nota !== 'string' || valor.nota.length > 1500 || Object.keys(valor).some(k => !['estado','nota'].includes(k))) {
      throw new ErrorOficina('Checklist inválido');
    }
  }
  if (cerrar && (!fecha || !observaciones)) throw new ErrorOficina('Para cerrar, registra fecha y trabajo realizado');
  if (cerrar && actividades.some(campo => !['Realizado','Con observación','No aplica'].includes(checklist[campo]?.estado))) throw new ErrorOficina('Para cerrar, completa el resultado de todas las actividades');
  if (cerrar && actividades.some(campo => ['Con observación','No aplica'].includes(checklist[campo]?.estado) && !checklist[campo].nota.trim())) throw new ErrorOficina('Describe las observaciones y explica las actividades que no aplican');
  // Las OT previas no tenían el selector; si ya contienen una descripción, equivale a Sí.
  const hayHallazgos=checklist.__hay_hallazgos || (checklist.__hallazgos_adicionales?.trim() ? 'SI' : '');
  if (cerrar && !['SI','NO'].includes(hayHallazgos)) throw new ErrorOficina('Indica si se encontraron hallazgos adicionales');
  if (cerrar && hayHallazgos==='SI' && !checklist.__hallazgos_adicionales?.trim()) throw new ErrorOficina('Describe los hallazgos adicionales');
  const checklistGuardar={...checklist};
  if (checklist.__hay_hallazgos==='NO') checklistGuardar.__hallazgos_adicionales='';
  return transaccion(pool, async c => {
    if (cerrar) await c.query("SELECT pg_advisory_xact_lock(hashtext('ti-pr-02-reprogramacion'))");
    const actual=(await c.query('SELECT * FROM ti_oficina_orden WHERE id=$1 FOR UPDATE',[ordenId])).rows[0];
    if (!actual) throw new ErrorOficina('Orden no encontrada',404);
    if (actual.estado !== 'ABIERTA') throw new ErrorOficina('La orden ya no está abierta',409);
    if (actual.revision !== datos.revision) throw new ErrorOficina('La orden cambió; actualiza antes de guardar',409);
    if (cerrar && hayHallazgos==='SI') {
      const fotos=(await c.query('SELECT count(*)::int AS cantidad FROM ti_oficina_evidencia WHERE orden_id=$1 AND retirada_en IS NULL',[ordenId])).rows[0].cantidad;
      if (!fotos) throw new ErrorOficina('Adjunta al menos una fotografía de los hallazgos adicionales antes de cerrar');
    }
    let identidad=null;
    if (cerrar) {
      const {identidadUsuario}=await import('./identidad.js');
      identidad=await identidadUsuario(c,usuarioId);
      if (!identidad.disponible) throw new ErrorOficina(identidad.mensaje,409);
    }
    const orden=(await c.query(`UPDATE ti_oficina_orden SET tecnico=COALESCE($2,tecnico), fecha_ejecucion=$3, duracion_minutos=$4, diagnostico=$5, observaciones=$6, checklist=$7::jsonb, estado=$8, cerrado_por=$9, cerrado_en=CASE WHEN $8='CERRADA' THEN now() ELSE NULL END, actualizado_en=now(), revision=revision+1, tecnico_persona_id=COALESCE($10,tecnico_persona_id), tecnico_dni=COALESCE($11,tecnico_dni) WHERE id=$1 RETURNING *`,[ordenId,identidad?.nombre||null,fecha,minutos,diagnostico,observaciones,JSON.stringify(checklistGuardar),cerrar?'CERRADA':'ABIERTA',cerrar?usuarioId:null,identidad?.persona_id||null,identidad?.dni||null])).rows[0];
    if (cerrar) {
      const visita=(await c.query(`UPDATE ti_oficina_visita SET estado='EJECUTADO', actualizado_en=now() WHERE id=$1 RETURNING id,equipo_id,ciclo`,[actual.visita_id])).rows[0];
      const siguiente=await crearSiguienteVisita(c,visita,usuarioId);
      orden.siguiente_visita=siguiente;
    }
    await c.query(`INSERT INTO ti_oficina_auditoria (visita_id,orden_id,usuario_id,accion) VALUES ($1,$2,$3,$4)`,[actual.visita_id,ordenId,usuarioId,cerrar?'CERRAR_ORDEN':'GUARDAR_ORDEN']);
    return orden;
  });
}

export async function reprogramarVisita(pool, visitaId, usuarioId, datos) {
  const fecha = datos?.fecha, motivo = texto(datos?.motivo, 1000), revision = datos?.revision;
  if (!idValido(visitaId) || !idValido(usuarioId) || !fechaValida(fecha) || new Date(`${fecha}T00:00:00Z`).getUTCDay() !== 4 || !motivo || !Number.isInteger(revision) || revision < 1) throw new ErrorOficina('Indica un jueves válido, motivo y revisión');
  return transaccion(pool, async c => {
    // Serializa las reprogramaciones para evitar sobrecargar un jueves por concurrencia.
    await c.query("SELECT pg_advisory_xact_lock(hashtext('ti-pr-02-reprogramacion'))");
    const v=(await c.query(`SELECT v.*, CASE WHEN v.ciclo>1 THEN 'ATENDIDO' ELSE e.criticidad END AS criticidad FROM ti_oficina_visita v JOIN ti_oficina_equipo e ON e.id=v.equipo_id WHERE v.id=$1 FOR UPDATE OF v`,[visitaId])).rows[0];
    if (!v) throw new ErrorOficina('Visita no encontrada',404);
    if (!['PROGRAMADO','REPROGRAMADO'].includes(v.estado)) throw new ErrorOficina('Solo pueden reprogramarse visitas pendientes',409);
    if (v.revision !== revision) throw new ErrorOficina('La visita cambió; actualiza antes de reprogramar',409);
    const abierta=(await c.query("SELECT id FROM ti_oficina_orden WHERE visita_id=$1 AND estado='ABIERTA'",[visitaId])).rows[0];
    if (abierta) throw new ErrorOficina('La visita ya tiene una orden abierta; no puede reprogramarse desde aquí',409);
    const ocupacion=(await c.query("SELECT count(*)::int AS n, COALESCE(bool_or(v.ciclo=1 AND e.criticidad IN ('ALTA','ALTO','GRAVE')),false) AS tiene_alta FROM ti_oficina_visita v JOIN ti_oficina_equipo e ON e.id=v.equipo_id WHERE v.fecha_programada=$1 AND v.id<>$2 AND v.estado IN ('PROGRAMADO','REPROGRAMADO')",[fecha,visitaId])).rows[0];
    if (ocupacion.n >= 2 || (ocupacion.n > 0 && (ocupacion.tiene_alta || ['ALTA','ALTO','GRAVE'].includes(v.criticidad)))) throw new ErrorOficina('Ese jueves no tiene capacidad disponible para esta visita',409);
    const actualizada=(await c.query("UPDATE ti_oficina_visita SET fecha_programada=$2,estado='REPROGRAMADO',motivo_reprogramacion=$3,actualizado_en=now(),revision=revision+1 WHERE id=$1 RETURNING *",[visitaId,fecha,motivo])).rows[0];
    await c.query("INSERT INTO ti_oficina_auditoria(visita_id,usuario_id,accion,detalles) VALUES ($1,$2,'REPROGRAMAR',jsonb_build_object('anterior',$3::text,'nueva',$4::text,'motivo',$5::text))",[visitaId,usuarioId,v.fecha_programada,fecha,motivo]);
    return actualizada;
  });
}

export async function importarProgramaOriginal(pool, equipos, sha256, usuarioId) {
  if (!idValido(usuarioId) || !/^[a-f0-9]{64}$/.test(sha256) || !Array.isArray(equipos) || !equipos.length || equipos.length > 5000) throw new ErrorOficina('Datos de importación inválidos');
  return transaccion(pool, async c => {
    await c.query("SELECT pg_advisory_xact_lock(hashtext('ti-pr-02-importacion'))");
    const anterior=(await c.query('SELECT cantidad FROM ti_oficina_importacion WHERE sha256=$1',[sha256])).rows[0];
    if(anterior) return {cantidad:anterior.cantidad,ya_importado:true};
    const existentes=(await c.query('SELECT count(*)::int AS cantidad FROM ti_oficina_equipo')).rows[0].cantidad;
    if(existentes) throw new ErrorOficina('Ya existe inventario en TI-PR-02. No se sobrescribirá; revisa el programa antes de importar otro archivo',409);
    for(const e of equipos){
      const r=await c.query(`INSERT INTO ti_oficina_equipo (codigo,nombre_usuario,area,ubicacion,marca,modelo,condicion,criticidad,serie,observacion) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,[e.codigo,e.usuario,e.area,e.ubicacion,e.marca,e.modelo,e.condicion,e.criticidad,e.serie||null,e.observacion]);
      await c.query('INSERT INTO ti_oficina_visita (equipo_id,fecha_original,fecha_programada,creado_por) VALUES ($1,$2,$3,$4)',[r.rows[0].id,e.fecha_original,e.fecha_programada,usuarioId]);
    }
    await c.query('INSERT INTO ti_oficina_importacion(sha256,cantidad,usuario_id) VALUES($1,$2,$3)',[sha256,equipos.length,usuarioId]);
    await c.query("INSERT INTO ti_oficina_auditoria(usuario_id,accion,detalles) VALUES ($1,'IMPORTAR_PROGRAMA',jsonb_build_object('cantidad',$2::int))",[usuarioId,equipos.length]);
    return {cantidad:equipos.length,ya_importado:false};
  });
}
