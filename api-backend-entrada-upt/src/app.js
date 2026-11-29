import { crearEnrutadorUbicacionSeguridad } from './modulos/seguridad_operativa/seguridad_operativa.js';
import { crearRutasOperacionSeguridad, crearRutasIncidencias } from './modulos/control_acceso/control_acceso.rutas.js';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { entorno } from './config/env.js';
import { manejarErrores, rutaNoEncontrada } from './middleware/manejo_errores.js';
import { crearRequerirAutenticacion } from './middleware/requerir_autenticacion.js';
import { validarTipoContenidoJson } from './middleware/validar_solicitud.js';
import { crearEnrutadorAdministracion } from './modulos/administracion/rutas/administracion.rutas.js';
import { RepositorioAutenticacionMariaDb } from './modulos/autenticacion/repositorios/repositorio_autenticacion_mariadb.js';
import { crearEnrutadorAutenticacion } from './modulos/autenticacion/rutas/autenticacion.rutas.js';
import { crearServicioAutenticacion } from './modulos/autenticacion/servicios/autenticacion.servicio.js';
import { crearEnrutadorCodigosQr } from './modulos/codigos_qr/rutas/codigos_qr.rutas.js';
import { crearEnrutadorIdentidadDigital } from './modulos/identidad_digital/rutas/identidad_digital.rutas.js';
import { crearEnrutadorIngresos } from './modulos/ingresos/rutas/ingresos.rutas.js';
import { crearEnrutadorNotificaciones } from './modulos/notificaciones/rutas/notificaciones.rutas.js';
import { crearEnrutadorRegistroEstudiante } from './modulos/registro_estudiante/rutas/registro_estudiante.rutas.js';
import { enrutadorSalud } from './routes/salud.rutas.js';
import { crearRutasCuenta } from './modulos/cuenta/cuenta.rutas.js';
import { RepositorioEliminacionCuenta } from './modulos/cuenta/eliminacion.repositorio.js';
import { ServicioEliminacionCuenta } from './modulos/cuenta/eliminacion.servicio.js';
import { ServicioEliminacionIntranet } from './modulos/cuenta/eliminacion_intranet.servicio.js';
import { ServicioIntranetUpt } from './modulos/registro_estudiante/servicios/intranet_upt.servicio.js';

export function crearAplicacion({
  configuracionAutenticacion = entorno.autenticacion,
  entornoEjecucion = entorno.nodeEnv,
  repositorioAutenticacion,
  repositorioAdministracionOperativa,
  repositorioCodigosQr,
  repositorioIdentidadDigital,
  repositorioIngresos,
  repositorioNotificaciones,
  repositorioRegistroEstudiante,
  repositorioUsuarios,
  servicioGoogle,
  servicioIntranet,
  servicioEliminacion,
  soloIntranet = true,
  sinGeocerca = true,
  configuracionEliminacion = entorno.eliminacionCuenta,
  configuracionGoogle = entorno.google,
  registrarSolicitudes = entornoEjecucion !== 'test',
} = {}) {
  const aplicacion = express();
  const proveedorIntranet = servicioIntranet ?? new ServicioIntranetUpt();
  const repositorioSesiones = repositorioAutenticacion
    ?? new RepositorioAutenticacionMariaDb();
  const servicioAutenticacion = crearServicioAutenticacion(
    repositorioSesiones,
    configuracionAutenticacion,
  );
  const requerirAutenticacion = crearRequerirAutenticacion(
    servicioAutenticacion,
  );

  aplicacion.disable('x-powered-by');
  if (process.env.TRUST_PROXY_HOPS === '1') aplicacion.set('trust proxy', 1);
  aplicacion.use(helmet());
  aplicacion.use(cors({ origin: entorno.corsOrigin }));
  aplicacion.use(validarTipoContenidoJson);
  aplicacion.use(express.json({ limit: '1mb' }));
  aplicacion.use(express.urlencoded({ extended: false }));

  if (registrarSolicitudes) {
    morgan.token('ruta-segura', (solicitud) => solicitud.route?.path ?? '/ruta-no-encontrada');
    aplicacion.use(morgan(':method :ruta-segura :status :response-time ms'));
  }
  aplicacion.use('/api', (_solicitud, respuesta, siguiente) => {
    respuesta.set('Cache-Control', 'no-store');
    siguiente();
  });

  aplicacion.get('/api', (_solicitud, respuesta) => {
    respuesta.json({
      nombre: 'API Entrada UPT',
      version: '1.0.0',
      autenticacion_estudiante: soloIntranet ? 'INTRANET' : 'INTRANET_GOOGLE',
      geocerca: !sinGeocerca,
      eliminacion_cuenta_plazo_dias: soloIntranet ? 30 : 0,
    });
  });

  aplicacion.use('/api/salud', enrutadorSalud);
  const proveedorEliminacion = servicioEliminacion ?? (soloIntranet
    ? new ServicioEliminacionIntranet({ repositorio: new RepositorioEliminacionCuenta(), servicioIntranet: proveedorIntranet })
    : new ServicioEliminacionCuenta({
    repositorio: new RepositorioEliminacionCuenta(), configuracion: configuracionEliminacion,
  }));
  aplicacion.use('/api/cuenta', crearRutasCuenta(proveedorEliminacion, { soloIntranet }));
  // Se conserva temporalmente mientras los clientes migran a la ruta en español.
  aplicacion.use('/api/health', enrutadorSalud);
  aplicacion.use('/api/seguridad', crearEnrutadorUbicacionSeguridad(requerirAutenticacion, { sinGeocerca }));
  aplicacion.use('/api/seguridad', crearRutasOperacionSeguridad(requerirAutenticacion, { sinGeocerca }));
  aplicacion.use('/api/ingresos', crearRutasIncidencias(requerirAutenticacion));
  aplicacion.use(
    '/api/autenticacion',
    crearEnrutadorAutenticacion({
      servicio: servicioAutenticacion,
      requerirAutenticacion,
    }),
  );
  aplicacion.use(
    '/api/identidad-digital',
    crearEnrutadorIdentidadDigital({
      requerirAutenticacion,
      repositorio: repositorioIdentidadDigital,
    }),
  );
  aplicacion.use(
    '/api/codigos-qr',
    crearEnrutadorCodigosQr({
      sinGeocerca,
      requerirAutenticacion,
      repositorio: repositorioCodigosQr,
    }),
  );
  aplicacion.use(
    '/api/ingresos',
    crearEnrutadorIngresos({
      sinGeocerca,
      requerirAutenticacion,
      repositorio: repositorioIngresos,
    }),
  );
  aplicacion.use(
    '/api/notificaciones',
    crearEnrutadorNotificaciones({
      requerirAutenticacion,
      repositorio: repositorioNotificaciones,
    }),
  );
  aplicacion.use(
    '/api/administracion',
    crearEnrutadorAdministracion({
      requerirAutenticacion,
      repositorioAdministracionOperativa,
      repositorioUsuarios,
    }),
  );
  aplicacion.use(
    '/api/registro-estudiante',
    crearEnrutadorRegistroEstudiante({
      servicioIntranet: proveedorIntranet,
      soloIntranet,
      servicioGoogle,
      configuracionGoogle,
      repositorio: repositorioRegistroEstudiante,
      servicioAutenticacion,
    }),
  );

  aplicacion.use(rutaNoEncontrada);
  aplicacion.use(manejarErrores);

  return aplicacion;
}

export const app = crearAplicacion();
