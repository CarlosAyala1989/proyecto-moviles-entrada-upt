import { grupoConexiones } from '../src/config/database.js';
import { depurarDatosEstudiantes } from '../src/modulos/cuenta/retencion.js';
import { ejecutarEliminacionesProgramadas } from '../src/modulos/cuenta/eliminacion_programada.js';

try {
  const borradas = await ejecutarEliminacionesProgramadas();
  await depurarDatosEstudiantes();
  console.log(`Depuración completada; ${borradas} eliminaciones programadas ejecutadas.`);
} catch {
  console.error('No se pudo completar la depuración. Verifica las migraciones y la conexión.');
  process.exitCode = 1;
} finally { await grupoConexiones.end(); }
