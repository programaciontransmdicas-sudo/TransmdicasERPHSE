import { ErrorOficina } from './ordenes.js';

// Solo expone la persona vinculada a la cuenta autenticada.
export async function identidadUsuario(pool, usuarioId) {
  if (!Number.isSafeInteger(Number(usuarioId)) || Number(usuarioId) <= 0) throw new ErrorOficina('Usuario inválido',401);
  const {rows}=await pool.query(`SELECT p.id AS persona_id, p.nombre_completo, p.dni
    FROM usuarios u LEFT JOIN personal p ON p.id=u.persona_id
    WHERE u.id=$1`,[usuarioId]);
  const p=rows[0];
  if (!p) throw new ErrorOficina('Usuario no encontrado',401);
  if (!p.persona_id || !String(p.nombre_completo||'').trim() || !String(p.dni||'').trim()) {
    return {disponible:false, mensaje:'Tu usuario debe estar vinculado a una persona con nombre y DNI en Gestión de usuarios.'};
  }
  return {disponible:true,persona_id:p.persona_id,nombre:String(p.nombre_completo).trim(),dni:String(p.dni).trim()};
}
