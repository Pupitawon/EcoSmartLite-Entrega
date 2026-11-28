import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pinesDe } from '../src/utils/pines.js';
import { avisoConexion, duracionDesde, resumenAdmin } from '../src/admin/utils.js';

test('pinesDe descarta contenedores sin coordenadas', () => {
  const pines = pinesDe([
    { id_contenedor: 1, latitud: -22.4, longitud: -68.9, porcentaje_llenado: 81.6, sin_reporte: false },
    { id_contenedor: 2, latitud: null, longitud: -68.9, porcentaje_llenado: 10 },
  ]);
  assert.equal(pines.length, 1);
  assert.equal(pines[0].fill, 82);
  assert.equal(pines[0].name, 'Contenedor #1');
});

test('resumenAdmin cuenta solo lo pendiente', () => {
  const r = resumenAdmin({
    alertas: [{ estado_alerta: 'pendiente' }, { estado_alerta: 'resuelta' }],
    reportes: [{ estado_revision: 'pendiente' }, { estado_revision: 'en_revision' }, { estado_revision: 'resuelto' }],
    ordenes: [{ estado: 'Pendiente' }, { estado: 'En terreno' }, { estado: 'Cerrada' }],
  });
  assert.deepEqual(r, { alertasPendientes: 1, reportesPendientes: 1, ordenesAbiertas: 2 });
});

test('resumenAdmin con listas vacías o undefined', () => {
  assert.deepEqual(resumenAdmin({ alertas: [], reportes: undefined }), { alertasPendientes: 0, reportesPendientes: 0, ordenesAbiertas: 0 });
});

test('resumenAdmin sin datos cargados no muestra ceros falsos', () => {
  assert.deepEqual(resumenAdmin({ alertas: [], reportes: [], ordenes: [], cargado: false }), {
    alertasPendientes: null, reportesPendientes: null, ordenesAbiertas: null,
  });
});

test('avisoConexion avisa cuando el servidor falla después de la primera carga', () => {
  assert.equal(avisoConexion({ cargado: true, error: null }), null);
  assert.equal(avisoConexion({ cargado: false, error: 'timeout' }), null); // ahí ya avisa EstadoCarga
  assert.match(avisoConexion({ cargado: true, error: 'timeout' }), /No se pudo actualizar/);
});


test('duracionDesde usa segundos, minutos, horas y días según corresponda', () => {
  const ahora = Date.parse('2026-11-28T12:00:00Z');
  const antes = (s) => new Date(ahora - s * 1000).toISOString();
  assert.equal(duracionDesde(antes(45), ahora), '45 s');
  assert.equal(duracionDesde(antes(12 * 60), ahora), '12 min');
  assert.equal(duracionDesde(antes(3 * 3600 + 20 * 60), ahora), '3 h 20 min');
  assert.equal(duracionDesde(antes(2 * 3600), ahora), '2 h');
  assert.equal(duracionDesde(antes(2 * 86400 + 4 * 3600), ahora), '2 d 4 h');
  assert.equal(duracionDesde(null, ahora), null);
});