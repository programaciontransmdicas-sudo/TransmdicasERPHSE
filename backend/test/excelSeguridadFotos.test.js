import { test } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { obtenerMiniaturas } from '../src/modules/seguridad/imagenesexcel.js';
import { construirExcel } from '../src/modules/seguridad/excel.js';

const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCAACAAIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDn6KKK8Y/ST//Z', 'base64');
const fotos = [{ id:'foto-1', registro_id:'registro-1', public_id:'privado/test', nombre:'frente.webp', vista:'Frente', etapa:'INGRESO' }];
const filtros = {base:null,desde:null,hasta:null,busqueda:'',estado:''};
const registros = [{id:'registro-1',base:'Peruarbo',creado_en:'2026-12-01T12:00:00Z',fecha_movimiento:'2026-11-30T12:00:00Z',estado:'En base',referencia:'ZZZ123',persona:'Prueba',documento:'12345678',datos:{movimientos:[{tipo:'INGRESO', fecha:'2026-11-30T12:00:00Z', condicion:'Operativo',repuesto:'Presente',carga:'Sin carga',implementacion_completa:true,estacionamiento_seguro:true,boleta:'001',precintos:'002'}]}}];

test('exporta miniaturas y campos reales sin incluir identificadores privados', async () => {
  let opciones;
  const cloud = { config:()=>({cloud_name:'prueba',api_key:'prueba',api_secret:'prueba'}), url:(_id,opts)=>{opciones=opts;return 'https://prueba.invalid/foto'} };
  const imagenes = await obtenerMiniaturas(fotos, cloud, async()=>new Response(jpeg,{status:200,headers:{'Content-Type':'image/jpeg'}}));
  assert.equal(opciones.type,'authenticated'); assert.equal(opciones.sign_url,true);
  assert.equal(opciones.format,'jpg'); assert.equal(opciones.transformation[0].width,320);
  const libro = new ExcelJS.Workbook(); await libro.xlsx.load(await construirExcel({tipo:'vehiculos',filtros,registros,fotos:imagenes}));
  const hoja = libro.getWorksheet('Fotografías'); assert.equal(hoja.getImages().length,1); assert.equal(hoja.getRow(2).getCell(4).value,'Frente');
  const movimientos=libro.getWorksheet('Ingresos y salidas'); assert.equal(movimientos.getRow(2).getCell(10).value,'Operativo');
  assert.equal(JSON.stringify(libro.model).includes('privado/test'),false);
  assert.match(libro.getWorksheet('Filtros').getCell('B4').value,/movimiento/);
});

test('informa errores de Cloudinary sin generar un reporte incompleto', async () => {
  const cloud={config:()=>({cloud_name:'x',api_key:'x',api_secret:'x'}),url:()=> 'https://prueba.invalid/foto'};
  await assert.rejects(obtenerMiniaturas(fotos,cloud,async()=>new Response('',{status:404})),e=>e.status===502);
  await assert.rejects(obtenerMiniaturas(fotos,cloud,async()=>new Response('no imagen',{status:200})),e=>e.status===502);
  await assert.rejects(obtenerMiniaturas(fotos,{config:()=>({})}),e=>e.status===503);
});
