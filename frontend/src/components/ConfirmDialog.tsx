import * as AlertDialog from '@radix-ui/react-alert-dialog'
import type { ReactNode } from 'react'

interface Props {
  abierto: boolean
  onAbiertoChange: (abierto: boolean) => void
  titulo: string
  /** Frase que explica qué pasa si el usuario confirma. */
  descripcion: string
  /** Contenido extra opcional, por ejemplo la lista de conceptos pendientes. */
  children?: ReactNode
  etiquetaConfirmar: string
  etiquetaCancelar?: string
  onConfirmar: () => void
  /** true mientras la acción está en curso: bloquea los botones y evita cerrar. */
  pendiente?: boolean
  /** true para acciones que borran o dan de baja: el botón de confirmar se ve rojo. */
  peligro?: boolean
}

/**
 * Diálogo de confirmación (Radix AlertDialog). Se cierra con Esc o con "Cancelar",
 * y el foco vuelve al botón que lo abrió.
 * El botón de confirmar NO cierra el diálogo por sí solo: quien lo usa lo cierra
 * cuando la acción termina bien (por ejemplo en el `onSuccess` de la mutación).
 */
export function ConfirmDialog({
  abierto,
  onAbiertoChange,
  titulo,
  descripcion,
  children,
  etiquetaConfirmar,
  etiquetaCancelar = 'Cancelar',
  onConfirmar,
  pendiente = false,
  peligro = false,
}: Props) {
  return (
    <AlertDialog.Root
      open={abierto}
      onOpenChange={(siguiente) => {
        if (!pendiente) onAbiertoChange(siguiente)
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="dialogo-fondo" />
        <AlertDialog.Content className="dialogo">
          <AlertDialog.Title className="dialogo-titulo">{titulo}</AlertDialog.Title>
          <AlertDialog.Description className="dialogo-texto">{descripcion}</AlertDialog.Description>
          {children}
          <div className="dialogo-acciones">
            <AlertDialog.Cancel asChild>
              <button type="button" disabled={pendiente}>
                {etiquetaCancelar}
              </button>
            </AlertDialog.Cancel>
            <button
              type="button"
              className={peligro ? 'btn-peligro' : 'btn-primario'}
              disabled={pendiente}
              onClick={onConfirmar}
            >
              {pendiente ? 'Procesando…' : etiquetaConfirmar}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
