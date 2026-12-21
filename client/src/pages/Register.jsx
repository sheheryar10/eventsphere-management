import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  MailCheck,
  RefreshCw,
  UserRound,
  Users,
} from "lucide-react";
import { Button, Input, Select, cn } from "../components/ui";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../api/client";

const categories = [
  "Technology",
  "Healthcare",
  "Food & Agriculture",
  "Education",
  "Energy",
  "Finance",
  "Retail",
  "Manufacturing",
  "Other",
];

const passwordChecks = (pw) => [
  { label: "At least 8 characters", ok: pw.length >= 8 },
  { label: "Contains a letter", ok: /[A-Za-z]/.test(pw) },
  { label: "Contains a number", ok: /\d/.test(pw) },
];

export default function Register() {
  const { register, resendVerification, loading } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [role, setRole] = useState("attendee");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    companyName: "",
    companyCategory: "Technology",
  });
  const [error, setError] = useState("");
  const [pending, setPending] = useState(null); // { email, emailSent, devVerifyUrl, devPreviewUrl }
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown((c) => Math.max(c - 1, 0)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const checks = passwordChecks(form.password);
  const passwordOk = checks.every((c) => c.ok);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!passwordOk) {
      setError("Password must be at least 8 characters and include a letter and a number");
      return;
    }
    try {
      const data = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        phone: form.phone.trim(),
        role,
        ...(role === "exhibitor"
          ? { companyName: form.companyName.trim(), companyCategory: form.companyCategory }
          : {}),
      });
      setPending({ ...data, email: data.email || form.email.trim() });
      setCooldown(60);
      toast("Account created. Check your email to verify it.");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to create account"));
    }
  };

  const resend = async () => {
    if (!pending?.email || cooldown > 0) return;
    setResending(true);
    setResent(null);
    try {
      const data = await resendVerification(pending.email);
      setResent(data);
      setCooldown(60);
      toast(data.message || "Verification email sent", "success");
    } catch (err) {
      toast(getErrorMessage(err, "Could not resend verification email"), "error");
    } finally {
      setResending(false);
    }
  };

  const Brand = (
    <Link to="/" className="mb-8 flex items-center gap-2.5 self-start">
      <Logo size={40} />
      <div className="leading-tight">
        <span className="block text-lg font-bold text-slate-900">EventSphere</span>
        <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
          Expo Management
        </span>
      </div>
    </Link>
  );

  /* ---------------------------------------------- Waiting for verification */
  if (pending) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
          {Brand}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <MailCheck size={28} />
            </div>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
              Check your inbox to verify your email
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              We sent a verification link to{" "}
              <span className="font-semibold text-slate-900">{pending.email}</span>. Click the
              link in that email to activate your account. For your security, you can only log in
              after your email address is verified.
            </p>

            <div className="mt-5 space-y-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-600 ring-1 ring-inset ring-slate-200">
              <p className="flex items-start gap-2">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-500" />
                The verification link expires in 24 hours.
              </p>
              <p className="flex items-start gap-2">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-500" />
                Can't find it? Check spam/promotions or resend below.
              </p>
              <p className="flex items-start gap-2">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-500" />
                Already verified? Go ahead and log in.
              </p>
            </div>

            {import.meta.env.DEV && (pending.devVerifyUrl || resent?.devVerifyUrl) && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700">
                  Local development — email preview
                </p>
                <p className="mt-1 text-xs leading-relaxed text-amber-800">
                  {pending.emailSent
                    ? "The verification email was handed to the Ethereal test SMTP server (nothing is delivered to a real inbox in dev). Open the link below or view the rendered email."
                    : "SMTP is unreachable right now, so the email was written to server/emails-outbox/. You can still verify via the link below."}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={resent?.devVerifyUrl || pending.devVerifyUrl}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Verify email now <ArrowRight size={13} />
                  </a>
                  {(resent?.devPreviewUrl || pending.devPreviewUrl) && (
                    <a
                      href={resent?.devPreviewUrl || pending.devPreviewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
                    >
                      View sent email <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              </div>
            )}

            {resent && (
              <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                {resent.message}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button
                variant="outline"
                onClick={resend}
                loading={resending}
                disabled={cooldown > 0}
              >
                <RefreshCw size={14} />
                {cooldown > 0 ? `Resend available in ${cooldown}s` : "Resend verification email"}
              </Button>
              <Button onClick={() => navigate("/login")}>
                Go to login <ArrowRight size={15} />
              </Button>
            </div>

            <p className="mt-5 text-xs text-slate-500">
              Wrong email address?{" "}
              <button
                type="button"
                onClick={() => {
                  setPending(null);
                  setResent(null);
                }}
                className="cursor-pointer font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Use a different email
              </button>
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* --------------------------------------------------------------- Form */
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-10 sm:px-6 lg:px-8">
        {Brand}

        <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr] lg:items-start">
          <div className="lg:sticky lg:top-24">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              Create your EventSphere account
            </h1>
            <p className="mt-3 text-slate-600">
              Free for attendees and exhibitors. Use it to find expos, book sessions, apply for a
              booth or keep your company profile up to date.
            </p>
            <div className="mt-6 space-y-3">
              {[
                {
                  icon: Users,
                  title: "Attendee",
                  text: "Browse expos, book sessions and connect with exhibitors.",
                },
                {
                  icon: Building2,
                  title: "Exhibitor",
                  text: "Apply to expos, reserve booths and showcase your company.",
                },
              ].map((r) => (
                <div
                  key={r.title}
                  className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <r.icon size={17} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{r.title}</p>
                    <p className="text-xs text-slate-500">{r.text}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs leading-relaxed text-indigo-900">
              <span className="font-semibold">One quick check before you start.</span> We email a
              verification link that stays valid for 24 hours. You can log in as soon as the
              address is confirmed. It keeps spam and fake accounts off the floor.
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-lg font-semibold text-slate-900">Create your account</h2>
            <p className="mt-1 text-sm text-slate-500">Choose how you want to use EventSphere.</p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              {[
                { id: "attendee", label: "Attendee", icon: UserRound, text: "Visit & discover" },
                { id: "exhibitor", label: "Exhibitor", icon: Building2, text: "Exhibit & showcase" },
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRole(r.id)}
                  className={cn(
                    "cursor-pointer rounded-xl border p-4 text-left transition",
                    role === r.id
                      ? "border-indigo-500 bg-indigo-50/60 ring-2 ring-indigo-500/20"
                      : "border-slate-200 hover:border-slate-300"
                  )}
                >
                  <r.icon size={18} className={role === r.id ? "text-indigo-600" : "text-slate-400"} />
                  <p className="mt-2 text-sm font-semibold text-slate-900">{r.label}</p>
                  <p className="text-[11px] text-slate-500">{r.text}</p>
                </button>
              ))}
            </div>

            <form onSubmit={submit} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Full name"
                  required
                  placeholder="e.g. Hamza Rauf"
                  autoComplete="name"
                  value={form.name}
                  onChange={set("name")}
                />
                <Input
                  label="Phone (optional)"
                  placeholder="+92 300 1234567"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={set("phone")}
                />
              </div>
              <Input
                label="Email address"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                hint="We'll send a verification link to this address."
                value={form.email}
                onChange={set("email")}
              />
              <div>
                <Input
                  label="Password"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  value={form.password}
                  onChange={set("password")}
                />
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                  {checks.map((c) => (
                    <span
                      key={c.label}
                      className={cn(
                        "inline-flex items-center gap-1 text-[11px] font-medium",
                        c.ok ? "text-emerald-600" : "text-slate-400"
                      )}
                    >
                      <CheckCircle2 size={12} /> {c.label}
                    </span>
                  ))}
                </div>
              </div>

              {role === "exhibitor" && (
                <div className="grid gap-4 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 sm:grid-cols-2">
                  <Input
                    label="Company name"
                    required
                    placeholder="e.g. Northline Systems"
                    value={form.companyName}
                    onChange={set("companyName")}
                  />
                  <Select
                    label="Category"
                    value={form.companyCategory}
                    onChange={set("companyCategory")}
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              {error && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
              )}

              <Button type="submit" size="lg" className="w-full" loading={loading}>
                Create account <ArrowRight size={16} />
              </Button>
            </form>

            <p className="mt-4 text-center text-sm text-slate-500">
              Already have an account?{" "}
              <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
                Log in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
