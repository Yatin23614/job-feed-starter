import { filterJobs, cityCounts, postedLabel, normalize } from "./filter.js";

const $ = (id) => document.getElementById(id);
const els = {
  q: $("q"), city: $("city"), list: $("list"), count: $("count"), clear: $("clear"),
  empty: $("empty"), emptyText: $("empty-text"), emptyReset: $("empty-reset"), error: $("error"),
};
let jobs = [];

function readUrl() {
  const p = new URLSearchParams(location.search);
  return { q: p.get("q") || "", city: p.get("city") || "" };
}

function writeUrl({ q, city }) {
  const p = new URLSearchParams();
  if (city) p.set("city", city);
  if (q.trim()) p.set("q", q.trim());
  const qs = p.toString();
  history.replaceState(null, "", qs ? `?${qs}` : location.pathname);
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Text with every search word wrapped in <mark>, built from text nodes (never innerHTML). */
function highlighted(text, words) {
  const frag = document.createDocumentFragment();
  if (!words.length) { frag.append(text); return frag; }
  const re = new RegExp(`(${words.map(escapeRe).join("|")})`, "gi");
  for (const part of text.split(re)) {
    if (!part) continue;
    if (words.includes(part.toLowerCase())) {
      const m = document.createElement("mark");
      m.textContent = part;
      frag.append(m);
    } else frag.append(part);
  }
  return frag;
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function entry(j, words) {
  const li = el("li", "entry");
  const h = el("h2");
  h.append(highlighted(j.title, words));
  const who = el("p", "who");
  who.append(highlighted(j.company, words), `, ${j.city}`);
  const foot = el("div", "foot");
  const when = el("time", "when", postedLabel(j.posted_on));
  when.dateTime = j.posted_on;
  const a = el("a", "apply", "Apply");
  a.href = /^https?:\/\//.test(j.url) ? j.url : "#";
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.setAttribute("aria-label", `Apply for ${j.title} at ${j.company} (opens the company site)`);
  foot.append(el("span", "exp", j.experience), when, a);
  li.append(h, who, foot);
  return li;
}

function render() {
  const state = { q: els.q.value, city: els.city.value };
  const words = [...new Set(normalize(state.q).split(" ").filter(Boolean))];
  const shown = filterJobs(jobs, state);
  els.list.replaceChildren(...shown.map((j) => entry(j, words)));

  const n = shown.length;
  els.count.textContent = n
    ? `${n} ${n === 1 ? "opening" : "openings"} for 0–1 years of experience`
    : "No openings";
  els.clear.hidden = !(state.q || state.city) || n === 0;
  els.empty.hidden = n > 0;
  if (!n) {
    const where = state.city ? ` in ${els.city.selectedOptions[0].text}` : "";
    const what = state.q.trim() ? ` match “${state.q.trim()}”` : "";
    els.emptyText.textContent = `No fresher jobs${where}${what}. Try a shorter word, or switch to all cities.`;
  }
  writeUrl(state);
}

function reset() {
  els.q.value = "";
  els.city.value = "";
  render();
  els.city.focus();
}

let timer;
els.q.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(render, 150); });
els.city.addEventListener("change", render);
document.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); clearTimeout(timer); render(); els.q.blur(); });
els.clear.addEventListener("click", reset);
els.emptyReset.addEventListener("click", reset);

async function init() {
  try {
    const res = await fetch("feed.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    jobs = await res.json();
  } catch (err) {
    console.error("Could not load feed.json", err);
    els.count.textContent = "";
    els.error.hidden = false;
    return;
  }
  // Option text completes the sentence "Fresher jobs in …", so Remote reads as "remote roles".
  const label = (city) => (city === "Remote" ? "remote roles" : city);
  for (const { city } of cityCounts(jobs)) els.city.add(new Option(label(city), city));
  const s = readUrl();
  els.q.value = s.q;
  if ([...els.city.options].some((o) => o.value === s.city)) els.city.value = s.city;
  render();
}

init();
