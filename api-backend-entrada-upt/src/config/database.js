import mariadb from 'mariadb';
import { entorno } from './env.js';

export const grupoConexiones = mariadb.createPool({
  host: entorno.db.host,
  port: entorno.db.port,
  database: entorno.db.database,
  user: entorno.db.user,
  password: entorno.db.password,
  connectTimeout: entorno.db.connectTimeout,
  allowPublicKeyRetrieval: entorno.db.allowPublicKeyRetrieval,
  cachingRsaPublicKey: entorno.db.cachingRsaPublicKey,
  connectionLimit: entorno.db.connectionLimit,
  // Lima no aplica horario de verano; el offset evita depender de tablas TZ SQL.
  timezone: '-05:00',
  // Debe superar connectTimeout para conservar la causa del fallo de conexión.
  acquireTimeout: entorno.db.acquireTimeout,
  insertIdAsNumber: true,
  bigIntAsNumber: true,
});

export async function verificarConexionBaseDatos() {
  let conexion;

  try {
    conexion = await grupoConexiones.getConnection();
    await conexion.query('SELECT 1 AS conectado');
  } finally {
    conexion?.release();
  }
}
