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

// Igual que el backend: DNI de 7 u 8 dígitos o CUIT de 11, con o sin guiones o puntos.
function errorCuitDni(valor: string): string | undefined {
  const v = valor.trim()
  if (!v) return 'El CUIT/DNI es obligatorio'
  if (!/^[0-9.\- ]+$/.test(v)) return 'Solo números, guiones o puntos'
  const digitos = v.replace(/\D/g, '').length
  if (![7, 8, 11].includes(digitos)) return 'Debe ser un DNI de 7 u 8 dígitos o un CUIT de 11'
  return undefined
}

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
        cuit_dni: value.cuit_dni.trim(),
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

  const campoOpcional = (name: 'email' | 'telefono', etiqueta: string) => (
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
      <form.Field name="cuit_dni" validators={{ onSubmit: ({ value }) => errorCuitDni(value) }}>
        {(field) => (
          <label>
            CUIT / DNI
            <input
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
              onBlur={field.handleBlur}
              disabled={mutacion.isPending}
              inputMode="numeric"
              placeholder="20-12345678-9"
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
