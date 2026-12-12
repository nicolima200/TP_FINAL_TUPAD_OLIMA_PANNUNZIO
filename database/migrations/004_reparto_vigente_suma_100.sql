-- Migración 004: la base rechaza un reparto vigente que no sume 100.
-- Hasta ahora la suma = 100 solo la validaba el backend: un INSERT directo en
-- propiedad_propietario podía dejar una propiedad en 60 + 30. Esta migración agrega
-- un trigger de restricción que se controla al hacer COMMIT (DEFERRABLE INITIALLY
-- DEFERRED), así el reemplazo del backend (borrar e insertar en una transacción) sigue
-- funcionando igual.
--
-- esquema_completo.sql ya incluye el trigger. Se puede ejecutar más de una vez sin error.
--
-- Si alguna propiedad ya tiene un reparto que no suma 100, la migración se cancela y
-- muestra cuáles son: hay que corregirlas (desde la pantalla de reparto) y volver a ejecutarla.
BEGIN;

DO $$
DECLARE
    v_invalidas TEXT;
BEGIN
    SELECT string_agg(format('%s (suma %s)', propiedad_id, suma), ', ') INTO v_invalidas
    FROM (
        SELECT propiedad_id, SUM(porcentaje) AS suma
        FROM propiedad_propietario
        GROUP BY propiedad_id
        HAVING SUM(porcentaje) <> 100
    ) invalidas;

    IF v_invalidas IS NOT NULL THEN
        RAISE EXCEPTION 'Hay propiedades cuyo reparto no suma 100: %', v_invalidas;
    END IF;
END;
$$;

DROP TRIGGER IF EXISTS tg_propiedad_propietario_suma_100 ON propiedad_propietario;

CREATE OR REPLACE FUNCTION validar_suma_reparto_vigente() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_propiedad UUID;
    v_suma      NUMERIC;
BEGIN
    FOREACH v_propiedad IN ARRAY ARRAY[
        CASE WHEN TG_OP <> 'DELETE' THEN NEW.propiedad_id END,
        CASE WHEN TG_OP <> 'INSERT' THEN OLD.propiedad_id END
    ] LOOP
        CONTINUE WHEN v_propiedad IS NULL;
        SELECT SUM(porcentaje) INTO v_suma
        FROM propiedad_propietario
        WHERE propiedad_id = v_propiedad;
        -- NULL = la propiedad se quedo sin filas: es valido (todavia no tiene reparto).
        IF v_suma IS NOT NULL AND v_suma <> 100 THEN
            RAISE EXCEPTION 'Los porcentajes de la propiedad % suman % y deben sumar 100',
                v_propiedad, v_suma
                USING ERRCODE = 'check_violation';
        END IF;
    END LOOP;
    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER tg_propiedad_propietario_suma_100
    AFTER INSERT OR UPDATE OR DELETE ON propiedad_propietario
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION validar_suma_reparto_vigente();

COMMIT;
