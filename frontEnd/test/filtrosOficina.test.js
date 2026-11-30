import {test} from 'node:test';
import assert from 'node:assert/strict';
import {filtrarVisitas} from '../src/components/filtrosOficina.js';
const filas=[{codigo:'EQ-1',nombre_usuario:'ANA',area:'TI',ubicacion:'GRIFO',criticidad:'ALTA',estado_visita:'PROGRAMADO'}, {codigo:'EQ-2',nombre_usuario:'LUIS',area:'CONTABILIDAD',ubicacion:'GRIFO',criticidad:'ATENDIDO',estado_visita:'PROGRAMADO'}, {codigo:'EQ-3',nombre_usuario:'ROSA',area:'TI',ubicacion:'OFICINA',criticidad:'MEDIA',estado_visita:'EJECUTADO'}];
test('combina el filtro de área con búsqueda, prioridad y ubicación',()=>{
 assert.deepEqual(filtrarVisitas(filas,{area:'TI',ubicacion:'GRIFO',busqueda:'ana'}).map(x=>x.codigo),['EQ-1']);
 assert.deepEqual(filtrarVisitas(filas,{area:'CONTABILIDAD',criticidad:'ATENDIDO'}).map(x=>x.codigo),['EQ-2']);
 assert.deepEqual(filtrarVisitas(filas,{area:'TI',estado:'EJECUTADO'}).map(x=>x.codigo),['EQ-3']);
});
