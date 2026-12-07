# Resultados de pruebas del frontend

Generado el 2026-11-14 con `node scripts/reporte-pruebas.mjs` a partir de `vitest` (pruebas unitarias con la API simulada) y `playwright` (extremo a extremo con la API real y la base de pruebas, datos ficticios). No se edita a mano.

> Extremo a extremo ejecutado contra la API real con la base de pruebas.

## Resumen por suite

| Suite | Tipo | Pruebas | Pasan | Fallan | Tiempo (s) |
| ----- | ---- | ------- | ----- | ------ | ---------- |
| tests/e2e/flujos.spec.ts | Extremo a extremo | 8 | 8 | 0 | 52.00 |
| tests/unit/agenda.test.ts | Unitaria | 25 | 25 | 0 | 11.16 |
| tests/unit/api.test.ts | Unitaria | 8 | 8 | 0 | 0.06 |
| tests/unit/archivos.test.ts | Unitaria | 22 | 22 | 0 | 14.09 |
| tests/unit/auxiliares.test.ts | Unitaria | 9 | 9 | 0 | 0.96 |
| tests/unit/avisos-badge.test.ts | Unitaria | 4 | 4 | 0 | 0.76 |
| tests/unit/avisos-reagendar.test.ts | Unitaria | 4 | 4 | 0 | 0.05 |
| tests/unit/avisos.test.ts | Unitaria | 18 | 18 | 0 | 2.00 |
| tests/unit/campana-avisos.test.ts | Unitaria | 16 | 16 | 0 | 3.74 |
| tests/unit/clientes-formulario.test.ts | Unitaria | 12 | 12 | 0 | 8.85 |
| tests/unit/clientes-pagina.test.ts | Unitaria | 16 | 16 | 0 | 8.27 |
| tests/unit/configuracion.test.ts | Unitaria | 10 | 10 | 0 | 0.66 |
| tests/unit/correcciones-detalle.test.ts | Unitaria | 22 | 22 | 0 | 12.24 |
| tests/unit/correcciones-fases.test.ts | Unitaria | 12 | 12 | 0 | 0.94 |
| tests/unit/correcciones-lista.test.ts | Unitaria | 15 | 15 | 0 | 0.98 |
| tests/unit/dashboard-utils.test.ts | Unitaria | 4 | 4 | 0 | 0.03 |
| tests/unit/dashboard.test.ts | Unitaria | 28 | 28 | 0 | 9.58 |
| tests/unit/diagnosticos.test.ts | Unitaria | 15 | 15 | 0 | 2.14 |
| tests/unit/etapas.test.ts | Unitaria | 18 | 18 | 0 | 4.28 |
| tests/unit/expediente.test.ts | Unitaria | 22 | 22 | 0 | 11.26 |
| tests/unit/f0.test.ts | Unitaria | 45 | 45 | 0 | 15.18 |
| tests/unit/f1.test.ts | Unitaria | 45 | 45 | 0 | 11.41 |
| tests/unit/login.smoke.test.ts | Unitaria | 1 | 1 | 0 | 0.22 |
| tests/unit/login.test.ts | Unitaria | 6 | 6 | 0 | 0.63 |
| tests/unit/menu.test.ts | Unitaria | 15 | 15 | 0 | 3.78 |
| tests/unit/middleware.test.ts | Unitaria | 5 | 5 | 0 | 0.06 |
| tests/unit/permisos.test.ts | Unitaria | 3 | 3 | 0 | 0.01 |
| tests/unit/reportes.test.ts | Unitaria | 21 | 21 | 0 | 2.08 |
| tests/unit/sesion.test.ts | Unitaria | 5 | 5 | 0 | 0.07 |
| tests/unit/usuarios-formulario.test.ts | Unitaria | 17 | 17 | 0 | 4.31 |
| tests/unit/usuarios-pagina.test.ts | Unitaria | 12 | 12 | 0 | 4.74 |
| **Total** | | **463** | **463** | **0** | **186.54** |

Las pruebas pendientes (`skip`, `todo` u omitidas) cuentan en "Pruebas" pero no en "Pasan" ni "Fallan".

## Casos CF

| ID | Descripción | Resultado |
| -- | ----------- | --------- |
| CF-01 | iniciar sesión guarda token y usuario en sessionStorage y en el almacén; no usa localStorage | ✔ Pasa |
| CF-01 | la sesión se rehidrata desde sessionStorage al recargar | ✔ Pasa |
| CF-02 | al vencer el token se cierra la sesión, se limpian los datos y se redirige a /login con mensaje | ✔ Pasa |
| CF-03 | useApi agrega Authorization: Bearer a cada petición | ✔ Pasa |
| CF-04 | un 401 con sesión limpia la sesión y redirige a /login | ✔ Pasa |
| CF-04 | un 403 muestra aviso de falta de permiso sin cerrar la sesión | ✔ Pasa |
| CF-05 | un 400 con arreglo de mensajes se convierte en errores por campo | ✔ Pasa |
| CF-06 | con rol no permitido redirige al inicio | ✔ Pasa |
| CF-06 | sin bucles: seguir las redirecciones termina en una ruta que deja pasar, en a lo sumo 2 saltos | ✔ Pasa |
| CF-06 | sin sesión redirige a /login desde cualquier ruta protegida, y deja pasar /login | ✔ Pasa |
| CF-07 | devuelve solo las entradas de cada rol (las de la especificación y las de los wireframes) | ✔ Pasa |
| CF-07 | el Auxiliar no ve Reportes ni Usuarios, y el Asesor no ve Usuarios | ✔ Pasa |
| CF-08 | muestra el error genérico cuando el login responde 401 | ✔ Pasa |
| CF-08 | rechaza un correo con formato inválido | ✔ Pasa |
| CF-08 | valida campos obligatorios y no llama a la API si faltan | ✔ Pasa |
| CF-09 | Bloqueado exige motivo | ✔ Pasa |
| CF-09 | En proceso acepta de 20 a 90 y rechaza fuera de rango, vacío o con decimales | ✔ Pasa |
| CF-09 | Finalizado no pide avance: envía solo el estatus | ✔ Pasa |
| CF-10 | el Auxiliar y el Supervisor ven la agenda sin botones de edición | ✔ Pasa |
| CF-10 | el selector lista solo los clientes que devuelve la API | ✔ Pasa |
| CF-10 | exige cliente, fecha, hora y motivo | ✔ Pasa |
| CF-11 | el contador del menú refleja los pendientes y baja al atender uno | ✔ Pasa |
| CF-12 | el botón de cambio de estatus solo aparece para el Asesor; el historial lo ven todos | ✔ Pasa |
| CF-13 | descargar pide el archivo con el token y lo guarda con el nombre de Content-Disposition | ✔ Pasa |
| CF-14 | la búsqueda filtra por nombre y por CURP, sin distinguir mayúsculas ni acentos | ✔ Pasa |
| CF-15 | Asesor: entra, crea un cliente, abre su expediente, cambia el estatus de una etapa y ve el historial | ✔ Pasa |
| CF-16 | Asesor: descarga el PDF del F0 y su contenido empieza con %PDF- | ✔ Pasa |
| CF-17 | Asesor: agenda un evento y lo reagenda | ✔ Pasa |
| CF-18 | Auxiliar: ve solo clientes autorizados, sube un documento, ve las etapas en solo lectura y no ve Reportes ni Usuarios | ✔ Pasa |
| CF-19 | Supervisor: crea y desactiva un usuario y reasigna un cliente | ✔ Pasa |
| CF-20 | Supervisor: genera el reporte semanal y descarga su PDF | ✔ Pasa |
| CF-21 | aparece un aviso para un compromiso a 2 días y se atiende | ✔ Pasa |
| CF-22 | una ruta sin permiso redirige; con token vencido se vuelve al login | ✔ Pasa |

## Capturas (datos ficticios)

Tomadas por Playwright en `docs/capturas/`.

| Archivo |
| ------- |
| 01-login.png |
| 02-usuarios.png |
| 03-clientes.png |
| 04-expediente-etapas.png |
| 05-agenda.png |
| 06-avisos.png |
| 07-reportes.png |
| 08-f0-diagnostico-inicial.pdf |
| 09-reporte-semanal.pdf |
