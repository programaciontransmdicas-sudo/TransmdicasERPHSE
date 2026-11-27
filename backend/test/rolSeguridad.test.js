import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/test';
process.env.JWT_SECRET = 'x'.repeat(64);
const { ROLE_MODULES, ROLE_PERMISSIONS } = await import('../src/config/permissions.js');
const { authorizeRequest } = await import('../src/middlewares/security.js');
const { pool } = await import('../src/config/database.js');
const { default: rutas } = await import('../src/modules/seguridad/routes.js');
const { prepararNuevoUsuario } = await import('../src/modules/usuarios/service.js');
const { obtenerPersonalAdministrativo } = await import('../src/modules/usuarios/repository.js');

test('el catálogo ofrece todo el personal activo para seguridad y limita los demás roles', async () => {
  const original = pool.query;
  const parametros = [];
  pool.query = async (sql, args) => {
    assert.match(sql, /estado/);
    assert.match(sql, /activo/);
    parametros.push(args);
    return { rows: [] };
  };
  try {
    await obtenerPersonalAdministrativo(true);
    await obtenerPersonalAdministrativo();
    assert.deepEqual(parametros, [[true], [false]]);
  } finally { pool.query = original; }
});

test('el rol solo tiene permisos de Seguridad Patrimonial', () => {
  for (const modulo of ROLE_MODULES) {
    assert.equal(ROLE_PERMISSIONS.seguridad[modulo].ver, modulo === 'seguridad');
    assert.equal(ROLE_PERMISSIONS.seguridad[modulo].editar, modulo === 'seguridad');
  }
  assert.equal(ROLE_PERMISSIONS.gerencia.reportes.ver, true);
  assert.equal(ROLE_PERMISSIONS.gerencia.reportes.editar, false);
});

test('crea el rol a partir de cualquier persona activa con DNI único', async () => {
  const queryOriginal = pool.query, conectarOriginal = pool.connect;
  let guardado;
  pool.query = async (sql) => {
    if (sql.includes('FROM personal')) {
      assert.doesNotMatch(sql, /SEGURIDAD PATRIMONIAL/);
      assert.match(sql, /activo/);
      return { rows: [{ id: 77, dni: '12345678', nombre_completo: 'PEREZ LOPEZ ANA' }] };
    }
    return { rows: [] };
  };
  pool.connect = async () => ({
    async query(sql, params) {
      if (sql.includes('INSERT INTO usuarios')) { guardado = params; return { rows: [{ id: 1 }] }; }
      if (sql.includes('FROM usuarios u')) return { rows: [{ id: 1, rol: 'seguridad' }] };
      return { rows: [] };
    },
    release() {}
  });
  try {
    const resultado = await prepararNuevoUsuario({ username: '12345678', rol: 'seguridad', estado: 'activo' });
    assert.equal(resultado.usuarioCreado.rol, 'seguridad');
    assert.equal(guardado[2], 'seguridad');
    assert.equal(ROLE_PERMISSIONS.seguridad.seguridad.editar, true);
    pool.query = async () => ({ rows: [] });
    await assert.rejects(prepararNuevoUsuario({ username: '87654321', rol: 'seguridad' }), /trabajador activo con DNI único/);
  } finally { pool.query = queryOriginal; pool.connect = conectarOriginal; }
});

test('protege rutas en el servidor y permite buscar en el catálogo de seguridad', async () => {
  const original = pool.query;
  pool.query = async (_sql, params) => {
    assert.equal(params[1], null);
    return { rows: [{ id: 1, nombre_completo: 'PERSONA DE PRUEBA', dni: '12345678' }] };
  };
  const app = express();
  app.use((req, _res, next) => { const rol = req.get('x-rol'); req.user = { rol, permisos: ROLE_PERMISSIONS[rol] || {} }; next(); });
  app.use(authorizeRequest);
  app.use('/api/seguridad-patrimonial', rutas);
  const servidor = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const url = `http://127.0.0.1:${servidor.address().port}`;
  try {
    for (const ruta of ['/api/personal', '/api/maestro', '/api/usuarios', '/api/notificaciones', '/mantenimientos']) {
      assert.equal((await fetch(url + ruta, { headers: { 'x-rol': 'seguridad' } })).status, 403, ruta);
    }
    const buscar = await fetch(url + '/api/seguridad-patrimonial/catalogos/personal?q=prueba', { headers: { 'x-rol': 'seguridad' } });
    assert.equal(buscar.status, 200);
    assert.equal((await buscar.json())[0].nombre_completo, 'PERSONA DE PRUEBA');
    for (const rol of ['ti', 'supervisor', 'gerencia']) {
      assert.equal((await fetch(url + '/api/seguridad-patrimonial/catalogos/personal?q=prueba', { headers: { 'x-rol': rol } })).status, 403, rol);
    }
  } finally {
    pool.query = original;
    await new Promise(resolve => servidor.close(resolve));
  }
});

after(async () => { await pool.end(); });
