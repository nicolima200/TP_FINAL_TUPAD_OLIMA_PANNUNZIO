import { useForm } from '@tanstack/react-form'
import { avisarError, avisarExito } from '../../services/avisos'
import { textoError } from './textoError'
import { useActualizarPropietario, useCrearPropietario } from './queries'
import type { Propietario } from './tipos'

interface Props {
  /** Si viene, el formulario edita ese propietario; si no, crea uno nuevo. */
  propietario?: Propietario
  onTerminar: () => void
}

const vacioANull = (v: string) => v.trim() || null

/** HU-03: alta y edición de un propietario. */
export function PropietarioForm({ propietario, onTerminar }: Props) {
  const crear = useCrearPropietario()
  const actualizar = useActualizarPropietario()
  const mutacion = propietario ? actualizar : crear

  const form = useForm({
    defaultValues: {
      nombre: propietario?.nombre ?? '',
      cuit_dni: propietario?.cuit_dni ?? '',
      email: propietario?.email ?? '',
      telefono: propietario?.telefono ?? '',
    },
    onSubmit: ({ value }) => {
      const datos = {
        nombre: value.nombre.trim(),
        cuit_dni: vacioANull(value.cuit_dni),
        email: vacioANull(value.email),
        telefono: vacioANull(value.telefono),
      }
      if (propietario) {
        actualizar.mutate(
          { id: propietario.id, datos },
          {
            onSuccess: () => {
              avisarExito('Propietario actualizado', datos.nombre)
              onTerminar()
            },
            onError: (error) => avisarError('No se pudo guardar el propietario', textoError(error, 'guardar el propietario')),
          },
        )
      } else {
        crear.mutate(datos, {
          onSuccess: () => {
            avisarExito('Propietario creado', datos.nombre)
            onTerminar()
          },
          onError: (error) => avisarError('No se pudo crear el propietario', textoError(error, 'crear el propietario')),
        })
      }
    },
  })

  const campoOpcional = (name: 'cuit_dni' | 'email' | 'telefono', etiqueta: string) => (
    <form.Field name={name}>
      {(field) => (
        <label>
          {etiqueta} (opcional)
          <input
            value={field.state.value}
            onChange={(e) => field.handleChange(e.target.value)}
            onBlur={field.handleBlur}
            disabled={mutacion.isPending}
            style={{ display: 'block', width: '100%' }}
          />
        </label>
      )}
    </form.Field>
  )

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        e.stopPropagation()
        void form.handleSubmit()
      }}
      className="tarjeta"
      style={{ display: 'grid', gap: '0.5rem', maxWidth: '28rem', margin: '0.75rem 0' }}
    >
      <form.Field
        name="nombre"
        validators={{
          onSubmit: ({ value }) => (value.trim() ? undefined : 'El nombre es obligatorio'),
        }}
      >
        {(field) => (
          <label>
            Nombre
            <input
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
              onBlur={field.handleBlur}
              disabled={mutacion.isPending}
              style={{ display: 'block', width: '100%' }}
            />
            {field.state.meta.errors.length > 0 && (
              <span role="alert" style={{ display: 'block', color: 'var(--error-texto)' }}>
                {field.state.meta.errors.join(', ')}
              </span>
            )}
          </label>
        )}
      </form.Field>
      {campoOpcional('cuit_dni', 'CUIT / DNI')}
      {campoOpcional('email', 'Email')}
      {campoOpcional('telefono', 'Teléfono')}

      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <button type="submit" className="btn-primario" disabled={mutacion.isPending}>
          {mutacion.isPending ? 'Guardando…' : propietario ? 'Guardar cambios' : 'Crear propietario'}
        </button>
        <button type="button" onClick={onTerminar} disabled={mutacion.isPending}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
