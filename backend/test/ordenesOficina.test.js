import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guardarOrden } from '../src/modules/mantenimientoOficina/ordenes.js';
const pool={connect:async()=>{throw new Error('No debe acceder a la base con datos inválidos');}};
const datos={tecnico:'Técnico',fecha_ejecucion:'2026-12-03',duracion_minutos:45,diagnostico:'',observaciones:'Mantenimiento realizado',revision:1,checklist:{}};
test('una OT no se cierra si faltan resultados del checklist',async()=>{
  await assert.rejects(guardarOrden(pool,1,1,datos,true),/todas las actividades/);
});
test('una OT no se cierra sin fecha y trabajo realizado',async()=>{
  await assert.rejects(guardarOrden(pool,1,1,{...datos,fecha_ejecucion:''},true),/fecha y trabajo/);
});

test('exige explicar las observaciones o actividades no aplicables',async()=>{
  const {default:grupos}=await import('../src/modules/mantenimientoOficina/actividades.json',{with:{type:'json'}});
  const checklist=Object.fromEntries(grupos.flatMap(g=>g.actividades).map(c=>[c,{estado:'Realizado',nota:''}]));
  checklist[grupos[0].actividades[0]]={estado:'No aplica',nota:'  '};
  await assert.rejects(guardarOrden(pool,1,1,{...datos,checklist},true),/explica las actividades/);
});

test('el checklist de frontend coincide con el de backend y conserva 22 actividades',async()=>{
  const {readFile}=await import('node:fs/promises');
  const a=JSON.parse(await readFile(new URL('../src/modules/mantenimientoOficina/actividades.json',import.meta.url),'utf8'));
  const b=JSON.parse(await readFile(new URL('../../frontEnd/src/components/actividadesOficina.json',import.meta.url),'utf8'));
  assert.deepEqual(a,b);assert.equal(a.flatMap(g=>g.actividades).length,22);
});

test('al cerrar pide seleccionar si hubo hallazgos',async()=>{
  const {default:grupos}=await import('../src/modules/mantenimientoOficina/actividades.json',{with:{type:'json'}});
  const checklist=Object.fromEntries(grupos.flatMap(g=>g.actividades).map(c=>[c,{estado:'Realizado',nota:''}]));
  await assert.rejects(guardarOrden(pool,1,1,{...datos,checklist},true),/Indica si se encontraron/);
});

test('si hubo hallazgos exige una descripción',async()=>{
  const {default:grupos}=await import('../src/modules/mantenimientoOficina/actividades.json',{with:{type:'json'}});
  const checklist=Object.fromEntries(grupos.flatMap(g=>g.actividades).map(c=>[c,{estado:'Realizado',nota:''}]));
  checklist.__hay_hallazgos='SI';checklist.__hallazgos_adicionales=' ';
  await assert.rejects(guardarOrden(pool,1,1,{...datos,checklist},true),/Describe los hallazgos/);
});
