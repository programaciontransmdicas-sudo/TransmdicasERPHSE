import { test } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { leerProgramaExcel } from '../src/modules/mantenimientoOficina/lecturaExcel.js';
async function ejemplo(ejecutado=false) {
  const l=new ExcelJS.Workbook(), h=l.addWorksheet('TI-PR-02');
  ['ID EQUIPO','USUARIO','ÁREA','UBICACIÓN','MARCA','MODELO','CONDICIÓN','CRITICIDAD'].forEach((v,i)=>h.getRow(10).getCell(i+2).value=v);
  const r=h.getRow(11); ['1','EQ-001','Persona de prueba','TI','BASE','Marca','Modelo','BUENO','ALTA'].forEach((v,i)=>r.getCell(i+1).value=v);
  if(ejecutado)r.getCell(12).value=new Date('2026-12-03T00:00:00Z');
  return Buffer.from(await l.xlsx.writeBuffer());
}
test('lee el formato, proyecta la fecha y no registra ejecuciones', async()=>{
 const filas=await leerProgramaExcel(await ejemplo(),'2026-12-03');
 assert.equal(filas.length,1);assert.equal(filas[0].codigo,'EQ-001');assert.equal(filas[0].fecha_propuesta,'2026-12-03');
});
test('rechaza Excel con ejecución existente en vez de perder historial', async()=>{
 await assert.rejects(leerProgramaExcel(await ejemplo(true),'2026-12-03'),/contiene ejecuciones/);
});
test('rechaza archivos que no son XLSX',async()=>{
 await assert.rejects(leerProgramaExcel(Buffer.from('falso'),'2026-12-03'),/XLSX/);
});
