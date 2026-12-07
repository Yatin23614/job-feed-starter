// Pure filtering helpers — no DOM, so they can be unit-tested with `node --test`.

export function normalize(s) {
  return String(s ?? "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** Jobs matching a city (exact, case-insensitive) and a query (every word must appear in title or company). */
export function filterJobs(jobs, { city = "", q = "" } = {}) {
  const wantCity = normalize(city);
  const words = normalize(q).split(" ").filter(Boolean);
  return jobs.filter((j) => {
    if (wantCity && normalize(j.city) !== wantCity) return false;
    const hay = normalize(`${j.title} ${j.company}`);
    return words.every((w) => hay.includes(w));
  });
}

/** Sorted unique cities with counts, e.g. [{ city: "Pune", count: 12 }]. */
export function cityCounts(jobs) {
  const m = new Map();
  for (const j of jobs) m.set(j.city, (m.get(j.city) || 0) + 1);
  return [...m].map(([city, count]) => ({ city, count })).sort((a, b) => a.city.localeCompare(b.city));
}

/** "Today", "Yesterday", "5 days ago", or a short date for older posts. */
export function postedLabel(isoDate, now = new Date()) {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((today - d) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
