"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { isMock } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Logo } from "./ui";

/** Цайвар горимын толгой (жагсаалт, байршуулах, дүгнэлт). */
export function AppHeader({ crumbs }: { crumbs?: { label: string; href?: string }[] }) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  return (
    <header className="flex flex-wrap items-center gap-4 border-b border-slate-200 bg-white px-6 py-3.5 lg:px-8">
      <Link href="/studies" aria-label="Нүүр">
        <Logo />
      </Link>
      {crumbs ? (
        <nav aria-label="Замчлал" className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-2">
              {i > 0 && <span aria-hidden="true">/</span>}
              {c.href ? (
                <Link href={c.href} className="text-brand hover:underline">
                  {c.label}
                </Link>
              ) : (
                <span className="font-semibold text-slate-900">{c.label}</span>
              )}
            </span>
          ))}
        </nav>
      ) : (
        <nav aria-label="Үндсэн цэс" className="flex gap-1">
          <Link href="/studies" className={`rounded-lg px-3.5 py-2.5 text-sm ${pathname === "/studies" ? "bg-brand-light font-semibold text-brand" : "text-slate-600"}`}>
            Шинжилгээ
          </Link>
        </nav>
      )}
      <div className="flex-1" />
      {isMock && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">Mock горим</span>}
      {user && (
        <span className="text-sm text-slate-600">
          {user.name} · {user.hospital}
        </span>
      )}
      <button
        type="button"
        onClick={() => {
          logout();
          router.replace("/login");
        }}
        className="min-h-11 rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-100"
      >
        Гарах
      </button>
    </header>
  );
}
