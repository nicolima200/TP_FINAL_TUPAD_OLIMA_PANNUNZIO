import type { ReactNode } from 'react'

type TipoAviso = 'info' | 'exito' | 'advertencia' | 'error'

// El color no es lo único que distingue el tipo: cada uno tiene su símbolo.
const SIMBOLO: Record<TipoAviso, string> = {
  info: 'i',
  exito: '✓',
  advertencia: '!',
  error: '✕',
}

interface Props {
  tipo: TipoAviso
  titulo?: string
  children: ReactNode
}

/**
 * Aviso que vive dentro de la pantalla, junto al dato al que se refiere.
 * Los de tipo `error` se anuncian de inmediato a los lectores de pantalla (role="alert");
 * el resto usa role="status", que es menos invasivo.
 */
export function Aviso({ tipo, titulo, children }: Props) {
  return (
    <div className={`aviso aviso-${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>
      <span className="aviso-icono" aria-hidden="true">
        {SIMBOLO[tipo]}
      </span>
      <div>
        {titulo && <strong className="aviso-titulo">{titulo}</strong>}
        {children}
      </div>
    </div>
  )
}
