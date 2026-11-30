import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fechaSiguiente} from '../src/modules/mantenimientoOficina/ciclo.js';
test('el primer equipo atendido vuelve después de la última fecha inicial',()=>{
 assert.equal(fechaSiguiente({ultima:'2027-09-02',hoy:'2026-12-03',ocupacion:1,contieneInicial:true}),'2027-09-09');
});
test('la segunda visita ocupa la misma semana y la tercera espera a la siguiente',()=>{
 assert.equal(fechaSiguiente({ultima:'2027-09-09',hoy:'2026-12-03',ocupacion:1,contieneInicial:false}),'2027-09-09');
 assert.equal(fechaSiguiente({ultima:'2027-09-09',hoy:'2026-12-03',ocupacion:2,contieneInicial:false}),'2027-09-16');
});
test('jamás crea visitas en el pasado ni las programa otra vez el día de cierre',()=>{
 assert.equal(fechaSiguiente({ultima:'2026-12-03',hoy:'2027-09-09',ocupacion:1,contieneInicial:false}),'2027-09-16');
 assert.equal(fechaSiguiente({ultima:null,hoy:'2027-09-10',ocupacion:0,contieneInicial:false}),'2027-09-16');
});
