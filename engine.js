// Rules for weight, reps and sets (calculation, not AI). Safety limits are enforced here too.
if (typeof require !== "undefined" && typeof EX === "undefined") Object.assign(globalThis, require("./program.js"));
const LB = 0.45359237, MIN_REPS = 8, MAX_SETS = 4, MAX_TOTAL = 28, WARM = 8, COOL = 6;

const isLift = s => s.type === "A" || s.type === "B"; // Cardio and flexibility sessions do not count as lifting
const dayNum = s => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
const gapDays = (a, b) => dayNum(b) - dayNum(a);
const ymd = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const weekStart = s => { const n = dayNum(s); return n - ((n + 3) % 7); }; // Monday

function roundW(ex, w) { // Round down to a weight that can actually be selected
  if (ex.lb) return Math.max(5, Math.floor(w / LB / 5 + 0.02) * 5) * LB;
  return Math.max(2.5, Math.floor(w / 2.5 + 0.001) * 2.5);
}
function stepW(ex, w, dir) { // dir 1 = harder. On an assisted machine, less assistance is harder
  if (ex.assist) return Math.max(ex.step, Math.round((w - ex.step * dir) * 100) / 100);
  if (ex.lb) return Math.max(5, Math.round(w / LB / 5) * 5 + 5 * dir) * LB;
  return Math.max(2.5, Math.round((w + ex.step * dir) * 100) / 100);
}
function fmtW(ex, w) {
  if (w == null) return "Set weight";
  if (ex.assist) return "Assist " + Math.round(w * 10) / 10 + "kg";
  return ex.lb ? Math.round(w / LB) + "lb each" : Math.round(w * 10) / 10 + "kg";
}

const range = (ex, z) => ex.z && z ? (z === "h" ? [8, 12] : [12, 20]) : [ex.lo, ex.hi];
const e1 = s => s.w * (1 + Math.max(1, s.feel === "hard" ? s.r - 2 : s.r) / 30); // Rough value for comparing sets with different reps

// perf = { date, sets: [{ w, r, feel }], z, other }, feel: easy | ok | hard, other = record from another grip
// o = { z: heavy day h | light day l, hold: do not add weight }
function suggest(id, perf, today, o = {}) {
  const ex = EX[id], [lo, hi] = range(ex, o.z);
  const good = perf ? perf.sets.filter(s => s.w && s.r) : [];
  if (!good.length) return { w: null, r: lo, why: ex.assist ? "No record yet. Start with plenty of assistance. A bigger number is easier." : "No record on this machine yet. Start light and find your weight." };
  const best = ex.assist ? Math.min : Math.max;
  const gap = gapDays(perf.date, today), mid = Math.round((lo + hi) / 2), f = gap >= 60 ? 0.8 : gap >= 21 ? 0.9 : 1;
  if (perf.other) { const w = best(...good.map(s => s.w)); return { w: ex.assist ? w + ex.step : roundW(ex, w * Math.min(f, 0.8)), r: lo, why: "New grip or stance, so starting lighter than last time" }; }
  if (ex.z && o.z && perf.z !== o.z) { // Converts between heavy and light days. Never goes up more than one step
    const r = o.z === "h" ? 10 : 14, top = Math.max(...good.map(s => s.w));
    const w = Math.min(Math.max(...good.map(e1)) / (1 + r / 30), o.hold ? top : stepW(ex, top, 1)) * f;
    return { w: roundW(ex, w), r, why: (o.z === "h" ? "Heavier day" : "Light, high-rep day") + ", converted from your past record" + (f < 1 ? ". " + gap + " days off, so down to " + f * 100 + "%" : "") };
  }
  const inRange = good.filter(s => s.r >= lo);
  const w = best(...(inRange.length ? inRange : good).map(s => s.w));
  const top = good.filter(s => ex.assist ? s.w <= w + 0.01 : s.w >= w - 0.01);
  const low = Math.min(...top.map(s => s.r));
  if (f < 1) {
    if (ex.assist) return { w: w + ex.step * (gap >= 60 ? 2 : 1), r: mid, why: gap + " days off, so restarting with more assistance" };
    return { w: roundW(ex, w * f), r: mid, why: gap + " days off, so restarting at " + f * 100 + "% of your last weight" };
  }
  const up = stepW(ex, w, 1);
  const ceil = !ex.assist && (up - w) / w > 0.15 ? hi + 4 : hi; // With a big weight jump, earn more reps first
  const hard = top.some(s => s.feel === "hard");
  const easy = top.every(s => s.feel === "easy");
  if (!inRange.length || (hard && low < lo)) return { w: ex.assist ? stepW(ex, w, -1) : roundW(ex, stepW(ex, w, -1)), r: lo, why: "Missed the rep target, so one step easier" };
  if (o.hold) return { w, r: Math.max(lo, Math.min(low, ceil)), why: "Holding the weight this time" };
  if (hard) return { w, r: Math.max(lo, Math.min(low, ceil)), why: "Last time was near your limit, so same weight" };
  if (low >= ceil || (easy && low >= mid)) return { w: up, r: lo, why: easy && low < ceil ? "Last time felt easy, so one step " + (ex.assist ? "less assistance" : "heavier") : "Hit the rep target, so one step " + (ex.assist ? "less assistance" : "heavier") };
  return { w, r: Math.max(lo, Math.min(low + 1, ceil)), why: "Same weight, one more rep" };
}

const minutes = items => Math.round(WARM + COOL + items.reduce((t, i) => t + 1.5 + i.sets.length * (45 * (EX[i.id].side ? 1.7 : 1) + EX[i.id].rest) / 60, 0));
const lifts = sessions => sessions.filter(s => isLift(s) && s.status === "done");

function perfs(id, sessions) { // Newest first
  return lifts(sessions).flatMap(s => { const i = (s.items || []).find(i => i.id === id), sets = i ? i.sets.filter(x => x.done) : []; return sets.length ? [{ date: s.date, sets, z: s.z, v: i.v || 0, red: i.red }] : []; });
}
function lastPerf(id, sessions, imported, o = {}) {
  let all = perfs(id, sessions); const full = all.filter(p => !p.red);
  if (full[0] && gapDays(full[0].date, all[0].date) < 21) all = full; // A day made lighter because of poor condition is not used as the base for the next weight
  const mine = all.filter(p => p.v === (o.v || 0));
  const same = o.z && EX[id].z ? mine.find(p => p.z === o.z) : mine[0];
  if (same && gapDays(same.date, mine[0].date) < 21) return same;
  if (mine[0]) return mine[0];
  const old = all[0] || (imported && imported[id]) || null;
  return old && (all[0] || o.v) ? { ...old, other: true } : old;
}

function makeItem(id, n, sessions, imported, today, o = {}) {
  const p = suggest(id, lastPerf(id, sessions, imported, o), today, o);
  return { id, ...(o.v ? { v: o.v } : {}), why: p.why, sets: Array.from({ length: n }, () => ({ w: p.w, r: p.r, done: false })) };
}

// ---------- Program (4-week block) ----------
const monday = s => new Date(weekStart(s) * 864e5).toISOString().slice(0, 10);
function normPlan(p, today) { // Falls back to the default routine if the saved program is broken
  const base = t => DAYS[t].map(([id, n, opt]) => ({ id, n, v: 0, ...(opt ? { opt: 1 } : {}) }));
  const day = t => {
    const seen = new Set(), d = (Array.isArray(p?.days?.[t]) ? p.days[t] : []).filter(i => i && Object.hasOwn(EX, i.id) && i.n >= 1 && i.n <= MAX_SETS && !seen.has(i.id) && seen.add(i.id));
    return d.length >= 5 ? d.map(i => ({ id: i.id, n: Math.round(i.n), v: EX[i.id].v?.[i.v] ? i.v : 0, ...(i.opt ? { opt: 1 } : {}) })) : base(t);
  };
  const ok = s => /^\d{4}-\d\d-\d\d$/.test(s || "");
  const days = { A: day("A"), B: day("B") }, start = ok(p?.start) ? p.start : monday(today);
  const since = Object.fromEntries([...days.A, ...days.B].map(i => [i.id, ok(p?.since?.[i.id]) ? p.since[i.id] : start])); // Start date per exercise. Carries over between blocks
  return { days, start, week: ok(p?.week) ? p.week : "", since, hold: Array.isArray(p?.hold) ? p.hold : [], deload: p?.deload || "", log: Array.isArray(p?.log) ? p.log : [] };
}
const blockWeek = (plan, today) => Math.max(1, Math.floor((weekStart(today) - weekStart(plan.start)) / 7) + 1);
const planDue = (plan, today) => blockWeek(plan, today) > 4 ? "block" : plan.week !== monday(today) ? "week" : "";
const zoneFor = (type, sessions) => (lifts(sessions).filter(s => s.type === type).length + (type === "B" ? 1 : 0)) % 2 ? "l" : "h"; // A heavy, B light, A light, B heavy

// ready = { sleep: ok | low, tired: bool, feel: { muscle: 0 fresh | 1 a bit sore | 2 very sore } }. Only very sore muscles lose sets
function buildDay(type, limit, sessions, imported, today, plan, ready = {}) {
  plan = plan || normPlan(null, today);
  const wk = monday(today), ease = lifts(sessions).filter(s => gapDays(s.date, today) < 21).length < 2, deload = plan.deload === wk;
  const bad = (ready.sleep === "low" ? 1 : 0) + (ready.tired ? 1 : 0), z = zoneFor(type, sessions), sore = Object.entries(answers(ready)).filter(([, a]) => a === 2).map(([m]) => m);
  let items = plan.days[type].map(p => {
    const aches = Object.keys(EX[p.id].m).some(m => EX[p.id].m[m] === 1 && sore.includes(m));
    let n = ease || deload ? Math.min(2, p.n) : bad ? Math.max(2, p.n - 1) : p.n; n = Math.min(n, p.n);
    if (aches) n = Math.max(1, Math.ceil(n / 2));
    const i = makeItem(p.id, n, sessions, imported, today, { z, v: p.v, hold: bad > 0 || aches || deload || (plan.week === wk && plan.hold.includes(p.id)) });
    i.why = i.why.replace(/\.$/, "");
    if (bad > 1 && i.sets[0].w) { i.red = 1; i.why += ". Lighter to match how you feel today"; }
    if (bad > 1) for (const s of i.sets) if (s.w) s.w = EX[p.id].assist ? stepW(EX[p.id], s.w, -1) : roundW(EX[p.id], s.w * 0.9);
    if (aches) i.why += ". Fewer sets because this muscle is sore";
    return i;
  });
  const opt = plan.days[type].filter(x => x.opt).map(x => x.id).reverse();
  if (bad || deload) items = items.filter(i => !opt.includes(i.id)); // Drop accessory lifts on tired days
  if (bad || sore.length) { // Fix the normal plan first, then only take away from it
    const usual = new Map(buildDay(type, limit, sessions, imported, today, plan).items.map(i => [i.id, i.sets.length]));
    items = items.filter(i => usual.has(i.id)); for (const i of items) i.sets.length = Math.min(i.sets.length, usual.get(i.id));
  }
  while (minutes(items) > limit && opt.length) { const d = opt.shift(); items = items.filter(i => i.id !== d); }
  while (minutes(items) > limit) { // Largest set count first, then the later one if tied
    const max = Math.max(...items.map(i => i.sets.length)); if (max <= 2) break;
    items.findLast(i => i.sets.length === max).sets.pop();
  }
  while (minutes(items) > limit + 3 && items.length > 5) items.pop();
  return { type, items, ease, z, deload, bad };
}

const planSets = days => { const m = {}; for (const t of ["A", "B"]) for (const i of days[t]) for (const [k, v] of Object.entries(EX[i.id].m)) m[k] = (m[k] || 0) + v * i.n * 1.5; return m; }; // Average for 3 sessions a week
function stalled(id, sessions) { // No progress in the last 3 sessions under the same conditions
  const all = perfs(id, sessions).filter(p => !p.red); if (!all.length || EX[id].assist) return false;
  const same = all.filter(p => p.v === all[0].v && (!EX[id].z || p.z === all[0].z)).slice(0, 3);
  if (same.length < 3) return false;
  const [c, b, a] = same.map(p => Math.max(...p.sets.map(e1))); return c <= a * 1.005 && b <= a * 1.005;
}
function tiredSigns(sessions, today) {
  const s = lifts(sessions).filter(s => gapDays(s.date, today) < 14).slice(0, 3);
  const heavy = s.slice(0, 2).filter(x => { const r = x.items.flatMap(i => i.sets).filter(y => y.done && y.feel); return r.length >= 5 && r.filter(y => y.feel === "hard").length / r.length >= 0.4; }).length;
  return heavy >= 2 || s.filter(x => x.ready && (x.ready.sleep === "low" || x.ready.tired)).length >= 2;
}

// Checks an AI update. kind: week (sets and weight holds only) | block (also accessory and grip changes). asked: the user typed a request
function applyPlan(plan, ch, kind, sessions, today, asked) {
  const next = structuredClone(plan), log = [], no = [], used = new Set(), arr = x => Array.isArray(x) ? x : [], why = c => String(c?.why || "").slice(0, 200);
  const find = (d, id) => (d === "A" || d === "B") && next.days[d].find(i => i.id === id), name = id => Object.hasOwn(EX, id) ? EX[id].n : "unknown exercise";
  const main = id => Object.keys(EX[id].m).filter(k => EX[id].m[k] === 1);
  let swaps = 0;
  for (const c of arr(ch?.swap)) {
    const i = find(c?.day, c?.from), t = name(c?.from) + " → " + name(c?.to);
    const age = i ? gapDays(plan.since[i.id] || plan.start, today) : 0;
    const err = !i || !Object.hasOwn(EX, c.to) || find(c.day, c.to) ? "Not in the app, or already in the day" : kind !== "block" && !asked ? "Exercises change only at the 4-week review" : !main(c.to).some(m => main(i.id).includes(m)) ? "Trains a different main muscle" : CORE.includes(i.id) && age < 56 && !stalled(i.id, sessions) && !asked ? "Main lifts stay for about 8 weeks" : swaps >= 4 ? "At most 4 at a time" : "";
    if (err) { no.push(t + ": " + err); continue; }
    i.id = c.to; i.v = 0; next.since[c.to] = today; swaps++; used.add(c.day + c.to); log.push({ t: c.day + " " + t, why: why(c) });
  }
  for (const c of arr(ch?.grip)) {
    const i = find(c?.day, c?.id), v = Number(c?.v), t = name(c?.id) + " grip or stance change";
    if (!i || used.has(c.day + c.id) || !EX[i.id].v?.[v] || v === i.v) { no.push(t + ": no such variation"); continue; }
    if (kind !== "block" && !asked) { no.push(t + ": only at the 4-week review"); continue; }
    i.v = v; log.push({ t: c.day + " " + EX[i.id].n + ": " + EX[i.id].v[v].n, why: why(c) });
  }
  for (const c of arr(ch?.sets)) {
    const i = find(c?.day, c?.id), n = Math.round(Number(c?.n)), t = name(c?.id) + " " + n + " sets";
    if (!i || !(n >= 2 && n <= MAX_SETS) || Math.abs(n - i.n) !== 1) { if (!i || n !== i.n) no.push(t + ": one set at a time, 2–4 sets only"); continue; }
    const old = i.n; i.n = n;
    if (n > old && (next.days[c.day].reduce((s, x) => s + x.n, 0) > MAX_TOTAL || Object.values(planSets(next.days)).some(x => x > 20))) { i.n = old; no.push(t + ": over the total volume limit"); continue; }
    log.push({ t: c.day + " " + EX[i.id].n + " " + old + " sets → " + n + " sets", why: why(c) });
  }
  next.hold = [];
  for (const c of arr(ch?.hold)) if ((find("A", c?.id) || find("B", c?.id)) && !next.hold.includes(c.id)) { next.hold.push(c.id); log.push({ t: EX[c.id].n + ": hold the weight this week", why: why(c) }); }
  if (ch?.deload === true) { next.deload = monday(today); log.push({ t: "Light week: 2 sets per exercise", why: String(ch.deloadWhy || "").slice(0, 200) }); }
  next.week = monday(today); if (kind === "block") next.start = monday(today);
  if (log.length) next.log = [{ date: today, kind, items: log.map(l => l.t) }, ...next.log].slice(0, 12);
  return { plan: next, log, no };
}

function nextType(sessions) {
  const s = sessions.find(s => isLift(s) && s.status === "done");
  return s && s.type === "A" ? "B" : "A";
}

function weekCount(sessions, today) {
  const w = weekStart(today), inW = sessions.filter(s => s.status === "done" && weekStart(s.date) === w);
  return { lift: inW.filter(s => isLift(s)).length, cardio: inW.filter(s => s.type === "cardio").length };
}

function advice(sessions, today) {
  const c = weekCount(sessions, today), last = sessions.find(s => isLift(s) && s.status === "done");
  const g = last ? gapDays(last.date, today) : 99;
  if (g === 0) return { go: false, t: "Lifting is done for today" };
  if (g === 1) return { go: false, t: "You trained yesterday, so do cardio or rest today" };
  if (c.lift >= 3) return { go: false, t: "You have done all 3 lifting days this week" };
  return { go: true, t: "Today: Full Body " + nextType(sessions) };
}

function muscleSets(sessions, today, days = 7) {
  const m = {};
  for (const s of sessions) {
    if (!isLift(s) || s.status !== "done") continue;
    const g = gapDays(s.date, today); if (g < 0 || g >= days) continue;
    for (const i of s.items) for (const [k, v] of Object.entries(EX[i.id]?.m || {})) m[k] = (m[k] || 0) + v * i.sets.filter(x => x.done).length;
  }
  return m;
}

// Checks changes from the AI coach: known exercises only, within set limits, and weight can only go down
function applyChanges(items, ch, sessions, imported, today, o = {}) {
  let out = items.map(i => ({ ...i, sets: i.sets.map(s => ({ ...s })) })); const log = [];
  const touched = i => i.sets.some(s => s.done);
  for (const c of Array.isArray(ch?.swap) ? ch.swap : []) {
    const k = out.findIndex(i => i.id === c?.from);
    if (k < 0 || !Object.hasOwn(EX, c.to) || touched(out[k]) || out.some(i => i.id === c.to)) continue;
    const from = out[k].id; out[k] = makeItem(c.to, out[k].sets.length, sessions, imported, today, o);
    log.push(EX[from].n + " → " + EX[c.to].n);
  }
  for (const c of Array.isArray(ch?.sets) ? ch.sets : []) {
    const i = out.find(i => i.id === c?.id), n = Math.round(Number(c?.n));
    if (!i || !(n >= 0 && n <= MAX_SETS)) continue;
    const done = i.sets.filter(s => s.done).length, t = Math.max(n, done);
    if (t === i.sets.length) continue;
    log.push(EX[i.id].n + " " + i.sets.length + " sets → " + t + " sets");
    while (i.sets.length > t) i.sets.splice(i.sets.findLastIndex(s => !s.done), 1);
    while (i.sets.length < t) i.sets.push({ ...i.sets[i.sets.length - 1], done: false, feel: undefined });
  }
  out = out.filter(i => i.sets.length);
  const f = Number(ch?.lighter);
  if (f >= 0.5 && f < 1) {
    for (const i of out) for (const s of i.sets) if (!s.done && s.w) s.w = EX[i.id].assist ? stepW(EX[i.id], s.w, -1) : roundW(EX[i.id], s.w * f);
    log.push("Weight on the remaining sets to " + Math.round(f * 100) + "%" + (out.some(i => EX[i.id].assist) ? " (assisted pull-ups get one more step of assistance)" : ""));
  }
  if (!out.length || out.reduce((t, i) => t + i.sets.length, 0) > MAX_TOTAL) return { items, log: [] };
  return { items: out, log };
}
// ---------- Fatigue and recovery speed ----------
// An estimate. Adds sets x effort x muscle share, and halves it every `half` hours per muscle. Display only: it does not change weight or sets
const HALF = 20, HALF_MIN = 12, HALF_MAX = 40, EFFORT = { easy: 0.7, ok: 1, hard: 1.5 }, ENOUGH = 4;
const levelOf = v => v < 1 ? 0 : v < 2.5 ? 1 : 2; // Same levels as the answers: 0 fresh, 1 a bit sore, 2 very sore
const anchor = (v, a) => a === 0 ? Math.min(v, 0.9) : a === 1 ? Math.min(2.4, Math.max(v, 1.2)) : Math.max(v, 3); // The user's answer beats the calculation
// Older records with sore (body areas) are read as very sore
const answers = r => ({ ...Object.fromEntries((r?.sore || []).flatMap(k => SORE[k] || []).map(m => [m, 2])), ...(r?.feel || {}) });
function timeline(sessions) { // Puts pre-workout answers and finished sets in time order
  const ev = [];
  for (const s of sessions) {
    if (!isLift(s)) continue; const base = s.finishedAt || new Date(s.date + "T18:00").getTime(), sets = [];
    for (const i of s.items || []) for (const x of i.sets) if (x.done && EX[i.id]) sets.push({ t: x.at || base, m: EX[i.id].m, e: EFFORT[x.feel] || 1 });
    const a = answers(s.ready); if (Object.keys(a).length) ev.push({ t: Math.min(s.startedAt || Infinity, base, ...sets.map(x => x.t)), a, s });
    ev.push(...sets);
  }
  return ev.sort((x, y) => x.t - y.t || (y.a ? 1 : 0) - (x.a ? 1 : 0));
}
const fade = (c, t, half) => c ? c.v * 0.5 ** (Math.max(0, t - c.t) / 36e5 / half) : 0;
function fatigue(sessions, now, ready, rates = {}) {
  const st = {}, half = m => rates[m]?.half || HALF, put = (m, t, f) => st[m] = { v: f(fade(st[m], t, half(m))), t };
  for (const e of [...timeline(sessions).filter(e => now - e.t <= 240 * 36e5), { t: now, a: answers(ready) }]) {
    const t = Math.min(e.t, now);
    if (e.a) for (const [m, a] of Object.entries(e.a)) put(m, t, v => anchor(v, a)); else for (const [m, v] of Object.entries(e.m)) put(m, t, x => x + v * e.e);
  }
  return Object.fromEntries(Object.keys(st).map(m => [m, fade(st[m], now, half(m))]));
}
function perfSign(s, m, sessions) { // Compares the first set of an exercise led by this muscle with the last one under the same conditions. 1 similar or better, -1 down more than 5%, 0 unknown
  const old = sessions.filter(x => x.date < s.date), r = [];
  for (const i of s.items || []) {
    const ex = EX[i.id], x = i.sets.find(x => x.done && x.w); if (!ex || ex.m[m] !== 1 || ex.assist || i.red || !x) continue;
    const p = perfs(i.id, old).find(p => !p.red && p.v === (i.v || 0) && (!ex.z || p.z === s.z)), b = p?.sets.find(x => x.w); if (b && gapDays(p.date, s.date) <= 35) r.push(e1(x) / e1(b));
  }
  if (!r.length) return 0; const q = r.reduce((a, b) => a + b) / r.length; return q < 0.95 ? -1 : q >= 0.995 ? 1 : 0;
}
// Compares pre-workout answers with predictions and adjusts each muscle's half-life a little. Not stored: recalculated from the log every time
function learnRates(sessions) {
  const done = lifts(sessions), out = {}, st = {}, last = {}, get = m => out[m] ||= { half: HALF, n: 0, log: [] };
  for (const e of timeline(done)) {
    if (!e.a) { for (const [m, v] of Object.entries(e.m)) { st[m] = { v: fade(st[m], e.t, out[m]?.half || HALF) + v * e.e, t: e.t }; last[m] = st[m]; } continue; }
    for (const [m, a] of Object.entries(e.a)) {
      const v = fade(st[m], e.t, out[m]?.half || HALF), hr = last[m] ? (e.t - last[m].t) / 36e5 : 999, r = e.s.ready;
      if (r.feel?.[m] != null && r.sleep !== "low" && !r.tired && hr >= 12 && hr <= 120 && last[m].v >= 1.5) { // Does not learn after poor sleep, on tired days or long after the last workout
        const g = get(m), dir = Math.sign(a - levelOf(v)), p = perfSign(e.s, m, done); g.n++;
        if (dir && p !== dir) { // Sore but performing well, or fresh but performing worse: the signals disagree, so nothing changes
          const step = p === -dir ? 0.08 : 0.04, was = g.half; g.half = Math.min(HALF_MAX, Math.max(HALF_MIN, dir > 0 ? g.half * (1 + step) : g.half / (1 + step)));
          if (g.half !== was) g.log.unshift({ date: e.s.date, dir, both: p === -dir });
        }
      }
      st[m] = { v: anchor(v, a), t: e.t };
    }
  }
  return out;
}
const speedWord = g => !g || g.n < ENOUGH ? "Still learning" : g.half >= HALF * 1.15 ? "Slower than default" : g.half <= HALF / 1.15 ? "Faster than default" : "Close to default";
function askMuscles(items, sessions, now, rates) { // Picks 3 of today's muscles to ask about: likely most tired first, then least checked
  const f = fatigue(sessions, now, null, rates), recent = new Set(timeline(lifts(sessions)).filter(e => e.m && now - e.t <= 120 * 36e5).flatMap(e => Object.keys(e.m).filter(m => e.m[m] === 1)));
  const score = m => (f[m] >= 2.5 ? 100 : 0) + (f[m] || 0) + 2 / (1 + (rates[m]?.n || 0));
  return [...new Set(items.flatMap(i => Object.keys(EX[i.id].m).filter(m => EX[i.id].m[m] === 1)))].filter(m => recent.has(m)).sort((a, b) => score(b) - score(a)).slice(0, 3);
}
const tiredWord = v => v < 1 ? "Recovered" : v < 2.5 ? "A little tired" : v < 4.5 ? "Tired" : "Very tired";
const hoursLeft = (v, half = HALF) => v < 1 ? 0 : Math.max(1, Math.ceil(half * Math.log2(v)));

// ---------- Clearing old records ----------
const KEEP_DAYS = 182; // Detailed workouts are kept for about 6 months
function sweep(old, sessions, today) { // Moves records older than 6 months into a summary (arc) and returns the ids to delete. pending holds ids already summarized, so they are not counted twice
  const arc = { last: {}, best: {}, months: {}, pending: [], ...structuredClone(old || {}) }, gone = sessions.filter(s => s.status === "done" && gapDays(s.date, today) > KEEP_DAYS);
  for (const s of gone) {
    if (arc.pending.includes(s.id)) continue;
    const ym = s.date.slice(0, 7), m = arc.months[ym] ||= { lift: 0, cardio: 0, flex: 0, min: 0 };
    if (!isLift(s)) { m[s.type === "flex" ? "flex" : "cardio"]++; if (s.type === "cardio") m.min += s.min || 0; continue; }
    m.lift++;
    for (const i of s.items || []) {
      const sets = i.sets.filter(x => x.done && x.w), ex = EX[i.id]; if (!ex || !sets.length) continue;
      const b = sets.reduce((a, x) => x.w === a.w ? (x.r > a.r ? x : a) : (ex.assist ? x.w < a.w : x.w > a.w) ? x : a), all = arc.best[i.id] ||= {}, had = all[ym];
      if (!had || (ex.assist ? b.w < had.w : b.w > had.w) || (b.w === had.w && b.r > had.r)) all[ym] = { w: b.w, r: b.r };
      if (!i.v && !i.red && !(arc.last[i.id]?.date >= s.date)) arc.last[i.id] = { date: s.date, sets: sets.map(({ w, r, feel }) => ({ w, r, ...(feel ? { feel } : {}) })) };
    }
  }
  arc.pending = gone.map(s => s.id); return { arc, ids: arc.pending };
}
function oldPhotos(list) { // Keeps the first photo set, the latest 6 and about one every 6 months in between
  const a = [...list].sort((x, y) => x.date < y.date ? -1 : 1), out = []; let kept = a[0];
  for (const p of a.slice(1, Math.max(1, a.length - 6))) gapDays(kept.date, p.date) >= KEEP_DAYS ? kept = p : out.push(p);
  return out;
}
const withLast = (seed, arc) => { const o = { ...seed }; for (const [id, l] of Object.entries(arc?.last || {})) if (!o[id] || o[id].date < l.date) o[id] = l; return o; };

if (typeof module !== "undefined") module.exports = { learnRates, speedWord, askMuscles, answers, fatigue, tiredWord, hoursLeft, sweep, oldPhotos, withLast, suggest, buildDay, minutes, applyChanges, nextType, weekCount, advice, muscleSets, stepW, roundW, fmtW, lastPerf, weekStart, ymd, normPlan, applyPlan, planDue, blockWeek, zoneFor, planSets, stalled, tiredSigns, isLift, monday, makeItem };
