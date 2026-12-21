import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Globe,
  LayoutGrid,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Store,
} from "lucide-react";
import api, { getErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  PageLoader,
} from "../../components/ui";
import { fmtRange, gradientFor } from "../../utils/format";

export default function ExhibitorDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [exhibitor, setExhibitor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api
      .get(`/exhibitors/${id}`)
      .then(({ data }) => active && setExhibitor(data))
      .catch((err) => active && setError(getErrorMessage(err, "Exhibitor not found")))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id, toast]);

  if (loading) return <PageLoader label="Loading exhibitor…" />;
  if (error || !exhibitor)
    return (
      <EmptyState
        icon={Store}
        title="Exhibitor not found"
        description={error || "This exhibitor profile is unavailable."}
        action={
          <Link to="/app/exhibitors">
            <Button variant="outline">Back to directory</Button>
          </Link>
        }
      />
    );

  const company = exhibitor.company || {};
  const activeApps = (exhibitor.applications || []).filter(
    (a) => a.expo && ["published", "ongoing"].includes(a.expo.status)
  );

  return (
    <div className="animate-fade-in">
      <button
        onClick={() => navigate(-1)}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-800"
      >
        <ArrowLeft size={15} /> Back
      </button>

      <div
        className={`relative overflow-hidden rounded-3xl bg-gradient-to-br p-6 text-white shadow-lg sm:p-8 ${gradientFor(company.name || exhibitor.name)}`}
      >
        <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(circle_at_20%_20%,white_0,transparent_40%)]" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar name={company.name || exhibitor.name} size="xl" className="ring-4 ring-white/30" />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold uppercase tracking-wide backdrop-blur">
                {company.category || "Exhibitor"}
              </span>
              <Badge tone="green" className="bg-white/90">
                Verified exhibitor
              </Badge>
            </div>
            <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">
              {company.name || exhibitor.name}
            </h1>
            <p className="mt-1 text-sm text-white/80">Contact: {exhibitor.name}</p>
            {!!activeApps.length && (
              <div className="mt-3 flex flex-wrap gap-2">
                {activeApps.map((a) =>
                  a.booth ? (
                    <span
                      key={a._id}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white/20 px-2.5 py-1 text-xs font-semibold backdrop-blur"
                    >
                      <LayoutGrid size={12} /> {a.expo.title} · Booth {a.booth.number}
                    </span>
                  ) : null
                )}
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <Link to={`/app/messages?to=${exhibitor._id}`}>
              <Button className="border-0 bg-white !text-slate-900 hover:bg-slate-100">
                <MessageSquare size={16} /> Message
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="text-base font-semibold text-slate-900">About the company</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">
              {company.description || "No company description has been provided yet."}
            </p>

            {!!company.products?.length && (
              <div className="mt-5">
                <h3 className="text-sm font-semibold text-slate-900">Products & services</h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {company.products.map((p) => (
                    <span
                      key={p}
                      className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-100"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="text-base font-semibold text-slate-900">Expo participation</h2>
            {activeApps.length ? (
              <div className="mt-3 space-y-3">
                {activeApps.map((a) => (
                  <Link
                    key={a._id}
                    to={`/app/expos/${a.expo._id}`}
                    className="flex items-center gap-3 rounded-xl border border-slate-100 p-3 transition hover:border-indigo-200 hover:bg-indigo-50/40"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <CalendarDays size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{a.expo.title}</p>
                      <p className="flex items-center gap-1 text-[11px] text-slate-500">
                        <MapPin size={11} /> {a.expo.location} ·{" "}
                        {fmtRange(a.expo.startDate, a.expo.endDate)}
                      </p>
                    </div>
                    {a.booth && <Badge tone="indigo">Booth {a.booth.number}</Badge>}
                  </Link>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-500">
                This exhibitor is not participating in an active expo right now.
              </p>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-slate-900">Contact information</h3>
            <div className="mt-4 space-y-3 text-sm">
              {exhibitor.email && (
                <a
                  href={`mailto:${exhibitor.email}`}
                  className="flex items-center gap-2.5 break-all text-slate-600 hover:text-indigo-600"
                >
                  <Mail size={15} className="shrink-0 text-indigo-500" /> {exhibitor.email}
                </a>
              )}
              {exhibitor.phone && (
                <p className="flex items-center gap-2.5 text-slate-600">
                  <Phone size={15} className="shrink-0 text-indigo-500" /> {exhibitor.phone}
                </p>
              )}
              {company.website && (
                <a
                  href={company.website}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 break-all text-slate-600 hover:text-indigo-600"
                >
                  <Globe size={15} className="shrink-0 text-indigo-500" /> {company.website}
                </a>
              )}
              {!exhibitor.email && !exhibitor.phone && !company.website && (
                <p className="text-sm text-slate-500">
                  This exhibitor has not shared direct contact details. Send them a message
                  instead — they will receive it instantly.
                </p>
              )}
            </div>
            {exhibitor.email || exhibitor.phone ? (
              <p className="mt-3 text-[11px] text-slate-400">
                Direct contact details are only shown to signed-in attendees and organizers.
              </p>
            ) : null}
          </Card>
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-slate-900">Want to meet?</h3>
            <p className="mt-1 text-sm text-slate-500">
              Send a message to arrange a meeting or ask about their products.
            </p>
            <Link to={`/app/messages?to=${exhibitor._id}`} className="mt-3 block">
              <Button className="w-full">
                <MessageSquare size={15} /> Start a conversation
              </Button>
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
