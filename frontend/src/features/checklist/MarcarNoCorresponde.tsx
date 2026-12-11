import { useState } from 'react'
import { Aviso } from '../../components/Aviso'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ApiError } from '../../services/api'
import { avisarExito } from '../../services/avisos'
import { useMarcarNoCorresponde } from './queries'
import type { FilaChecklist } from './tipos'

function textoError(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.codigo) {
      case 'fila_no_encontrada':
        return 'La fila ya no existe. Volvé a cargar el período.'
      case 'sin_conexion':
        return 'No se pudo conectar con el servidor.'
    }
  }
  return 'No se pudo marcar el concepto.'
}

interface Props {
  fila: FilaChecklist
  propiedadId: string
  periodo: string
}

/**
 * HU-09: marcar una fila `pendiente` o `cargado` como no corresponde.
 * Pide confirmación en un diálogo antes de llamar al backend; si la fila está cargada,
 * avisa que se elimina el importe y el botón se ve como acción de peligro.
 * Si se cancela (botón o Esc), no cambia nada. Un error se muestra dentro del diálogo,
 * que queda abierto para reintentar o cancelar.
 */
export function MarcarNoCorresponde({ fila, propiedadId, periodo }: Props) {
  const [abierto, setAbierto] = useState(false)
  const marcar = useMarcarNoCorresponde(propiedadId, periodo)

  if (fila.estado === 'no_corresponde') return null

  const cargada = fila.estado === 'cargado'

  return (
    <>
      <button type="button" onClick={() => setAbierto(true)}>
        No corresponde
      </button>
      <ConfirmDialog
        abierto={abierto}
        onAbiertoChange={(siguiente) => {
          if (!siguiente) marcar.reset()
          setAbierto(siguiente)
        }}
        titulo="Marcar como no corresponde"
        descripcion={
          cargada
            ? `Se eliminará el importe de $ ${fila.importe}. ¿Marcar "${fila.concepto}" como no corresponde?`
            : `¿Marcar "${fila.concepto}" como no corresponde?`
        }
        etiquetaConfirmar="Confirmar"
        peligro={cargada}
        pendiente={marcar.isPending}
        onConfirmar={() =>
          marcar.mutate(fila.id, {
            onSuccess: () => {
              setAbierto(false)
              avisarExito('Marcado como no corresponde', fila.concepto)
            },
          })
        }
      >
        {marcar.isError && <Aviso tipo="error">{textoError(marcar.error)}</Aviso>}
      </ConfirmDialog>
    </>
  )
}
