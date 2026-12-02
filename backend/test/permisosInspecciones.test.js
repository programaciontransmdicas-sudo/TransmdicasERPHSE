import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
process.env.JWT_SECRET = 'secreto-local-inspecciones-'.repeat(4);
mock.module('../src/config/database.js', { namedExports: { pool: {} } });
let eliminaciones = 0;
mock.module('../src/modules/inspecciones/controller.js', { namedExports: {
  listarHistorial: (_req,res) => res.sendStatus(200),
  registrarInspeccion: (_req,res) => res.sendStatus(201),
  editarInspeccion: (_req,res) => res.sendStatus(200),
  borrarInspeccion: (_req,res) => { eliminaciones++; res.sendStatus(200); }
} });
const { default: rutas } = await import('../src/modules/inspecciones/routes.js');
test('solo administradores pueden eliminar inspecciones', async () => {
  const app=express(); app.use((req,_res,next)=>{req.user={rol:req.get('x-rol')};next();}); app.use('/inspecciones',rutas);
  const server=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  try {
    const url=`http://127.0.0.1:${server.address().port}/inspecciones/1`;
    for(const rol of ['supervisor','ti','gerencia']) assert.equal((await fetch(url,{method:'DELETE',headers:{'x-rol':rol}})).status,403);
    assert.equal(eliminaciones,0);
    assert.equal((await fetch(url,{method:'DELETE',headers:{'x-rol':'admin'}})).status,200);
    assert.equal(eliminaciones,1);
  } finally { await new Promise(resolve=>server.close(resolve)); }
});
