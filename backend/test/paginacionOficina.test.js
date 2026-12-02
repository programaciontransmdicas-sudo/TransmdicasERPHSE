import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
const filas=Array.from({length:1101},(_,i)=>({visita_id:String(i+1)}));
const pool={query:async (_sql,[cursor])=>({rows:filas.filter(f=>BigInt(f.visita_id)>BigInt(cursor)).slice(0,501)})};
mock.module('../src/config/database.js',{namedExports:{pool}});
const {default:rutas}=await import('../src/modules/mantenimientoOficina/routes.js');
test('programa de oficina devuelve todas las visitas mediante cursor',async()=>{
 const app=express();app.use('/oficina',rutas);const server=app.listen(0,'127.0.0.1');
 await new Promise(resolve=>server.once('listening',resolve));
 try {
  const base=`http://127.0.0.1:${server.address().port}/oficina/programa`;
  let cursor=null; const ids=[];
  do { const r=await fetch(base+(cursor?`?despues=${cursor}`:''));assert.equal(r.status,200);const data=await r.json();ids.push(...data.visitas.map(x=>x.visita_id));cursor=data.siguiente; } while(cursor);
  assert.equal(ids.length,1101);assert.equal(new Set(ids).size,1101);assert.equal(ids.at(-1),'1101');
  assert.equal((await fetch(`${base}?despues=no-valido`)).status,400);
 } finally {await new Promise(resolve=>server.close(resolve));}
});
