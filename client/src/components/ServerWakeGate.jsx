import { useCallback, useEffect, useRef, useState } from "react";
import { API_URL } from "../api/client";

/**
 * Free hosts (e.g. Bonto's free plan) put the API app to sleep after 30 minutes
 * of inactivity. While it wakes up, the first API requests are answered by the
 * host's HTML loading page instead of our JSON API, which would make the SPA
 * look broken or logged out on the first visit.
 *
 * This gate probes `/api/health` before the app mounts and retries until the
 * API answers with JSON, then renders the real application. On a warm server
 * the probe succeeds in milliseconds, so the gate is invisible.
 */
const HEALTH_URL = `${API_URL.replace(/\/+$/, "")}/health`;
const MAX_WAIT_MS = 45000;
const POLL_MS = 1200;
const PROBE_TIMEOUT_MS = 6000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default function ServerWakeGate({ children }) {
  const [ready, setReady] = useState(false);
  const [slow, setSlow] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const runRef = useRef(0);

  const probe = useCallback(async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
    try {
      const res = await fetch(`${HEALTH_URL}?wake=${Date.now()}`, {
        method: "GET",
        cache: "no-store",
        credentials: "omit",
        signal: controller.signal,
      });
      const type = res.headers.get("content-type") || "";
      if (!res.ok || !type.includes("application/json")) return false;
      const data = await res.json().catch(() => null);
      return data?.status === "ok";
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }, []);

  const wake = useCallback(async () => {
    const runId = ++runRef.current;
    setTimedOut(false);
    setSlow(false);
    const started = Date.now();

    while (runRef.current === runId) {
      if (await probe()) {
        if (runRef.current === runId) setReady(true);
        return;
      }
      const elapsed = Date.now() - started;
      if (elapsed >= 8000) setSlow(true);
      if (elapsed >= MAX_WAIT_MS) {
        if (runRef.current === runId) setTimedOut(true);
        return;
      }
      await wait(POLL_MS);
    }
  }, [probe]);

  useEffect(() => {
    if (ready) return undefined;
    wake();
    return () => {
      runRef.current += 1;
    };
  }, [ready, wake]);

  if (ready) return children;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-950 px-6 text-center text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(circle at 20% 20%, rgba(99,102,241,0.38), transparent 45%), radial-gradient(circle at 80% 75%, rgba(139,92,246,0.28), transparent 45%)",
        }}
      />
      <div className="relative flex w-full max-w-md flex-col items-center gap-5">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt=""
            className="h-12 w-12 rounded-2xl bg-white/10 object-contain p-1.5 ring-1 ring-white/15"
          />
          <div className="text-left">
            <p className="text-lg font-extrabold tracking-tight">EventSphere</p>
            <p className="text-[10px] font-semibold tracking-[0.22em] text-indigo-200/80">
              EXPO MANAGEMENT
            </p>
          </div>
        </div>

        <div className="mt-2 h-10 w-10 animate-spin rounded-full border-2 border-white/15 border-t-indigo-400" />

        <div className="space-y-2">
          <h1 className="text-xl font-bold tracking-tight">
            {timedOut ? "The server is taking longer than usual" : "Waking up the live server…"}
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            {timedOut
              ? "Free hosting can need a little extra time after a long idle period. Tap retry and we'll keep checking."
              : slow
                ? "Almost there — the free-tier server is still starting. This can take up to 30 seconds on the first visit."
                : "Free hosting sleeps after 30 minutes of inactivity. This usually takes 3–10 seconds on the first visit."}
          </p>
        </div>

        {timedOut && (
          <button
            type="button"
            onClick={wake}
            className="rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-950/50 transition hover:bg-indigo-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
          >
            Retry now
          </button>
        )}
      </div>
    </div>
  );
}
