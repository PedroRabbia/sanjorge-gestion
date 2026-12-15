# Distribuidora San Jorge · Sistema de gestión interna

Sistema web para organizar la operación diaria de la distribuidora: notas de pedido, recepción y facturación (Sonia Suárez), reparto, notas de crédito internas, pendientes, quejas, cierres de reparto, gastos, recibos, usuarios e historial.

> **Este sistema NO factura.** La facturación sigue haciéndose en el sistema externo. Las "notas de crédito" de esta aplicación son **solicitudes internas**, no comprobantes fiscales.

## Tecnología

| Parte | Elección |
|---|---|
| Aplicación web | Next.js 15 (React 19) + TypeScript, funciona en PC, tablet y celular |
| Base de datos | PostgreSQL (Prisma ORM, migraciones versionadas) |
| Seguridad | Contraseñas con bcrypt, sesiones en base de datos con cookie `httpOnly`, bloqueo tras 5 intentos fallidos, permisos por rol verificados en el servidor, cabeceras de seguridad |
| Historial | Tabla `Auditoria` con usuario, fecha y hora, IP y detalle (antes/después) de cada operación |
| Concurrencia | Bloqueo optimista (campo `version`): si dos personas editan lo mismo, la segunda recibe un aviso en vez de pisar el cambio |
| Duplicados | Cada formulario envía una clave única: un doble clic o un reintento no crea dos pedidos/cierres. Los cierres de la misma zona y fecha piden confirmación |

## Roles

| Rol | Puede |
|---|---|
| **Administrador / Dueño** | Todo: usuarios, clientes, productos, zonas, todos los pedidos y cierres, corregir o anular cierres (con motivo), dinero y reportes, historial, exportar a Excel |
| **Vendedor** | Hacer notas de pedido, ver sus pedidos y su estado, corregir pedidos observados. No puede aceptar ni facturar, ni modificar pedidos aceptados |
| **Facturación (Sonia Suárez)** | Panel *Pedidos recibidos*: ACEPTAR, marcar FACTURADO (son pasos separados) u OBSERVAR y devolver al vendedor. Revisar notas de crédito internas |
| **Repartidor** | Notas de crédito internas, pendientes, quejas (y cierre de queja), cierres de reparto con gastos y recibos, ver sus cierres anteriores. No puede modificar cierres guardados |

## Cierre de reparto

```
NRO. FINAL = NRO. DE CUENTA − SUMA − DESCUENTO
```

La fórmula está en `src/lib/money.ts` (`calcularNroFinal`) y **se calcula siempre en el servidor**; no debe modificarse sin autorización. Los importes se manejan en centavos para evitar errores de redondeo. Los gastos (combustible / otros) y los recibos se guardan por separado y **no** alteran el número final.

## Correr en una computadora (desarrollo)

Requisitos: Node.js 20 o superior y PostgreSQL 14 o superior.

```bash
npm install
cp .env.example .env          # y completar DATABASE_URL
npx prisma migrate deploy     # crea las tablas
SEED_DEMO=1 npm run db:seed   # datos FICTICIOS de prueba (opcional)
npm run dev                   # http://localhost:3000
```

Con datos demo, los usuarios son `admin`, `vendedor1`, `vendedor2`, `vendedor3`, `sonia`, `repartidor1`, `repartidor2` con la contraseña `demo1234`. **No usar los datos demo en producción.**

En Windows (PowerShell) las variables se ponen así: `$env:SEED_DEMO="1"; npm run db:seed`.

## Publicar en internet (producción)

El sistema no depende de ninguna PC encendida: corre en un servidor en la nube con una base PostgreSQL administrada.

### Opción A: Render (todo en un lugar)
1. Crear una cuenta en render.com y conectar este repositorio de GitHub.
2. *New → Blueprint* y elegir este repo: `render.yaml` crea la web y la base PostgreSQL (con copias de seguridad diarias automáticas).
3. Cuando termine el primer despliegue, abrir la *Shell* del servicio y crear el administrador:
   ```bash
   ADMIN_INITIAL_USERNAME=tu_usuario ADMIN_INITIAL_PASSWORD='UnaClaveSegura123' npm run db:seed
   ```
4. Ingresar con ese usuario, cambiar la contraseña, y cargar zonas, clientes, productos y usuarios desde el menú de administración.

### Opción B: Vercel + Neon (recomendada)
1. En vercel.com: *Add New → Project*, importar `sanjorge-gestion` y desplegar.
2. En el proyecto: *Storage → Create Database → Neon* y conectarla al proyecto (agrega `DATABASE_URL` y `DATABASE_URL_UNPOOLED`).
3. En *Settings → Environment Variables* agregar:
   - Para probar: `SEED_DEMO=1` y `DEMO_PASSWORD=<una contraseña>` (crea usuarios y datos ficticios).
   - Para producción: `ADMIN_INITIAL_USERNAME` y `ADMIN_INITIAL_PASSWORD` (sólo crea el administrador). Sin `SEED_DEMO`.
4. *Deployments → Redeploy*. El script `vercel-build` aplica las migraciones y la carga inicial automáticamente.

## Copias de seguridad

- **Automáticas:** usar un proveedor de PostgreSQL con backups diarios (Render, Neon, Supabase los incluyen).
- **Manuales:** `npm run db:backup` genera `backups/sanjorge_FECHA.dump` con `pg_dump`. Se restaura con `pg_restore --clean -d <DATABASE_URL> archivo.dump`.
- **Exportar a Excel:** *Dinero y reportes → Descargar cierres / gastos / recibos / pedidos*.

Los registros importantes nunca se borran: los usuarios eliminados se desactivan, las zonas/clientes/productos se marcan inactivos y los cierres se anulan con motivo.

## Cargar datos reales

En *Clientes* y *Productos* hay un cuadro **Importar desde Excel**: se copian las columnas desde Excel y se pegan.
- Clientes: `N° CUENTA · NOMBRE · ZONA · DIRECCIÓN · LOCALIDAD · TELÉFONO`
- Productos: `CÓDIGO · NOMBRE · UNIDAD`

## Pruebas

```bash
npm run test:unit                                   # fórmulas, permisos, validaciones
DATABASE_URL=postgresql://.../sanjorge_test npm test   # + pruebas de integración (base cuyo nombre contenga "test"; se borra)
```

## Estructura

```
prisma/schema.prisma        Modelo de datos
src/lib/services/           Reglas de negocio (pedidos, reparto, cierres, admin, auth)
src/lib/permisos.ts         Matriz de permisos por rol
src/app/(app)/              Pantallas
src/app/actions/            Acciones del servidor (verifican sesión y permiso)
tests/                      Pruebas automáticas
```
