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
@keyframes wmd{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
/* ── 전시 사운드트랙 카드 (2026.12) ── */
.wm{--wm-bg:var(--paper,#f7f2ea);--wm-ink:var(--ink,#2a211a);--wm-mute:var(--mute,#6f6255);--wm-line:var(--line,rgba(42,33,26,.16));--wm-on:#6b5646;--wm-off:rgba(107,86,70,.28);--wm-arm:#a8916a;--wm-arm2:#cdbb98;--wm-lab:#efe6d6;--wm-vin:#1d1a18}
[data-light=white] .wm{--wm-on:#2b2622;--wm-off:rgba(43,38,34,.2);--wm-lab:#f4f1ec}
[data-light=dark] .wm{--wm-on:#d6c2a2;--wm-off:rgba(214,194,162,.24);--wm-arm:#b9a27a;--wm-arm2:#5b5245;--wm-lab:#d9ccb6;--wm-vin:#0b0a09}
.wm .wm-panel,.wm-dock .wm-panel{width:min(460px,calc(100vw - 24px));padding:22px 22px 16px;border-radius:20px;background:var(--wm-bg);color:var(--wm-ink);border:1px solid var(--wm-line);box-shadow:0 0 0 5px color-mix(in srgb,var(--wm-bg) 70%,transparent),0 22px 48px rgba(30,22,16,.22)}
.wm-panel .wm-art{display:none!important}
.wm-hd{display:flex;align-items:center;gap:12px;margin-bottom:12px}
.wm-mk{position:relative;width:50px;aspect-ratio:280/122;flex:none}.wm-mk i,.wm-mk img{position:absolute;inset:0;width:100%;height:100%}.wm-mk i{background:var(--wm-ink);-webkit-mask-size:contain;mask-size:contain;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:center;mask-position:center;opacity:.85}.wm-mk img{object-fit:contain}
.wm-hd-t{min-width:0}
.wm-panel .wm-k{font:500 11px/1.4 "Cormorant Garamond",Georgia,serif;letter-spacing:.16em;color:var(--wm-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wm-panel .wm-k span{color:var(--wm-mute);margin:0 3px}
.wm-panel .wm-t{margin:3px 0 0;display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.wm-panel .wm-t b{font:400 18px/1.3 "Gowun Batang","Noto Serif KR",serif}
.wm-panel .wm-t i{font:italic 400 14px "Cormorant Garamond",Georgia,serif;color:var(--wm-mute)}
.wm-wave{position:relative;height:60px;margin:14px 0 4px}
.wm-wave svg{position:absolute;inset:0;width:100%;height:100%;fill:var(--wm-off)}
.wm-wv-on{position:absolute;inset:0;clip-path:inset(0 100% 0 0)}
.wm-wv-on svg{fill:var(--wm-on)}
.wm-head{position:absolute;top:50%;width:11px;height:11px;margin:-5.5px 0 0 -5.5px;border-radius:50%;background:var(--wm-on);box-shadow:0 0 0 3px var(--wm-bg);left:0;pointer-events:none}
.wm .wm-wave input[type=range]{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
.wm-tm{display:flex;justify-content:space-between;font:400 13px "Cormorant Garamond",Georgia,serif;color:var(--wm-mute);font-variant-numeric:tabular-nums}
.wm-panel .wm-ctl{display:flex;align-items:center;justify-content:center;gap:clamp(14px,5vw,26px);margin:10px 0 6px}
.wm .wm-ctl .wm-sk{width:50px;height:50px;border:1px solid var(--wm-line);border-radius:50%;color:var(--wm-ink)}
.wm-sk svg{width:19px;height:19px}
.wm-vinyl{position:relative;width:96px;height:96px}
.wm .wm-disc,.wm .wm-ctl .wm-pp.wm-disc{position:relative;width:96px;height:96px;border-radius:50%;background:none;color:var(--wm-vin);border:0;isolation:isolate;box-shadow:0 8px 18px rgba(20,14,10,.28)}
.wm-disc::before,.wm-mini::before{content:"";position:absolute;inset:0;border-radius:50%;z-index:-2;background:conic-gradient(from 20deg,rgba(255,255,255,.0),rgba(255,255,255,.13) 8%,rgba(255,255,255,0) 18%,rgba(255,255,255,0) 50%,rgba(255,255,255,.1) 58%,rgba(255,255,255,0) 68%),repeating-radial-gradient(circle,var(--wm-vin) 0 1.4px,#2b2724 1.6px 2.4px),var(--wm-vin)}
.wm-disc::after,.wm-mini::after{content:"";position:absolute;inset:31%;border-radius:50%;z-index:-1;background:var(--wm-lab);box-shadow:inset 0 0 0 2px rgba(0,0,0,.08)}
.wm-disc svg{width:24px;height:24px;position:relative}
.wm-on .wm-disc::before,.wm-on .wm-mini::before{animation:wmspin 3.6s linear infinite}
@keyframes wmspin{to{transform:rotate(360deg)}}
.wm-arm{position:absolute;right:-22px;top:-12px;width:36px;height:72px;transform-origin:73% 10%;transform:rotate(-14deg);transition:transform .7s ease;pointer-events:none}
.wm-on .wm-arm{transform:rotate(4deg)}
.wm-vol{justify-content:center;margin:2px 0 0}
.wm-vol .wm-time{min-width:0;font-size:12px}
.wm .wm-vol input[type=range]{flex:0 1 170px;accent-color:var(--wm-on)}
.wm-say{text-align:center;margin:12px 0 4px;font:400 17px/1.5 "Gowun Batang","Noto Serif KR",serif;color:var(--wm-ink)}
.wm-say small{display:block;font:400 12px/1.5 inherit;font-family:inherit;color:var(--wm-mute);margin-top:3px}
.wm-say small i{font-family:"Cormorant Garamond",Georgia,serif;font-size:13px}
.wm-panel .wm-pl{border-top-color:var(--wm-line)}
.wm-panel .wm-pl-k,.wm-panel .wm-pl small{color:var(--wm-mute)}
.wm .wm-panel .wm-pl button:hover{background:color-mix(in srgb,var(--wm-on) 8%,transparent)}
.wm .wm-panel .wm-pl button[aria-current=true]{background:color-mix(in srgb,var(--wm-on) 13%,transparent);color:var(--wm-ink)}
.wm-panel .wm-pl em{color:var(--wm-on);border-color:color-mix(in srgb,var(--wm-on) 45%,transparent)}
.wm-panel .wm-room{color:var(--wm-on);border-color:var(--wm-line)}
.wm-panel .wm-list{color:var(--wm-mute)}
/* 머리글 작은 LP */
.wm .wm-bar .wm-pp.wm-mini,.wm-dock .wm-bar .wm-pp.wm-mini{position:relative;isolation:isolate;background:none;color:var(--wm-vin)}
.wm-mini svg{width:11px;height:11px;position:relative}
.wm-mw{display:none;position:relative;width:96px;height:22px;flex:none;margin-left:6px}.wm-mw svg{position:absolute;inset:0;width:100%;height:100%;fill:currentColor;opacity:.32}.wm-mw-on{position:absolute;inset:0;clip-path:inset(0 100% 0 0)}.wm-mw-on svg{opacity:1;fill:#d98a62}
.wm-mini::after{inset:30%}
.wm-say small i{display:inline}.wm-say small .sep{}
@media (max-width:420px){.wm-panel .wm-k{font-size:10px;letter-spacing:.11em}.wm-say small i{display:block}.wm-dt{display:none}.wm .wm-panel,.wm-dock .wm-panel{padding:18px 16px 12px}.wm-vinyl,.wm .wm-disc,.wm .wm-ctl .wm-pp.wm-disc{width:84px;height:84px}.wm .wm-ctl .wm-sk{width:44px;height:44px}.wm-mk{width:38px}.wm-panel .wm-t b{font-size:16.5px}.wm-say{font-size:15.5px}}
@media (prefers-reduced-motion:reduce){.wm-on .wm-disc::before,.wm-on .wm-mini::before{animation:none}}`;
  document.head.appendChild(css);
  const el = document.createElement("div");
  el.className = "wm";
  el.innerHTML = `
<div class="wm-panel" role="dialog" aria-label="음악 재생기">
  <img class="wm-art" data-r="art" alt="">
  <div class="wm-hd"><span class="wm-mk" aria-hidden="true"><i style="-webkit-mask-image:url(${HOME}brand/mark2-sm-lines.png);mask-image:url(${HOME}brand/mark2-sm-lines.png)"></i><img src="${HOME}brand/mark2-sm-sun.png" alt=""></span><div class="wm-hd-t"><div class="wm-k">ATELIER KANEIKO <span>·</span> EXHIBITION SOUNDTRACK</div><div class="wm-t"><b data-r="t">—</b><i data-r="en"></i></div></div></div>
  <div class="wm-wave"><svg data-r="wv" preserveAspectRatio="none" aria-hidden="true"></svg><div class="wm-wv-on" data-r="wvon"><svg data-r="wv2" preserveAspectRatio="none" aria-hidden="true"></svg></div><i class="wm-head" data-r="head"></i><input type="range" data-r="s" min="0" max="100" step="0.1" value="0" aria-label="재생 위치"></div>
  <div class="wm-tm"><span data-r="c">0:00</span><span data-r="d">0:00</span></div>
  <div class="wm-ctl"><button type="button" class="wm-sk" data-r="prev" aria-label="이전 곡"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M18 6l-9 6 9 6z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></button><div class="wm-vinyl"><button type="button" class="wm-pp wm-disc" data-r="pp2" aria-label="재생"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></button><svg class="wm-arm" viewBox="0 0 60 120" aria-hidden="true"><circle cx="44" cy="12" r="8" fill="var(--wm-arm2)"/><circle cx="44" cy="12" r="4" fill="var(--wm-arm)"/><path d="M44 12 L46 70 Q46 86 30 100" fill="none" stroke="var(--wm-arm)" stroke-width="3.2" stroke-linecap="round"/><rect x="18" y="96" width="16" height="10" rx="2" transform="rotate(38 26 101)" fill="var(--wm-arm)"/></svg></div><button type="button" class="wm-sk" data-r="next" aria-label="다음 곡"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 5v14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M6 6l9 6-9 6z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></button></div>
  <div class="wm-row wm-vol" data-r="volrow"></div>
  <p class="wm-say">머무는 동안, 음악이 함께 걷습니다.<small>다른 전시실로 옮겨도 이어서 재생됩니다.<span class="wm-dt"> · </span><i>Stays with you across rooms.</i></small></p>
  <div class="wm-pl-wrap"><div class="wm-pl" data-r="pl" role="list" aria-label="재생목록"></div></div>
  <a class="wm-room" href="${HOME}#/music">음악 전시실 가기 →</a>
  <a class="wm-list" data-r="list" href="#">곡 이야기와 가사 보기 →</a>
</div>
<div class="wm-bar">
  <button type="button" class="wm-pp wm-mini" data-r="pp" aria-label="재생"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></button>
  <button type="button" class="wm-title" data-r="open" aria-expanded="false" aria-label="재생기 열기"><img class="wm-cover" data-r="cv" alt=""><span class="wm-n"><b data-r="name">음악 켜기</b><small data-r="mt">눌러서 듣기</small></span><span class="wm-bars" aria-hidden="true"><i></i><i></i><i></i></span><span class="wm-mw" aria-hidden="true"><svg data-r="mw" preserveAspectRatio="none"></svg><span class="wm-mw-on" data-r="mwon"><svg data-r="mw2" preserveAspectRatio="none"></svg></span></span></button>
</div>`;
  const $ = k => el.querySelector('[data-r="' + k + '"]');
  $("volrow").innerHTML = volWorks
    ? '<span class="wm-time" aria-hidden="true">음량</span><input type="range" data-r="v" min="0" max="1" step="0.01" aria-label="음량">'
    : '<span class="wm-novol">이 기기에서는 음량 버튼으로 조절해 주세요.</span>';
  const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>';
  const ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 5.5h3v13h-3zM13.5 5.5h3v13h-3z" fill="currentColor"/></svg>';
  let waveFor = null;
  function drawWave(t) {
    const id = t ? t.id : "";
    if (waveFor === id) return; waveFor = id;
    let w = (t && t.wave && t.wave.length) ? t.wave : Array.from({ length: 72 }, (_, i) => .35 + .25 * Math.abs(Math.sin(i * .7)));
    const N = 110, v = [];
    for (let i = 0; i < N; i++) { const x = i / (N - 1) * (w.length - 1), a = Math.floor(x), f = x - a; const y = w[a] * (1 - f) + (w[Math.min(a + 1, w.length - 1)]) * f; v.push(Math.max(.12, Math.min(1, y * (0.86 + 0.28 * ((i * 7919) % 13) / 13)))); }
    const W = N * 4, H = 60;
    const bars = v.map((y, i) => { const h = Math.max(4, y * H); return '<rect x="' + (i * 4 + .9) + '" y="' + ((H - h) / 2).toFixed(1) + '" width="1.9" height="' + h.toFixed(1) + '" rx=".95"/>'; }).join("");
    ["wv", "wv2"].forEach(k => { $(k).setAttribute("viewBox", "0 0 " + W + " " + H); $(k).innerHTML = bars; });
    const M = 44, mb = Array.from({ length: M }, (_, i) => v[Math.floor(i * (N - 1) / (M - 1))]).map((y, i) => { const h = Math.max(3, y * 24); return '<rect x="' + (i * 3 + .5) + '" y="' + ((24 - h) / 2).toFixed(1) + '" width="1.6" height="' + h.toFixed(1) + '" rx=".8"/>'; }).join("");
    ["mw", "mw2"].forEach(k => { $(k).setAttribute("viewBox", "0 0 " + (M * 3) + " 24"); $(k).innerHTML = mb; });
  }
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
    ["pp", "pp2"].forEach(k => { $(k).innerHTML = playing ? ICON_PAUSE : ICON_PLAY; $(k).setAttribute("aria-label", playing ? "일시 정지" : "재생"); });
    $("en").textContent = t && t.en ? t.en : "";
    drawWave(t);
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
    const pc = d ? Math.min(100, (t / d) * 100) : 0;
    $("wvon").style.clipPath = "inset(0 " + (100 - pc) + "% 0 0)"; $("mwon").style.clipPath = "inset(0 " + (100 - pc) + "% 0 0)"; $("head").style.left = pc + "%";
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
  $("s").addEventListener("input", () => { dragging = true; const d = audio.duration || 0; $("c").textContent = fmt(d * $("s").value / 100); $("wvon").style.clipPath = "inset(0 " + (100 - $("s").value) + "% 0 0)"; $("head").style.left = $("s").value + "%"; });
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
