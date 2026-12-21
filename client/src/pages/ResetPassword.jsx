import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Lock } from "lucide-react";
import { Button, Input } from "../components/ui";
import Logo from "../components/Logo";
import api, { getErrorMessage } from "../api/client";
import { useToast } from "../context/ToastContext";

const rules = [
  { label: "At least 8 characters", test: (p) => p.length >= 8 },
  { label: "Contains a letter", test: (p) => /[A-Za-z]/.test(p) },
  { label: "Contains a number", test: (p) => /\d/.test(p) },
];

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [form, setForm] = useState({ password: "", confirm: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!rules.every((r) => r.test(form.password))) {
      setError("Password must be at least 8 characters and include a letter and a number");
      return;
    }
    if (form.password !== form.confirm) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      await api.put(`/auth/reset-password/${token}`, { password: form.password });
      setDone(true);
      toast("Password reset successfully");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to reset password"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2.5">
          <Logo size={40} />
          <div className="text-left leading-tight">
            <span className="block text-lg font-bold text-slate-900">EventSphere</span>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Expo Management
            </span>
          </div>
        </Link>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {done ? (
            <div className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 size={28} />
              </div>
              <h1 className="mt-4 text-xl font-bold text-slate-900">Password reset complete</h1>
              <p className="mt-2 text-sm text-slate-500">
                Your password has been updated and a confirmation email is on its way. Log in
                with your new password to continue.
              </p>
              <Button className="mt-5 w-full" onClick={() => navigate("/login")}>
                Go to login
              </Button>
            </div>
          ) : (
            <>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Lock size={20} />
              </div>
              <h1 className="mt-4 text-xl font-bold text-slate-900">Set a new password</h1>
              <p className="mt-1 text-sm text-slate-500">
                Choose a strong password for your EventSphere account.
              </p>

              <form onSubmit={submit} className="mt-5 space-y-4">
                <div>
                  <Input
                    label="New password"
                    type="password"
                    required
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                    {rules.map((r) => {
                      const ok = r.test(form.password);
                      return (
                        <span
                          key={r.label}
                          className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                            ok ? "text-emerald-600" : "text-slate-400"
                          }`}
                        >
                          <CheckCircle2 size={12} /> {r.label}
                        </span>
                      );
                    })}
                  </div>
                </div>
                <Input
                  label="Confirm new password"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="Repeat password"
                  value={form.confirm}
                  onChange={(e) => setForm({ ...form, confirm: e.target.value })}
                />
                {error && (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
                )}
                <Button type="submit" className="w-full" size="lg" loading={loading}>
                  Reset password
                </Button>
              </form>
            </>
          )}

          {!done && (
            <Link
              to="/login"
              className="mt-5 flex items-center justify-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-700"
            >
              <ArrowLeft size={14} /> Back to login
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
