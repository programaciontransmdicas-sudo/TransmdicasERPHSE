import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guardarEvidencia, obtenerEvidencia } from '../src/modules/mantenimientoOficina/evidencias.js';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aYsAAAAASUVORK5CYII=','base64');
const clave='e0250c0e-2dce-4c41-9a7d-062412334e20';
const datos={ordenId:1,usuarioId:1,clave,archivo:png};
test('rechaza contenido que no es una imagen antes de subirlo',async()=>{
  let subio=false;const storage={subir:async()=>{subio=true;},destruir:async()=>{}};
  await assert.rejects(guardarEvidencia({},storage,{...datos,archivo:Buffer.from('no es imagen')}),/fotografías/);
  assert.equal(subio,false);
});
test('recupera el mismo envío sin volver a subir el archivo y rechaza otra orden',async()=>{
  const {createHash}=await import('node:crypto');
  const fila={id:2,orden_id:1,contenido_sha256:createHash('sha256').update(png).digest('hex'),formato:'png',bytes:png.length};
  const pool={query:async()=>({rows:[fila]})};let subio=false;const storage={subir:async()=>{subio=true;}};
  const e=await guardarEvidencia(pool,storage,datos);assert.equal(e.id,2);assert.equal(subio,false);assert.equal('contenido_sha256' in e,false);
  await assert.rejects(guardarEvidencia(pool,storage,{...datos,ordenId:5}),/otra fotografía/);
});
test('una evidencia no se puede consultar bajo una orden ajena',async()=>{
  const pool={query:async(_sql,params)=>({rows:params[0]===1&&params[1]===7?[{public_id:'x',formato:'png'}]:[]})};
  await assert.rejects(obtenerEvidencia(pool,2,7),/no encontrada/);
  assert.equal((await obtenerEvidencia(pool,1,7)).formato,'png');
});
