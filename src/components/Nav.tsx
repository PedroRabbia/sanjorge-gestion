"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { ItemMenu } from "@/lib/menu";

export function Nav({ items, nombre, rol, logout }: { items: ItemMenu[]; nombre: string; rol: string; logout: () => Promise<void> }) {
  const path = usePathname();
  const [abierto, setAbierto] = useState(false);
  const activo = (href: string) => (href === "/" ? path === "/" : path === href || (path.startsWith(href + "/") && !items.some((i) => i.href !== href && i.href.startsWith(href) && path.startsWith(i.href))));

  const lista = (
    <nav className="flex flex-col gap-1 p-3">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          onClick={() => setAbierto(false)}
          className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${activo(i.href) ? "bg-white/15 text-white" : "text-brand-100 hover:bg-white/10 hover:text-white"}`}
        >
          <span aria-hidden className="w-5 text-center">{i.icon}</span>
          {i.label}
        </Link>
      ))}
    </nav>
  );

  const pie = (
    <div className="border-t border-white/10 p-4 text-sm">
      <div className="font-semibold text-white">{nombre}</div>
      <div className="text-xs text-brand-200">{rol}</div>
      <div className="mt-3 flex gap-3">
        <Link href="/cambiar-clave" className="text-brand-100 hover:text-white hover:underline">Contraseña</Link>
        <form action={logout}><button className="text-brand-100 hover:text-white hover:underline">Cerrar sesión</button></form>
      </div>
    </div>
  );

  return (
    <>
      {/* Barra superior en celular */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-brand-800 px-4 py-3 text-white shadow lg:hidden">
        <Link href="/" className="font-bold">San Jorge</Link>
        <button onClick={() => setAbierto(!abierto)} className="rounded-lg px-3 py-1.5 text-sm font-semibold ring-1 ring-white/30" aria-expanded={abierto}>
          {abierto ? "Cerrar" : "Menú"}
        </button>
      </header>
      {abierto && (
        <div className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setAbierto(false)}>
          <aside className="absolute bottom-0 left-0 top-[52px] flex w-72 flex-col justify-between overflow-y-auto bg-brand-800" onClick={(e) => e.stopPropagation()}>
            {lista}
            {pie}
          </aside>
        </div>
      )}
      {/* Barra lateral en computadora/tablet grande */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col justify-between overflow-y-auto bg-brand-800 lg:flex">
        <div>
          <div className="px-6 pb-2 pt-6">
            <div className="text-lg font-bold text-white">San Jorge</div>
            <div className="text-xs text-brand-200">Gestión interna</div>
          </div>
          {lista}
        </div>
        {pie}
      </aside>
    </>
  );
}
