import { useState } from 'react'
import { Aviso } from '../../components/Aviso'
import { Cargando } from '../../components/Cargando'
import { avisarError, avisarExito } from '../../services/avisos'
import { useGuardarReparto, usePropietarios, useReparto } from './queries'
import { textoError } from './textoError'
import type { RepartoVigente } from './tipos'

const FORMATO = /^\d{1,3}(\.\d{1,2})?$/
const aCentesimas = (texto: string) =>
  FORMATO.test(texto.trim()) ? Math.round(Number(texto.trim()) * 100) : null
const aTexto = (centesimas: number) => (centesimas / 100).toFixed(2)

interface Props {
  propiedadId: string
  direccion: string
  onTerminar: () => void
}

/** HU-04: editor de porcentajes con la suma visible. */
export function RepartoEditor({ propiedadId, direccion, onTerminar }: Props) {
  const reparto = useReparto(propiedadId)
  if (reparto.isPending) return <Cargando />
  if (reparto.isError) return <Aviso tipo="error">{textoError(reparto.error, 'cargar el reparto')}</Aviso>
  // key: si el reparto cambia en el servidor, las filas se vuelven a armar desde cero.
  return (
    <FilasReparto key={JSON.stringify(reparto.data)} propiedadId={propiedadId}
      direccion={direccion} inicial={reparto.data} onTerminar={onTerminar} />
  )
}

interface FilasProps extends Props {
  inicial: RepartoVigente[]
}

function FilasReparto({ propiedadId, direccion, inicial, onTerminar }: FilasProps) {
  const propietarios = usePropietarios()
  const guardar = useGuardarReparto(propiedadId)
  const [filas, setFilas] = useState(() =>
    inicial.map((r) => ({ propietario_id: r.propietario_id, porcentaje: r.porcentaje })),
  )

  const centesimas = filas.map((f) => aCentesimas(f.porcentaje))
  const hayInvalidas = centesimas.some((c) => c === null || c <= 0 || c > 10000)
  // Con algún porcentaje inválido la suma no se puede calcular: no se muestra como correcta.
  const suma = centesimas.reduce<number>((total, c) => total + (c ?? 0), 0)
  const sumaOk = !hayInvalidas && suma === 10000
  const puedeGuardar = filas.length > 0 && !hayInvalidas && sumaOk && !guardar.isPending

  // Nombre y CUIT/DNI: dos propietarios pueden llamarse igual, el CUIT/DNI los distingue.
  const nombre = (id: string) => {
    const p = propietarios.data?.find((x) => x.id === id)
    if (p) return `${p.nombre} · ${p.cuit_dni}`
    return inicial.find((r) => r.propietario_id === id)?.nombre ?? id
  }
  const libres = (propietarios.data ?? []).filter(
    (p) => p.estado === 'activa' && !filas.some((f) => f.propietario_id === p.id),
  )

  const cambiar = (indice: number, porcentaje: string) =>
    setFilas((actual) => actual.map((f, i) => (i === indice ? { ...f, porcentaje } : f)))

  const guardarReparto = () =>
    guardar.mutate(
      filas.map((f, i) => ({ propietario_id: f.propietario_id, porcentaje: aTexto(centesimas[i]!) })),
      {
        onSuccess: () => {
          avisarExito('Reparto guardado', direccion)
          onTerminar()
        },
        onError: (error) => avisarError('No se pudo guardar el reparto', textoError(error, 'guardar el reparto')),
      },
    )

  return (
    <section aria-label={`Reparto de ${direccion}`} className="tarjeta" style={{ margin: '0.75rem 0' }}>
      <h3 style={{ marginTop: 0 }}>Reparto de {direccion}</h3>
      {filas.length === 0 && <p>Esta propiedad todavía no tiene propietarios.</p>}
      <table>
        <tbody>
          {filas.map((fila, i) => (
            <tr key={fila.propietario_id}>
              <td>{nombre(fila.propietario_id)}</td>
              <td>
                <input aria-label={`Porcentaje de ${nombre(fila.propietario_id)}`}
                  inputMode="decimal" value={fila.porcentaje}
                  aria-invalid={centesimas[i] === null || centesimas[i]! <= 0 || centesimas[i]! > 10000}
                  onChange={(e) => cambiar(i, e.target.value)} disabled={guardar.isPending} /> %
              </td>
              <td>
                <button type="button" disabled={guardar.isPending}
                  onClick={() => setFilas((actual) => actual.filter((_, j) => j !== i))}>
                  Quitar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <select value="" disabled={guardar.isPending || libres.length === 0}
        onChange={(e) => e.target.value &&
          setFilas((actual) => [...actual, { propietario_id: e.target.value, porcentaje: '' }])}>
        <option value="">Agregar propietario…</option>
        {libres.map((p) => <option key={p.id} value={p.id}>{p.nombre} · {p.cuit_dni}</option>)}
      </select>

      {/* La suma está siempre a la vista: verde si da 100, ámbar mientras falte, sobre
          o haya un porcentaje inválido (en ese caso no se puede calcular). */}
      {hayInvalidas ? (
        <Aviso tipo="advertencia">Suma: no se puede calcular hasta corregir los porcentajes inválidos.</Aviso>
      ) : (
        <Aviso tipo={sumaOk ? 'exito' : 'advertencia'}>
          Suma: <strong>{aTexto(suma)} %</strong>{' '}
          {sumaOk ? '' : suma < 10000 ? `(faltan ${aTexto(10000 - suma)})` : `(sobran ${aTexto(suma - 10000)})`}
        </Aviso>
      )}
      {hayInvalidas && (
        <Aviso tipo="error">Cada porcentaje debe ser mayor que 0 y hasta 100, con hasta 2 decimales.</Aviso>
      )}

      <button type="button" className="btn-primario" onClick={guardarReparto} disabled={!puedeGuardar}>
        Guardar reparto
      </button>{' '}
      <button type="button" onClick={onTerminar} disabled={guardar.isPending}>Cancelar</button>
    </section>
  )
}