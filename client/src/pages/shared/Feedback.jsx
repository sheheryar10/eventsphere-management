import { useEffect, useState } from "react";
import {
  Lightbulb,
  MessageCircleQuestion,
  Send,
  TriangleAlert,
  MessageSquareReply,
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
  Modal,
  PageHeader,
  PageLoader,
  Select,
  Textarea,
  cn,
} from "../../components/ui";
import { fmtDate } from "../../utils/format";

const typeConfig = {
  suggestion: { label: "Suggestion", icon: Lightbulb },
  issue: { label: "Issue", icon: TriangleAlert },
  question: { label: "Question", icon: MessageCircleQuestion },
};

const TypeBadge = ({ type }) => {
  const cfg = typeConfig[type] || typeConfig.suggestion;
  const Icon = cfg.icon;
  return (
    <Badge status={type}>
      <Icon size={11} /> {cfg.label}
    </Badge>
  );
};

function FeedbackForm({ expos, onCreated }) {
  const { toast } = useToast();
  const [form, setForm] = useState({ type: "suggestion", subject: "", message: "", expo: "" });
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/feedback", {
        type: form.type,
        subject: form.subject,
        message: form.message,
        expo: form.expo || undefined,
      });
      toast("Thanks! Your feedback has been submitted");
      setForm({ type: "suggestion", subject: "", message: "", expo: "" });
      onCreated?.();
    } catch (err) {
      toast(getErrorMessage(err, "Could not submit feedback"), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-6">
      <div className="flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <Send size={17} />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-900">Share your feedback</h2>
          <p className="text-xs text-slate-500">Suggestions, questions or issues — we're listening.</p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2">
        {Object.entries(typeConfig).map(([key, cfg]) => {
          const Icon = cfg.icon;
          const active = form.type === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setForm({ ...form, type: key })}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-semibold transition",
                active
                  ? "border-indigo-500 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/15"
                  : "border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
              )}
            >
              <Icon size={16} />
              {cfg.label}
            </button>
          );
        })}
      </div>

      <form onSubmit={submit} className="mt-4 space-y-4">
        <Select
          label="Related expo (optional)"
          value={form.expo}
          onChange={(e) => setForm({ ...form, expo: e.target.value })}
        >
          <option value="">General — not about a specific expo</option>
          {expos.map((e) => (
            <option key={e._id} value={e._id}>
              {e.title}
            </option>
          ))}
        </Select>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Subject <span className="text-rose-500">*</span>
          </label>
          <input
            required
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            placeholder="Short summary of your feedback"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <Textarea
          label="Message"
          required
          rows={5}
          placeholder="Tell us more…"
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
        />
        <Button type="submit" className="w-full" loading={saving}>
          <Send size={15} /> Submit feedback
        </Button>
      </form>
    </Card>
  );
}

function FeedbackItem({ item, admin, onRespond }) {
  return (
    <Card className="p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <TypeBadge type={item.type} />
            <Badge status={item.status} />
            {item.expo?.title && (
              <span className="text-[11px] font-medium text-slate-500">{item.expo.title}</span>
            )}
          </div>
          <h3 className="mt-2 text-sm font-semibold text-slate-900">{item.subject}</h3>
          <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{item.message}</p>
          {item.adminReply && (
            <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
                Organizer response
              </p>
              <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{item.adminReply}</p>
            </div>
          )}
          <p className="mt-2 text-[11px] text-slate-400">
            {admin && item.user ? `${item.user.name} (${item.user.email}) · ` : ""}
            {fmtDate(item.createdAt)}
          </p>
        </div>
        {admin && (
          <Button size="sm" variant="outline" onClick={() => onRespond(item)}>
            <MessageSquareReply size={14} /> Respond
          </Button>
        )}
      </div>
    </Card>
  );
}

export default function Feedback() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user.role === "admin";

  const [items, setItems] = useState([]);
  const [expos, setExpos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [respondItem, setRespondItem] = useState(null);
  const [response, setResponse] = useState({ status: "in-progress", reply: "" });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const { data } = await api.get("/feedback");
      setItems(data);
      if (!isAdmin) {
        const { data: expoList } = await api.get("/expos");
        setExpos(expoList);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useRefresh(load, ["feedback", "expos", "users"]);

  const openRespond = (item) => {
    setRespondItem(item);
    setResponse({
      status: item.status === "open" ? "in-progress" : item.status,
      reply: item.adminReply || "",
    });
  };

  const submitResponse = async () => {
    setSaving(true);
    try {
      await api.put(`/feedback/${respondItem._id}`, {
        status: response.status,
        adminReply: response.reply,
      });
      toast("Feedback updated");
      setRespondItem(null);
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not update feedback"), "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoader label="Loading feedback…" />;

  const filtered = filter === "all" ? items : items.filter((i) => i.status === filter);
  const openCount = items.filter((i) => i.status === "open").length;

  if (!isAdmin) {
    return (
      <div className="animate-fade-in">
        <PageHeader
          title="Feedback & support"
          subtitle="Have a suggestion or ran into an issue? Let the EventSphere team know."
        />
        <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
          <FeedbackForm expos={expos} onCreated={load} />
          <div>
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              My submissions {items.length > 0 && <span className="text-slate-400">({items.length})</span>}
            </h2>
            {items.length ? (
              <div className="space-y-3">
                {items.map((item) => (
                  <FeedbackItem key={item._id} item={item} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={MessageCircleQuestion}
                title="No feedback submitted yet"
                description="Use the form to share a suggestion, ask a question or report an issue."
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Feedback & support"
        subtitle={`${items.length} submissions · ${openCount} open`}
        actions={
          <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="w-44">
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="in-progress">In progress</option>
            <option value="resolved">Resolved</option>
          </Select>
        }
      />

      {filtered.length ? (
        <div className="space-y-3">
          {filtered.map((item) => (
            <FeedbackItem key={item._id} item={item} admin onRespond={openRespond} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={MessageCircleQuestion}
          title="No feedback to show"
          description="Feedback submitted by attendees and exhibitors will appear here."
        />
      )}

      <Modal
        open={!!respondItem}
        onClose={() => setRespondItem(null)}
        title={`Respond — ${respondItem?.subject || ""}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRespondItem(null)}>
              Cancel
            </Button>
            <Button loading={saving} onClick={submitResponse}>
              Save response
            </Button>
          </>
        }
      >
        {respondItem && (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-3 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                From {respondItem.user?.name} ({respondItem.user?.email})
              </p>
              <p className="mt-1 whitespace-pre-line text-slate-700">{respondItem.message}</p>
            </div>
            <Select
              label="Status"
              value={response.status}
              onChange={(e) => setResponse({ ...response, status: e.target.value })}
            >
              <option value="open">Open</option>
              <option value="in-progress">In progress</option>
              <option value="resolved">Resolved</option>
            </Select>
            <Textarea
              label="Reply to user"
              rows={3}
              placeholder="Write a helpful response…"
              value={response.reply}
              onChange={(e) => setResponse({ ...response, reply: e.target.value })}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
