import { createBrowserRouter, Navigate } from 'react-router'
import { Marco } from './componentes/Marco'
import { RutaProtegida } from './componentes/RutaProtegida'
import { Ingresar } from './paginas/Ingresar'
import { RecuperarClave } from './paginas/RecuperarClave'
import { RestablecerClave } from './paginas/RestablecerClave'
import { Inicio } from './paginas/Inicio'
import { Reservar } from './paginas/reserva/Reservar'
import { MiCuenta } from './paginas/MiCuenta'
import { Proximamente } from './paginas/Proximamente'
import { Notificaciones } from './paginas/notificaciones/Notificaciones'
import { ClientesInactivos } from './paginas/reportes/ClientesInactivos'
import { Ocupacion } from './paginas/reportes/Ocupacion'
import { Agenda } from './paginas/agenda/Agenda'
import { ConfiguracionAgenda } from './paginas/agenda/ConfiguracionAgenda'
import { Usuarios } from './paginas/seguridad/Usuarios'
import { Grupos } from './paginas/seguridad/Grupos'
import { Clientes } from './paginas/catalogos/Clientes'
import { Servicios } from './paginas/catalogos/Servicios'
import { Ingresos } from './paginas/reportes/Ingresos'
import { Auditoria } from './paginas/auditoria/Auditoria'
import { MENU } from './menu'

// Rutas del menú que ya tienen su pantalla; el resto muestra "Próximamente"
const CON_PANTALLA = [
  '/',
  '/agenda',
  '/agenda/configuracion',
  '/clientes',
  '/servicios',
  '/reportes/ingresos',
  '/auditoria',
  '/notificaciones',
  '/reportes/clientes-inactivos',
  '/reportes/ocupacion',
  '/seguridad/usuarios',
  '/seguridad/grupos',
]

export const router = createBrowserRouter([
  // Sin sesión
  { path: '/ingresar', element: <Ingresar /> },
  // Portal público: la clienta pide un turno sin cuenta
  { path: '/reservar', element: <Reservar /> },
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
      { path: 'mi-cuenta', element: <MiCuenta /> },
      // Dirección anterior de la pantalla, por si quedó guardada
      { path: 'mi-clave', element: <Navigate to="/mi-cuenta" replace /> },
      {
        path: 'agenda',
        element: (
          <RutaProtegida permiso="TUR_VER">
            <Agenda />
          </RutaProtegida>
        ),
      },
      {
        path: 'agenda/configuracion',
        element: (
          <RutaProtegida permiso="AGE_VER">
            <ConfiguracionAgenda />
          </RutaProtegida>
        ),
      },
      {
        path: 'seguridad/usuarios',
        element: (
          <RutaProtegida permiso="USR_VER">
            <Usuarios />
          </RutaProtegida>
        ),
      },
      {
        path: 'seguridad/grupos',
        element: (
          <RutaProtegida permiso="GRP_VER">
            <Grupos />
          </RutaProtegida>
        ),
      },
      {
        path: 'clientes',
        element: (
          <RutaProtegida permiso="CLI_VER">
            <Clientes />
          </RutaProtegida>
        ),
      },
      {
        path: 'servicios',
        element: (
          <RutaProtegida permiso="SRV_VER">
            <Servicios />
          </RutaProtegida>
        ),
      },
      {
        path: 'reportes/ingresos',
        element: (
          <RutaProtegida permiso="REP_INGRESOS">
            <Ingresos />
          </RutaProtegida>
        ),
      },
      {
        path: 'reportes/clientes-inactivos',
        element: (
          <RutaProtegida permiso="REP_INACTIVOS">
            <ClientesInactivos />
          </RutaProtegida>
        ),
      },
      {
        path: 'reportes/ocupacion',
        element: (
          <RutaProtegida permiso="REP_OCUPACION">
            <Ocupacion />
          </RutaProtegida>
        ),
      },
      {
        path: 'notificaciones',
        element: (
          <RutaProtegida permiso="NOT_VER">
            <Notificaciones />
          </RutaProtegida>
        ),
      },
      {
        path: 'auditoria',
        element: (
          <RutaProtegida permiso={['AUD_INGRESOS', 'AUD_CAMBIOS']}>
            <Auditoria />
          </RutaProtegida>
        ),
      },
      // Secciones del menú que todavía no tienen pantalla propia
      ...MENU.filter((o) => !CON_PANTALLA.includes(o.ruta)).map((o) => ({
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
