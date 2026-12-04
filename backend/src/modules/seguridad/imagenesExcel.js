import { fallo } from './validaciones.js';

// Las imágenes se recuperan con la misma cuenta privada que utiliza la vista de detalle.
// El límite evita construir libros excesivos o descargar adjuntos sin control.
export async function obtenerMiniaturas(fotos, cloudinary, transporte = fetch) {
  if (!fotos.length) return [];
  const config = cloudinary.config();
  if (!config.cloud_name || !config.api_key || !config.api_secret) {
    throw fallo('Configura en el ERP la misma cuenta de Cloudinary que utiliza TransReport para incluir fotografías.', 503);
  }
  const resultado = new Array(fotos.length);
  let siguiente = 0, totalBytes = 0, detenido = false;
  async function descargar() {
   while (!detenido && siguiente < fotos.length) {
    const indice = siguiente++;
    const foto = fotos[indice];
    const url = cloudinary.url(foto.public_id, {
      resource_type: 'image', type: 'authenticated', sign_url: true, secure: true,
      transformation: [{ width: 320, height: 220, crop: 'pad', background: 'white', quality: 75 }], format: 'jpg',
    });
    let respuesta;
    try {
      respuesta = await transporte(url, { signal: AbortSignal.timeout(20000), redirect: 'error' });
      if (!respuesta.ok || !respuesta.body) throw new Error('No disponible');
      const lector = respuesta.body.getReader();
      const partes = []; let bytes = 0;
      try {
        while (true) {
          const { done, value } = await lector.read();
          if (done) break;
          bytes += value.byteLength;
          if (bytes > 2 * 1024 * 1024) throw new Error('Fotografía demasiado grande');
          partes.push(Buffer.from(value));
        }
      } finally { await lector.cancel().catch(() => {}); }
      const buffer = Buffer.concat(partes);
      if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) throw new Error('Formato de imagen inválido');
      totalBytes += buffer.length;
      if (totalBytes > 20 * 1024 * 1024) throw fallo('Las fotografías superan el tamaño permitido. Reduce el periodo o selecciona una base.', 413);
      resultado[indice] = { ...foto, buffer };
    } catch (error) {
      detenido = true;
      if (error.status === 413) throw error;
      throw fallo('No se pudo obtener una fotografía del reporte. Revisa la conexión y la configuración de Cloudinary, y vuelve a intentar.', 502);
    }
   }
  }
  const tareas = Array.from({ length: Math.min(4, fotos.length) }, () => descargar());
  const finalizadas = await Promise.allSettled(tareas);
  const falloDescarga = finalizadas.find(r => r.status === 'rejected');
  if (falloDescarga) throw falloDescarga.reason;
  return resultado;
}
