import { useEffect, useState, type FormEvent } from 'react'
import { useSession } from '../../context/session'
import { queryClient, leerMotivoCierre, limpiarMotivoCierre } from '../../app/queryClient'
import { Aviso } from '../../components/Aviso'

const AVISOS = {
  sesion_expirada: 'Tu sesión expiró. Ingresá de nuevo.',
  usuario_inactivo: 'Tu usuario está inactivo o no está habilitado. Consultá con un administrador.',
}

// Que la sesión haya expirado es informativo; un usuario inactivo es algo a resolver con un administrador.
const TIPO_AVISO = {
  sesion_expirada: 'info',
  usuario_inactivo: 'advertencia',
} as const

export function LoginPantalla() {
  const { iniciarSesion } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [aviso] = useState(() => leerMotivoCierre())

  // Acá no hay pantallas con datos montadas: es el momento seguro de vaciar el caché
  // (evita mostrar datos de la sesión anterior).
  useEffect(() => {
    queryClient.clear()
    limpiarMotivoCierre()
  }, [])

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setEnviando(true)
    try {
      await iniciarSesion(email, password)
      // La redirección la hace la guarda al cambiar la sesión.
    } catch {
      setError('Email o contraseña incorrectos')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="login-pagina">
      <form onSubmit={enviar} className="tarjeta login-tarjeta">
        <h1>Iniciar sesión</h1>
        <p className="login-subtitulo">PreLiq · Preliquidación de alquileres</p>
        <label className="campo">
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="campo">
          Contraseña
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {aviso && !error && <Aviso tipo={TIPO_AVISO[aviso]}>{AVISOS[aviso]}</Aviso>}
        {error && <Aviso tipo="error">{error}</Aviso>}
        <button type="submit" className="btn-primario login-boton" disabled={enviando}>
          {enviando ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>
    </div>
  )
}
