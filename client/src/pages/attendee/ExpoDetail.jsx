import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Building2,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Info,
  LayoutGrid,
  MapPin,
  MessageSquare,
  Presentation,
  Search,
  Store,
  Ticket,
  Users,
  X,
} from "lucide-react";
import api, { getErrorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import useRefresh from "../../hooks/useRefresh";
import FloorPlan from "../../components/FloorPlan";
import { DocumentUpload } from "../../components/UploadField";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageLoader,
  Select,
  StatCard,
  Tabs,
  Textarea,
  cn,
} from "../../components/ui";
import { coverFor, fmtMoney, fmtRange, fmtTime, gradientFor } from "../../utils/format";
import { celebrate } from "../../utils/confetti";

export default function ExpoDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [expo, setExpo] = useState(null);
  const [booths, setBooths] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [exhibitors, setExhibitors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("overview");
  const [selectedBooth, setSelectedBooth] = useState(null);
  const [exhibitorSearch, setExhibitorSearch] = useState("");
  const [applyOpen, setApplyOpen] = useState(false);
  const [applyForm, setApplyForm] = useState({
    companyName: "",
    description: "",
    productsServices: "",
    website: "",
    documents: [],
  });
  const [busy, setBusy] = useState("");

  const isExhibitor = user.role === "exhibitor";
  const isAttendee = user.role === "attendee";

  const load = async () => {
    try {
      const [{ data: expoData }, { data: boothData }, { data: sessionData }, { data: exhibitorData }] =
        await Promise.all([
          api.get(`/expos/${id}`),
          api.get(`/expos/${id}/booths`),
          api.get(`/expos/${id}/sessions`),
          api.get(`/exhibitors?expo=${id}`),
        ]);
      setExpo(expoData);
      setBooths(boothData);
      setSessions(sessionData);
      setExhibitors(exhibitorData);
      setApplyForm((f) => ({
        ...f,
        companyName: f.companyName || user.company?.name || user.name,
        description: f.description || user.company?.description || "",
        productsServices:
          f.productsServices || (user.company?.products || []).join(", "),
        website: f.website || user.company?.website || "",
      }));
    } catch (err) {
      toast(getErrorMessage(err, "Unable to load expo"), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useRefresh(load, ["expos", "booths", "sessions", "applications"]);

  const myBooth = useMemo(() => {
    if (!isExhibitor) return null;
    return booths.find((b) => b.exhibitor?._id === user._id || b.exhibitor === user._id) || null;
  }, [booths, isExhibitor, user._id]);

  const myApplication = expo?.myApplication;
  const applicationStatus = myApplication?.status;

  const filteredExhibitors = exhibitors.filter((e) => {
    const q = exhibitorSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (e.company?.name || e.name || "").toLowerCase().includes(q) ||
      (e.company?.category || "").toLowerCase().includes(q) ||
      (e.company?.products || []).some((p) => p.toLowerCase().includes(q))
    );
  });

  const groupedSessions = useMemo(() => {
    const groups = new Map();
    for (const s of sessions) {
      const key = new Date(s.startTime).toDateString();
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(s);
    }
    return [...groups.entries()];
  }, [sessions]);

  const registerExpo = async () => {
    setBusy("register");
    try {
      await api.post(`/expos/${id}/register`);
      toast("You are registered for this expo");
      celebrate();
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Registration failed"), "error");
    } finally {
      setBusy("");
    }
  };

  const cancelExpoRegistration = async () => {
    if (!window.confirm("Cancel your registration for this expo? Session bookings for this expo will also be removed.")) return;
    setBusy("cancel");
    try {
      await api.delete(`/expos/${id}/register`);
      toast("Registration cancelled");
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not cancel registration"), "error");
    } finally {
      setBusy("");
    }
  };

  const submitApplication = async (e) => {
    e.preventDefault();
    setBusy("apply");
    try {
      await api.post("/applications", {
        expoId: id,
        companyName: applyForm.companyName,
        description: applyForm.description,
        productsServices: applyForm.productsServices,
        website: applyForm.website,
        documents: applyForm.documents,
      });
      toast("Application submitted — the organizer will review it");
      setApplyOpen(false);
      setApplyForm((f) => ({ ...f, documents: [] }));
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not submit application"), "error");
    } finally {
      setBusy("");
    }
  };

  const withdrawApplication = async () => {
    if (!myApplication) return;
    if (!window.confirm("Withdraw your application for this expo?")) return;
    setBusy("withdraw");
    try {
      await api.delete(`/applications/${myApplication._id}`);
      toast("Application withdrawn");
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not withdraw application"), "error");
    } finally {
      setBusy("");
    }
  };

  const reserveBooth = async (booth) => {
    if (!window.confirm(`Reserve booth ${booth.number} (${booth.hall})?`)) return;
    setBusy("booth");
    try {
      await api.post(`/booths/${booth._id}/reserve`);
      toast(`Booth ${booth.number} reserved successfully`);
      celebrate();
      setSelectedBooth(null);
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not reserve booth"), "error");
    } finally {
      setBusy("");
    }
  };

  const releaseBooth = async (booth) => {
    if (!window.confirm(`Release booth ${booth.number}?`)) return;
    setBusy("booth");
    try {
      await api.post(`/booths/${booth._id}/release`);
      toast("Booth released");
      setSelectedBooth(null);
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not release booth"), "error");
    } finally {
      setBusy("");
    }
  };

  const toggleSessionRegistration = async (session) => {
    setBusy(`session-${session._id}`);
    try {
      if (session.isRegistered) {
        await api.delete(`/sessions/${session._id}/register`);
        toast("Session booking cancelled");
      } else {
        await api.post(`/sessions/${session._id}/register`);
        toast("Session booked successfully");
        celebrate();
      }
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not update session booking"), "error");
    } finally {
      setBusy("");
    }
  };

  const toggleBookmark = async (session) => {
    setBusy(`bookmark-${session._id}`);
    try {
      if (session.isBookmarked) {
        await api.delete(`/sessions/${session._id}/bookmark`);
      } else {
        await api.post(`/sessions/${session._id}/bookmark`);
        toast("Session bookmarked");
      }
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not update bookmark"), "error");
    } finally {
      setBusy("");
    }
  };

  if (loading) return <PageLoader label="Loading expo…" />;
  if (!expo)
    return (
      <EmptyState
        icon={Store}
        title="Expo not found"
        description="This expo may have been removed."
        action={
          <Link to="/app/expos">
            <Button variant="outline">Back to expos</Button>
          </Link>
        }
      />
    );

  const expoActive = ["published", "ongoing"].includes(expo.status);
  const isRegistered = isAttendee && Boolean(expo.myRegistration);

  const tabs = [
    { id: "overview", label: "Overview", icon: CalendarDays },
    { id: "exhibitors", label: "Exhibitors", icon: Store, count: exhibitors.length },
    { id: "floorplan", label: "Floor plan", icon: LayoutGrid },
    { id: "schedule", label: "Schedule", icon: Presentation, count: sessions.length },
  ];

  return (
    <div className="animate-fade-in">
      <button
        onClick={() => navigate(-1)}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-800"
      >
        <ArrowLeft size={15} /> Back
      </button>

      {/* Header */}
      <div
        className={cn(
          "relative overflow-hidden rounded-3xl bg-gradient-to-br p-6 text-white shadow-lg sm:p-8",
          gradientFor(expo.title)
        )}
      >
        <img
          src={coverFor(expo)}
          alt=""
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
          className="absolute inset-0 h-full w-full object-cover opacity-60"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-900/65 to-slate-900/30" />
        <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(circle_at_15%_20%,white_0,transparent_35%),radial-gradient(circle_at_85%_75%,white_0,transparent_30%)]" />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold uppercase tracking-wide backdrop-blur">
              {expo.theme || "Expo"}
            </span>
            <Badge status={expo.status} className="bg-white/90 capitalize">
              {expo.status}
            </Badge>
            {expo.registrationOpen && ["published", "ongoing"].includes(expo.status) && (
              <span className="rounded-full bg-emerald-500/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide">
                Registration open
              </span>
            )}
          </div>
          <h1 className="mt-3 max-w-3xl text-2xl font-extrabold leading-tight sm:text-3xl lg:text-4xl">
            {expo.title}
          </h1>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/90">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays size={15} /> {fmtRange(expo.startDate, expo.endDate)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={15} /> {expo.location}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users size={15} /> {expo.stats?.exhibitors || 0} {(expo.stats?.exhibitors || 0) === 1 ? "exhibitor" : "exhibitors"}
            </span>
          </div>

          {/* Actions */}
          <div className="mt-6 flex flex-wrap items-center gap-2">
            {isAttendee && (
              <>
                {expo.myRegistration ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/20 px-4 py-2.5 text-sm font-semibold backdrop-blur">
                      <CheckCircle2 size={16} /> You're registered
                    </span>
                    <Button
                      variant="outline"
                      size="md"
                      className="border-white/30 bg-white/10 text-white hover:bg-white/20"
                      loading={busy === "cancel"}
                      onClick={cancelExpoRegistration}
                    >
                      Cancel registration
                    </Button>
                  </>
                ) : (
                  ["published", "ongoing"].includes(expo.status) && expo.registrationOpen && (
                    <Button
                      className="bg-white text-slate-900 hover:bg-slate-100"
                      loading={busy === "register"}
                      onClick={registerExpo}
                    >
                      <Ticket size={16} /> Register for expo
                    </Button>
                  )
                )}
              </>
            )}

            {isExhibitor && (
              <>
                {!applicationStatus && ["published", "ongoing"].includes(expo.status) && (
                  <Button
                    className="bg-white text-slate-900 hover:bg-slate-100"
                    onClick={() => setApplyOpen(true)}
                  >
                    <Building2 size={16} /> Apply to exhibit
                  </Button>
                )}
                {applicationStatus === "pending" && (
                  <>
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400/90 px-4 py-2.5 text-sm font-semibold text-amber-950">
                      <Clock size={16} /> Application pending
                    </span>
                    <Button
                      variant="outline"
                      size="md"
                      className="border-white/30 bg-white/10 text-white hover:bg-white/20"
                      loading={busy === "withdraw"}
                      onClick={withdrawApplication}
                    >
                      Withdraw
                    </Button>
                  </>
                )}
                {applicationStatus === "approved" && (
                  <>
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/90 px-4 py-2.5 text-sm font-semibold">
                      <CheckCircle2 size={16} /> Application approved
                    </span>
                    {myBooth ? (
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/20 px-4 py-2.5 text-sm font-semibold backdrop-blur">
                        <LayoutGrid size={16} /> Your booth: {myBooth.number}
                      </span>
                    ) : (
                      <Button
                        className="bg-white text-slate-900 hover:bg-slate-100"
                        onClick={() => setTab("floorplan")}
                      >
                        Select a booth
                      </Button>
                    )}
                  </>
                )}
                {applicationStatus === "rejected" && (
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/90 px-4 py-2.5 text-sm font-semibold">
                    <X size={16} /> Application not approved
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {isExhibitor && applicationStatus === "rejected" && myApplication?.adminNote && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span className="font-semibold">Organizer note:</span> {myApplication.adminNote}
        </div>
      )}

      {/* Tabs */}
      <div className="mt-6">
        <Tabs tabs={tabs} active={tab} onChange={setTab} />
      </div>

      {/* Overview */}
      {tab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div className="space-y-6">
            <Card className="p-6">
              <h2 className="text-base font-semibold text-slate-900">About this expo</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {expo.description || "No description has been provided for this expo yet."}
              </p>
            </Card>
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard icon={Store} label="Exhibitors" value={expo.stats?.exhibitors || 0} tone="blue" />
              <StatCard icon={Users} label="Registrations" value={expo.stats?.registrations || 0} tone="emerald" />
              <StatCard icon={Presentation} label="Sessions" value={expo.stats?.sessions || 0} tone="violet" />
            </div>
          </div>
          <div className="space-y-4">
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-slate-900">Event details</h3>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Dates</dt>
                  <dd className="text-right font-medium text-slate-800">
                    {fmtRange(expo.startDate, expo.endDate)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Location</dt>
                  <dd className="text-right font-medium text-slate-800">{expo.location}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Theme</dt>
                  <dd className="text-right font-medium text-slate-800">{expo.theme || "—"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Status</dt>
                  <dd>
                    <Badge status={expo.status} />
                  </dd>
                </div>
              </dl>
            </Card>
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-slate-900">Organizer</h3>
              <div className="mt-3 flex items-center gap-3">
                <Avatar name={expo.organizer?.name || "Organizer"} />
                <div>
                  <p className="text-sm font-semibold text-slate-900">{expo.organizer?.name}</p>
                  <p className="text-xs text-slate-500">{expo.organizer?.email}</p>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-500">
                Questions about the expo? Use the Feedback section or message the organizer from
                the exhibitor directory.
              </p>
            </Card>
          </div>
        </div>
      )}

      {/* Exhibitors */}
      {tab === "exhibitors" && (
        <div>
          <div className="relative mb-4 max-w-md">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-[38px] text-slate-400" />
            <Input
              label="Search exhibitors"
              placeholder="Company, category or product…"
              className="[&_input]:pl-10"
              value={exhibitorSearch}
              onChange={(e) => setExhibitorSearch(e.target.value)}
            />
          </div>
          {filteredExhibitors.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredExhibitors.map((e) => (
                <Card key={e._id} hover className="p-5">
                  <div className="flex items-start gap-3">
                    <Avatar name={e.company?.name || e.name} size="lg" />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-semibold text-slate-900">
                        {e.company?.name || e.name}
                      </h3>
                      <p className="text-xs text-slate-500">{e.company?.category || "Exhibitor"}</p>
                      {e.booth && (
                        <Badge tone="indigo" className="mt-2">
                          Booth {e.booth.number} · {e.booth.hall}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <p className="mt-3 line-clamp-2 text-sm text-slate-600">
                    {e.company?.description || "No company description yet."}
                  </p>
                  {!!e.company?.products?.length && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {e.company.products.slice(0, 3).map((p) => (
                        <span
                          key={p}
                          className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                        >
                          {p}
                        </span>
                      ))}
                    </div>
                  )}
                  <Link
                    to={`/app/exhibitors/${e._id}`}
                    className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    View profile <ArrowLeft size={13} className="rotate-180" />
                  </Link>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Store}
              title="No exhibitors found"
              description="No exhibitors match your search for this expo."
            />
          )}
        </div>
      )}

      {/* Floor plan */}
      {tab === "floorplan" && (
        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <Card className="p-5">
            <FloorPlan
              booths={booths}
              selectedId={selectedBooth?._id}
              onBoothClick={(booth) => setSelectedBooth(booth)}
            />
            {isExhibitor && applicationStatus === "approved" && !myBooth && (
              <p className="mt-4 rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-700">
                Click any <span className="font-semibold">available</span> booth to reserve it for
                your company.
              </p>
            )}
          </Card>

          <Card className="h-fit p-5">
            <h3 className="text-sm font-semibold text-slate-900">Booth details</h3>
            {selectedBooth ? (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-2xl font-bold text-slate-900">{selectedBooth.number}</p>
                  <Badge status={selectedBooth.status} />
                </div>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Hall</dt>
                    <dd className="font-medium text-slate-800">{selectedBooth.hall}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Size</dt>
                    <dd className="font-medium capitalize text-slate-800">{selectedBooth.size}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Price</dt>
                    <dd className="font-medium text-slate-800">
                      {selectedBooth.price ? fmtMoney(selectedBooth.price) : "Free"}
                    </dd>
                  </div>
                </dl>

                {selectedBooth.exhibitor && (
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Exhibitor
                    </p>
                    <div className="mt-2 flex items-center gap-2.5">
                      <Avatar
                        name={selectedBooth.exhibitor.company?.name || selectedBooth.exhibitor.name}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {selectedBooth.exhibitor.company?.name || selectedBooth.exhibitor.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {selectedBooth.exhibitor.company?.category || "Exhibitor"}
                        </p>
                      </div>
                    </div>
                    {!isExhibitor && (
                      <div className="mt-3 flex gap-2">
                        <Link to={`/app/exhibitors/${selectedBooth.exhibitor._id}`} className="flex-1">
                          <Button variant="outline" size="sm" className="w-full">
                            Profile
                          </Button>
                        </Link>
                        <Link
                          to={`/app/messages?to=${selectedBooth.exhibitor._id}`}
                          className="flex-1"
                        >
                          <Button size="sm" className="w-full">
                            <MessageSquare size={13} /> Message
                          </Button>
                        </Link>
                      </div>
                    )}
                  </div>
                )}

                {isExhibitor && applicationStatus === "approved" && (
                  <>
                    {!selectedBooth.exhibitor && (
                      <Button
                        className="w-full"
                        loading={busy === "booth"}
                        onClick={() => reserveBooth(selectedBooth)}
                      >
                        Reserve this booth
                      </Button>
                    )}
                    {selectedBooth.exhibitor?._id === user._id && (
                      <Button
                        variant="outline"
                        className="w-full"
                        loading={busy === "booth"}
                        onClick={() => releaseBooth(selectedBooth)}
                      >
                        Release my booth
                      </Button>
                    )}
                  </>
                )}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                Select a booth on the floor plan to see its details.
              </p>
            )}
          </Card>
        </div>
      )}

      {/* Schedule */}
      {tab === "schedule" && (
        <div className="space-y-8">
          {!expoActive && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <Info size={16} className="mt-0.5 shrink-0" />
              <p>
                Session booking is closed because this expo is{" "}
                <span className="font-semibold">{expo.status}</span>. You can still browse the
                schedule and bookmark sessions.
              </p>
            </div>
          )}
          {expoActive && isAttendee && !isRegistered && (
            <div className="flex flex-col gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-start gap-2.5">
                <Info size={16} className="mt-0.5 shrink-0" />
                <span>
                  {expo.registrationOpen
                    ? "Register for this expo to unlock session booking."
                    : "Registration for this expo is currently closed, so sessions cannot be booked."}
                </span>
              </p>
              {expo.registrationOpen && (
                <Button
                  size="sm"
                  loading={busy === "register"}
                  onClick={registerExpo}
                  className="shrink-0"
                >
                  <Ticket size={14} /> Register for expo
                </Button>
              )}
            </div>
          )}
          {groupedSessions.length ? (
            groupedSessions.map(([dateKey, items]) => (
              <div key={dateKey}>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
                  <CalendarDays size={15} className="text-indigo-500" />
                  {new Date(dateKey).toLocaleDateString("en-GB", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}
                </h3>
                <div className="space-y-3">
                  {items.map((s) => {
                    const ended = new Date(s.endTime).getTime() < Date.now();
                    const canBookNow =
                      isAttendee &&
                      expoActive &&
                      isRegistered &&
                      !ended &&
                      (!s.isFull || s.isRegistered);
                    const bookBlockedReason = !expoActive
                      ? `Booking is closed — this expo is ${expo.status}`
                      : !isRegistered
                        ? "Register for this expo first to book sessions"
                        : ended
                          ? "This session has already ended"
                          : s.isFull
                            ? "This session is full"
                            : "";
                    return (
                    <Card key={s._id} className="p-5">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-base font-semibold text-slate-900">{s.title}</h4>
                            {s.isRegistered && <Badge tone="green">Booked</Badge>}
                            {s.isBookmarked && <Badge tone="violet">Bookmarked</Badge>}
                            {s.isFull && <Badge tone="red">Full</Badge>}
                            {ended && <Badge tone="slate">Ended</Badge>}
                          </div>
                          <p className="mt-1 text-sm text-slate-600">{s.description}</p>
                          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1.5">
                              <Clock size={13} /> {fmtTime(s.startTime)} – {fmtTime(s.endTime)}
                            </span>
                            {s.location && (
                              <span className="inline-flex items-center gap-1.5">
                                <MapPin size={13} /> {s.location}
                              </span>
                            )}
                            {s.speaker && (
                              <span className="inline-flex items-center gap-1.5">
                                <Users size={13} /> {s.speaker}
                                {s.speakerTitle ? ` · ${s.speakerTitle}` : ""}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1.5">
                              <Users size={13} /> {s.registrations}
                              {s.capacity ? ` / ${s.capacity}` : ""} registered
                            </span>
                          </div>
                        </div>

                        {isAttendee && (
                          <div className="flex shrink-0 gap-2">
                            <Button
                              size="sm"
                              variant={s.isRegistered ? "outline" : "primary"}
                              disabled={!s.isRegistered && !canBookNow}
                              title={
                                s.isRegistered
                                  ? "Cancel this booking"
                                  : bookBlockedReason || "Book this session"
                              }
                              loading={busy === `session-${s._id}`}
                              onClick={() => toggleSessionRegistration(s)}
                            >
                              {s.isRegistered ? (
                                <>
                                  <X size={13} /> Cancel
                                </>
                              ) : (
                                <>
                                  <CalendarPlus size={13} />{" "}
                                  {ended ? "Ended" : s.isFull ? "Full" : "Book"}
                                </>
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              loading={busy === `bookmark-${s._id}`}
                              onClick={() => toggleBookmark(s)}
                              title={s.isBookmarked ? "Remove bookmark" : "Bookmark session"}
                            >
                              {s.isBookmarked ? (
                                <BookmarkCheck size={16} className="text-indigo-600" />
                              ) : (
                                <Bookmark size={16} />
                              )}
                            </Button>
                          </div>
                        )}
                      </div>
                    </Card>
                    );
                  })}
                </div>
              </div>
            ))
          ) : (
            <EmptyState
              icon={Presentation}
              title="No sessions scheduled"
              description="The organizer has not published sessions for this expo yet."
            />
          )}
        </div>
      )}

      {/* Apply modal */}
      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Apply to exhibit"
        footer={
          <>
            <Button variant="ghost" onClick={() => setApplyOpen(false)}>
              Cancel
            </Button>
            <Button loading={busy === "apply"} onClick={submitApplication}>
              Submit application
            </Button>
          </>
        }
      >
        <form onSubmit={submitApplication} className="space-y-4">
          <Input
            label="Company name"
            required
            value={applyForm.companyName}
            onChange={(e) => setApplyForm({ ...applyForm, companyName: e.target.value })}
          />
          <Textarea
            label="About your company"
            rows={3}
            placeholder="What does your company do?"
            value={applyForm.description}
            onChange={(e) => setApplyForm({ ...applyForm, description: e.target.value })}
          />
          <Textarea
            label="Products / services to showcase"
            rows={2}
            placeholder="e.g. Asset tracking tags, LoRa gateways"
            value={applyForm.productsServices}
            onChange={(e) => setApplyForm({ ...applyForm, productsServices: e.target.value })}
          />
          <Input
            label="Website"
            placeholder="https://yourcompany.com"
            value={applyForm.website}
            onChange={(e) => setApplyForm({ ...applyForm, website: e.target.value })}
          />
          <DocumentUpload
            files={applyForm.documents}
            onChange={(files) => setApplyForm((f) => ({ ...f, documents: files }))}
            hint="Optional. Upload a company profile, catalog or certifications — PDF, DOC, DOCX, TXT or images up to 8 MB each."
          />
        </form>
      </Modal>
    </div>
  );
}
