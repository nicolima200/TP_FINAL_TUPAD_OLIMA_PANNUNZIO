"""A3 / HU-03: alta y edición de propiedades y propietarios (RN-05).

Cada test crea sus propios datos (prefijo "A3-test") y los borra al terminar:
no depende de la semilla ni deja filas para otros tests.
"""
import uuid

import pytest
from sqlalchemy import text

from app.core.db import get_engine

PREFIJO = "A3-test"


@pytest.fixture
def headers(crear_usuario, make_token, auth):
    return auth(make_token(crear_usuario("operador")))


@pytest.fixture(autouse=True)
def limpiar():
    yield
    with get_engine().begin() as conn:
        conn.execute(text("DELETE FROM propiedad WHERE direccion LIKE :p"), {"p": f"{PREFIJO}%"})
        conn.execute(text("DELETE FROM propietario WHERE nombre LIKE :p"), {"p": f"{PREFIJO}%"})


def _direccion() -> str:
    return f"{PREFIJO} Calle {uuid.uuid4().hex[:8]} 123"


# --- Propiedades ---------------------------------------------------------------

def test_propiedad_nueva_queda_activa(client, headers):
    # Criterio 1 de HU-03.
    r = client.post("/propiedades", json={"direccion": _direccion()}, headers=headers)
    assert r.status_code == 201
    cuerpo = r.json()
    assert cuerpo["estado"] == "activa"
    assert cuerpo["localidad"] is None and cuerpo["fecha_alta"] and cuerpo["id"]
    with get_engine().connect() as conn:
        estado = conn.execute(text("SELECT estado FROM propiedad WHERE id = :i"),
                              {"i": cuerpo["id"]}).scalar_one()
    assert estado == "activa"


def test_propiedad_con_localidad_y_espacios_en_los_bordes(client, headers):
    r = client.post("/propiedades", json={"direccion": f"  {_direccion()}  ",
                                          "localidad": "  Rosario "}, headers=headers)
    assert r.status_code == 201
    assert r.json()["localidad"] == "Rosario"
    assert not r.json()["direccion"].startswith(" ")


@pytest.mark.parametrize("cuerpo", [
    {},
    {"direccion": ""},
    {"direccion": "   "},
    {"direccion": "x", "estado": "borrada"},
])
def test_propiedad_invalida_422(client, headers, cuerpo):
    r = client.post("/propiedades", json=cuerpo, headers=headers)
    assert r.status_code == 422
    assert r.json()["codigo"] == "validacion"


def test_obtener_propiedad_y_aparece_en_la_lista(client, headers):
    creada = client.post("/propiedades", json={"direccion": _direccion()}, headers=headers).json()
    r = client.get(f"/propiedades/{creada['id']}", headers=headers)
    assert r.status_code == 200 and r.json() == creada
    ids = [p["id"] for p in client.get("/propiedades", headers=headers).json()]
    assert creada["id"] in ids


def test_obtener_propiedad_inexistente_404(client, headers):
    r = client.get(f"/propiedades/{uuid.uuid4()}", headers=headers)
    assert r.status_code == 404
    assert r.json()["codigo"] == "propiedad_no_encontrada"


def test_editar_propiedad_solo_cambia_lo_enviado(client, headers):
    creada = client.post("/propiedades", json={"direccion": _direccion(), "localidad": "Rosario"},
                         headers=headers).json()
    r = client.patch(f"/propiedades/{creada['id']}", json={"estado": "inactiva"}, headers=headers)
    assert r.status_code == 200
    assert r.json()["estado"] == "inactiva"
    assert r.json()["direccion"] == creada["direccion"]
    assert r.json()["localidad"] == "Rosario"
    # localidad se puede vaciar enviando null explícito
    r = client.patch(f"/propiedades/{creada['id']}", json={"localidad": None}, headers=headers)
    assert r.json()["localidad"] is None and r.json()["estado"] == "inactiva"


@pytest.mark.parametrize("cuerpo", [{"direccion": None}, {"direccion": " "}, {"estado": None},
                                    {"estado": "borrada"}])
def test_editar_propiedad_invalido_422(client, headers, cuerpo):
    creada = client.post("/propiedades", json={"direccion": _direccion()}, headers=headers).json()
    r = client.patch(f"/propiedades/{creada['id']}", json=cuerpo, headers=headers)
    assert r.status_code == 422
    # no quedó modificada
    assert client.get(f"/propiedades/{creada['id']}", headers=headers).json() == creada


def test_editar_propiedad_inexistente_404(client, headers):
    r = client.patch(f"/propiedades/{uuid.uuid4()}", json={"estado": "inactiva"}, headers=headers)
    assert r.status_code == 404
    assert r.json()["codigo"] == "propiedad_no_encontrada"


# --- Propietarios --------------------------------------------------------------

def _nombre() -> str:
    return f"{PREFIJO} Propietario {uuid.uuid4().hex[:8]}"


def _cuit() -> str:
    """CUIT al azar para que el test no choque con otros datos de la base."""
    d = f"{uuid.uuid4().int % 10**11:011d}"
    return f"{d[:2]}-{d[2:10]}-{d[10]}"


def _email() -> str:
    return f"{uuid.uuid4().hex[:8]}@test.local"


def _nuevo(**extra) -> dict:
    """Cuerpo mínimo válido de un alta: nombre y CUIT/DNI (los dos obligatorios)."""
    return {"nombre": _nombre(), "cuit_dni": _cuit(), **extra}


def test_crear_propietario(client, headers):
    cuit = _cuit()
    r = client.post("/propietarios", json=_nuevo(cuit_dni=cuit, email="x@test.local"),
                    headers=headers)
    assert r.status_code == 201
    cuerpo = r.json()
    assert cuerpo["estado"] == "activa"
    assert cuerpo["email"] == "x@test.local" and cuerpo["cuit_dni"] == cuit
    assert cuerpo["telefono"] is None


@pytest.mark.parametrize("cuerpo", [
    {},
    {"nombre": "", "cuit_dni": "20-12345678-9"},
    {"nombre": "  ", "cuit_dni": "20-12345678-9"},
    # CUIT/DNI obligatorio y con formato de DNI (7 u 8 dígitos) o CUIT (11)
    {"nombre": "Ana"},
    {"nombre": "Ana", "cuit_dni": None},
    {"nombre": "Ana", "cuit_dni": "   "},
    {"nombre": "Ana", "cuit_dni": "12345"},
    {"nombre": "Ana", "cuit_dni": "20-1234567-89-0"},
    {"nombre": "Ana", "cuit_dni": "20-ABCDEFGH-9"},
])
def test_propietario_invalido_422(client, headers, cuerpo):
    r = client.post("/propietarios", json=cuerpo, headers=headers)
    assert r.status_code == 422 and r.json()["codigo"] == "validacion"


@pytest.mark.parametrize("cuit_dni", ["20-12345678-9", "20123456789", "12.345.678", "1234567"])
def test_cuit_o_dni_con_formatos_validos(client, headers, cuit_dni):
    # Valores fijos: se borran antes por si otro test dejó el mismo número.
    with get_engine().begin() as conn:
        conn.execute(text("""DELETE FROM propietario
                             WHERE regexp_replace(cuit_dni, '[^0-9]', '', 'g') = :d"""),
                     {"d": "".join(c for c in cuit_dni if c.isdigit())})
    r = client.post("/propietarios", json=_nuevo(cuit_dni=cuit_dni), headers=headers)
    assert r.status_code == 201, r.text
    assert r.json()["cuit_dni"] == cuit_dni


def test_obtener_y_listar_propietarios(client, headers):
    creado = client.post("/propietarios", json=_nuevo(), headers=headers).json()
    assert client.get(f"/propietarios/{creado['id']}", headers=headers).json() == creado
    ids = [p["id"] for p in client.get("/propietarios", headers=headers).json()]
    assert creado["id"] in ids


def test_propietario_inexistente_404(client, headers):
    for r in (client.get(f"/propietarios/{uuid.uuid4()}", headers=headers),
              client.patch(f"/propietarios/{uuid.uuid4()}", json={"nombre": "x"}, headers=headers)):
        assert r.status_code == 404
        assert r.json()["codigo"] == "propietario_no_encontrado"


def test_editar_propietario_parcial(client, headers):
    creado = client.post("/propietarios", json=_nuevo(telefono="341-555"), headers=headers).json()
    nuevo_cuit = _cuit()
    r = client.patch(f"/propietarios/{creado['id']}", json={"cuit_dni": nuevo_cuit},
                     headers=headers)
    assert r.status_code == 200
    assert r.json()["cuit_dni"] == nuevo_cuit
    assert r.json()["telefono"] == "341-555" and r.json()["nombre"] == creado["nombre"]
    # un campo opcional vacío se guarda como null
    r = client.patch(f"/propietarios/{creado['id']}", json={"telefono": ""}, headers=headers)
    assert r.json()["telefono"] is None


@pytest.mark.parametrize("cambio", [{"nombre": None}, {"cuit_dni": None}, {"cuit_dni": ""}])
def test_editar_propietario_obligatorio_null_o_vacio_422(client, headers, cambio):
    creado = client.post("/propietarios", json=_nuevo(), headers=headers).json()
    r = client.patch(f"/propietarios/{creado['id']}", json=cambio, headers=headers)
    assert r.status_code == 422
    assert client.get(f"/propietarios/{creado['id']}", headers=headers).json() == creado


def test_mismo_nombre_con_distinto_cuit_se_permite(client, headers):
    # El nombre puede repetirse: lo que distingue a los propietarios es el CUIT/DNI.
    nombre = _nombre()
    for _ in range(2):
        r = client.post("/propietarios", json=_nuevo(nombre=nombre), headers=headers)
        assert r.status_code == 201, r.text


# --- CUIT/DNI y email únicos ----------------------------------------------------

@pytest.mark.parametrize(("campo", "repetido"), [
    ("cuit_dni", lambda v: v),
    ("cuit_dni", lambda v: v.replace("-", "")),  # mismo CUIT sin guiones
    ("email", lambda v: v),
    ("email", lambda v: v.upper()),  # mismo email en mayúsculas
])
def test_alta_con_cuit_o_email_repetido_409(client, headers, campo, repetido):
    valor = _cuit() if campo == "cuit_dni" else _email()
    assert client.post("/propietarios", json=_nuevo(**{campo: valor}),
                       headers=headers).status_code == 201

    r = client.post("/propietarios", json=_nuevo(**{campo: repetido(valor)}), headers=headers)

    assert r.status_code == 409, r.text
    assert r.json()["codigo"] == "propietario_duplicado"
    assert r.json()["detalle"]["campo"] == campo
    with get_engine().connect() as conn:
        cantidad = conn.execute(text("SELECT count(*) FROM propietario WHERE nombre LIKE :p"),
                                {"p": f"{PREFIJO}%"}).scalar_one()
    assert cantidad == 1  # el segundo no se guardó


@pytest.mark.parametrize("campo", ["cuit_dni", "email"])
def test_editar_poniendo_cuit_o_email_de_otro_409(client, headers, campo):
    valor = _cuit() if campo == "cuit_dni" else _email()
    client.post("/propietarios", json=_nuevo(**{campo: valor}), headers=headers)
    otro = client.post("/propietarios", json=_nuevo(), headers=headers).json()

    r = client.patch(f"/propietarios/{otro['id']}", json={campo: valor}, headers=headers)

    assert r.status_code == 409, r.text
    assert r.json()["codigo"] == "propietario_duplicado"
    assert client.get(f"/propietarios/{otro['id']}", headers=headers).json() == otro


def test_sin_email_se_puede_repetir_y_editar_el_propio_no_choca(client, headers):
    # Un email null no cuenta como repetido.
    for _ in range(2):
        assert client.post("/propietarios", json=_nuevo(), headers=headers).status_code == 201
    # Volver a guardar el mismo CUIT y email en el mismo propietario no es un duplicado.
    datos = {"cuit_dni": _cuit(), "email": _email()}
    creado = client.post("/propietarios", json=_nuevo(**datos), headers=headers).json()
    r = client.patch(f"/propietarios/{creado['id']}", json=datos, headers=headers)
    assert r.status_code == 200, r.text
