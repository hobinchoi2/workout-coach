// Demo mode. Outside claude.ai there is no shared storage, so this file supplies a small one in localStorage
// and fills it with invented workouts. Nothing leaves the browser. AI features stay off.
if (!window.claude) {
  const KEY = "demo-db", H = 36e5, now = Date.now(), pad = n => String(n).padStart(2, "0");
  const day = t => { const d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  const A = [["latpd", 35, 10], ["lat", 5, 14], ["incdb", 9.07, 10], ["legp", 60, 12], ["tbar", 20, 10], ["legc", 20, 12], ["abm", 20, 12]];
  const B = [["sapd", 12.5, 12], ["lat", 5, 14], ["mrow", 30, 12], ["cpress", 25, 12], ["legc", 20, 12], ["legext", 25, 14], ["rear", 7.5, 15]];
  const sample = () => {
    const docs = {};
    [[14, "A", {}], [12, "B", { Lats: 0 }], [9, "A", { Chest: 0, Quads: 1 }], [7, "B", { Lats: 0, Quads: 2 }], [5, "A", { Quads: 1, "Mid-back": 0 }], [2, "B", { Lats: 1, Quads: 1 }]].forEach(([ago, type, feel], k) => {
      const t = now - ago * 24 * H - 2 * H, id = "demo-" + k;
      docs["sessions/" + id] = { id, date: day(t), type, z: k % 4 < 1 || k % 4 > 2 ? "h" : "l", status: "done", startedAt: t, finishedAt: t + H, updatedAt: t, ready: { sleep: "ok", tired: false, feel },
        items: (type === "A" ? A : B).map(([ex, w, r], i) => ({ id: ex, sets: [0, 1, 2].map(j => ({ w, r: r - (j > 1 ? 1 : 0), done: true, feel: j > 1 && i % 3 === 0 ? "hard" : "ok", at: t + (i * 8 + j * 2) * 6e4 })) })) };
    });
    const c = now - 4 * 24 * H; docs["sessions/demo-c"] = { id: "demo-c", date: day(c), type: "cardio", status: "done", kind: "Walking", min: 30, updatedAt: c };
    return docs;
  };
  let docs; try { docs = JSON.parse(localStorage.getItem(KEY)); } catch {}
  docs ||= sample();
  const subs = [], keep = () => { try { localStorage.setItem(KEY, JSON.stringify(docs)); } catch {} };
  const list = c => ({ docs: Object.entries(docs).filter(([k]) => k.startsWith(c + "/")).map(([k, d]) => ({ id: k.split("/")[1], exists: true, data: () => structuredClone(d) })), metadata: { fromCache: false } });
  const fire = () => { keep(); subs.forEach(([c, f]) => setTimeout(() => f(list(c)))); };
  const coll = c => ({ orderBy: () => coll(c), limit: () => coll(c), onSnapshot: f => { subs.push([c, f]); setTimeout(() => f(list(c))); } });
  const db = { collection: coll, doc: p => ({ set: async d => { docs[p] = structuredClone(d); fire(); }, delete: async () => { delete docs[p]; fire(); } }) };
  keep(); window.claude = { use: async n => n === "db" ? db : null };
  const bar = document.createElement("div"), b = document.createElement("button");
  bar.className = "in"; bar.style.cssText = "display:flex;gap:10px;align-items:center;justify-content:space-between;padding-block:8px;font-size:14px";
  b.textContent = "Reset"; b.style.flex = "none"; b.onclick = () => { for (const k of Object.keys(localStorage)) if (k === KEY || k.startsWith("pt-")) localStorage.removeItem(k); location.reload(); };
  bar.append("Demo with invented data. Saved only in this browser.", b); document.body.prepend(bar);
}
