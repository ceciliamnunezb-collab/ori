// scripts/postgres.mjs
// Lo que comparten el resguardo y la restauración: leer la conexión del
// .env, encontrar las herramientas de PostgreSQL y contar filas.
// No usa dependencias: solo Node y los programas que trae PostgreSQL
// (pg_dump, pg_restore y psql).
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..')

// Lee el .env de la raíz del proyecto (las variables ya definidas mandan)
export function leerEnv() {
  const archivo = join(RAIZ, '.env')
  if (!existsSync(archivo)) return
  for (const linea of readFileSync(archivo, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(linea)
    if (!m || process.env[m[1]] !== undefined) continue
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
}

// Datos de la conexión a partir de DATABASE_URL
export function conexion() {
  const url = process.env.DATABASE_URL
  if (!url) salir('Falta DATABASE_URL en el archivo .env.')
  const u = new URL(url)
  u.search = '' // parámetros de Prisma (?schema=...) que pg_dump no entiende
  const base = decodeURIComponent(u.pathname.replace(/^\//, ''))
  if (!base) salir('DATABASE_URL no indica el nombre de la base.')
  const mantenimiento = new URL(u)
  mantenimiento.pathname = '/postgres' // base del sistema, para crear o borrar la de Ori
  return { url: u.toString(), base, mantenimiento: mantenimiento.toString() }
}

// Ruta de un programa de PostgreSQL. Orden: PG_BIN del .env, la instalación
// de Windows (C:\Program Files\PostgreSQL\<versión>\bin, la más nueva) o el PATH.
export function programa(nombre) {
  const exe = process.platform === 'win32' ? `${nombre}.exe` : nombre
  if (process.env.PG_BIN) return join(process.env.PG_BIN, exe)
  if (process.platform === 'win32') {
    const base = 'C:\\Program Files\\PostgreSQL'
    if (existsSync(base)) {
      const versiones = readdirSync(base)
        .filter((v) => /^\d+(\.\d+)?$/.test(v))
        .sort((a, b) => Number(b) - Number(a))
      for (const v of versiones) {
        const ruta = join(base, v, 'bin', exe)
        if (existsSync(ruta)) return ruta
      }
    }
  }
  return exe
}

// Ejecuta un programa de PostgreSQL; si falla, corta con su mensaje
export function ejecutar(nombre, args, { silencioso = false } = {}) {
  const r = spawnSync(programa(nombre), args, { encoding: 'utf8' })
  if (r.error) {
    salir(
      `No se encontró ${nombre}. Instalá PostgreSQL o indicá la carpeta "bin" en PG_BIN dentro del .env.`,
    )
  }
  if (r.status !== 0) {
    if (silencioso) return null
    salir(`${nombre} terminó con error:\n${(r.stderr || r.stdout).trim()}`)
  }
  return r.stdout
}

// Consulta con psql; devuelve las filas como arreglos de texto
export function consultar(url, sql) {
  const salida = ejecutar('psql', ['--dbname', url, '-v', 'ON_ERROR_STOP=1', '-At', '-F', '\t', '-c', sql])
  return salida
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => l.split('\t'))
}

// Tablas que se cuentan para comprobar que la restauración quedó completa
export const TABLAS = [
  'profesional',
  'usuario',
  'cliente',
  'servicio',
  'turno',
  'turno_servicio',
  'cobro',
  'notificacion',
  'auditoria_turno',
  'auditoria_cliente',
]

export function contarFilas(url) {
  const sql = TABLAS.map((t) => `SELECT '${t}', count(*) FROM "${t}"`).join(' UNION ALL ')
  return Object.fromEntries(consultar(url, sql).map(([t, n]) => [t, Number(n)]))
}

export function salir(mensaje) {
  console.error(`\n✗ ${mensaje}\n`)
  process.exit(1)
}

export const carpetaResguardos = () => resolve(RAIZ, process.env.RESGUARDOS_DIR || 'resguardos')

// Resguardos de la carpeta, del más nuevo al más viejo
export function listarResguardos() {
  const carpeta = carpetaResguardos()
  if (!existsSync(carpeta)) return []
  return readdirSync(carpeta)
    .filter((a) => a.endsWith('.backup'))
    .sort()
    .reverse()
    .map((a) => join(carpeta, a))
}
