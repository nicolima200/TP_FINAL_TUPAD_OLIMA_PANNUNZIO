-- Migración 002: el snapshot de la preliquidación congela también los nombres.
-- Agrega preliquidacion_detalle.concepto_nombre y reparto.propietario_nombre.
-- Así una versión histórica muestra el nombre que existía al generarla, aunque
-- después se renombre el concepto o el propietario.
--
-- esquema_completo.sql ya incluye las dos columnas: en una base nueva esta migración
-- no cambia nada. Se puede ejecutar más de una vez sin error.
--
-- Las versiones generadas ANTES de esta migración no tenían el nombre guardado: se
-- completan con el nombre actual del concepto y del propietario (es lo mejor que hay).
-- Para eso se deshabilitan los triggers de inmutabilidad SOLO dentro de esta transacción;
-- se vuelven a habilitar antes del COMMIT y un control aborta si quedó alguno apagado.
BEGIN;

ALTER TABLE preliquidacion_detalle ADD COLUMN IF NOT EXISTS concepto_nombre TEXT;
ALTER TABLE reparto                ADD COLUMN IF NOT EXISTS propietario_nombre TEXT;

ALTER TABLE preliquidacion_detalle DISABLE TRIGGER tg_preliquidacion_detalle_inmutable;
ALTER TABLE reparto                DISABLE TRIGGER tg_reparto_inmutable;

UPDATE preliquidacion_detalle d
   SET concepto_nombre = c.nombre
  FROM concepto c
 WHERE c.id = d.concepto_id AND d.concepto_nombre IS NULL;

UPDATE reparto r
   SET propietario_nombre = p.nombre
  FROM propietario p
 WHERE p.id = r.propietario_id AND r.propietario_nombre IS NULL;

ALTER TABLE preliquidacion_detalle ENABLE TRIGGER tg_preliquidacion_detalle_inmutable;
ALTER TABLE reparto                ENABLE TRIGGER tg_reparto_inmutable;

ALTER TABLE preliquidacion_detalle ALTER COLUMN concepto_nombre SET NOT NULL;
ALTER TABLE reparto                ALTER COLUMN propietario_nombre SET NOT NULL;

-- Control: los triggers de inmutabilidad deben quedar habilitados antes de confirmar.
DO $$
DECLARE
    v_deshabilitados INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_deshabilitados
    FROM pg_trigger
    WHERE tgname IN ('tg_preliquidacion_detalle_inmutable', 'tg_reparto_inmutable')
      AND tgenabled = 'D';

    IF v_deshabilitados > 0 THEN
        RAISE EXCEPTION 'Quedaron % triggers de inmutabilidad deshabilitados; se cancela la migración', v_deshabilitados;
    END IF;
END;
$$;

COMMIT;
