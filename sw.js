/* Giữ sẵn phần giao diện của trang trên máy để lần sau mở ngay. Chỉ giữ tệp của chính trang này (mã, kiểu, phông chữ, biểu tượng);
   không giữ dữ liệu của phòng, không đụng tới các lượt gọi máy chủ dữ liệu, đăng nhập. */
const KHO = "giao-dien-1", GOC = self.registration.scope;
const tepCua = (html) => [...html.matchAll(/(?:src|href)="((?:ma|goi|kieu|chu\/)[^"]+)"/g)].map((m) => new URL(m[1], GOC).href);
async function layMoi(kho) {   // tải trang mới nhất; khác bản đang giữ thì tải đủ tệp của bản mới rồi mới thay. Trả về true nếu có bản mới
  const r = await fetch(GOC, { cache: "no-cache" }); if (!r.ok || r.redirected) return false; const html = await r.clone().text(), ds = tepCua(html); if (ds.length < 3) return false;
  const cu = await kho.match(GOC), ma = cu ? await cu.text() : ""; if (ma === html) return false;
  await Promise.all(ds.map(async (u) => { if (!(await kho.match(u))) { const x = await fetch(u); if (!x.ok) throw new Error(u); await kho.put(u, x); } }));
  await kho.put(GOC, r); const giu = new Set(ds.concat(GOC)); for (const q of await kho.keys()) if (/\/(ma|goi|kieu)\.[0-9a-f]+\./.test(q.url) && !giu.has(q.url)) await kho.delete(q);
  return !!cu;
}
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(KHO).then(layMoi)); });
self.addEventListener("message", (e) => {   // trang đang mở hỏi có bản mới không: trả tên các tệp của bản mới nhất, trang tự so với tệp mình đang chạy
  if (e.data !== "kiem-tra" || !e.source) return;
  e.waitUntil(caches.open(KHO).then(async (kho) => { await layMoi(kho); const r = await kho.match(GOC); if (r) e.source.postMessage({ ban: [...(await r.text()).matchAll(/(?:src|href)="((?:ma|goi|kieu)\.[^"]+)"/g)].map((m) => m[1]).sort().join(" ") }); }).catch(() => {}));
});
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k !== KHO).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const q = e.request, u = q.url.split(/[?#]/)[0]; if (q.method !== "GET" || !u.startsWith(GOC)) return;
  if (q.mode === "navigate") {
    if (u !== GOC && u !== GOC + "index.html") return;
    e.respondWith(caches.open(KHO).then(async (kho) => (await kho.match(GOC)) || fetch(q)));
    e.waitUntil(caches.open(KHO).then(layMoi).then(async (moi) => { if (moi) (await self.clients.matchAll({ type: "window" })).forEach((c) => c.postMessage("ban-moi")); }).catch(() => {})); return;
  }
  if (!/\/(ma|goi|kieu)\.[0-9a-f]+\.|\/chu\/|\/doc-anh\/|\/icon-/.test(u)) return;
  e.respondWith(caches.open(KHO).then(async (kho) => { const c = await kho.match(q); if (c) return c; const r = await fetch(q); if (r.ok) kho.put(q, r.clone()); return r; }));
});
