// scripts/resguardo.mjs — npm run resguardo
// Copia completa de la base (estructura y datos) en resguardos/, con un
// resumen .json de cuántas filas tenía cada tabla. Conserva los últimos
// RESGUARDOS_CONSERVAR (15 por defecto) y borra los más viejos.
import { mkdirSync, rmSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { basename, join } from 'node:path'
import {
  carpetaResguardos,
  conexion,
  contarFilas,
  ejecutar,
  leerEnv,
  listarResguardos,
} from './postgres.mjs'

leerEnv()
const { url, base } = conexion()
const carpeta = carpetaResguardos()
mkdirSync(carpeta, { recursive: true })

const ahora = new Date()
const dos = (n) => String(n).padStart(2, '0')
const sello = `${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}_${dos(ahora.getHours())}-${dos(ahora.getMinutes())}-${dos(ahora.getSeconds())}`
const archivo = join(carpeta, `${base}_${sello}.backup`)

console.log(`\nResguardando la base "${base}"…`)
const conteos = contarFilas(url)

// Formato "custom" de PostgreSQL: comprimido y restaurable con pg_restore.
// Sin dueño ni permisos, para poder restaurarlo con cualquier usuario.
ejecutar('pg_dump', ['--dbname', url, '--format=custom', '--no-owner', '--no-privileges', '--file', archivo])

// Control: el archivo se puede leer y trae las tablas
const indice = ejecutar('pg_restore', ['--list', archivo])
const tablas = indice.split(/\r?\n/).filter((l) => / TABLE DATA /.test(l)).length

const resumen = {
  base,
  fecha: ahora.toISOString(),
  archivo: basename(archivo),
  bytes: statSync(archivo).size,
  tablasConDatos: tablas,
  filas: conteos,
}
writeFileSync(archivo.replace(/\.backup$/, '.json'), JSON.stringify(resumen, null, 2))

// Rotación: quedan los últimos N
const conservar = Number(process.env.RESGUARDOS_CONSERVAR || 15)
const viejos = listarResguardos().slice(conservar)
for (const v of viejos) {
  rmSync(v)
  const json = v.replace(/\.backup$/, '.json')
  if (existsSync(json)) rmSync(json)
}

console.log(`✓ Resguardo creado: ${archivo}`)
console.log(`  ${(resumen.bytes / 1024).toFixed(0)} KB · ${tablas} tablas con datos`)
console.log(
  `  ${conteos.cliente} clientes · ${conteos.turno} turnos · ${conteos.cobro} cobros · ${conteos.usuario} usuarios`,
)
if (viejos.length) console.log(`  Se borraron ${viejos.length} resguardos viejos (quedan los últimos ${conservar}).`)
console.log('')
