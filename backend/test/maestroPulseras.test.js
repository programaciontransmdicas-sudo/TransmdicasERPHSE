import assert from 'node:assert/strict';
import { after, mock, test } from 'node:test';
import { readFile } from 'node:fs/promises';

if (!process.env.PGLITE_MODULE) {
  test('Maestro de pulseras con PostgreSQL local', { skip: 'Defina PGLITE_MODULE' }, () => {});
} else {
  const { PGlite } = await import(process.env.PGLITE_MODULE);
  const db = new PGlite();
  after(() => db.close());
  mock.module('../src/config/database.js', { namedExports: { pool: db } });
  const { listarMaestroPulseras, listarHistorialPulseras } = await import('../src/modules/maestroPulseras/repository.js');
  await db.exec(`
    CREATE TABLE personal(id int PRIMARY KEY, dni text UNIQUE, nombre_completo text,
      operacion text, area text, cargo text, estado text);
    CREATE TABLE entregas_ti(id int PRIMARY KEY, dni text, fecha date, modelo text,
      marca text, serie text, equipo_tipo text, tipo_movimiento text);
    INSERT INTO personal VALUES
      (1,'00000001','Conductor Uno','Nueva operación','Anterior','CONDUCTOR','Activo'),
      (2,'00000002','Conductor Dos',NULL,'Base 2','CONDUCTOR','Activo'),
      (3,'00000003','Administrativo',NULL,'TI','Técnico','Activo'),
      (4,'00000004','Conductor Retirado',NULL,'Base 2','CONDUCTOR','Inactivo');
  `);
  const migracion = await readFile(new URL('../migrations/20261221_maestro_pulseras.sql', import.meta.url), 'utf8');
  await db.exec(migracion);
  await db.exec(migracion);
  await db.exec(`
    INSERT INTO maestro_pulseras_base VALUES
      ('00000001','Nombre anterior','Anterior','Band 7',CURRENT_DATE - INTERVAL '3 years',CURRENT_DATE - INTERVAL '1 year','Asignada',CURRENT_DATE),
      ('00000004','Retirado','Base 2','Band 5',CURRENT_DATE - INTERVAL '2 years',CURRENT_DATE,'Devuelta',CURRENT_DATE),
      ('00000005','Pendiente vínculo','Base 3','Band 8',NULL,NULL,'Asignada',CURRENT_DATE),
      ('00000006','Próximo a renovar','Base 3','Band 7',CURRENT_DATE - INTERVAL '2 years' + INTERVAL '15 days',CURRENT_DATE + 15,'Asignada',CURRENT_DATE);
    INSERT INTO maestro_pulseras_historial_excel VALUES
      (10,'00000001',CURRENT_DATE - INTERVAL '4 years','Band 5','Entrega','Registro histórico',NULL);
    INSERT INTO entregas_ti VALUES
      (1,'00000001',CURRENT_DATE - INTERVAL '4 years','Band 5','Xiaomi',NULL,'Pulsera','Entrega'),
      (2,'00000004',CURRENT_DATE - INTERVAL '2 years','Band 5','Xiaomi',NULL,'Pulsera','Entrega'),
      (3,'00000005',CURRENT_DATE - INTERVAL '1 year','Band 7','Xiaomi',NULL,'Pulsera','Entrega'),
      (4,'00000002',CURRENT_DATE,'Correa','Xiaomi',NULL,'CORREA DE PULSERA','Entrega');
  `);
  const leer = async dni => (await listarMaestroPulseras()).find(fila => fila.dni === dni);

  test('La base se vincula por DNI y clasifica correctamente los estados', async () => {
    const filas = await listarMaestroPulseras();
    assert.equal(filas.length, 5);
    const uno = await leer('00000001');
    assert.equal(uno.nombre, 'Conductor Uno');
    assert.equal(uno.operacion, 'Nueva operación');
    assert.equal(uno.modelo, 'Band 7');
    assert.equal(uno.estado, 'Renovación vencida');
    assert.equal((await leer('00000002')).estado, 'Sin registro');
    assert.equal((await leer('00000004')).estado, 'Devuelta');
    assert.equal((await leer('00000005')).estado_personal, 'No vinculado');
    assert.equal((await leer('00000005')).estado, 'Vigente (sin fecha)');
    assert.equal((await leer('00000006')).estado, 'Por renovar');
  });

  test('Entregas, devoluciones, ediciones y eliminaciones actualizan el maestro', async () => {
    await db.exec(`INSERT INTO entregas_ti VALUES
      (5,'00000001',CURRENT_DATE,'Band 9','Xiaomi',NULL,'Pulsera','Entrega');`);
    assert.equal((await leer('00000001')).modelo, 'Band 9');
    assert.equal((await leer('00000001')).estado, 'Vigente');
    await db.exec(`INSERT INTO entregas_ti VALUES
      (6,'00000001',CURRENT_DATE,'Band 9','Xiaomi',NULL,'Pulsera','Devolución');`);
    assert.equal((await leer('00000001')).estado, 'Devuelta');
    await db.exec(`INSERT INTO entregas_ti VALUES
      (7,'00000001',CURRENT_DATE,'Band 10','Xiaomi',NULL,'Pulsera','Entrega');`);
    assert.equal((await leer('00000001')).modelo, 'Band 10');
    assert.equal((await leer('00000001')).estado, 'Vigente');
    await db.exec(`UPDATE entregas_ti SET modelo='Band 10 Pro' WHERE id=7`);
    assert.equal((await leer('00000001')).modelo, 'Band 10 Pro');
    await db.exec('DELETE FROM entregas_ti WHERE id=7');
    assert.equal((await leer('00000001')).estado, 'Devuelta');
    await db.exec('DELETE FROM entregas_ti WHERE id IN (5,6)');
    assert.equal((await leer('00000001')).estado, 'Renovación vencida');
    const historia = await listarHistorialPulseras('00000001');
    assert.equal(historia.length, 3);
    assert.ok(historia.some(fila => fila.fuente === 'Registro histórico'));
    assert.ok(historia.some(fila => fila.fuente === 'ERP'));
  });

  test('La API entrega historial y Excel filtrado a TI y bloquea al supervisor', async () => {
    process.env.JWT_SECRET ??= 'secreto-local-pruebas-maestro'.repeat(3);
    const { default: express } = await import('express');
    const { default: ExcelJS } = await import('exceljs');
    const { default: rutas } = await import('../src/modules/maestroPulseras/routes.js');
    const { authorizeRequest } = await import('../src/middlewares/security.js');
    const { ROLE_PERMISSIONS } = await import('../src/config/permissions.js');
    const app = express();
    app.use((req, _res, next) => {
      const rol = req.headers['x-rol'] || 'ti';
      req.user = { rol, permisos: ROLE_PERMISSIONS[rol] };
      next();
    });
    app.use(authorizeRequest);
    app.use('/api/maestro-pulseras', rutas);
    const servidor = app.listen(0, '127.0.0.1');
    await new Promise(resolve => servidor.once('listening', resolve));
    try {
      const url = `http://127.0.0.1:${servidor.address().port}/api/maestro-pulseras`;
      assert.equal((await fetch(url, { headers: { 'x-rol': 'supervisor' } })).status, 403);
      assert.equal((await fetch(url, { headers: { 'x-rol': 'gerencia' } })).status, 200);
      const historial = await fetch(url + '/00000001/historial');
      assert.equal(historial.status, 200);
      assert.equal((await historial.json()).length, 3);
      assert.equal((await fetch(url + '/00000003/historial')).status, 404);
      const excel = await fetch(url + '/excel?' + new URLSearchParams({ estado: 'Renovación vencida' }));
      assert.equal(excel.status, 200);
      const libro = new ExcelJS.Workbook();
      await libro.xlsx.load(await excel.arrayBuffer());
      const hoja = libro.getWorksheet('Pulseras');
      assert.equal(hoja.rowCount, 2);
      assert.equal(hoja.getRow(2).getCell(1).value, '00000001');
      assert.ok(hoja.getRow(2).getCell(6).value instanceof Date);
    } finally {
      await new Promise(resolve => servidor.close(resolve));
    }
  });
}
