# Ori · Frontend

React + TypeScript con Vite. Consume la API de NestJS de la carpeta raíz.

## Levantarlo en desarrollo

Hacen falta dos terminales:

```bash
# Terminal 1, en la raíz del repo: la API en http://localhost:3000
npm run start:dev

# Terminal 2: el frontend en http://localhost:5173
cd web
npm install      # solo la primera vez
npm run dev
```

El frontend llama a `/api/...` y Vite reenvía esos pedidos a la API
(ver `vite.config.ts`), así que no hace falta configurar CORS.

## Estructura

| Carpeta | Qué hay |
| --- | --- |
| `src/api` | Cliente HTTP: agrega el token y traduce los errores de la API |
| `src/sesion` | Sesión iniciada y permisos del usuario |
| `src/componentes` | Piezas reutilizables (marco, campos, avisos, logotipo) |
| `src/paginas` | Una pantalla por archivo |
| `src/menu.ts` | Opciones del menú y el permiso que exige cada una |
| `src/index.css` | Sistema de diseño de Ori: colores, tipografía, espacios |

## Comandos

| Comando | Para qué |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Chequeo de tipos y compilación de producción |
| `npm run lint` | Lint (oxlint) |
