/* ATELIER KANEIKO · 걷고, 머물고, 쓰다 — 공용 음악 재생기
   홈페이지·산행 블로그·여행 페이지가 이 파일 하나를 함께 씁니다.
   곡 목록은 data/music.json 에서 읽습니다. 곡을 추가할 때는 그 파일만 고치면 됩니다.
   - 켜 둔 상태, 곡, 재생 위치, 음량을 기억해서 페이지를 옮겨도 이어서 들려줍니다.
   - window.WalkMusic 으로 다른 화면에서 재생을 제어할 수 있습니다. */
(function () {
  if (window.WalkMusic) return;
  const script = document.currentScript;
  const BASE = script && script.src ? script.src.replace(/music\.js(\?.*)?$/, "") : "";
  const HOME = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? BASE : "https://atelierkaneiko.com/";
  const KEY = "walk-music";
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
  // 이전 버전의 기억값 옮겨 오기
  try { if (localStorage.getItem("walk-music-on") === "1" && !localStorage.getItem(KEY)) save({ on: true, pos: parseFloat(localStorage.getItem("walk-music-pos")) || 0 }); } catch (e) {}

  let state = Object.assign({ on: false, id: null, pos: 0, vol: 0.6 }, read());
  let tracks = [], theme = null, current = null, playing = false, saveT, fadeT, playCalledAt = 0;
  const subs = new Set();
  const audio = new Audio();
  audio.preload = "none"; audio.setAttribute("playsinline", ""); audio.volume = 0;

  // 아이폰은 음량 조절을 브라우저에 맡기지 않습니다(기기 버튼으로만 조절)
  const volWorks = (() => { const a = new Audio(); a.volume = 0.5; return a.volume === 0.5; })();
  const emit = () => subs.forEach(f => { try { f(api.state()); } catch (e) {} });
  const persist = () => { if (audio.currentTime > 0) state.pos = audio.currentTime; save(state); };

  function fade(to, ms, done) {
    clearInterval(fadeT);
    if (!volWorks) { if (done) done(); return; }
    const from = audio.volume, t0 = Date.now();
    fadeT = setInterval(() => { const k = Math.min(1, (Date.now() - t0) / ms); audio.volume = Math.max(0, Math.min(1, from + (to - from) * k)); if (k >= 1) { clearInterval(fadeT); done && done(); } }, 40);
  }
  function load(t, pos) {
    if (current && current.id === t.id && audio.src) return;
    current = t; state.id = t.id;
    audio.src = (/^https?:/.test(t.file) ? "" : HOME) + t.file;
    audio.preload = "auto";
    if (pos > 0) {
      const go = () => { try { audio.currentTime = Math.min(pos, Math.max(0, (audio.duration || pos + 2) - 1)); } catch (e) {} };
      audio.readyState >= 1 ? go() : audio.addEventListener("loadedmetadata", go, { once: true });
    }
  }
  function play(id) {
    const t = (id && tracks.find(x => x.id === id)) || current || tracks.find(x => x.id === state.id) || theme || tracks[0];
    if (!t) return Promise.resolve();
    const isNew = !(current && current.id === t.id);
    load(t, isNew && t.id === state.id ? state.pos : 0);
    if (isNew && t.id !== state.id) state.pos = 0;
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}
    const p = audio.play(); playCalledAt = Date.now();
    playing = true; state.on = true; save(state); paint(); emit();
    fade(state.vol, 1600);
    clearInterval(saveT); saveT = setInterval(() => { if (playing) persist(); }, 1000);
    if (p && p.catch) p.catch(() => { playing = false; paint(); emit(); });
    return p || Promise.resolve();
  }
  function pause() {
    playing = false; state.on = false; persist(); clearInterval(saveT); paint(); emit();
    fade(0, 500, () => audio.pause());
  }
  function step(dir) {
    if (!tracks.length) return;
    const i = Math.max(0, tracks.findIndex(t => current && t.id === current.id));
    const t = tracks[(i + dir + tracks.length) % tracks.length];
    state.pos = 0; state.id = t.id; current = null; play(t.id);
  }
  // 곡이 정말 끝났을 때만 다음 곡으로 넘어갑니다.
  // 아이패드·아이폰은 같은 사이트를 두 탭에서 동시에 틀면 한쪽 소리를 끊으면서 'ended'를 보내는데,
  // 그대로 다음 곡으로 넘기면 두 탭이 서로 끊어 가며 곡이 빠르게 바뀝니다. 그래서 끝까지 들었는지 확인합니다.
  let quickEnds = 0;
  audio.addEventListener("ended", () => {
    const d = audio.duration, t = audio.currentTime;
    const reallyEnded = d && isFinite(d) && t >= d - 1.5 && t > 3;
    if (!reallyEnded || ++quickEnds > 3) {
      if (!reallyEnded) quickEnds++;
      playing = false; state.on = false; persist(); clearInterval(saveT); paint(); emit();
      return;
    }
    step(1);
  });
  audio.addEventListener("playing", () => { setTimeout(() => { if (playing && audio.currentTime > 3) quickEnds = 0; }, 4000); });
  // 다른 탭이나 전화 등으로 기기가 소리를 멈추면 재생기 표시도 멈춤으로 맞춥니다.
  audio.addEventListener("pause", () => { if (playing && Date.now() - playCalledAt > 1500 && !audio.ended) { playing = false; persist(); clearInterval(saveT); paint(); emit(); } });
  audio.addEventListener("timeupdate", () => { emit(); paintProgress(); });
  addEventListener("pagehide", () => { if (playing) persist(); });
  // 영상이 재생되면 배경음악을 잠시 멈추고, 영상이 멈추거나 끝나면 다시 이어서 들려줍니다.
  let heldByVideo = false;
  document.addEventListener("play", e => {
    if (e.target && e.target.tagName === "VIDEO" && !e.target.muted && playing) { heldByVideo = true; pause(); state.on = true; save(state); }
  }, true);
  const release = e => {
    if (!e.target || e.target.tagName !== "VIDEO" || !heldByVideo) return;
    if ([...document.querySelectorAll("video")].some(v => !v.paused && !v.ended)) return;
    heldByVideo = false; play();
  };
  document.addEventListener("pause", release, true);
  document.addEventListener("ended", release, true);

  const api = {
    ready: null,
    get tracks() { return tracks; },
    play, pause, next: () => step(1), prev: () => step(-1),
    toggle(id) { if (playing && (!id || (current && current.id === id))) pause(); else play(id); },
    seek(sec) { if (!current) return; try { audio.currentTime = sec; } catch (e) {} persist(); emit(); paintProgress(); },
    setVolume(v) { state.vol = Math.max(0, Math.min(1, v)); if (volWorks) { clearInterval(fadeT); audio.volume = state.vol; } save(state); emit(); },
    volumeAdjustable: volWorks,
    mute(m) { audio.muted = !!m; emit(); },
    state() { return { playing, id: current ? current.id : state.id, time: audio.currentTime || 0, duration: audio.duration || (current && current.duration) || 0, vol: state.vol, muted: audio.muted }; },
    on(f) { subs.add(f); return () => subs.delete(f); },
    home: HOME
  };
  window.WalkMusic = api;

  // ── 작은 재생기 (오른쪽 아래) ──
  const css = document.createElement("style");
  css.textContent = `
.wm{position:fixed;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));z-index:9999;font:500 14px/1.3 "IBM Plex Sans KR","Noto Sans KR",system-ui,sans-serif;color:#ece5db}
.wm *{box-sizing:border-box}
.wm-bar{display:flex;align-items:center;gap:6px;padding:6px;border-radius:16px;background:rgba(20,18,16,.94);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(236,229,219,.12);box-shadow:0 12px 34px rgba(0,0,0,.32);max-width:calc(100vw - 24px)}
.wm button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;min-width:40px;height:44px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center}
.wm button:focus-visible,.wm input:focus-visible,.wm a:focus-visible{outline:2px solid #dca06a;outline-offset:2px}
.wm .wm-pp{background:#ece5db;color:#141210;width:44px;border-radius:50%}
.wm-cover{width:40px;height:40px;border-radius:8px;object-fit:cover;flex:none;background:#2a2622}
.wm-room{display:block;margin:10px 4px 2px;padding:10px 12px;border-radius:10px;text-align:center;font-size:13px;color:#C9744E;text-decoration:none;border:1px solid rgba(201,116,78,.35)}
.wm-room:hover{background:rgba(201,116,78,.1)}
.wm-title{max-width:200px;padding:0 10px 0 4px!important;justify-content:flex-start!important;gap:10px;overflow:hidden;text-align:left}
.wm-title .wm-n{display:flex;flex-direction:column;min-width:0}
.wm-title .wm-n b{font:400 14px "Noto Serif KR",serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wm-title .wm-n small{font-size:11px;color:#a89c8e;font-variant-numeric:tabular-nums}
.wm-bars{display:flex;align-items:flex-end;gap:2px;height:12px;flex:none}
.wm-bars i{width:3px;height:3px;background:#dca06a;border-radius:1px}
.wm-on .wm-bars i{animation:wmb 1.1s ease-in-out infinite}.wm-on .wm-bars i:nth-child(2){animation-delay:.2s}.wm-on .wm-bars i:nth-child(3){animation-delay:.4s}
@keyframes wmb{0%,100%{height:3px}50%{height:12px}}
.wm-panel{position:absolute;right:0;bottom:66px;width:min(330px,calc(100vw - 24px));padding:18px;border-radius:18px;background:rgba(20,18,16,.97);border:1px solid rgba(236,229,219,.12);box-shadow:0 16px 40px rgba(0,0,0,.4);display:none}
.wm-open .wm-panel{display:block;animation:wmp .25s ease-out}
@keyframes wmp{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.wm-art{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:10px;display:block;margin-bottom:14px;background:#2a2622}
.wm-k{font-size:12px;color:#a89c8e;letter-spacing:.08em}
.wm-t{font-family:"Noto Serif KR",serif;font-weight:400;font-size:20px;margin:4px 0 12px}
.wm-row{display:flex;align-items:center;gap:10px}
.wm-time{font-size:12px;color:#a89c8e;font-variant-numeric:tabular-nums;min-width:38px}
.wm input[type=range]{flex:1;accent-color:#dca06a;height:28px;min-width:0}
.wm-ctl{display:flex;justify-content:center;gap:12px;margin:6px 0 8px}
.wm-ctl button{width:44px;height:44px;border:1px solid rgba(236,229,219,.2);border-radius:50%}
.wm-ctl .wm-pp{width:54px;height:54px;border:0}
.wm-list{display:block;text-align:center;font-size:13px;color:#dca06a;margin-top:12px;text-decoration:none;padding:6px}
.wm-novol{font-size:12px;color:#a89c8e}
@media (prefers-reduced-motion:reduce){.wm-on .wm-bars i{animation:none;height:9px}.wm-open .wm-panel{animation:none}}
@media (max-width:420px){.wm-title{max-width:150px}.wm-panel .wm-art{display:none}}
.wm-pl{list-style:none;margin:14px 0 0;padding:12px 0 0;border-top:1px solid rgba(236,229,219,.12);display:grid;gap:2px}
.wm-pl-k{font-size:11px;letter-spacing:.14em;color:#a89c8e;margin:0 0 6px}
.wm .wm-pl button{width:100%;height:auto;min-height:44px;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:10px;text-align:left}
.wm .wm-pl button:hover{background:rgba(236,229,219,.06)}
.wm .wm-pl button[aria-current=true]{background:rgba(220,160,106,.14);color:#f3d6b8}
.wm-pl b{font:400 15px "Noto Serif KR",serif;display:flex;gap:8px;align-items:center}
.wm-pl em{font-style:normal;font-size:10.5px;letter-spacing:.06em;color:#dca06a;border:1px solid rgba(220,160,106,.5);border-radius:999px;padding:1px 7px}
.wm-pl small{font-size:12px;color:#a89c8e;font-variant-numeric:tabular-nums}
/* 머리글 안에 들어간 재생기 */
.wm.wm-dock{position:relative;right:auto;bottom:auto;z-index:60;color:var(--ink,#2a221c);min-width:0}
.wm-dock .wm-bar{background:transparent;backdrop-filter:none;-webkit-backdrop-filter:none;border:1px solid var(--line,rgba(0,0,0,.15));box-shadow:none;border-radius:999px;padding:3px 12px 3px 3px;gap:2px;max-width:100%}
.wm-dock button{height:36px;min-width:36px}
.wm-dock .wm-bar .wm-pp{width:34px;height:34px;min-width:34px;background:var(--ink,#2a221c);color:var(--bg,#f3ece1);font-size:11px}
.wm-dock .wm-cover{display:none}
.wm-dock .wm-title{max-width:none;min-width:0;padding:0 2px 0 8px!important}
.wm-dock .wm-title .wm-n b{font-size:13.5px}
.wm-dock .wm-title .wm-n small{display:none}
.wm-dock .wm-bars i{background:#C8714E}
.wm-dock:not(.wm-on) .wm-bars{display:none}
.wm-dock .wm-title .wm-n b{letter-spacing:-.01em}
.wm-dock .wm-panel{position:fixed;bottom:auto;right:auto;left:12px;top:120px;color:#ece5db;max-height:calc(100svh - 140px);overflow:auto;overscroll-behavior:contain}
.wm-dock .wm-panel .wm-art{display:none}
.wm-dock .wm-open .wm-panel,.wm-dock.wm-open .wm-panel{animation:wmd .22s ease-out}
@keyframes wmd{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}`;
  document.head.appendChild(css);
  const el = document.createElement("div");
  el.className = "wm";
  el.innerHTML = `
<div class="wm-panel" role="dialog" aria-label="음악 재생기">
  <img class="wm-art" data-r="art" alt="">
  <div class="wm-k">MUSIC · 계절의 음악</div>
  <div class="wm-t" data-r="t">—</div>
  <div class="wm-row"><span class="wm-time" data-r="c">0:00</span><input type="range" data-r="s" min="0" max="100" step="0.1" value="0" aria-label="재생 위치"><span class="wm-time" data-r="d" style="text-align:right">0:00</span></div>
  <div class="wm-ctl"><button type="button" data-r="prev" aria-label="이전 곡"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M7 5v14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M18 6L9.5 12 18 18z" fill="currentColor"/></svg></button><button type="button" class="wm-pp" data-r="pp2" aria-label="재생">▶</button><button type="button" data-r="next" aria-label="다음 곡"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M17 5v14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M6 6l8.5 6L6 18z" fill="currentColor"/></svg></button></div>
  <div class="wm-row" data-r="volrow"></div>
  <div class="wm-pl-wrap"><div class="wm-pl" data-r="pl" role="list" aria-label="재생목록"></div></div>
  <a class="wm-room" href="${HOME}#/music">음악 전시실 가기 →</a>
  <a class="wm-list" data-r="list" href="#">곡 이야기와 가사 보기 →</a>
</div>
<div class="wm-bar">
  <button type="button" class="wm-pp" data-r="pp" aria-label="재생">▶</button>
  <button type="button" class="wm-title" data-r="open" aria-expanded="false" aria-label="재생기 열기"><img class="wm-cover" data-r="cv" alt=""><span class="wm-n"><b data-r="name">음악 켜기</b><small data-r="mt">눌러서 듣기</small></span><span class="wm-bars" aria-hidden="true"><i></i><i></i><i></i></span></button>
</div>`;
  const $ = k => el.querySelector('[data-r="' + k + '"]');
  $("volrow").innerHTML = volWorks
    ? '<span class="wm-time" aria-hidden="true">음량</span><input type="range" data-r="v" min="0" max="1" step="0.01" aria-label="음량">'
    : '<span class="wm-novol">이 기기에서는 음량 버튼으로 조절해 주세요.</span>';
  const fmt = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  let dragging = false, started = false;
  function paint() {
    el.classList.toggle("wm-on", playing);
    const t = current || tracks.find(x => x.id === state.id) || theme;
    const name = t ? t.title : "음악";
    $("name").textContent = (playing || started || el.classList.contains("wm-dock")) ? name : "음악 켜기";
    $("t").textContent = name;
    const cv = t && t.cover ? HOME + "photos/thumb/" + t.cover + ".jpg" : "";
    if (cv && $("cv").getAttribute("src") !== cv) { $("cv").src = cv; $("art").src = HOME + "photos/" + t.cover + ".jpg"; }
    ["pp", "pp2"].forEach(k => { $(k).textContent = playing ? "❚❚" : "▶"; $(k).setAttribute("aria-label", playing ? "일시 정지" : "재생"); });
    if ($("v")) $("v").value = state.vol;
    const pl = $("pl"), cid = t && t.id;
    if (pl && tracks.length) {
      const key = tracks.map(x => x.id).join() + "|" + cid + "|" + playing;
      if (pl.dataset.key !== key) {
        pl.dataset.key = key;
        pl.innerHTML = '<div class="wm-pl-k">재생목록 · ' + tracks.length + '곡</div>' + tracks.map(x => '<button type="button" role="listitem" data-id="' + x.id + '" aria-current="' + (x.id === cid) + '"><b>' + (x.id === cid && playing ? '❚❚ ' : '') + x.title.replace(/[<>&]/g, "") + (x.theme ? ' <em>타이틀곡</em>' : '') + '</b><small>' + fmt(x.duration) + '</small></button>').join("");
      }
    }
    paintProgress();
  }
  function paintProgress() {
    if (dragging) return;
    const d = audio.duration || (current && current.duration) || 0, t = audio.currentTime || 0;
    $("c").textContent = fmt(t); $("d").textContent = fmt(d);
    $("mt").textContent = (playing || started) ? fmt(t) + " / " + fmt(d) : "눌러서 듣기";
    $("s").value = d ? (t / d) * 100 : 0;
  }
  $("pp").onclick = $("pp2").onclick = () => { started = true; api.toggle(); };
  $("prev").onclick = () => api.prev(); $("next").onclick = () => api.next();
  $("open").onclick = () => { const o = el.classList.toggle("wm-open"); $("open").setAttribute("aria-expanded", o); if (o) place(); };
  function place() {
    if (!el.classList.contains("wm-dock")) return;
    const r = el.getBoundingClientRect(), pn = el.querySelector(".wm-panel");
    pn.style.top = Math.round(r.bottom + 10) + "px";
    pn.style.left = Math.max(12, Math.min(r.left, innerWidth - pn.offsetWidth - 12)) + "px";
  }
  addEventListener("resize", place); addEventListener("scroll", () => { if (el.classList.contains("wm-open")) place(); }, { passive: true });
  el.addEventListener("click", e => { const b = e.target.closest(".wm-pl button"); if (!b) return; started = true; const id = b.dataset.id; if (current && current.id === id && playing) pause(); else play(id); });
  $("s").addEventListener("input", () => { dragging = true; const d = audio.duration || 0; $("c").textContent = fmt(d * $("s").value / 100); });
  $("s").addEventListener("change", () => { dragging = false; const d = audio.duration || 0; if (d) api.seek(d * $("s").value / 100); });
  el.addEventListener("input", e => { if (e.target.getAttribute("data-r") === "v") api.setVolume(parseFloat(e.target.value)); });
  $("list").href = HOME + "#/music";
  document.addEventListener("click", e => { if (!el.contains(e.target)) { el.classList.remove("wm-open"); $("open").setAttribute("aria-expanded", "false"); } });
  addEventListener("keydown", e => { if (e.key === "Escape") el.classList.remove("wm-open"); });
  const mount = () => { const dock = document.querySelector("[data-wm-dock]"); if (dock) { el.classList.add("wm-dock"); dock.appendChild(el); } else document.body.appendChild(el); paint(); };
  document.body ? mount() : document.addEventListener("DOMContentLoaded", mount);

  // ── 곡 목록 불러오기, 켜 두었다면 이어서 재생 ──
  api.ready = fetch(HOME + "data/music.json", { cache: "no-cache" }).then(r => r.json()).then(d => {
    tracks = d.tracks || []; theme = tracks.find(t => t.theme) || tracks[0];
    // 새로 방문하면(브라우저 탭을 새로 열면) 언제나 타이틀곡부터 시작합니다.
    // 같은 방문 안에서 페이지를 옮길 때만 듣던 곡과 위치를 이어 갑니다.
    let fresh = true;
    try { fresh = !sessionStorage.getItem("walk-music-visit"); sessionStorage.setItem("walk-music-visit", "1"); } catch (e) {}
    if (theme && (fresh || !tracks.find(x => x.id === state.id))) { state.id = theme.id; state.pos = 0; save(state); }
    paint(); emit();
    if (state.on) {
      started = true;
      const p = play(state.id);
      if (p && p.catch) p.catch(() => {
        state.on = true; save(state);
        const resume = e => { off(); if (!playing && !el.contains(e.target)) play(); };
        const off = () => ["pointerdown", "keydown", "touchstart"].forEach(k => removeEventListener(k, resume, true));
        ["pointerdown", "keydown", "touchstart"].forEach(k => addEventListener(k, resume, true));
      });
    }
    return tracks;
  }).catch(() => []);
})();
