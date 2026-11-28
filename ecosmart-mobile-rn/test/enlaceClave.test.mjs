import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerEnlaceClave } from '../src/utils/enlaceClave.js';

test('leerEnlaceClave reconoce el enlace de restablecer contraseña', () => {
  assert.deepEqual(leerEnlaceClave('?mode=resetPassword&oobCode=abc123&apiKey=x&lang=es'), { codigo: 'abc123' });
});

test('leerEnlaceClave ignora otras direcciones', () => {
  assert.equal(leerEnlaceClave(''), null);
  assert.equal(leerEnlaceClave('?mode=verifyEmail&oobCode=abc'), null);
  assert.equal(leerEnlaceClave('?mode=resetPassword'), null);
});