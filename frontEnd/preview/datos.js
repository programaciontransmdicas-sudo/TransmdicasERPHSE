import ExcelJS from '../../backend/node_modules/exceljs/dist/exceljs.min.js';
import { CONTROLES } from '../src/components/seguridad/config';
import { crearGestionEjemplo } from './gestion.js';

const bases = ['Peruarbo', 'Moquegua', 'Espinar'];
const nombres = ['Carlos Mendoza', 'José Quispe', 'Luis Flores', 'Ana Torres', 'Miguel Ramos', 'Rosa Huamán', 'Pedro Salas', 'María Cáceres'];
const uuid = n => `${(0xa4120000 + n).toString(16)}-9e20-4b60-8d01-${String(n).padStart(12, '0')}`;
const filas = [];
const detalles = new Map();
const archivosCargados = new Map();
let secuencia = 1;
for (const control of CONTROLES) {
  const cantidad = ({ vehiculos: 36, personal: 48, llaves: 18, relevos: 12, rondas: 21, terceros: 9, activos: 15 })[control.id];
  for (let i = 0; i < cantidad; i++) {
    const id = uuid(secuencia++), base = bases[i % 3], nombre = nombres[i % nombres.length];
    const fecha = `2026-10-${String(30 - (i % 12)).padStart(2, '0')}T${String(17 - (i % 10)).padStart(2, '0')}:20:00.000Z`;
    const placa = `${['V8K', 'B6Z', 'C4H', 'D7A'][i % 4]}${String(100 + i)}`;
    const estado = ({ vehiculos: i % 3 === 0 ? 'En base' : 'Salida registrada', personal: i % 4 === 0 ? 'En instalaciones' : 'Salida registrada', llaves: i % 3 === 0 ? 'Fuera de garita' : 'Devuelta', relevos: 'Registrado', rondas: i % 4 === 0 ? 'Con pendientes' : 'Registrada', terceros: 'Registrado', activos: i % 2 ? 'Sin retorno' : 'Pendiente de retorno' })[control.id];
    const datos = { nombre, fecha, estado, observaciones: 'Registro de ejemplo para revisar la presentación del módulo.' };
    if (control.id === 'vehiculos') Object.assign(datos, { placa, conductor: nombre, dni: `70${String(100000 + i)}`, operacion: 'Transporte de personal', carreta: '', agente: 'Jorge Condori', ingresoRegistrado: true,
      movimientos: [{ id: uuid(5000 + i), tipo: 'INGRESO', fecha, agente: 'Jorge Condori', conductor: nombre, dni: `70${100000 + i}`, kilometraje: 184320 + i, origen: 'Operación minera', destino: base, condicion: 'Operativo', observaciones: 'Unidad inspeccionada al ingreso. Sin observaciones.' }, ...(estado === 'Salida registrada' ? [{ id: uuid(6000 + i), tipo: 'SALIDA', fecha: fecha.replace(':20:', ':50:'), agente: 'Jorge Condori', kilometraje: 184340 + i, destino: 'Operación minera', observaciones: 'Salida autorizada.' }] : [])] });
    if (control.id === 'personal') Object.assign(datos, { dni: `72${100000 + i}`, operacion: 'Operaciones', motivo: 'Inicio de jornada', placa, agente: 'Jorge Condori', firmaIngreso: i % 3 ? { dni: `72${100000 + i}`, fecha, conformidad: true } : null, ...(estado === 'Salida registrada' ? { salida: fecha.replace(':20:', ':50:') } : {}) });
    if (control.id === 'llaves') Object.assign(datos, { placa, cargo: 'Conductor', identificacion: `73${100000 + i}`, agente: 'Jorge Condori', ...(estado === 'Devuelta' ? { devolucionFecha: fecha.replace(':20:', ':50:'), recibe: 'Jorge Condori' } : {}) });
    if (control.id === 'relevos') Object.assign(datos, { pendientesAnterior: 'Verificar devolución de llaves de unidades en operación.', novedades: 'Servicio normal en las instalaciones.', incidentes: 'Sin incidentes durante el turno.', movimientos: 'Movimientos registrados en TransReport.', equipos: 'Radio, teléfono y linterna operativos.', acciones: 'Se verificaron accesos y cierre de portones.' });
    if (control.id === 'rondas') Object.assign(datos, { tipo: i % 2 ? 'Inopinada' : 'Programada', turno: 'Día', fin: fecha.replace(':20:', ':50:'), presentaAnomalias: i % 4 === 0 ? 'Sí' : 'No', ...(i % 4 === 0 ? { anomalias: 'Iluminación intermitente en el acceso posterior. Se comunicó la novedad al responsable de mantenimiento.', seguimiento: 'Confirmar cambio de luminaria y verificar al siguiente turno.' } : {}) });
    if (control.id === 'terceros') Object.assign(datos, { dni: `74${100000 + i}`, empresa: 'Servicios del Sur S.A.C.', responsableSolicitud: 'María Rodríguez', responsableSitio: 'Luis Paredes', area: 'Mantenimiento', fechaIngreso: fecha.slice(0, 10), horaIngreso: '08:20', fechaSalida: fecha.slice(0, 10), motivo: 'Mantenimiento preventivo de equipos' });
    if (control.id === 'activos') Object.assign(datos, { movimiento: 'Salida', area: 'Mantenimiento', motivo: 'Servicio de calibración', documento: 'Guía de Remisión Remitente', numero: `T001-${String(1020 + i).padStart(6, '0')}`, autoriza: 'Ing. Roberto Medina', retorna: i % 2 ? 'No' : 'Sí', fechaPrevista: i % 2 ? '' : '2026-11-05', agente: 'Jorge Condori', bienes: [{ id: uuid(9000 + i), descripcion: 'Radio portátil Motorola', cantidad: 3, series: [`MOT-${i}-001`, `MOT-${i}-002`, `MOT-${i}-003`] }, { id: uuid(9500 + i), descripcion: 'Cargador de radio portátil', cantidad: 3, series: [] }], retornos: [] });
    const fotos = ['vehiculos', 'rondas', 'personal'].includes(control.id) ? (control.id === 'vehiculos' ? ['Frente', 'Lateral izquierdo', 'Lateral derecho', 'Parte posterior', 'Interior de cabina'] : [control.id === 'personal' ? 'Firma de ingreso' : 'Evidencia de ronda']) : [];
    const archivos = fotos.map((vista, j) => ({ id: uuid(100000 + Number(id.slice(-12)) * 10 + j), nombre: `${vista}.png`, mime: 'image/png', recurso: 'image', formato: 'png', bytes: 185000 + j * 13200, vista, etapa: control.id === 'vehiculos' ? 'INGRESO' : null }));
    if (['terceros', 'activos'].includes(control.id)) archivos.push({ id: uuid(300000 + Number(id.slice(-12))), nombre: control.id === 'terceros' ? 'SCTR - Servicios del Sur.pdf' : 'Guía de remisión T001.pdf', mime: 'application/pdf', recurso: 'raw', formato: 'pdf', bytes: 89500 });
    filas.push({ id, tipo: control.id, base, creado_en: fecha, actualizado_en: fecha, estado, referencia: datos.placa || datos.numero || datos.tipo || '', persona: datos.conductor || nombre, documento: datos.dni || datos.identificacion || '' });
    detalles.set(id, { id, tipo: control.id, base, creado_en: fecha, actualizado_en: fecha, revision: 1, datos, archivos });
  }
}
function seleccionar(tipo, filtros, ignorarEstado = false) {
  const normal = valor => String(valor || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return filas.filter(r => (!tipo || tipo === r.tipo) && (!filtros.base || filtros.base === r.base)
    && (!filtros.desde || r.creado_en.slice(0, 10) >= filtros.desde) && (!filtros.hasta || r.creado_en.slice(0, 10) <= filtros.hasta)
    && (ignorarEstado || !filtros.estado || r.estado === filtros.estado)
    && (!filtros.busqueda || normal([r.referencia, r.persona, r.documento, r.estado].join(' ')).includes(normal(filtros.busqueda)) || normal(r.referencia).replace(/[\s-]/g, '').includes(normal(filtros.busqueda).replace(/[\s-]/g, ''))))
    .sort((a, b) => b.creado_en.localeCompare(a.creado_en) || b.id.localeCompare(a.id));
}
function descargarBlob(blob, nombre) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function pdfEjemplo() {
  const contenido = 'BT /F1 20 Tf 50 750 Td (TRANSMDICAS - Documento de ejemplo) Tj 0 -35 Td /F1 12 Tf (Vista previa de Seguridad Patrimonial.) Tj 0 -25 Td (Este documento no corresponde a un registro real.) Tj ET';
  const objetos = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`];
  let salida = '%PDF-1.4\n', posiciones = [0];
  objetos.forEach((objeto, i) => { posiciones.push(salida.length); salida += `${i + 1} 0 obj\n${objeto}\nendobj\n`; });
  const inicio = salida.length;
  salida += `xref\n0 6\n0000000000 65535 f \n${posiciones.slice(1).map(p => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${inicio}\n%%EOF`;
  return new Blob([salida], { type: 'application/pdf' });
}

export const apiEjemplo = {
  async resumen(filtros) {
    const seleccion = seleccionar(null, filtros);
    return { total: seleccion.length, controles: CONTROLES.map(c => {
      const registros = seleccion.filter(r => r.tipo === c.id);
      return { id: c.id, nombre: c.nombre, total: registros.length, pendientes: registros.filter(r => ['En base', 'En instalaciones', 'Fuera de garita'].includes(r.estado)).length,
        anomalias: registros.filter(r => detalles.get(r.id).datos.presentaAnomalias === 'Sí').length };
    }) };
  },
  async listado(tipo, filtros) {
    const registros = seleccionar(tipo, filtros), pagina = Number(filtros.pagina || 1), limite = 25;
    return { tipo, total: registros.length, pagina, limite, registros: registros.slice((pagina - 1) * limite, pagina * limite), estados: [...new Set(seleccionar(tipo, filtros, true).map(r => r.estado))].sort() };
  },
  async detalle(tipo, id) {
    const registro = detalles.get(id);
    if (!registro || registro.tipo !== tipo) throw new Error('Registro de ejemplo no encontrado.');
    return registro;
  },
  async archivo(tipo, id, archivoId) {
    if (archivosCargados.has(archivoId) && detalles.get(id)?.tipo === tipo && detalles.get(id)?.archivos.some(a => a.id === archivoId)) return archivosCargados.get(archivoId);
    const archivo = detalles.get(id)?.archivos.find(a => a.id === archivoId);
    if (!archivo) throw new Error('Archivo de ejemplo no disponible.');
    if (archivo.mime === 'application/pdf') return pdfEjemplo();
    const canvas = document.createElement('canvas'); canvas.width = 800; canvas.height = 480;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#edf2f8'; ctx.fillRect(0, 0, 800, 480);
    ctx.fillStyle = '#d5e0ed'; ctx.fillRect(0, 330, 800, 150);
    ctx.fillStyle = '#17385d'; ctx.fillRect(200, 165, 270, 150); ctx.fillRect(470, 220, 130, 95);
    ctx.fillStyle = '#96b4d5'; ctx.fillRect(490, 230, 70, 45);
    ctx.fillStyle = '#172536'; ctx.beginPath(); ctx.arc(270, 320, 30, 0, Math.PI * 2); ctx.arc(535, 320, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#506987'; ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('EVIDENCIA ILUSTRATIVA · DATOS DE EJEMPLO', 400, 70); ctx.fillText(archivo.vista || 'TransReport', 400, 410);
    return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  },
  async exportar(tipo, filtros) {
    const libro = new ExcelJS.Workbook(), hoja = libro.addWorksheet('Datos de ejemplo');
    hoja.columns = [{ header: 'Base', key: 'base', width: 22 }, { header: 'Registro en sistema', key: 'creado_en', width: 28 }, { header: 'Placa / referencia', key: 'referencia', width: 25 }, { header: 'Nombre', key: 'persona', width: 30 }, { header: 'Estado', key: 'estado', width: 25 }];
    hoja.addRows(seleccionar(tipo, filtros));
    hoja.getRow(1).font = { bold: true };
    descargarBlob(new Blob([await libro.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `EJEMPLO-seguridad-${tipo}.xlsx`);
  },
  descargarBlob,
};
Object.assign(apiEjemplo, crearGestionEjemplo(filas, detalles, archivosCargados));
