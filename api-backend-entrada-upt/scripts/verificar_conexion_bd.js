import { grupoConexiones } from '../src/config/database.js';
import { entorno } from '../src/config/env.js';
import { describirErrorBaseDatos } from '../src/config/diagnostico_bd.js';

const tablasRequeridas = [
  'asignaciones_seguridad',
  'configuraciones_sistema',
  'credenciales_acceso',
  'dispositivos',
  'eliminaciones_programadas',
  'intentos_inicio_sesion',
  'migraciones_aplicadas',
  'notificaciones_usuario',
  'perfiles_academicos',
  'puntos_acceso',
  'registros_acceso',
  'registros_auditoria',
  'roles',
  'sesiones',
  'usos_codigos_offline',
  'usuarios',
  'usuarios_roles',
];

try {
  const [servidor] = await grupoConexiones.query(
    'SELECT DATABASE() AS base_datos, VERSION() AS version',
  );
  const tablas = await grupoConexiones.query('SHOW TABLES');
  const nombres = new Set(tablas.map((tabla) => Object.values(tabla)[0]));
  const faltantes = tablasRequeridas.filter((nombre) => !nombres.has(nombre));

  console.log(`Conexión correcta: ${entorno.db.host}:${entorno.db.port}`);
  console.log(`Base de datos: ${servidor.base_datos}; servidor: ${servidor.version}`);
  if (faltantes.length > 0) {
    console.error(`Faltan tablas requeridas: ${faltantes.join(', ')}`);
    process.exitCode = 1;
  } else {
    console.log(`Las ${tablasRequeridas.length} tablas requeridas están disponibles.`);
  }
} catch (error) {
  console.error('No se pudo conectar a la base de datos.');
  console.error(describirErrorBaseDatos(error));
  process.exitCode = 1;
} finally {
  await grupoConexiones.end();
}
