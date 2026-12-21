import { Link } from "react-router-dom";
import { CalendarDays, MapPin, Users, Presentation, ArrowRight } from "lucide-react";
import { Badge, Card } from "./ui";
import { coverFor, fmtRange, gradientFor } from "../utils/format";

export default function ExpoCard({ expo, to, action, applicationStatus }) {
  const cover = coverFor(expo);
  return (
    <Card hover className="group flex h-full flex-col overflow-hidden">
      <div className={`relative h-40 shrink-0 overflow-hidden bg-gradient-to-br ${gradientFor(expo.title)}`}>
        <img
          src={cover}
          alt={expo.title}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
          className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-900/15" />
        <div className="absolute inset-0 opacity-25 [background-image:radial-gradient(circle_at_20%_20%,white_0,transparent_40%),radial-gradient(circle_at_80%_60%,white_0,transparent_35%)]" />
        <div className="relative flex h-full flex-col justify-between p-4">
          <div className="flex items-start justify-between gap-2">
            <span className="line-clamp-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white backdrop-blur">
              {expo.theme || "Expo"}
            </span>
            <div className="flex shrink-0 gap-1.5">
              {applicationStatus && (
                <Badge status={applicationStatus} className="bg-white/90 capitalize">
                  {applicationStatus}
                </Badge>
              )}
              <Badge status={expo.status} className="bg-white/90 capitalize">
                {expo.status}
              </Badge>
            </div>
          </div>
          <h3 className="line-clamp-2 text-lg font-bold leading-snug text-white drop-shadow-md">
            {expo.title}
          </h3>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="space-y-2 text-sm text-slate-600">
          <p className="flex items-center gap-2">
            <CalendarDays size={15} className="shrink-0 text-indigo-500" />
            {fmtRange(expo.startDate, expo.endDate)}
          </p>
          <p className="flex items-center gap-2">
            <MapPin size={15} className="shrink-0 text-indigo-500" />
            <span className="line-clamp-1">{expo.location}</span>
          </p>
        </div>

        <div className="mt-4 flex items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Users size={13} /> {expo.stats?.exhibitors ?? 0} {(expo.stats?.exhibitors ?? 0) === 1 ? "exhibitor" : "exhibitors"}
          </span>
          <span className="inline-flex items-center gap-1">
            <Presentation size={13} /> {expo.stats?.sessions ?? 0} {(expo.stats?.sessions ?? 0) === 1 ? "session" : "sessions"}
          </span>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          {action || (
            <Link
              to={to}
              className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 transition hover:gap-2 hover:text-indigo-700"
            >
              View details <ArrowRight size={15} />
            </Link>
          )}
        </div>
      </div>
    </Card>
  );
}
