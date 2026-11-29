-- La confirmación revoca el acceso; el borrado definitivo se ejecuta a los 30 días.
-- PROCESANDO + programada_para se expone como PROGRAMADA en la API.
ALTER TABLE solicitudes_eliminacion_cuenta ADD COLUMN programada_para DATETIME(3) NULL;

CREATE TABLE eliminaciones_programadas (
  usuario_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  solicitada_en DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  programada_para DATETIME(3) NOT NULL,
  KEY idx_eliminaciones_programadas_fecha (programada_para),
  CONSTRAINT fk_eliminacion_programada_usuario FOREIGN KEY (usuario_id)
    REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
