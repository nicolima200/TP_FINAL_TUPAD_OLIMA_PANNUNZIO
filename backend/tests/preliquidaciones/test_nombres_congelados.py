"""Nombres congelados en el snapshot (#52, sobre la corrección de #51).

Una versión generada guarda el nombre del concepto (preliquidacion_detalle.concepto_nombre)
y el del propietario (reparto.propietario_nombre). Si después se renombra el concepto o el
propietario, la versión ya generada se tiene que seguir viendo igual que cuando se emitió.

Caso: generar v1 → renombrar el concepto y el propietario → consultar v1 → los nombres
originales siguen iguales. Una v2 generada después del renombre sí usa los nombres nuevos.
"""
import uuid
from datetime import date

import pytest
from sqlalchemy import text

from app.core.db import get_engine

SEP = date(2026, 9, 1)
PERIODO = "2026-09-01"


@pytest.fixture
def escenario(crear_usuario, make_token, auth):
    """Propiedad con un concepto (TGI, $1.000 cargado en septiembre) y 2 propietarios al 50/50.

    Las tablas del snapshot son inmutables (triggers). Para limpiar, el cierre usa
    session_replication_role = replica, que apaga los triggers SOLO en esa conexión
    de la base de pruebas.
    """
    uid = crear_usuario("operador")
    sufijo = uuid.uuid4().hex[:8]
    with get_engine().begin() as conn:
        prop = conn.execute(text("INSERT INTO propiedad (direccion) VALUES (:d) RETURNING id"),
                            {"d": f"Calle de prueba {sufijo}"}).scalar_one()
        concepto = conn.execute(text("INSERT INTO concepto (nombre) VALUES (:n) RETURNING id"),
                                {"n": f"TGI {sufijo}"}).scalar_one()
        cp = conn.execute(text("""INSERT INTO concepto_propiedad (propiedad_id, concepto_id)
                                  VALUES (:p, :c) RETURNING id"""),
                          {"p": prop, "c": concepto}).scalar_one()
        conn.execute(text("""INSERT INTO checklist_periodo (propiedad_id, periodo, concepto_propiedad_id, estado)
                             VALUES (:p, :per, :cp, 'cargado')"""),
                     {"p": prop, "per": SEP, "cp": cp})
        conn.execute(text("""INSERT INTO importe_mensual (concepto_propiedad_id, periodo, importe, cargado_por)
                             VALUES (:cp, :per, 1000.00, :u)"""),
                     {"cp": cp, "per": SEP, "u": uid})
        propietarios = []
        for letra in ("A", "B"):
            propietario = conn.execute(text("""INSERT INTO propietario (nombre, cuit_dni)
                                               -- CUIT al azar de 11 dígitos: el CUIT/DNI es obligatorio y único
                                               VALUES (:n, lpad((random() * 1e11)::bigint::text, 11, '0')) RETURNING id"""),
                                       {"n": f"Propietario {letra} {sufijo}"}).scalar_one()
            conn.execute(text("""INSERT INTO propiedad_propietario (propiedad_id, propietario_id, porcentaje)
                                 VALUES (:p, :o, 50)"""), {"p": prop, "o": propietario})
            propietarios.append(propietario)

    yield {"headers": auth(make_token(uid)), "propiedad_id": str(prop), "sufijo": sufijo,
           "concepto_id": str(concepto), "propietario_id": str(propietarios[0])}

    with get_engine().begin() as conn:
        conn.execute(text("SET LOCAL session_replication_role = replica"))
        ids = conn.execute(text("SELECT id FROM preliquidacion WHERE propiedad_id = :p"),
                           {"p": prop}).scalars().all()
        for tabla in ("reparto", "preliquidacion_advertencia", "preliquidacion_detalle"):
            conn.execute(text(f"DELETE FROM {tabla} WHERE preliquidacion_id = ANY(:ids)"), {"ids": ids})
        conn.execute(text("DELETE FROM preliquidacion WHERE propiedad_id = :p"), {"p": prop})
        conn.execute(text("DELETE FROM importe_mensual WHERE concepto_propiedad_id = :cp"), {"cp": cp})
        conn.execute(text("DELETE FROM checklist_periodo WHERE propiedad_id = :p"), {"p": prop})
        conn.execute(text("DELETE FROM propiedad_propietario WHERE propiedad_id = :p"), {"p": prop})
        conn.execute(text("DELETE FROM concepto_propiedad WHERE propiedad_id = :p"), {"p": prop})
        conn.execute(text("DELETE FROM concepto WHERE id = :c"), {"c": concepto})
        conn.execute(text("DELETE FROM propietario WHERE id = ANY(:ids)"), {"ids": propietarios})
        conn.execute(text("DELETE FROM propiedad WHERE id = :p"), {"p": prop})


def _generar(client, esc):
    r = client.post("/preliquidaciones", headers=esc["headers"],
                    json={"propiedad_id": esc["propiedad_id"], "periodo": PERIODO})
    assert r.status_code == 201, r.text
    return r.json()


def _consultar(client, esc, preliquidacion_id):
    r = client.get(f"/preliquidaciones/{preliquidacion_id}", headers=esc["headers"])
    assert r.status_code == 200, r.text
    return r.json()


def _vigente(client, esc):
    r = client.get("/preliquidaciones/vigente", headers=esc["headers"],
                   params={"propiedad_id": esc["propiedad_id"], "periodo": PERIODO})
    assert r.status_code == 200, r.text
    return r.json()


def _renombrar(client, esc):
    """Renombra el concepto y el propietario A con los endpoints de la aplicación."""
    s = esc["sufijo"]
    r = client.patch(f"/conceptos/{esc['concepto_id']}", headers=esc["headers"],
                     json={"nombre": f"Tasa General de Inmuebles {s}"})
    assert r.status_code == 200, r.text
    r = client.patch(f"/propietarios/{esc['propietario_id']}", headers=esc["headers"],
                     json={"nombre": f"Propietario A renombrado {s}"})
    assert r.status_code == 200, r.text


def _nombres(version):
    """(nombres de concepto del detalle, nombres de propietario del reparto)."""
    return ([d["concepto"] for d in version["detalle"]],
            sorted(c["nombre"] for c in version["reparto"]))


def test_la_version_guarda_los_nombres_en_el_snapshot(client, escenario):
    s = escenario["sufijo"]
    v1 = _generar(client, escenario)

    assert _nombres(v1) == ([f"TGI {s}"], [f"Propietario A {s}", f"Propietario B {s}"])
    with get_engine().connect() as conn:
        conceptos = conn.execute(text("""SELECT concepto_nombre FROM preliquidacion_detalle
                                         WHERE preliquidacion_id = :id"""),
                                 {"id": v1["id"]}).scalars().all()
        propietarios = conn.execute(text("""SELECT propietario_nombre FROM reparto
                                            WHERE preliquidacion_id = :id ORDER BY propietario_nombre"""),
                                    {"id": v1["id"]}).scalars().all()
    assert conceptos == [f"TGI {s}"]
    assert propietarios == [f"Propietario A {s}", f"Propietario B {s}"]


def test_renombrar_concepto_y_propietario_no_cambia_la_version_1(client, escenario):
    v1 = _generar(client, escenario)
    antes_por_id = _consultar(client, escenario, v1["id"])
    antes_vigente = _vigente(client, escenario)

    _renombrar(client, escenario)

    # La versión 1 se ve exactamente igual que cuando se emitió, por id y como vigente.
    assert _consultar(client, escenario, v1["id"]) == antes_por_id == v1
    assert _vigente(client, escenario) == antes_vigente == v1


def test_una_version_nueva_usa_los_nombres_nuevos_y_la_1_conserva_los_originales(client, escenario):
    s = escenario["sufijo"]
    v1 = _generar(client, escenario)
    _renombrar(client, escenario)

    v2 = _generar(client, escenario)

    assert v2["version"] == 2
    assert _nombres(v2) == ([f"Tasa General de Inmuebles {s}"],
                            [f"Propietario A renombrado {s}", f"Propietario B {s}"])
    assert _nombres(_consultar(client, escenario, v1["id"])) == (
        [f"TGI {s}"], [f"Propietario A {s}", f"Propietario B {s}"])
