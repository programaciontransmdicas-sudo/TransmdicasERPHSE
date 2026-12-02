import { nuevoId, recogerRetorno, devueltos } from '../src/components/seguridad/bienesFormulario.js';
const error = (mensaje, status = 422) => Object.assign(new Error(mensaje), { status });
const fechaISO = valor => new Date(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor) ? `${valor}-05:00` : valor).toISOString();

export function crearGestionEjemplo(filas, detalles, archivos) {
  const envios = new Map();
  function buscarEnvio(clave, firma) {
    const previo = envios.get(clave);
    if (!previo) return null;
    if (previo.firma !== firma) throw error('Este envío ya se procesó con otros datos.', 409);
    return previo.resultado;
  }
  return {
    async crear(tipo, entrada, archivo, clave) {
      const firma = JSON.stringify({ tipo, entrada, nombre: archivo?.name, bytes: archivo?.size, modificado: archivo?.lastModified });
      const previo = buscarEnvio(clave, firma);
      if (previo) return previo;
      if (detalles.has(entrada.id)) throw error('El registro ya existe.', 409);
      const datos = structuredClone(entrada);
      datos.origenRegistro = 'ERP';
      if (tipo === 'terceros') { datos.fecha = fechaISO(`${datos.fechaIngreso}T${datos.horaIngreso}`); datos.estado = 'Registrado'; }
      else {
        if (!archivo) throw error('Adjunta el documento de sustento.');
        datos.fecha = fechaISO(datos.fecha);
        datos.estado = datos.movimiento === 'Salida' && datos.retorna === 'Sí' ? 'Pendiente de retorno' : 'Cerrado';
        datos.retornos = [];
      }
      const adjuntos = [];
      if (archivo) {
        const id = nuevoId(), formato = archivo.name.split('.').pop().toLowerCase();
        const mime = archivo.type || ({ pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' })[formato] || 'application/octet-stream';
        archivos.set(id, new Blob([archivo], { type: mime }));
        adjuntos.push({ id, nombre: archivo.name, mime, recurso: mime.startsWith('image/') ? 'image' : 'raw', formato, bytes: archivo.size });
      }
      const ahora = new Date().toISOString();
      detalles.set(datos.id, { id: datos.id, tipo, base: datos.base, creado_en: ahora, actualizado_en: ahora, revision: 1, datos, archivos: adjuntos });
      filas.push({ id: datos.id, tipo, base: datos.base, creado_en: ahora, actualizado_en: ahora, estado: datos.estado, referencia: datos.numero || '', persona: datos.nombre, documento: datos.dni || '' });
      const resultado = { id: datos.id, revision: 1, repetida: false };
      envios.set(clave, { firma, resultado }); return resultado;
    },
    async cerrar(tipo, id, entrada, clave) {
      const firma = JSON.stringify({ tipo, id, entrada });
      const previo = buscarEnvio(clave, firma);
      if (previo) return previo;
      const registro = detalles.get(id);
      if (!registro || registro.tipo !== tipo) throw error('Registro no encontrado.', 404);
      if (registro.revision !== entrada.revision) throw error('El registro cambió. Actualiza el detalle antes de continuar.', 409);
      const datos = structuredClone(registro.datos);
      if (tipo === 'terceros') {
        if (datos.estado !== 'Registrado') throw error('La salida ya está registrada.', 409);
        if (new Date(fechaISO(entrada.salida)) < new Date(fechaISO(datos.fecha))) throw error('La salida no puede ser anterior al ingreso.');
        Object.assign(datos, { salidaReal: fechaISO(entrada.salida), observacionesCierre: entrada.observaciones, estado: 'Salida registrada' });
      } else {
        if (datos.estado !== 'Pendiente de retorno') throw error('Este movimiento ya está cerrado.', 409);
        const retorno = fechaISO(entrada.retorno);
        if (new Date(retorno) < new Date(fechaISO(datos.fecha)) || (datos.retornos || []).some(r => new Date(retorno) < new Date(fechaISO(r.retorno)))) throw error('El retorno no puede ser anterior al movimiento ni a otro retorno.');
        const seleccion = recogerRetorno(datos, entrada.seleccion);
        const bienes = Object.entries(seleccion).map(([bienId, elegido]) => ({ bienId, descripcion: datos.bienes.find(b => b.id === bienId).descripcion, cantidad: elegido.series ? elegido.series.length : elegido.cantidad, series: elegido.series || [] }));
        datos.retornos = [...(datos.retornos || []), { retorno, recibe: entrada.recibe, documentoRetorno: entrada.documentoRetorno, observaciones: entrada.observaciones, bienes }];
        datos.retorno = retorno;
        datos.estado = datos.bienes.every(b => devueltos(datos, b) >= b.cantidad) ? 'Retornado' : 'Pendiente de retorno';
      }
      const revision = registro.revision + 1;
      detalles.set(id, { ...registro, datos, revision, actualizado_en: new Date().toISOString() });
      Object.assign(filas.find(r => r.id === id), { estado: datos.estado });
      const resultado = { id, revision, repetida: false };
      envios.set(clave, { firma, resultado }); return resultado;
    },
  };
}
