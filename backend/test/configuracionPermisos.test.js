import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOGOS, puedeAdministrarCatalogos, opcionProtegida } from '../src/modules/configuracion/catalogosDefinicion.js';

test('cada área limita la configuración y gerencia solo consulta', () => {
  for (const area of ['seguridad', 'ti']) {
    assert.equal(puedeAdministrarCatalogos('admin', area, true), true);
    assert.equal(puedeAdministrarCatalogos('gerencia', area), true);
    assert.equal(puedeAdministrarCatalogos('gerencia', area, true), false);
  }
  assert.equal(puedeAdministrarCatalogos('seguridad', 'ti'), false);
  assert.equal(puedeAdministrarCatalogos('ti', 'seguridad'), false);
  assert.equal(puedeAdministrarCatalogos('supervisor', 'ti'), false);
  assert.equal(puedeAdministrarCatalogos('admin', 'otra'), false);
});

test('protege opciones necesarias para reglas existentes', () => {
  assert.equal(opcionProtegida('entregas_tipo_equipo', 'pulsera'), true);
  assert.equal(opcionProtegida('soporte_tipo_solicitud', 'Soporte Técnico'), true);
  assert.equal(opcionProtegida('soporte_tipo_solicitud', 'Otro'), false);
  assert.equal(CATALOGOS.seguridad_activos_documento.area, 'seguridad');
});
