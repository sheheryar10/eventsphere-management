import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarRange, Search, SlidersHorizontal, Store } from "lucide-react";
import api from "../../api/client";
import ExpoCard from "../../components/ExpoCard";
import { Button, EmptyState, Input, PageHeader, PageLoader, Select } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import useRefresh from "../../hooks/useRefresh";

export default function BrowseExpos() {
  const { user } = useAuth();
  const [expos, setExpos] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  const load = async () => {
    try {
      const { data } = await api.get("/expos");
      setExpos(data);
      if (user.role === "exhibitor") {
        const { data: apps } = await api.get("/applications");
        setApplications(apps);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useRefresh(load, ["expos", "applications"]);

  const appStatusByExpo = useMemo(() => {
    const map = {};
    for (const a of applications) {
      if (a.expo?._id) map[a.expo._id] = a.status;
    }
    return map;
  }, [applications]);

  const filtered = expos.filter((e) => {
    const matchesStatus = status === "all" ? true : e.status === status;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      e.title.toLowerCase().includes(q) ||
      (e.theme || "").toLowerCase().includes(q) ||
      (e.location || "").toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={user.role === "exhibitor" ? "Find your next expo" : "Discover expos"}
        subtitle={
          user.role === "exhibitor"
            ? "Browse upcoming expos and apply to exhibit your company."
            : "Explore upcoming events and register to attend."
        }
        actions={
          user.role === "exhibitor" ? (
            <Link to="/app">
              <Button variant="outline" size="sm">
                My applications
              </Button>
            </Link>
          ) : (
            <Link to="/app/schedule">
              <Button variant="outline" size="sm">
                My schedule
              </Button>
            </Link>
          )
        }
      />

      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end">
        <div className="relative flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-[38px] text-slate-400"
          />
          <Input
            label="Search expos"
            placeholder="Search by title, theme or city…"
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
          <option value="published">Published</option>
          <option value="ongoing">Ongoing</option>
          <option value="completed">Completed</option>
        </Select>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setSearch("");
            setStatus("all");
          }}
          className="sm:mb-0.5"
        >
          <SlidersHorizontal size={14} /> Reset
        </Button>
      </div>

      {loading ? (
        <PageLoader label="Loading expos…" />
      ) : filtered.length ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((expo) => (
            <ExpoCard
              key={expo._id}
              expo={expo}
              to={`/app/expos/${expo._id}`}
              applicationStatus={appStatusByExpo[expo._id]}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Store}
          title="No expos found"
          description={
            search || status !== "all"
              ? "Try changing your search or filters."
              : "There are no published expos yet. Check back soon."
          }
          action={
            (search || status !== "all") && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setStatus("all");
                }}
              >
                Clear filters
              </Button>
            )
          }
        />
      )}

      <p className="mt-6 flex items-center gap-1.5 text-xs text-slate-400">
        <CalendarRange size={13} /> All published and ongoing expos are listed here.
      </p>
    </div>
  );
}
