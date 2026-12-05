// ATELIER KANEIKO — 방명록 「머문 흔적」 API
// 정적 파일은 그대로 내보내고, /api/traces 만 이 코드가 처리합니다.
// 글은 Durable Object(SQLite)에 저장되고, 작가가 승인한 글만 공개됩니다.
import { DurableObject } from "cloudflare:workers";

const MAX_NAME = 20, MAX_TEXT = 200, MAX_REPLY = 120, PER_IP = 3, WINDOW = 10 * 60 * 1000;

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
  }
  visit(day, vid, path) {
    this.sql.exec("INSERT OR IGNORE INTO visits(day, vid) VALUES (?, ?)", day, vid);
    this.sql.exec("INSERT OR IGNORE INTO visitors(vid, first) VALUES (?, ?)", vid, day);
    this.sql.exec("INSERT INTO views(day, path, n) VALUES (?, ?, 1) ON CONFLICT(day, path) DO UPDATE SET n = n + 1", day, path);
    return { ok: true };
  }
  forget(vid) {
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
      items: this.sql.exec("SELECT path, SUM(n) AS c FROM views WHERE day >= ? AND instr(path, '/') > 0 GROUP BY path ORDER BY c DESC LIMIT 10", since30).toArray()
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

function authed(req, env) {
  const key = env.ADMIN_KEY;
  if (!key) return null; // 관리 키가 아직 없음
  const got = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (got.length !== key.length) return false;
  let diff = 0; for (let i = 0; i < key.length; i++) diff |= key.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}

const clean = s => String(s || "").replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").replace(/\s+\n/g, "\n").trim();

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const store = env.TRACES.get(env.TRACES.idFromName("main"));
    const kst = off => new Date(Date.now() + 9 * 3600e3 - off * 864e5).toISOString().slice(0, 10);

    // 방문 기록 (작가 기기는 보내지 않음)
    if (url.pathname === "/api/visit" && req.method === "POST") {
      const ua = req.headers.get("user-agent") || "";
      if (/bot|crawl|spider|slurp|headless|preview|facebookexternalhit|kakaotalk-scrap|yeti|daum/i.test(ua)) return json({ ok: true });
      let b; try { b = await req.json(); } catch { return json({ ok: false }, 400); }
      const vid = String(b.vid || "").replace(/[^a-z0-9]/gi, "").slice(0, 24);
      const path = String(b.path || "home").replace(/[^a-z0-9\-\/]/gi, "").slice(0, 80) || "home";
      if (vid.length < 8) return json({ ok: false }, 400);
      return json(await store.visit(kst(0), vid, path));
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
      return json(await store.stats(kst(0), kst(6), kst(29)));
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
