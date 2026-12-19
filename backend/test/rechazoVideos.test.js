import { after, before, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import express from 'express';
import { upload } from '../src/middlewares/upload.js';
import ExcelJS from 'exceljs';
import { generarExcelSoporte } from '../src/modules/tickets/reportes/excel.js';
const modulo = process.env.PGLITE_MODULE || (() => { try { return import.meta.resolve('@electric-sql/pglite'); } catch { return null; } })();
if (!modulo) {
  test('Rechazo de videos con PostgreSQL local', {skip:'Defina PGLITE_MODULE con el módulo de pruebas @electric-sql/pglite'}, () => {});
} else {
const { PGlite } = await import(modulo);
const db = new PGlite();
const pool = { query: (...args) => db.query(...args), connect: async () => ({query:(...args)=>db.query(...args), release(){}}) };
let subidas, borradas, notificaciones, auditarFalla;
process.env.JWT_SECRET = 'pruebas'.repeat(12);
mock.module('../src/config/database.js',{namedExports:{pool}});
mock.module('../src/services/cloudinaryService.js',{namedExports:{uploadToCloudinary:async()=>{const u=`https://example.invalid/foto-${++subidas}.jpg`;return u;},deleteFromCloudinary:async u=>borradas.push(u)}});
mock.module('../src/services/auditService.js',{namedExports:{logAction:async (...args)=>{assert.ok(args[6]?.client);if(auditarFalla)throw Error('auditoria');}}});
mock.module('../src/modules/notificaciones/repository.js',{namedExports:{crearNotificacionUsuario:async n=>notificaciones.push(n),crearNotificacionesPorRoles:async()=>{}}});
const { cambiarEstadoSolicitudDescargaVideos } = await import('../src/modules/tickets/controller.js');
const { insertarSolicitudDescargaVideos, obtenerSolicitudesDescargaVideos } = await import('../src/modules/tickets/repository.js');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR9sAAAAASUVORK5CYII=','base64');
const foto = {buffer:png,mimetype:'image/png'};
const respuesta = () => ({statusCode:200,status(n){this.statusCode=n;return this;},json(v){this.body=v;return this;}});
const ejecutar = async (id, body, file=foto, usuario=6) => {const res=respuesta();await cambiarEstadoSolicitudDescargaVideos({params:{id:String(id)},body,file,user:{id:usuario}},res);return res;};
before(async()=>{
 await db.exec(`CREATE TABLE personal(id integer PRIMARY KEY,nombre_completo text);
 CREATE TABLE usuarios(id integer PRIMARY KEY,rol text,estado text,operacion text,persona_id integer,username text);
 INSERT INTO usuarios VALUES (6,'ti','activo','',NULL,'tecnico'),(7,'supervisor','activo','',NULL,'supervisor'),(9,'supervisor','activo','',NULL,'solicitante'),(10,'ti','activo','',NULL,'kquispe');
 CREATE TABLE solicitudes_descarga_videos(id serial PRIMARY KEY,cliente_operacion_id integer,operacion text,fecha_descarga date,hora_inicio time,hora_fin time,motivo text,estado text,fecha_ingreso timestamp,solicitado_por integer,enlaces_videos jsonb DEFAULT '[]',observaciones_atencion text,atendida_por integer,fecha_atencion timestamptz,fecha_llegada_unidad date,hora_llegada_unidad time);
 CREATE TABLE solicitud_descarga_video_placas(solicitud_id bigint REFERENCES solicitudes_descarga_videos(id) ON DELETE CASCADE,placa varchar(20),fecha_descarga date NOT NULL,hora_inicio time NOT NULL,hora_fin time NOT NULL,fecha_llegada_unidad date,hora_llegada_unidad time,PRIMARY KEY (solicitud_id, placa));
 CREATE TABLE vehiculos(placa text,cliente_operacion_id integer);
 INSERT INTO solicitudes_descarga_videos(id,operacion,motivo,estado,solicitado_por) VALUES(1,'Base','Solicitud','Pendiente',9),(2,'Base','Histórico','Rechazada',9),(3,'Base','Solicitud','Pendiente',9),(4,'Base','Solicitud','Pendiente',9);
 INSERT INTO solicitud_descarga_video_placas VALUES (2,'ABC123','2026-10-25','08:00','09:00',NULL,NULL);
 SELECT setval('solicitudes_descarga_videos_id_seq', 4);`);
 const migracion=await readFile(new URL('../migrations/20261204_rechazo_solicitud_videos.sql',import.meta.url),'utf8'); await db.exec(migracion); await db.exec(migracion);
 const horarios = await readFile(new URL('../migrations/20261211_horarios_solicitud_videos.sql', import.meta.url), 'utf8');
 await db.exec(horarios);
 await db.exec(horarios);
 const permisos = await readFile(new URL('../migrations/20261219_permiso_solicitud_videos.sql', import.meta.url), 'utf8');
 await db.exec(permisos);
 await db.exec(permisos);
});
after(async()=>db.close());
beforeEach(()=>{subidas=0;borradas=[];notificaciones=[];auditarFalla=false});
const fila = async id => (await db.query('SELECT * FROM solicitudes_descarga_videos WHERE id=$1',[id])).rows[0];

test('La migración concede el permiso únicamente a kquispe', async () => {
 const { rows } = await db.query('SELECT username FROM usuarios WHERE puede_crear_solicitudes_video');
 assert.deepEqual(rows, [{ username: 'kquispe' }]);
});
test('La migración conserva rechazos históricos sin evidencia',async()=>{const r=await fila(2);assert.equal(r.estado,'Rechazada');assert.equal(r.motivo_rechazo,null);});
test('Exige motivo y fotografía auténtica antes de guardar',async()=>{
 for (const [body,file] of [[{estado:'Rechazada',motivo_rechazo:' '},foto],[{estado:'Rechazada',motivo_rechazo:'Sin video'},null],[{estado:'Rechazada',motivo_rechazo:'Sin video'},{buffer:Buffer.from('falso'),mimetype:'image/png'}],[{estado:'Rechazada',motivo_rechazo:'Sin video'},{buffer:Buffer.alloc(5*1024*1024+1),mimetype:'image/png'}]]) {
  const res=await ejecutar(1,body,file);assert.equal(res.statusCode,400);}
 assert.equal(subidas,0);assert.equal((await fila(1)).estado,'Pendiente');assert.equal(notificaciones.length,0);
});
test('TI rechaza con motivo, fotografía y auditoría; el solicitante puede consultar el resultado',async()=>{
 const res=await ejecutar(1,{estado:'Rechazada',motivo_rechazo:'  El archivo no existe  '});assert.equal(res.statusCode,200,JSON.stringify(res.body));
 const r=await fila(1);assert.equal(r.estado,'Rechazada');assert.equal(r.motivo_rechazo,'El archivo no existe');assert.match(r.evidencia_rechazo_url,/foto-1/);assert.equal(r.rechazado_por,6);assert.ok(r.fecha_rechazo);assert.equal(notificaciones[0].usuarioId,9);
 const visibles=await obtenerSolicitudesDescargaVideos({accesoTotal:false,clienteOperacionIds:[],usuarioId:9});assert.equal(visibles.find(x=>x.id===1).motivo_rechazo,'El archivo no existe');
 const duplicado=await ejecutar(1,{estado:'Rechazada',motivo_rechazo:'Reintento'});assert.equal(duplicado.statusCode,409);assert.equal(borradas.length,1);
});
test('Supervisor no puede rechazar ni subir evidencia',async()=>{const res=await ejecutar(3,{estado:'Rechazada',motivo_rechazo:'Sin video'},foto,7);assert.equal(res.statusCode,403);assert.equal(subidas,0);assert.equal((await fila(3)).estado,'Pendiente');});
test('Error de auditoría revierte el rechazo y retira la fotografía',async()=>{auditarFalla=true;const res=await ejecutar(3,{estado:'Rechazada',motivo_rechazo:'Sin video'});assert.equal(res.statusCode,500);assert.equal((await fila(3)).estado,'Pendiente');assert.equal(borradas.length,1);assert.equal(notificaciones.length,0);});
test('Una solicitud inexistente devuelve 404 y limpia el archivo subido',async()=>{const res=await ejecutar(999,{estado:'Rechazada',motivo_rechazo:'No existe'});assert.equal(res.statusCode,404);assert.equal(borradas.length,1);});
test('HTTP acepta la fotografía multipart y no permite rechazar enviando solo JSON',async()=>{
 const app=express(); app.use(express.json()); app.use((req,_res,next)=>{req.user={id:6};next();});
 app.patch('/:id/estado',upload.single('evidencia'),cambiarEstadoSolicitudDescargaVideos);
 const server=app.listen(0,'127.0.0.1'); await new Promise(resolve=>server.once('listening',resolve));
 try {
  const url=`http://127.0.0.1:${server.address().port}/4/estado`;
  const sinFoto=await fetch(url,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({estado:'Rechazada',motivo_rechazo:'Sin grabación'})});
  assert.equal(sinFoto.status,400);assert.equal((await fila(4)).estado,'Pendiente');
  const form=new FormData();form.set('estado','Rechazada');form.set('motivo_rechazo','Sin grabación');form.set('evidencia',new Blob([png],{type:'image/png'}),'prueba.png');
  const conFoto=await fetch(url,{method:'PATCH',body:form});
  assert.equal(conFoto.status,200,await conFoto.text());assert.equal((await fila(4)).motivo_rechazo,'Sin grabación');
 } finally { await new Promise(resolve=>server.close(resolve)); }
});
test('La migración conserva el horario histórico, permite todos los nuevos y protege los duplicados', async () => {
  const listar = () => obtenerSolicitudesDescargaVideos({ accesoTotal: true, usuarioId: 6 });
  const historica = (await listar()).find(item => item.id === 2);
  assert.deepEqual(historica.detalles_placas, [{
    placa: 'ABC123', fecha_descarga: '2026-10-25', hora_inicio: '08:00:00', hora_fin: '09:00:00',
    fecha_llegada_unidad: null, hora_llegada_unidad: null
  }]);

  // Simula una solicitud guardada por el backend anterior después de la migración.
  await db.exec("INSERT INTO solicitud_descarga_video_placas VALUES (4,'XYZ789','2026-11-10','10:00','11:00',NULL,NULL)");
  const transitoria = (await listar()).find(item => item.id === 4);
  assert.equal(transitoria.detalles_placas[0].fecha_descarga, '2026-11-10');

  const primero = {
    placa: 'ABC123', fecha_descarga: '2026-12-10', hora_inicio: '08:00', hora_fin: '09:00',
    fecha_llegada_unidad: '2026-12-11', hora_llegada_unidad: '14:00'
  };
  const otro = { ...primero, fecha_descarga: '2026-12-11', hora_inicio: '10:00', hora_fin: '11:00' };
  const nueva = await insertarSolicitudDescargaVideos({
    clienteOperacionId: 1, operacion: 'Base', solicitadoPor: 9, motivo: 'Revisión',
    detallesPlacas: [otro, primero]
  });

  const guardada = (await listar()).find(item => item.id === nueva.id);
  assert.deepEqual(guardada.placas, ['ABC123']);
  assert.deepEqual(guardada.detalles_placas.map(item => item.fecha_descarga), ['2026-12-10', '2026-12-11']);
  assert.ok(guardada.detalles_placas.every(item => item.hora_llegada_unidad === '14:00:00'));
  await assert.rejects(
    db.query("INSERT INTO solicitud_descarga_video_horarios VALUES ($1, 'ABC123', '2026-12-10', '08:00', '09:00')", [nueva.id]),
    { code: '23505' }
  );
  await db.query('DELETE FROM solicitudes_descarga_videos WHERE id = $1', [nueva.id]);
  assert.deepEqual((await db.query('SELECT * FROM solicitud_descarga_video_horarios WHERE solicitud_id = $1', [nueva.id])).rows, []);
});

test('El Excel incluye el motivo del rechazo como texto',async()=>{
 const libro=new ExcelJS.Workbook();await libro.xlsx.load(await generarExcelSoporte('videos',[{id:1,estado:'Rechazada',motivo_rechazo:'=Sin grabación',nombre_rechazador:'TI'}]));
 const hoja=libro.worksheets[0];const columna=hoja.getRow(1).values.indexOf('Motivo del rechazo');
 assert.equal(hoja.getRow(2).getCell(columna).value,'=Sin grabación');
});

}