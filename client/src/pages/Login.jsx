import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MailWarning,
  RefreshCw,
} from "lucide-react";
import { Button, Input } from "../components/ui";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../api/client";

const Brand = ({ dark = false }) => (
  <Link to="/" className="flex items-center gap-2.5">
    <Logo size={40} />
    <div className="leading-tight">
      <span className={`block text-lg font-bold ${dark ? "text-white" : "text-slate-900"}`}>
        EventSphere
      </span>
      <span
        className={`block text-[10px] font-semibold uppercase tracking-[0.14em] ${
          dark ? "text-indigo-200" : "text-slate-500"
        }`}
      >
        Expo Management
      </span>
    </div>
  </Link>
);

export default function Login() {
  const { login, resendVerification, loading } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [unverifiedEmail, setUnverifiedEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendInfo, setResendInfo] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setUnverifiedEmail("");
    setResendInfo(null);
    try {
      const user = await login(form.email.trim(), form.password);
      toast(`Welcome back, ${user.name.split(" ")[0]}!`);
      navigate("/app");
    } catch (err) {
      const data = err.response?.data || {};
      if (data.code === "EMAIL_NOT_VERIFIED") {
        setUnverifiedEmail(data.email || form.email.trim());
      }
      setError(getErrorMessage(err, "Unable to log in"));
    }
  };

  const resend = async () => {
    if (!unverifiedEmail) return;
    setResending(true);
    setResendInfo(null);
    try {
      const data = await resendVerification(unverifiedEmail);
      setResendInfo(data);
      toast(data.message || "Verification email sent", "success");
    } catch (err) {
      toast(getErrorMessage(err, "Could not resend verification email"), "error");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-white">
      {/* Brand panel */}
      <div className="relative hidden w-1/2 overflow-hidden bg-slate-950 lg:flex">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(99,102,241,0.4),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(217,70,239,0.3),transparent_50%)]" />
        <div className="absolute inset-0 opacity-[0.12] [background-image:linear-gradient(rgba(255,255,255,0.1)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.1)_1px,transparent_1px)] [background-size:48px_48px]" />
        <div className="relative flex w-full flex-col justify-between p-12">
          <Brand dark />
          <div>
            <h2 className="text-4xl font-extrabold leading-tight text-white">
              Your expo,
              <br />
              start to finish.
            </h2>
            <p className="mt-4 max-w-md text-slate-300">
              Keep the floor plan, exhibitor applications, session schedule and attendee messages
              in one account. No spreadsheets, no chasing emails.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-4">
              {[
                { label: "Organizers", value: "Plan" },
                { label: "Exhibitors", value: "Showcase" },
                { label: "Attendees", value: "Discover" },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur"
                >
                  <p className="text-sm font-bold text-white">{s.value}</p>
                  <p className="mt-0.5 text-[11px] uppercase tracking-wide text-slate-400">
                    {s.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <p className="text-xs text-slate-500">
            © {new Date().getFullYear()} EventSphere Management
          </p>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex w-full items-center justify-center px-4 py-12 lg:w-1/2">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Brand />
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Welcome back</h1>
          <p className="mt-1 text-sm text-slate-500">
            Log in to your EventSphere account to continue.
          </p>

          <form onSubmit={submit} className="mt-7 space-y-4">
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
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="relative">
              <Lock
                size={16}
                className="pointer-events-none absolute left-3.5 top-[38px] text-slate-400"
              />
              <Input
                label="Password"
                type={show ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                className="[&_input]:pl-10 [&_input]:pr-10"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="absolute right-3 top-[36px] cursor-pointer text-slate-400 transition hover:text-slate-600"
                aria-label={show ? "Hide password" : "Show password"}
              >
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 px-3.5 py-3 text-sm text-rose-700 ring-1 ring-inset ring-rose-100">
                <div className="flex items-start gap-2">
                  <MailWarning size={16} className="mt-0.5 shrink-0" />
                  <p>{error}</p>
                </div>
                {unverifiedEmail && (
                  <div className="mt-3 space-y-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      loading={resending}
                      onClick={resend}
                      className="bg-white"
                    >
                      <RefreshCw size={13} /> Resend verification email
                    </Button>
                    {resendInfo && (
                      <div className="rounded-lg bg-white/70 p-3 text-xs text-slate-600 ring-1 ring-inset ring-rose-100">
                        <p>{resendInfo.message}</p>
                        {resendInfo.devVerifyUrl && (
                          <p className="mt-1.5 break-all">
                            <span className="font-semibold text-amber-700">Dev link: </span>
                            <a
                              href={resendInfo.devVerifyUrl}
                              className="font-medium text-indigo-600 underline"
                            >
                              Open verification link
                            </a>
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between">
              <Link
                to="/forgot-password"
                className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
              >
                Forgot password?
              </Link>
            </div>

            <Button type="submit" className="w-full" size="lg" loading={loading}>
              Log in <ArrowRight size={16} />
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-500">
            New to EventSphere?{" "}
            <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
              Create an account
            </Link>
          </p>

          <p className="mt-6 text-center text-xs leading-relaxed text-slate-400">
            Accounts must be email-verified before the first login. If you already signed up and
            lost the email, use the resend option after trying to log in.
          </p>
        </div>
      </div>
    </div>
  );
}
