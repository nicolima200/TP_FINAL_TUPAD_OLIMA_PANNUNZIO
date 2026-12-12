"""F0-06: la base de pruebas sale de esquema_completo.sql, con sus triggers."""
import uuid
from decimal import Decimal

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError


def test_esquema_cargado_desde_sql(db):
    filas = db.connection().execute(text(
        "SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public'"
    )).all()
    assert len(filas) == 14
    assert all(rls for _, rls in filas)

    roles = db.connection().execute(text("SELECT nombre FROM rol ORDER BY nombre")).scalars().all()
    assert roles == ["admin", "operador"]


@pytest.mark.parametrize("sentencia", [
    "UPDATE preliquidacion SET importe_total = 0 WHERE id = :id",
    "DELETE FROM preliquidacion WHERE id = :id",
])
def test_trigger_rechaza_modificar_preliquidacion(db, crear_usuario, sentencia):
    uid = crear_usuario()
    conn = db.connection()
    propiedad_id = conn.execute(
        text("INSERT INTO propiedad (direccion) VALUES ('Calle Falsa 123') RETURNING id")
    ).scalar()
    pre_id = conn.execute(
        text("""INSERT INTO preliquidacion (propiedad_id, periodo, importe_total, generado_por)
                VALUES (:p, '2026-09-01', :total, :u) RETURNING id"""),
        {"p": propiedad_id, "total": Decimal("1000.00"), "u": uid},
    ).scalar()
    assert isinstance(pre_id, uuid.UUID)

    with pytest.raises(DBAPIError, match="inmutable"):
        conn.execute(text(sentencia), {"id": pre_id})
    # Sin commit: el fixture db descarta todo al cerrar.

# --- Reparto vigente: la base exige que sume 100 ---------------------------------

def _propiedad_con_propietarios(conn, cantidad: int):
    propiedad_id = conn.execute(
        text("INSERT INTO propiedad (direccion) VALUES ('Calle Falsa 123') RETURNING id")
    ).scalar()
    propietarios = [conn.execute(text("""INSERT INTO propietario (nombre, cuit_dni)
                                         -- CUIT al azar de 11 dígitos: el CUIT/DNI es obligatorio y único
                                         VALUES (:n, lpad((random() * 1e11)::bigint::text, 11, '0')) RETURNING id"""),
                                 {"n": f"Propietario {i}"}).scalar()
                    for i in range(cantidad)]
    return propiedad_id, propietarios


def _insertar(conn, propiedad_id, propietario_id, porcentaje):
    conn.execute(text("""INSERT INTO propiedad_propietario (propiedad_id, propietario_id, porcentaje)
                         VALUES (:p, :o, :pct)"""),
                 {"p": propiedad_id, "o": propietario_id, "pct": porcentaje})


# El trigger es diferido (se controla al COMMIT). SET CONSTRAINTS ... IMMEDIATE fuerza el
# control en ese momento sin confirmar nada: el fixture db descarta todo al cerrar.
_CONTROLAR = text("SET CONSTRAINTS tg_propiedad_propietario_suma_100 IMMEDIATE")


@pytest.mark.parametrize("porcentajes", [("60.00", "30.00"), ("60.00", "50.00"), ("99.99",)])
def test_insert_directo_que_no_suma_100_se_rechaza(db, porcentajes):
    conn = db.connection()
    propiedad_id, propietarios = _propiedad_con_propietarios(conn, len(porcentajes))
    for propietario_id, porcentaje in zip(propietarios, porcentajes):
        _insertar(conn, propiedad_id, propietario_id, porcentaje)

    with pytest.raises(DBAPIError, match="deben sumar 100"):
        conn.execute(_CONTROLAR)


def test_update_directo_que_rompe_la_suma_se_rechaza(db):
    conn = db.connection()
    propiedad_id, (a, b) = _propiedad_con_propietarios(conn, 2)
    _insertar(conn, propiedad_id, a, "50.00")
    _insertar(conn, propiedad_id, b, "50.00")
    conn.execute(_CONTROLAR)  # 50 + 50: pasa

    # Desde acá el control ya es inmediato: el UPDATE mismo falla.
    with pytest.raises(DBAPIError, match="deben sumar 100"):
        conn.execute(text("UPDATE propiedad_propietario SET porcentaje = 40 "
                          "WHERE propietario_id = :o"), {"o": a})


def test_reemplazo_en_una_transaccion_y_propiedad_sin_filas_pasan(db):
    conn = db.connection()
    propiedad_id, (a, b, c) = _propiedad_con_propietarios(conn, 3)
    _insertar(conn, propiedad_id, a, "100.00")
    conn.execute(_CONTROLAR)

    # Como el backend: borrar todo e insertar el reparto nuevo. En el medio la suma es 0
    # y después 70, pero solo se controla el resultado final (100).
    conn.execute(text("SET CONSTRAINTS tg_propiedad_propietario_suma_100 DEFERRED"))
    conn.execute(text("DELETE FROM propiedad_propietario WHERE propiedad_id = :p"),
                 {"p": propiedad_id})
    _insertar(conn, propiedad_id, b, "70.00")
    _insertar(conn, propiedad_id, c, "30.00")
    conn.execute(_CONTROLAR)

    # Una propiedad sin ninguna fila es válida (todavía no tiene reparto).
    conn.execute(text("DELETE FROM propiedad_propietario WHERE propiedad_id = :p"),
                 {"p": propiedad_id})
    conn.execute(_CONTROLAR)
