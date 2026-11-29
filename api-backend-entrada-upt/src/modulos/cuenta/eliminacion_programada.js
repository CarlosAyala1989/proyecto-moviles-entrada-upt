import { grupoConexiones } from '../../config/database.js';
import { borrarRestriccionDefinitiva } from '../../seguridad/restricciones_identidad_eliminada.js';
import { RepositorioEliminacionCuenta } from './eliminacion.repositorio.js';

// La cola vive en SQL: reinicios o despliegues no pierden solicitudes confirmadas.
export async function ejecutarEliminacionesProgramadas(pool = grupoConexiones) {
  const conexion = await pool.getConnection();
  let nombreBloqueo;
  let adquirido = false;
  let borradas = 0;
  try {
    const [base] = await conexion.query('SELECT DATABASE() AS nombre');
    nombreBloqueo = `upt:borrado:${base.nombre}`.slice(0, 64);
    const [bloqueo] = await conexion.query('SELECT GET_LOCK(?, 0) AS obtenido', [nombreBloqueo]);
    if (Number(bloqueo.obtenido) !== 1) return 0;
    adquirido = true;
    const repositorio = new RepositorioEliminacionCuenta(pool);
    const pendientes = await conexion.query('SELECT usuario_id FROM eliminaciones_programadas WHERE programada_para <= CURRENT_TIMESTAMP(3) ORDER BY programada_para LIMIT 100');
    for (const pendiente of pendientes) {
      await conexion.beginTransaction();
      try {
        // El mismo orden de bloqueo del registro impide recrear/modificar la identidad durante el borrado.
        const [usuario] = await conexion.query('SELECT * FROM usuarios WHERE id = ? FOR UPDATE', [pendiente.usuario_id]);
        const [vigente] = await conexion.query('SELECT usuario_id FROM eliminaciones_programadas WHERE usuario_id = ? AND programada_para <= CURRENT_TIMESTAMP(3) FOR UPDATE', [pendiente.usuario_id]);
        if (usuario && vigente) {
          await borrarRestriccionDefinitiva(conexion, usuario.codigo_institucional);
          await conexion.query(
            `UPDATE solicitudes_eliminacion_cuenta SET estado = CASE WHEN programada_para IS NULL THEN 'ERROR' ELSE 'COMPLETADA' END,
             error_codigo = CASE WHEN programada_para IS NULL THEN 'CUENTA_ELIMINADA' ELSE NULL END,
             completada_en = CURRENT_TIMESTAMP(3), usuario_id = NULL WHERE usuario_id = ?`, [usuario.id],
          );
          await repositorio.borrarDatos(conexion, usuario);
          borradas++;
        }
        await conexion.commit();
      } catch (error) { await conexion.rollback(); throw error; }
    }
    return borradas;
  } finally {
    if (adquirido) await conexion.query('SELECT RELEASE_LOCK(?)', [nombreBloqueo]).catch(() => {});
    conexion.release();
  }
}
