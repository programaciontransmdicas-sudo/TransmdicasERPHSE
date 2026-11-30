import ExcelJS from 'exceljs';
import { proyectarPrograma } from './programacion.js';

// Lectura de TI-PR-02 para una revisión previa; no escribe en la base de datos.
// El archivo real puede contener información personal: no registrar sus filas en logs.
export async function leerProgramaExcel(buffer, inicio) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
    throw new Error('El Excel debe tener un tamaño máximo de 5 MB');
  }
  const libro = new ExcelJS.Workbook();
  try { await libro.xlsx.load(buffer); } catch { throw new Error('El archivo no es un Excel XLSX válido'); }
  const hoja = libro.getWorksheet('TI-PR-02');
  if (!hoja) throw new Error('El archivo debe contener la hoja TI-PR-02');
  const texto = (fila, columna) => {
    const celda = fila.getCell(columna);
    const valor = celda.value;
    if (valor && typeof valor === 'object' && 'result' in valor) return String(valor.result ?? '').trim();
    if (typeof valor === 'string' || typeof valor === 'number') return String(valor).trim();
    return '';
  };
  const encabezados = ['ID EQUIPO', 'USUARIO', 'ÁREA', 'UBICACIÓN', 'MARCA', 'MODELO', 'CONDICIÓN', 'CRITICIDAD'];
  const normalizar = v => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();
  const cabecera = hoja.getRow(10);
  if (!encabezados.every((nombre, i) => normalizar(texto(cabecera, i + 2)) === normalizar(nombre))) {
    throw new Error('La cabecera del programa TI-PR-02 no coincide con el formato esperado');
  }
  if (hoja.rowCount > 5000) throw new Error('El programa contiene demasiadas filas');
  const equipos = [];
  for (let n = 11; n <= hoja.rowCount; n++) {
    const fila = hoja.getRow(n);
    // Tras la última fila numerada aparecen leyendas y resúmenes, no equipos.
    if (!Number.isInteger(Number(texto(fila, 1))) || !texto(fila, 1)) continue;
    const codigo = texto(fila, 2);
    if (!codigo) throw new Error(`Falta el código del equipo en la fila ${n}`);
    equipos.push({ codigo, usuario: texto(fila, 3), area: texto(fila, 4), ubicacion: texto(fila, 5), marca: texto(fila, 6), modelo: texto(fila, 7), condicion: texto(fila, 8), criticidad: texto(fila, 9), observacion: texto(fila, 33) });
  }
  if (!equipos.length) throw new Error('No se encontraron equipos en el programa');
  // Se bloquea la proyección si ya existe una fecha ejecutada: no es seguro regenerar
  // silenciosamente un programa que contiene historial.
  for (let n = 11; n <= hoja.rowCount; n++) {
    const fila = hoja.getRow(n);
    if (texto(fila, 1) && Number.isInteger(Number(texto(fila, 1))) && fila.getCell(12).value) {
      throw new Error('El Excel contiene ejecuciones; deben revisarse antes de proyectar nuevamente');
    }
  }
  return proyectarPrograma(equipos, inicio);
}

// Lee la programación exactamente como figura en el Excel del ingeniero.
// Los resultados guardados de las fórmulas son la fuente de la vista previa.
export async function leerProgramaOriginal(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0 || buffer.length > 5 * 1024 * 1024) throw new Error('El Excel debe tener un tamaño máximo de 5 MB');
  const libro = new ExcelJS.Workbook();
  try { await libro.xlsx.load(buffer); } catch { throw new Error('El archivo no es un Excel XLSX válido'); }
  const hoja = libro.getWorksheet('TI-PR-02');
  if (!hoja || hoja.rowCount > 5000) throw new Error('No se encontró una hoja TI-PR-02 válida');
  const obtener = celda => { const v=celda.value; return v && typeof v === 'object' && !(v instanceof Date) && 'result' in v ? v.result : v; };
  const texto = (f,c) => {const v=obtener(f.getCell(c));return typeof v==='string'||typeof v==='number'?String(v).trim():'';};
  const norm = v => String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
  const nombres=['ID EQUIPO','USUARIO','ÁREA','UBICACIÓN','MARCA','MODELO','CONDICIÓN','CRITICIDAD'];
  if (!nombres.every((x,i)=>norm(texto(hoja.getRow(10),i+2))===norm(x))) throw new Error('La cabecera de TI-PR-02 no coincide con el formato esperado');
  const anteriores=new Map();const inv=libro.getWorksheet('LAPTOPS Y PC');
  if (inv) for (let n=3;n<=Math.min(inv.rowCount,5000);n++) {const r=inv.getRow(n), codigo=texto(r,1).toUpperCase();if(codigo&&!anteriores.has(codigo)) anteriores.set(codigo,texto(r,5));}
  const vistos=new Set(),equipos=[];
  for (let n=11;n<=hoja.rowCount;n++) {
    const fila=hoja.getRow(n), num=texto(fila,1);if(!num||!Number.isInteger(Number(num))) continue;
    const codigo=texto(fila,2).toUpperCase(), criticidad=texto(fila,9).toUpperCase();
    if(!codigo||vistos.has(codigo)) throw new Error(`Código vacío o duplicado en la fila ${n}`);
    if(!['ALTA','ALTO','GRAVE','MEDIA','BAJA'].includes(criticidad)) throw new Error(`Criticidad inválida en la fila ${n}`);
    if(obtener(fila.getCell(12))) throw new Error('El Excel contiene ejecuciones que deben revisarse antes de importar');
    const d=obtener(fila.getCell(10));
    if(!(d instanceof Date)||!Number.isFinite(d.getTime())) throw new Error(`La fila ${n} no tiene una fecha programada válida`);
    const fecha_programada=d.toISOString().slice(0,10);
    if(d.getUTCDay()!==4) throw new Error(`La fecha de la fila ${n} no es jueves`);
    vistos.add(codigo);
    equipos.push({ codigo,usuario:texto(fila,3),area:texto(fila,4),ubicacion:texto(fila,5),marca:texto(fila,6),modelo:texto(fila,7),condicion:texto(fila,8),criticidad,fecha_programada,serie:anteriores.get(codigo)||'',observacion:texto(fila,33) });
  }
  if(!equipos.length) throw new Error('No se encontraron equipos en el programa');
  return equipos;
}
