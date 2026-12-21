import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  MapPin,
  Pencil,
  Search,
  Settings2,
  Store,
  Trash2,
  Users,
} from "lucide-react";
import api, { getErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import useRefresh from "../../hooks/useRefresh";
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
  Select,
  Textarea,
  cn,
} from "../../components/ui";
import { fmtDate, fmtRange, gradientFor } from "../../utils/format";

const emptyForm = {
  title: "",
  theme: "",
  location: "",
  startDate: "",
  endDate: "",
  status: "draft",
  description: "",
  coverImage: "",
};

const toInputDate = (date) => {
  if (!date) return "";
  const d = new Date(date);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export default function AdminExpos() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [expos, setExpos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const { data } = await api.get("/expos");
      setExpos(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useRefresh(load, ["expos", "applications", "booths", "sessions"]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (expo) => {
    setEditing(expo);
    setForm({
      title: expo.title || "",
      theme: expo.theme || "",
      location: expo.location || "",
      startDate: toInputDate(expo.startDate),
      endDate: toInputDate(expo.endDate),
      status: expo.status || "draft",
      description: expo.description || "",
      coverImage: expo.coverImage || "",
    });
    setModalOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/expos/${editing._id}`, form);
        toast("Expo updated");
        setModalOpen(false);
        load();
      } else {
        const { data } = await api.post("/expos", form);
        toast("Expo created — now add booths and sessions");
        setModalOpen(false);
        navigate(`/app/expos/${data._id}`);
      }
    } catch (err) {
      toast(getErrorMessage(err, "Could not save expo"), "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (expo) => {
    if (
      !window.confirm(
        `Delete "${expo.title}"? This will also remove its booths, sessions, applications and registrations.`
      )
    )
      return;
    try {
      await api.delete(`/expos/${expo._id}`);
      toast("Expo deleted");
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not delete expo"), "error");
    }
  };

  const filtered = expos.filter((e) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      e.title.toLowerCase().includes(q) ||
      (e.theme || "").toLowerCase().includes(q) ||
      (e.location || "").toLowerCase().includes(q);
    return (status === "all" || e.status === status) && matchesSearch;
  });

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Expo management"
        subtitle="Create and manage expo events, booths, schedules and applications."
        actions={
          <Button onClick={openCreate}>
            <CalendarPlus size={16} /> Create expo
          </Button>
        }
      />

      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-[38px] text-slate-400" />
          <Input
            label="Search expos"
            placeholder="Title, theme or location…"
            className="[&_input]:pl-10"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          label="Status"
          className="sm:w-48"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="ongoing">Ongoing</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </Select>
      </div>

      {loading ? (
        <PageLoader label="Loading expos…" />
      ) : filtered.length ? (
        <div className="space-y-4">
          {filtered.map((expo) => (
            <Card key={expo._id} className="overflow-hidden">
              <div className="flex flex-col md:flex-row">
                <div
                  className={`relative flex min-h-[150px] shrink-0 flex-col justify-between overflow-hidden p-5 text-white md:w-64 ${
                    expo.coverImage
                      ? "bg-slate-900"
                      : `bg-gradient-to-br ${gradientFor(expo.title)}`
                  }`}
                >
                  {expo.coverImage ? (
                    <>
                      <img
                        src={expo.coverImage}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover opacity-75"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/20" />
                    </>
                  ) : (
                    <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(circle_at_20%_20%,white_0,transparent_45%)]" />
                  )}
                  <div className="relative">
                    <span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide backdrop-blur">
                      {expo.theme || "Expo"}
                    </span>
                    <h3 className="mt-2 text-lg font-bold leading-snug">{expo.title}</h3>
                  </div>
                  <p className="relative mt-4 flex items-center gap-1.5 text-xs text-white/90">
                    <MapPin size={12} /> {expo.location}
                  </p>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge status={expo.status} />
                        {expo.status === "draft" && (
                          <span className="text-xs text-slate-500">Not visible to public</span>
                        )}
                      </div>
                      <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-600">
                        <CalendarDays size={14} className="text-indigo-500" />
                        {fmtRange(expo.startDate, expo.endDate)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link to={`/app/expos/${expo._id}`}>
                        <Button size="sm" variant="outline">
                          <Settings2 size={14} /> Manage
                        </Button>
                      </Link>
                      <Button size="sm" variant="ghost" onClick={() => openEdit(expo)}>
                        <Pencil size={14} />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => remove(expo)}>
                        <Trash2 size={14} className="text-rose-500" />
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-6 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Store size={13} /> {expo.stats?.exhibitors || 0} {(expo.stats?.exhibitors || 0) === 1 ? "exhibitor" : "exhibitors"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users size={13} /> {expo.stats?.registrations || 0} {(expo.stats?.registrations || 0) === 1 ? "registration" : "registrations"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays size={13} /> {expo.stats?.sessions || 0} {(expo.stats?.sessions || 0) === 1 ? "session" : "sessions"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Settings2 size={13} /> {expo.stats?.booths || 0} {(expo.stats?.booths || 0) === 1 ? "booth" : "booths"}
                    </span>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={CalendarDays}
          title="No expos found"
          description={search || status !== "all" ? "Try different filters." : "Create your first expo to get started."}
          action={
            <Button onClick={openCreate}>
              <CalendarPlus size={15} /> Create expo
            </Button>
          }
        />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit expo" : "Create a new expo"}
        maxWidth="max-w-2xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button loading={saving} onClick={save}>
              {editing ? "Save changes" : "Create expo"}
            </Button>
          </>
        }
      >
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Expo title"
            required
            className="sm:col-span-2"
            placeholder="e.g. TechFest Karachi"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <Input
            label="Theme"
            placeholder="e.g. Software, hardware & startups"
            value={form.theme}
            onChange={(e) => setForm({ ...form, theme: e.target.value })}
          />
          <Input
            label="Location"
            required
            placeholder="Expo Centre, Karachi"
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
              label="Cover image (optional)"
              value={form.coverImage}
              onChange={(url) => setForm((f) => ({ ...f, coverImage: url }))}
              hint="Shown on the landing page, expo cards and header · JPG, PNG, WEBP or GIF up to 3 MB"
            />
          </div>
          <Textarea
            label="Description"
            rows={4}
            className="sm:col-span-2"
            placeholder="Describe the expo, its theme, exhibitors and highlights…"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </form>
      </Modal>
    </div>
  );
}
