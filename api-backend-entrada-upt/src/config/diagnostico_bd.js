const indicaciones = {
  ENOTFOUND: 'No se resolvió DB_HOST. Comprueba el host interno y que API y MySQL compartan la red de Dokploy.',
  EAI_AGAIN: 'Falló temporalmente la resolución de DB_HOST. Comprueba el DNS y la red compartida de Dokploy.',
  ECONNREFUSED: 'MySQL rechazó la conexión. Comprueba que esté iniciado y usa su host interno con DB_PORT=3306 en Dokploy.',
  ETIMEDOUT: 'Se agotó el tiempo de conexión. Comprueba la red compartida, el host interno y el puerto de MySQL.',
  ER_CONNECTION_TIMEOUT: 'Se agotó el tiempo de conexión. Comprueba la red compartida, el host interno y el puerto de MySQL.',
  ER_ACCESS_DENIED_ERROR: 'MySQL rechazó las credenciales. Comprueba DB_USER, DB_PASSWORD y los permisos del usuario.',
  ER_DBACCESS_DENIED_ERROR: 'El usuario no tiene acceso a DB_DATABASE. Comprueba los permisos de esa base.',
  ER_BAD_DB_ERROR: 'DB_DATABASE no existe en el servidor MySQL seleccionado.',
  ER_CANNOT_RETRIEVE_RSA_KEY: 'MySQL requiere su clave RSA. Comprueba DB_CACHING_RSA_PUBLIC_KEY o DB_ALLOW_PUBLIC_KEY_RETRIEVAL en la red interna.',
  ER_GET_CONNECTION_TIMEOUT: 'El pool no obtuvo una conexión. Comprueba la conectividad de MySQL con npm run verificar:bd.',
};

// El conector envuelve errores de red en cause y, a veces, en AggregateError.
// Sólo se imprimen códigos; los mensajes originales pueden contener SQL o datos.
export function describirErrorBaseDatos(error) {
  const pendientes = [error];
  const visitados = new Set();
  const codigos = [];
  while (pendientes.length > 0 && visitados.size < 20) {
    const actual = pendientes.shift();
    if (!actual || typeof actual !== 'object' || visitados.has(actual)) continue;
    visitados.add(actual);
    if (typeof actual.code === 'string' && /^[A-Z][A-Z0-9_]{0,63}$/u.test(actual.code)) {
      if (!codigos.includes(actual.code)) codigos.push(actual.code);
    }
    pendientes.push(actual.cause);
    if (Array.isArray(actual.errors)) pendientes.push(...actual.errors);
  }
  const causa = codigos.findLast((codigo) => Object.hasOwn(indicaciones, codigo));
  const indicacion = indicaciones[causa]
    ?? 'Comprueba la configuración de la base y las migraciones. Ejecuta npm run verificar:bd desde la API.';
  return `Códigos: ${codigos.join(' -> ') || 'ERROR_BASE_DATOS'}. ${indicacion}`;
}
