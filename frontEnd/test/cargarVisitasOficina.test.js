import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cargarVisitasOficina} from '../src/components/cargarVisitasOficina.js';
test('carga todas las páginas y evita presentar una lista incompleta',async()=>{
 const datos=Array.from({length:1101},(_,i)=>({visita_id:String(i+1),ciclo:1,fecha_programada:'2026-12-01'}));
 const solicitar=async ruta=>{const cursor=Number(new URL(ruta,'http://localhost').searchParams.get('despues')||0);const visitas=datos.slice(cursor,cursor+500);return {visitas,siguiente:cursor+500<datos.length?String(cursor+500):null};};
 assert.equal((await cargarVisitasOficina(solicitar)).length,1101);
 await assert.rejects(cargarVisitasOficina(async()=>({visitas:[],siguiente:'1'})),/completar/);
});
