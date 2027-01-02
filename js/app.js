/* ATELIER KANEIKO — 화면 그리기
   작품 정보는 모두 data/*.json 에 있습니다. 이 파일은 그 정보를 읽어 화면을 그릴 뿐이라,
   작품을 더하거나 고칠 때는 데이터 파일만 바꾸면 됩니다. (CONTENT_GUIDE.md 참고)
   주소 형식: #/photo/작품id · #/literature/글id · #/music/곡id · #/cinema/영상id · #/exhibition/전시id */
(function () {
  "use strict";
  const FILES = ["site", "exhibitions", "photos", "writings", "music", "walks", "travel", "films"];
  const D = {};
  const MARK = `<div class="emark" aria-hidden="true"><img src="brand/mark2-sun.png" alt="" decoding="async"><i class="emark-lines"></i></div>`;
  const view = document.getElementById("view");
  const root = document.documentElement;
  let unsub = null, keyHandler = null;

  /* ── 작은 도구들 ── */
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const by = (list, id) => (list || []).find(x => x.id === id);
  const fmtDate = d => { if (!d) return ""; const p = String(d).split(/[-.]/).map(s => s.trim()).filter(Boolean); return p.map((x, i) => i ? String(parseInt(x, 10)) : x).join(". "); };
  const fmtTime = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const pic = (file, alt, o = {}) => file ? `<img class="fade ${o.cls || ""}" src="photos/${o.thumb ? "thumb/" : ""}${esc(file)}.jpg?v=w1" alt="${esc(alt || "")}"${o.eager ? "" : ' loading="lazy"'} decoding="async"${o.style ? ` style="${o.style}"` : ""}>` : "";
  const P = id => by(D.photos.photos, id);
  const W = id => by(D.writings, id);
  const T = id => by(D.music.tracks, id);
  const WK = id => by(D.walks, id);
  const F = id => { const f = by(D.films.films, id); return f && f.status !== "hidden" ? f : undefined; };
  const EX = id => by(D.exhibitions, id);
  const current = () => EX(D.site.currentExhibition) || D.exhibitions.find(e => e.status === "current") || D.exhibitions[0];
  const portrait = p => { const [w, h] = String(p.ratio || "4/3").split("/").map(Number); return h > w; };
  const blog = id => D.site.links.blogPost + id;
  const isNew = pt => !!(pt && pt.newUntil && new Date().toISOString().slice(0, 10) <= pt.newUntil);
  const NEWTAG = '<em class="newtag">새로 걸림</em>';
  const readyFilms = () => D.films.films.filter(f => f.status !== "planned" && f.status !== "hidden");
  let io0 = null;
  const views0 = ["exhibition", "photo", "literature", "music", "cinema", "journey", "about", "traces", "archive"];
  const draftTag = x => x && (x.sample || x.draftTitle) ? ` <span class="tag draft">${x.sample ? "샘플 글" : "가제"}</span>` : "";

  function setExColors(ex) {
    const c = (ex && ex.colors) || {};
    root.style.setProperty("--ex-wall", c.wall || "");
    root.style.setProperty("--ex-ink", c.ink || "");
    if (!c.wall) { root.style.removeProperty("--ex-wall"); root.style.removeProperty("--ex-ink"); }
  }

  /* ── 조명 ── */
  const LIGHTS = { warm: "#4b3427", white: "#fafaf8", dark: "#100f0e" };
  function setLight(l, keep) {
    if (!LIGHTS[l]) l = "warm";
    root.setAttribute("data-light", l);
    document.querySelectorAll(".light button[data-l]").forEach(b => b.setAttribute("aria-pressed", b.dataset.l === l ? "true" : "false"));
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = LIGHTS[l];
    if (keep) try { localStorage.setItem("atelier-light", l); } catch (e) {}
  }
  // 휴대폰: 지금 빛만 보이다가 누르면 노을·하얀빛·밤빛 셋이 펼쳐지고, 고르면 다시 접힘
  const lightBox = document.querySelector(".light"), small = () => matchMedia("(max-width:700px)").matches;
  document.querySelectorAll(".light button[data-l]").forEach(b => b.addEventListener("click", () => {
    if (small() && lightBox && !lightBox.classList.contains("open")) { lightBox.classList.add("open"); return; }
    setLight(b.dataset.l, true); if (lightBox) lightBox.classList.remove("open");
  }));
  document.addEventListener("click", e => { if (lightBox && lightBox.classList.contains("open") && !e.target.closest(".light")) lightBox.classList.remove("open"); });
  /* 아래로 내려 볼 때는 아래 메뉴를 숨기고, 위로 올리면 다시 보여 줍니다 */
  (() => { let y0 = scrollY, acc = 0; addEventListener("scroll", () => { const y = scrollY, d = y - y0; y0 = y; acc = (Math.sign(d) === Math.sign(acc)) ? acc + d : d;
    if (y < 120 || acc < -24) document.body.classList.remove("tab-hide"); else if (acc > 36) document.body.classList.add("tab-hide");
    if (innerHeight + y >= document.documentElement.scrollHeight - 40) document.body.classList.remove("tab-hide"); }, { passive: true }); })();
  setLight(root.getAttribute("data-light"));

  /* 홈 화면에 두기: 아래 메뉴 바로 위의 작은 버튼 → 누르면 휴대폰에 맞는 순서 안내 (앱으로 열었거나 닫으면 숨김) */
  (() => {
    const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    const force = /[?&]a2hs/.test(location.search);
    let hidden = standalone || !matchMedia("(max-width:900px)").matches;
    try { if (localStorage.getItem("ak-a2hs2") === "no") hidden = true; } catch (e) {}
    if (force) hidden = false;
    const ua = navigator.userAgent;
    const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const inapp = /KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|Line\//i.test(ua), kakao = /KAKAOTALK/i.test(ua);
    const samsung = /SamsungBrowser/i.test(ua), iosOther = ios && /CriOS|FxiOS|EdgiOS/i.test(ua);
    let deferred = null;
    addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; });
    addEventListener("appinstalled", () => { try { localStorage.setItem("ak-a2hs2", "no"); } catch (e) {} document.querySelector(".a2p")?.remove(); });
    const I = {
      share: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M6 11H5v10h14V11h-1"/></svg>',
      plus: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
      dots: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/></svg>',
      menu: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
      out: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5"/></svg>'
    };
    const steps = () => {
      if (inapp) return { t: kakao ? "카카오톡 안에서는 추가가 안 돼요" : "앱 안의 화면에서는 추가가 안 돼요", s: [
        [I.dots, ios ? "오른쪽 아래 <b>···</b> 또는 <b>공유</b> 버튼을 눌러요" : "오른쪽 위 <b>⋮</b> 버튼을 눌러요"],
        [I.out, ios ? "<b>Safari로 열기</b>(다른 브라우저로 열기)를 골라요" : "<b>다른 브라우저로 열기</b>를 골라요"],
        [I.plus, "새로 열린 화면에서 이 버튼을 한 번 더 누르면 다음 순서를 알려 드려요"]] };
      if (ios && iosOther) return { t: "아이폰에서 홈 화면에 두기", s: [[I.out, "이 주소를 <b>Safari</b>(사파리)에서 열어요"], [I.share, "아래 가운데 <b>공유</b> 버튼을 눌러요"], [I.plus, "<b>홈 화면에 추가</b> → 오른쪽 위 <b>추가</b>"]] };
      if (ios) return { t: "아이폰에서 홈 화면에 두기", s: [
        [I.share, "화면 아래 가운데 <b>공유</b> 버튼을 눌러요 (네모에 위쪽 화살표)"],
        [I.plus, "목록을 조금 내려 <b>홈 화면에 추가</b>를 눌러요"],
        ['<b class="a2-n">추가</b>', "이름이 「칸에이코」로 나오면 오른쪽 위 <b>추가</b>를 눌러요"]] };
      if (samsung) return { t: "삼성 인터넷에서 홈 화면에 두기", s: [[I.menu, "아래 오른쪽 <b>≡</b> 메뉴를 눌러요"], [I.plus, "<b>현재 페이지 추가</b> → <b>홈 화면</b>을 골라요"], ['<b class="a2-n">추가</b>', "<b>추가</b>를 누르면 끝이에요"]] };
      return { t: "안드로이드에서 홈 화면에 두기", s: [[I.dots, "오른쪽 위 <b>⋮</b> 버튼을 눌러요"], [I.plus, "<b>홈 화면에 추가</b> 또는 <b>앱 설치</b>를 골라요"], ['<b class="a2-n">추가</b>', "<b>추가</b>(설치)를 누르면 끝이에요"]] };
    };
    const open = () => {
      document.querySelector(".a2s")?.remove();
      const st = steps(), sh = document.createElement("div"); sh.className = "a2s"; sh.setAttribute("role", "dialog"); sh.setAttribute("aria-label", "홈 화면에 두는 방법");
      sh.innerHTML = `<div class="a2s-b"><button type="button" class="a2s-x" aria-label="닫기">×</button>
        <div class="a2s-h"><img src="/brand/icon-180.png?v=3" alt="" width="52" height="52"><div><b>${st.t}</b><span>한 번만 해 두면 다음부터 아이콘 하나로 바로 들어와요.</span></div></div>
        ${!ios && !inapp && deferred ? '<button type="button" class="a2s-go">한 번에 홈 화면에 추가하기</button><p class="a2s-or">또는 직접 하기</p>' : ""}
        <ol>${st.s.map(([ic, tx], k) => `<li><i class="a2-k">${k + 1}</i><span class="a2-ic">${ic}</span><p>${tx}</p></li>`).join("")}</ol>
        <button type="button" class="a2s-no">다시 보지 않기</button></div>`;
      document.body.appendChild(sh); requestAnimationFrame(() => sh.classList.add("on"));
      const close = () => { sh.classList.remove("on"); setTimeout(() => sh.remove(), 350); };
      sh.addEventListener("click", e => { if (e.target === sh) close(); });
      sh.querySelector(".a2s-x").onclick = close;
      sh.querySelector(".a2s-no").onclick = () => { try { localStorage.setItem("ak-a2hs2", "no"); } catch (e) {} close(); document.querySelector(".a2p")?.remove(); };
      const go = sh.querySelector(".a2s-go"); if (go) go.onclick = () => { deferred.prompt(); deferred.userChoice.finally(close); };
    };
    const pill = document.createElement("button"); pill.type = "button"; pill.className = "a2p";
    pill.innerHTML = `${I.plus}<span>홈 화면에 전시관 두기</span><i aria-hidden="true">›</i>`;
    pill.onclick = open; if (!hidden) document.body.appendChild(pill);
    window.AtelierHome = open;
    document.addEventListener("click", e => { const a = e.target.closest("[data-a2hs]"); if (a) { e.preventDefault(); open(); } });
  })();

  /* ── 메뉴 (좁은 화면) ── */
  const top = document.getElementById("top"), menuBtn = top.querySelector(".menu");
  document.addEventListener("click", e => { const b = e.target.closest("[data-arc]"); if (!b) return; const m = b.dataset.arc;
    document.querySelectorAll("[data-arc]").forEach(x => x.setAttribute("aria-selected", x === b));
    document.querySelectorAll(".arc-pane").forEach(p => { p.hidden = p.dataset.pane !== m; }); });
  menuBtn.addEventListener("click", () => { const o = top.classList.toggle("open"); menuBtn.setAttribute("aria-expanded", o); });
  top.querySelector(".nav").addEventListener("click", e => { if (e.target.closest("a")) { top.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); } });

  /* ── 공통 조각 ── */
  const head = (title, en, right) => `<div class="head reveal"><h2>${title}${en ? `<span class="en">${en}</span>` : ""}</h2>${right || ""}</div>`;
  /* 다섯 가지 시선 (작가의 방·사진 전시실) */
  const VIEWS = [
    ["nature", "NATURE", "자연이 주는 위로", "산과 숲, 바다, 그리고 계절이 바뀌는 자리.", "tg06-forest-sky"],
    ["city", "CITY", "도시의 또 다른 얼굴", "익숙한 도시 속에서 문득 만난 낯선 풍경.", "about-city-moon"],
    ["memory", "MEMORY", "시간이 남긴 흔적", "오래된 공간과 사물, 세월이 쌓인 기억.", "ae03-mossy-steps"],
    ["moment", "MOMENT", "다시 만나고 싶은 순간", "일출과 낙조, 빛과 그림자가 머문 짧은 시간.", "tn07-last-glow"],
    ["journey", "JOURNEY", "길 위에서 만난 세상", "새로운 장소와 경험, 발견의 기록.", "g20-winding-deck"]
  ];
  const VIEW = id => VIEWS.find(v => v[0] === id);
  /* SEASON RECORDS 시그니처: 빛의 온도마다 다른 판 (노을 · 한낮 · 밤) */
  const SIGN = c => `<span class="sgn ${c || ""}"><img class="sgn-d" src="brand/sign-kan-eiko.png" alt="Kan Eiko 서명" loading="lazy"><img class="sgn-l" src="brand/sign-kan-eiko-light.png" alt="" aria-hidden="true" loading="lazy"></span>`;
  const SIG = `<div class="srg-print"><img class="sg-warm" src="brand/logo-square-walker.jpg?v=20261229" alt="걷고, 머물고, 쓰다 · SEASON RECORDS 시그니처"><img class="sg-white" src="brand/logo-square-walker-white.jpg?v=20261229" alt="" aria-hidden="true" loading="lazy"><img class="sg-dark" src="brand/logo-square-walker-dark.jpg?v=20261229" alt="" aria-hidden="true" loading="lazy"></div>`;
  const viewChips = cur => `<div class="chip-group view-group"><div class="cg-k">다섯 가지 시선</div><nav class="chips" aria-label="시선별로 보기"><a class="chip${cur ? "" : " on"}" href="#/photo">전체</a>${VIEWS.map(v => `<a class="chip${cur === v[0] ? " on" : ""}" href="#/photo/${v[0]}">${v[1]}</a>`).join("")}</nav></div>`;
  const viewCards = cur => `<div class="vcards" role="list">${VIEWS.map(v => { const n = D.photos.photos.filter(p => p.view === v[0]).length; return `<a role="listitem" class="vcard${cur === v[0] ? " on" : ""}" href="#/photo/${v[0]}">${pic(v[4], v[2], { thumb: true })}<span class="vc-in"><b data-noi18n>${v[1]}</b><span>${v[2]}</span><em>${n}점</em></span></a>`; }).join("")}</div>`;
  const arcSwitch = mode => `<div class="arc-switch" role="tablist"><button type="button" role="tab" data-arc="ex" aria-selected="${mode === "ex"}">전시별로 보기</button><button type="button" role="tab" data-arc="view" aria-selected="${mode === "view"}">시선별로 보기</button></div>`;
  const roomTitle = (no, en, title, lede, extra) => `<section class="room-title"><div class="wrap reveal"><div class="k">ROOM ${no} · ${en}</div><h1>${title}</h1>${lede ? `<p>${lede}</p>` : ""}${extra || ""}</div></section>`;

  function workLinks(p) {
    const a = [];
    if (p.writing && W(p.writing)) a.push(`<a href="#/literature/${p.writing}">글 「${esc(W(p.writing).title)}」 읽기 →</a>`);
    if (p.film && F(p.film)) a.push(`<a href="#/cinema/${p.film}">영상 보기 →</a>`);
    if (p.song && T(p.song)) a.push(`<a href="#/music/${p.song}">함께 들을 곡 →</a>`);
    if (p.walk && WK(p.walk)) a.push(`<a href="${blog(p.walk)}">그날의 산행 기록 →</a>`);
    if (p.travel) { const t = by(D.travel, p.travel); if (t) a.push(`<a href="${esc(t.url)}">여행 페이지 →</a>`); }
    return a.join("");
  }

  function wallHTML(list) {
    let rem = 12, alt = false, out = "";
    list.forEach((p, i) => {
      const n = list[i + 1], pt = portrait(p);
      let span;
      if (rem === 12) {
        if (pt) span = 4;
        else if (!n) span = 0; // 마지막 한 점은 가운데
        else if (portrait(n)) span = 8;
        else { span = alt ? 5 : 7; alt = !alt; }
      } else span = pt && rem >= 8 ? 4 : rem;
      const cls = span === 0 ? "c8" : span === 4 ? "" : "w" + span;
      rem = span === 0 ? 12 : rem - span; if (rem <= 0) rem = 12;
      const tone = (by(D.photos.parts, p.part) || {}).tone || "original";
      out += `<figure class="work reveal ${cls} tone-${tone}"><a href="#/photo/${p.id}" aria-label="${esc(p.title)} 크게 보기"><div class="frame">${pic(p.file, p.title + " · " + p.place, { thumb: span && span <= 5, style: `aspect-ratio:${p.ratio}` })}</div></a>
<figcaption><span class="lbl">${p.no ? `<span class="no">No. ${String(p.no).padStart(2, "0")}</span>` : ""}<b>${esc(p.title)}${draftTag(p)}</b><span class="en">${esc(p.en || "")}</span></span><span>${fmtDate(p.date)} · ${esc(p.place)}</span></figcaption></figure>`;
    });
    return `<div class="wall">${out}</div>`;
  }

  const PART = id => by(D.photos.parts, id);
  /* 글이 걸릴 부: 글에 part 가 있으면 그 부, 없으면 함께 걸린 사진의 부 */
  const partOfWriting = w => w.part || (D.photos.photos.find(p => p.file === w.photo) || {}).part;
  function partsHTML(ids, list, ws) {
    return ids.map(PART).filter(Boolean).map(pt => {
      const ps = list.filter(p => p.part === pt.id); if (!ps.length) return "";
      const pw = (ws || []).filter(w => partOfWriting(w) === pt.id);
      return `<section class="part-block" id="part-${pt.id}"><div class="part reveal"><div><div class="pno">${pt.pre || ""}제${pt.no}부 · Part ${pt.no}${pt.toneLabel ? ` · ${esc(pt.toneLabel)}` : ""}</div><h2>${esc(pt.title)}</h2><div class="en">${esc(pt.en)}</div></div><div class="ptxt">${pt.poem ? `<p class="pt-poem">${esc(pt.poem).replace(/\n/g, "<br>")}</p>` : ""}<p>${esc(pt.text).replace(/\n/g, "<br>")}</p></div></div>${wallHTML(ps)}${pw.length ? `<div class="part-lit"><h3 class="reveal">이 장의 글</h3><div class="cards">${pw.map(writingCard).join("")}</div></div>` : ""}</section>`;
    }).join("");
  }

  const walkCard = w => `<a class="walk reveal" href="${blog(w.id)}">${w.photo ? pic(w.photo, w.title, { thumb: true }) : '<div class="noimg" aria-hidden="true"></div>'}<div class="in"><div class="k">${esc(w.type || "산행")} · ${esc(w.date)}</div><h3>${esc(w.title)}</h3><p>${w.km ? w.km + "km" : ""}${w.time ? " · " + esc(w.time) : ""}${w.up ? " · 오름 " + w.up + "m" : ""}</p></div></a>`;
  const writingCard = w => `<a class="card reveal" href="#/literature/${w.id}">${w.photo ? pic(w.photo, "", { thumb: true }) : ""}<div class="k">${esc(w.place || "")}${w.date ? `<span class="wdate"> · ${esc(w.date)}</span>` : ""}</div><div class="t">${esc(w.title)}${draftTag(w)}</div><div class="x">${esc((w.text || "").split("\n")[0])}…</div></a>`;
  const posterHTML = (f, big) => {
    const ph = P(f.poster); const file = ph ? ph.file : f.poster;
    return `<a class="poster ${f.status === "planned" ? "planned" : ""}" href="#/cinema/${f.id}"${big ? ' style="box-shadow:0 50px 90px -30px rgba(0,0,0,.95)"' : ""}>${pic(file, "", { thumb: !big })}<div class="pi"><div class="pk">${big ? "ATELIER KANEIKO PRESENTS" : esc(f.kind)}</div><div><div class="pt">${esc(f.title)}</div>${big ? `<div class="en" style="font-size:19px;margin-top:8px">${esc(f.en || "")}</div><div style="font-size:12px;letter-spacing:.12em;margin-top:18px;opacity:.85">${esc(fmtDate(f.date))} · ${esc(f.place || "")}</div>` : `<div style="font-size:11px;letter-spacing:.14em;margin-top:6px;color:${f.status === "planned" ? "#dca06a" : "#e4dccf"}">${f.status === "planned" ? "제작 예정" : esc(fmtDate(f.date))}</div>`}</div></div></a>`;
  };

  /* ── 1. 메인 전시실 ── */
  const ymd = d => (d || "").replace(/[^0-9.]/g, "").split(".").filter(Boolean).map((x, i) => i ? x.padStart(2, "0") : x).join("");
  function latestStrip() {
    const it = [];
    D.walks.forEach(w => it.push({ d: ymd(w.date), k: "산행 기록", t: w.title, img: w.photo, href: `/trail/#${w.id}` }));
    D.writings.forEach(w => it.push({ d: ymd(w.date), k: "시", t: w.title, img: w.photo, href: `#/literature/${w.id}` }));
    D.music.tracks.forEach(t => it.push({ d: ymd(t.date), k: "노래", t: t.title, img: t.cover, href: `#/music/${t.id}` }));
    (D.photos.parts || []).filter(isNew).forEach(pt => { const f = D.photos.photos.find(p => p.part === pt.id); it.push({ d: ymd(f && f.date && f.date.replace(/-/g, ".")), k: "사진 " + (pt.pre || "") + "제" + pt.no + "부", t: pt.title, img: f && f.file, href: `#/photo` , part: pt.id }); });
    const seen = new Set(), L = it.filter(x => x.d).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 6);
    L.forEach(x => { if (seen.has(x.img)) { const alt = D.photos.photos.find(p => ymd((p.date || "").replace(/-/g, ".")) === x.d && !seen.has(p.file)); if (alt) x.img = alt.file; } seen.add(x.img); });
    if (!L.length) return "";
    const md = d => d.length >= 8 ? `${+d.slice(4, 6)}.${+d.slice(6, 8)}` : "";
    return `<div class="latest"><div class="lt-h"><span class="k">새로 걸린 것</span><small>옆으로 넘겨 보세요 →</small></div><div class="lt-row">${L.map(x => `<a class="lt" href="${x.href}"${x.part ? ` onclick="setTimeout(function(){var t=document.getElementById('part-${x.part}');if(t)t.scrollIntoView({behavior:'smooth'});},700)"` : ""}>${x.img ? pic(x.img, x.t, { thumb: true }) : "<i></i>"}<span class="lk">${esc(x.k)} · ${md(x.d)}</span><b>${esc(x.t)}</b></a>`).join("")}</div></div>`;
  }
  // 예전 첫 화면의 펼쳐진 책(SEASON RECORDS 작품집). 지우지 않고 보관: 작가의 방이나 전시관 소개에서 다시 쓸 수 있음
  const HOME_BOOK = () => `<section class="hm-brand" aria-label="SEASON RECORDS">
  <div class="hm-bt"><h1 data-noi18n>SEASON RECORDS</h1><p data-noi18n>Every season leaves a story.</p></div>
  <div class="hm-book"><div class="bk2" aria-label="SEASON RECORDS 작품집">
    <div class="bk2-l"><div class="bk2-plate">${SIG}</div></div>
    <div class="bk2-r"><div class="bk2-page"><b>계절마다,<br>하나의 이야기.</b><span>걷는 길은 사진으로,<br>머문 순간은 문장으로,<br>남은 마음은 음악으로 기록합니다.</span><i class="bk2-sig" data-noi18n>${SIGN("bk2-sgn")}</i><a class="bk2-more" href="#/about">작가의 방에서 더 읽기 →</a></div></div>
  </div><p class="bk-ed" data-noi18n>The Collector’s Edition · <span class="e-warm">Champagne Gold</span><span class="e-white">Ivory Linen</span><span class="e-dark">Matte Black</span></p></div>
</section>`;
  function home() {
    const ex = current(); setExColors(null);
    const photos = D.photos.photos, tracks = D.music.tracks;
    const km = Math.round(D.walks.reduce((a, w) => a + (+w.km || 0), 0) * 10) / 10;
    const hero = (ex.cover && P(ex.cover.photo)) || photos[0]; // 첫 화면 맨 위: 전시의 cover
    // 큐레이터의 시선: 전시 개막일부터 7일마다 한 점씩 바뀜. ex.picks[{photo,from,why}]가 있으면 그것을 우선
    const kst = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), op = ex.opened || kst;
    const wk = Math.max(0, Math.floor((Date.parse(kst) - Date.parse(op)) / 864e5 / 7));
    const nextPick = new Date(Date.parse(op) + (wk + 1) * 7 * 864e5);
    const pool = [ex.featured, ...(ex.works || []).filter(id => id !== ex.featured && id !== (ex.cover || {}).photo && (P(id) || {}).note)].filter(id => P(id));
    const pEnd = k => k.to ? Date.parse(k.to) + 864e5 : Date.parse(k.from) + 7 * 864e5;
    const sched = (ex.picks || []).filter(k => k.from <= kst && Date.parse(kst) < pEnd(k) && P(k.photo)).sort((a, b) => a.from < b.from ? 1 : -1)[0];
    const nextAt = sched ? new Date(pEnd(sched)) : nextPick;
    const ft = (sched && P(sched.photo)) || P(pool.length ? pool[wk % pool.length] : ex.featured) || hero;
    const why = sched && sched.photo === ft.id ? sched.why : (ex.whys || {})[ft.id];
    const song = T(ex.song) || T(D.site.themeSong);
    const pl = ((D.music.playlists || []).find(p => p.id === ex.playlist) || { tracks: [] }).tracks.map(T).filter(Boolean);
    const plans = D.site.plans || [], nx = plans[plans.findIndex(p => p.state === "now") + 1];
    const wt = (D.site.webtoons || [])[0];
    const dot = d => { const m = String(d || "").split("-"); return m.length === 3 ? `${m[0]}. ${+m[1]}. ${+m[2]}` : esc(d); };
    const dur = s => s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "";
    const img = (id, alt, o) => { const p = P(id); return pic(p ? p.file : id, alt || (p && p.title) || "", o); };
    document.title = "ATELIER KANEIKO 아뜰리에 칸에이코 · 걷고, 머물고, 쓰다";
    const prev = (ex.parts || []).map(id => by(D.photos.parts, id)).filter(Boolean).map(pt => [pt, P(pt.face) || photos.find(p => p.part === pt.id)]).filter(x => x[1]).slice(0, 6);
    const walks = D.walks.slice(0, 5);
    const exOf = se => D.exhibitions.find(e => e.season === se);
    const rooms = [["SPRING", "봄", "#8FA486"], ["SUMMER", "여름", "#3D6A8A"], ["AUTUMN", "가을", "#C8714E"], ["WINTER", "겨울", "#8C857D"]];
    return `
<div class="hx hmain" id="enter">
<section class="hm-brand hm-qm" aria-label="SEASON RECORDS">
  <div class="qm-t"><p class="qm-eb" data-noi18n>A PRIVATE DIGITAL MUSEUM</p><h1 data-noi18n>SEASON RECORDS</h1><p class="qm-sl"><i data-noi18n>Every season leaves a story.</i><span>모든 계절은 하나의 이야기를 남긴다.</span></p></div>
  <div class="qm-art" role="img" aria-label="산 능선과 해, 만년필로 이어지는 길 위를 걷는 사람"><span class="qm-ln"><i></i><img class="sun" src="brand/mark2-sun.png" alt="" width="808" height="352"></span><img class="qm-wk wk-d" src="brand/wc-walker.webp" alt=""><img class="qm-wk wk-n" src="brand/wc-walker-night.webp" alt=""></div>
  <div class="qm-ph"><h2>걷고, 머물고, 쓰다.</h2><p>걷는 길은 사진으로,<br>머문 순간은 문장으로,<br>남은 마음은 음악으로 기록합니다.</p><div class="qm-end"><i class="qm-sg" data-noi18n>${SIGN("qm-sgn")}</i><a class="qm-more" href="#/about">작가의 방에서 더 읽기 →</a></div></div>
</section>

<section class="hm-ex">
  <div class="hm-k"><span>이번 전시</span><i></i><span data-noi18n>NOW ON VIEW</span></div>
  <div class="hx-hero hm-hero">
    <figure>${pic(hero.file, hero.title + " · " + hero.place, { eager: true })}<figcaption class="cap2"><span class="c-t"><b>${esc(hero.title)}</b>${hero.sub ? `<i>${esc(hero.sub)}</i>` : hero.en ? `<i data-noi18n>${esc(hero.en)}</i>` : ""}</span><span class="c-m">${esc(hero.place || "")} · ${String(hero.date || "").replace(/-/g, ".")}</span></figcaption></figure>
    <div class="hx-in">
      <div class="hx-eb hx-dash">${esc(ex.label)} 기획전</div>
      <h2 class="hm-title">${esc(ex.title)}</h2>
      ${ex.en && ex.en !== ex.title ? `<div class="hx-en" data-noi18n>${esc(ex.en)}</div>` : ""}
      <p class="hx-sub">눈 덮인 산과 길에서 만난 사진, 문장, 노래.</p>
      <p class="hx-meta">${dot(ex.opened)} 개막 · 대관령 선자령 외</p>
      <div class="hx-act"><a class="hx-btn solid" href="#/exhibition">이번 전시 관람하기 →</a></div>
    </div>
  </div>
  ${prev.length ? `<div class="hm-k hm-pk"><span>전시의 ${["", "한", "두", "세", "네", "다섯", "여섯"][prev.length] || prev.length} 장면</span><i></i><span data-noi18n>${prev.length} PARTS OF THE EXHIBITION</span></div><div class="hm-swipe hm-prev" aria-label="전시 미리보기">${prev.map(([pt, f]) => `<a href="#/exhibition" onclick="setTimeout(function(){var t=document.getElementById('part-${pt.id}');if(t)t.scrollIntoView({behavior:'smooth'});},700)"><span class="pv-mat">${pic(f.file, pt.title, { thumb: true })}</span><small data-noi18n>PART ${["I", "II", "III", "IV", "V", "VI"][pt.no - 1] || pt.no}<em>제${pt.no}부</em></small><b>${esc(pt.title)}</b></a>`).join("")}</div>` : ""}
</section>

<section class="hm-sec hm-cur">
  <div class="hm-k"><span>큐레이터의 시선</span><i></i><span data-noi18n>CURATOR'S PICK · WEEK ${String(wk + 1).padStart(2, "0")}</span></div>
  <p class="hm-wk">이번 주의 한 점 · 다음 작품은 <b>${nextAt.getUTCMonth() + 1}월 ${nextAt.getUTCDate()}일</b>에 걸립니다</p>
  <div class="hm-feat">
    <a class="hm-fimg" href="#/photo/${ft.id}">${pic(ft.file, ft.title, { style: `aspect-ratio:${ft.ratio || "4/3"}` })}</a>
    <div>${ft.no ? `<div class="hx-no" data-noi18n>NO. ${String(ft.no).padStart(2, "0")}</div>` : ""}<h3>${esc(ft.title)}</h3><p class="hm-cap">${esc(ft.place)} · ${dot(ft.date)}</p>${ft.note ? `<p class="hm-note">${esc(ft.note)}</p>` : ""}${why ? `<div class="hm-why"><small>큐레이터의 한마디</small><p>${esc(why)}</p></div>` : ""}<a class="hx-link" href="#/photo/${ft.id}">작품에 머물기 →</a></div>
  </div>
</section>

<section class="hm-sec hm-walk">
  <div class="hm-k"><span>능선 위의 계절</span><i></i><span data-noi18n>TRAIL NOTES</span></div>
  <div class="hm-walker"><img class="wk-day" src="/brand/walker-ink-scene.webp" width="2000" height="635" alt="산을 향해 걷는 사람의 뒷모습을 그린 먹그림" loading="lazy"><img class="wk-night" src="/brand/walker-ink-scene-night.webp" width="2000" height="635" alt="산을 향해 걷는 사람의 뒷모습을 그린 먹그림" loading="lazy"></div>
  <div class="hm-h"><h3>오늘은 어떤 길을 걸어볼까요?</h3><a class="hx-link" href="/trail/">모든 길 보기 →</a></div>
  <div class="hm-swipe hm-walks">${walks.map(w => `<a href="/trail/#${esc(w.id)}">${img(w.photo, w.title, { thumb: true })}<small>${esc(w.region || "")} · ${esc(w.km)}km</small><b>${esc(String(w.title).split(",")[0])}</b></a>`).join("")}</div>
</section>

<section class="hm-sec hm-seasons">
  <div class="hm-k"><span>계절을 담은 네 개의 방</span><i></i><span data-noi18n>FOUR SEASONS</span></div>
  <div class="hm-four">${rooms.map(([en, ko, c]) => { const e = exOf(ko); const href = e ? (e.status === "current" ? "#/exhibition" : "#/exhibition/" + e.id) : "#/archive"; return `<a href="${href}" style="--c:${c}"${e ? "" : ' class="soon"'}><i aria-hidden="true"></i><b data-noi18n>${en}</b><span>${ko}의 기록</span><small>${e ? esc(e.title) : "준비 중인 계절"}</small></a>`; }).join("")}</div>
</section>

<section class="hm-sec hm-about">
  <div class="hm-k"><span>작가</span><i></i><span data-noi18n>BEYOND THE EVERYDAY</span></div>
  <blockquote>일상 너머,<br>나를 발견하는 시간</blockquote>
  <p>걷다가 멈춘 자리에서 만난 순간을 사진과 글, 노래로 남깁니다.</p>
  <a class="hx-link" href="#/about">작가의 방으로 →</a>
</section>

<section class="hm-sec hm-traces hm-tr2">
  <div class="tr2">
    <span class="tr2-w" aria-hidden="true"><img class="wk-d" src="brand/sitter-writer.webp?v=20261229b" alt="" loading="lazy"><img class="wk-n" src="brand/sitter-writer-night.webp?v=20261229b" alt="" loading="lazy"></span>
    <div class="tr2-t"><div class="tr2-k"><span data-noi18n>TRACES OF YOUR VISIT</span><i></i></div><h3>마음에 남은 풍경이 있었나요?</h3><a class="tr2-btn" href="#/traces">마음에 남은 한 줄 남기기 →</a><p class="tr2-last" data-tr-last hidden></p></div>
    <span class="tr2-h" aria-hidden="true"><img class="wk-d" src="brand/traces-hills.webp?v=3" alt="" loading="lazy"><img class="wk-n" src="brand/traces-hills-night.webp?v=3" alt="" loading="lazy"></span>
  </div>
  ${nx ? `<p class="hm-next"><span>다음 계절 · ${esc(nx.season)}</span> ${esc(nx.title)} <small>(가제)</small><br><a href="#/archive">지난 전시 보관실 →</a></p>` : `<p class="hm-next"><a href="#/archive">지난 전시 보관실 →</a></p>`}
</section>
</div>`;
  }

  /* ── 계절 기획전 ── */
  function exhibition(id) {
    const ex = EX(id) || current(); setExColors(ex);
    const works = (ex.works || []).map(P).filter(Boolean);
    const ws = (ex.writings || []).map(W).filter(Boolean), wk = (ex.walks || []).map(WK).filter(Boolean);
    const fs = (ex.films || []).map(F).filter(Boolean), song = ex.song && T(ex.song);
    const hung = (ex.parts || []).filter(id => works.some(p => p.part === id));
    const restW = ws.filter(w => !hung.includes(partOfWriting(w))); // 어느 부에도 걸리지 않은 글만 따로
    document.title = `${ex.title} · ${ex.label} · ATELIER KANEIKO`;
    return `
<section class="hero"><div class="wrap">
  <div class="reveal in"><div class="k">${ex.status === "current" ? "지금 열린 전시" : ex.status === "archived" ? "지난 전시" : "다음 전시"} · ${esc(ex.label)} · ${esc(ex.period || "")}</div>
  <h1>${esc(ex.title)}</h1><span class="en sub">${esc(ex.subtitle || "")}</span><p class="lede">${esc(ex.intro)}</p>
  <div class="cta">${song ? `<button class="btn" type="button" data-play="${song.id}"><span data-pl="${song.id}">▶</span> 타이틀곡 「${esc(song.title)}」</button>` : ""}<a class="btn" href="#/archive">다른 계절 보기</a></div></div>
  ${ex.parts && works.length ? `<div class="ex-aside reveal in">
    <div class="k">전시 구성 · ${ex.parts.length}부</div>
    <ol class="ex-map">${ex.parts.map(PART).filter(Boolean).map(pt => { const ps = works.filter(p => p.part === pt.id); if (!ps.length) return ""; const f = ps[0];
      return `<li><a href="#part-${pt.id}" onclick="var t=document.getElementById('part-${pt.id}');if(t){t.scrollIntoView({behavior:'smooth'});}return false">${pic(f.file, f.title, { thumb: true })}<span><small>${pt.pre || ""}제${pt.no}부</small><b>${esc(pt.title)}${isNew(pt) ? NEWTAG : ""}</b></span><em>${ps.length}점</em></a></li>`; }).join("")}</ol>
    <p class="ex-sum">작품 ${works.length}점${ws.length ? ` · 글 ${ws.length}편` : ""}${fs.length ? ` · 영상 ${fs.length}편` : ""}${wk.length ? ` · 산행 ${wk.length}회` : ""}</p>
    ${(() => { const nx = ex.status === "current" && D.exhibitions.find(e => e.status === "upcoming"); if (!nx) return ""; const c = nx.colors && nx.colors.swatch ? nx.colors.swatch[0] : "currentColor";
      return `<a class="ex-next" href="#/exhibition/${esc(nx.id)}"><i aria-hidden="true" style="background:${esc(c)}"></i><span>다음 전시 · ${esc(nx.label)}</span><b>「${esc(nx.title)}」</b><em>${(nx.works || []).length ? "제1부 먼저 보기 →" : "곧 열립니다"}</em></a>`; })()}
  </div>` : `<div class="reveal in" style="font-size:14px;line-height:2;opacity:.85">작품 ${works.length}점${ws.length ? `<br>글 ${ws.length}편` : ""}${fs.length ? `<br>영상 ${fs.length}편` : ""}${wk.length ? `<br>산행 ${wk.length}회` : ""}</div>`}
</div></section>
${works.length ? `<section class="band"><div class="wrap">${head("사진 작품", "Works", `<span class="mute" style="font-size:14px">${works.length}점</span>`)}${ex.parts ? partsHTML(ex.parts, works, ws) : wallHTML(works)}<a class="to-archive reveal" href="#/photo"><span class="k">PHOTO ARCHIVE</span><b>사진 아카이브 전체 보기 →</b><em>지금까지 걸었던 ${D.photos.photos.filter(p => p.no).length}점 · 전시별로, 시선별로</em></a></div></section>` : `<section class="band"><div class="wrap"><p class="mute">작품이 모이면 이곳에 걸립니다.</p></div></section>`}
${restW.length ? `<section class="band tight"><div class="wrap">${head("이 계절의 글", "Literature")}<div class="cards">${restW.map(writingCard).join("")}</div></div></section>` : ""}
${fs.length ? `<section class="band stage"><div class="wrap">${head("이 계절의 영상", "Cinema")}<div class="posters">${fs.map(f => posterHTML(f)).join("")}</div></div></section>` : ""}
${wk.length ? `<section class="band"><div class="wrap">${head("걸어온 길", "Journey")}<div class="walks">${wk.map(walkCard).join("")}</div></div></section>` : ""}
<section class="band tight"><div class="wrap" style="text-align:center"><div class="k" style="margin-bottom:12px">EXIT · TRACES</div><p style="font-family:var(--serif,'Gowun Batang',serif);font-size:18px;line-height:1.9;margin:0 0 22px">전시를 다 보셨나요?<br>나가시는 길에 한 줄 남겨 주세요.</p><a class="ebtn" href="#/traces" style="display:inline-flex;border:1px solid currentColor;min-width:220px">머문 흔적 남기기 →</a></div></section>`;
  }

  /* ── 2. 사진 전시실 ── */
  function photoRoom() {
    setExColors(null);
    const parts = D.photos.parts, all = D.photos.photos, ex = current();
    const count = all.filter(p => p.no).length;
    document.title = "사진 아카이브 · ATELIER KANEIKO";
    return roomTitle("02", "PHOTO ARCHIVE", "사진 아카이브", `지금까지 계절 기획전에 걸었던 ${count}점을 모두 모아 두었습니다. 전시별로, 혹은 다섯 가지 시선으로 골라 보실 수 있습니다. 전시 이야기 전체는 「지난 전시」에 그대로 남아 있습니다. 작품을 누르면 전체 화면으로 열리고, 같은 날의 글과 음악, 산행 기록으로 이어집니다.`,
      `${arcSwitch("ex")}<div class="arc-pane" data-pane="view" hidden>${viewCards("")}</div><div class="chip-groups arc-pane" data-pane="ex" style="margin-top:22px">${(() => { const used = new Set(); const groups = [current(), ...D.exhibitions.filter(e => e !== current() && e.status === "archived")].map(e => { const ps = (e.parts || []).map(PART).filter(Boolean); ps.forEach(p => used.add(p.id)); return [e, ps]; }); const rest = parts.filter(p => !used.has(p.id)); if (rest.length) groups.push([null, rest]);
        return groups.filter(g => g[1].length).map(([e, ps]) => `<div class="chip-group${e && e.status === "archived" ? " past" : ""}">${e ? `<div class="cg-k">${esc(e.season || "")} · 「${esc(e.title)}」${e.status === "archived" ? " · 지난 전시" : ""}</div>` : ""}<nav class="chips" aria-label="장 바로가기">${ps.map(pt => `<button class="chip pchip" type="button" data-part="${pt.id}"${pt.color ? ` style="--c:${pt.color}"` : ""}><i></i>제${pt.no}부 ${esc(pt.title)}${isNew(pt) ? NEWTAG : ""}</button>`).join("")}</nav></div>`).join(""); })()}</div>`)
      + `<div class="wrap" style="padding:0 var(--pad)">${partsHTML(parts.map(p => p.id), all)}</div><div style="height:clamp(60px,8vw,120px)"></div>`;
  }

  function photoView(vid) {
    setExColors(null);
    const v = VIEW(vid), list = D.photos.photos.filter(p => p.view === vid);
    document.title = `${v[1]} · 사진 아카이브 · ATELIER KANEIKO`;
    return roomTitle("02", "PHOTOGRAPHY · " + v[1], v[2], v[3], `<div style="margin-top:26px">${viewCards(vid)}</div><a class="more" style="display:inline-block;margin-top:14px" href="#/photo">← 사진 아카이브 전체</a>`)
      + `<div class="wrap" style="padding:0 var(--pad)">${list.length ? `<section class="part-block">${wallHTML(list)}</section>` : `<p class="mute view-empty">이 시선의 사진은 다음 전시에서 걸릴 예정입니다.</p>`}</div><div style="height:clamp(60px,8vw,120px)"></div>`;
  }

  function lost() {
    document.title = "찾을 수 없음 · ATELIER KANEIKO";
    return `<section class="band lost"><div class="wrap"><div class="cat-guide cg-lost"><img src="brand/cats/guide.png" alt="" aria-hidden="true" class="cat"><p class="say">길을 잃으셨나요?<br>등불 들고 입구까지 모셔다 드릴게요.</p><a class="btn solid" href="#/">입구로 →</a></div></div></section>`;
  }
  function photoViewer(id) {
    const all = D.photos.photos;
    const i = all.findIndex(p => p.id === id), p = all[i];
    if (!p) return photoRoom();
    const prev = all[(i - 1 + all.length) % all.length], next = all[(i + 1) % all.length];
    document.title = `${p.title} · 사진 아카이브 · ATELIER KANEIKO`;
    document.body.style.overflow = "hidden";
    keyHandler = e => { if (e.key === "ArrowLeft") location.hash = "#/photo/" + prev.id; else if (e.key === "ArrowRight") location.hash = "#/photo/" + next.id; else if (e.key === "Escape") location.hash = "#/photo"; };
    const w = p.writing && W(p.writing);
    return `<div class="viewer" role="dialog" aria-modal="true" aria-label="${esc(p.title)}">
  <div class="vt"><span class="k" style="color:#a89c8e">${p.no ? "No. " + String(p.no).padStart(2, "0") + " · " : ""}${PART(p.part) ? (PART(p.part).pre || "") + "제" + PART(p.part).no + "부 " + esc(PART(p.part).title) : "PHOTOGRAPHY"} · ${i + 1} / ${all.length}</span><a href="#/photo" aria-label="닫기">닫기 ✕</a></div>
  <div class="stagebox tone-${(PART(p.part) || {}).tone || "original"}" data-tonebox><a class="nav-btn" href="#/photo/${prev.id}" aria-label="이전 작품"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></a><img src="photos/${esc(p.file)}.jpg?v=w1" alt="${esc(p.title + " · " + p.place)}" decoding="async"><a class="nav-btn" href="#/photo/${next.id}" aria-label="다음 작품"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></a></div>
  <div class="vinfo"><div><h1>${esc(p.title)}${draftTag(p)}</h1><p>${esc(p.en || "")} · ${fmtDate(p.date)} · ${esc(p.place)}</p>${p.note ? `<p style="font-family:var(--serif);color:#ddd3c6;font-size:16px;margin-top:10px">작가 노트 — ${esc(p.note)}</p>` : w ? `<p style="font-family:var(--serif);color:#ddd3c6;font-size:16px;margin-top:10px">${esc(w.text.split("\n").filter(Boolean).slice(0, 2).join(" "))}</p>` : ""}</div>
  <div class="links">${((PART(p.part) || {}).tone || "original") !== "original" ? `<button type="button" class="tone-btn" data-tonetoggle aria-pressed="false">원래 색으로 보기</button>` : ""}${workLinks(p)}</div></div>
</div>`;
  }

  /* ── 3. 문학 전시실 ── */
  const wkey = w => (w.date || "").split(".").map(x => x.trim().padStart(2, "0")).join("");
  const WS = () => D.writings.map((w, i) => [w, i]).sort((a, b) => wkey(b[0]).localeCompare(wkey(a[0])) || a[1] - b[1]).map(x => x[0]);
  /* 웹툰: data/site.json 의 webtoons 목록 (회차 페이지는 /webtoon/작품id/회차/) */
  const toonBand = () => {
    const ts = D.site.webtoons || []; if (!ts.length) return "";
    return `<section class="band tight" id="webtoon"><div class="wrap">${head("웹툰", "Webtoon", `<span class="mute" style="font-size:14px">${ts.length}편</span>`)}<div class="toons">${ts.map(t => { const eps = t.episodes || [], last = eps[eps.length - 1], first = eps[0];
      return `<article class="toon reveal"><a class="toon-cover" href="${esc(t.hub || (first ? first.href : "#/literature"))}"><img src="${esc(t.cover)}" alt="《${esc(t.title)}》 표지" loading="lazy"></a><div class="toon-body"><div class="k">${esc(t.genre || "웹툰")}${t.status ? ` · ${esc(t.status)}` : ""}</div><h3 class="serif">《${esc(t.title)}》</h3>${t.en ? `<div class="en mute">${esc(t.en)}</div>` : ""}<p class="serif">${esc(t.blurb || "")}</p><ol class="toon-eps">${eps.map(e => `<li><a href="${esc(e.href)}"><span>제${e.no}화</span>${esc(e.title)}${e.date ? `<em>${esc(e.date)}</em>` : ""}</a></li>`).join("")}</ol><div class="toon-go">${first ? `<a class="more" href="${esc(first.href)}">${eps.length > 1 ? "제1화부터 " : ""}읽기 →</a>` : ""}${t.hub ? `<a class="more" href="${esc(t.hub)}">웹툰관 둘러보기 →</a>` : ""}</div>${t.credit ? `<p class="mute toon-credit">${esc(t.credit)}</p>` : ""}</div></article>`; }).join("")}</div></div></section>`;
  };
  /* 계절별 문학 작품집 (THE LITERARY ATELIER) */
  const LSEA = { spring: ["봄의 문장들", "설렘과 시작", "#8FA287", "SPRING"], summer: ["여름의 문장들", "자유와 열정", "#3D6A8A", "SUMMER"], autumn: ["가을의 문장들", "기억이 물드는 시간", "#C8714E", "AUTUMN"], winter: ["겨울의 문장들", "고요함에 머무는 시간", "#8E8A84", "WINTER"] };
  const LCOVER = { "2026-autumn": "a12-boardwalk", "2026-winter": "tg06-forest-sky" };
  const LORDER = ["spring", "summer", "autumn", "winter"];
  const lcols = () => { const m = {}; D.writings.forEach(w => { if (w.season) (m[w.season] = m[w.season] || []).push(w); }); return Object.keys(m).sort((x, y) => { const [ya, sa] = x.split("-"), [yb, sb] = y.split("-"); return ya - yb || LORDER.indexOf(sa) - LORDER.indexOf(sb); }).map(k => ({ key: k, year: k.split("-")[0], sea: k.split("-")[1], items: m[k].slice().sort((p, q) => wkey(p).localeCompare(wkey(q))) })); };
  const lnow = cs => { const mo = new Date().getMonth() + 1, se = mo <= 2 || mo === 12 ? "winter" : mo <= 5 ? "spring" : mo <= 8 ? "summer" : "autumn"; return cs.find(c => c.sea === se && c.year == (mo <= 2 ? new Date().getFullYear() - 1 : new Date().getFullYear())) || cs[cs.length - 1]; };
  const lbook = (c, cls) => { const [ko, th, col, en] = LSEA[c.sea]; const ph = LCOVER[c.key] || (c.items[0] || {}).photo;
    return `<span class="lbk ${cls || ""} lbk-${c.sea}" style="--sc:${col}"><span class="lbk-sp" aria-hidden="true"><i>${en} · ${c.year}</i></span><span class="lbk-cv"><small class="lbk-br" data-noi18n>ATELIER KANEIKO</small><span class="lbk-ph">${ph ? pic(ph, ko) : ""}</span><span class="lbk-tx"><b>${ko}</b><em data-noi18n>${en} COLLECTION</em><span class="lbk-au">${SIGN("lbk-sg")}</span></span></span></span>`; };
  const lnext = cs => { const last = cs[cs.length - 1]; if (!last) return []; let y = +last.year, i = LORDER.indexOf(last.sea); const out = []; while (out.length < 2) { i++; if (i > 3) { i = 0; y++; } out.push({ year: String(y), sea: LORDER[i] }); } return out; };
  const lsoon = u => { const [ko, th, col, en] = LSEA[u.sea]; return `<span class="lbk md lbk-soon" style="--sc:${col}"><span class="lbk-sp" aria-hidden="true"><i>${en} · ${u.year}</i></span><span class="lbk-cv"><span class="lbk-ph lbk-blank" aria-hidden="true"><svg viewBox="0 0 120 90"><path d="M8 72 L38 40 L54 54 L74 30 L112 72" fill="none" stroke="currentColor" stroke-width="1.2"/><circle cx="88" cy="22" r="7" fill="none" stroke="currentColor" stroke-width="1.2"/></svg></span><span class="lbk-tx"><b>${ko}</b><em data-noi18n>${en} COLLECTION</em></span></span></span>`; };
  function literature(sel) {
    setExColors(current());
    const b = D.site.artist.book;
    document.title = "문학 전시실 · ATELIER KANEIKO";
    const cs = lcols(), now = lnow(cs), cur = cs.find(c => c.key === sel) || now;
    const first = w => esc((w.text || "").split("\n").filter(Boolean)[0] || "");
    const [ko, th, col] = LSEA[cur.sea];
    const years = [...new Set(cs.map(c => c.year))];
    return `<section class="mag latr"><div class="wrap">
  <header class="mag-mast reveal"><div class="mag-no" data-noi18n><span>ROOM 03 · LITERATURE</span><span>THE LITERARY ATELIER</span></div><div class="lat-mh"><div><h1>문학 전시실</h1><p class="lat-tag">계절이 지나간 자리에<br>문장이 남습니다.</p><i class="lat-hl" aria-hidden="true"></i></div><p class="lat-intro">시와 산문, 그리고 첫 산문시집.<br>문장이 태어난 자리의 사진과 함께<br>마음에 머문 순간들을<br>계절마다 한 권의 책으로 묶습니다.</p></div></header>
  <div class="lat-lbl reveal" data-noi18n><span>${cur === now ? "CURRENT EXHIBITION" : "LITERARY COLLECTION"}</span><span>${LSEA[cur.sea][3]} ${cur.year}</span><img class="lat-walk wk-day" src="/brand/walker-manuscript.webp" alt="원고지 위를 걷는 사람" width="1400" height="520" decoding="async"><img class="lat-walk wk-night" src="/brand/walker-manuscript-night.webp" alt="원고지 위를 걷는 사람" width="1400" height="520" decoding="async"></div>
  <div class="lat-hero lat-${cur.sea} reveal" style="--sc:${col}">
    <a class="lat-hb" href="#lat-toc" data-lopen aria-label="${ko} 펼쳐보기">${lbook(cur, "big")}</a>
    <div class="lat-hi"><p class="lat-cap" data-noi18n><span>VOL. ${String(cs.indexOf(cur) + 1).padStart(2, "0")}</span> · ${LSEA[cur.sea][3]} COLLECTION · ${cur.year}</p><h2>${ko}</h2><p class="lat-th">${th}</p><a class="lat-go" href="#lat-toc" data-ltoc>작품집 펼쳐보기 <span aria-hidden="true">→</span></a></div>
  </div>
  ${cs.length > 1 ? `<div class="lat-lib reveal"><div class="mag-k lat-libk"><span data-noi18n>THE SEASONAL LIBRARY</span><span>계절의 서재</span></div><div class="lat-shelf" role="tablist" aria-label="계절별 작품집">${cs.map(c => `<a role="tab" aria-selected="${c === cur}" class="lat-sb${c === cur ? " on" : ""}" style="--sc:${LSEA[c.sea][2]}" href="#/literature/s-${c.key}">${lbook(c, "md")}<span class="lat-sl"><b>${LSEA[c.sea][0]}</b><small data-noi18n>VOL. ${String(cs.indexOf(c) + 1).padStart(2, "0")} · ${LSEA[c.sea][3]} ${c.year}</small></span></a>`).join("")}${lnext(cs).map((u, k) => `<div class="lat-sb lat-soon" style="--sc:${LSEA[u.sea][2]}" aria-label="${LSEA[u.sea][0]} · 준비 중">${lsoon(u)}<span class="lat-sl"><b>${LSEA[u.sea][0]}</b><small data-noi18n>VOL. ${String(cs.length + k + 1).padStart(2, "0")} · ${LSEA[u.sea][3]} ${u.year}</small><i>준비 중</i></span></div>`).join("")}</div></div>` : ""}
  <div class="lat-toc" id="lat-toc" style="--sc:${col}"><div class="mag-k mag-ck reveal"><span>CONTENTS · ${esc(ko)}</span><span>${cur.items.length}편</span></div>
  <ol class="mag-toc lat-ol">${cur.items.map((w, i) => `<li class="reveal"><a href="#/literature/${w.id}"><span class="n" data-noi18n>${String(i + 1).padStart(2, "0")}</span><span class="b"><b>${esc(w.title)}${draftTag(w)}</b><em>${first(w)}…</em></span><span class="m">${esc(w.place || "")}<span class="dt">${esc(w.date || "")}</span></span><i class="go" aria-hidden="true">›</i></a></li>`).join("")}</ol></div>
  <div class="lat-arc reveal"><div class="mag-k"><span>LITERARY ARCHIVE</span></div>${years.map(y => `<div class="lat-yr"><b data-noi18n>${y} LITERARY COLLECTION</b><span>${cs.filter(c => c.year === y).map(c => `<a href="#/literature/s-${c.key}"${c === cur ? ' aria-current="true"' : ""}>${LSEA[c.sea][0]}</a>`).join("<i>·</i>")}</span></div>`).join("")}</div>
  ${D.writings.some(w => w.sample) ? '<p class="notice">‘샘플 글’ 표시가 붙은 작품은 자리를 잡기 위한 예시입니다. 실제 글로 바꾸면 표시가 사라집니다.</p>' : ""}
</div></section>`
      + toonBand()
      + `<section class="book-band" id="book"><div class="wrap two">
  <div class="hb-wrap reveal"><div class="hb" role="img" aria-label="${esc(b.kind)} 《닿을 수 없는 계절: 평행선의 연대》 · ${esc(D.site.author)}">
    <span class="hb-spine" aria-hidden="true"><b>닿을 수 없는 계절</b><i data-noi18n>KAN EIKO</i></span>
    <span class="hb-cover"><span class="hb-k">${esc(b.kind)}</span><span class="hb-lines" aria-hidden="true"><i></i><i></i></span><span class="hb-t">닿을 수 없는<br>계절</span><span class="hb-s">평행선의 연대</span><span class="hb-au" data-noi18n>Kan Eiko</span><span class="hb-pub" data-noi18n>ATELIER KANEIKO</span></span>
    <span class="hb-pages" aria-hidden="true"></span><span class="hb-ribbon" aria-hidden="true"></span>
  </div><p class="hb-cap" data-noi18n>FIRST EDITION · HARDCOVER</p></div>
  <div class="reveal"><div class="k" style="color:inherit;opacity:.75">THE BOOK · 아홉 개의 정거장</div>
    ${b.about.map(t => `<p class="serif" style="font-size:18px;line-height:1.95;margin:18px 0 0">${esc(t)}</p>`).join("")}
    <ol class="stops">${b.stops.map((s, i) => `<li><span>${String(i + 1).padStart(2, "0")}</span>${esc(s)}</li>`).join("")}<li style="opacity:.75"><span>끝</span>${esc(b.end)}</li></ol>
  </div></div></section>`;
  }

  function writingView(id) {
    if (id && id.startsWith("s-")) return literature(id.slice(2));
    const w = W(id); if (!w) return literature();
    setExColors(null);
    const L = WS(), i = L.indexOf(w), prev = L[i - 1], next = L[i + 1];
    const p = D.photos.photos.find(x => x.writing === w.id);
    const wk = w.walk && WK(w.walk), song = p && p.song && T(p.song);
    document.title = `${w.title} · 문학 전시실 · ATELIER KANEIKO`;
    return `<section class="band"><div class="wrap">
  <a class="more" href="#/literature${w.season ? "/s-" + w.season : ""}">← ${w.season && LSEA[w.season.split("-")[1]] ? LSEA[w.season.split("-")[1]][0] : "문학 전시실"}</a>
  <div class="two" style="margin-top:36px">
    ${p || w.photo ? `<figure class="frame reveal in" style="margin:0">${pic(p ? p.file : w.photo, w.title, { eager: true })}<figcaption class="mute" style="font-size:13px;margin-top:12px">${p ? `${esc(p.title)} · ${fmtDate(p.date)} · ${esc(p.place)}` : esc(w.place || "")}</figcaption></figure>` : "<div></div>"}
    <article class="reveal in"><div class="mute" style="font-size:13px">${esc(w.place || "")} · ${esc(w.date || "")}${draftTag(w)}</div>
      <h1 style="font-size:clamp(36px,4vw,50px);margin-top:18px">${esc(w.title)}</h1>
      <p class="poem">${esc(w.text)}</p>
      <div class="links" style="margin-top:36px">${p ? `<a href="#/photo/${p.id}">사진 크게 보기 →</a>` : ""}${wk ? `<a href="${blog(wk.id)}">이 날의 산행 기록 →</a>` : ""}${song ? `<a href="#/music/${song.id}">함께 들을 곡 →</a>` : ""}</div>
    </article>
  </div>
  <nav class="wnav" aria-label="다른 글">${prev ? `<a class="wn prev" href="#/literature/${prev.id}"><span class="wn-k">← 이전 글</span><b>${esc(prev.title)}</b><span class="wn-m">${esc(prev.place || "")}<br>${esc(prev.date || "")}</span></a>` : `<a class="wn prev" href="#/literature"><span class="wn-k">← 돌아가기</span><b>문학 전시실</b><span class="wn-m">모든 시와 산문</span></a>`}${next ? `<a class="wn next" href="#/literature/${next.id}"><span class="wn-k">다음 글 →</span><b>${esc(next.title)}</b><span class="wn-m">${esc(next.place || "")}<br>${esc(next.date || "")}</span></a>` : `<a class="wn next" href="#/literature"><span class="wn-k">돌아가기 →</span><b>문학 전시실</b><span class="wn-m">모든 시와 산문</span></a>`}</nav>
</div></section>`;
  }

  /* ── 4. 음악 전시실 ── */
  function music(id) {
    const mvs = readyFilms();
    setExColors(null);
    const WM = window.WalkMusic, st = WM ? WM.state() : {};
    const t = T(id) || (st.playing || st.time > 0 || st.id !== D.site.themeSong ? T(st.id) : null) || T(D.music.featured) || T(D.site.themeSong) || D.music.tracks[0];
    const pl = D.music.playlists || [], SR = D.music.series || [];
    document.title = `${id ? t.title + " · " : ""}음악 전시실 · ATELIER KANEIKO`;
    const rel = t.related || {}, relLinks = [];
    const relPhoto = D.photos.photos.find(p => p.song === t.id); if (relPhoto) relLinks.push(["사진", relPhoto.title, `#/photo/${relPhoto.id}`]);
    if (rel.writing && W(rel.writing)) relLinks.push(["문학", W(rel.writing).title, `#/literature/${rel.writing}`]);
    if (rel.walk && WK(rel.walk)) relLinks.push(["산행 기록", WK(rel.walk).title, `/trail/#${rel.walk}`]);
    if (rel.exhibition && EX(rel.exhibition)) relLinks.push(["전시", EX(rel.exhibition).title, `#/exhibition/${rel.exhibition}`]);
    const myPl = pl.find(p => p.tracks.includes(t.id)), mySr = SR.find(r => r.parts.some(x => x[0] === t.id));
    const myPart = mySr ? mySr.parts.find(x => x[0] === t.id) : null;
    const where = myPl ? `${esc(myPl.label)} 「${esc(myPl.title)}」` : mySr ? `NARRATIVE SERIES NO. ${esc(mySr.no)} · ${esc(myPart[1])}` : "SEASON RECORDS";
    const film = mvs.find(f => f.song === t.id);
    const vols = pl.slice().reverse().map((p, i) => ({ p, vol: String(i + 1).padStart(2, "0") })).reverse();
    const selPl = myPl || pl[0];
    const year = x => (String(x.date || "").match(/(20\d\d)/) || [])[1] || "";
    const sea = x => { const q = pl.find(p => p.tracks.includes(x.id)); const r = SR.find(r => r.parts.some(y => y[0] === x.id)); return q ? `${q.label} 「${q.title}」` : r ? `NARRATIVE NO. ${r.no}` : ""; };
    const rec = x => `<button type="button" class="lr-rec" data-pick="${x.id}"${x.id === t.id ? ' aria-current="true"' : ""}><span class="lr-rec-cv">${pic(x.cover, "", { thumb: true })}</span>${(() => { const sp = (SR.find(r => r.parts.some(p => p[0] === x.id)) || { parts: [] }).parts.find(p => p[0] === x.id); return sp && sp[2] !== x.title ? `<b>${esc(sp[2])} <i>${esc(x.title)}</i></b>` : `<b>${esc(x.title)}</b>`; })()}<span>${fmtTime(x.duration)} · ${esc(sea(x))}</span></button>`;
    const grid = list => `<div class="lr-grid">${list.map(rec).join("")}</div>`;
    const years = [...new Set(D.music.tracks.map(year).filter(Boolean))].sort().reverse();
    const stanzas = t.lyrics ? t.lyrics.trim().split(/\n\s*\n/).map(b => b.split("\n").filter(x => x.trim()).length).filter(Boolean).join(",") : "";
    return `<section class="band lr"><div class="wrap">
<header class="lr-hd reveal"><div class="lr-k" data-noi18n>ROOM 04 · MUSIC</div><h1 class="lr-t">음악이 머무는 방</h1><div class="lr-en" data-noi18n>THE LISTENING ROOM</div>
<p class="lr-lead">사진으로 다 담지 못한 풍경과<br>문장으로 다 전하지 못한 마음을<br>음악으로 남겨 둡니다.</p><p class="lr-tag" data-noi18n>Some moments become music.</p></header>

<div class="lr-np" data-mode="lp" aria-label="지금 감상 중인 음악">
  <div class="lr-stage">
    <div class="lr-v lr-v-lp"><div class="alb-set" data-alb="${t.id}" data-play="${t.id}" role="button" tabindex="0" aria-label="「${esc(t.title)}」 재생"><div class="alb-lp" aria-hidden="true"><i style="background-image:url(photos/${esc(t.cover)}.jpg)"></i></div><span class="alb-mk" aria-hidden="true">▶</span><img class="album" src="photos/${esc(t.cover)}.jpg" alt="앨범 커버: ${esc(t.title)}"></div></div>
    ${film ? `<div class="lr-v lr-v-mv"><video controls preload="none" playsinline poster="photos/${esc(film.poster)}.jpg" src="${esc(film.file)}"></video></div>` : ""}
    <div class="lr-v lr-v-ly"><p class="lr-lyfull"${t.lyrics ? " data-noi18n" : ""}>${t.lyrics ? esc(t.lyrics) : "가사가 아직 등록되지 않았어요."}</p></div>
  </div>
  <div class="lr-info">
    <div class="lr-k" data-noi18n>NOW PLAYING</div>
    <h2 class="lr-song">${esc(t.title)}</h2>
    <p class="lr-meta"><span data-noi18n>Kan Eiko</span> · ${where}${t.en ? `<br><i data-noi18n>${esc(t.en)}</i>` : ""}</p>
    <div class="lyr lyr-st lr-flow" data-lyr="${t.id}" data-st="${stanzas}" aria-label="흐르는 가사"><div class="lyr-v"><div class="lyr-in"><p class="lyr-l on">♪</p></div></div></div>
    <div class="lr-seekrow"><input class="lr-seek" type="range" min="0" max="1000" value="0" data-seek aria-label="재생 위치"><span class="lr-tm"><span data-cur>0:00</span><span data-dur>${fmtTime(t.duration)}</span></span></div>
    <div class="lr-ctl"><button type="button" data-prev aria-label="이전 곡">⏮</button><button type="button" class="pp lr-pp" data-play="${t.id}" aria-label="재생"><span data-pl="${t.id}">▶</span></button><button type="button" data-next aria-label="다음 곡">⏭</button><span class="lr-cont">곡이 끝나면 다음 곡이 이어집니다</span></div>
    <div class="lr-modes" role="tablist" aria-label="감상 방식"><button type="button" role="tab" data-mode-to="lp" aria-selected="true">LP 감상</button>${film ? `<button type="button" role="tab" data-mode-to="mv" aria-selected="false">영상 감상</button>` : ""}<button type="button" role="tab" data-mode-to="ly" aria-selected="false">가사 감상</button><button type="button" class="lr-tobehind" data-goto="lr-behind">작가 노트 ↓</button></div>
  </div>
</div>
</div></section>

${SR.map(sr => { const P = sr.parts.map(([pid, k, sub]) => ({ x: T(pid), k, sub })).filter(o => o.x); return P.length ? `<section class="band lr lr-sx"><div class="wrap">
<div class="lr-sh"><span class="lr-k" data-noi18n>SPECIAL EXHIBITION</span><h2>내러티브 특별 기획전</h2><span class="lr-sh-en" data-noi18n>SEASON RECORDS · NARRATIVE SERIES</span></div>
<div class="lr-sxc reveal"><div class="lr-sx-no" data-noi18n>NO. ${esc(sr.no)}</div><h3 class="lr-sx-t">${esc(sr.title)}</h3><p class="lr-sx-sub">${esc(sr.tag || (P.length === 2 ? "두 곡, 하나의 이야기." : `${P.length}곡, 하나의 이야기.`))}</p>${sr.concept ? `<p class="lr-sx-con">${esc(sr.concept)}</p>` : ""}
<div class="lr-sx-p${P.length > 2 ? " many" : ""}" style="--n:${P.length}">${P.map((o, i) => `<a class="lr-sx-i" href="#/music/${o.x.id}"${o.x.id === t.id ? ' aria-current="true"' : ""}><span class="lr-sx-cv">${pic(o.x.cover, "", { thumb: true })}</span><span class="lr-sx-k" data-noi18n>${esc(o.k)}</span><b>${esc(o.sub)}</b><span class="lr-sx-d">${esc(o.x.en || "")} · ${fmtTime(o.x.duration)}</span></a>`).join(`<span class="lr-sx-ar" aria-hidden="true"></span>`)}</div>
<div class="lr-sx-gow"><button type="button" class="lr-sx-go" data-pick="${esc(P[0].x.id)}">${P.length}곡 이어서 감상하기 →</button></div>
${sr.plan ? `<details class="lr-sx-plan"><summary class="lr-sx-ph"><span data-noi18n>10 LETTERS</span><span>열 곡의 흐름 보기 · ${sr.plan.reduce((a, [, xs]) => a + xs.filter(r => r[3] && T(r[3])).length, 0)}/10 공개</span></summary>${sr.plan.map(([act, xs]) => `<div class="lr-sx-act"><div class="lr-sx-an">${esc(act)}</div><ol>${xs.map(([n, v, ti, id, tag]) => { const x = id && T(id); return `<li class="${x ? "on" : ""}${tag ? " end" : ""}"><span class="lr-sx-n" data-noi18n>${esc(n)}</span><span class="lr-sx-vo ${v === "남" ? "m" : "f"}">${esc(v)}</span>${x ? `<a href="#/music/${x.id}">「${esc(ti)}」</a>` : `<span class="lr-sx-ti">「${esc(ti)}」</span>`}<span class="lr-sx-st">${x ? "공개" : tag ? esc(tag) : "예정"}</span></li>`; }).join("")}</ol></div>`).join("")}<p class="lr-sx-fn">다음 곡들은 차례로 공개됩니다.</p></details>` : ""}<p class="lr-sx-in">${esc(sr.intro)}</p>
</div></div></section>` : ""; }).join("")}

<section class="band lr lr-cx"><div class="wrap">
<div class="lr-sh"><span class="lr-k" data-noi18n>SEASON COLLECTIONS</span><h2>계절의 음반장</h2></div>
<div class="lr-cols" role="tablist" aria-label="계절 컬렉션">${vols.map(({ p, vol }) => { const xs = p.tracks.map(T).filter(Boolean); const cv = xs[0]; return `<button type="button" role="tab" class="lr-col" data-col="${p.id}" aria-selected="${p === selPl}"><span class="lr-col-cv">${cv ? pic(cv.cover, "", { thumb: true }) : ""}</span><span class="lr-col-v" data-noi18n>VOL. ${vol}</span><span class="lr-col-l">${esc(p.label)}</span><b>${esc(p.title)}</b><span class="lr-col-n">수록곡 ${xs.length}곡</span></button>`; }).join("")}</div>
${pl.map(p => { const xs = p.tracks.map(T).filter(Boolean); return `<div class="lr-tl" data-col-list="${p.id}"${p === selPl ? "" : " hidden"}><div class="lr-tl-h"><b>${esc(p.label)} 「${esc(p.title)}」</b>${xs[0] ? `<button type="button" class="lr-all" data-pick="${xs[0].id}">▶ 전체 재생</button>` : ""}</div><ol class="tracks lr-tracks">${xs.map((x, i) => `<li><button type="button" data-pick="${x.id}"${x.id === t.id ? ' aria-current="true"' : ""}><span class="n">${String(i + 1).padStart(2, "0")}</span>${pic(x.cover, "", { thumb: true })}<span class="t">${esc(x.title)}</span><span class="d">${fmtTime(x.duration)}</span></button></li>`).join("")}</ol></div>`; }).join("")}
</div></section>

<section class="band lr lr-bx" id="lr-behind"><div class="wrap">
<div class="lr-sh"><span class="lr-k" data-noi18n>BEHIND THE MUSIC</span><h2>음악이 태어난 자리</h2><span class="lr-sh-en">「${esc(t.title)}」</span></div>
<div class="lr-bxg">
  ${t.intro ? `<div class="lr-bi"><div class="lr-bk">작품 이야기</div><p class="lr-clip" data-clip>${esc(t.intro)}</p><button type="button" class="lr-more" data-more hidden>펼쳐 보기</button></div>` : ""}
  ${t.note ? `<div class="lr-bi"><div class="lr-bk">작가의 창작 노트</div><p class="lr-clip" data-clip>${esc(t.note)}</p><button type="button" class="lr-more" data-more hidden>펼쳐 보기</button></div>` : ""}
  <details class="lr-bi lr-bly"><summary><span class="lr-bk">노래의 가사</span><span class="lr-sum">가사 펼쳐 보기</span></summary><p${t.lyrics ? " data-noi18n" : ' class="mute"'}>${t.lyrics ? esc(t.lyrics) : "가사가 아직 등록되지 않았어요."}</p></details>
  ${relLinks.length ? `<div class="lr-bi lr-rel"><div class="lr-bk">함께 보는 작품</div>${relLinks.map(([k, n, h]) => `<a href="${h}"><span>${k}</span>「${esc(n)}」 →</a>`).join("")}</div>` : ""}
</div>
</div></section>
${mvs.length ? `<section class="band lr" style="padding-top:0"><div class="wrap">${head("뮤직비디오", "Music Videos")}<div class="posters">${mvs.map(f => posterHTML(f)).join("")}</div><p class="mute" style="font-size:13px;margin-top:18px">영상을 재생하면 배경음악은 잠시 멈추고, 영상을 멈추면 다시 이어집니다.</p></div></section>` : ""}
<section class="band lr lr-ax"><div class="wrap">
<div class="lr-sh"><span class="lr-k" data-noi18n>THE RECORD ARCHIVE</span><h2>모든 음악의 기록</h2><span class="lr-sh-en">${D.music.tracks.length}곡</span></div>
<div class="lr-af" role="tablist" aria-label="아카이브 보기"><button type="button" role="tab" data-arch="all" aria-selected="true">전체</button><button type="button" role="tab" data-arch="season" aria-selected="false">계절</button>${SR.length ? `<button type="button" role="tab" data-arch="nar" aria-selected="false">내러티브</button>` : ""}<button type="button" role="tab" data-arch="year" aria-selected="false">연도별</button></div>
<div data-arch-p="all">${grid(D.music.tracks)}</div>
<div data-arch-p="season" hidden>${pl.map(p => `<h3 class="lr-ag">${esc(p.label)} 「${esc(p.title)}」</h3>${grid(p.tracks.map(T).filter(Boolean))}`).join("")}</div>
${SR.length ? `<div data-arch-p="nar" hidden>${SR.map(r => `<h3 class="lr-ag">NO. ${esc(r.no)} 「${esc(r.title)}」</h3>${grid(r.parts.map(x => T(x[0])).filter(Boolean))}`).join("")}</div>` : ""}
<div data-arch-p="year" hidden>${years.map(y => `<h3 class="lr-ag">${y}</h3>${grid(D.music.tracks.filter(x => year(x) === y))}`).join("")}</div>
</div></section>`;
  }

  /* ── 5. 영상 전시실 ── */
  function cinema() {
    setExColors(null);
    const ready = readyFilms(), f = ready[0];
    document.title = "영상 전시실 · ATELIER KANEIKO";
    return `<section class="band stage"><div class="wrap">
  <div class="k">ROOM 04 · CINEMA</div><h1 style="font-weight:300;font-size:clamp(46px,6vw,84px);margin:16px 0 52px">영상 전시실</h1>
  ${f ? `<div class="cine">${posterHTML(f, true)}<div><div style="font-size:13px;color:var(--stage-acc)">상영 중 · ${esc(f.kind)}</div><h2 style="font-weight:300;font-size:clamp(34px,4vw,48px);margin-top:14px">${esc(f.title)}</h2>${f.note ? `<p class="serif" style="font-size:18px;line-height:1.9;color:#c9bfb2;margin:20px 0 0;max-width:32em">${esc(f.note)}</p>` : ""}
    <div class="cta"><a class="btn" style="background:var(--stage-ink);color:var(--stage);border-color:transparent" href="#/cinema/${f.id}">▶ 상영하기</a>${f.photo ? `<a class="btn" href="#/photo/${f.photo}">같은 날의 사진 →</a>` : ""}</div>
    <p class="mute" style="font-size:13px;margin-top:22px">영상을 재생하면 배경음악은 잠시 멈추고, 영상을 멈추면 다시 이어집니다.</p></div></div>` : ""}
</div></section>
<section class="band stage" style="padding-top:0"><div class="wrap">${head("상영 목록", "Programme", '<span class="mute" style="font-size:13px">뮤직비디오 · 산행과 여행 · 시와 사진</span>')}<div class="posters">${D.films.films.map(x => posterHTML(x)).join("")}</div></div></section>`;
  }

  function filmView(id) {
    const f = F(id); if (!f) return cinema();
    setExColors(null);
    document.title = `${f.title} · 뮤직비디오 · ATELIER KANEIKO`;
    const ph = P(f.poster), poster = "photos/" + (ph ? ph.file : f.poster) + ".jpg";
    const wk = f.walk && WK(f.walk), song = f.song && T(f.song);
    return `<section class="band stage"><div class="wrap">
  <a class="more" href="#/music">← 음악 전시실</a>
  <div style="margin-top:28px">${f.status === "planned"
      ? `<div class="poster planned" style="max-width:360px">${pic(ph ? ph.file : f.poster, "")}<div class="pi"><div class="pk">제작 예정</div><div class="pt">${esc(f.title)}</div></div></div>`
      : `<video class="screen ${f.orient === "portrait" ? "portrait" : ""}" controls playsinline preload="metadata" poster="${esc(poster)}" src="${esc(f.file)}"><p>이 브라우저에서는 영상을 재생할 수 없어요.</p></video>`}</div>
  <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:20px;margin-top:28px">
    <div><div class="k">${esc(f.kind)}${f.date ? " · " + fmtDate(f.date) : ""}${f.place ? " · " + esc(f.place) : ""}${f.duration ? " · " + fmtTime(f.duration) : ""}</div><h1 style="font-weight:300;font-size:clamp(32px,4vw,48px);margin-top:10px">${esc(f.title)}</h1><div class="en mute" style="font-size:19px">${esc(f.en || "")}</div>${f.note ? `<p class="serif" style="font-size:17px;line-height:1.9;color:#c9bfb2;max-width:36em">${esc(f.note)}</p>` : ""}${f.status === "planned" ? '<p class="mute">준비 중인 작품입니다. 완성되면 이 자리에서 상영합니다.</p>' : ""}</div>
    <div class="links" style="align-self:end">${f.photo && P(f.photo) ? `<a href="#/photo/${f.photo}">사진 「${esc(P(f.photo).title)}」 →</a>` : ""}${wk ? `<a href="${blog(wk.id)}">그날의 산행 기록 →</a>` : ""}${song ? `<a href="#/music/${song.id}">곡 「${esc(song.title)}」 →</a>` : ""}</div>
  </div>
</div></section>`;
  }

  /* ── 6. 여정 ── */
  function journey() {
    setExColors(null);
    const km = D.walks.reduce((a, w) => a + (w.km || 0), 0), up = D.walks.reduce((a, w) => a + (w.up || 0), 0);
    document.title = "여정 · ATELIER KANEIKO";
    return roomTitle("06", "JOURNEY", "여정", "산과 둘레길을 걸은 기록. 한 번 한 번의 산행은 자세한 기록이 있는 산행 블로그로 이어집니다.",
      `<div class="stats"><div><b>${D.walks.length}</b><span>번의 걸음</span></div><div><b>${km.toFixed(1)}km</b><span>걸은 거리</span></div><div><b>${up.toLocaleString()}m</b><span>오른 높이</span></div></div>`)
      + (D.travel.length ? `<section class="band tight"><div class="wrap">${head("여행", "Travels")}<div class="walks">${D.travel.map(t => `<a class="walk reveal" href="${esc(t.url)}">${t.photo ? pic(t.photo, t.title, { thumb: true }) : `<div class="noimg" style="background:${esc(t.color || "")}" aria-hidden="true"></div>`}<div class="in"><div class="k">${esc(t.region)}</div><h3>${esc(t.title)}</h3><p>${esc(t.when || "")}${t.route ? " · " + esc(t.route) : ""}</p></div></a>`).join("")}</div></div></section>
` : "") + `<section class="band tight"><div class="wrap">${head("산행 기록", "Walks", `<a class="more" href="${esc(D.site.links.blog)}">산행 블로그 전체 →</a>`)}<div class="walks">${D.walks.map(walkCard).join("")}</div></div></section>`;
  }

  /* ── 전시관 이야기 ── */
  function story() {
    setExColors(null);
    document.title = "전시관 이야기 · ATELIER KANEIKO";
    return `<section class="st-hero">${pic("sj10-sun-cloudsea", "구름 바다 위의 해, 선자령", { eager: true })}<div class="st-ht"><div class="st-k" data-noi18n>ABOUT THE ATELIER</div><h1>전시관 이야기</h1><p data-noi18n>Every season leaves a story.</p></div></section>
<section class="band ab-phil"><div class="wrap"><div class="ab-k" data-noi18n>OUR PHILOSOPHY</div>
<h2 class="ab-h2">기록한다는 것,<br>삶을 다시 바라본다는 것.</h2>
<div class="ab-pbody"><p class="lead">우리는 바쁜 일상 속에서 수많은 순간을 그냥 지나치곤 합니다.<br>때로는 그 소중한 순간들의 아름다움을 미처 알아차리지 못한 채 흘려보내기도 하죠.</p>
<p>아뜰리에 칸에이코는 일상 너머에서 마주한 풍경과 생각, 감정을<br>사진과 글, 노래로 담아두는 저만의 작은 기록 공간입니다.</p>
<p class="verse">길을 걸으며 마주한 고요한 자연,<br>낯선 도시에서 발견한 작은 아름다움,<br>계절이 남긴 흔적과 마음속에 머문 이야기들.</p>
<p>저에게 기록은 흘러가는 시간을 억지로 붙잡는 게 아니라,<br>지금 살아가는 순간을 조금 더 깊이 들여다보는 일입니다.</p>
<p>이곳이 누군가에게도 잠시 머물며<br>자신의 일상을 가만히 돌아볼 수 있는 조용한 공간이 되기를 바랍니다.</p>
<p class="sign" data-noi18n>Every season leaves a story. — Kan Eiko (Ham Youngho)</p></div></div></section>
<section class="band st-how"><div class="wrap"><div class="ab-k" data-noi18n>HOW TO WALK THIS ATELIER</div><h2 class="ab-h2">이곳을 걷는 방법</h2>
<ol class="st-steps">
<li><b>01</b><div><h3>계절마다 열리는 기획전</h3><p>봄, 여름, 가을, 겨울. 계절마다 한 편의 전시를 열고, 지난 전시는 그 모습 그대로 보관합니다.</p></div></li>
<li><b>02</b><div><h3>사진, 글, 노래가 한 전시로</h3><p>같은 날의 사진과 문장, 그 계절의 노래가 서로 이어져 있습니다. 사진을 보다가 글로, 글을 읽다가 노래로 건너가 보세요.</p></div></li>
<li><b>03</b><div><h3>마음에 남은 한 줄</h3><p>천천히 둘러보시다가 마음에 남는 장면이 있으면 「머문 흔적」에 한 줄 남겨 주세요.</p></div></li>
</ol>
<div class="st-next"><a href="#/exhibition">이번 전시 →</a><a href="#/about">작가의 방 →</a><a href="#/traces">머문 흔적 →</a></div>
</div></section>`;
  }

  /* ── 7-1. 걷는 사람에 담긴 이야기 (#/about/walker) ──
     새 시그니처 작품은 WK_WORKS 에 한 줄 더하면 걸립니다: [영문 제목, 한글 제목, 그림 파일(brand/), 가로, 세로, 자리(tall·wide·square·line), 그림 설명] */
  const WK_WORKS = [
    ["THE WALKER", "걷는 사람", "wc-walker", 1000, 1250, "tall", "붓선 위를 걷는 사람의 뒷모습"],
    ["THE LINGERER", "머무는 사람", "wc-lingerer", 1000, 779, "square", "걸으며 책을 읽는 사람"],
    ["THE CHRONICLER", "쓰는 사람", "wc-chronicler", 1000, 779, "square", "작은 의자에 앉아 기록하는 사람"],
    ["THE JOURNEY", "여정", "wc-journey", 1800, 762, "wide", "옅은 산을 향해 이어지는 길과 걷는 사람"],
    ["THE SUN", "빛을 향하여", "wc-sun", 1200, 1112, "square", "새벽빛이 번지는 하늘 아래 걷는 사람"],
    ["THE CONTINUING PATH", "끝나지 않는 길", "wc-path", 2000, 233, "line", "한 번에 그은 먹빛 붓선"]
  ];
  const WK_SYM = [
    ["1-hat", "주홍빛 모자", "시간이 흘러도 잃지 않는 열정과 자신만의 색"], ["2-back", "뒷모습", "자신을 드러내기보다 세상을 바라보는 시선"],
    ["3-pack", "배낭", "살아온 시간과 경험, 기억"], ["4-step", "한 걸음", "자신의 속도로 나아가는 삶"],
    ["5-ink", "먹빛", "시간의 깊이와 내면의 성숙"], ["6-path", "한 줄의 길", "지나온 삶과 앞으로 이어질 여정"],
    ["7-print", "발자국", "순간마다 남겨온 기억과 흔적"], ["8-space", "여백", "아직 만나지 못한 풍경과 가능성"]
  ];
  const WK_PH = [["WALK", "걷다", "목적지보다 여정을,", "속도보다 방향을."], ["OBSERVE", "바라보다", "익숙한 세상에서도", "새로운 풍경을 발견하다."], ["STAY", "머물다", "마음이 머무는 곳에서", "잠시 시간을 멈추다."], ["RECORD", "기록하다", "사라지는 순간에", "기억이라는 이름을 붙이다."], ["CONTINUE", "다시 걷다", "오늘의 끝에서", "또 다른 여정을 시작하다."]];
  let wkBack = false, backTo = null;
  function walkerStory() {
    setExColors(null);
    document.title = "걷는 사람에 담긴 이야기 · ATELIER KANEIKO";
    const art = (f, w, h, alt, eager) => `<img class="wk-day" src="/brand/${f}.webp" alt="${esc(alt)}" width="${w}" height="${h}"${eager ? "" : ' loading="lazy"'} decoding="async"><img class="wk-night" src="/brand/${f}-night.webp" alt="${esc(alt)}" width="${w}" height="${h}"${eager ? "" : ' loading="lazy"'} decoding="async">`;
    const ch = (n, en, ko) => `<header class="ws-h"><p class="ws-n" data-noi18n>CHAPTER ${n}. ${en}</p><h2>${ko}</h2></header>`;
    const road = n => `<div class="ws-road" data-road aria-hidden="true"><img src="/brand/ws-road-${n}.webp" alt="" width="480" height="1350"></div>`;
    return `<article class="ws">
<section class="ws-open"><div class="ws-open-art">${art("ws-open", 1100, 1390, "주홍빛 모자를 쓰고 배낭을 멘 사람의 뒷모습", true)}</div>
  <div class="ws-open-t"><p class="ws-n" data-noi18n>THE STORY BEHIND THE WALKER</p><h1><span>걷는 사람에</span> <span>담긴 이야기</span></h1><p class="ws-open-s">작가의 또 다른 자아이자,<br>전시관의 시그니처.</p></div></section>
${road(1)}
<section class="ws-ch ws-origin">${ch("01", "THE ORIGIN", "<b>탄생</b><span>일상 너머, 또 하나의 나</span>")}
  <div class="ws-body"><p>THE WALKER는 작가의 실제 모습을 바탕으로 탄생한 ATELIER KANEIKO의 시그니처이자 또 하나의 자아입니다.</p><p>일상의 다양한 역할을 넘어 길 위에서 세상을 바라보고, 계절을 만나며, 마음에 남은 순간을 기록하는 사람입니다.</p><p>현실에서 벗어나기 위한 존재가 아니라, 삶을 더욱 깊이 이해하기 위한 존재입니다.</p></div></section>
${road(2)}
<section class="ws-ch ws-sym">${ch("02", "THE SYMBOLS", "<b>상징</b><span>한 사람의 뒷모습에 담긴 의미</span>")}
  <div class="ws-sym-g"><div class="ws-plate" aria-hidden="true">${WK_SYM.map(([f], i) => `<div class="${i ? "" : "on"}">${art("ws-" + f, 1000, 1000, "")}</div>`).join("")}</div>
  <ol class="ws-sym-l">${WK_SYM.map(([, n, t], i) => `<li class="${i ? "" : "on"}"><h3>${n}</h3><p>${t}</p></li>`).join("")}</ol></div></section>
${road(3)}
<section class="ws-ch ws-ph">${ch("03", "THE PHILOSOPHY", "<b>철학</b><span>자신의 속도로 살아가는 것</span>")}
  <div class="ws-ph-g"><div class="ws-line" data-line aria-hidden="true"><img src="/brand/wc-path.webp" alt="" width="2000" height="233"></div><ol>${WK_PH.map(([e, k, a, b]) => `<li><h3><span data-noi18n>${e}</span><em>${k}</em></h3><p>${a}<br>${b}</p></li>`).join("")}</ol></div></section>
<section class="ws-man"><div class="ws-man-in">${ch("04", "THE PROMISE", "<b>걷는 사람의 다짐</b>")}
  <p class="ws-vow"><span>목적지보다 여정을.</span> <span>속도보다 방향을.</span> <span>소유보다 기억을.</span></p>
  <div class="ws-man-b"><p class="ws-man-l">삶은 도착하는 것이 아니라,<br>자신만의 풍경을 만들어가는 것이다.</p><p>THE WALKER는 단순히 산을 오르는 사람이 아니라, 자신의 삶을 걸어가는 사람입니다.</p></div></div>
  <img class="ws-man-art" src="/brand/wc-journey-night.webp" alt="" width="1800" height="762" loading="lazy"></section>
<section class="ws-ch ws-col">${ch("05", "THE COLLECTION", "<b>시그니처 작품 컬렉션</b>")}
  <div class="ws-wall">${WK_WORKS.map(([e, k, f, w, h, c, alt]) => `<figure class="ws-w ws-w-${c}"><div class="ws-sheet">${c === "line" ? `<img src="/brand/${f}.webp" alt="${esc(alt)}" width="${w}" height="${h}" loading="lazy">` : art(f, w, h, alt)}</div><figcaption><b data-noi18n>${e}</b><span>${k}</span></figcaption></figure>`).join("")}</div>
  <p class="ws-rights">© Kan Eiko · 시그니처 캐릭터와 작품은 허락 없이 복제하거나 상업적으로 쓸 수 없습니다. <a href="#/about/rights">작품 이용 안내 →</a></p>
  <a class="ws-back" href="#/about">작가의 방으로 돌아가기</a></section>
</article>`;
  }
  // 작품 이용 안내
  function rightsPage() {
    document.title = "작품 이용 안내 · ATELIER KANEIKO";
    return `<article class="rt">
  <p class="rt-k" data-noi18n>RIGHTS &amp; USE</p>
  <h1>작품 이용 안내</h1>
  <p class="rt-lead">이 전시관의 사진, 글, 그림, 음악, 그리고 시그니처 캐릭터 「걷는 사람」은 제가 걷고, 머물고, 쓰며 만든 작품입니다. 모든 권리는 작가 Kan Eiko(함영호)에게 있습니다.</p>
  <div class="rt-grid">
    <section class="rt-ok"><h2><i>○</i>이렇게는 괜찮아요</h2><ul>
      <li>작가 이름(Kan Eiko)과 이 전시관 링크를 함께 밝히고 소개하는 것</li>
      <li>개인 블로그나 SNS에 비상업적으로 공유하는 것</li>
      <li>작품을 자르거나 고치지 않고, 서명을 지우지 않은 채 쓰는 것</li></ul></section>
    <section class="rt-ask"><h2><i>△</i>먼저 물어봐 주세요</h2><ul>
      <li>광고, 상품, 굿즈, 출판 등 상업적으로 쓰는 것</li>
      <li>그림과 캐릭터를 고치거나 새로 그리는 2차 창작</li>
      <li>작가 이름 없이, 또는 다른 이름으로 게시하는 것</li>
      <li>인공지능 학습용으로 모으거나 쓰는 것</li></ul></section>
  </div>
  <p class="rt-ask-l">허락이나 문의는 <a href="#/traces">머문 흔적</a>에 남겨 주시면 확인하고 답을 드리겠습니다.</p>
  <p class="rt-sig">© 2027 Kan Eiko · ATELIER KANEIKO</p>
  <a class="ws-back" href="#/about">작가의 방으로 돌아가기</a>
</article>`;
  }
  function walkerAfter() {
    wkBack = true;
    const root = view.querySelector(".ws"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const roads = [...root.querySelectorAll("[data-road]")], line = root.querySelector("[data-line]"), li = [...root.querySelectorAll(".ws-sym-l li")], pl = [...root.querySelectorAll(".ws-plate>div")], plate = root.querySelector(".ws-plate");
    let raf = 0, cur = 0;
    /* 화면을 내린 만큼만 길이 그어지고, 읽고 있는 상징에 맞춰 그림이 바뀝니다 */
    const draw = () => {
      raf = 0; if (!root.isConnected) { removeEventListener("scroll", kick); removeEventListener("resize", kick); return; }
      const H = innerHeight, clamp = x => Math.max(0, Math.min(1, x));
      if (!still) {
        roads.forEach(e => { const b = e.getBoundingClientRect(); if (b.bottom > -50 && b.top < H + 50) e.style.setProperty("--d", (100 - 100 * clamp((H * .72 - b.top) / b.height)).toFixed(1) + "%"); });
        const b = line.getBoundingClientRect(); line.style.setProperty("--d", (100 - 100 * clamp((H * .92 - b.top) / (H * .5))).toFixed(1) + "%");
      }
      const p = plate.getBoundingClientRect(), side = p.right < li[0].getBoundingClientRect().left + 5, y = side ? H * .68 : p.bottom + (H - p.bottom) * .74;
      let n = 0; li.forEach((e, i) => { if (e.getBoundingClientRect().top < y) n = i; });
      if (n !== cur) { [li, pl].forEach(a => { a[cur].classList.remove("on"); a[n].classList.add("on"); }); cur = n; }
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
    addEventListener("scroll", kick, { passive: true }); addEventListener("resize", kick); draw();
  }

  /* ── 7. 작가의 방 ── */
  function about() {
    setExColors(null);
    const a = D.site.artist;
    // 첫 화면: 세로 여덟 폭 (사진 id, 보이는 자리)
    const folds = [["dawn-ridge", "50% 40%"], ["taean-bent-pine", "50% 50%"], ["one-red-tree", "50% 60%"], ["forest-corridor", "50% 70%"], ["fog-windmill-cloudsea", "50% 60%"], ["city-shadows", "50% 65%"], ["birch-white-silence", "50% 45%"], ["birch-way-back", "50% 78%"]];
    document.title = "작가의 방 · ATELIER KANEIKO";
    const PV = [["nature", "NATURE", "자연", "고요 속에서 발견하는 본질", "dawn-ridge", "바람이 멈춘 능선에서, 나는 비로소 내 숨소리를 들었다."], ["city", "CITY", "도시", "익숙한 풍경 속 낯선 순간", "city-shadows", "매일 지나던 길에도, 어느 저녁엔 처음 보는 빛이 걸려 있었다."], ["memory", "MEMORY", "기억", "시간이 지나도 남아 있는 것들", "forest-corridor", "사진을 넘기면, 잊은 줄 알았던 계절의 냄새가 먼저 돌아온다."], ["moment", "MOMENT", "순간", "다시는 돌아오지 않을 빛", "snow-sun-cloudsea", "셔터를 누르기 전의 한 호흡. 그 빛은 다시 오지 않는다."], ["journey", "JOURNEY", "여정", "길 위에서 만나는 또 다른 나", "birch-way-back", "길은 나를 데려가고, 돌아올 때의 나는 조금 다른 사람이 되어 있다."]];
    const DESK = [["camera", "카메라", "걷다", "길 위에서 멈춘 순간을 붙잡는 눈", '<rect x="6" y="15" width="36" height="24" rx="3"/><path d="M16 15l3-5h10l3 5"/><circle cx="24" cy="27" r="7.5"/><circle cx="24" cy="27" r="3.2"/><path d="M35 20h3"/>'], ["note", "노트", "머물다", "머문 자리의 날씨와 마음을 적어 두는 곳", '<path d="M12 8h22a3 3 0 0 1 3 3v28a3 3 0 0 1-3 3H12z"/><path d="M12 8v34"/><path d="M8 14h6M8 22h6M8 30h6M8 38h6"/><path d="M19 17h12M19 23h12M19 29h8"/>'], ["pen", "만년필", "쓰다", "남은 마음을 문장과 노래로 옮기는 손", '<path d="M33 6l9 9-19 19-11 2 2-11z"/><path d="M28 11l9 9"/><path d="M14 34l-6 8"/><circle cx="20" cy="28" r="1.6"/>']];
    return `<section class="ab-hero"><div class="ab-folds">${folds.map(([id, pos]) => pic("strip-" + id, (P(id) || {}).title, { eager: true, style: `object-position:${pos}` })).join("")}</div><div class="ab-k-room">ROOM 05 · ABOUT</div><div class="wrap ab-ht"><div class="k">${esc(D.site.author)}</div><h1>BEYOND<br>THE EVERYDAY</h1><p>일상 너머,<br>나를 발견하는 시간</p></div></section>
<section class="band ab-artist"><div class="wrap">
  <div class="wk-stage" role="img" aria-label="주황색 비니를 쓰고 산을 향해 걷는 사람의 뒷모습을 그린 먹그림"><img class="wl-hills" src="/brand/walker-l-hills.webp" alt="" width="1100" height="935"><img class="wl-path" src="/brand/walker-l-path.webp" alt="" width="1100" height="935"><div class="wl-man"><i></i><img class="wl-body wk-day" src="/brand/walker-l-body.webp" alt="" width="1100" height="935"><img class="wl-body wk-night" src="/brand/walker-l-body-night.webp" alt="" width="1100" height="935"><img class="wl-hat" src="/brand/walker-l-hat.webp" alt="" width="1100" height="935"></div><a class="wk-hit" href="#/about/walker" tabindex="-1" aria-hidden="true"></a></div>
  <div class="ab-artist-t"><div class="k" data-noi18n>THE ARTIST BEHIND THE ATELIER</div><h2 data-noi18n>THE WALKER</h2><p class="wk-ko">걷는 사람</p><p class="wk-id">작가의 또 다른 자아이자, 전시관의 시그니처.</p><p class="wk-line">세상을 걷고,<br>마음이 머무는 순간을 기록하다.</p>${SIGN("wk-sign")}<p class="wk-foot">걷고, 머물고, 쓰다.</p></div>
  <a class="wk-more" href="#/about/walker"><span class="wk-more-q">그는 왜 주홍빛 모자를 썼을까</span><span class="wk-more-k">걷는 사람에 담긴 이야기 읽기</span><i aria-hidden="true"></i></a>
</div></section>
<section class="band ab-id"><div class="wrap ab-grid">
  <figure class="reveal">${pic("about-kaneiko", "자작나무숲에 선 작가 Kan Eiko", { style: "object-position:50% 72%" })}<figcaption>인제 자작나무숲, 2026년 12월</figcaption></figure>
  <div class="reveal"><div class="k">ABOUT ME — MY IDENTITY</div><i class="ab-rule"></i><p class="ab-tags">직장인. 여행자. 기록자.</p>
    <div class="ab-body ab-poem"><p>주말이면 익숙한 일상 너머에서<br>세상의 새로운 풍경을 만나고,<br>그 안에서 나만의 시간을 발견한다.</p><p>걷다가 멈춘 자리에서 만난 순간을<br>사진과 글, 그리고 노래로 남긴다.</p></div><p class="ab-credit" data-noi18n><i></i><b>Kan Eiko</b></p></div>
</div></section>
<section class="band ab-ph"><div class="wrap reveal"><div class="k">MY PHILOSOPHY</div><i class="ab-rule c"></i><h2 class="ab-h2">기록하는 삶에 대하여</h2>
  <div class="ab-body ab-poem"><p>사진은 나에게 기술이나 성취가 아닌<br>삶의 순간을 기억하는 방법이다.</p><p>자연의 고요함과 도시의 오래된 흔적,<br>평범한 일상 속 작은 아름다움까지.</p><p>내가 걸었던 길과 그곳에서 느꼈던 감정을<br>사진이라는 언어로 남기고 싶다.</p></div>
  <p class="ab-quote">잘 찍은 사진이 아니라,<br>오래 기억하고 싶은 순간을 남긴다.<span data-noi18n>Not the well-taken shot, but the moment worth remembering.</span></p>
</div></section>
<section class="ab-desk" aria-label="작가의 책상"><div class="wrap reveal"><div class="ab-desk-k"><span>작가의 책상 위</span><i></i><span data-noi18n>ON THE DESK</span></div><ul>${DESK.map(([k, n, v, c, svg]) => `<li><svg viewBox="0 0 48 48" aria-hidden="true">${svg}</svg><b>${n}<em>${v}</em></b><small>${c}</small></li>`).join("")}</ul></div></section>
${D.site.making ? `<section class="band ab-note"><div class="wrap reveal ab-ns"><div class="ab-ns-l">
  <div class="k" data-noi18n>ARTIST'S NOTE</div><h2 class="ab-h2">${esc(D.site.making.title)}</h2>
  ${D.site.making.paras.map(p => `<p>${esc(p)}</p>`).join("")}
  <p class="ab-book"><span>첫 연작 산문시집</span> <a href="#/literature">${esc(a.book.title)}</a></p>
  <p class="ab-signed" data-noi18n><b class="ab-sigrow">${SIGN("ab-sgn")}<em class="ab-real">(Ham Youngho)</em></b><span>2026, 겨울 · 작가의 방에서</span></p>
</div>${D.site.label ? `<div class="ab-ns-r ab-sr" aria-label="SEASON RECORDS">
  <h2 class="ab-sh"><span data-noi18n>${esc(D.site.label.name)}</span> · <i data-noi18n>Every season leaves a story.</i></h2>
  <div class="ab-sr-c"><figure class="ab-sr-art">${SIG}</figure>
    <p class="ab-sr-lead">모든 계절은 하나의 이야기를 남긴다.</p>
    <p class="ab-sr-con">사진전이 공간에 걸어두는 작품이라면, SEASON RECORDS는 시간 속에 걸어두는 작품</p>
    <ul class="ab-sr-s">${D.site.label.seasons.map(([ko, n, c, m]) => { const e = D.exhibitions.find(x => x.season === ko); const href = e ? (e.status === "current" ? "#/exhibition" : "#/exhibition/" + e.id) : ""; return `<li style="--c:${esc(c)}">${href ? `<a href="${href}" title="${esc(e.title)}">${esc(ko)}</a>` : `<span title="준비 중인 계절">${esc(ko)}</span>`}</li>`; }).join("")}</ul>
    <a class="ab-sr-go" href="#/music">SEASON RECORDS 노래 ${D.music.tracks.filter(t => t.status !== "hidden").length}곡 듣기 →</a></div>
</div>` : ""}</div></section>` : ""}
<section class="band ab-five"><div class="wrap reveal"><h2 class="ab-sh"><span data-noi18n>FIVE PERSPECTIVES</span> · <b>세상을 바라보는 다섯 가지 시선</b></h2>
  <div class="ab-cards">${PV.map(([id, en, ko, d, ph]) => { const P1 = P(ph) || {}; return `<a class="ab-card" href="#/photo/${id}"><span class="ab-card-ph">${pic(P1.file, P1.title, { thumb: true })}</span><span class="ab-card-t"><b><span data-noi18n>${en}</span> <i>/</i> ${ko}</b><small>${d}</small></span><em aria-hidden="true">→</em></a>`; }).join("")}</div>
</div></section>

`;
  }

  /* ── 8. 지난 전시 ── */
  let archYear = "all";
  function archive() {
    setExColors(null);
    const years = [...new Set(D.exhibitions.map(e => e.year))].sort((a, b) => b - a);
    const list = D.exhibitions.filter(e => archYear === "all" || String(e.year) === archYear);
    document.title = "지난 전시 · ATELIER KANEIKO";
    const exCard = e => {
      const c = e.cover && P(e.cover.photo), works = (e.works || []).length, ws = (e.writings || []).length, fs = (e.films || []).map(F).filter(Boolean).length;
      if (e.status === "upcoming") return `<div class="ex upcoming reveal"><div class="in"><div class="k">${e.colors && e.colors.swatch ? `<i aria-hidden="true" style="display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;background:${esc(e.colors.swatch[0])}"></i>` : ""}다음 전시 · ${esc(e.label)}${e.colors && e.colors.season ? " · " + esc(e.colors.season) : ""}</div><h3>${esc(e.title)}</h3><p class="mute" style="margin:0">${esc(e.intro)}</p></div></div>`;
      return `<a class="ex reveal" href="#/exhibition/${e.id}">${c ? pic(c.file, c.title, { thumb: true }) : "<div></div>"}<div class="in"><div class="k">${e.status === "current" ? "지금 열린 전시" : "지난 전시"} · ${esc(e.label)} · ${esc(e.period || "")}</div><h3>${esc(e.title)}</h3><p class="mute" style="margin:0">${esc(e.subtitle || "")}</p><p style="margin:6px 0 0;font-size:14px">사진 ${works}점${ws ? ` · 글 ${ws}편` : ""}${fs ? ` · 영상 ${fs}편` : ""}</p>${e.colors && e.colors.swatch ? `<div class="sw">${e.colors.swatch.map(s => `<i aria-hidden="true" style="background:${esc(s)}"></i>`).join("")}<span class="mute" style="font-size:12px;align-self:center">${esc(e.colors.season || "")}</span></div>` : ""}</div></a>`;
    };
    return roomTitle("07", "ARCHIVE", "지난 전시", "계절마다 열었던 기획전을 그때의 모습 그대로 보관합니다. 사진과 함께 걸었던 소개 글, 시, 노래까지 전시 한 편을 다시 걸어 들어갈 수 있습니다. 작품만 모아 보시려면 <a class=\"more\" href=\"#/photo\">사진 아카이브</a>로 가세요.")
      + `<section class="band tight"><div class="wrap">
  <div class="filters" role="group" aria-label="연도">${[["all", "전체"]].concat(years.map(y => [String(y), y + "년"])).map(([k, l]) => `<button class="chip" type="button" data-year="${k}" aria-pressed="${k === archYear}">${l}</button>`).join("")}</div>
  <div class="exlist">${list.map(exCard).join("")}</div>
  ${head("주제별로 보기", "By Theme")}
  <div class="threads" style="margin-top:0">${D.photos.parts.map(pt => { const ps = D.photos.photos.filter(p => p.part === pt.id); const first = ps[0]; return ps.length ? `<a href="#/photo/${first.id}" style="--c:${pt.color || "#8A6A4F"}"><div class="k">${pt.pre || ""}제${pt.no}부 · ${esc(pt.en)}</div><b>${esc(pt.title)}</b><span>사진 ${ps.length}점</span></a>` : ""; }).join("")}<a href="#/literature" style="--c:#8A6A4F"><div class="k">문학</div><b>시와 산문</b><span>${D.writings.length}편</span></a><a href="#/music" style="--c:#8A7192"><div class="k">음악</div><b>계절의 음악</b><span>${D.music.tracks.length}곡</span></a></div>
</div></section>`;
  }

  /* ── 주소 → 화면 ── */
  const LEGACY = { "#exhibition": "#/exhibition", "#works": "#/exhibition", "#writing": "#/literature", "#music": "#/music", "#walk": "#/journey", "#travel": "#/journey", "#artist": "#/about", "#archive": "#/archive" };
  function normalize(h) {
    if (/^#\/cinema(\/.*)?$/.test(h)) return "#/music";
    if (LEGACY[h]) return LEGACY[h];
    let m;
    if ((m = h.match(/^#ex-(.+)$/))) return "#/exhibition/" + m[1];
    if ((m = h.match(/^#w-(.+)$/))) return "#/literature/" + m[1];
    if ((m = h.match(/^#m-(.+)$/))) return "#/music/" + m[1];
    return h;
  }
  function footNow() {
    const box = document.querySelector("[data-ft-now]"); if (!box || box.dataset.done) return;
    const ex = current(); if (!ex) return; const song = T(ex.song) || T(D.site.themeSong);
    box.innerHTML = `<span class="ft-k">지금 걸려 있는 것</span><a href="#/exhibition">${esc(ex.label || "")} 「${esc(ex.title)}」</a>${song ? `<button type="button" class="ft-play" data-ft-song="${song.id}">타이틀곡 「${esc(song.title)}」 <b aria-hidden="true">▶</b></button>` : ""}`;
    box.hidden = false; box.dataset.done = 1;
    const bt = box.querySelector("[data-ft-song]"); if (bt) bt.onclick = () => window.WalkMusic && WalkMusic.toggle(bt.dataset.ftSong);
  }
  function render() {
    try { footNow(); } catch (e) {}
    // 검색용 페이지(/photo/작품id/ 같은 주소)로 들어오면 같은 방을 열고, 주소는 다시 #/ 방식으로 바꿉니다.
    if (!location.hash && location.pathname.replace(/\/+$/, "") !== "") {
      const ph = "#/" + location.pathname.replace(/^\/+|\/+$/g, "");
      history.replaceState(null, "", "/" + ph);
    }
    const raw = location.hash || "#/";
    const h = normalize(raw);
    if (h !== raw) { history.replaceState(null, "", h); }
    const [, room = "", id = ""] = h.replace(/^#\/?/, "#/").split("/").map(decodeURIComponent);
    if (window.AtelierVisit) AtelierVisit.track((views0.includes(room) ? room : "home") + (id && views0.includes(room) ? "/" + id : ""));
    if (unsub) { unsub(); unsub = null; }
    if (keyHandler) { removeEventListener("keydown", keyHandler); keyHandler = null; }
    document.body.style.overflow = "";
    const views = {
      "": home, exhibition: () => exhibition(id), photo: () => id ? (VIEW(id) ? photoView(id) : photoViewer(id)) : photoRoom(),
      literature: () => id ? writingView(id) : literature(), music: () => music(id), cinema: () => id ? filmView(id) : cinema(),
      journey: () => { location.replace("/trail/"); return ""; }, story, about: () => id === "walker" ? walkerStory() : id === "rights" ? rightsPage() : about(), archive, traces: () => traces(id)
    };
    const fn = views[room] || (raw.startsWith("#/") && room ? lost : home);
    document.documentElement.dataset.room = views[room] ? room : "";
    document.querySelectorAll(".tabbar a").forEach(a => a.classList.toggle("on", a.dataset.tab === (room === "exhibition" || room === "" ? "exhibition" : room)));
    if (io0) { io0.disconnect(); io0 = null; }
    delete document.documentElement.dataset.entrance;
    view.innerHTML = fn();
    const navRoom = room === "exhibition" ? "exhibition" : room;
    document.querySelectorAll(".nav a").forEach(a => a.toggleAttribute("aria-current", a.getAttribute("href") === "#/" + navRoom) || a.removeAttribute("aria-current"));
    document.querySelectorAll(".nav a").forEach(a => { if (a.getAttribute("href") === "#/" + navRoom) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    if (keyHandler) addEventListener("keydown", keyHandler);
    after(room, id);
    if (window.AtelierVisit && AtelierVisit.read) {
      const isW = room === "literature" && W(id), isP = room === "photo" && D.photos.photos.some(p => p.id === id);
      AtelierVisit.read(isW || isP ? room + "/" + id : "", isW ? () => { const p = view.querySelector(".poem"); return !!p && p.getBoundingClientRect().bottom <= innerHeight; } : null);
    }
    // 방을 옮길 때는 부드러운 스크롤 없이 바로 제자리로 (이전 화면 위치에서 미끄러지며 끊겨 보이던 것 방지)
    if (!(room === "photo" && id)) { const t = backTo && backTo.isConnected ? backTo.getBoundingClientRect().top + scrollY - 60 : 0; scrollTo({ top: t, behavior: "instant" }); view.focus({ preventScroll: true }); }
    backTo = null;
  }


  /* ── 9. 머문 흔적 (방명록) ── */
  const TR_CSS = `
.gb{padding:0 var(--pad) 96px}.gb .wrap{max-width:860px;margin:0 auto}
.gb-title h1{font-family:"Gowun Batang","Noto Serif KR",serif;font-weight:400;letter-spacing:-.01em}
.gb-title p{font-family:"Gowun Batang","Noto Serif KR",serif;line-height:1.95}
.gb-title p em{display:block;margin-top:14px;font-style:normal;color:var(--ink)}
.gb-title .wrap{position:relative}
.gb-title .gb-sit{position:absolute;right:0;bottom:-6px;width:clamp(180px,19.5vw,255px);pointer-events:none}.gb-sit img{display:block;width:100%;height:auto;margin:0;border-radius:0;box-shadow:none}.gb-sit .gs-n{display:none}html[data-light=dark] .gb-sit .gs-d{display:none}html[data-light=dark] .gb-sit .gs-n{display:block}

@media(max-width:700px){.gb-title .gb-sit{position:static;display:block;width:min(60%,220px);margin:22px 0 -8px auto}}
.gb-form{border:1px solid var(--line);border-radius:16px;padding:22px;display:grid;gap:16px;margin-bottom:50px}
.gb-form label{display:grid;gap:8px;font-size:13px;color:var(--mute)}
.gb-form input,.gb-form textarea{font:inherit;font-size:16px;color:var(--ink);background:transparent;border:0;border-bottom:1px solid var(--line);padding:8px 2px;border-radius:0;resize:none}
.gb-form textarea{min-height:76px;font-family:"Gowun Batang",serif;line-height:1.7}
.gb-form ::placeholder{color:var(--mute);opacity:.8}
.gb-form .row{display:flex;justify-content:space-between;align-items:flex-end;gap:14px;flex-wrap:wrap}
.gb-form small{color:var(--mute);font-size:12.5px;line-height:1.6}
.gb-seasons{display:flex;gap:10px}.gb-seasons button{width:26px;height:26px;border-radius:50%;border:2px solid transparent;background:var(--c);cursor:pointer;outline-offset:2px;box-shadow:0 0 0 2px var(--bg,transparent) inset}
.gb-seasons button[aria-pressed=true]{border-color:var(--ink)}
html[data-light=dark] .gb-form{border-color:rgba(236,229,218,.22)}
html[data-light=dark] .gb-form label,html[data-light=dark] .gb-form small,html[data-light=dark] .gb-form .lab{color:rgba(236,229,218,.78)}
html[data-light=dark] .gb-form input,html[data-light=dark] .gb-form textarea{border-bottom-color:rgba(236,229,218,.35)}
html[data-light=dark] .gb-form ::placeholder{color:rgba(236,229,218,.55);opacity:1}
html[data-light=dark] .gb-title p{color:rgba(236,229,218,.82)}
.gb-k{font-family:"Cormorant Garamond",serif;letter-spacing:.25em;font-size:12px;color:var(--mute);margin:0 0 18px}
.gb-list{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:22px 18px}
.gb-card{background:color-mix(in srgb,var(--c) 13%,#FBF8F2);color:#3A2E26;border-radius:2px;padding:22px 20px 16px;box-shadow:0 1px 2px rgba(40,25,15,.06),0 6px 14px rgba(40,25,15,.05);rotate:var(--r);position:relative}
.gb-card::after{content:"";position:absolute;top:14px;right:16px;width:22px;height:26px;border:1px solid var(--c);border-radius:2px;opacity:.55}
.gb-card::before{content:"";position:absolute;top:21px;right:23px;width:8px;height:8px;border-radius:50%;background:var(--c)}
html[data-light=dark] .gb-card{background:color-mix(in srgb,var(--c) 20%,#211E1B);color:#EDE6DB;box-shadow:0 1px 2px rgba(0,0,0,.3)}
.gb-card p{font-family:"Gowun Batang",serif;font-size:16px;line-height:1.8;margin:0 34px 18px 0}
.gb-meta{display:flex;align-items:center;gap:8px;font-size:12.5px;color:#7A6A5C;border-top:1px solid color-mix(in srgb,var(--c) 35%,transparent);padding-top:11px}
html[data-light=dark] .gb-meta{color:rgba(237,230,219,.65)}
.gb-meta b{font-weight:500;color:inherit}.gb-meta span{margin-left:auto}

.gb-form .hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.gb-msg{font-size:14px;min-height:1.4em;color:var(--mute)}.gb-msg.ok{color:#5E7A55}.gb-msg.err{color:#B5623F}
html[data-light=dark] .gb-msg.ok{color:#A9C29D}html[data-light=dark] .gb-msg.err{color:#E39A78}
.gb-empty{font-family:"Gowun Batang",serif;color:var(--mute);line-height:1.9;padding:8px 0}
.gb-adm{display:flex;gap:8px;margin-top:12px}.gb-adm button{flex:1;min-height:38px;border-radius:999px;border:1px solid var(--line);background:none;color:inherit;font-size:13.5px;cursor:pointer}
.gb-adm .yes{background:#C8714E;border-color:#C8714E;color:#FFF8F1}
.gb-backup{display:flex;flex-wrap:wrap;gap:10px 12px;align-items:center;border:1px solid var(--line);border-radius:16px;padding:18px 20px;margin-bottom:44px}.gb-backup small{flex:1 1 100%;line-height:1.7}.gb-import{cursor:pointer;border:1px solid var(--line);border-radius:999px}
.gb-stats{border:1px solid var(--line);border-radius:16px;padding:20px;margin-bottom:44px;display:grid;gap:20px}
.gs-nums{display:grid;grid-template-columns:repeat(3,1fr);text-align:center}
.gs-nums b{display:block;font-family:"Cormorant Garamond",serif;font-weight:500;font-size:40px;line-height:1.1;color:var(--ink)}
.gs-nums span{font-size:12.5px;color:var(--mute)}
.gs-bars{display:flex;align-items:flex-end;gap:3px;height:70px;border-bottom:1px solid var(--line);padding-bottom:2px}
.gs-bars i{flex:1;max-width:18px;min-height:2px;background:#C8714E;border-radius:2px 2px 0 0;opacity:.85}
.gs-cols{display:grid;grid-template-columns:1fr 1fr;gap:18px}@media(max-width:600px){.gs-cols{grid-template-columns:1fr}}
.gs-h{font-size:12.5px;color:var(--mute);margin-bottom:8px}
.gs-cols p{display:flex;justify-content:space-between;gap:10px;margin:0;padding:6px 0;border-bottom:1px dashed var(--line);font-size:14px}
.gs-cols p b{font-weight:500}
.gw-h{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:13px;color:var(--mute);margin-bottom:4px}.gw-h b{font-family:"Gowun Batang",serif;font-weight:400;font-size:19px;color:var(--ink)}
.gw-r{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:10px 0;border-bottom:1px dashed var(--line)}
.gw-r span{font-size:15px;line-height:1.45;min-width:0}.gw-r small{display:block;font-size:12.5px;color:var(--mute);margin-top:2px}
.gw-r b{font-weight:500;font-size:15px;white-space:nowrap}.gw-r b.no{color:var(--mute);font-weight:400}
.gw-m summary{cursor:pointer;padding:12px 0;font-size:13.5px;color:var(--mute)}.gw-m p{margin:0;font-size:13.5px;line-height:1.9;color:var(--mute)}
.gb-meta{position:relative}
.gb-stamp{width:34px;flex:none;opacity:.8;margin-left:8px;--ink:#3A2E26}
html[data-light=dark] .gb-stamp{--ink:#EDE6DB}
.gb-reply{margin-top:12px;padding:10px 0 0 12px;border-left:2px solid var(--c)}
.gb-reply p{font-family:"Gowun Batang",serif;font-size:14.5px;line-height:1.75;margin:0 0 4px;opacity:.9}
.gb-reply span{font-family:"Cormorant Garamond",serif;font-style:italic;font-size:13px;opacity:.7}
.gb-redit{display:grid;gap:8px;margin-top:12px}
.gb-redit textarea{font:inherit;font-family:"Gowun Batang",serif;font-size:14.5px;line-height:1.6;min-height:58px;padding:8px 10px;border:1px solid rgba(138,122,108,.35);border-radius:8px;background:transparent;color:inherit;resize:vertical}
.gb-redit button{justify-self:end;min-height:36px;padding:0 16px;border-radius:999px;border:1px solid var(--c);background:none;color:inherit;font-size:13px;cursor:pointer}
`;
  const TR_PICK_SINCE = 1796094914938; // 이 시각 이후 글부터 직접 고른 계절 색을 따름 (그 전 글은 순서대로 돌아가며)
  const trDate = ms => { const d = new Date(ms); return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}`; };
  const trTilt = i => [-1.2, .8, -.4, 1.1][i % 4];
  function trCard(x, i, admin, opt = {}) {
    const C = ((D.site.label || {}).seasons || []).map(s => s[2]);
    // 직접 고른 계절(0~3)은 그 색, 고르지 않은 글(4)과 예전 글은 봄→여름→가을→겨울 순서로 돌아가며
    const si = (x.season >= 0 && x.season <= 3 && x.created > TR_PICK_SINCE) ? x.season : i % 4;
    x = Object.assign({}, x, { season: si });
    const stamp = opt.stamp ? `<span class="gb-stamp hm" title="Kan Eiko가 읽었어요" aria-label="Kan Eiko가 읽었어요"><img src="brand/mark2-sm-sun.png" alt="" class="hm-s"><i class="hm-l"></i></span>` : "";
    const reply = x.reply ? `<div class="gb-reply"><p>${esc(x.reply).replace(/\n/g, "<br>")}</p><span>— Kan Eiko</span></div>` : "";
    const editor = opt.edit ? `<div class="gb-redit"><textarea maxlength="120" data-reply="${x.id}" placeholder="작가의 한 줄 답글 (비워 두면 도장만)">${esc(x.reply || "")}</textarea><button data-act="reply" data-id="${x.id}">답글 저장</button></div>` : "";
    return `<li class="gb-card" style="--c:${C[x.season] || "#C8714E"};--r:${trTilt(i)}deg"><p>${esc(x.text).replace(/\n/g, "<br>")}</p><div class="gb-meta"><b>${esc(x.name)}</b><span>${trDate(x.created)}</span>${stamp}</div>${opt.edit ? "" : reply}${editor}${admin ? `<div class="gb-adm">${admin}</div>` : ""}</li>`;
  }
  function traces(id) {
    setExColors(null);
    document.title = "머문 흔적 · ATELIER KANEIKO";
    if (id === "admin") return tracesAdmin();
    const L = D.site.label || {};
    const C = (L.seasons || []).map(x => x[2]);
    return `<style>${TR_CSS}</style>` + roomTitle("06", "TRACES", "머문 흔적", "어떤 풍경 앞에서 잠시 멈추셨나요?<br>마음에 남은 순간을 한 줄 남겨 주세요.<em>당신의 문장도 이 계절의 작품이 됩니다.</em>", `<span class="gb-sit gb-pair"><img class="gs-d" src="brand/traces-trio.webp" alt="" aria-hidden="true"><img class="gs-n" src="brand/traces-trio-night.webp" alt="" aria-hidden="true"></span>`).replace('class="room-title"', 'class="room-title gb-title"') + `
<section class="gb"><div class="wrap">
  <div class="cat-guide cg-gb"><p class="say">여기 한 줄 남겨 주시면<br>작가에게 전해 드릴게요.</p></div>
  <form class="gb-form" id="gbForm" novalidate>
    <label>이름 (별명도 좋아요)<input name="name" maxlength="20" autocomplete="nickname" placeholder="예: 산을 좋아하는 사람" required></label>
    <label>남기실 말<textarea name="text" maxlength="200" placeholder="마음에 남은 순간을 한 줄로" required></textarea></label>
    <label class="hp" aria-hidden="true">홈페이지<input name="website" tabindex="-1" autocomplete="off"></label>
    <div class="row"><div><div class="lab" style="font-size:13px;color:var(--mute);margin-bottom:8px">어울리는 계절 (골라도, 안 골라도 좋아요)</div><div class="gb-seasons" role="group" aria-label="어울리는 계절">${C.map((c, i) => `<button type="button" data-season="${i}" style="--c:${c}" aria-label="${esc((L.seasons[i] || [])[0] || "")}" aria-pressed="false"></button>`).join("")}</div></div>
    <button class="ebtn ebtn-solid" type="submit" style="min-width:150px">남기기</button></div>
    <div class="gb-msg" id="gbMsg" role="status"></div>
    <small>이메일이나 연락처는 받지 않아요. 제가 읽은 글만 이 벽에 걸어 둡니다.</small>
  </form>
  <div class="gb-k" id="gbCount">남겨진 문장들</div>
  <ul class="gb-list" id="gbList"><li class="gb-empty">문장들을 불러오는 중이에요…</li></ul>
</div></section>`;
  }
  function tracesAdmin() {
    return `<style>${TR_CSS}</style>` + roomTitle("06", "TRACES · ADMIN", "머문 흔적 관리", "새로 남겨진 글을 확인하고 승인하는 곳이에요. 이 화면은 작가만 씁니다.") + `
<section class="gb"><div class="wrap">
  <form class="gb-form" id="gbKey"><label>관리 키<input name="key" type="password" autocomplete="current-password" placeholder="Cloudflare에 넣은 관리 키"></label><button class="ebtn ebtn-solid" type="submit">열기</button><div class="gb-msg" id="gbMsg" role="status"></div></form>
  <div class="gb-k">방문 · 작가 기기 제외</div><div id="gbStats" class="gb-stats"></div>
  <div class="gb-k">날마다 방문 기록 · 누가 어디를 들렀는지</div><div id="gbLog" class="gb-stats gl"></div>
  <div class="gb-k">사진과 글, 실제로 본 사람 · 30일</div><div id="gbWorks" class="gb-stats"></div>
  <div class="gb-k">백업</div><div class="gb-backup"><button class="ebtn ebtn-solid" type="button" id="gbExport">백업 내려받기</button><label class="ebtn gb-import">백업으로 복원<input type="file" id="gbImport" accept="application/json,.json" hidden></label><small class="mute">방명록 글 전체(공개·대기·작가 답글)를 파일 한 개로 저장해요. 한 달에 한 번쯤 내려받아 노트북에 보관해 두세요. 복원은 사라진 글만 다시 채우고, 남아 있는 글은 건드리지 않아요.</small></div>
  <div class="gb-k">승인 기다리는 글</div><ul class="gb-list" id="gbPending"></ul>
  <div class="gb-k" style="margin-top:46px">공개된 글</div><ul class="gb-list" id="gbApproved"></ul>
</div></section>`;
  }
  function tracesAfter(id) {
    const msg = (t, k) => { const m = document.getElementById("gbMsg"); if (m) { m.textContent = t; m.className = "gb-msg " + (k || ""); } };
    if (id === "admin") {
      const KEY = "atelier-traces-key";
      let key = ""; try { key = localStorage.getItem(KEY) || ""; } catch (e) {}
      const call = (path, opt = {}) => fetch("/api/traces" + path, { ...opt, headers: { authorization: "Bearer " + key, ...(opt.headers || {}) }, cache: "no-store" }).then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "연결하지 못했어요."); return j; });
      const fmtPath = p => {
        const [r, i] = p.split("/");
        const name = { home: "입구", exhibition: "전시", photo: "사진", literature: "시와 산문", music: "음악", cinema: "뮤직비디오", journey: "여정", about: "작가의 방", story: "전시관 이야기", traces: "머문 흔적", archive: "지난 전시", trail: "산행 블로그" }[r] || r;
        if (!i) return name;
        const f = r === "photo" ? D.photos.photos.find(x => x.id === i) : r === "literature" ? D.writings.find(x => x.id === i) : r === "music" ? D.music.tracks.find(x => x.id === i) : r === "cinema" ? D.films.films.find(x => x.id === i) : null;
        return name + " · " + (f ? f.title : i);
      };
      const loadWorks = wk => {
        const box = document.getElementById("gbWorks"); if (!box || !wk) return;
        const by = Object.fromEntries(wk.list.map(w => [w.path, w]));
        const dur = s => s < 60 ? s + "초" : Math.floor(s / 60) + "분" + (s % 60 ? " " + s % 60 + "초" : "");
        const part = (name, room, all, verb, u) => {
          const on = all.filter(x => by[room + "/" + x.id]).map(x => ({ t: x.title, ...by[room + "/" + x.id] })).sort((a, b) => b.seen - a.seen || b.opened - a.opened || b.sec - a.sec);
          const off = all.filter(x => !by[room + "/" + x.id]);
          const row = w => `<div class="gw-r"><span>${esc(w.t)}<small>연 사람 ${w.opened}명 · 보통 ${dur(w.sec)}</small></span><b${w.seen ? "" : ' class="no"'}>${verb} ${w.seen}명</b></div>`;
          return `<div><div class="gw-h"><b>${name}</b><span>${all.length}${u} 중 ${on.filter(w => w.seen).length}${u}을 누군가 ${verb}</span></div>${on.slice(0, 10).map(row).join("") || '<p class="mute">아직 기록이 없어요.</p>'}${on.length > 10 ? `<details class="gw-m"><summary>나머지 ${on.length - 10}${u} 보기</summary>${on.slice(10).map(row).join("")}</details>` : ""}${on.length && off.length ? `<details class="gw-m"><summary>아직 아무도 열지 않은 ${off.length}${u}</summary><p>${off.map(x => esc(x.title)).join(" · ")}</p></details>` : ""}</div>`;
        };
        box.innerHTML = part("문학", "literature", D.writings, "읽음", "편") + part("사진", "photo", D.photos.photos, "봄", "점")
          + `<small class="mute">읽음: 10초 이상 머물고 글 끝까지 내려간 사람. 봄: 사진을 크게 열어 5초 이상 머문 사람. 작가 기기는 빼고 셉니다.${wk.from ? ` ${wk.from.replace(/-/g, ". ")}부터 쌓인 기록이에요.` : ""}</small>`;
      };
      let logDay = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
      const loadLog = () => fetch("/api/stats?log=" + logDay, { headers: { authorization: "Bearer " + key }, cache: "no-store" }).then(r => r.ok ? r.json() : Promise.reject()).then(lg => {
        const box = document.getElementById("gbLog"); if (!box) return;
        const WD = "일월화수목금토", dt = new Date(logDay + "T00:00:00Z");
        const tm = t => { const d = new Date(t + 9 * 3600e3), h = d.getUTCHours(), mi = String(d.getUTCMinutes()).padStart(2, "0"); return (h < 12 ? "오전 " : "오후 ") + ((h % 12) || 12) + ":" + mi; };
        const dur = s => s < 60 ? s + "초" : Math.round(s / 60) + "분";
        const SRC = { kakaotalk: "카카오톡", "kakao.com": "카카오톡", "naver.com": "네이버", "m.naver.com": "네이버", "google.com": "구글", "instagram.com": "인스타그램", "l.instagram.com": "인스타그램", "youtube.com": "유튜브", "m.youtube.com": "유튜브", "daum.net": "다음", "facebook.com": "페이스북", "m.facebook.com": "페이스북", "threads.net": "스레드" };
        const src = v => v ? (SRC[v] || Object.entries(SRC).find(([k]) => v.endsWith(k))?.[1] || v) + "에서" : "주소로 바로";
        const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
        const card = (g, i) => {
          const a = g.hits[0].t, z = g.hits[g.hits.length - 1].t, stay = Math.round((z - a) / 1000);
          return `<details class="gl-p"${i < 3 ? " open" : ""}><summary><b>방문자 ${i + 1}</b><span>${tm(a)} · ${esc(g.dev || "-")} · ${esc(src(g.src))}</span><em class="${g.first ? "new" : ""}">${g.first ? "처음 온 분" : "다시 온 분 · " + g.since.slice(5).replace("-", ". ") + "부터"}</em><small>${g.hits.length}곳${stay >= 30 ? " · 약 " + dur(stay) : ""}</small></summary>
<ol>${g.hits.map(h => `<li><time>${tm(h.t)}</time><span>${esc(fmtPath(h.path))}</span>${h.sec ? `<i>${dur(h.sec)} 머묾</i>` : ""}</li>`).join("")}</ol></details>`;
        };
        box.innerHTML = `<div class="gl-nav"><button type="button" data-lg="-1" aria-label="전날">‹</button><b>${+logDay.slice(5, 7)}월 ${+logDay.slice(8)}일 (${WD[dt.getUTCDay()]})</b><button type="button" data-lg="1" aria-label="다음 날"${logDay >= today ? " disabled" : ""}>›</button><span>방문자 ${lg.people.length}명</span></div>`
          + (lg.people.map(card).join("") || '<p class="mute">이날은 기록이 없어요.</p>')
          + `<small class="mute">기기마다 임의 번호로만 구분해요(이름·IP 없음). 작가 기기는 빼고, 기록은 30일 동안만 보관해요. 머묾은 사진·글을 연 채로 있었던 시간이에요.</small>`;
      }).catch(() => {});
      document.addEventListener("click", e => {
        const b = e.target.closest("[data-lg]"); if (!b || !document.getElementById("gbLog")) return;
        const d = new Date(logDay + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + +b.dataset.lg); logDay = d.toISOString().slice(0, 10); loadLog();
      });
      const loadStats = () => fetch("/api/stats", { headers: { authorization: "Bearer " + key }, cache: "no-store" }).then(r => r.ok ? r.json() : Promise.reject()).then(st => {
        loadWorks(st.works);
        const max = Math.max(1, ...st.days.map(d => d.c));
        document.getElementById("gbStats").innerHTML = `
<div class="gs-nums"><div><b>${st.today}</b><span>오늘</span></div><div><b>${st.week}</b><span>최근 7일</span></div><div><b>${st.total}</b><span>지금까지</span></div></div>
<div class="gs-bars" aria-label="최근 30일 날마다 방문자">${st.days.map(d => `<i style="height:${Math.round(d.c / max * 100)}%" title="${d.day} · ${d.c}명"></i>`).join("") || '<span class="mute">아직 기록이 없어요.</span>'}</div>
<div class="gs-cols"><div><div class="gs-h">많이 들른 방 (30일)</div>${st.rooms.map(r => `<p><span>${esc(fmtPath(r.room))}</span><b>${r.c}</b></p>`).join("") || '<p class="mute">-</p>'}</div>
<div><div class="gs-h">많이 본 작품 (30일)</div>${st.items.map(r => `<p><span>${esc(fmtPath(r.path))}</span><b>${r.c}</b></p>`).join("") || '<p class="mute">-</p>'}</div></div>
<small class="mute">하루에 여러 번 들어와도 한 사람으로 셉니다. 이 기기는 작가 기기로 기억되어 세지 않아요.</small>`;
        loadLog();
      }).catch(() => {});
      const load = () => call("/pending").then(j => {
        msg(`승인 기다림 ${j.pending.length} · 공개 ${j.approved.length}`, "ok");
        if (window.AtelierVisit) AtelierVisit.markMe(key);
        loadStats();
        document.getElementById("gbPending").innerHTML = j.pending.map((x, i) => trCard(x, i, `<button class="yes" data-act="approve" data-id="${x.id}">승인 (도장 찍기)</button><button data-act="del" data-id="${x.id}">삭제</button>`, { edit: true })).join("") || `<li class="gb-empty">기다리는 글이 없어요.</li>`;
        document.getElementById("gbApproved").innerHTML = j.approved.map((x, i) => trCard(x, i, `<button data-act="hide" data-id="${x.id}">내리기</button><button data-act="del" data-id="${x.id}">삭제</button>`, { edit: true, stamp: true })).join("") || `<li class="gb-empty">아직 공개된 글이 없어요.</li>`;
      }).catch(e => msg(e.message, "err"));
      document.getElementById("gbExport").addEventListener("click", e => {
        const b = e.currentTarget; b.disabled = true;
        call("/export").then(j => {
          const d = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
          const url = URL.createObjectURL(new Blob([JSON.stringify(j, null, 2)], { type: "application/json" }));
          const a = document.createElement("a"); a.href = url; a.download = `머문흔적-백업-${d}.json`; document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
          msg(`백업을 내려받았어요 · 글 ${j.traces.length}개`, "ok");
        }).catch(err => msg(err.message, "err")).finally(() => { b.disabled = false; });
      });
      document.getElementById("gbImport").addEventListener("change", e => {
        const file = e.target.files[0]; if (!file) return;
        file.text().then(t => { if (!confirm("이 백업 파일로 사라진 글을 다시 채울까요? 남아 있는 글은 그대로 둬요.")) throw new Error("복원을 취소했어요."); return call("/import", { method: "POST", headers: { "content-type": "application/json" }, body: t }); })
          .then(r => { msg(`복원했어요 · 다시 채운 글 ${r.added}개`, "ok"); load(); }).catch(err => msg(err.message, "err")).finally(() => { e.target.value = ""; });
      });
      const f = document.getElementById("gbKey");
      if (key) { f.elements.key.value = key; load(); }
      f.addEventListener("submit", e => { e.preventDefault(); key = f.elements.key.value.trim(); try { localStorage.setItem(KEY, key); } catch (e2) {} load(); });
      document.querySelector(".gb").addEventListener("click", e => {
        const b = e.target.closest("[data-act]"); if (!b) return;
        const id2 = b.dataset.id, act = b.dataset.act;
        if (act === "del" && !confirm("이 글을 완전히 지울까요?")) return;
        b.disabled = true;
        (act === "del" ? call("/" + id2, { method: "DELETE" })
          : act === "reply" ? call(`/${id2}/reply`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reply: (document.querySelector(`[data-reply="${id2}"]`) || {}).value || "" }) })
          : act === "approve" ? call(`/${id2}/reply`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reply: (document.querySelector(`[data-reply="${id2}"]`) || {}).value || "" }) }).then(() => call(`/${id2}/approve`, { method: "POST" }))
          : call(`/${id2}/${act}`, { method: "POST" })).then(load).catch(err => { msg(err.message, "err"); b.disabled = false; });
      });
      return;
    }
    const list = document.getElementById("gbList"), count = document.getElementById("gbCount");
    fetch("/api/traces", { cache: "no-store" }).then(r => r.ok ? r.json() : Promise.reject()).then(j => {
      count.textContent = `남겨진 문장들 · ${j.traces.length}`;
      list.innerHTML = j.traces.map((x, i) => trCard(x, i, "", { stamp: true })).join("") || `<li class="gb-empty">아직 걸린 문장이 없어요.<br>첫 번째 흔적을 남겨 주세요.</li>`;
    }).catch(() => { list.innerHTML = `<li class="gb-empty">문장들을 불러오지 못했어요. 잠시 뒤에 다시 들러 주세요.</li>`; });
    const f = document.getElementById("gbForm"), shown = Date.now();
    let season = 4;
    f.querySelectorAll("[data-season]").forEach(b => b.addEventListener("click", () => { season = +b.dataset.season; const on = b.getAttribute("aria-pressed") !== "true"; season = on ? +b.dataset.season : 4; f.querySelectorAll("[data-season]").forEach(x => x.setAttribute("aria-pressed", on && x === b)); }));
    f.addEventListener("submit", e => {
      e.preventDefault();
      const E = f.elements, name = E.name.value.trim(), text = E.text.value.trim();
      if (!name || !text) { msg("이름과 남기실 말을 적어 주세요.", "err"); return; }
      const btn = f.querySelector("[type=submit]"); btn.disabled = true; msg("남기는 중이에요…");
      fetch("/api/traces", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, text, season, website: E.website.value, t: shown }) })
        .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || "남기지 못했어요. 잠시 뒤에 다시 해 주세요."); })
        .then(() => { f.reset(); msg("고맙습니다. 읽고 나서 이 벽에 걸어 둘게요.", "ok"); })
        .catch(err => msg(err.message, "err"))
        .finally(() => { btn.disabled = false; });
    });
  }

  /* ── 그린 뒤 연결 ── */
  const LRC = {};
  /* 가사: 연 단위로 한꺼번에 보여 주기 (시간이 몇 초 어긋나도 티 나지 않게) */
  function lyrStanza(box, inn, id, L, s) {
    if (box.dataset.ready !== "1") {
      const sz = box.dataset.st.split(",").map(Number); let i = 0; const G = [];
      sz.forEach(n => { const g = L.slice(i, i + n); if (g.length) G.push(g); i += n; });
      if (i < L.length) G.push(L.slice(i));
      box._g = G.map(g => g[0][0]);
      inn.innerHTML = `<div class="lyr-s on"><p class="lyr-l lyr-intro">♪</p></div>` + G.map(g => `<div class="lyr-s">${g.map(([t, x]) => `<p class="lyr-l" data-t="${t}">${esc(x)}</p>`).join("")}</div>`).join("");
      inn.querySelectorAll("[data-t]").forEach(p => p.addEventListener("click", () => { if (!window.WalkMusic) return; const st = WalkMusic.state(); if (st.id !== id) { WalkMusic.play(id); setTimeout(() => WalkMusic.seek(+p.dataset.t), 400); } else WalkMusic.seek(+p.dataset.t); }));
      box.dataset.ready = "1"; box._k = null;
    }
    const mine = s.id === id && (s.playing || s.time > 0), t = mine ? s.time : 0; let k = mine ? -1 : 0;
    if (mine) box._g.forEach((t0, i) => { if (t >= t0 - 1.2) k = i; });
    if (box._k === k) return; box._k = k;
    [...inn.children].forEach((d, i) => d.classList.toggle("on", i === k + 1));
  }
  function lyrPaint(s) {
    const box = view.querySelector("[data-lyr]"); if (!box) return;
    const id = box.dataset.lyr, inn = box.querySelector(".lyr-in");
    if (!(id in LRC)) { LRC[id] = null; fetch("music/lrc/" + id + ".json", { cache: "no-cache" }).then(r => r.ok ? r.json() : null).then(j => { LRC[id] = j && j.lines ? j.lines : []; box.dataset.ready = ""; if (window.WalkMusic) lyrPaint(WalkMusic.state()); }).catch(() => { LRC[id] = []; }); return; }
    const L = LRC[id]; if (!L) return;
    if (!L.length) { box.hidden = true; return; }
    if (box.dataset.st) { lyrStanza(box, inn, id, L, s); return; }
    if (box.dataset.ready !== "1") {
      inn.innerHTML = `<p class="lyr-l lyr-intro">♪</p>` + L.map(([t, x], i) => `<p class="lyr-l" data-i="${i}" data-t="${t}">${esc(x)}</p>`).join("");
      inn.querySelectorAll("[data-t]").forEach(p => p.addEventListener("click", () => { if (!window.WalkMusic) return; const st = WalkMusic.state(); if (st.id !== id) { WalkMusic.play(id); setTimeout(() => WalkMusic.seek(+p.dataset.t), 400); } else WalkMusic.seek(+p.dataset.t); }));
      box.dataset.ready = "1";
    }
    const mine = s.id === id, t = mine ? s.time : 0;
    let k = -1; for (let i = 0; i < L.length; i++) { if (t >= L[i][0] - 0.2) k = i; else break; }
    if (box._k === k) return; box._k = k;
    const ps = inn.children; for (let i = 0; i < ps.length; i++) { const d = i - (k + 1); ps[i].className = "lyr-l" + (i === 0 ? " lyr-intro" : "") + (d === 0 ? " on" : Math.abs(d) === 1 ? " near" : ""); }
    const cur = ps[k + 1]; if (cur) inn.style.transform = `translateY(${(box.clientHeight / 2 - cur.offsetTop - cur.offsetHeight / 2).toFixed(1)}px)`;
  }
  function after(room, id) {
    const last = view.querySelector("[data-tr-last]");
    if (last) fetch("/api/traces", { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(j => {
      const x = j && j.traces && j.traces[0]; if (!x || !x.text || !last.isConnected) return;
      const t = String(x.text).replace(/\s+/g, " ").trim(); last.innerHTML = `<small>최근에 남겨진 한 줄</small>「${esc(t.length > 46 ? t.slice(0, 46) + "…" : t)}」<em>${esc(x.name || "익명")}</em>`; last.hidden = false;
    }).catch(() => {});
    if (room === "about" && id === "walker") walkerAfter();
    else { backTo = room === "about" && wkBack ? view.querySelector(".ab-artist") : null; wkBack = false; }
    view.querySelectorAll("[data-ltoc],[data-lopen]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); const t = view.querySelector("#lat-toc"); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }));
    if (room === "literature" && id && id.startsWith("s-")) { const h = view.querySelector(".lat-hero"); if (h) setTimeout(() => window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 90), 30); }
    view.querySelectorAll(".ab-sw [data-pv]").forEach(a => a.addEventListener("click", e => {
      e.preventDefault(); const n = a.dataset.pv;
      view.querySelectorAll(".ab-sw [data-pv]").forEach(x => x.setAttribute("aria-pressed", x === a ? "true" : "false"));
      view.querySelectorAll("[data-pvi]").forEach(f => { const on = f.dataset.pvi === n; f.hidden = !on; f.classList.toggle("on", on); });
    }));
    const bk = view.querySelector(".bk");
    if (bk) { const tg = () => { const o = !bk.classList.contains("open"); bk.classList.toggle("open", o); bk.setAttribute("aria-expanded", o ? "true" : "false"); bk.setAttribute("aria-label", o ? "SEASON RECORDS 작품집 닫기" : "SEASON RECORDS 작품집 펼치기"); };
      bk.addEventListener("click", e => { if (e.target.closest("a")) return; tg(); }); const mr = bk.querySelector(".bk-more"); new MutationObserver(() => mr && mr.setAttribute("tabindex", bk.classList.contains("open") ? "0" : "-1")).observe(bk, { attributes: true, attributeFilter: ["class"] }); bk.addEventListener("keydown", e => { if (e.target.closest("a")) return; if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tg(); } }); }
    const gate = view.querySelector(".gate");
    if (gate) {
      const done = () => { try { sessionStorage.setItem("ak-gate", "1"); } catch (e) {} };
      gate.querySelector("[data-gate-go]").addEventListener("click", ev => { ev.preventDefault(); done(); const t = document.getElementById("enter"); if (t) scrollTo({ top: t.getBoundingClientRect().top + scrollY - (document.getElementById("top")?.offsetHeight || 0) + 8, behavior: "smooth" }); });
      if ("IntersectionObserver" in window) { const g = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) { done(); g.disconnect(); } })); g.observe(gate); }
      addEventListener("hashchange", done, { once: true });
    }
    const ent = view.querySelector(".entrance, .gate");
    if (ent && "IntersectionObserver" in window) {
      document.documentElement.dataset.entrance = "in";
      io0 = new IntersectionObserver(es => es.forEach(e => { document.documentElement.dataset.entrance = e.isIntersecting ? "in" : "out"; }), { rootMargin: "-25% 0px 0px 0px" });
      io0.observe(ent);
    }
    if (room === "traces") tracesAfter(id);
    view.querySelectorAll("img.fade").forEach(im => { if (im.complete && im.naturalWidth) im.classList.add("in"); else { im.addEventListener("load", () => im.classList.add("in"), { once: true }); im.addEventListener("error", () => im.classList.add("in"), { once: true }); } });
    const rv = view.querySelectorAll(".reveal:not(.in)");
    if ("IntersectionObserver" in window) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" }); rv.forEach(el => io.observe(el)); }
    else rv.forEach(el => el.classList.add("in"));
    const wt = view.querySelector(".ab-artist-t");
    if (wt) { if ("IntersectionObserver" in window) { const iw = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { wt.classList.add("in"); iw.disconnect(); } }, { rootMargin: "0px 0px -12% 0px" }); iw.observe(wt.querySelector(".wk-foot")); } else wt.classList.add("in"); }
    const tt = view.querySelector("[data-tonetoggle]");
    if (tt) tt.addEventListener("click", () => { const box = view.querySelector("[data-tonebox]"); const on = box.classList.toggle("show-original"); tt.setAttribute("aria-pressed", on); tt.textContent = on ? "전시 색으로 보기" : "원래 색으로 보기"; });
    view.querySelectorAll("[data-part]").forEach(b => b.addEventListener("click", () => { const el = document.getElementById("part-" + b.dataset.part); if (el) el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }));
    view.querySelectorAll("[data-year]").forEach(b => b.addEventListener("click", () => { archYear = b.dataset.year; view.innerHTML = archive(); after("archive"); }));
    bindPlayer(room, id);
  }

  function bindPlayer(room, id) {
    const WM = window.WalkMusic; if (!WM) return;
    view.querySelectorAll("[data-play]").forEach(b => { b.addEventListener("click", () => WM.toggle(b.dataset.play)); if (b.classList.contains("alb-set")) b.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); WM.toggle(b.dataset.play); } }); });
    view.querySelectorAll("[data-pick]").forEach(b => b.addEventListener("click", () => { WM.play(b.dataset.pick); location.hash = "#/music/" + b.dataset.pick; }));
    const pv = view.querySelector("[data-prev]"), nx = view.querySelector("[data-next]");
    if (pv) pv.addEventListener("click", () => { WM.prev(); setTimeout(() => { const s = WM.state(); if (s.id) location.hash = "#/music/" + s.id; }, 50); });
    if (nx) nx.addEventListener("click", () => { WM.next(); setTimeout(() => { const s = WM.state(); if (s.id) location.hash = "#/music/" + s.id; }, 50); });
    const np = view.querySelector(".lr-np");
    view.querySelectorAll("[data-mode-to]").forEach(b => b.addEventListener("click", () => { if (!np) return; np.dataset.mode = b.dataset.modeTo; view.querySelectorAll("[data-mode-to]").forEach(x => x.setAttribute("aria-selected", x === b)); if (b.dataset.modeTo !== "mv") { const v = np.querySelector("video"); if (v && !v.paused) v.pause(); } }));
    view.querySelectorAll("[data-goto]").forEach(b => b.addEventListener("click", () => { const el = document.getElementById(b.dataset.goto); if (el) el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }));
    view.querySelectorAll("[data-col]").forEach(b => b.addEventListener("click", () => { view.querySelectorAll("[data-col]").forEach(x => x.setAttribute("aria-selected", x === b)); view.querySelectorAll("[data-col-list]").forEach(l => l.hidden = l.dataset.colList !== b.dataset.col); }));
    view.querySelectorAll("[data-arch]").forEach(b => b.addEventListener("click", () => { view.querySelectorAll("[data-arch]").forEach(x => x.setAttribute("aria-selected", x === b)); view.querySelectorAll("[data-arch-p]").forEach(l => l.hidden = l.dataset.archP !== b.dataset.arch); }));
    view.querySelectorAll("[data-clip]").forEach(p => { const m = p.nextElementSibling; if (m && p.scrollHeight > p.clientHeight + 4) { m.hidden = false; m.addEventListener("click", () => { const o = p.classList.toggle("open"); m.textContent = o ? "접기" : "펼쳐 보기"; }); } });
    view.querySelectorAll(".lr-rec img, .lr-col img, .lr-sx-cv img").forEach(i => i.addEventListener("error", () => { i.style.visibility = "hidden"; }, { once: true }));
    const vol = view.querySelector("[data-vol]"); if (vol) vol.addEventListener("input", () => WM.setVolume(parseFloat(vol.value)));
    const seek = view.querySelector("[data-seek]"); let drag = false;
    const pageTrack = room === "music" ? (view.querySelector(".pp") || {}).dataset : null;
    if (seek) {
      seek.addEventListener("input", () => { drag = true; });
      seek.addEventListener("change", () => { drag = false; const s = WM.state(); if (pageTrack && s.id === pageTrack.play && s.duration) WM.seek(s.duration * seek.value / 1000); });
    }
    const paint = s => {
      view.querySelectorAll("[data-alb]").forEach(el => el.classList.toggle("spin", !!(s.playing && s.id === el.dataset.alb)));
      lyrPaint(s);
      view.querySelectorAll("[data-plt]").forEach(el => { el.textContent = s.playing && s.id === el.dataset.plt ? "멈춤" : "듣기"; });
      view.querySelectorAll("[data-wave]").forEach(w => { if (s.id === w.dataset.wave && s.duration) w.style.setProperty("--p", (s.time / s.duration * 100).toFixed(2) + "%"); });
      view.querySelectorAll("[data-pl]").forEach(el => { const on = s.playing && s.id === el.dataset.pl; el.textContent = on ? "❚❚" : "▶"; const b = el.closest("button"); if (b && b.classList.contains("pp")) b.setAttribute("aria-label", on ? "일시정지" : "재생"); });
      if (seek && pageTrack && s.id === pageTrack.play) {
        if (!drag) seek.value = s.duration ? (s.time / s.duration) * 1000 : 0;
        const c = view.querySelector("[data-cur]"), d = view.querySelector("[data-dur]");
        if (c) c.textContent = fmtTime(s.time); if (d && s.duration) d.textContent = fmtTime(s.duration);
      }
    };
    unsub = WM.on(paint); paint(WM.state());
    if (WM.ready) WM.ready.then(() => paint(WM.state()));
  }

  /* ── 시작 ── */
  Promise.all(FILES.map(f => fetch(`data/${f}.json`, { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(f); return r.json(); })))
    .then(arr => { FILES.forEach((f, i) => D[f] = arr[i]); if (D.exhibitions.some(e => e.status === "archived")) document.querySelectorAll("[data-archive]").forEach(a => a.hidden = false); addEventListener("hashchange", render); render(); })
    .catch(err => { view.innerHTML = `<section class="band"><div class="wrap"><p>전시 정보를 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.</p><p class="mute" style="font-size:13px">${esc(err.message)}</p></div></section>`; });




  /* 음악 방 · 소리 물결 진행 */
  document.addEventListener("timeupdate", () => { const w = document.querySelector("[data-wave]"); if (!w || !window.WalkMusic) return;
    const st = WalkMusic.state(); if (st.id !== w.dataset.wave || !st.duration) return; w.style.setProperty("--p", (st.time / st.duration * 100).toFixed(2) + "%"); }, true);
  /* 소리 물결의 숨결: 재생 지점 근처 막대가 실제 소리 크기(미리 계산한 흐름)에 맞춰 오르내립니다 */
  (() => {
    const ENV = {}, A = "0123456789abcdefghijklmnopqrstuvwxyz", RATE = 15, RAD = 7;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let cur = null, base = [], amp = [], raf = 0;
    const env = id => { if (!(id in ENV)) { ENV[id] = null; fetch("music/env/" + id + ".txt?v=20261226").then(r => r.ok ? r.text() : "").then(t => { ENV[id] = t || ""; }).catch(() => { ENV[id] = ""; }); } return ENV[id]; };
    const lvl = (e, t) => { if (!e) return 0; const i = t * RATE, a = Math.floor(i); if (a < 0 || a >= e.length) return 0; const b = Math.min(e.length - 1, a + 1), f = i - a; return (A.indexOf(e[a]) * (1 - f) + A.indexOf(e[b]) * f) / 35; };
    const setup = w => {
      cur = w; const r0 = w.querySelectorAll(".wave:not(.wave-on) rect"), r1 = w.querySelectorAll(".wave-on rect");
      base = [...r0].map(r => +r.getAttribute("height") / 36); amp = base.map(() => 0);
      cur._r = [r0, r1];
    };
    const draw = (k, v) => { const h = Math.min(38, Math.max(1.5, v * 36)); for (const set of cur._r) { const r = set[k]; if (r) { r.setAttribute("height", h.toFixed(1)); r.setAttribute("y", (20 - h / 2).toFixed(1)); } } };
    const tick = () => {
      raf = 0;
      const w = document.querySelector("[data-wave] .wave-w") && document.querySelector("[data-wave]");
      if (!w || !window.WalkMusic) { cur = null; return; }
      if (w !== cur) setup(w);
      const st = WalkMusic.state(), mine = st.id === w.dataset.wave && st.duration, on = mine && st.playing && !still.matches;
      const e = on ? env(st.id) : null, N = base.length, p = mine ? st.time / st.duration * N : -99;
      let busy = false;
      for (let k = 0; k < N; k++) {
        const d = Math.abs(k - p); let want = 0;
        if (on && d < RAD) { const fall = Math.cos(d / RAD * Math.PI / 2); want = lvl(e, st.time - d * 0.06) * 0.85 * fall; }
        const a = amp[k] + (want - amp[k]) * (want > amp[k] ? 0.45 : 0.12);
        if (Math.abs(a - amp[k]) > 0.002 || a > 0.002) { amp[k] = a < 0.002 ? 0 : a; draw(k, base[k] * (1 + amp[k] * 1.1) + amp[k] * 0.22); busy = true; }
      }
      if (on || busy) raf = requestAnimationFrame(tick);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const hook = () => { if (!window.WalkMusic) return setTimeout(hook, 300); WalkMusic.on(kick); kick(); };
    hook(); addEventListener("hashchange", () => setTimeout(kick, 300));
    document.addEventListener("play", kick, true);
  })();
  /* 음악 방 · 소리 끄기 */
  document.addEventListener("click", e => { const b = e.target.closest("[data-mute]"); if (!b || !window.WalkMusic) return;
    const m = !WalkMusic.state().muted; WalkMusic.mute(m); document.querySelectorAll("[data-mute]").forEach(x => { x.classList.toggle("is-off", m); x.setAttribute("aria-label", m ? "소리 켜기" : "소리 끄기"); }); });
  /* 탭바: 지금 있는 방 탭을 다시 누르면 맨 위로 */
  document.addEventListener("click", e => {
    const a = e.target.closest(".tabbar a.on"); if (!a) return;
    const h = a.getAttribute("href");
    if (h === location.hash || (h === "#/" && (location.hash === "" || location.hash === "#/"))) { e.preventDefault(); scrollTo({ top: 0, behavior: "smooth" }); }
  });
  /* 휴대폰·태블릿: 내릴 때 머리글 숨김, 올릴 때 다시 · 재생 중이면 작은 알약 */
  (() => {
    const mq = matchMedia("(max-width:1180px)"), top = document.getElementById("top");
    if (!top) return;
    const pill = document.createElement("button");
    pill.type = "button"; pill.className = "np-pill"; pill.hidden = true;
    pill.innerHTML = '<span class="np-i">❚❚</span><span class="np-t"></span>';
    document.body.appendChild(pill);
    let hidden = false, st = { playing: false };
    const titleOf = id => { const t = (window.WalkMusic && WalkMusic.tracks || []).find(x => x.id === id); return t ? t.title : ""; };
    const paint = () => { pill.hidden = true; pill.querySelector(".np-t").textContent = titleOf(st.id); };
    /* 스크롤하면 머리글이 얇은 한 줄로 작아집니다 (모든 화면) */
    let mini = false;
    const onScroll = () => {
      const y = scrollY, open = document.body.classList.contains("menu-open") || top.classList.contains("open");
      const m = open ? mini : (mini ? y > 40 : y > 110);
      if (m !== mini) {
        /* 머리글이 줄어든 만큼 아래에 빈자리를 남겨, 본문이 위로 당겨지며 화면이 흔들리지 않게 합니다 */
        top.classList.add("hdr-measure"); const h0 = top.offsetHeight; mini = m; document.body.classList.toggle("hdr-mini", mini);
        const h1 = top.offsetHeight; top.classList.remove("hdr-measure");
        document.documentElement.style.setProperty("--hdr-gap", mini ? Math.max(0, h0 - h1) + "px" : "0px");
      }
    };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("hashchange", () => { requestAnimationFrame(onScroll); paint(); });
    onScroll();
    pill.addEventListener("click", () => window.WalkMusic && WalkMusic.pause());
    const hook = () => { if (!window.WalkMusic) return setTimeout(hook, 300); st = WalkMusic.state(); WalkMusic.on(x => { st = x; paint(); }); };
    hook();
  })();
})();
