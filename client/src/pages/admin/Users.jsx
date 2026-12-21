import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Ban,
  MailCheck,
  MessageSquare,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import api, { getErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import useRefresh from "../../hooks/useRefresh";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  PageLoader,
  Select,
} from "../../components/ui";
import { fmtDate, timeAgo } from "../../utils/format";

export default function AdminUsers() {
  const { toast } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  const [busy, setBusy] = useState("");

  const load = async () => {
    try {
      const { data } = await api.get("/users");
      setUsers(Array.isArray(data) ? data : data.items || []);
    } catch (err) {
      toast(getErrorMessage(err, "Could not load users"), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useRefresh(load, ["users"]);

  const counts = useMemo(
    () => ({
      all: users.length,
      admin: users.filter((u) => u.role === "admin").length,
      exhibitor: users.filter((u) => u.role === "exhibitor").length,
      attendee: users.filter((u) => u.role === "attendee").length,
      verified: users.filter((u) => u.isVerified).length,
      unverified: users.filter((u) => !u.isVerified).length,
      blocked: users.filter((u) => u.isBlocked).length,
    }),
    [users]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchesRole = role === "all" || u.role === role;
      const matchesStatus =
        status === "all" ||
        (status === "verified" && u.isVerified && !u.isBlocked) ||
        (status === "unverified" && !u.isVerified) ||
        (status === "blocked" && u.isBlocked);
      const matchesSearch =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.company?.name || "").toLowerCase().includes(q);
      return matchesRole && matchesStatus && matchesSearch;
    });
  }, [users, search, role, status]);

  /* ------------------------------------------------------------- actions */
  const setBlocked = async (u) => {
    const next = !u.isBlocked;
    const ok = window.confirm(
      next
        ? `Block ${u.name}? They will be signed out and cannot log in until unblocked.`
        : `Unblock ${u.name}? They will be able to log in again.`
    );
    if (!ok) return;
    setBusy(`${u._id}:block`);
    try {
      await api.patch(`/users/${u._id}/block`, { blocked: next });
      toast(next ? `${u.name} has been blocked` : `${u.name} has been unblocked`);
      await load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not update this account"), "error");
    } finally {
      setBusy("");
    }
  };

  const verifyUser = async (u) => {
    const ok = window.confirm(
      `Manually verify ${u.email}?\n\nOnly do this if you have confirmed the person owns this email address. They will be able to log in immediately.`
    );
    if (!ok) return;
    setBusy(`${u._id}:verify`);
    try {
      await api.patch(`/users/${u._id}/verify`);
      toast(`${u.name} is now verified`);
      await load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not verify this user"), "error");
    } finally {
      setBusy("");
    }
  };

  const resendVerification = async (u) => {
    setBusy(`${u._id}:resend`);
    try {
      const { data } = await api.post("/auth/resend-verification", { email: u.email });
      toast(data.message || `Verification email sent to ${u.email}`, "info");
    } catch (err) {
      toast(getErrorMessage(err, "Could not resend the verification email"), "error");
    } finally {
      setBusy("");
    }
  };

  const deleteUser = async (u) => {
    const ok = window.confirm(
      `Delete ${u.name} (${u.email})?\n\nAll of their registrations, bookmarks, booths, applications and messages will be removed. This cannot be undone.`
    );
    if (!ok) return;
    setBusy(`${u._id}:delete`);
    try {
      await api.delete(`/users/${u._id}`);
      toast(`${u.name} has been deleted`);
      await load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not delete this user"), "error");
    } finally {
      setBusy("");
    }
  };

  if (loading) return <PageLoader label="Loading users…" />;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Platform users"
        subtitle="Organizers, exhibitors and attendees registered on EventSphere."
      />

      {/* Account overview */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total accounts", value: counts.all, tone: "text-slate-900" },
          { label: "Email verified", value: counts.verified, tone: "text-emerald-600" },
          { label: "Awaiting verification", value: counts.unverified, tone: "text-amber-600" },
          { label: "Blocked", value: counts.blocked, tone: "text-rose-600" },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <p className={`text-2xl font-bold ${s.tone}`}>{s.value}</p>
            <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-500">
              {s.label}
            </p>
          </Card>
        ))}
      </div>

      <div className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[1fr_190px_190px]">
        <div className="relative">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-[38px] text-slate-400"
          />
          <Input
            label="Search users"
            placeholder="Name, email or company…"
            className="[&_input]:pl-10"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="all">All roles ({counts.all})</option>
          <option value="admin">Organizers ({counts.admin})</option>
          <option value="exhibitor">Exhibitors ({counts.exhibitor})</option>
          <option value="attendee">Attendees ({counts.attendee})</option>
        </Select>
        <Select label="Account status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="verified">Verified ({counts.verified - (users.filter((u) => u.isVerified && u.isBlocked).length)})</option>
          <option value="unverified">Unverified ({counts.unverified})</option>
          <option value="blocked">Blocked ({counts.blocked})</option>
        </Select>
      </div>

      {filtered.length ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">User</th>
                  <th className="px-5 py-3 font-semibold">Role</th>
                  <th className="px-5 py-3 font-semibold">Account status</th>
                  <th className="px-5 py-3 font-semibold">Company</th>
                  <th className="px-5 py-3 font-semibold">Joined</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((u) => {
                  const isAdminRole = u.role === "admin";
                  const blockedBusy = busy === `${u._id}:block`;
                  return (
                    <tr key={u._id} className="align-top transition hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <Avatar name={u.name} src={u.company?.logoUrl || undefined} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900">{u.name}</p>
                            <p className="truncate text-xs text-slate-500">{u.email}</p>
                            {u.phone && <p className="text-[11px] text-slate-400">{u.phone}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge status={u.role} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          {u.isVerified ? (
                            <Badge tone="green">Verified</Badge>
                          ) : (
                            <Badge tone="amber">Unverified</Badge>
                          )}
                          {u.isBlocked && <Badge tone="red">Blocked</Badge>}
                        </div>
                        <p className="mt-1 text-[10px] text-slate-400">
                          {u.isBlocked
                            ? "Cannot log in"
                            : u.lastLoginAt
                              ? `Last login ${timeAgo(u.lastLoginAt)}`
                              : u.isVerified
                                ? "Has not logged in yet"
                                : "Waiting for email verification"}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        {u.company?.name ? (
                          <div>
                            <p className="text-slate-800">{u.company.name}</p>
                            <p className="text-[11px] text-slate-500">{u.company.category}</p>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">{fmtDate(u.createdAt)}</td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          <Link to={`/app/messages?to=${u._id}`} title="Message user">
                            <Button size="sm" variant="ghost">
                              <MessageSquare size={14} />
                            </Button>
                          </Link>

                          {!u.isVerified && (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Resend verification email"
                                loading={busy === `${u._id}:resend`}
                                disabled={!!busy && busy !== `${u._id}:resend`}
                                onClick={() => resendVerification(u)}
                              >
                                <MailCheck size={14} />
                              </Button>
                              <Button
                                size="sm"
                                variant="soft"
                                title="Manually verify account"
                                loading={busy === `${u._id}:verify`}
                                disabled={!!busy && busy !== `${u._id}:verify`}
                                onClick={() => verifyUser(u)}
                              >
                                <UserCheck size={14} /> Verify
                              </Button>
                            </>
                          )}

                          {!isAdminRole && (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                title={u.isBlocked ? "Unblock account" : "Block account"}
                                className={u.isBlocked ? "text-emerald-600 hover:bg-emerald-50" : "text-amber-600 hover:bg-amber-50"}
                                loading={blockedBusy}
                                disabled={!!busy && !blockedBusy}
                                onClick={() => setBlocked(u)}
                              >
                                {u.isBlocked ? <ShieldCheck size={14} /> : <Ban size={14} />}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Delete user"
                                className="text-rose-600 hover:bg-rose-50"
                                loading={busy === `${u._id}:delete`}
                                disabled={!!busy && busy !== `${u._id}:delete`}
                                onClick={() => deleteUser(u)}
                              >
                                <Trash2 size={14} />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <EmptyState
          icon={Users}
          title="No users found"
          description="Try a different search, role or account status filter."
        />
      )}
    </div>
  );
}
