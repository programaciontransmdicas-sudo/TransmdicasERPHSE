import { fileTypeFromBuffer } from 'file-type';
import { pool } from '../../config/database.js';
import { logAction } from '../../services/auditService.js';
import { uploadToCloudinary, deleteFromCloudinary } from '../../services/cloudinaryService.js';

const fallo = (mensaje, status = 400) => Object.assign(new Error(mensaje), { status });

export async function rechazarSolicitudVideo({ id, req }) {
  const motivo = typeof req.body?.motivo_rechazo === 'string' ? req.body.motivo_rechazo.trim() : '';
  if (!motivo || motivo.length > 4000) throw fallo('Indica el motivo del rechazo (máximo 4000 caracteres).');
  const archivo = req.file;
  if (!Buffer.isBuffer(archivo?.buffer) || !archivo.buffer.length) throw fallo('Adjunta una fotografía como evidencia del rechazo.');
  if (archivo.buffer.length > 5 * 1024 * 1024) throw fallo('La fotografía debe pesar como máximo 5 MB.');
  const formato = await fileTypeFromBuffer(archivo.buffer).catch(() => null);
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(formato?.mime)) throw fallo('Adjunta una fotografía JPEG, PNG o WebP válida.');

  const url = await uploadToCloudinary(archivo.buffer, 'solicitudes_videos/rechazos', 'image');
  let client, confirmando = false, anterior;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT * FROM public.solicitudes_descarga_videos WHERE id=$1 FOR UPDATE', [id]);
    anterior = rows[0];
    if (!anterior) throw fallo('Solicitud no encontrada.', 404);
    if (anterior.estado === 'Rechazada' && anterior.motivo_rechazo && anterior.evidencia_rechazo_url) {
      throw fallo('Esta solicitud ya fue rechazada. Actualiza el listado.', 409);
    }
    const actualizado = await client.query(`UPDATE public.solicitudes_descarga_videos
      SET estado='Rechazada', motivo_rechazo=$2, evidencia_rechazo_url=$3,
          rechazado_por=$4, fecha_rechazo=CURRENT_TIMESTAMP
      WHERE id=$1 RETURNING *`, [id, motivo, url, req.user.id]);
    await logAction(req.user.id, `Rechazó solicitud de descarga de videos #${id}`, 'solicitudes_descarga_videos', req, anterior, actualizado.rows[0], { client });
    confirmando = true;
    await client.query('COMMIT');
    return { solicitud: actualizado.rows[0], evidenciaAnterior: anterior.evidencia_rechazo_url || null };
  } catch (error) {
    try { if (client) await client.query('ROLLBACK'); } catch { /* conservar el error original */ }
    // Si se pierde la respuesta de COMMIT no se borra un archivo que podría estar en uso.
    if (!confirmando) await deleteFromCloudinary(url).catch(() => {});
    throw error;
  } finally { if (client) client.release(); }
}
