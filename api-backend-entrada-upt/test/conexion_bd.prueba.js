import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { describe, it } from 'node:test';
import { describirErrorBaseDatos } from '../src/config/diagnostico_bd.js';

function cargarTiempos(variables = {}) {
  const env = { ...process.env,
    NODE_ENV: 'test', TZ: 'America/Lima', DB_HOST: 'localhost', DB_PORT: '3306',
    DB_DATABASE: 'prueba_configuracion', DB_USER: 'prueba', DB_PASSWORD: 'prueba',
    DB_CONNECT_TIMEOUT_MS: '15000', DB_ACQUIRE_TIMEOUT_MS: '', ...variables,
  };
  if (!env.DB_ACQUIRE_TIMEOUT_MS) delete env.DB_ACQUIRE_TIMEOUT_MS;
  return spawnSync(process.execPath, ['--input-type=module', '-e', `
    import { entorno } from ${JSON.stringify(new URL('../src/config/env.js', import.meta.url).href)};
    console.log(JSON.stringify({ conexion: entorno.db.connectTimeout, espera: entorno.db.acquireTimeout }));
  `], { env, encoding: 'utf8' });
}

describe('Conexión y diagnóstico de base de datos', () => {
  it('espera al menos a que termine la conexión antes de agotar el pool', () => {
    for (const [conexion, espera] of [[15000, 20000], [30000, 35000]]) {
      const resultado = cargarTiempos({ DB_CONNECT_TIMEOUT_MS: String(conexion) });
      assert.equal(resultado.status, 0, resultado.stderr);
      assert.deepEqual(JSON.parse(resultado.stdout), { conexion, espera });
    }
  });

  it('permite ampliar la espera y rechaza una espera menor o igual a la conexión', () => {
    const valido = cargarTiempos({ DB_ACQUIRE_TIMEOUT_MS: '25000' });
    assert.equal(valido.status, 0, valido.stderr);
    assert.deepEqual(JSON.parse(valido.stdout), { conexion: 15000, espera: 25000 });
    for (const espera of ['10000', '15000']) {
      const resultado = cargarTiempos({ DB_ACQUIRE_TIMEOUT_MS: espera });
      assert.notEqual(resultado.status, 0);
      assert.match(resultado.stderr, /DB_ACQUIRE_TIMEOUT_MS debe ser mayor/u);
    }
  });

  it('muestra la causa de red envuelta por el pool y AggregateError', () => {
    const causa = Object.assign(new Error('mensaje privado'), { code: 'ECONNREFUSED' });
    const error = Object.assign(new Error('pool'), {
      code: 'ER_GET_CONNECTION_TIMEOUT', cause: new AggregateError([causa]),
    });
    const diagnostico = describirErrorBaseDatos(error);
    assert.match(diagnostico, /ER_GET_CONNECTION_TIMEOUT -> ECONNREFUSED/u);
    assert.doesNotMatch(diagnostico, /mensaje privado/u);
  });

  it('distingue DNS, credenciales, base inexistente y tiempo de conexión', () => {
    for (const [codigo, mensaje] of [
      ['ENOTFOUND', /ECONN|host/iu],
      ['ER_ACCESS_DENIED_ERROR', /credenciales/u],
      ['ER_BAD_DB_ERROR', /no existe/u],
      ['ER_CONNECTION_TIMEOUT', /tiempo de conexión/u],
    ]) {
      const diagnostico = describirErrorBaseDatos({ code: 'ER_GET_CONNECTION_TIMEOUT', cause: { code: codigo } });
      assert.match(diagnostico, mensaje);
      assert.match(diagnostico, new RegExp(codigo, 'u'));
    }
  });

  it('no imprime SQL, contraseñas ni códigos arbitrarios y tolera causas circulares', () => {
    const error = { message: 'password=secreto SELECT * FROM usuarios', code: 'mysql://usuario:secreto@host' };
    error.cause = error;
    const diagnostico = describirErrorBaseDatos(error);
    assert.match(diagnostico, /ERROR_BASE_DATOS/u);
    assert.doesNotMatch(diagnostico, /secreto|usuarios|mysql/u);
  });
});
