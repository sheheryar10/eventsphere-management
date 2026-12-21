import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  Loader2,
  MailCheck,
  RefreshCw,
} from "lucide-react";
import { Button, Input } from "../components/ui";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../api/client";

export default function VerifyEmail() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { verifyEmail, resendVerification } = useAuth();
  const [status, setStatus] = useState("verifying"); // verifying | success | error
  const [message, setMessage] = useState("");
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const data = await verifyEmail(token);
        setUser(data.user);
        setStatus("success");
        setMessage(data.message || "Email verified successfully");
        toast("Email verified — welcome to EventSphere!");
      } catch (err) {
        setStatus("error");
        setMessage(getErrorMessage(err, "This verification link is invalid or has expired."));
      }
    })();
  }, [token, verifyEmail, toast]);

  const resend = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setResending(true);
    setResent(null);
    try {
      const data = await resendVerification(email.trim());
      setResent(data);
      toast(data.message || "If the account exists, a new link was sent", "success");
    } catch (err) {
      toast(getErrorMessage(err, "Could not resend verification email"), "error");
    } finally {
      setResending(false);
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
          {status === "verifying" && (
            <div className="py-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <Loader2 size={26} className="animate-spin" />
              </div>
              <h1 className="mt-4 text-xl font-bold text-slate-900">Verifying your email…</h1>
              <p className="mt-2 text-sm text-slate-500">
                Please wait a moment while we confirm your verification link.
              </p>
            </div>
          )}

          {status === "success" && (
            <div className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <MailCheck size={28} />
              </div>
              <h1 className="mt-4 text-xl font-bold text-slate-900">Email verified!</h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {user?.name ? `Welcome aboard, ${user.name.split(" ")[0]}! ` : ""}
                Your email address is confirmed and you are already signed in on this device. A
                welcome email with a few tips is on its way to your inbox.
              </p>
              <div className="mt-5 space-y-2 rounded-xl bg-slate-50 p-4 text-left text-xs text-slate-600 ring-1 ring-inset ring-slate-200">
                <p className="flex items-start gap-2">
                  <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
                  Your account is now active and you are already signed in on this device.
                </p>
                <p className="flex items-start gap-2">
                  <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
                  Next time, log in with your email and password.
                </p>
              </div>
              <Button className="mt-5 w-full" size="lg" onClick={() => navigate("/app", { replace: true })}>
                Go to my dashboard <ArrowRight size={16} />
              </Button>
            </div>
          )}

          {status === "error" && (
            <>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <CircleAlert size={24} />
              </div>
              <h1 className="mt-4 text-xl font-bold text-slate-900">
                Verification link problem
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{message}</p>

              <form onSubmit={resend} className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Need a new link?
                </p>
                <Input
                  label="Your account email"
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Button type="submit" className="w-full" loading={resending}>
                  <RefreshCw size={14} /> Resend verification email
                </Button>
                {resent && (
                  <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                    {resent.message}
                    {resent.devVerifyUrl && (
                      <a
                        href={resent.devVerifyUrl}
                        className="mt-1.5 block break-all font-semibold text-indigo-600 underline"
                      >
                        Open verification link (dev)
                      </a>
                    )}
                  </div>
                )}
              </form>

              <Link to="/login" className="mt-5 block text-center text-sm font-medium text-indigo-600 hover:text-indigo-700">
                Back to login
              </Link>
            </>
          )}

          {status !== "error" && (
            <p className="mt-5 text-center text-xs text-slate-500">
              Having trouble?{" "}
              <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
                Go to login
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
