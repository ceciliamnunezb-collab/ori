// Opciones del menú y el permiso que exige cada una.
// El menú muestra solo lo que el usuario puede hacer; la API vuelve a
// controlar el permiso en cada pedido (ocultar el botón no alcanza).
import {
  Bell,
  ChartColumn,
  CalendarDays,
  Contact,
  House,
  Scissors,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  UserX,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export interface OpcionMenu {
  ruta: string
  titulo: string
  icono: LucideIcon
  permiso?: string | string[] // sin permiso: la ve cualquier usuario con sesión; con una lista, alcanza con uno
  descripcion: string
  // "dia": lo de todos los días (va también en el Inicio);
  // "reportes": información para decidir (solo en el menú);
  // "ajustes": configuración y control (solo en el menú)
  grupo: 'dia' | 'reportes' | 'ajustes'
}

export const MENU: OpcionMenu[] = [
  { ruta: '/', titulo: 'Inicio', icono: House, descripcion: 'Resumen de tu día.', grupo: 'dia' },
  {
    ruta: '/agenda',
    titulo: 'Agenda',
    icono: CalendarDays,
    permiso: 'TUR_VER',
    descripcion: 'Turnos del día y de la semana, con superposiciones.',
    grupo: 'dia',
  },
  {
    ruta: '/clientes',
    titulo: 'Clientes',
    icono: Contact,
    permiso: 'CLI_VER',
    descripcion: 'Quiénes vienen, con su teléfono y su historial de turnos.',
    grupo: 'dia',
  },
  {
    ruta: '/servicios',
    titulo: 'Servicios',
    icono: Scissors,
    permiso: 'SRV_VER',
    descripcion: 'Lo que se ofrece: duración, precio y seguimiento.',
    grupo: 'dia',
  },
  {
    ruta: '/reportes/ingresos',
    titulo: 'Ingresos',
    icono: Wallet,
    permiso: 'REP_INGRESOS',
    descripcion: 'Cuánto entró por período, por servicio y por medio de pago.',
    grupo: 'reportes',
  },
  {
    ruta: '/notificaciones',
    titulo: 'Notificaciones',
    icono: Bell,
    permiso: 'NOT_VER',
    descripcion: 'Recordatorios y seguimientos para mandar por WhatsApp.',
    grupo: 'dia',
  },
  {
    ruta: '/reportes/clientes-inactivos',
    titulo: 'Clientes inactivos',
    icono: UserX,
    permiso: 'REP_INACTIVOS',
    descripcion: 'Quiénes venían y hace tiempo que no vuelven.',
    grupo: 'reportes',
  },
  {
    ruta: '/reportes/ocupacion',
    titulo: 'Ocupación de la agenda',
    icono: ChartColumn,
    permiso: 'REP_OCUPACION',
    descripcion: 'Qué parte del horario de atención se usó con turnos.',
    grupo: 'reportes',
  },
  {
    ruta: '/agenda/configuracion',
    titulo: 'Configuración de la agenda',
    icono: SlidersHorizontal,
    permiso: 'AGE_VER',
    descripcion: 'Turnos a la vez, horario de atención y días bloqueados.',
    grupo: 'ajustes',
  },
  {
    ruta: '/seguridad/usuarios',
    titulo: 'Usuarios',
    icono: Users,
    permiso: 'USR_VER',
    descripcion: 'Quién ingresa a Ori, sus grupos y permisos.',
    grupo: 'ajustes',
  },
  {
    ruta: '/seguridad/grupos',
    titulo: 'Grupos y permisos',
    icono: ShieldCheck,
    permiso: 'GRP_VER',
    descripcion: 'Qué puede hacer cada grupo.',
    grupo: 'ajustes',
  },
  {
    ruta: '/auditoria',
    titulo: 'Auditoría',
    icono: ScrollText,
    permiso: ['AUD_INGRESOS', 'AUD_CAMBIOS'],
    descripcion: 'Quién entró, cuándo, y quién cambió cada turno.',
    grupo: 'ajustes',
  },
]
