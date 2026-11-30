import {test} from 'node:test';
import assert from 'node:assert/strict';
import {guardarOrden} from '../src/modules/mantenimientoOficina/ordenes.js';
import grupos from '../src/modules/mantenimientoOficina/actividades.json' with {type:'json'};
const checklist=Object.fromEntries(grupos.flatMap(g=>g.actividades).map(c=>[c,{estado:'Realizado',nota:''}]));
checklist.__hay_hallazgos='NO';
const datos={tecnico:'NOMBRE FALSO',fecha_ejecucion:'2026-12-03',diagnostico:'',observaciones:'Realizado',revision:1,checklist};
function simulacion({vinculado=true}={}) {
 const llamadas=[];let estado='ABIERTA';
 const c={release(){},async query(sql,p=[]){llamadas.push({sql,p});
  if(sql.startsWith('SELECT * FROM ti_oficina_orden')) return {rows:[{id:8,visita_id:3,estado,revision:1}]};
  if(sql.includes('FROM usuarios u LEFT JOIN personal')) return {rows:[vinculado?{persona_id:5,nombre_completo:'TÉCNICO REAL',dni:'12345678'}:{persona_id:null}]};
  if(sql.startsWith('UPDATE ti_oficina_orden SET')){estado='CERRADA';return {rows:[{id:8,estado,tecnico:p[1],tecnico_persona_id:p[9],tecnico_dni:p[10]}]};}
  if(sql.startsWith("UPDATE ti_oficina_visita SET estado='EJECUTADO'")) return {rows:[{id:3,equipo_id:7,ciclo:1}]};
  if(sql.includes('SELECT max(fecha_programada)')) return {rows:[{ultima:'2027-09-02',hoy:'2026-12-03'}]};
  if(sql.includes('AS contiene_inicial')) return {rows:[{ocupacion:2,contiene_inicial:true}]};
  if(sql.includes('INSERT INTO ti_oficina_visita(')) return {rows:[{id:100,fecha_programada:p[1],ciclo:p[3]}]};
  return {rows:[]};
 }};return {pool:{connect:async()=>c},llamadas};
}
test('cierre registra la identidad del usuario y crea una visita al final de la cola',async()=>{
 const {pool,llamadas}=simulacion();const o=await guardarOrden(pool,8,11,datos,true);
 assert.equal(o.tecnico,'TÉCNICO REAL');assert.equal(o.tecnico_dni,'12345678');assert.equal(o.siguiente_visita.fecha_programada,'2027-09-09');
 const insert=llamadas.find(x=>x.sql.includes('INSERT INTO ti_oficina_visita('));assert.deepEqual(insert.p,[7,'2027-09-09',11,2,3]);assert.equal(llamadas.at(-1).sql,'COMMIT');
 await assert.rejects(guardarOrden(pool,8,11,datos,true),/ya no está abierta/);assert.equal(llamadas.filter(x=>x.sql.includes('INSERT INTO ti_oficina_visita(')).length,1);
});
test('si el usuario no está vinculado a personal no cierra ni programa',async()=>{
 const {pool,llamadas}=simulacion({vinculado:false});await assert.rejects(guardarOrden(pool,8,11,datos,true),/vinculado a una persona/);
 assert.equal(llamadas.some(x=>x.sql.includes('INSERT INTO ti_oficina_visita(')),false);assert.equal(llamadas.at(-1).sql,'ROLLBACK');
});
