// Cliente HTTP de la API de Ori.
// - Todas las llamadas van a /api/... (Vite las reenvía a NestJS en desarrollo).
// - Si hay sesión, agrega el encabezado Authorization: Bearer <token>.
// - Si la API responde con error, lanza ErrorApi con los mensajes que mandó.

export class ErrorApi extends Error {
  readonly status: number
  readonly errores: string[]

  constructor(status: number, errores: string[]) {
    super(errores.join(' '))
    this.status = status
    this.errores = errores
  }
}

const CLAVE_TOKEN = 'ori.token'

export const almacenToken = {
  leer: () => sessionStorage.getItem(CLAVE_TOKEN),
  guardar: (token: string) => sessionStorage.setItem(CLAVE_TOKEN, token),
  borrar: () => sessionStorage.removeItem(CLAVE_TOKEN),
}

// Lo que hacer cuando la sesión deja de ser válida (lo define SesionProvider)
let alPerderSesion: () => void = () => {}
export function configurarAlPerderSesion(fn: () => void) {
  alPerderSesion = fn
}

export async function api<T>(
  ruta: string,
  opciones: { metodo?: string; cuerpo?: unknown } = {},
): Promise<T> {
  const token = almacenToken.leer()
  let respuesta: Response
  try {
    respuesta = await fetch(`/api${ruta}`, {
      method: opciones.metodo ?? 'GET',
      headers: {
        ...(opciones.cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: opciones.cuerpo !== undefined ? JSON.stringify(opciones.cuerpo) : undefined,
    })
  } catch {
    throw new ErrorApi(0, ['No hay conexión con el servidor de Ori. ¿Está levantada la API?'])
  }

  const datos = (await respuesta.json().catch(() => ({}))) as { errores?: string[] }
  if (!respuesta.ok) {
    // 401 con sesión iniciada: el token venció o el usuario fue bloqueado
    if (respuesta.status === 401 && token) alPerderSesion()
    throw new ErrorApi(
      respuesta.status,
      datos.errores ?? ['Algo salió mal. Probá de nuevo en un momento.'],
    )
  }
  return datos as T
}
