"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { buttonClass, Logo } from "@/components/ui";
import { isMock } from "@/lib/api";
import { useAuth } from "@/lib/auth";

function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email.trim(), password);
      const next = params.get("next");
      router.replace(next && next.startsWith("/") ? next : "/studies");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Нэвтэрч чадсангүй.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full max-w-sm flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <Logo />
      <div>
        <h1 className="text-2xl font-bold">Нэвтрэх</h1>
        <p className="mt-1 text-slate-600">Эмчийн бүртгэлээрээ нэвтэрнэ үү.</p>
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2.5 text-rose-800">
          {error}
        </p>
      )}
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">Имэйл</span>
        <input
          type="email"
          required
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-h-11 rounded-lg border border-slate-300 px-3"
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">Нууц үг</span>
        <input
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="min-h-11 rounded-lg border border-slate-300 px-3"
        />
      </label>
      <button type="submit" disabled={busy} className={buttonClass("primary")}>
        {busy ? "Нэвтэрч байна…" : "Нэвтрэх"}
      </button>
      {isMock && <p className="text-xs text-slate-500">Mock горим: дурын имэйл, 4-өөс дээш тэмдэгттэй нууц үг.</p>}
      <p className="text-xs leading-relaxed text-slate-500">
        MedSegAssist нь судалгааны прототип, шийдвэр дэмжих хэрэгсэл. Эмнэлзүйн оношийг орлохгүй.
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-6">
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
