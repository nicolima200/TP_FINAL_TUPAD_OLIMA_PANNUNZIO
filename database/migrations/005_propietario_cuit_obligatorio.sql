-- Migración 005: el CUIT/DNI del propietario es obligatorio (NOT NULL).
-- Sin él, dos propietarios con el mismo nombre no se pueden distinguir en la interfaz.
-- Va después de la 003 (CUIT/DNI único).
--
-- esquema_completo.sql ya trae la columna como NOT NULL: en una base nueva esta migración
-- no cambia nada. Se puede ejecutar más de una vez sin error.
--
-- Si hay propietarios sin CUIT/DNI, la migración se cancela y muestra sus nombres:
-- hay que cargarles el CUIT/DNI (desde la pantalla de propietarios) y volver a ejecutarla.
BEGIN;

DO $$
DECLARE
    v_sin_cuit TEXT;
BEGIN
    SELECT string_agg(format('%s (%s)', nombre, id), ', ') INTO v_sin_cuit
    FROM propietario
    WHERE cuit_dni IS NULL OR btrim(cuit_dni) = '';

    IF v_sin_cuit IS NOT NULL THEN
        RAISE EXCEPTION 'Hay propietarios sin CUIT/DNI: %. Cargarlo antes de migrar', v_sin_cuit;
    END IF;
END;
$$;

ALTER TABLE propietario ALTER COLUMN cuit_dni SET NOT NULL;

COMMIT;
