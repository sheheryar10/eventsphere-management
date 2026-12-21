export const fmtDate = (date, opts = {}) => {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...opts,
  });
};

export const fmtDateShort = (date) => {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

export const fmtTime = (date) => {
  if (!date) return "—";
  return new Date(date).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

export const fmtDateTime = (date) => {
  if (!date) return "—";
  return `${fmtDate(date)} · ${fmtTime(date)}`;
};

export const fmtRange = (start, end) => {
  if (!start || !end) return "—";
  const s = new Date(start);
  const e = new Date(end);
  const sameMonth = s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear();
  if (sameMonth) {
    return `${s.getDate()} – ${e.getDate()} ${s.toLocaleDateString("en-GB", {
      month: "short",
      year: "numeric",
    })}`;
  }
  return `${fmtDate(s)} – ${fmtDate(e)}`;
};

export const fmtMoney = (amount) => {
  const n = Number(amount) || 0;
  return `PKR ${n.toLocaleString("en-PK")}`;
};

export const initials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

export const timeAgo = (date) => {
  if (!date) return "";
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return fmtDate(date);
};

export const statusTone = {
  published: "green",
  ongoing: "blue",
  completed: "slate",
  draft: "amber",
  cancelled: "red",
  pending: "amber",
  approved: "green",
  rejected: "red",
  available: "green",
  reserved: "amber",
  allocated: "blue",
  confirmed: "green",
  open: "amber",
  "in-progress": "blue",
  resolved: "green",
  suggestion: "indigo",
  issue: "red",
  question: "blue",
  admin: "violet",
  exhibitor: "blue",
  attendee: "slate",
};

export const coverFor = (expo = {}) => {
  if (expo.coverImage) return expo.coverImage;
  const key = `${expo.title || ""} ${expo.theme || ""}`.toLowerCase();
  if (/health|medic|hospital|pharma|wellbeing|wellness|clinic/.test(key)) return "/images/banner-health.jpg";
  if (/food|agri|farm|organic|harvest/.test(key)) return "/images/banner-food.jpg";
  if (/startup|invest|pitch|venture|entrepreneur/.test(key)) return "/images/banner-startup.jpg";
  return "/images/banner-tech.jpg";
};

export const gradientFor = (seed = "") => {
  const gradients = [
    "from-indigo-500 via-violet-500 to-fuchsia-500",
    "from-sky-500 via-blue-500 to-indigo-500",
    "from-emerald-500 via-teal-500 to-cyan-500",
    "from-amber-500 via-orange-500 to-rose-500",
    "from-rose-500 via-pink-500 to-fuchsia-500",
    "from-violet-600 via-purple-500 to-indigo-500",
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return gradients[hash % gradients.length];
};
