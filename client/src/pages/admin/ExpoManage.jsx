import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  LayoutGrid,
  MapPin,
  Pencil,
  Plus,
  Presentation,
  Save,
  Settings2,
  Store,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import api, { getErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import useRefresh from "../../hooks/useRefresh";
import FloorPlan from "../../components/FloorPlan";
import { ImageUpload } from "../../components/UploadField";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  PageLoader,
  ProgressBar,
  Select,
  StatCard,
  Tabs,
  Textarea,
  cn,
} from "../../components/ui";
import { fmtDate, fmtDateTime, fmtMoney, fmtRange, fmtTime } from "../../utils/format";
import { celebrate } from "../../utils/confetti";

const toInputDate = (date) => {
  if (!date) return "";
  const d = new Date(date);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

const toInputDateTime = (date) => {
  if (!date) return "";
  const d = new Date(date);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const emptySession = {
  title: "",
  description: "",
  speaker: "",
  speakerTitle: "",
  topic: "",
  location: "",
  startTime: "",
  endTime: "",
  capacity: 100,
};

export default function AdminExpoManage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [expo, setExpo] = useState(null);
  const [booths, setBooths] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [applications, setApplications] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("overview");
  const [saving, setSaving] = useState("");

  const [form, setForm] = useState(null);
  const formInit = useRef(false);

  const [generateForm, setGenerateForm] = useState({
    rows: 3,
    cols: 4,
    hall: "Hall A",
    size: "medium",
    price: 50000,
  });
  const [selectedBooth, setSelectedBooth] = useState(null);
  const [boothForm, setBoothForm] = useState({
    number: "",
    hall: "Hall A",
    size: "medium",
    price: 0,
    exhibitorId: "",
  });

  const [reviewApp, setReviewApp] = useState(null);
  const [reviewForm, setReviewForm] = useState({ status: "approved", note: "" });

  const [sessionModal, setSessionModal] = useState(false);
  const [editingSession, setEditingSession] = useState(null);
  const [sessionForm, setSessionForm] = useState(emptySession);

  const [appFilter, setAppFilter] = useState("all");

  const load = async () => {
    try {
      const [{ data: e }, { data: b }, { data: s }, { data: a }, { data: an }] =
        await Promise.all([
          api.get(`/expos/${id}`),
          api.get(`/expos/${id}/booths`),
          api.get(`/expos/${id}/sessions`),
          api.get(`/applications?expo=${id}`),
          api.get(`/analytics/expo/${id}`),
        ]);
      setExpo(e);
      setBooths(b);
      setSessions(s);
      setApplications(a);
      setAnalytics(an);
      if (!formInit.current) {
        formInit.current = true;
        setForm({
          title: e.title || "",
          theme: e.theme || "",
          location: e.location || "",
          startDate: toInputDate(e.startDate),
          endDate: toInputDate(e.endDate),
          status: e.status || "draft",
          registrationOpen: e.registrationOpen ?? true,
          description: e.description || "",
          coverImage: e.coverImage || "",
        });
      }
    } catch (err) {
      toast(getErrorMessage(err, "Unable to load expo"), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    formInit.current = false;
    setLoading(true);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useRefresh(load, ["expos", "booths", "sessions", "applications"]);

  const saveOverview = async (e) => {
    e?.preventDefault();
    setSaving("overview");
    try {
      await api.put(`/expos/${id}`, form);
      toast("Expo settings saved");
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not save expo"), "error");
    } finally {
      setSaving("");
    }
  };

  const generateBooths = async (e) => {
    e.preventDefault();
    setSaving("generate");
    try {
      const { data } = await api.post(`/expos/${id}/booths/generate`, generateForm);
      toast(data.message);
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not generate booths"), "error");
    } finally {
      setSaving("");
    }
  };

  const selectBooth = (booth) => {
    setSelectedBooth(booth);
    setBoothForm({
      number: booth.number || "",
      hall: booth.hall || "Hall A",
      size: booth.size || "medium",
      price: booth.price || 0,
      exhibitorId: booth.exhibitor?._id || "",
    });
  };

  const saveBooth = async () => {
    if (!selectedBooth) return;
    setSaving("booth");
    try {
      await api.put(`/booths/${selectedBooth._id}`, {
        number: boothForm.number,
        hall: boothForm.hall,
        size: boothForm.size,
        price: Number(boothForm.price) || 0,
      });
      toast("Booth updated");
      setSelectedBooth(null);
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not update booth"), "error");
    } finally {
      setSaving("");
    }
  };

  const assignBooth = async () => {
    if (!selectedBooth || !boothForm.exhibitorId) return;
    setSaving("assign");
    try {
      await api.post(`/booths/${selectedBooth._id}/assign`, {
        exhibitorId: boothForm.exhibitorId,
      });
      toast("Booth allocated to exhibitor");
      setSelectedBooth(null);
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not assign booth"), "error");
    } finally {
      setSaving("");
    }
  };

  const releaseBooth = async () => {
    if (!selectedBooth) return;
    if (!window.confirm(`Release booth ${selectedBooth.number}?`)) return;
    setSaving("release");
    try {
      await api.post(`/booths/${selectedBooth._id}/release`);
      toast("Booth released");
      setSelectedBooth(null);
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not release booth"), "error");
    } finally {
      setSaving("");
    }
  };

  const deleteBooth = async () => {
    if (!selectedBooth) return;
    if (!window.confirm(`Delete booth ${selectedBooth.number}?`)) return;
    setSaving("delete");
    try {
      await api.delete(`/booths/${selectedBooth._id}`);
      toast("Booth deleted");
      setSelectedBooth(null);
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not delete booth"), "error");
    } finally {
      setSaving("");
    }
  };

  const openReview = (app) => {
    setReviewApp(app);
    setReviewForm({ status: app.status === "pending" ? "approved" : app.status, note: app.adminNote || "" });
  };

  const submitReview = async (status) => {
    setSaving("review");
    try {
      await api.put(`/applications/${reviewApp._id}/status`, {
        status,
        adminNote: reviewForm.note,
      });
      toast(`Application ${status}`);
      if (status === "approved") celebrate();
      setReviewApp(null);
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not update application"), "error");
    } finally {
      setSaving("");
    }
  };

  const openSessionModal = (session) => {
    setEditingSession(session || null);
    setSessionForm(
      session
        ? {
            title: session.title || "",
            description: session.description || "",
            speaker: session.speaker || "",
            speakerTitle: session.speakerTitle || "",
            topic: session.topic || "",
            location: session.location || "",
            startTime: toInputDateTime(session.startTime),
            endTime: toInputDateTime(session.endTime),
            capacity: session.capacity || 0,
          }
        : emptySession
    );
    setSessionModal(true);
  };

  const saveSession = async (e) => {
    e.preventDefault();
    setSaving("session");
    const payload = {
      ...sessionForm,
      startTime: new Date(sessionForm.startTime).toISOString(),
      endTime: new Date(sessionForm.endTime).toISOString(),
      capacity: Number(sessionForm.capacity) || 0,
    };
    try {
      if (editingSession) {
        await api.put(`/sessions/${editingSession._id}`, payload);
        toast("Session updated");
      } else {
        await api.post(`/expos/${id}/sessions`, payload);
        toast("Session created");
      }
      setSessionModal(false);
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not save session"), "error");
    } finally {
      setSaving("");
    }
  };

  const deleteSession = async (session) => {
    if (!window.confirm(`Delete session "${session.title}"?`)) return;
    try {
      await api.delete(`/sessions/${session._id}`);
      toast("Session deleted");
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not delete session"), "error");
    }
  };

  if (loading || !form) return <PageLoader label="Loading expo workspace…" />;
  if (!expo)
    return (
      <EmptyState
        icon={CalendarDays}
        title="Expo not found"
        description="This expo may have been deleted."
        action={
          <Link to="/app/expos">
            <Button variant="outline">Back to expos</Button>
          </Link>
        }
      />
    );

  const approvedApps = applications.filter((a) => a.status === "approved");
  const pendingApps = applications.filter((a) => a.status === "pending");
  const filteredApps =
    appFilter === "all" ? applications : applications.filter((a) => a.status === appFilter);

  const tabs = [
    { id: "overview", label: "Overview", icon: Settings2 },
    { id: "floorplan", label: "Floor plan", icon: LayoutGrid, count: booths.length },
    { id: "applications", label: "Applications", icon: Store, count: pendingApps.length },
    { id: "schedule", label: "Schedule", icon: Presentation, count: sessions.length },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
  ];

  return (
    <div className="animate-fade-in">
      <button
        onClick={() => navigate("/app/expos")}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-800"
      >
        <ArrowLeft size={15} /> All expos
      </button>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{expo.title}</h1>
            <Badge status={expo.status} />
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays size={14} /> {fmtRange(expo.startDate, expo.endDate)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={14} /> {expo.location}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users size={14} /> {expo.stats?.registrations || 0} {(expo.stats?.registrations || 0) === 1 ? "registration" : "registrations"}
            </span>
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={saveOverview} loading={saving === "overview"}>
            <Save size={14} /> Save changes
          </Button>
          <Link to="/app/expos">
            <Button variant="ghost" size="sm">
              Manage all
            </Button>
          </Link>
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Store} label="Exhibitors" value={expo.stats?.exhibitors || 0} hint={`${pendingApps.length} pending`} tone="blue" />
        <StatCard icon={Users} label="Registrations" value={expo.stats?.registrations || 0} hint="Attendees registered" tone="emerald" />
        <StatCard icon={LayoutGrid} label="Booths" value={booths.length} hint={`${booths.filter((b) => b.exhibitor).length} occupied`} tone="violet" />
        <StatCard icon={Presentation} label="Sessions" value={sessions.length} hint="On the schedule" tone="amber" />
      </div>

      <Tabs tabs={tabs} active={tab} onChange={setTab} />

      {/* Overview */}
      {tab === "overview" && (
        <Card className="p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Expo settings</h2>
              <p className="text-xs text-slate-500">Update public details and registration status.</p>
            </div>
            <Badge status={expo.status} />
          </div>
          <form onSubmit={saveOverview} className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Title"
              required
              className="sm:col-span-2"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <Input
              label="Theme"
              value={form.theme}
              onChange={(e) => setForm({ ...form, theme: e.target.value })}
            />
            <Input
              label="Location"
              required
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
            <Input
              label="Start date"
              type="date"
              required
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            />
            <Input
              label="End date"
              type="date"
              required
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            />
            <Select
              label="Status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="ongoing">Ongoing</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </Select>
            <div className="sm:col-span-2">
              <ImageUpload
                label="Cover image"
                value={form.coverImage}
                onChange={(url) => setForm((f) => ({ ...f, coverImage: url }))}
                hint="Shown on the landing page, expo cards and header · JPG, PNG, WEBP or GIF up to 3 MB"
              />
            </div>
            <Textarea
              label="Description"
              rows={4}
              className="sm:col-span-2"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <label className="flex items-center gap-2.5 text-sm text-slate-700 sm:col-span-2">
              <input
                type="checkbox"
                checked={form.registrationOpen}
                onChange={(e) => setForm({ ...form, registrationOpen: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Registration open for attendees
            </label>
            <div className="flex justify-end border-t border-slate-100 pt-4 sm:col-span-2">
              <Button type="submit" loading={saving === "overview"}>
                <Save size={15} /> Save settings
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Floor plan */}
      {tab === "floorplan" && (
        <div className="grid gap-6 xl:grid-cols-[1.7fr_1fr]">
          <div className="space-y-4">
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Floor plan</h2>
                  <p className="text-xs text-slate-500">Click a booth to edit, assign or release it.</p>
                </div>
                <Badge tone="indigo">{booths.length} {booths.length === 1 ? "booth" : "booths"}</Badge>
              </div>
              <div className="mt-4">
                <FloorPlan booths={booths} selectedId={selectedBooth?._id} onBoothClick={selectBooth} />
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="text-sm font-semibold text-slate-900">Generate booth grid</h3>
              <p className="text-xs text-slate-500">
                Adds a new grid of booths to this expo's floor plan.
              </p>
              <form onSubmit={generateBooths} className="mt-4 grid gap-3 sm:grid-cols-5">
                <Input
                  label="Rows"
                  type="number"
                  min="1"
                  max="10"
                  value={generateForm.rows}
                  onChange={(e) => setGenerateForm({ ...generateForm, rows: e.target.value })}
                />
                <Input
                  label="Columns"
                  type="number"
                  min="1"
                  max="10"
                  value={generateForm.cols}
                  onChange={(e) => setGenerateForm({ ...generateForm, cols: e.target.value })}
                />
                <Input
                  label="Hall"
                  value={generateForm.hall}
                  onChange={(e) => setGenerateForm({ ...generateForm, hall: e.target.value })}
                />
                <Select
                  label="Size"
                  value={generateForm.size}
                  onChange={(e) => setGenerateForm({ ...generateForm, size: e.target.value })}
                >
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </Select>
                <Input
                  label="Price (PKR)"
                  type="number"
                  min="0"
                  value={generateForm.price}
                  onChange={(e) => setGenerateForm({ ...generateForm, price: e.target.value })}
                />
                <div className="sm:col-span-5">
                  <Button type="submit" loading={saving === "generate"}>
                    <Plus size={15} /> Generate booths
                  </Button>
                </div>
              </form>
            </Card>
          </div>

          <Card className="h-fit p-5">
            <h3 className="text-sm font-semibold text-slate-900">Booth details</h3>
            {selectedBooth ? (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xl font-bold text-slate-900">{selectedBooth.number}</p>
                  <Badge status={selectedBooth.status} />
                </div>
                <Input
                  label="Booth number"
                  value={boothForm.number}
                  onChange={(e) => setBoothForm({ ...boothForm, number: e.target.value })}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Hall"
                    value={boothForm.hall}
                    onChange={(e) => setBoothForm({ ...boothForm, hall: e.target.value })}
                  />
                  <Select
                    label="Size"
                    value={boothForm.size}
                    onChange={(e) => setBoothForm({ ...boothForm, size: e.target.value })}
                  >
                    <option value="small">Small</option>
                    <option value="medium">Medium</option>
                    <option value="large">Large</option>
                  </Select>
                </div>
                <Input
                  label="Price (PKR)"
                  type="number"
                  min="0"
                  value={boothForm.price}
                  onChange={(e) => setBoothForm({ ...boothForm, price: e.target.value })}
                />

                {selectedBooth.exhibitor ? (
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Assigned exhibitor
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {selectedBooth.exhibitor.company?.name || selectedBooth.exhibitor.name}
                    </p>
                    <p className="text-xs text-slate-500">{selectedBooth.exhibitor.email}</p>
                    <div className="mt-2 flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        onClick={releaseBooth}
                        loading={saving === "release"}
                      >
                        Release
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-600"
                        onClick={deleteBooth}
                        loading={saving === "delete"}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 rounded-xl border border-dashed border-slate-200 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Assign exhibitor
                    </p>
                    <Select
                      value={boothForm.exhibitorId}
                      onChange={(e) => setBoothForm({ ...boothForm, exhibitorId: e.target.value })}
                    >
                      <option value="">Select approved exhibitor…</option>
                      {approvedApps.map((a) => (
                        <option key={a.exhibitor?._id} value={a.exhibitor?._id}>
                          {a.companyName}
                          {a.booth ? ` (currently ${a.booth.number})` : ""}
                        </option>
                      ))}
                    </Select>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="flex-1"
                        disabled={!boothForm.exhibitorId}
                        loading={saving === "assign"}
                        onClick={assignBooth}
                      >
                        <UserCheck size={14} /> Assign
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-600"
                        onClick={deleteBooth}
                        loading={saving === "delete"}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <Button size="sm" variant="ghost" onClick={() => setSelectedBooth(null)}>
                    Close
                  </Button>
                  <Button size="sm" onClick={saveBooth} loading={saving === "booth"}>
                    <Save size={14} /> Save details
                  </Button>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                Select a booth from the floor plan to manage its details and exhibitor.
              </p>
            )}
          </Card>
        </div>
      )}

      {/* Applications */}
      {tab === "applications" && (
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-500">
              {pendingApps.length} pending · {approvedApps.length} approved ·{" "}
              {applications.length} total
            </p>
            <Select value={appFilter} onChange={(e) => setAppFilter(e.target.value)} className="w-44">
              <option value="all">All applications</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </Select>
          </div>

          {filteredApps.length ? (
            <div className="space-y-3">
              {filteredApps.map((a) => (
                <Card key={a._id} className="p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">{a.companyName}</h3>
                        <Badge status={a.status} />
                        {a.booth && <Badge tone="indigo">Booth {a.booth.number}</Badge>}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {a.exhibitor?.name} · {a.exhibitor?.email}
                        {a.exhibitor?.phone ? ` · ${a.exhibitor.phone}` : ""}
                      </p>
                      {a.description && (
                        <p className="mt-2 line-clamp-2 text-sm text-slate-600">{a.description}</p>
                      )}
                      {a.productsServices && (
                        <p className="mt-1 text-xs text-slate-500">
                          <span className="font-semibold">Products:</span> {a.productsServices}
                        </p>
                      )}
                      {!!a.documents?.length && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {a.documents.map((d, i) => (
                            <a
                              key={i}
                              href={d}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-600 hover:bg-slate-200"
                            >
                              <FileText size={11} /> Document {i + 1}
                              <ExternalLink size={9} />
                            </a>
                          ))}
                        </div>
                      )}
                      {a.adminNote && (
                        <p className="mt-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
                          <span className="font-semibold">Note:</span> {a.adminNote}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <span className="text-[11px] text-slate-400">
                        Applied {fmtDate(a.createdAt)}
                      </span>
                      <Button size="sm" variant="outline" onClick={() => openReview(a)}>
                        <Pencil size={13} /> Review
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Store}
              title="No applications"
              description="Exhibitor applications for this expo will appear here."
            />
          )}
        </div>
      )}

      {/* Schedule */}
      {tab === "schedule" && (
        <div>
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm text-slate-500">
              {sessions.length} session{sessions.length === 1 ? "" : "s"} on the schedule
            </p>
            <Button size="sm" onClick={() => openSessionModal(null)}>
              <Plus size={14} /> Add session
            </Button>
          </div>

          {sessions.length ? (
            <div className="space-y-3">
              {sessions.map((s) => (
                <Card key={s._id} className="p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-slate-900">{s.title}</h3>
                      {s.description && (
                        <p className="mt-1 line-clamp-2 text-sm text-slate-600">{s.description}</p>
                      )}
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays size={12} /> {fmtDate(s.startTime)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock size={12} /> {fmtTime(s.startTime)} – {fmtTime(s.endTime)}
                        </span>
                        {s.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={12} /> {s.location}
                          </span>
                        )}
                        {s.speaker && (
                          <span className="inline-flex items-center gap-1">
                            <Users size={12} /> {s.speaker}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Users size={12} /> {s.registrations}
                          {s.capacity ? ` / ${s.capacity}` : ""} registered
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button size="sm" variant="ghost" onClick={() => openSessionModal(s)}>
                        <Pencil size={14} />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => deleteSession(s)}>
                        <Trash2 size={14} className="text-rose-500" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Presentation}
              title="No sessions scheduled"
              description="Create keynotes, panels and workshops for attendees to book."
              action={
                <Button onClick={() => openSessionModal(null)}>
                  <Plus size={15} /> Add session
                </Button>
              }
            />
          )}
        </div>
      )}

      {/* Analytics */}
      {tab === "analytics" && (
        <div className="space-y-6">
          {analytics ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard icon={Users} label="Registrations" value={analytics.totals.registrations} hint="Attendees registered" tone="emerald" />
                <StatCard icon={Store} label="Approved exhibitors" value={analytics.totals.approvedExhibitors} hint={`${analytics.totals.pendingApplications} pending`} tone="blue" />
                <StatCard icon={LayoutGrid} label="Booth occupancy" value={`${analytics.boothStats.total ? Math.round((analytics.boothStats.occupied / analytics.boothStats.total) * 100) : 0}%`} hint={`${analytics.boothStats.occupied} of ${analytics.boothStats.total} booths`} tone="violet" />
                <StatCard icon={Eye} label="Booth views" value={analytics.boothStats.views} hint="Total profile traffic" tone="amber" />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card className="p-5">
                  <h3 className="text-sm font-semibold text-slate-900">Session popularity</h3>
                  <p className="text-xs text-slate-500">Registrations per session</p>
                  <div className="mt-4 space-y-4">
                    {analytics.sessionStats.length ? (
                      analytics.sessionStats.map((s) => {
                        const max = Math.max(...analytics.sessionStats.map((x) => x.registrations), 1);
                        return (
                          <div key={s._id}>
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-slate-900">{s.title}</p>
                                <p className="text-[11px] text-slate-500">
                                  {fmtDateTime(s.startTime)}
                                  {s.speaker ? ` · ${s.speaker}` : ""}
                                </p>
                              </div>
                              <span className="shrink-0 text-xs font-semibold text-indigo-600">
                                {s.registrations}
                                {s.capacity ? `/${s.capacity}` : ""}
                              </span>
                            </div>
                            <ProgressBar
                              value={(s.registrations / max) * 100}
                              className="mt-1.5"
                              tone={s.fillRate !== null && s.fillRate > 80 ? "rose" : "indigo"}
                            />
                          </div>
                        );
                      })
                    ) : (
                      <p className="text-sm text-slate-500">No sessions yet.</p>
                    )}
                  </div>
                </Card>

                <Card className="p-5">
                  <h3 className="text-sm font-semibold text-slate-900">Booth traffic</h3>
                  <p className="text-xs text-slate-500">Profile views per exhibitor booth</p>
                  <div className="mt-4 space-y-2">
                    {analytics.boothTraffic.length ? (
                      analytics.boothTraffic.map((b) => (
                        <div
                          key={b._id}
                          className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm"
                        >
                          <div className="flex items-center gap-2">
                            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 text-[10px] font-bold text-slate-600">
                              {b.booth}
                            </span>
                            <span className="text-slate-700">{b.exhibitor}</span>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                            <Eye size={12} /> {b.views}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-slate-500">No booths assigned yet.</p>
                    )}
                  </div>
                </Card>
              </div>

              <Card className="p-5">
                <h3 className="text-sm font-semibold text-slate-900">Booth status breakdown</h3>
                <div className="mt-4 grid gap-3 sm:grid-cols-4">
                  {[
                    { label: "Available", value: analytics.boothStats.available, tone: "emerald" },
                    { label: "Reserved", value: analytics.boothStats.reserved, tone: "amber" },
                    { label: "Allocated", value: analytics.boothStats.allocated, tone: "blue" },
                    { label: "Total", value: analytics.boothStats.total, tone: "indigo" },
                  ].map((s) => (
                    <div key={s.label} className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xl font-bold text-slate-900">{s.value}</p>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                        {s.label}
                      </p>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          ) : (
            <PageLoader label="Loading analytics…" />
          )}
        </div>
      )}

      {/* Review application modal */}
      <Modal
        open={!!reviewApp}
        onClose={() => setReviewApp(null)}
        title={`Review application — ${reviewApp?.companyName || ""}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setReviewApp(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={saving === "review"}
              onClick={() => submitReview("rejected")}
            >
              <X size={14} /> Reject
            </Button>
            <Button
              variant="success"
              loading={saving === "review"}
              onClick={() => submitReview("approved")}
            >
              <CheckCircle2 size={14} /> Approve
            </Button>
          </>
        }
      >
        {reviewApp && (
          <div className="space-y-3">
            <div className="rounded-xl bg-slate-50 p-3 text-sm">
              <p className="font-semibold text-slate-900">{reviewApp.exhibitor?.name}</p>
              <p className="text-xs text-slate-500">{reviewApp.exhibitor?.email}</p>
              <p className="mt-2 text-slate-600">{reviewApp.description}</p>
              <p className="mt-1 text-xs text-slate-500">
                <span className="font-semibold">Products:</span> {reviewApp.productsServices || "—"}
              </p>
              {reviewApp.booth && (
                <p className="mt-1 text-xs text-slate-500">
                  <span className="font-semibold">Current booth:</span> {reviewApp.booth.number}
                </p>
              )}
              {!!reviewApp.documents?.length && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {reviewApp.documents.map((d, i) => (
                    <a
                      key={`${d}-${i}`}
                      href={d}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10px] font-medium text-indigo-600 ring-1 ring-inset ring-indigo-100 hover:bg-indigo-50"
                    >
                      <FileText size={11} /> Document {i + 1}
                      <ExternalLink size={9} />
                    </a>
                  ))}
                </div>
              )}
            </div>
            <Textarea
              label="Note to exhibitor (optional)"
              rows={3}
              placeholder="Add a note about your decision…"
              value={reviewForm.note}
              onChange={(e) => setReviewForm({ ...reviewForm, note: e.target.value })}
            />
            <p className="text-xs text-slate-500">
              Approving lets the exhibitor select a booth from the floor plan.
            </p>
          </div>
        )}
      </Modal>

      {/* Session modal */}
      <Modal
        open={sessionModal}
        onClose={() => setSessionModal(false)}
        title={editingSession ? "Edit session" : "Add session"}
        maxWidth="max-w-2xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setSessionModal(false)}>
              Cancel
            </Button>
            <Button loading={saving === "session"} onClick={saveSession}>
              {editingSession ? "Save session" : "Create session"}
            </Button>
          </>
        }
      >
        <form onSubmit={saveSession} className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Session title"
            required
            className="sm:col-span-2"
            value={sessionForm.title}
            onChange={(e) => setSessionForm({ ...sessionForm, title: e.target.value })}
          />
          <Textarea
            label="Description"
            rows={3}
            className="sm:col-span-2"
            value={sessionForm.description}
            onChange={(e) => setSessionForm({ ...sessionForm, description: e.target.value })}
          />
          <Input
            label="Speaker"
            value={sessionForm.speaker}
            onChange={(e) => setSessionForm({ ...sessionForm, speaker: e.target.value })}
          />
          <Input
            label="Speaker title / company"
            value={sessionForm.speakerTitle}
            onChange={(e) => setSessionForm({ ...sessionForm, speakerTitle: e.target.value })}
          />
          <Input
            label="Topic"
            value={sessionForm.topic}
            onChange={(e) => setSessionForm({ ...sessionForm, topic: e.target.value })}
          />
          <Input
            label="Location"
            placeholder="Main Stage"
            value={sessionForm.location}
            onChange={(e) => setSessionForm({ ...sessionForm, location: e.target.value })}
          />
          <Input
            label="Start time"
            type="datetime-local"
            required
            value={sessionForm.startTime}
            onChange={(e) => setSessionForm({ ...sessionForm, startTime: e.target.value })}
          />
          <Input
            label="End time"
            type="datetime-local"
            required
            value={sessionForm.endTime}
            onChange={(e) => setSessionForm({ ...sessionForm, endTime: e.target.value })}
          />
          <Input
            label="Capacity (0 = unlimited)"
            type="number"
            min="0"
            value={sessionForm.capacity}
            onChange={(e) => setSessionForm({ ...sessionForm, capacity: e.target.value })}
          />
        </form>
      </Modal>
    </div>
  );
}
