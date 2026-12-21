import { pool } from '../../config/database.js';

// Las entregas/devoluciones del ERP son la fuente de movimientos posteriores.
// Una edición o eliminación se refleja al consultar, sin mantener copias desfasadas.
const movimientosSql = `
  SELECT id, BTRIM(dni) AS dni, fecha, NULLIF(BTRIM(modelo), '') AS modelo,
         NULLIF(BTRIM(marca), '') AS marca, serie,
         CASE WHEN LOWER(BTRIM(tipo_movimiento)) IN ('devolución', 'devolucion')
              THEN 'Devolución' ELSE 'Entrega' END AS movimiento
  FROM entregas_ti
  WHERE UPPER(BTRIM(equipo_tipo)) = 'PULSERA'
    AND NULLIF(BTRIM(dni), '') IS NOT NULL
    AND LOWER(BTRIM(COALESCE(tipo_movimiento, ''))) IN ('', 'entrega', 'devolución', 'devolucion')
`;

const maestroSql = `
  WITH movimientos AS (${movimientosSql}),
  conductores AS (
    SELECT dni FROM maestro_pulseras_base
    UNION
    SELECT BTRIM(dni) FROM personal
    WHERE LOWER(BTRIM(estado)) = 'activo' AND cargo ILIKE '%conductor%'
      AND NULLIF(BTRIM(dni), '') IS NOT NULL
  ),
  vigente AS (
    SELECT c.dni, p.id AS persona_id,
           COALESCE(p.nombre_completo, b.nombre) AS nombre,
           COALESCE(NULLIF(BTRIM(p.operacion), ''), NULLIF(BTRIM(p.area), ''), b.operacion) AS operacion,
           p.cargo, COALESCE(p.estado, 'No vinculado') AS estado_personal,
           b.modelo AS modelo_base, b.fecha_entrega AS entrega_base, b.fecha_renovacion AS renovacion_base,
           b.estado_inicial, m.id AS movimiento_id, m.movimiento,
           m.fecha AS fecha_movimiento,
           CASE WHEN m.movimiento = 'Devolución' THEN
             CASE WHEN e.fecha >= COALESCE(b.fecha_entrega, e.fecha) THEN e.modelo ELSE b.modelo END
             ELSE m.modelo END AS modelo_erp,
           CASE WHEN m.movimiento = 'Devolución' THEN
             GREATEST(e.fecha, b.fecha_entrega) ELSE m.fecha END AS entrega_erp,
           CASE WHEN m.movimiento = 'Devolución' AND (e.fecha IS NULL OR e.fecha < b.fecha_entrega)
             THEN b.fecha_renovacion
             WHEN m.movimiento = 'Devolución' THEN (e.fecha + INTERVAL '2 years')::date
             ELSE (m.fecha + INTERVAL '2 years')::date END AS renovacion_erp
    FROM conductores c
    LEFT JOIN maestro_pulseras_base b ON b.dni = c.dni
    LEFT JOIN personal p ON p.dni = c.dni
    LEFT JOIN LATERAL (
      SELECT * FROM movimientos
      WHERE dni = c.dni AND fecha IS NOT NULL
        AND (
          b.dni IS NULL OR b.estado_inicial = 'Sin registro' OR
          fecha >= CASE WHEN b.estado_inicial = 'Devuelta' OR b.fecha_entrega IS NULL
                        THEN b.fecha_corte ELSE b.fecha_entrega END
        )
      ORDER BY fecha DESC, id DESC LIMIT 1
    ) m ON TRUE
    LEFT JOIN LATERAL (
      SELECT * FROM movimientos
      WHERE dni = c.dni AND fecha IS NOT NULL AND movimiento = 'Entrega'
        AND (fecha, id) <= (m.fecha, m.id)
      ORDER BY fecha DESC, id DESC LIMIT 1
    ) e ON m.movimiento = 'Devolución'
  ),
  asignaciones AS (
    SELECT dni, persona_id, nombre, operacion, cargo, estado_personal,
           CASE WHEN movimiento_id IS NULL THEN modelo_base ELSE modelo_erp END AS modelo,
           CASE WHEN movimiento_id IS NULL THEN entrega_base ELSE entrega_erp END AS fecha_entrega,
           CASE WHEN movimiento_id IS NULL THEN renovacion_base ELSE renovacion_erp END AS fecha_renovacion,
           CASE WHEN movimiento = 'Devolución' THEN 'Devuelta'
                WHEN movimiento = 'Entrega' THEN 'Asignada'
                ELSE COALESCE(estado_inicial, 'Sin registro') END AS asignacion,
           CASE WHEN movimiento_id IS NOT NULL THEN 'ERP'
                WHEN estado_inicial IS NOT NULL THEN 'Excel inicial' ELSE 'Personal' END AS fuente
    FROM vigente
  )
  SELECT dni, persona_id, nombre, operacion, cargo, estado_personal, modelo,
         fecha_entrega::text, fecha_renovacion::text, fuente,
         CASE WHEN asignacion <> 'Asignada' THEN asignacion
              WHEN fecha_renovacion IS NULL THEN 'Vigente (sin fecha)'
              WHEN fecha_renovacion < (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date THEN 'Renovación vencida'
              WHEN fecha_renovacion <= (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date + 30 THEN 'Por renovar'
              ELSE 'Vigente' END AS estado
  FROM asignaciones
  ORDER BY nombre, dni
`;

export const listarMaestroPulseras = async () => (await pool.query(maestroSql)).rows;

export const listarHistorialPulseras = async dni => {
  const { rows } = await pool.query(`
    WITH movimientos AS (${movimientosSql}),
    historial AS (
      SELECT 'erp-' || id AS clave, id AS entrega_id, fecha, modelo, movimiento,
             'ERP' AS fuente, marca, serie, NULL::text AS revision
      FROM movimientos WHERE dni = $1
      UNION ALL
      SELECT 'excel-' || fila, NULL, fecha, modelo, movimiento, fuente, NULL, NULL, revision
      FROM maestro_pulseras_historial_excel WHERE dni = $1
      UNION ALL
      SELECT 'base-' || dni, NULL, fecha_entrega, modelo, 'Asignación inicial',
             'Excel inicial', NULL, NULL, 'Estado inicial: ' || estado_inicial
      FROM maestro_pulseras_base WHERE dni = $1 AND estado_inicial <> 'Sin registro'
    )
    SELECT clave, entrega_id, fecha::text, modelo, movimiento, fuente, marca, serie, revision
    FROM historial ORDER BY fecha DESC NULLS LAST, entrega_id DESC NULLS LAST, clave
  `, [dni]);
  return rows;
};
