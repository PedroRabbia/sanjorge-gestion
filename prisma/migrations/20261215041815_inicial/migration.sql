-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('ADMIN', 'VENDEDOR', 'FACTURACION', 'REPARTIDOR');

-- CreateEnum
CREATE TYPE "EstadoPedido" AS ENUM ('NUEVO', 'ACEPTADO', 'FACTURADO', 'OBSERVADO');

-- CreateEnum
CREATE TYPE "EstadoNotaCredito" AS ENUM ('SOLICITADA', 'PENDIENTE_REVISION', 'APROBADA', 'RECHAZADA', 'RESUELTA');

-- CreateEnum
CREATE TYPE "EstadoPendiente" AS ENUM ('PENDIENTE', 'EN_PROCESO', 'RESUELTO');

-- CreateEnum
CREATE TYPE "EstadoQueja" AS ENUM ('NUEVA', 'EN_REVISION', 'EN_PROCESO', 'CERRADA');

-- CreateEnum
CREATE TYPE "EstadoCierre" AS ENUM ('CONFIRMADO', 'ANULADO');

-- CreateEnum
CREATE TYPE "TipoGasto" AS ENUM ('COMBUSTIBLE', 'OTRO');

-- CreateTable
CREATE TABLE "Usuario" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "rol" "Rol" NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "eliminado" BOOLEAN NOT NULL DEFAULT false,
    "debeCambiarClave" BOOLEAN NOT NULL DEFAULT true,
    "intentosFallidos" INTEGER NOT NULL DEFAULT 0,
    "bloqueadoHasta" TIMESTAMP(3),
    "ultimoIngreso" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sesion" (
    "id" TEXT NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "expiraAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip" TEXT,
    "userAgent" TEXT,

    CONSTRAINT "Sesion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Zona" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Zona_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Cliente" (
    "id" SERIAL NOT NULL,
    "numeroCuenta" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "direccion" TEXT,
    "localidad" TEXT,
    "telefono" TEXT,
    "zonaId" INTEGER NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Cliente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Producto" (
    "id" SERIAL NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "unidad" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Producto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pedido" (
    "id" SERIAL NOT NULL,
    "numero" SERIAL NOT NULL,
    "claveEnvio" TEXT NOT NULL,
    "vendedorId" INTEGER NOT NULL,
    "zonaId" INTEGER NOT NULL,
    "clienteId" INTEGER NOT NULL,
    "clienteNombre" TEXT NOT NULL,
    "clienteCuenta" TEXT NOT NULL,
    "zonaNombre" TEXT NOT NULL,
    "estado" "EstadoPedido" NOT NULL DEFAULT 'NUEVO',
    "observaciones" TEXT,
    "observacionFacturacion" TEXT,
    "numeroFacturaExterna" TEXT,
    "aceptadoPorId" INTEGER,
    "aceptadoAt" TIMESTAMP(3),
    "facturadoPorId" INTEGER,
    "facturadoAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pedido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PedidoItem" (
    "id" SERIAL NOT NULL,
    "pedidoId" INTEGER NOT NULL,
    "productoId" INTEGER NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "cantidad" DECIMAL(12,2) NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PedidoItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PedidoEvento" (
    "id" SERIAL NOT NULL,
    "pedidoId" INTEGER NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "estadoAnterior" "EstadoPedido",
    "estadoNuevo" "EstadoPedido" NOT NULL,
    "accion" TEXT NOT NULL,
    "comentario" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PedidoEvento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotaCredito" (
    "id" SERIAL NOT NULL,
    "numero" SERIAL NOT NULL,
    "claveEnvio" TEXT NOT NULL,
    "repartidorId" INTEGER NOT NULL,
    "zonaId" INTEGER NOT NULL,
    "clienteId" INTEGER NOT NULL,
    "clienteNombre" TEXT NOT NULL,
    "clienteCuenta" TEXT NOT NULL,
    "numeroFactura" TEXT,
    "motivo" TEXT NOT NULL,
    "observaciones" TEXT,
    "estado" "EstadoNotaCredito" NOT NULL DEFAULT 'SOLICITADA',
    "comentarioRevision" TEXT,
    "revisadaPorId" INTEGER,
    "revisadaAt" TIMESTAMP(3),
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotaCredito_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotaCreditoItem" (
    "id" SERIAL NOT NULL,
    "notaCreditoId" INTEGER NOT NULL,
    "productoId" INTEGER NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "cantidad" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "NotaCreditoItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pendiente" (
    "id" SERIAL NOT NULL,
    "numero" SERIAL NOT NULL,
    "claveEnvio" TEXT NOT NULL,
    "zonaId" INTEGER NOT NULL,
    "clienteId" INTEGER NOT NULL,
    "clienteNombre" TEXT NOT NULL,
    "clienteCuenta" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "observaciones" TEXT,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "responsableId" INTEGER NOT NULL,
    "estado" "EstadoPendiente" NOT NULL DEFAULT 'PENDIENTE',
    "resolucion" TEXT,
    "resueltoPorId" INTEGER,
    "resueltoAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pendiente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Queja" (
    "id" SERIAL NOT NULL,
    "numero" SERIAL NOT NULL,
    "claveEnvio" TEXT NOT NULL,
    "zonaId" INTEGER NOT NULL,
    "clienteId" INTEGER NOT NULL,
    "clienteNombre" TEXT NOT NULL,
    "clienteCuenta" TEXT NOT NULL,
    "fechaReclamo" TIMESTAMP(3) NOT NULL,
    "descripcion" TEXT NOT NULL,
    "responsableId" INTEGER NOT NULL,
    "estado" "EstadoQueja" NOT NULL DEFAULT 'NUEVA',
    "solucion" TEXT,
    "cerradaPorId" INTEGER,
    "fechaCierre" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Queja_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CierreReparto" (
    "id" SERIAL NOT NULL,
    "numero" SERIAL NOT NULL,
    "claveEnvio" TEXT NOT NULL,
    "repartidorId" INTEGER NOT NULL,
    "zonaId" INTEGER NOT NULL,
    "zonaNombre" TEXT NOT NULL,
    "fecha" DATE NOT NULL,
    "nroCuenta" DECIMAL(14,2) NOT NULL,
    "suma" DECIMAL(14,2) NOT NULL,
    "descuento" DECIMAL(14,2) NOT NULL,
    "nroFinal" DECIMAL(14,2) NOT NULL,
    "totalGastos" DECIMAL(14,2) NOT NULL,
    "totalRecibos" DECIMAL(14,2) NOT NULL,
    "observaciones" TEXT,
    "estado" "EstadoCierre" NOT NULL DEFAULT 'CONFIRMADO',
    "motivoAnulacion" TEXT,
    "modificadoPorId" INTEGER,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CierreReparto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Gasto" (
    "id" SERIAL NOT NULL,
    "cierreId" INTEGER NOT NULL,
    "tipo" "TipoGasto" NOT NULL,
    "descripcion" TEXT NOT NULL,
    "importe" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "Gasto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Recibo" (
    "id" SERIAL NOT NULL,
    "cierreId" INTEGER NOT NULL,
    "numeroRecibo" TEXT,
    "clienteId" INTEGER,
    "clienteNombre" TEXT NOT NULL,
    "importe" DECIMAL(14,2) NOT NULL,
    "observaciones" TEXT,

    CONSTRAINT "Recibo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Auditoria" (
    "id" SERIAL NOT NULL,
    "usuarioId" INTEGER,
    "accion" TEXT NOT NULL,
    "entidad" TEXT NOT NULL,
    "entidadId" TEXT,
    "detalle" JSONB,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_username_key" ON "Usuario"("username");

-- CreateIndex
CREATE INDEX "Sesion_usuarioId_idx" ON "Sesion"("usuarioId");

-- CreateIndex
CREATE UNIQUE INDEX "Zona_nombre_key" ON "Zona"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "Cliente_numeroCuenta_key" ON "Cliente"("numeroCuenta");

-- CreateIndex
CREATE INDEX "Cliente_zonaId_idx" ON "Cliente"("zonaId");

-- CreateIndex
CREATE INDEX "Cliente_nombre_idx" ON "Cliente"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "Producto_codigo_key" ON "Producto"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "Pedido_numero_key" ON "Pedido"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "Pedido_claveEnvio_key" ON "Pedido"("claveEnvio");

-- CreateIndex
CREATE INDEX "Pedido_estado_idx" ON "Pedido"("estado");

-- CreateIndex
CREATE INDEX "Pedido_vendedorId_idx" ON "Pedido"("vendedorId");

-- CreateIndex
CREATE INDEX "Pedido_zonaId_idx" ON "Pedido"("zonaId");

-- CreateIndex
CREATE INDEX "Pedido_createdAt_idx" ON "Pedido"("createdAt");

-- CreateIndex
CREATE INDEX "PedidoItem_pedidoId_idx" ON "PedidoItem"("pedidoId");

-- CreateIndex
CREATE INDEX "PedidoEvento_pedidoId_idx" ON "PedidoEvento"("pedidoId");

-- CreateIndex
CREATE UNIQUE INDEX "NotaCredito_numero_key" ON "NotaCredito"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "NotaCredito_claveEnvio_key" ON "NotaCredito"("claveEnvio");

-- CreateIndex
CREATE INDEX "NotaCredito_estado_idx" ON "NotaCredito"("estado");

-- CreateIndex
CREATE INDEX "NotaCredito_zonaId_idx" ON "NotaCredito"("zonaId");

-- CreateIndex
CREATE INDEX "NotaCredito_repartidorId_idx" ON "NotaCredito"("repartidorId");

-- CreateIndex
CREATE UNIQUE INDEX "Pendiente_numero_key" ON "Pendiente"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "Pendiente_claveEnvio_key" ON "Pendiente"("claveEnvio");

-- CreateIndex
CREATE INDEX "Pendiente_estado_idx" ON "Pendiente"("estado");

-- CreateIndex
CREATE INDEX "Pendiente_zonaId_idx" ON "Pendiente"("zonaId");

-- CreateIndex
CREATE UNIQUE INDEX "Queja_numero_key" ON "Queja"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "Queja_claveEnvio_key" ON "Queja"("claveEnvio");

-- CreateIndex
CREATE INDEX "Queja_estado_idx" ON "Queja"("estado");

-- CreateIndex
CREATE INDEX "Queja_zonaId_idx" ON "Queja"("zonaId");

-- CreateIndex
CREATE UNIQUE INDEX "CierreReparto_numero_key" ON "CierreReparto"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "CierreReparto_claveEnvio_key" ON "CierreReparto"("claveEnvio");

-- CreateIndex
CREATE INDEX "CierreReparto_zonaId_fecha_idx" ON "CierreReparto"("zonaId", "fecha");

-- CreateIndex
CREATE INDEX "CierreReparto_repartidorId_fecha_idx" ON "CierreReparto"("repartidorId", "fecha");

-- CreateIndex
CREATE INDEX "Gasto_cierreId_idx" ON "Gasto"("cierreId");

-- CreateIndex
CREATE INDEX "Recibo_cierreId_idx" ON "Recibo"("cierreId");

-- CreateIndex
CREATE INDEX "Auditoria_entidad_entidadId_idx" ON "Auditoria"("entidad", "entidadId");

-- CreateIndex
CREATE INDEX "Auditoria_usuarioId_idx" ON "Auditoria"("usuarioId");

-- CreateIndex
CREATE INDEX "Auditoria_createdAt_idx" ON "Auditoria"("createdAt");

-- AddForeignKey
ALTER TABLE "Sesion" ADD CONSTRAINT "Sesion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cliente" ADD CONSTRAINT "Cliente_zonaId_fkey" FOREIGN KEY ("zonaId") REFERENCES "Zona"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_vendedorId_fkey" FOREIGN KEY ("vendedorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_zonaId_fkey" FOREIGN KEY ("zonaId") REFERENCES "Zona"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_aceptadoPorId_fkey" FOREIGN KEY ("aceptadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_facturadoPorId_fkey" FOREIGN KEY ("facturadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PedidoItem" ADD CONSTRAINT "PedidoItem_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PedidoItem" ADD CONSTRAINT "PedidoItem_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "Producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PedidoEvento" ADD CONSTRAINT "PedidoEvento_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PedidoEvento" ADD CONSTRAINT "PedidoEvento_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotaCredito" ADD CONSTRAINT "NotaCredito_repartidorId_fkey" FOREIGN KEY ("repartidorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotaCredito" ADD CONSTRAINT "NotaCredito_zonaId_fkey" FOREIGN KEY ("zonaId") REFERENCES "Zona"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotaCredito" ADD CONSTRAINT "NotaCredito_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotaCredito" ADD CONSTRAINT "NotaCredito_revisadaPorId_fkey" FOREIGN KEY ("revisadaPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotaCreditoItem" ADD CONSTRAINT "NotaCreditoItem_notaCreditoId_fkey" FOREIGN KEY ("notaCreditoId") REFERENCES "NotaCredito"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotaCreditoItem" ADD CONSTRAINT "NotaCreditoItem_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "Producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pendiente" ADD CONSTRAINT "Pendiente_zonaId_fkey" FOREIGN KEY ("zonaId") REFERENCES "Zona"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pendiente" ADD CONSTRAINT "Pendiente_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pendiente" ADD CONSTRAINT "Pendiente_responsableId_fkey" FOREIGN KEY ("responsableId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pendiente" ADD CONSTRAINT "Pendiente_resueltoPorId_fkey" FOREIGN KEY ("resueltoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Queja" ADD CONSTRAINT "Queja_zonaId_fkey" FOREIGN KEY ("zonaId") REFERENCES "Zona"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Queja" ADD CONSTRAINT "Queja_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Queja" ADD CONSTRAINT "Queja_responsableId_fkey" FOREIGN KEY ("responsableId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Queja" ADD CONSTRAINT "Queja_cerradaPorId_fkey" FOREIGN KEY ("cerradaPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CierreReparto" ADD CONSTRAINT "CierreReparto_repartidorId_fkey" FOREIGN KEY ("repartidorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CierreReparto" ADD CONSTRAINT "CierreReparto_zonaId_fkey" FOREIGN KEY ("zonaId") REFERENCES "Zona"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CierreReparto" ADD CONSTRAINT "CierreReparto_modificadoPorId_fkey" FOREIGN KEY ("modificadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Gasto" ADD CONSTRAINT "Gasto_cierreId_fkey" FOREIGN KEY ("cierreId") REFERENCES "CierreReparto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Recibo" ADD CONSTRAINT "Recibo_cierreId_fkey" FOREIGN KEY ("cierreId") REFERENCES "CierreReparto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Recibo" ADD CONSTRAINT "Recibo_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Auditoria" ADD CONSTRAINT "Auditoria_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
