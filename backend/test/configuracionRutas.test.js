import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
process.env.DATABASE_URL='postgresql://test:test@127.0.0.1:1/test';
process.env.JWT_SECRET='x'.repeat(64);
const { authorizeRequest }=await import('../src/middlewares/security.js');
const { ROLE_PERMISSIONS }=await import('../src/config/permissions.js');
const { crearRutasConfiguracion,crearRutasOpciones }=await import('../src/modules/configuracion/routes.js');
const { pool: pgPool }=await import('../src/config/database.js');
const pool={query:async(sql,params)=>sql.startsWith('INSERT')?{rows:[{id:1,catalogo:params[0],valor:params[1],activo:true}]}:{rows:[]}};
const app=express();app.use(express.json());app.use((req,_res,next)=>{const rol=req.get('x-rol');req.user={rol,permisos:ROLE_PERMISSIONS[rol]||{}};next()});app.use(authorizeRequest);
app.use('/api/configuracion-listas',crearRutasConfiguracion(pool));app.use('/api/opciones-listas',crearRutasOpciones(pool));
const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s))});
const raiz=`http://127.0.0.1:${server.address().port}`;
const pedir=(rol,ruta,metodo='GET')=>fetch(raiz+ruta,{method:metodo,headers:{'x-rol':rol,'content-type':'application/json'},...(metodo==='POST'?{body:JSON.stringify({valor:'Prueba'})}:{})});
test('permisos de consulta por área y edición solo para sus roles',async()=>{
 for(const [rol,area,status] of [['admin','seguridad',200],['admin','ti',200],['gerencia','seguridad',200],['gerencia','ti',200],['seguridad','seguridad',200],['seguridad','ti',403],['ti','ti',200],['ti','seguridad',403],['supervisor','ti',403]])
  assert.equal((await pedir(rol,`/api/configuracion-listas/${area}`)).status,status,`${rol}: ${area}`);
 for(const [rol,area,status] of [['admin','seguridad',201],['seguridad','seguridad',201],['ti','ti',201],['gerencia','ti',403],['gerencia','seguridad',403],['ti','seguridad',403]]) {
  const cat=area==='ti'?'soporte_implemento':'seguridad_activos_area';
  assert.equal((await pedir(rol,`/api/configuracion-listas/${area}/${cat}`,'POST')).status,status,`${rol}: ${area}`);
 }
});
test('las opciones operativas solo se muestran a roles autorizados',async()=>{
 for (const [rol,area,status] of [['seguridad','seguridad',200],['seguridad','ti',403],['ti','ti',200],['ti','seguridad',403],['supervisor','ti',200]])
  assert.equal((await pedir(rol,`/api/opciones-listas/${area}`)).status,status,`${rol}: ${area}`);
});
after(async()=>{await new Promise(resolve=>server.close(resolve));await pgPool.end()});
