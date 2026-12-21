import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Search, Store } from "lucide-react";
import api from "../../api/client";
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

export default function Exhibitors() {
  const [exhibitors, setExhibitors] = useState([]);
  const [expos, setExpos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [expoId, setExpoId] = useState("");
  const [category, setCategory] = useState("all");

  const load = async () => {
    try {
      const params = new URLSearchParams();
      if (expoId) params.set("expo", expoId);
      if (search.trim()) params.set("search", search.trim());
      const [{ data: list }, { data: expoList }] = await Promise.all([
        api.get(`/exhibitors?${params.toString()}`),
        api.get("/expos"),
      ]);
      setExhibitors(list);
      setExpos(expoList.filter((e) => ["published", "ongoing"].includes(e.status)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expoId]);

  useRefresh(load, ["applications", "expos"]);

  const categories = useMemo(
    () => [...new Set(exhibitors.map((e) => e.company?.category).filter(Boolean))].sort(),
    [exhibitors]
  );

  const filtered = exhibitors.filter((e) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (e.company?.name || e.name || "").toLowerCase().includes(q) ||
      (e.company?.description || "").toLowerCase().includes(q) ||
      (e.company?.products || []).some((p) => p.toLowerCase().includes(q));
    const matchesCategory = category === "all" || e.company?.category === category;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Exhibitor directory"
        subtitle="Discover brands, products and services — and connect with them directly."
      />

      <div className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[1fr_220px_180px]">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-[38px] text-slate-400" />
          <Input
            label="Search exhibitors"
            placeholder="Company, product or keyword…"
            className="[&_input]:pl-10"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select label="Expo" value={expoId} onChange={(e) => setExpoId(e.target.value)}>
          <option value="">All expos</option>
          {expos.map((e) => (
            <option key={e._id} value={e._id}>
              {e.title}
            </option>
          ))}
        </Select>
        <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
      </div>

      {loading ? (
        <PageLoader label="Loading exhibitors…" />
      ) : filtered.length ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((e) => (
            <Card key={e._id} hover className="flex h-full flex-col p-5">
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
              <p className="mt-3 line-clamp-2 flex-1 text-sm leading-relaxed text-slate-600">
                {e.company?.description || "This exhibitor has not added a description yet."}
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
                className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 transition hover:gap-2 hover:text-indigo-700"
              >
                View profile <ArrowRight size={14} />
              </Link>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Store}
          title="No exhibitors found"
          description="Try a different search, category or expo."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch("");
                setCategory("all");
                setExpoId("");
              }}
            >
              Clear filters
            </Button>
          }
        />
      )}
    </div>
  );
}
