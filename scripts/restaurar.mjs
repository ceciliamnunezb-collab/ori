// scripts/restaurar.mjs — npm run restaurar [-- archivo.backup] [-- --si]
// Vuelve a crear la base desde un resguardo: si existe la borra, la crea
// vacía, carga el resguardo y compara cuántas filas quedaron en cada tabla
// con las que tenía al resguardarse. Sin archivo, usa el más nuevo.
// Antes de correrlo hay que detener la API (npm run start / start:dev).
import { existsSync, readFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'
import {
  conexion,
  consultar,
  contarFilas,
  ejecutar,
  leerEnv,
  listarResguardos,
  salir,
  TABLAS,
} from './postgres.mjs'

leerEnv()
const { url, base, mantenimiento } = conexion()
const args = process.argv.slice(2)
const sinPreguntar = args.includes('--si')
const indicado = args.find((a) => !a.startsWith('--'))

const archivo = indicado ? resolve(indicado) : listarResguardos()[0]
if (!archivo) salir('No hay resguardos en la carpeta resguardos/. Corré primero: npm run resguardo')
if (!existsSync(archivo)) salir(`No existe el archivo ${archivo}`)

const json = archivo.replace(/\.backup$/, '.json')
const resumen = existsSync(json) ? JSON.parse(readFileSync(json, 'utf8')) : null

console.log(`\nRestaurar la base "${base}"`)
console.log(`  desde ${basename(archivo)}`)
if (resumen) {
  console.log(`  resguardo del ${new Date(resumen.fecha).toLocaleString('es-AR', { hour12: false })}`)
  console.log(`  ${resumen.filas.cliente} clientes · ${resumen.filas.turno} turnos · ${resumen.filas.cobro} cobros`)
}

const existe =
  consultar(mantenimiento, `SELECT 1 FROM pg_database WHERE datname = '${base.replace(/'/g, "''")}'`).length > 0

if (existe && !sinPreguntar) {
  console.log(`\n  ATENCIÓN: la base "${base}" existe y se va a reemplazar por el resguardo.`)
  console.log('  Todo lo que se cargó después del resguardo se pierde.')
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const respuesta = await rl.question('  Escribí RESTAURAR para continuar: ')
  rl.close()
  if (respuesta.trim() !== 'RESTAURAR') salir('Restauración cancelada. No se tocó nada.')
}

const nombre = `"${base.replace(/"/g, '""')}"`
if (existe) {
  console.log(`\n1/3 Borrando la base actual…`)
  // FORCE corta las conexiones abiertas (PostgreSQL 13 o más nuevo)
  consultar(mantenimiento, `DROP DATABASE ${nombre} WITH (FORCE)`)
} else {
  console.log(`\n1/3 La base "${base}" no existe: se crea de cero.`)
}
console.log('2/3 Creando la base vacía y cargando el resguardo…')
consultar(mantenimiento, `CREATE DATABASE ${nombre}`)
ejecutar('pg_restore', ['--dbname', url, '--no-owner', '--no-privileges', '--exit-on-error', archivo])

console.log('3/3 Comprobando los datos restaurados…\n')
const ahora = contarFilas(url)
let diferencias = 0
for (const t of TABLAS) {
  const esperado = resumen?.filas?.[t]
  const ok = esperado === undefined || esperado === ahora[t]
  if (!ok) diferencias++
  const detalle = esperado === undefined ? '' : ok ? '' : ` (el resguardo tenía ${esperado})`
  console.log(`  ${ok ? '✓' : '✗'} ${t.padEnd(18)} ${String(ahora[t]).padStart(6)}${detalle}`)
}

if (diferencias) salir(`${diferencias} tablas no coinciden con el resguardo.`)
console.log(`\n✓ Base "${base}" restaurada. Ya podés volver a levantar la API.\n`)
