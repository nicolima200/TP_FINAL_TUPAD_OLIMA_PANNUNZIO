import { Link, Outlet } from '@tanstack/react-router'
import { useSession } from '../context/session'
import { NAVEGACION } from '../app/navegacion'

export function Layout() {
  const { session, cerrarSesion } = useSession()

  return (
    <div>
      <header className="barra">
        <nav className="barra-nav">
          {NAVEGACION.map((item) => (
            <Link key={item.to} to={item.to} activeProps={{ className: 'activo' }}>
              {item.etiqueta}
            </Link>
          ))}
        </nav>
        <span className="barra-usuario">{session?.user.email}</span>
        <button onClick={() => void cerrarSesion()}>Cerrar sesión</button>
      </header>
      <main className="contenido">
        <Outlet />
      </main>
    </div>
  )
}
