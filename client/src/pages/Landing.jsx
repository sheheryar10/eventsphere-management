import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  ChartNoAxesColumn,
  Clock,
  LayoutGrid,
  LogIn,
  MapPin,
  Megaphone,
  Presentation,
  ShieldCheck,
  Store,
  Ticket,
  Users,
  Zap,
} from "lucide-react";
import PublicNavbar from "../components/PublicNavbar";
import ExpoCard from "../components/ExpoCard";
import BackToTop from "../components/BackToTop";
import Logo from "../components/Logo";
import { CountUp, Reveal } from "../components/Motion";
import { Button, Card, PageLoader } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { fmtRange } from "../utils/format";
import api from "../api/client";

const heroSlides = [
  { src: "/images/hero-expo.jpg", alt: "Audience at an expo keynote" },
  { src: "/images/gallery-panel.jpg", alt: "Speaker presenting on the expo stage" },
  { src: "/images/cta-audience.jpg", alt: "Crowd enjoying a live event" },
];

const features = [
  {
    icon: CalendarDays,
    title: "Expo Management",
    text: "Create an expo, set the dates and venue, upload a cover photo and publish it when the details are final.",
  },
  {
    icon: LayoutGrid,
    title: "Booth Floor Plans",
    text: "Generate a booth grid, assign spaces to approved exhibitors and let companies reserve their own.",
  },
  {
    icon: Store,
    title: "Exhibitor Portal",
    text: "Companies apply to exhibit, attach documents, pick a booth and keep their profile current.",
  },
  {
    icon: Users,
    title: "Attendee Experience",
    text: "Browse expos, book sessions, bookmark what looks interesting and message exhibitors directly.",
  },
  {
    icon: Zap,
    title: "Real-time Updates",
    text: "Messages, application decisions and notifications reach the right person without a refresh.",
  },
  {
    icon: ChartNoAxesColumn,
    title: "Analytics & Reports",
    text: "See signups by day, booth occupancy, top sessions and export the numbers to CSV.",
  },
];

const roles = [
  {
    icon: ShieldCheck,
    title: "Organizers",
    tone: "from-violet-500 to-indigo-600",
    points: [
      "Create and publish expos",
      "Review applications & documents",
      "Manage booths & schedules",
      "Track signups and booth traffic",
    ],
  },
  {
    icon: Store,
    title: "Exhibitors",
    tone: "from-sky-500 to-blue-600",
    points: [
      "Apply for expos",
      "Pick a booth on the floor plan",
      "Showcase products and staff",
      "Answer attendee questions",
    ],
  },
  {
    icon: Users,
    title: "Attendees",
    tone: "from-emerald-500 to-teal-600",
    points: [
      "Find expos near you",
      "Book sessions and talks",
      "Save exhibitors to message",
      "Export your schedule to calendar",
    ],
  },
];

const gallery = [
  {
    img: "/images/gallery-expo.jpg",
    title: "Walk the floor",
    text: "Try products, ask questions and compare options before you buy.",
    span: "md:col-span-2 md:row-span-2",
  },
  {
    img: "/images/gallery-panel.jpg",
    title: "Catch a talk",
    text: "Keynotes, how-to sessions and panel discussions across the halls.",
    span: "",
  },
  {
    img: "/images/gallery-networking.jpg",
    title: "Follow up later",
    text: "Message exhibitors before or after the show, right from your account.",
    span: "",
  },
];

const outlineOnDark = "border-white/25 !bg-white/10 !text-white hover:!bg-white/20";

function Countdown({ target }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const targetTime = target ? new Date(target).getTime() : NaN;
  if (!target || Number.isNaN(targetTime)) return null;
  const diff = targetTime - now;
  if (diff <= 0) return null;

  const parts = [
    { value: Math.floor(diff / 86400000), label: "Days" },
    { value: Math.floor((diff % 86400000) / 3600000), label: "Hrs" },
    { value: Math.floor((diff % 3600000) / 60000), label: "Min" },
    { value: Math.floor((diff % 60000) / 1000), label: "Sec" },
  ];

  return (
    <div className="mt-6 inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.06] p-2 backdrop-blur">
      <span className="hidden items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-indigo-200 sm:inline-flex">
        <Clock size={13} /> Starts in
      </span>
      {parts.map((p) => (
        <div
          key={p.label}
          className="flex min-w-[52px] flex-col items-center rounded-xl bg-slate-950/60 px-2 py-1.5 text-center ring-1 ring-inset ring-white/10"
        >
          <span className="text-lg font-bold leading-none tabular-nums text-white">
            {String(p.value).padStart(2, "0")}
          </span>
          <span className="mt-1 text-[9px] font-semibold uppercase tracking-wider text-slate-400">
            {p.label}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const [expos, setExpos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [slide, setSlide] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setSlide((s) => (s + 1) % heroSlides.length), 5500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get("/expos")
      .then(({ data }) => {
        if (!active) return;
        setExpos(
          data
            .filter((e) => ["published", "ongoing"].includes(e.status))
            .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
        );
      })
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const totals = useMemo(() => {
    const exhibitors = expos.reduce((s, e) => s + (e.stats?.exhibitors || 0), 0);
    const sessions = expos.reduce((s, e) => s + (e.stats?.sessions || 0), 0);
    return { expos: expos.length, exhibitors, sessions };
  }, [expos]);

  const upcoming = expos.slice(0, 3);
  const nextExpo = upcoming[0] || null;
  const nextExpoLink = user
    ? nextExpo
      ? `/app/expos/${nextExpo._id}`
      : "/app/expos"
    : "/register";

  return (
    <div className="min-h-screen bg-white">
      {/* Announcement banner */}
      <div className="relative z-40 bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2 text-center text-xs font-medium sm:px-6 lg:px-8">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
          </span>
          <span className="inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5">
            <Megaphone size={13} className="shrink-0" />
            {nextExpo ? (
              <>
                Registrations are open for{" "}
                <span className="font-bold">{nextExpo.title}</span>
                <span className="hidden text-white/80 sm:inline">
                  {" "}
                  · {fmtRange(nextExpo.startDate, nextExpo.endDate)} · {nextExpo.location}
                </span>
              </>
            ) : (
              "Discover upcoming expos, exhibitors and sessions on EventSphere"
            )}
          </span>
          <Link
            to={nextExpoLink}
            className="inline-flex items-center gap-1 font-bold underline decoration-white/50 underline-offset-2 transition hover:decoration-white"
          >
            {user ? "View expo" : "Register now"} <ArrowRight size={12} />
          </Link>
        </div>
      </div>

      <PublicNavbar />

      {/* Hero */}
      <section className="relative overflow-hidden bg-slate-950">
        <div className="absolute inset-0">
          {heroSlides.map((s, i) => (
            <img
              key={s.src}
              src={s.src}
              alt={s.alt}
              className={`absolute inset-0 h-full w-full object-cover object-center transition-all duration-[1800ms] ease-out ${
                i === slide ? "scale-105 opacity-100" : "scale-100 opacity-0"
              }`}
            />
          ))}
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/88 to-slate-900/55" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-slate-950/60" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.35),transparent_50%),radial-gradient(ellipse_at_bottom_left,rgba(217,70,239,0.25),transparent_45%)]" />
        <div className="absolute inset-0 opacity-[0.12] [background-image:linear-gradient(rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:56px_56px]" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-28">
          <div className="animate-fade-in">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-indigo-200 backdrop-blur">
              <CalendarDays size={14} /> For organizers, exhibitors and attendees
            </span>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Plan the expo.
              <span className="block bg-gradient-to-r from-indigo-300 via-violet-300 to-fuchsia-300 bg-clip-text text-transparent">
                Run the floor.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              EventSphere keeps the floor plan, exhibitor applications, session schedule and
              attendee messages together. Built for the people who actually run expos.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {user ? (
                <>
                  <Link to="/app">
                    <Button size="lg" className="shadow-xl shadow-indigo-900/40">
                      Open dashboard <ArrowRight size={16} />
                    </Button>
                  </Link>
                  <a href="#expos">
                    <Button size="lg" variant="outline" className={outlineOnDark}>
                      See upcoming expos
                    </Button>
                  </a>
                </>
              ) : (
                <>
                  <Link to="/register">
                    <Button size="lg" className="shadow-xl shadow-indigo-900/40">
                      Create an account <ArrowRight size={16} />
                    </Button>
                  </Link>
                  <Link to="/login">
                    <Button size="lg" variant="outline" className={outlineOnDark}>
                      <LogIn size={16} /> Log in
                    </Button>
                  </Link>
                </>
              )}
            </div>
            <a
              href="#expos"
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-indigo-200 transition hover:text-white"
            >
              See what's coming up <ArrowRight size={14} className="rotate-90" />
            </a>

            <div className="mt-10 grid max-w-lg grid-cols-3 gap-3">
              {[
                { label: "Expos on the calendar", value: totals.expos },
                { label: "Exhibiting companies", value: totals.exhibitors },
                { label: "Sessions & talks", value: totals.sessions },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur transition hover:bg-white/15"
                >
                  <p className="text-2xl font-bold tabular-nums text-white">
                    <CountUp value={s.value} />
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-300">
                    {s.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Hero visual - dashboard preview */}
          <div className="relative hidden lg:block">
            <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-indigo-500/30 to-fuchsia-500/30 blur-2xl" />
            <Card className="relative overflow-hidden border-white/10 bg-white/95 p-5 shadow-2xl backdrop-blur">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                    Organizer dashboard
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-slate-900">
                    {nextExpo?.title || "TechFest Karachi"}
                  </h3>
                  <p className="flex items-center gap-1 text-xs text-slate-500">
                    <MapPin size={12} /> {nextExpo?.location || "Expo Centre, Karachi"}
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                  Preview
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  { label: "Exhibitors", value: nextExpo?.stats?.exhibitors ?? 0 },
                  { label: "Booths", value: nextExpo?.stats?.booths ?? 0 },
                  { label: "Registrations", value: nextExpo?.stats?.registrations ?? 0 },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl bg-slate-50 p-3">
                    <p className="text-lg font-bold tabular-nums text-slate-900">{s.value}</p>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                      {s.label}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-xl border border-slate-100 p-3">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Booth layout</span>
                  <span className="text-slate-500">Floor plan preview</span>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {Array.from({ length: 18 }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-6 rounded-md ${
                        [0, 1, 3, 5, 6, 8, 10, 12, 13].includes(i)
                          ? "bg-indigo-100 ring-1 ring-inset ring-indigo-200"
                          : "bg-emerald-50 ring-1 ring-inset ring-emerald-200"
                      }`}
                    />
                  ))}
                </div>
                <div className="mt-3 flex items-center gap-4 text-[10px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-sm bg-indigo-100 ring-1 ring-inset ring-indigo-200" />
                    Available
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-sm bg-emerald-100 ring-1 ring-inset ring-emerald-200" />
                    Taken
                  </span>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-3 rounded-xl bg-indigo-50 p-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                  <Presentation size={16} />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-semibold text-slate-900">
                    {nextExpo?.stats?.sessions
                      ? `${nextExpo.stats.sessions} ${nextExpo.stats.sessions === 1 ? "session" : "sessions"} on the schedule`
                      : "Sessions and talks"}
                  </p>
                  <p className="text-[10px] text-slate-500">Talks, panels and live demos</p>
                </div>
              </div>
            </Card>
          </div>
        </div>

        {/* Hero slideshow dots */}
        <div className="absolute bottom-6 right-6 z-10 hidden items-center gap-2 sm:flex">
          {heroSlides.map((s, i) => (
            <button
              key={s.src}
              type="button"
              aria-label={`Show slide ${i + 1}`}
              onClick={() => setSlide(i)}
              className={`h-2 cursor-pointer rounded-full transition-all duration-500 ${
                i === slide ? "w-8 bg-white" : "w-2 bg-white/40 hover:bg-white/70"
              }`}
            />
          ))}
        </div>
      </section>

      {/* Featured expo promo banner */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <Reveal className="relative overflow-hidden rounded-3xl bg-slate-950 shadow-2xl">
          <img
            src="/images/banner-celebrate.jpg"
            alt="Crowd celebrating at an event"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/85 to-slate-900/30" />
          <div className="relative grid gap-8 p-8 sm:p-10 lg:grid-cols-[1.4fr_1fr] lg:items-center lg:p-12">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-inset ring-emerald-400/30">
                <Ticket size={13} /> Registrations open
              </span>
              <h2 className="mt-4 text-3xl font-extrabold leading-tight text-white sm:text-4xl">
                {nextExpo ? nextExpo.title : "The next expo is on its way"}
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                {nextExpo
                  ? `Meet the companies, sit in on the talks and try the products first-hand at ${nextExpo.location}.`
                  : "New expos are added all the time. Create an account and we'll show you what's open for registration."}
              </p>
              {nextExpo && (
                <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-200">
                  <span className="inline-flex items-center gap-2">
                    <CalendarDays size={15} className="text-indigo-300" />
                    {fmtRange(nextExpo.startDate, nextExpo.endDate)}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <MapPin size={15} className="text-indigo-300" />
                    {nextExpo.location}
                  </span>
                </div>
              )}
              {nextExpo && <Countdown target={nextExpo.startDate} />}
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
              <Link
                to={
                  user
                    ? nextExpo
                      ? `/app/expos/${nextExpo._id}`
                      : "/app/expos"
                    : "/register"
                }
                className="flex-1"
              >
                <Button size="lg" className="w-full">
                  Register as attendee <ArrowRight size={16} />
                </Button>
              </Link>
              <Link to={user ? "/app/expos" : "/register"} className="flex-1">
                <Button size="lg" variant="outline" className={`w-full ${outlineOnDark}`}>
                  Apply as exhibitor
                </Button>
              </Link>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            What's inside
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Everything the expo needs, in one place
          </h2>
          <p className="mt-3 text-slate-600">
            From the first exhibitor application to the final report, the day-to-day work lives
            in one dashboard.
          </p>
        </Reveal>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <Reveal key={f.title} delay={i * 70} className="h-full">
              <Card
                hover
                className="h-full p-6 transition duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-500/5"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-50 to-violet-50 text-indigo-600 ring-1 ring-inset ring-indigo-100">
                  <f.icon size={20} />
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-900">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.text}</p>
              </Card>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Roles */}
      <section id="roles" className="bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
              Who it's for
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Built for three kinds of people
            </h2>
          </Reveal>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {roles.map((r, i) => (
              <Reveal key={r.title} delay={i * 100} className="h-full">
                <Card
                  className="h-full overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-900/5"
                >
                  <div className={`bg-gradient-to-br ${r.tone} p-6 text-white`}>
                    <r.icon size={26} />
                    <h3 className="mt-3 text-xl font-bold">{r.title}</h3>
                  </div>
                  <ul className="space-y-3 p-6">
                    {r.points.map((p) => (
                      <li key={p} className="flex items-start gap-2.5 text-sm text-slate-600">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                            <path
                              d="M2 5.2 4.1 7.3 8 3"
                              stroke="currentColor"
                              strokeWidth="1.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                        {p}
                      </li>
                    ))}
                  </ul>
                </Card>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Gallery / experience */}
      <section id="gallery" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            On the expo floor
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            What a show day looks like
          </h2>
          <p className="mt-3 text-slate-600">
            Booth tours, talks and a lot of hallway conversations.
          </p>
        </Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-3 md:auto-rows-[230px]">
          {gallery.map((g, i) => (
            <Reveal
              key={g.title}
              delay={i * 90}
              className={`group relative min-h-[240px] overflow-hidden rounded-3xl bg-slate-900 shadow-sm ${g.span}`}
            >
              <img
                src={g.img}
                alt={g.title}
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6">
                <h3 className="text-lg font-bold text-white sm:text-xl">{g.title}</h3>
                <p className="mt-1 max-w-md text-sm text-slate-200">{g.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Upcoming expos */}
      <section id="expos" className="bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
                On the calendar
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                Upcoming expos
              </h2>
            </div>
            <Link to={user ? "/app/expos" : "/login"}>
              <Button variant="outline" size="sm">
                View all expos <ArrowRight size={14} />
              </Button>
            </Link>
          </Reveal>

          {loading ? (
            <PageLoader label="Loading expos…" />
          ) : upcoming.length ? (
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {upcoming.map((expo, i) => (
                <Reveal key={expo._id} delay={i * 80} className="h-full">
                  <ExpoCard expo={expo} to={user ? `/app/expos/${expo._id}` : "/login"} />
                </Reveal>
              ))}
            </div>
          ) : (
            <p className="mt-8 rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              No upcoming expos published yet. Check back soon!
            </p>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <Reveal className="relative overflow-hidden rounded-3xl bg-slate-950 px-6 py-16 text-center shadow-2xl sm:px-12 sm:py-20">
          <img
            src="/images/cta-audience.jpg"
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/85 via-slate-950/65 to-indigo-950/85" />
          <div className="relative">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-indigo-200 backdrop-blur">
              <Ticket size={13} /> Free to join
            </span>
            <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-extrabold text-white sm:text-4xl">
              Coming to the next expo?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-slate-300">
              Create an attendee account to book sessions, or sign up as an exhibitor to apply
              for a booth.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {user ? (
                <>
                  <Link to="/app">
                    <Button size="lg">
                      Open dashboard <ArrowRight size={16} />
                    </Button>
                  </Link>
                  <Link to="/app/expos">
                    <Button size="lg" variant="outline" className={outlineOnDark}>
                      Browse expos
                    </Button>
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/register">
                    <Button size="lg">
                      Create an account <ArrowRight size={16} />
                    </Button>
                  </Link>
                  <Link to="/login">
                    <Button size="lg" variant="outline" className={outlineOnDark}>
                      <LogIn size={16} /> Log in
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </Reveal>
      </section>

      {/* Footer */}
      <footer className="bg-slate-950 py-10 text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 px-4 text-sm sm:px-6 md:flex-row lg:px-8">
          <div className="flex items-center gap-2.5">
            <Logo size={32} />
            <div className="leading-tight">
              <p className="text-sm font-bold text-white">EventSphere</p>
              <p className="text-[10px] uppercase tracking-wider text-slate-500">
                Expo Management
              </p>
            </div>
          </div>
          <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium">
            <a href="#features" className="transition hover:text-white">
              Features
            </a>
            <a href="#roles" className="transition hover:text-white">
              For Everyone
            </a>
            <a href="#gallery" className="transition hover:text-white">
              Gallery
            </a>
            <a href="#expos" className="transition hover:text-white">
              Upcoming Expos
            </a>
            <Link to="/login" className="transition hover:text-white">
              Login
            </Link>
            <Link to="/register" className="transition hover:text-white">
              Sign up
            </Link>
          </nav>
          <p className="text-center text-xs">
            © {new Date().getFullYear()} EventSphere · Built with MongoDB · Express · React ·
            Node.js
          </p>
        </div>
      </footer>

      <BackToTop />
    </div>
  );
}
