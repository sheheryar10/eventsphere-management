import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Mail,
  MailCheck,
  RefreshCw,
} from "lucide-react";
import { Button, Input } from "../components/ui";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../api/client";

const Brand = (
  <Link to="/" className="mb-8 flex items-center justify-center gap-2.5">
    <Logo size={40} />
    <div className="text-left leading-tight">
      <span className="block text-lg font-bold text-slate-900">EventSphere</span>
      <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
        Expo Management
      </span>
    </div>
  </Link>
);

export default function ForgotPassword() {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const data = await forgotPassword(email.trim());
      setResult(data);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to process request"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        {Brand}

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {result ? (
            <>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <MailCheck size={22} />
              </div>
              <h1 className="mt-4 text-xl font-bold text-slate-900">Check your email</h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{result.message}</p>
              <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4 text-xs text-slate-600 ring-1 ring-inset ring-slate-200">
                <p className="flex items-start gap-2">
                  <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
                  The reset link expires in 15 minutes and can be used once.
                </p>
                <p className="flex items-start gap-2">
                  <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
                  Didn't get it? Check spam or wait a minute and try again.
                </p>
              </div>

              {import.meta.env.DEV && result.devResetUrl && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700">
                    Local development — email preview
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-amber-800">
                    In production this link arrives only in the email. Use it here to continue
                    testing.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link to={result.devResetUrl.replace(/^https?:\/\/[^/]+/, "")}>
                      <Button size="sm">Open reset page</Button>
                    </Link>
                    {result.devPreviewUrl && (
                      <a href={result.devPreviewUrl} target="_blank" rel="noreferrer">
                        <Button size="sm" variant="outline" className="bg-white">
                          <ExternalLink size={13} /> View sent email
                        </Button>
                      </a>
                    )}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setEmail("");
                }}
                className="mt-5 inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700"
              >
                <RefreshCw size={14} /> Send to a different email
              </button>
            </>
          ) : (
            <>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <KeyRound size={20} />
              </div>
              <h1 className="mt-4 text-xl font-bold text-slate-900">Forgot your password?</h1>
              <p className="mt-1 text-sm text-slate-500">
                Enter the email linked to your account and we'll email you a secure link to
                choose a new password.
              </p>

              <form onSubmit={submit} className="mt-5 space-y-4">
                <div className="relative">
                  <Mail
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-[38px] text-slate-400"
                  />
                  <Input
                    label="Email address"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    className="[&_input]:pl-10"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                {error && (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
                )}

                <Button type="submit" className="w-full" size="lg" loading={loading}>
                  Send reset link
                </Button>
              </form>
            </>
          )}

          <Link
            to="/login"
            className="mt-5 flex items-center justify-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-700"
          >
            <ArrowLeft size={14} /> Back to login
          </Link>
        </div>
      </div>
    </div>
  );
}
