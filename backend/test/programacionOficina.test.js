import { test } from 'node:test';
import assert from 'node:assert/strict';
import { proyectarPrograma, fechaValida } from '../src/modules/mantenimientoOficina/programacion.js';

test('14 altas primero, después dos equipos cada jueves, sin inventar ejecución', () => {
  const equipos = Array.from({ length: 66 }, (_, n) => ({ codigo: `EQ-${n+1}`, criticidad: n < 14 ? 'ALTA' : n < 21 ? 'MEDIA' : 'BAJA' }));
  const p = proyectarPrograma(equipos, '2026-12-03');
  assert.equal(p.length, 66);
  assert.equal(p[13].fecha_propuesta, '2027-03-04');
  assert.equal(p[14].fecha_propuesta, '2027-03-11');
  assert.equal(p[15].fecha_propuesta, '2027-03-11');
  assert.equal(p[65].fecha_propuesta, '2027-09-02');
  assert.ok(p.every(x => x.proyectada && !x.ejecutado));
});

test('prioriza alta o grave, conserva orden y omite equipos ya ejecutados', () => {
  const p = proyectarPrograma([{codigo:'A',criticidad:'MEDIA'}, {codigo:'B',criticidad:'GRAVE'}, {codigo:'C',criticidad:'ALTA',ejecutado:true}, {codigo:'D',criticidad:'BAJA'}], '2026-12-03');
  assert.deepEqual(p.map(x => [x.codigo,x.fecha_propuesta]), [['B','2026-12-03'],['A','2026-12-10'],['D','2026-12-10']]);
});

test('rechaza duplicados, prioridades desconocidas y fechas que no sean jueves reales', () => {
  assert.equal(fechaValida('2026-02-30'), false);
  assert.throws(() => proyectarPrograma([], '2026-12-04'), /jueves/);
  assert.throws(() => proyectarPrograma([{codigo:'x',criticidad:'ALTA'},{codigo:' X ',criticidad:'BAJA'}], '2026-12-03'), /duplicado/);
  assert.throws(() => proyectarPrograma([{codigo:'x',criticidad:'URGENTE'}], '2026-12-03'), /Criticidad/);
});
