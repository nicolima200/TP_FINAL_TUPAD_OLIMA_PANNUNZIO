import { useState } from 'react'
import { Aviso } from '../../components/Aviso'
import { Cargando } from '../../components/Cargando'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { avisarError, avisarExito } from '../../services/avisos'
import { useConceptos } from '../conceptos/queries'
import { useAsociarConcepto, useCambiarActivo, usePlantilla } from './queries'
import { textoError } from './textoError'
import type { ConceptoPropiedad } from './tipos'

interface Props {
  propiedadId: string
  direccion: string
  onTerminar: () => void
}

/** HU-06: plantilla de la propiedad. De acá sale el checklist de los períodos que se abran después. */
export function PlantillaEditor({ propiedadId, direccion, onTerminar }: Props) {
  const plantilla = usePlantilla(propiedadId)
  const conceptos = useConceptos()
  const asociar = useAsociarConcepto(propiedadId)
  const cambiar = useCambiarActivo(propiedadId)
  const [elegido, setElegido] = useState('')
  // Fila que se pidió desactivar: mientras no sea null, el diálogo está abierto.
  const [aDesactivar, setADesactivar] = useState<ConceptoPropiedad | null>(null)

  if (plantilla.isPending) return <Cargando />
  if (plantilla.isError) {
    return <Aviso tipo="error">{textoError(plantilla.error, 'cargar la plantilla')}</Aviso>
  }

  // Solo se ofrecen los conceptos que todavía no están en la plantilla (activos o no).
  const libres = (conceptos.data ?? []).filter(
    (c) => !plantilla.data.some((f) => f.concepto_id === c.id),
  )
  const ocupado = asociar.isPending || cambiar.isPending

  const agregar = () => {
    const nombre = conceptos.data?.find((c) => c.id === elegido)?.nombre
    asociar.mutate(elegido, {
      onSuccess: () => {
        setElegido('')
        avisarExito('Concepto asociado', nombre)
      },
      onError: (error) => avisarError('No se pudo asociar el concepto', textoError(error, 'asociar el concepto')),
    })
  }

  // Activar no pide confirmación; desactivar sí, porque cambia el checklist de los próximos períodos.
  const cambiarActivo = (fila: ConceptoPropiedad, activo: boolean) =>
    cambiar.mutate(
      { id: fila.id, activo },
      {
        onSuccess: () => {
          setADesactivar(null)
          avisarExito(activo ? 'Concepto activado' : 'Concepto desactivado', fila.concepto)
        },
        onError: (error) => {
          setADesactivar(null)
          avisarError('No se pudo cambiar el estado', textoError(error, 'cambiar el estado del concepto'))
        },
      },
    )

  return (
    <section aria-label={`Plantilla de ${direccion}`} className="tarjeta" style={{ margin: '0.75rem 0' }}>
      <h3 style={{ marginTop: 0 }}>Plantilla de {direccion}</h3>
      {plantilla.data.length === 0 ? (
        <p>Esta propiedad todavía no tiene conceptos asociados.</p>
      ) : (
        <table>
          <thead>
            <tr><th style={{ textAlign: 'left' }}>Concepto</th><th>Estado</th><th /></tr>
          </thead>
          <tbody>
            {plantilla.data.map((fila) => (
              <tr key={fila.id} className={fila.activo ? undefined : 'fila-inactiva'}>
                <td>{fila.concepto}</td>
                <td>
                  {fila.activo ? (
                    <span className="estado estado-cargado">Activo</span>
                  ) : (
                    <span className="estado estado-nocorresponde">Inactivo</span>
                  )}
                </td>
                <td>
                  <button type="button" disabled={ocupado}
                    onClick={() => (fila.activo ? setADesactivar(fila) : cambiarActivo(fila, true))}>
                    {fila.activo ? 'Desactivar' : 'Activar'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <select aria-label="Concepto a asociar" value={elegido} disabled={ocupado || libres.length === 0}
        onChange={(e) => setElegido(e.target.value)}>
        <option value="">Asociar concepto…</option>
        {libres.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
      </select>{' '}
      <button type="button" className="btn-primario" onClick={agregar} disabled={!elegido || ocupado}>Asociar</button>

      <p><button type="button" onClick={onTerminar}>Cerrar</button></p>

      <ConfirmDialog
        abierto={aDesactivar !== null}
        onAbiertoChange={(abierto) => {
          if (!abierto) setADesactivar(null)
        }}
        titulo="Desactivar concepto"
        descripcion={
          aDesactivar
            ? `"${aDesactivar.concepto}" no va a aparecer en el checklist de los períodos que se abran desde ahora. Los períodos ya abiertos no cambian, y podés volver a activarlo cuando quieras.`
            : ''
        }
        etiquetaConfirmar="Desactivar"
        pendiente={cambiar.isPending}
        onConfirmar={() => aDesactivar && cambiarActivo(aDesactivar, false)}
      />
    </section>
  )
}