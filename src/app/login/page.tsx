"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Shield } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Sign in failed");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-4">
      <div
        className="surface-card w-full max-w-sm rounded-3xl p-6 space-y-5"
        style={{ boxShadow: "var(--shadow-float)" }}
      >
        <div className="flex items-center gap-3">
          <img
            src="/images/liga-logo.jpg"
            alt="Liga computer"
            className="w-12 h-12 rounded-2xl object-cover border"
            style={{ borderColor: "var(--border)" }}
          />
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider accent-gradient-text">
              <Shield className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
              <span>Private Console</span>
            </div>
            <h1 className="text-xl font-black">Liga Admin Sign In</h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label htmlFor="admin-user" className="block text-xs font-bold">
              Username
            </label>
            <input
              id="admin-user"
              type="text"
              required
              autoCapitalize="none"
              autoCorrect="off"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin"
              className="w-full h-11 px-3.5 rounded-xl border outline-none text-base"
              style={{
                background: "var(--surface)",
                borderColor: "var(--border)",
              }}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="admin-pass" className="block text-xs font-bold">
              Password
            </label>
            <input
              id="admin-pass"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full h-11 px-3.5 rounded-xl border outline-none text-base"
              style={{
                background: "var(--surface)",
                borderColor: "var(--border)",
              }}
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl p-2.5 text-xs font-bold bg-red-500/10 text-red-500 border border-red-500/30"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="pressable accent-gradient-btn w-full h-12 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Lock className="w-4 h-4" />
            <span>{loading ? "Signing in..." : "Sign In"}</span>
          </button>
        </form>

        {process.env.NODE_ENV !== "production" && (
          <div
            className="rounded-2xl p-3 text-[11px] flex items-center justify-between gap-2 border"
            style={{
              background: "var(--surface)",
              borderColor: "var(--border)",
              color: "var(--ink-muted)",
            }}
          >
            <span>
              Demo: <strong style={{ color: "var(--ink)" }}>admin</strong> /{" "}
              <strong style={{ color: "var(--ink)" }}>liga2026</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setUsername("admin");
                setPassword("liga2026");
              }}
              className="pressable px-2.5 py-1 rounded-lg font-bold border cursor-pointer"
              style={{
                background: "var(--surface-elevated)",
                borderColor: "var(--border)",
                color: "var(--ink)",
              }}
            >
              Fill
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
