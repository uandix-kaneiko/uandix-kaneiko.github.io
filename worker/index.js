// ATELIER KANEIKO — 방명록 「머문 흔적」 API
// 정적 파일은 그대로 내보내고, /api/traces 만 이 코드가 처리합니다.
// 글은 Durable Object(SQLite)에 저장되고, 작가가 승인한 글만 공개됩니다.
import { DurableObject } from "cloudflare:workers";

const MAX_NAME = 20, MAX_TEXT = 200, MAX_REPLY = 120, PER_IP = 3, WINDOW = 10 * 60 * 1000;

// 실제로 본 것으로 세는 기준(초): 글은 이만큼 머물고 끝까지, 사진은 크게 열어 이만큼
const READ_SEC = 10, LOOK_SEC = 5;

export class Traces extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS traces(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, text TEXT NOT NULL, season INTEGER NOT NULL DEFAULT 2,
      status TEXT NOT NULL DEFAULT 'pending', created INTEGER NOT NULL, who TEXT)`);
    // 작가의 한 줄 답글 (나중에 추가된 칸)
    try { this.sql.exec("ALTER TABLE traces ADD COLUMN reply TEXT"); } catch (e) {}
    // 방문 수 (이름·IP 없이, 기기마다 만든 임의 번호만)
    this.sql.exec("CREATE TABLE IF NOT EXISTS visits(day TEXT NOT NULL, vid TEXT NOT NULL, PRIMARY KEY(day, vid))");
    this.sql.exec("CREATE TABLE IF NOT EXISTS visitors(vid TEXT PRIMARY KEY, first TEXT NOT NULL)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS views(day TEXT NOT NULL, path TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day, path))");
    // 사진·글을 실제로 보았는지 (sec: 머문 초 합계, best: 한 번에 가장 오래 머문 초, fin: 글 끝까지 내려감)
    // 날마다 방문 기록: 누가(임의 번호) 어디를 어떤 순서로 들렀는지. 30일만 보관, IP·이름 없음
    this.sql.exec("CREATE TABLE IF NOT EXISTS hits(id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, t INTEGER NOT NULL, vid TEXT NOT NULL, path TEXT NOT NULL, dev TEXT, src TEXT)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS hits_day ON hits(day, vid, t)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS reads(day TEXT NOT NULL, vid TEXT NOT NULL, path TEXT NOT NULL, sec INTEGER NOT NULL DEFAULT 0, best INTEGER NOT NULL DEFAULT 0, fin INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day, vid, path))");
  }
  visit(day, vid, path, dev, src, old) {
    this.sql.exec("INSERT INTO hits(day, t, vid, path, dev, src) VALUES (?, ?, ?, ?, ?, ?)", day, Date.now(), vid, path, dev || null, src || null);
    if (Math.random() < 0.05) this.sql.exec("DELETE FROM hits WHERE day < ?", old);
    this.sql.exec("INSERT OR IGNORE INTO visits(day, vid) VALUES (?, ?)", day, vid);
    this.sql.exec("INSERT OR IGNORE INTO visitors(vid, first) VALUES (?, ?)", vid, day);
    this.sql.exec("INSERT INTO views(day, path, n) VALUES (?, ?, 1) ON CONFLICT(day, path) DO UPDATE SET n = n + 1", day, path);
    return { ok: true };
  }
  read(day, vid, path, add, sec, end) {
    // 글은 "한 번 열었을 때" 오래 머물고 끝까지 간 경우만 읽은 것으로 봅니다
    this.sql.exec("INSERT INTO reads(day, vid, path, sec, best, fin) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(day, vid, path) DO UPDATE SET sec = sec + excluded.sec, best = MAX(best, excluded.best), fin = MAX(fin, excluded.fin)",
      day, vid, path, add, sec, end ? sec : 0);
    return { ok: true };
  }
  // 작품마다: 연 사람 · 본(읽은) 사람 · 보통 머문 시간(가운데 값)
  works(since) {
    const m = {};
    for (const r of this.sql.exec("SELECT path, vid, SUM(sec) AS sec, MAX(best) AS best, MAX(fin) AS fin FROM reads WHERE day >= ? GROUP BY path, vid", since)) {
      const w = m[r.path] = m[r.path] || { path: r.path, opened: 0, seen: 0, t: [] };
      w.opened++; w.t.push(r.sec);
      if (r.path.startsWith("literature/") ? r.fin >= READ_SEC : r.best >= LOOK_SEC) w.seen++;
    }
    return {
      from: this.sql.exec("SELECT MIN(day) AS d FROM reads").one().d,
      list: Object.values(m).map(({ t, ...w }) => { t.sort((a, b) => a - b); const h = t.length >> 1; return { ...w, sec: Math.round(t.length % 2 ? t[h] : (t[h - 1] + t[h]) / 2) }; })
    };
  }
  log(day) {
    const rows = this.sql.exec("SELECT vid, t, path, dev, src FROM hits WHERE day = ? ORDER BY vid, t", day).toArray();
    const reads = {}; for (const r of this.sql.exec("SELECT vid, path, sec FROM reads WHERE day = ?", day)) reads[r.vid + " " + r.path] = r.sec;
    const first = {}; for (const r of this.sql.exec("SELECT v.vid, v.first FROM visitors v JOIN (SELECT DISTINCT vid FROM hits WHERE day = ?) h ON h.vid = v.vid", day)) first[r.vid] = r.first;
    const m = {};
    for (const r of rows) {
      const g = m[r.vid] = m[r.vid] || { first: first[r.vid] === day, since: first[r.vid] || day, dev: r.dev, src: r.src, hits: [] };
      if (!g.src && r.src) g.src = r.src;
      g.hits.push({ t: r.t, path: r.path, sec: reads[r.vid + " " + r.path] || 0 });
    }
    return { day, days: this.sql.exec("SELECT day, COUNT(DISTINCT vid) AS c FROM hits GROUP BY day ORDER BY day DESC LIMIT 30").toArray(), people: Object.values(m).sort((a, b) => a.hits[0].t - b.hits[0].t) };
  }
  forget(vid) {
    this.sql.exec("DELETE FROM hits WHERE vid = ?", vid);
    this.sql.exec("DELETE FROM reads WHERE vid = ?", vid);
    this.sql.exec("DELETE FROM visits WHERE vid = ?", vid);
    this.sql.exec("DELETE FROM visitors WHERE vid = ?", vid);
    return { ok: true };
  }
  stats(today, since7, since30) {
    const one = q => this.sql.exec(q[0], ...q.slice(1)).one().c;
    return {
      today: one(["SELECT COUNT(*) AS c FROM visits WHERE day = ?", today]),
      week: one(["SELECT COUNT(DISTINCT vid) AS c FROM visits WHERE day >= ?", since7]),
      total: one(["SELECT COUNT(*) AS c FROM visitors"]),
      visits: one(["SELECT COUNT(*) AS c FROM visits"]),
      days: this.sql.exec("SELECT day, COUNT(*) AS c FROM visits WHERE day >= ? GROUP BY day ORDER BY day", since30).toArray(),
      rooms: this.sql.exec("SELECT CASE WHEN instr(path, '/') > 0 THEN substr(path, 1, instr(path, '/') - 1) ELSE path END AS room, SUM(n) AS c FROM views WHERE day >= ? GROUP BY room ORDER BY c DESC", since30).toArray(),
      items: this.sql.exec("SELECT path, SUM(n) AS c FROM views WHERE day >= ? AND instr(path, '/') > 0 GROUP BY path ORDER BY c DESC LIMIT 10", since30).toArray(),
      works: this.works(since30)
    };
  }
  list(status) {
    return this.sql.exec("SELECT id, name, text, season, created, reply FROM traces WHERE status = ? ORDER BY created DESC LIMIT 300", status).toArray();
  }
  add(name, text, season, who) {
    const now = Date.now();
    const recent = this.sql.exec("SELECT COUNT(*) AS c FROM traces WHERE who = ? AND created > ?", who, now - WINDOW).one().c;
    if (recent >= PER_IP) return { error: "잠시 뒤에 다시 남겨 주세요." };
    this.sql.exec("INSERT INTO traces(name, text, season, status, created, who) VALUES (?, ?, ?, 'pending', ?, ?)", name, text, season, now, who);
    return { ok: true };
  }
  approve(id) { this.sql.exec("UPDATE traces SET status = 'approved' WHERE id = ?", id); return { ok: true }; }
  hide(id) { this.sql.exec("UPDATE traces SET status = 'pending' WHERE id = ?", id); return { ok: true }; }
  setReply(id, reply) { this.sql.exec("UPDATE traces SET reply = ? WHERE id = ?", reply || null, id); return { ok: true }; }
  remove(id) { this.sql.exec("DELETE FROM traces WHERE id = ?", id); return { ok: true }; }
  // ── 가족 방명록 (family/yufuin) : 가족 키를 아는 사람만 ──
  famInit() {
    if (this._fam) return; this._fam = true;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS fam_posts(id INTEGER PRIMARY KEY AUTOINCREMENT, trip TEXT NOT NULL, who TEXT NOT NULL, day INTEGER NOT NULL DEFAULT 0, msg TEXT NOT NULL DEFAULT '', likes INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS fam_photos(id INTEGER PRIMARY KEY AUTOINCREMENT, post INTEGER NOT NULL, mime TEXT NOT NULL, data BLOB NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS fam_fail(who TEXT NOT NULL, at INTEGER NOT NULL)`);
  }
  famFailed(who) { this.famInit(); this.sql.exec("INSERT INTO fam_fail(who, at) VALUES (?, ?)", who, Date.now()); return { ok: true }; }
  famBlocked(who) {
    this.famInit(); const since = Date.now() - 10 * 60 * 1000;
    this.sql.exec("DELETE FROM fam_fail WHERE at < ?", since);
    return this.sql.exec("SELECT COUNT(*) AS c FROM fam_fail WHERE who = ?", who).one().c >= 10;
  }
  famList(trip) {
    this.famInit();
    const posts = this.sql.exec("SELECT id, who, day, msg, likes, created FROM fam_posts WHERE trip = ? ORDER BY created DESC LIMIT 500", trip).toArray();
    const ph = this.sql.exec("SELECT p.id, p.post FROM fam_photos p JOIN fam_posts f ON f.id = p.post WHERE f.trip = ? ORDER BY p.id", trip).toArray();
    for (const x of posts) x.photos = ph.filter(y => y.post === x.id).map(y => y.id);
    return { posts };
  }
  famAdd(trip, who, day, msg, photos) {
    this.famInit();
    const recent = this.sql.exec("SELECT COUNT(*) AS c FROM fam_posts WHERE trip = ? AND created > ?", trip, Date.now() - 60 * 1000).one().c;
    if (recent >= 10) return { error: "잠시 뒤에 다시 올려 주세요." };
    const id = this.sql.exec("INSERT INTO fam_posts(trip, who, day, msg, created) VALUES (?, ?, ?, ?, ?) RETURNING id", trip, who, day, msg, Date.now()).one().id;
    for (const p of photos) this.sql.exec("INSERT INTO fam_photos(post, mime, data) VALUES (?, ?, ?)", id, p.mime, p.data);
    return { ok: true, id };
  }
  famPhoto(trip, id) {
    this.famInit();
    const r = this.sql.exec("SELECT p.mime, p.data FROM fam_photos p JOIN fam_posts f ON f.id = p.post WHERE p.id = ? AND f.trip = ?", id, trip).toArray()[0];
    return r || null;
  }
  famLike(trip, id) { this.famInit(); this.sql.exec("UPDATE fam_posts SET likes = likes + 1 WHERE id = ? AND trip = ?", id, trip); return { ok: true }; }
  famRemove(trip, id) {
    this.famInit();
    const ok = this.sql.exec("SELECT COUNT(*) AS c FROM fam_posts WHERE id = ? AND trip = ?", id, trip).one().c;
    if (!ok) return { error: "없는 글이에요." };
    this.sql.exec("DELETE FROM fam_photos WHERE post = ?", id); this.sql.exec("DELETE FROM fam_posts WHERE id = ?", id); return { ok: true };
  }
  // 백업: 방명록 글 전체 (IP 흔적 'who'는 빼고) + 날짜별 방문 수
  exportAll() {
    return {
      traces: this.sql.exec("SELECT id, name, text, season, status, created, reply FROM traces ORDER BY created").toArray(),
      visitsByDay: this.sql.exec("SELECT day, COUNT(*) AS c FROM visits GROUP BY day ORDER BY day").toArray()
    };
  }
  // 복원: 같은 번호의 글이 이미 있으면 건너뜀 (덮어쓰지 않음)
  importAll(rows) {
    const before = this.sql.exec("SELECT COUNT(*) AS c FROM traces").one().c;
    for (const r of rows) {
      this.sql.exec("INSERT OR IGNORE INTO traces(id, name, text, season, status, created, reply) VALUES (?, ?, ?, ?, ?, ?, ?)",
        r.id, r.name, r.text, r.season, r.status, r.created, r.reply);
    }
    const after = this.sql.exec("SELECT COUNT(*) AS c FROM traces").one().c;
    return { ok: true, added: after - before };
  }
}

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

async function hash(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].slice(0, 12).map(x => x.toString(16).padStart(2, "0")).join("");
}

function famAuthed(req, env) {
  const key = env.FAMILY_KEY;
  if (!key) return null; // 가족 키가 아직 없음
  const got = req.headers.get("x-family-key") || "";
  if (got.length !== key.length) return false;
  let diff = 0; for (let i = 0; i < key.length; i++) diff |= key.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}

function authed(req, env) {
  const key = env.ADMIN_KEY;
  if (!key) return null; // 관리 키가 아직 없음
  const got = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (got.length !== key.length) return false;
  let diff = 0; for (let i = 0; i < key.length; i++) diff |= key.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}

const BOT = /bot|crawl|spider|slurp|headless|preview|facebookexternalhit|kakaotalk-scrap|yeti|daum/i;

const clean = s => String(s || "").replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").replace(/\s+\n/g, "\n").trim();

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const store = env.TRACES.get(env.TRACES.idFromName("main"));
    const kst = off => new Date(Date.now() + 9 * 3600e3 - off * 864e5).toISOString().slice(0, 10);

    // 방문 기록 (작가 기기는 보내지 않음)
    if (url.pathname === "/api/visit" && req.method === "POST") {
      const ua = req.headers.get("user-agent") || "";
      if (BOT.test(ua)) return json({ ok: true });
      let b; try { b = await req.json(); } catch { return json({ ok: false }, 400); }
      const vid = String(b.vid || "").replace(/[^a-z0-9]/gi, "").slice(0, 24);
      const path = String(b.path || "home").replace(/[^a-z0-9\-\/]/gi, "").slice(0, 80) || "home";
      if (vid.length < 8) return json({ ok: false }, 400);
      const dev = /ipad|tablet/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua)) ? "태블릿" : /mobi|iphone|android/i.test(ua) ? "휴대폰" : "PC";
      let src = ""; try { const h = new URL(String(b.ref || "")).hostname.replace(/^www\./, ""); if (h && !/atelierkaneiko\.com$/.test(h)) src = h.slice(0, 60); } catch (e) {}
      if (!src && /kakaotalk/i.test(ua)) src = "kakaotalk";
      return json(await store.visit(kst(0), vid, path, dev, src, kst(30)));
    }
    // 사진·글에 머문 시간 (작가 기기는 보내지 않음)
    if (url.pathname === "/api/read" && req.method === "POST") {
      const ua = req.headers.get("user-agent") || "";
      if (BOT.test(ua)) return json({ ok: true });
      let b; try { b = await req.json(); } catch { return json({ ok: false }, 400); }
      const vid = String(b.vid || "").replace(/[^a-z0-9]/gi, "").slice(0, 24), path = String(b.path || "");
      const num = v => Math.max(0, Math.min(600, Math.floor(Number(v) || 0)));
      if (vid.length < 8 || !/^(photo|literature)\/[a-z0-9-]{1,70}$/i.test(path)) return json({ ok: false }, 400);
      return json(await store.read(kst(0), vid, path, num(b.add), num(b.sec), b.end === true));
    }
    if (url.pathname === "/api/stats") {
      const a0 = authed(req, env);
      if (a0 === null) return json({ error: "관리 키가 아직 설정되지 않았어요." }, 503);
      if (!a0) return json({ error: "관리 키가 맞지 않아요." }, 401);
      if (req.method === "POST") { // 이 기기를 작가 기기로: 지금까지 센 방문에서도 빼기
        let b; try { b = await req.json(); } catch { b = {}; }
        const vid = String(b.vid || "").replace(/[^a-z0-9]/gi, "").slice(0, 24);
        if (vid) await store.forget(vid);
        return json({ ok: true });
      }
      if (url.searchParams.get("log") !== null) {
        const d = url.searchParams.get("log"); return json(await store.log(/^\d{4}-\d{2}-\d{2}$/.test(d) ? d : kst(0)));
      }
      return json(await store.stats(kst(0), kst(6), kst(29)));
    }
    // 가족 방명록 — /api/family/<여행>/...  (가족 키 필요, 사진은 이 저장소에만 보관)
    if (url.pathname.startsWith("/api/family/")) {
      const parts = url.pathname.split("/").slice(3);            // [trip, ...]
      const trip = (parts[0] || "").replace(/[^a-z0-9-]/g, "").slice(0, 30);
      if (!trip) return json({ error: "없는 주소예요." }, 404);
      const ip = await hash("fam" + (req.headers.get("cf-connecting-ip") || "x"));
      if (await store.famBlocked(ip)) return json({ error: "비밀번호를 여러 번 틀렸어요. 10분 뒤에 다시 해 주세요." }, 429);
      const ok = famAuthed(req, env);
      if (ok === null) return json({ error: "가족 키가 아직 설정되지 않았어요." }, 503);
      if (!ok) { await store.famFailed(ip); return json({ error: "가족 비밀번호가 맞지 않아요." }, 401); }
      const sub = parts.slice(1).join("/");
      if (req.method === "GET" && sub === "posts") return json(await store.famList(trip));
      if (req.method === "POST" && sub === "posts") {
        let b; try { b = await req.json(); } catch { return json({ error: "잘못된 요청이에요." }, 400); }
        const who = clean(b.who).slice(0, 12), msg = clean(b.msg).slice(0, 500);
        const dv = parseInt(b.day, 10), day = dv >= 0 && dv <= 9 ? dv : 0;
        const photos = [];
        for (const d of (Array.isArray(b.photos) ? b.photos : []).slice(0, 4)) {
          const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(d || ""));
          if (!m) continue;
          const bin = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0));
          if (bin.byteLength > 1800000) return json({ error: "사진이 너무 커요." }, 413);
          photos.push({ mime: m[1], data: bin.buffer });
        }
        if (!who) return json({ error: "이름을 골라 주세요." }, 400);
        if (!msg && !photos.length) return json({ error: "글이나 사진을 하나 이상 넣어 주세요." }, 400);
        const r = await store.famAdd(trip, who, day, msg, photos);
        return json(r, r.error ? 429 : 200);
      }
      const ph = sub.match(/^photo\/(\d+)$/);
      if (req.method === "GET" && ph) {
        const r = await store.famPhoto(trip, Number(ph[1]));
        if (!r) return json({ error: "없는 사진이에요." }, 404);
        return new Response(r.data, { headers: { "content-type": r.mime, "cache-control": "private, max-age=86400" } });
      }
      const lk = sub.match(/^posts\/(\d+)\/like$/);
      if (req.method === "POST" && lk) return json(await store.famLike(trip, Number(lk[1])));
      const dl = sub.match(/^posts\/(\d+)$/);
      if (req.method === "DELETE" && dl) return json(await store.famRemove(trip, Number(dl[1])));
      return json({ error: "없는 주소예요." }, 404);
    }
    if (!url.pathname.startsWith("/api/traces")) return env.ASSETS.fetch(req);
    const rest = url.pathname.replace(/^\/api\/traces\/?/, "");

    // 공개 목록
    if (req.method === "GET" && rest === "") return json({ traces: await store.list("approved") });

    // 새 글 남기기 (승인 전까지 비공개)
    if (req.method === "POST" && rest === "") {
      let b; try { b = await req.json(); } catch { return json({ error: "잘못된 요청이에요." }, 400); }
      if (b.website) return json({ ok: true });                 // 자동 등록 함정 칸
      if (!b.t || Date.now() - Number(b.t) < 3000) return json({ error: "조금만 천천히 남겨 주세요." }, 400);
      const name = clean(b.name).slice(0, MAX_NAME), text = clean(b.text).slice(0, MAX_TEXT);
      const sv = parseInt(b.season, 10), season = sv >= 0 && sv <= 3 ? sv : 4; // 4 = 고르지 않음
      if (!name || !text) return json({ error: "이름과 남기실 말을 적어 주세요." }, 400);
      if (/https?:\/\/|www\.|\.com\b|\.kr\b/i.test(text + name)) return json({ error: "링크는 남길 수 없어요." }, 400);
      const who = await hash((req.headers.get("cf-connecting-ip") || "x") + (env.ADMIN_KEY || "salt"));
      const r = await store.add(name, text, season, who);
      return json(r, r.error ? 429 : 200);
    }

    // 관리 (작가 전용)
    const a = authed(req, env);
    if (a === null) return json({ error: "관리 키가 아직 설정되지 않았어요." }, 503);
    if (!a) return json({ error: "관리 키가 맞지 않아요." }, 401);
    if (req.method === "GET" && rest === "export") {
      const data = await store.exportAll();
      return json({ site: "atelierkaneiko.com", kind: "traces-backup", version: 1, exportedAt: new Date().toISOString(), ...data });
    }
    if (req.method === "POST" && rest === "import") {
      let b; try { b = await req.json(); } catch { return json({ error: "백업 파일을 읽지 못했어요." }, 400); }
      if (!b || b.kind !== "traces-backup" || !Array.isArray(b.traces)) return json({ error: "머문 흔적 백업 파일이 아니에요." }, 400);
      const rows = b.traces.filter(r => Number.isInteger(r.id) && r.name && r.text).map(r => ({
        id: r.id, name: clean(r.name).slice(0, MAX_NAME), text: clean(r.text).slice(0, MAX_TEXT),
        season: Number.isInteger(r.season) ? r.season : 4, status: r.status === "approved" ? "approved" : "pending",
        created: Number(r.created) || Date.now(), reply: r.reply ? clean(r.reply).slice(0, MAX_REPLY) : null }));
      return json(await store.importAll(rows));
    }
    if (req.method === "GET" && rest === "pending") return json({ pending: await store.list("pending"), approved: await store.list("approved") });
    const m = rest.match(/^(\d+)\/(approve|hide)$/);
    if (req.method === "POST" && m) return json(await store[m[2]](Number(m[1])));
    const rp = rest.match(/^(\d+)\/reply$/);
    if (req.method === "POST" && rp) {
      let b; try { b = await req.json(); } catch { return json({ error: "잘못된 요청이에요." }, 400); }
      return json(await store.setReply(Number(rp[1]), clean(b.reply).slice(0, MAX_REPLY)));
    }
    const d = rest.match(/^(\d+)$/);
    if (req.method === "DELETE" && d) return json(await store.remove(Number(d[1])));
    return json({ error: "없는 주소예요." }, 404);
  }
};
