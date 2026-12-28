// Run: node test.js
const assert = require("assert"), P = require("./program.js"), E = require("./engine.js"), seed = { incdb: { date: "2026-10-01", sets: [{ w: 11.34, r: 12 }] }, csrow: { date: "2026-10-01", sets: [{ w: 9.07, r: 12 }] }, curl: { date: "2026-10-01", sets: [{ w: 6.8, r: 12 }] }, latdb: { date: "2026-10-01", sets: [{ w: 4.54, r: 15 }] }, legp: { date: "2026-10-01", sets: [{ w: 70, r: 12 }] }, legc: { date: "2026-10-01", sets: [{ w: 20, r: 12 }] } }; // invented values
const T = "2026-12-28", p = (date, ...s) => ({ date, sets: s.map(([w, r, feel]) => ({ w, r, feel })) });
for (const [id, e] of Object.entries(P.EX)) { assert(e.lo >= 8, id); for (const r of e.r) assert(P.REFS[r], id + r); for (const a of e.alt) assert(P.EX[a], id + a); }
for (const d of Object.values(P.DAYS)) for (const [id] of d) assert(P.EX[id]);
assert.equal(E.suggest("legp", p("2026-10-20", [80, 12]), T).w, 62.5);           // 69 days off -> 80%
assert.equal(E.suggest("legp", p("2026-12-25", [80, 15], [80, 15]), T).w, 85);   // target met -> add weight
assert.equal(E.suggest("legp", p("2026-12-25", [80, 15, "hard"]), T).w, 80);     // near limit -> hold
assert.equal(E.suggest("legp", p("2026-12-25", [80, 6, "hard"]), T).w, 75);      // missed -> reduce
assert.equal(E.suggest("lat", p("2026-12-25", [5, 20]), T).w, 5);                // 50% weight jump -> more reps first
assert.equal(E.suggest("lat", p("2026-12-25", [5, 24]), T).w, 7.5);
const A = (d, ...s) => E.suggest("apull", p(d, ...s), T).w; // assisted machine works the other way round
assert.equal(A("2026-12-25", [40, 12], [40, 12]), 35); assert.equal(A("2026-12-25", [40, 6, "hard"]), 45); assert.equal(A("2026-12-25", [45, 12], [40, 9]), 40);
assert.equal(A("2026-12-01", [40, 10]), 45); assert.equal(A("2026-10-01", [40, 10]), 50); assert.equal(E.stepW(P.EX.apull, 5, 1), 5);
const done = t => (date, type) => ({ date, type, status: "done", items: [] });
const hist = [done()("2026-12-26", "A"), done()("2026-12-24", "B")];
for (const type of ["A", "B"]) for (const lim of [60, 75, 90]) for (const h of [[], hist]) {
  const d = E.buildDay(type, lim, h, seed, T), n = d.items.reduce((t, i) => t + i.sets.length, 0);
  console.log(type, lim, h.length ? "normal" : "first weeks", E.minutes(d.items) + " min", n + " sets", d.items.length + " exercises");
  assert(E.minutes(d.items) <= lim + 5); for (const i of d.items) for (const s of i.sets) assert(s.r >= 8);
}
const d = E.buildDay("A", 75, hist, seed, T).items;
let r = E.applyChanges(d, { swap: [{ from: "legp", to: "deadlift" }], lighter: 1.5, sets: [{ id: "lat", n: 9 }] }, hist, seed, T); assert.equal(r.log.length, 0);
r = E.applyChanges(d, { swap: [{ from: "legp", to: "constructor" }, { from: "legp", to: "legext" }], lighter: .8 }, hist, seed, T); assert.equal(r.log.length, 2);
assert.equal(E.nextType(hist), "B"); assert.equal(E.weekStart("2026-12-28"), E.weekStart("2027-01-03")); assert.notEqual(E.weekStart("2026-12-27"), E.weekStart("2026-12-28"));
for (const i of E.buildDay("A", 75, [], seed, T).items.concat(E.buildDay("B", 90, [], seed, T).items)) console.log(P.EX[i.id].n, E.fmtW(P.EX[i.id], i.sets[0].w), i.sets[0].r, i.why);
for (const id of ["incdb", "csrow", "curl", "latdb"]) assert(seed[id].sets.every(s => s.w < 16), id); // weight per hand
assert.equal(E.fmtW(P.EX.incdb, E.suggest("incdb", seed.incdb, T).w), "20lb each");
const ap = E.applyChanges(d, { swap: [{ from: "latpd", to: "apull" }] }, hist, { ...seed, apull: p("2026-12-26", [40, 10]) }, T);
assert.equal(ap.items[0].sets[0].w, 40); assert.equal(E.applyChanges(ap.items, { lighter: .8 }, hist, seed, T).items[0].sets[0].w, 45);
const app1 = { date: T, type: "A", status: "done", items: [{ id: "legc", sets: [{ w: 30, r: 12, feel: "ok", done: true }, { w: 30, r: 12, feel: "hard", done: true }] }] };
assert.equal(E.suggest("legc", E.lastPerf("legc", [app1], seed), "2027-01-01").w, 30); // app records come before imported ones
// Program
const pl = E.normPlan(null, T), S = (date, type, z, items, ready) => ({ date, type, z, status: "done", items, ready }), it = (id, w, r, feel, n = 2) => ({ id, sets: Array.from({ length: n }, () => ({ w, r, feel, done: true })) });
console.log("Weekly sets", E.planSets(pl.days)); assert(E.planSets(pl.days).Hamstrings >= 9 && E.planSets(pl.days).Abs >= 6);
assert.equal(E.normPlan({ days: { A: [{ id: "x", n: 3 }], B: null } }, T).days.A.length, P.DAYS.A.length);
const first = S(T, "A", undefined, [it("latpd", 40, 10, "ok")]);
assert.equal(E.zoneFor("B", [first]), "l"); assert.equal(E.zoneFor("A", [first]), "l"); assert.equal(E.zoneFor("B", [S(T, "B"), first]), "h");
assert.equal(E.suggest("latpd", E.lastPerf("latpd", [first], seed, { z: "l" }), "2026-12-30", { z: "l" }).w, 35); // converted for a light day
const big = E.suggest("latpd", { date: T, z: "l", sets: [{ w: 40, r: 20 }] }, "2026-12-30", { z: "h" }); assert.equal(big.w, 45); assert(big.r >= 8); // one step at most
assert.equal(E.suggest("latpd", E.lastPerf("latpd", [first], seed, { v: 1 }), "2026-12-30").w, 30); // other grip = 80%, rounded down to 2.5
assert.equal(E.suggest("incdb", E.lastPerf("incdb", [], seed, { v: 1 }), "2026-10-13").why.includes("grip"), true);
const good = [S("2026-12-26", "B", "l", []), S("2026-12-24", "A", "h", []), first];
const n = (r, lim = 90) => E.buildDay("A", lim, good, seed, T, pl, r).items.reduce((t, i) => t + i.sets.length, 0);
assert(n({ sleep: "low" }) < n({})); assert(n({ sore: ["Chest"] }) < n({}));
const w = r => E.buildDay("A", 90, good, seed, T, pl, r).items.find(i => i.id === "legp").sets[0].w; assert(w({ sleep: "low", tired: true }) < w({}));
const cut = S("2026-12-27", "A", "h", [{ ...it("legp", 57.5, 14, "ok"), red: 1 }]), base = S("2026-12-24", "A", "h", [it("legp", 65, 14, "ok")]);
assert.equal(E.suggest("legp", E.lastPerf("legp", [cut, base], seed), T).w, 65); // after a light day, back to the normal weight
for (const lim of [60, 75, 90]) for (const t of ["A", "B"]) assert(E.buildDay(t, lim, [first], seed, T, pl, { sleep: "low", tired: true, sore: ["Chest"] }).items.reduce((x, i) => x + i.sets.length, 0) <= E.buildDay(t, lim, [first], seed, T, pl).items.reduce((x, i) => x + i.sets.length, 0));
const fx = { date: T, type: "flex", status: "done", min: 14 }; assert.equal(E.nextType([fx, first]), "B"); assert.equal(E.weekCount([fx, first], T).lift, 1); assert.equal(E.zoneFor("B", [fx, first]), "l"); assert.equal(E.buildDay("B", 90, [fx, first], seed, T).ease, true); E.muscleSets([fx, first], T); E.tiredSigns([fx, first], T);
assert.equal(E.planDue(pl, T), "week"); assert.equal(E.planDue({ ...pl, week: E.monday(T) }, T), ""); assert.equal(E.planDue(pl, "2027-01-25"), "block"); assert.equal(E.blockWeek(pl, "2027-01-24"), 4);
const ap2 = (ch, kind, ask, day = T, ss = []) => E.applyPlan(pl, ch, kind, ss, day, ask);
let q = ap2({ swap: [{ day: "A", from: "tbar", to: "csrow" }] }, "week"); assert.equal(q.log.length, 0); assert.equal(q.no.length, 1);
q = ap2({ swap: [{ day: "A", from: "tbar", to: "csrow" }, { day: "A", from: "legc", to: "abm" }, { day: "A", from: "latpd", to: "apull" }, { day: "A", from: "abm", to: "constructor" }] }, "block"); assert.equal(q.log.length, 1); assert.equal(q.no.length, 3);
assert.equal(ap2({ swap: [{ day: "A", from: "latpd", to: "apull" }] }, "block", false, "2027-02-23").log.length, 1); // 8 weeks later
assert.equal(ap2({ swap: [{ day: "A", from: "latpd", to: "apull" }] }, "week", true).log.length, 1);
q = ap2({ sets: [{ day: "A", id: "legc", n: 9 }, { day: "A", id: "abm", n: 3 }, { day: "C", id: "abm", n: 3 }], grip: [{ day: "A", id: "tbar", v: 1 }, { day: "A", id: "tbar", v: 7 }], hold: [{ id: "legc" }, { id: "nope" }], deload: true }, "block");
assert.equal(q.log.length, 4); assert.equal(q.no.length, 3); assert.equal(pl.days.A.find(i => i.id === "abm").n, 2); // the original stays unchanged
assert(E.buildDay("A", 90, good, seed, T, q.plan).items.every(i => i.sets.length <= 2));
q = E.applyPlan(pl, {}, "block", [], "2027-01-25"); assert.equal(q.plan.start, "2027-01-25"); assert.equal(q.plan.since.latpd, T); // main lift dates carry over
assert.equal(ap2(null, "week").log.length, 0); assert.equal(ap2({ swap: "x", sets: [null] }, "block").log.length, 0);
const flat = ["2026-12-26", "2026-12-20", "2026-12-14"].map(d => S(d, "A", "h", [it("legp", 65, 14, "hard", 5)])); assert.equal(E.stalled("legp", flat), true); assert.equal(E.tiredSigns(flat, T), true); assert.equal(E.tiredSigns([first], T), false);
for (const e of Object.values(P.EX)) for (const v of e.v || []) assert(v.n); for (const c of P.CORE) assert(P.EX[c]); for (const x of Object.values(P.STRETCH)) for (const r of x.r) assert(P.REFS[r], r);
// Fatigue
const NOW = new Date("2026-12-28T20:00").getTime(), ft = (feel, h, n = 4) => [{ date: "2026-12-28", type: "A", status: "done", items: [{ id: "legp", sets: Array.from({ length: n }, () => ({ w: 60, r: 10, feel, done: true, at: NOW - h * 36e5 })) }] }];
const F = (feel, h, n) => E.fatigue(ft(feel, h, n), NOW).Quads;
assert.equal(F("ok", 0), 4); assert.equal(F("ok", 20), 2); assert(F("hard", 0) > F("ok", 0) && F("ok", 0) > F("easy", 0)); assert.equal(E.tiredWord(F("ok", 48)), "Recovered"); assert.equal(E.tiredWord(F("hard", 48)), "A little tired");
assert.deepEqual(E.fatigue(ft("ok", 300), NOW), {}); assert.deepEqual(E.fatigue([{ date: T, type: "cardio", status: "done", min: 30 }], NOW), {}); assert.equal(E.tiredWord(E.fatigue([], NOW, { sore: ["Back"] }).Lats), "Tired"); assert.equal(E.hoursLeft(4), 40); assert.equal(E.hoursLeft(.5), 0);
const noAt = ft("ok", 0); noAt[0].items[0].sets.forEach(x => delete x.at); assert(E.fatigue(noAt, NOW).Quads < 4); noAt[0].items[0].sets.forEach(x => x.done = false); assert.deepEqual(E.fatigue(noAt, NOW), {});
// Learning recovery speed
const HR = 36e5, day = t => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
// n sets of leg press every 48 hours. ans(k) is the answer before workout k, w(k) is the weight
const run = (count, ans, w = () => 60, ready = {}) => Array.from({ length: count }, (_, k) => { const t = NOW - (count - k) * 48 * HR; return { id: "x" + k, date: day(t), type: "A", z: "h", status: "done", startedAt: t, finishedAt: t + HR, ready: { sleep: "ok", tired: false, feel: ans(k) == null ? {} : { Quads: ans(k) }, ...ready }, items: [{ id: "legp", sets: Array.from({ length: 4 }, () => ({ w: w(k), r: 10, feel: "ok", done: true, at: t + HR / 2 })) }] }; }).reverse();
const L = (...a) => E.learnRates(run(...a)).Quads;
assert.equal(L(8, () => null), undefined);                                   // no answer -> no learning
assert.equal(L(8, () => 0).half, 20); assert.equal(L(8, () => 0).n, 7);      // fresh as predicted -> unchanged, first day not counted
assert.equal(L(8, () => 2).half, 20);                                        // sore but performance held -> signals disagree, unchanged
const slow = L(8, () => 2, k => 80 - k * 5); assert(slow.half > 23 && slow.half <= 40); assert.equal(E.speedWord(slow), "Slower than default"); assert(slow.log[0].both);
assert(L(60, () => 2, k => 400 * .93 ** k).half <= 40);                      // upper limit
assert.equal(L(8, () => 2, k => 80 - k * 5, { tired: true }), undefined); assert.equal(L(8, () => 2, k => 80 - k * 5, { sleep: "low" }), undefined);
assert.equal(E.speedWord(L(3, () => 2, k => 80 - k * 5)), "Still learning"); assert.equal(E.speedWord(undefined), "Still learning");
const near = run(9, k => 0, k => 60 + k * 2.5).map((s, i, a) => { const k = a.length - 1 - i, t = NOW - (9 - k) * 24 * HR; return { ...s, date: day(t), startedAt: t, finishedAt: t + HR, items: [{ id: "legp", sets: s.items[0].sets.map(x => ({ ...x, at: t + HR / 2 })) }] }; });
assert(E.learnRates(near).Quads.half < 20);                               // fresh and performing well after one day -> faster
const F2 = (h, r, rates) => E.fatigue(ft("ok", h), NOW, r, rates).Quads;
assert(F2(48, null, { Quads: { half: 30 } }) > F2(48)); assert(F2(2, { feel: { Quads: 0 } }) < 1); assert.equal(E.tiredWord(F2(90, { feel: { Quads: 2 } })), "Tired"); assert.equal(E.tiredWord(F2(90, { feel: { Quads: 1 } })), "A little tired");
assert.equal(E.hoursLeft(4, 30), 60);
{ const S = run(3, () => 0), it = [{ id: "legp" }, { id: "latpd" }]; assert.deepEqual(E.askMuscles(it, S, NOW, {}), ["Quads"]); assert.deepEqual(E.askMuscles(it, [], NOW, {}), []); }
{ const S = run(6, () => 0), n = r => E.buildDay("A", 90, S, {}, "2026-12-28", null, r).items.find(i => i.id === "legp").sets.length, base = n({}); // only very sore reduces sets
  assert.equal(n({ feel: { Quads: 0 } }), base); assert.equal(n({ feel: { Quads: 1 } }), base); assert(n({ feel: { Quads: 2 } }) < base); assert.equal(n({ sore: ["Quads"] }), n({ feel: { Quads: 2 } })); }
// Clearing old records
const od = (id, date, type, items, x = {}) => ({ id, date, type, status: "done", items, ...x });
const olds = [od("o1", "2026-05-02", "A", [it("legp", 70, 10, "ok"), { ...it("lat", 9, 10, "ok"), v: 1 }]), od("o2", "2026-05-20", "B", [it("legp", 75, 9, "ok"), it("apull", 30, 10, "ok")]), { id: "o3", date: "2026-05-21", type: "cardio", status: "done", min: 30 }, { ...first, id: "new" }];
let sw = E.sweep(null, olds, T); assert.deepEqual(sw.ids, ["o1", "o2", "o3"]); assert.deepEqual(sw.arc.months["2026-05"], { lift: 2, cardio: 1, flex: 0, min: 30 });
assert.equal(sw.arc.best.legp["2026-05"].w, 75); assert.equal(sw.arc.last.legp.date, "2026-05-20"); assert(sw.arc.best.lat && !sw.arc.last.lat);
const again = E.sweep(sw.arc, olds, T); assert.deepEqual(again.arc, sw.arc); // not counted twice if deletion is interrupted
assert.deepEqual(E.sweep(sw.arc, [olds[3]], T).ids, []); assert.equal(E.withLast({ legp: { date: "2026-01-01" } }, sw.arc).legp.date, "2026-05-20"); assert.equal(E.withLast({ legp: { date: "2026-10-01" } }, sw.arc).legp.date, "2026-10-01");
assert.deepEqual(E.oldPhotos([]), []); const ph = Array.from({ length: 20 }, (_, k) => ({ id: k, date: E.ymd(new Date(2027, 0, 1 + 28 * k)) })), gone = E.oldPhotos(ph).map(x => x.id);
assert(!gone.includes(0) && gone.every(k => k < 14)); assert.deepEqual(gone, [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13]); assert.deepEqual(E.oldPhotos(ph.slice(0, 7)), []);
console.log("Passed");
