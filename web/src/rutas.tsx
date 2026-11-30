import { createBrowserRouter } from 'react-router'
import { Marco } from './componentes/Marco'
import { RutaProtegida } from './componentes/RutaProtegida'
import { Ingresar } from './paginas/Ingresar'
import { RecuperarClave } from './paginas/RecuperarClave'
import { RestablecerClave } from './paginas/RestablecerClave'
import { Inicio } from './paginas/Inicio'
import { CambiarClave } from './paginas/CambiarClave'
import { Proximamente } from './paginas/Proximamente'
import { Agenda } from './paginas/agenda/Agenda'
import { MENU } from './menu'

export const router = createBrowserRouter([
  // Sin sesión
  { path: '/ingresar', element: <Ingresar /> },
  { path: '/recuperar-clave', element: <RecuperarClave /> },
  { path: '/restablecer-clave', element: <RestablecerClave /> }, // enlace del mail

  // Con sesión
  {
    path: '/',
    element: (
      <RutaProtegida>
        <Marco />
      </RutaProtegida>
    ),
    children: [
      { index: true, element: <Inicio /> },
      { path: 'mi-clave', element: <CambiarClave /> },
      {
        path: 'agenda',
        element: (
          <RutaProtegida permiso="TUR_VER">
            <Agenda />
          </RutaProtegida>
        ),
      },
      // Secciones del menú que todavía no tienen pantalla propia
      ...MENU.filter((o) => !['/', '/agenda'].includes(o.ruta)).map((o) => ({
        path: o.ruta.slice(1),
        element: (
          <RutaProtegida permiso={o.permiso}>
            <Proximamente titulo={o.titulo} />
          </RutaProtegida>
        ),
      })),
    ],
  },
])
