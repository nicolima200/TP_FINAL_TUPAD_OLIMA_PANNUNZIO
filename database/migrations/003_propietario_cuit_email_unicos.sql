-- Migración 003: CUIT/DNI y email de propietario únicos.
-- El CUIT/DNI se compara solo por sus dígitos ('20-12345678-9' = '20123456789') y el
-- email sin distinguir mayúsculas. Los NULL no cuentan: varios propietarios pueden no
-- tener email o CUIT/DNI.
--
-- esquema_completo.sql ya incluye los dos índices: en una base nueva esta migración no
-- cambia nada. Se puede ejecutar más de una vez sin error.
--
-- Si ya hay propietarios repetidos, la migración se cancela y muestra cuáles son:
-- hay que corregirlos a mano (editar o desactivar uno) y volver a ejecutarla.
BEGIN;

DO $$
DECLARE
    v_repetidos TEXT;
BEGIN
    SELECT string_agg(format('%s %s', campo, valor), ', ') INTO v_repetidos
    FROM (
        SELECT campo, valor
        FROM (
            SELECT 'cuit_dni' AS campo,
                   NULLIF(regexp_replace(cuit_dni, '[^0-9]', '', 'g'), '') AS valor
            FROM propietario
            UNION ALL
            SELECT 'email', lower(email) FROM propietario
        ) todos
        WHERE valor IS NOT NULL
        GROUP BY campo, valor
        HAVING count(*) > 1
    ) repetidos;

    IF v_repetidos IS NOT NULL THEN
        RAISE EXCEPTION 'Hay propietarios repetidos (%); corregirlos antes de migrar', v_repetidos;
    END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_propietario_cuit_dni
    ON propietario (NULLIF(regexp_replace(cuit_dni, '[^0-9]', '', 'g'), ''));
CREATE UNIQUE INDEX IF NOT EXISTS uq_propietario_email_ci ON propietario (lower(email));

COMMIT;
