const pad = (n) => String(n).padStart(2, "0");

const toIcsDate = (value) => {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
};

const escapeIcs = (text = "") =>
  String(text)
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");

/**
 * Build an RFC-5545 iCalendar string for one or more events.
 * Event shape: { id, title, description, location, startTime, endTime }
 */
export function buildIcs(events = []) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//EventSphere//Expo Management//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  const stamp = toIcsDate(new Date());

  events.forEach((ev, idx) => {
    const start = toIcsDate(ev.startTime);
    const end = toIcsDate(ev.endTime);
    if (!start || !end) return;
    lines.push(
      "BEGIN:VEVENT",
      `UID:eventsphere-${ev.id || idx}-${start}@eventsphere`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${escapeIcs(ev.title || "Session")}`,
      `DESCRIPTION:${escapeIcs(ev.description || "")}`,
      `LOCATION:${escapeIcs(ev.location || "")}`,
      "BEGIN:VALARM",
      "TRIGGER:-PT30M",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeIcs(ev.title || "Session")} starts in 30 minutes`,
      "END:VALARM",
      "END:VEVENT"
    );
  });

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

/** Trigger a browser download of the generated .ics file. */
export function downloadIcs(filename, events) {
  const content = buildIcs(events);
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Convert a booked session + its expo into an iCalendar event object. */
export function sessionToCalendarEvent(session, expo) {
  const description = [
    session.speaker ? `Speaker: ${session.speaker}` : "",
    expo?.title ? `Expo: ${expo.title}` : "",
    session.description || "",
  ]
    .filter(Boolean)
    .join("\n");
  const location = [session.location, expo?.location].filter(Boolean).join(", ");
  return {
    id: session._id,
    title: session.title,
    description,
    location,
    startTime: session.startTime,
    endTime: session.endTime,
  };
}

export const safeFileName = (text = "eventsphere") =>
  String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "eventsphere";
