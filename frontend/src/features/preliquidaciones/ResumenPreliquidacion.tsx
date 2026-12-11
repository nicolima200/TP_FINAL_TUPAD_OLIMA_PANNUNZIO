import { Aviso } from '../../components/Aviso'
import type { PreliquidacionOut, TipoAdvertencia } from './tipos'

// El tipo de Aviso define color y símbolo; sin_referencia es solo informativa.
const TIPO_AVISO: Record<TipoAdvertencia, 'advertencia' | 'info'> = {
  variacion_inusual: 'advertencia',
  sin_referencia: 'info',
  total_negativo: 'advertencia',
  pendiente_confirmado: 'advertencia',
}

const TITULO: Record<TipoAdvertencia, string> = {
  variacion_inusual: 'Variación inusual',
  sin_referencia: 'Sin referencia',
  total_negativo: 'Total negativo',
  pendiente_confirmado: 'Pendiente confirmado',
}

// Los importes viajan como cadenas decimales: se muestran tal cual, nunca como float.
const pesos = (v: string) => `$ ${v}`

interface Props {
  preliquidacion: PreliquidacionOut
  /** Si se sabe, marca si es la versión vigente (la de mayor número). */
  vigente?: boolean
}

/** Una versión de la preliquidación: cabecera, detalle, advertencias y reparto. */
export function ResumenPreliquidacion({ preliquidacion: p, vigente }: Props) {
  return (
    // La vigente se distingue por el borde y por la etiqueta, no solo por el color.
    <article
      className="tarjeta"
      style={{ marginTop: '1rem', ...(vigente ? { borderColor: 'var(--ok-texto)', borderWidth: 2 } : {}) }}
    >
      <h3 style={{ marginTop: 0 }}>
        Versión {p.version} · total {pesos(p.importe_total)}
        {vigente === true && (
          <>
            {' '}
            <span className="estado estado-cargado">vigente</span>
          </>
        )}
        {vigente === false && (
          <span style={{ color: 'var(--texto-suave)' }}> · reemplazada por una versión posterior</span>
        )}
      </h3>
      <p style={{ fontSize: '0.9em', color: 'var(--texto-suave)' }}>
        Generada el {new Date(p.generado_en).toLocaleString('es-AR')}. Es un resumen para revisar,
        no la liquidación oficial.
      </p>

      <h4>Detalle</h4>
      {p.detalle.length === 0 ? (
        <p>Sin conceptos cargados.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th style={{ textAlign: 'left' }}>Concepto</th>
              <th style={{ textAlign: 'right' }}>Importe</th>
            </tr>
          </thead>
          <tbody>
            {p.detalle.map((d) => (
              <tr key={d.concepto_id}>
                <td>{d.concepto}</td>
                <td style={{ textAlign: 'right' }}>{pesos(d.importe)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h4>Advertencias</h4>
      {p.advertencias.length === 0 ? (
        <p>Sin advertencias.</p>
      ) : (
        p.advertencias.map((a, i) => (
          <Aviso key={i} tipo={TIPO_AVISO[a.tipo]} titulo={TITULO[a.tipo]}>
            {a.detalle}
          </Aviso>
        ))
      )}

      <h4>Reparto</h4>
      <table>
        <thead>
          <tr>
            <th style={{ textAlign: 'left' }}>Propietario</th>
            <th style={{ textAlign: 'right' }}>Porcentaje</th>
            <th style={{ textAlign: 'right' }}>Importe</th>
          </tr>
        </thead>
        <tbody>
          {p.reparto.map((r) => (
            <tr key={r.propietario_id}>
              <td>{r.nombre}</td>
              <td style={{ textAlign: 'right' }}>{r.porcentaje_aplicado} %</td>
              <td style={{ textAlign: 'right' }}>{pesos(r.importe_correspondiente)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  )
}
