import { Aviso } from '../../components/Aviso'
import type { FilaChecklist } from '../checklist/tipos'
import { useAdvertencias } from './queries'
import type { AdvertenciaPrevia } from './tipos'

// El tipo de Aviso define color y símbolo; sin_referencia es solo informativa.
const TIPO_AVISO: Record<AdvertenciaPrevia['tipo'], 'advertencia' | 'info'> = {
  variacion_inusual: 'advertencia',
  sin_referencia: 'info',
  total_negativo: 'advertencia',
  pendiente_confirmado: 'advertencia',
}

const TITULO: Record<AdvertenciaPrevia['tipo'], string> = {
  variacion_inusual: 'Variación inusual',
  sin_referencia: 'Sin referencia',
  total_negativo: 'Total negativo',
  pendiente_confirmado: 'Pendiente confirmado',
}

interface Props {
  propiedadId: string
  periodo: string
  filas: FilaChecklist[]
}

/**
 * HU-10: advertencias del período, visibles en el checklist.
 * Son informativas: no bloquean nada (RN-17).
 */
export function PanelAdvertencias({ propiedadId, periodo, filas }: Props) {
  // Cambia cada vez que se carga un importe o se marca un concepto: dispara el recálculo.
  const version = filas.map((f) => `${f.id}:${f.estado}:${f.importe ?? ''}`).join('|')
  const advertencias = useAdvertencias(propiedadId, periodo, version)

  if (advertencias.isPending) return <p>Calculando advertencias…</p>
  if (advertencias.isError) return <Aviso tipo="error">No se pudieron calcular las advertencias.</Aviso>

  return (
    <section style={{ marginTop: '1rem' }}>
      <h3>Advertencias</h3>
      <p style={{ fontSize: '0.9em', color: 'var(--texto-suave)' }}>
        Comparan cada importe cargado con el del mes anterior. Son solo avisos: no impiden generar
        la preliquidación.
      </p>
      {advertencias.data.length === 0 ? (
        <p>Sin advertencias.</p>
      ) : (
        advertencias.data.map((a) => (
          <Aviso key={`${a.concepto_propiedad_id}-${a.tipo}`} tipo={TIPO_AVISO[a.tipo]} titulo={TITULO[a.tipo]}>
            {a.detalle}
          </Aviso>
        ))
      )}
    </section>
  )
}
