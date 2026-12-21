import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  LayoutGrid,
  Pencil,
  Plus,
  Store,
  Trash2,
  Users,
  X,
} from "lucide-react";
import api, { getErrorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import useRefresh from "../../hooks/useRefresh";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  PageLoader,
  StatCard,
  Textarea,
} from "../../components/ui";
import { fmtDate, fmtRange, fmtMoney } from "../../utils/format";

const emptyStaff = { name: "", role: "" };

export default function ExhibitorDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [editBooth, setEditBooth] = useState(null);
  const [boothForm, setBoothForm] = useState({
    description: "",
    products: "",
    staff: [emptyStaff],
  });

  const load = async () => {
    try {
      const { data } = await api.get("/applications");
      setApplications(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useRefresh(load, ["applications", "booths", "expos"]);

  const approved = applications.filter((a) => a.status === "approved");
  const pending = applications.filter((a) => a.status === "pending");
  const withBooth = approved.filter((a) => a.booth);

  const openBoothEdit = (app) => {
    setEditBooth(app);
    setBoothForm({
      description: app.booth?.description || "",
      products: (app.booth?.products || []).join(", "),
      staff: app.booth?.staff?.length ? app.booth.staff : [emptyStaff],
    });
  };

  const saveBooth = async () => {
    setBusy("booth");
    try {
      await api.put(`/booths/${editBooth.booth._id}/details`, {
        description: boothForm.description,
        products: boothForm.products.split(",").map((p) => p.trim()).filter(Boolean),
        staff: boothForm.staff.filter((s) => s.name || s.role),
      });
      toast("Booth details updated");
      setEditBooth(null);
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not update booth details"), "error");
    } finally {
      setBusy("");
    }
  };

  const withdraw = async (app) => {
    if (!window.confirm(`Withdraw your application for ${app.expo?.title}?`)) return;
    setBusy(app._id);
    try {
      await api.delete(`/applications/${app._id}`);
      toast("Application withdrawn");
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not withdraw application"), "error");
    } finally {
      setBusy("");
    }
  };

  if (loading) return <PageLoader label="Loading your exhibitor hub…" />;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={`Welcome, ${user.name.split(" ")[0]} 👋`}
        subtitle={`${user.company?.name || "Your company"} · Exhibitor portal`}
        actions={
          <Link to="/app/expos">
            <Button size="sm">
              Find expos <ArrowRight size={14} />
            </Button>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Building2} label="Applications" value={applications.length} hint="Total submitted" />
        <StatCard icon={CheckCircle2} label="Approved" value={approved.length} hint="Ready to exhibit" tone="emerald" />
        <StatCard icon={Clock} label="Pending review" value={pending.length} hint="Awaiting organizer" tone="amber" />
        <StatCard icon={LayoutGrid} label="Booths assigned" value={withBooth.length} hint="Active booths" tone="blue" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        {/* My booths */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">My booths</h2>
              <p className="text-xs text-slate-500">Booths allocated to your company</p>
            </div>
            <LayoutGrid size={18} className="text-indigo-500" />
          </div>

          {withBooth.length ? (
            <div className="space-y-3">
              {withBooth.map((a) => (
                <div key={a._id} className="rounded-xl border border-slate-100 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold text-slate-900">
                          Booth {a.booth.number}
                        </span>
                        <Badge status={a.booth.status} />
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {a.expo?.title} · {a.booth.hall} · {a.booth.size}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {fmtRange(a.expo?.startDate, a.expo?.endDate)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => openBoothEdit(a)}>
                        <Pencil size={13} /> Edit details
                      </Button>
                      <Link to={`/app/expos/${a.expo?._id}`}>
                        <Button size="sm" variant="ghost">
                          View expo
                        </Button>
                      </Link>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Eye size={13} /> {a.booth.views || 0} profile views
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users size={13} /> {a.booth.staff?.length || 0} staff
                    </span>
                    {a.booth.price ? (
                      <span>{fmtMoney(a.booth.price)}</span>
                    ) : (
                      <span>Free booth</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={LayoutGrid}
              title="No booth assigned yet"
              description="Once your application is approved, you can reserve a booth from the expo floor plan."
              action={
                approved.length ? (
                  <Link to={`/app/expos/${approved[0].expo?._id}`}>
                    <Button size="sm">Select a booth</Button>
                  </Link>
                ) : (
                  <Link to="/app/expos">
                    <Button size="sm">Apply to an expo</Button>
                  </Link>
                )
              }
            />
          )}
        </Card>

        {/* Profile card */}
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <Avatar name={user.company?.name || user.name} size="lg" />
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-slate-900">
                {user.company?.name || user.name}
              </h2>
              <p className="text-xs text-slate-500">{user.company?.category || "Exhibitor"}</p>
            </div>
          </div>
          <p className="mt-3 line-clamp-3 text-sm text-slate-600">
            {user.company?.description || "Add a company description so attendees can learn about your brand."}
          </p>
          {!!user.company?.products?.length && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {user.company.products.slice(0, 4).map((p) => (
                <span
                  key={p}
                  className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                >
                  {p}
                </span>
              ))}
            </div>
          )}
          <Link to="/app/profile" className="mt-4 block">
            <Button variant="outline" size="sm" className="w-full">
              <Pencil size={13} /> Edit company profile
            </Button>
          </Link>
        </Card>
      </div>

      {/* Applications */}
      <div className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">My applications</h2>
            <p className="text-sm text-slate-500">Track the status of your expo applications</p>
          </div>
          <Link to="/app/expos" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700">
            Apply to more expos
          </Link>
        </div>

        {applications.length ? (
          <div className="space-y-3">
            {applications.map((a) => (
              <Card key={a._id} className="p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{a.expo?.title}</h3>
                      <Badge status={a.status} />
                      {a.booth && <Badge tone="indigo">Booth {a.booth.number}</Badge>}
                    </div>
                    <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays size={12} /> Applied {fmtDate(a.createdAt)}
                      </span>
                      {a.expo && (
                        <span>
                          {fmtRange(a.expo.startDate, a.expo.endDate)} · {a.expo.location}
                        </span>
                      )}
                    </p>
                    {a.adminNote && (
                      <p className="mt-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
                        <span className="font-semibold">Organizer note:</span> {a.adminNote}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Link to={`/app/expos/${a.expo?._id}`}>
                      <Button size="sm" variant="outline">
                        View expo
                      </Button>
                    </Link>
                    {a.status === "pending" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        loading={busy === a._id}
                        onClick={() => withdraw(a)}
                      >
                        <X size={13} /> Withdraw
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Store}
            title="You haven't applied to any expo yet"
            description="Browse upcoming expos and submit an application to showcase your company."
            action={
              <Link to="/app/expos">
                <Button>
                  <Plus size={15} /> Browse expos
                </Button>
              </Link>
            }
          />
        )}
      </div>

      {/* Booth edit modal */}
      <Modal
        open={!!editBooth}
        onClose={() => setEditBooth(null)}
        title={`Edit booth ${editBooth?.booth?.number || ""} details`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditBooth(null)}>
              Cancel
            </Button>
            <Button loading={busy === "booth"} onClick={saveBooth}>
              Save changes
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Textarea
            label="Booth description"
            rows={3}
            placeholder="What will visitors see at your booth?"
            value={boothForm.description}
            onChange={(e) => setBoothForm({ ...boothForm, description: e.target.value })}
          />
          <Input
            label="Products showcased (comma separated)"
            placeholder="e.g. Asset tracking tags, LoRa gateways"
            value={boothForm.products}
            onChange={(e) => setBoothForm({ ...boothForm, products: e.target.value })}
          />
          <div>
            <p className="mb-1.5 text-sm font-medium text-slate-700">Booth staff</p>
            <div className="space-y-2">
              {boothForm.staff.map((s, i) => (
                <div key={i} className="flex gap-2">
                  <Input
                    placeholder="Name"
                    value={s.name}
                    onChange={(e) => {
                      const staff = [...boothForm.staff];
                      staff[i] = { ...staff[i], name: e.target.value };
                      setBoothForm({ ...boothForm, staff });
                    }}
                  />
                  <Input
                    placeholder="Role"
                    value={s.role}
                    onChange={(e) => {
                      const staff = [...boothForm.staff];
                      staff[i] = { ...staff[i], role: e.target.value };
                      setBoothForm({ ...boothForm, staff });
                    }}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setBoothForm({
                        ...boothForm,
                        staff: boothForm.staff.filter((_, idx) => idx !== i),
                      })
                    }
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              ))}
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="mt-2"
              onClick={() =>
                setBoothForm({ ...boothForm, staff: [...boothForm.staff, emptyStaff] })
              }
            >
              <Plus size={14} /> Add staff member
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
