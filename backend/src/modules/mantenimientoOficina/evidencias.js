import { createHash } from 'node:crypto';
import { fileTypeFromBuffer } from 'file-type';
import { ErrorOficina } from './ordenes.js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const idValido = x => Number.isSafeInteger(Number(x)) && Number(x) > 0;
const publico = x => ({ id:x.id, orden_id:x.orden_id, formato:x.formato, bytes:x.bytes, creado_en:x.creado_en });

export async function guardarEvidencia(pool, almacenamiento, { ordenId, usuarioId, clave, archivo }) {
  if (!idValido(ordenId) || !idValido(usuarioId) || !uuid.test(clave || '')) throw new ErrorOficina('Identificación o clave de envío inválida');
  if (!Buffer.isBuffer(archivo) || !archivo.length || archivo.length > 10*1024*1024) throw new ErrorOficina('La fotografía debe pesar como máximo 10 MB');
  const tipo = await fileTypeFromBuffer(archivo);
  if (!['image/jpeg','image/png','image/webp'].includes(tipo?.mime)) throw new ErrorOficina('Solo se admiten fotografías JPEG, PNG o WebP');
  const huella=createHash('sha256').update(archivo).digest('hex');
  const igual = e => String(e.orden_id)===String(ordenId) && e.contenido_sha256===huella;
  const previa=(await pool.query('SELECT * FROM ti_oficina_evidencia WHERE clave=$1',[clave])).rows[0];
  if (previa) { if (!igual(previa)) throw new ErrorOficina('La clave ya pertenece a otra fotografía u orden',409);if(previa.retirada_en) throw new ErrorOficina('Esta fotografía fue retirada; selecciona el archivo nuevamente',409);return publico(previa); }
  const orden=(await pool.query('SELECT estado FROM ti_oficina_orden WHERE id=$1',[ordenId])).rows[0];
  if (!orden) throw new ErrorOficina('Orden no encontrada',404);
  if (orden.estado!=='ABIERTA') throw new ErrorOficina('Solo se pueden adjuntar fotografías a una orden abierta',409);
  const subida=await almacenamiento.subir(archivo); let cliente, commitIniciado=false, conservar=false;
  try {
    cliente=await pool.connect(); await cliente.query('BEGIN');
    await cliente.query('SELECT pg_advisory_xact_lock(hashtext($1))',[clave]);
    const existente=(await cliente.query('SELECT * FROM ti_oficina_evidencia WHERE clave=$1',[clave])).rows[0];
    let resultado;
    if (existente) {
      if (!igual(existente)) throw new ErrorOficina('La clave ya pertenece a otra fotografía u orden',409);
      if (existente.retirada_en) throw new ErrorOficina('Esta fotografía fue retirada; selecciona el archivo nuevamente',409);
      resultado=existente;
    } else {
      const actual=(await cliente.query('SELECT id,visita_id,estado FROM ti_oficina_orden WHERE id=$1 FOR UPDATE',[ordenId])).rows[0];
      if (!actual) throw new ErrorOficina('Orden no encontrada',404);
      if (actual.estado!=='ABIERTA') throw new ErrorOficina('La orden ya no está abierta',409);
      const cuenta=(await cliente.query('SELECT count(*)::int AS n FROM ti_oficina_evidencia WHERE orden_id=$1 AND retirada_en IS NULL',[ordenId])).rows[0].n;
      if(cuenta>=20) throw new ErrorOficina('La orden admite hasta 20 fotografías',409);
      resultado=(await cliente.query(`INSERT INTO ti_oficina_evidencia(orden_id,clave,public_id,contenido_sha256,formato,bytes,creado_por) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,[ordenId,clave,subida.public_id,huella,subida.formato,subida.bytes,usuarioId])).rows[0];
      await cliente.query("INSERT INTO ti_oficina_auditoria(visita_id,orden_id,usuario_id,accion,detalles) VALUES ($1,$2,$3,'AGREGAR_EVIDENCIA',jsonb_build_object('evidencia_id',$4::bigint))",[actual.visita_id,ordenId,usuarioId,resultado.id]);
      conservar=true;
    }
    commitIniciado=true; await cliente.query('COMMIT');
    if (!conservar) await almacenamiento.destruir(subida.public_id).catch(()=>{});
    return publico(resultado);
  } catch(error) {
    if(cliente) await cliente.query('ROLLBACK').catch(()=>{});
    // Si la confirmación se pierde, la fila podría existir: no borrar la evidencia asociada.
    if(!commitIniciado || !conservar) await almacenamiento.destruir(subida.public_id).catch(()=>{});
    throw error;
  } finally { cliente?.release(); }
}
export async function listarEvidencias(pool, ordenId) {
  if(!idValido(ordenId)) throw new ErrorOficina('Orden inválida');
  const r=await pool.query('SELECT id,orden_id,formato,bytes,creado_en FROM ti_oficina_evidencia WHERE orden_id=$1 AND retirada_en IS NULL ORDER BY id',[ordenId]);
  return r.rows.map(publico);
}
export async function obtenerEvidencia(pool, ordenId, evidenciaId) {
  if(!idValido(ordenId)||!idValido(evidenciaId)) throw new ErrorOficina('Identificación inválida');
  const r=await pool.query('SELECT public_id,formato FROM ti_oficina_evidencia WHERE orden_id=$1 AND id=$2 AND retirada_en IS NULL',[ordenId,evidenciaId]);
  if(!r.rows.length) throw new ErrorOficina('Evidencia no encontrada',404);
  return r.rows[0];
}
export async function retirarEvidencia(pool, ordenId, evidenciaId, usuarioId) {
  if(!idValido(ordenId)||!idValido(evidenciaId)||!idValido(usuarioId)) throw new ErrorOficina('Identificación inválida');
  const c=await pool.connect();
  try {
    await c.query('BEGIN');
    const orden=(await c.query('SELECT id,visita_id,estado FROM ti_oficina_orden WHERE id=$1 FOR UPDATE',[ordenId])).rows[0];
    if(!orden) throw new ErrorOficina('Orden no encontrada',404);
    if(orden.estado!=='ABIERTA') throw new ErrorOficina('La orden ya no está abierta',409);
    const retirada=(await c.query('UPDATE ti_oficina_evidencia SET retirada_en=now(), retirada_por=$3 WHERE orden_id=$1 AND id=$2 AND retirada_en IS NULL RETURNING id',[ordenId,evidenciaId,usuarioId])).rows[0];
    if(!retirada) throw new ErrorOficina('Evidencia no encontrada',404);
    await c.query("INSERT INTO ti_oficina_auditoria(visita_id,orden_id,usuario_id,accion,detalles) VALUES ($1,$2,$3,'RETIRAR_EVIDENCIA',jsonb_build_object('evidencia_id',$4::bigint))",[orden.visita_id,ordenId,usuarioId,evidenciaId]);
    await c.query('COMMIT');
  } catch(error){await c.query('ROLLBACK').catch(()=>{});throw error;} finally {c.release();}
}
