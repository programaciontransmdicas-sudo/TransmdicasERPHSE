import assert from 'node:assert/strict';
import { mock,test } from 'node:test';
process.env.JWT_SECRET='secreto_para_pruebas_'.repeat(4);
mock.module('../src/config/database.js',{namedExports:{pool:{query:async()=>({rows:[]})}}});
const {authorizeRequest}=await import('../src/middlewares/security.js');
const {ROLE_PERMISSIONS}=await import('../src/config/permissions.js');
function ejecutar(rol,method,path='/api/programas-mantenimiento/oficina/programa') {
  const res={codigo:200,status(n){this.codigo=n;return this;},json(){return this;}};let paso=false;
  authorizeRequest({path,method,user:{rol,permisos:ROLE_PERMISSIONS[rol]||{mantenimiento:{ver:true,editar:true}}}},res,()=>{paso=true;});
  return {paso,codigo:res.codigo};
}
test('TI y admin consultan y editan; gerencia solo consulta',()=>{
  for(const rol of ['ti','admin']) for(const m of ['GET','POST','PATCH','DELETE']) assert.equal(ejecutar(rol,m).paso,true,`${rol} ${m}`);
  assert.equal(ejecutar('gerencia','GET').paso,true);for(const m of ['POST','PATCH','DELETE']) assert.equal(ejecutar('gerencia',m).codigo,403);
});
test('supervisor y otros roles quedan fuera aun si se les concede mantenimiento',()=>{
  for(const rol of ['supervisor','seguridad','otro']) for(const m of ['GET','POST']) assert.equal(ejecutar(rol,m).codigo,403,`${rol} ${m}`);
});
