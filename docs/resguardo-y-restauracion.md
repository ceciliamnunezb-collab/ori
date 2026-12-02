# Instructivo de resguardo y restauración de la base de datos

Sistema Ori. Este instructivo explica cómo se hace una copia de seguridad (resguardo) de la base de datos PostgreSQL y cómo se recupera la base a partir de esa copia (restauración), incluso si la base se borró por completo.

## 1. Qué se resguarda

El resguardo es una copia completa de la base de Ori:

- **Estructura:** tablas, índices, restricciones, funciones y los triggers de auditoría.
- **Datos:** negocio, profesional, usuarios, grupos y permisos, clientes, servicios, agenda y disponibilidad, turnos, cobros, notificaciones y el historial de auditoría.
- **Historial de migraciones** (`_prisma_migrations`). La base restaurada queda en la misma versión que tenía al resguardarse.

Lo que **no** entra en el resguardo:

- **El código:** está en el repositorio de GitHub.
- **El archivo `.env`** con las claves: se guarda aparte, en un lugar seguro.

Cada resguardo genera dos archivos en la carpeta `resguardos/`:

| Archivo | Contenido |
|---|---|
| `ori_AAAA-MM-DD_HH-MM-SS.backup` | La copia de la base, en formato propio de PostgreSQL (comprimido). |
| `ori_AAAA-MM-DD_HH-MM-SS.json` | Resumen: fecha, tamaño y cuántas filas tenía cada tabla. Al restaurar se usa para comprobar que no falte nada. |

La carpeta `resguardos/` no se sube a GitHub, porque contiene datos personales de clientes.

## 2. Requisitos

- PostgreSQL instalado. Los programas `pg_dump`, `pg_restore` y `psql` vienen con la instalación.
  - En Windows se buscan solos en `C:\Program Files\PostgreSQL\<versión>\bin`.
  - Si están en otra carpeta, indicarla en el `.env` con `PG_BIN`.
- Node.js (el mismo que usa el proyecto).
- El archivo `.env` con `DATABASE_URL` apuntando a la base de Ori.
- Opcional en el `.env`:
  - `RESGUARDOS_DIR`: carpeta de los resguardos. Por defecto, `resguardos`.
  - `RESGUARDOS_CONSERVAR`: cuántos resguardos se guardan. Por defecto, 15. Al crear uno nuevo se borran los más viejos.

Todos los comandos se ejecutan en una terminal (Git Bash), parada en la carpeta del proyecto.

## 3. Hacer un resguardo

```bash
npm run resguardo
```

Salida esperada:

```
Resguardando la base "ori"…
✓ Resguardo creado: C:\...\ori-backend\resguardos\ori_2026-12-14_21-30-05.backup
  69 KB · 24 tablas con datos
  10 clientes · 49 turnos · 40 cobros · 3 usuarios
```

El script hace cuatro cosas:

1. Cuenta las filas de las tablas principales.
2. Genera la copia con `pg_dump`.
3. Comprueba que el archivo se pueda leer, con `pg_restore --list`.
4. Guarda el resumen y borra los resguardos que excedan el máximo configurado.

La API puede estar funcionando mientras se hace el resguardo: la copia es consistente aunque haya uso.

## 4. Resguardo automático diario (Windows)

El script `scripts/resguardo-programado.cmd` hace el resguardo y deja el resultado de cada corrida en `resguardos/registro.log`. Para que se ejecute todos los días:

1. Abrir el **Programador de tareas** de Windows.
2. **Crear tarea básica…** con el nombre "Ori - resguardo diario".
3. **Desencadenador:** Diariamente, a la hora de cierre del negocio (por ejemplo, 21:00).
4. **Acción:** Iniciar un programa. En **Programa o script**, elegir `scripts\resguardo-programado.cmd` dentro de la carpeta del proyecto.
5. Finalizar. Para probarla: botón derecho sobre la tarea > **Ejecutar**. Después, revisar `resguardos/registro.log`.

## 5. Copia fuera del equipo

Un resguardo que solo está en la misma computadora no sirve si se rompe el disco o se pierde el equipo. Por eso se recomienda copiar la carpeta `resguardos/` periódicamente (por ejemplo, una vez por semana) a otro lugar: un pendrive o una carpeta en la nube.

La regla habitual es **3-2-1**: 3 copias, en 2 medios distintos, 1 fuera del lugar.

## 6. Restaurar la base

La restauración reemplaza la base actual por la del resguardo. Todo lo que se cargó después de ese resguardo se pierde.

1. **Detener la API:** en la terminal donde corre, `Ctrl + C`.
2. **Restaurar el resguardo más nuevo:**

   ```bash
   npm run restaurar
   ```

   Para restaurar uno en particular, indicar el archivo:

   ```bash
   npm run restaurar -- resguardos/ori_2026-12-14_21-30-05.backup
   ```

3. **Confirmar.** Si la base existe, el script pide confirmación: escribir `RESTAURAR` y Enter. Cualquier otra respuesta cancela sin tocar nada. Si la base no existe (porque se borró), no pregunta.

   Si la terminal no deja escribir la confirmación, agregar `--si`:

   ```bash
   npm run restaurar -- --si
   ```

4. **Revisar la salida.** Debe terminar con todas las tablas en ✓:

   ```
   1/3 La base "ori" no existe: se crea de cero.
   2/3 Creando la base vacía y cargando el resguardo…
   3/3 Comprobando los datos restaurados…

     ✓ profesional             1
     ✓ usuario                 3
     ✓ cliente                10
     ✓ servicio                5
     ✓ turno                  49
     ✓ turno_servicio         52
     ✓ cobro                  40
     ✓ notificacion            0
     ✓ auditoria_turno        36
     ✓ auditoria_cliente       7

   ✓ Base "ori" restaurada. Ya podés volver a levantar la API.
   ```

5. **Levantar la API** (`npm run start:dev`). Entrar a la aplicación y comprobar que estén la agenda, los clientes y los cobros.

Qué hace el script:

1. Si la base existe, la borra, cortando las conexiones abiertas.
2. Crea la base vacía con el mismo nombre.
3. Carga el resguardo con `pg_restore`, que se detiene ante el primer error.
4. Compara las filas de cada tabla con las del resumen `.json`. Si alguna no coincide, lo informa y termina con error.

## 7. Demostración: borrar la base y recuperarla

Guion para mostrar el procedimiento completo:

1. Con la API levantada, mostrar la agenda de la semana y la lista de clientes.
2. Hacer un resguardo: `npm run resguardo`.
3. Detener la API (`Ctrl + C`).
4. Borrar la base. En pgAdmin: botón derecho sobre la base `ori` > **Delete (Force)**. O desde la terminal:

   ```bash
   psql -U postgres -c 'DROP DATABASE ori WITH (FORCE)'
   ```

5. Mostrar que la base ya no está y que la API no puede arrancar, o la aplicación no puede ingresar.
6. Restaurar: `npm run restaurar`. Como la base no existe, se crea de cero.
7. Levantar la API. Ingresar y mostrar que la agenda, los clientes, los cobros y el historial de auditoría volvieron tal como estaban.

## 8. Problemas frecuentes

| Mensaje | Causa y solución |
|---|---|
| `No se encontró pg_dump` | PostgreSQL no está en la ruta habitual. Agregar `PG_BIN` en el `.env` con la carpeta `bin` de PostgreSQL. |
| `Falta DATABASE_URL en el archivo .env` | Copiar `.env.example` como `.env` y completar la conexión. |
| `password authentication failed` | La clave de `DATABASE_URL` no es la del usuario de PostgreSQL. |
| `No hay resguardos en la carpeta resguardos/` | Todavía no se hizo ninguno, o `RESGUARDOS_DIR` apunta a otra carpeta. |
| `X tablas no coinciden con el resguardo` | La restauración quedó incompleta. Volver a correrla. Si se repite, probar con el resguardo anterior. |
| La versión de `pg_dump` es más vieja que el servidor | Usar las herramientas de la misma versión de PostgreSQL que el servidor (indicar esa carpeta en `PG_BIN`). |
