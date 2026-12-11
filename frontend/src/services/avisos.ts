import { toast } from 'sonner'

// Único lugar que conoce la librería de toasts. Las pantallas llaman a estas funciones
// y no importan `sonner` directo: si algún día se cambia de librería, se toca solo este archivo.

/** Aviso corto de que una acción salió bien. Se cierra solo. */
export function avisarExito(mensaje: string, detalle?: string) {
  toast.success(mensaje, { description: detalle })
}

/** Aviso de que una acción falló. Dura más para que dé tiempo a leerlo. */
export function avisarError(mensaje: string, detalle?: string) {
  toast.error(mensaje, { description: detalle, duration: 8000 })
}

/** Aviso neutro, sin éxito ni error. */
export function avisarInfo(mensaje: string, detalle?: string) {
  toast(mensaje, { description: detalle })
}
