import { filterJobs, cityCounts, postedLabel } from "./filter.js";

const $ = (id) => document.getElementById(id);
const els = { q: $("q"), city: $("city"), list: $("list"), count: $("count"), empty: $("empty"), error: $("error"), clear: $("clear") };
let jobs = [];

function readUrl() {
  const p = new URLSearchParams(location.search);
  return { q: p.get("q") || "", city: p.get("city") || "" };
}

function writeUrl({ q, city }) {
  const p = new URLSearchParams();
  if (city) p.set("city", city);
  if (q) p.set("q", q);
  const qs = p.toString();
  history.replaceState(null, "", qs ? `?${qs}` : location.pathname);
}

function card(j) {
  const li = document.createElement("li");
  li.className = "card";
  li.innerHTML = `
    <div class="card-top">
      <h2 class="title"></h2>
      <span class="posted"></span>
    </div>
    <p class="company"></p>
    <div class="tags"><span class="tag city"></span><span class="tag exp"></span></div>
    <a class="apply" target="_blank" rel="noopener noreferrer">Apply <span aria-hidden="true">→</span></a>`;
  // textContent everywhere: job data is never parsed as HTML.
  li.querySelector(".title").textContent = j.title;
  li.querySelector(".company").textContent = j.company;
  li.querySelector(".city").textContent = j.city;
  li.querySelector(".exp").textContent = j.experience;
  const posted = li.querySelector(".posted");
  posted.textContent = postedLabel(j.posted_on);
  posted.title = j.posted_on;
  const a = li.querySelector(".apply");
  a.href = /^https?:\/\//.test(j.url) ? j.url : "#";
  a.setAttribute("aria-label", `Apply: ${j.title} at ${j.company} (opens in new tab)`);
  return li;
}

function render() {
  const state = { q: els.q.value, city: els.city.value };
  const shown = filterJobs(jobs, state);
  els.list.replaceChildren(...shown.map(card));
  els.count.textContent = `${shown.length} fresher ${shown.length === 1 ? "job" : "jobs"}${state.city ? ` in ${state.city}` : ""}`;
  els.empty.hidden = shown.length > 0;
  els.clear.hidden = !(state.q || state.city);
  writeUrl(state);
}

let timer;
els.q.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(render, 150); });
els.city.addEventListener("change", render);
document.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); clearTimeout(timer); render(); els.q.blur(); });
els.clear.addEventListener("click", () => { els.q.value = ""; els.city.value = ""; render(); els.q.focus(); });

async function init() {
  try {
    const res = await fetch("feed.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    jobs = await res.json();
  } catch (err) {
    console.error("Could not load feed.json", err);
    els.error.hidden = false;
    els.count.textContent = "";
    return;
  }
  for (const { city, count } of cityCounts(jobs)) {
    els.city.add(new Option(`${city} (${count})`, city));
  }
  const s = readUrl();
  els.q.value = s.q;
  if ([...els.city.options].some((o) => o.value === s.city)) els.city.value = s.city;
  render();
}

init();
