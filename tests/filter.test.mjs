import { test } from "node:test";
import assert from "node:assert/strict";
import { filterJobs, cityCounts, postedLabel } from "../site/filter.js";

const jobs = [
  { title: "Data Analyst", company: "Acme Labs", city: "Pune" },
  { title: "Frontend Developer", company: "Quanta AI", city: "Bengaluru" },
  { title: "Analyst Intern", company: "Kite Finance", city: "Pune" },
];

test("no filters returns everything", () => assert.equal(filterJobs(jobs).length, 3));
test("city is case-insensitive", () => assert.equal(filterJobs(jobs, { city: "pune" }).length, 2));
test("query matches title or company, all words", () => {
  assert.equal(filterJobs(jobs, { q: "ANALYST" }).length, 2);
  assert.equal(filterJobs(jobs, { q: "quanta" }).length, 1);
  assert.equal(filterJobs(jobs, { q: "analyst kite" }).length, 1);
});
test("city and query combine", () => assert.deepEqual(filterJobs(jobs, { city: "Pune", q: "intern" }).map((j) => j.company), ["Kite Finance"]));
test("cityCounts is sorted with counts", () => assert.deepEqual(cityCounts(jobs), [{ city: "Bengaluru", count: 1 }, { city: "Pune", count: 2 }]));
test("postedLabel", () => {
  const now = new Date(2026, 10, 30);
  assert.equal(postedLabel("2026-11-30", now), "Today");
  assert.equal(postedLabel("2026-11-29", now), "Yesterday");
  assert.equal(postedLabel("2026-11-20", now), "10 days ago");
  assert.equal(postedLabel("bad", now), "");
});
