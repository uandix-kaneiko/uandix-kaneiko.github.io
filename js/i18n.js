/* 한국어 / English 전환
   - 언어는 localStorage "atelier-lang" 에 기억합니다 (주소에 ?lang=en 을 붙여도 됩니다).
   - 영어일 때 data/*.json 을 읽으면 data/en.json 의 영어 내용을 같은 id 자리에 덮어씁니다.
     (app.js, music.js, 블로그가 따로 고칠 것 없이 영어 데이터를 받게 됩니다)
   - 화면에 고정된 한국어 문구는 아래 사전(DICT)과 규칙(RULES)으로 바꿉니다.
   - 시·산문 본문, 노래 가사, 방명록 글은 원문 그대로 둡니다.
*/
(function () {
  var q = /[?&]lang=(en|ko)\b/.exec(location.search);
  var lang = "ko";
  try { lang = q ? q[1] : (localStorage.getItem("atelier-lang") || "ko"); if (q) localStorage.setItem("atelier-lang", lang); } catch (e) { if (q) lang = q[1]; }
  if (lang !== "en") lang = "ko";
  var EN = lang === "en";
  document.documentElement.lang = lang;
  document.documentElement.dataset.lang = lang;

  window.I18N = {
    lang: lang, en: EN,
    set: function (l) { try { localStorage.setItem("atelier-lang", l); } catch (e) {} var u = new URL(location.href); if (u.searchParams.has("lang")) { u.searchParams.delete("lang"); location.replace(u.toString()); } else location.reload(); },
    toggle: function () { this.set(EN ? "ko" : "en"); }
  };

  /* 언어 버튼: data-lang-set="en|ko" 를 누르면 전환 */
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-lang-set]");
    if (!b) return; e.preventDefault(); var l = b.getAttribute("data-lang-set"); if (l !== lang) I18N.set(l);
  });
  function markButtons() {
    document.querySelectorAll("[data-lang-set]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-lang-set") === lang)); });
  }
  if (document.readyState !== "loading") markButtons(); else document.addEventListener("DOMContentLoaded", markButtons);

  if (!EN) return;

  /* ── 1. 데이터 덮어쓰기 ── */
  var base = (document.querySelector("base") || {}).href || location.origin + "/";
  var enData = null;
  var _fetch = window.fetch.bind(window);
  function getEn() {
    if (!enData) enData = _fetch(new URL("data/en.json?v=20261205", location.origin).toString(), { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
    return enData;
  }
  function merge(a, b) {
    if (b == null) return a;
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length === b.length && a.every(function (x) { return x && typeof x === "object" && !Array.isArray(x); })) return a.map(function (x, i) { return merge(x, b[i]); });
      return b;
    }
    if (Array.isArray(a) && b && typeof b === "object" && !Array.isArray(b)) {
      return a.map(function (x) { return x && x.id != null && b[x.id] ? merge(x, b[x.id]) : x; });
    }
    if (a && typeof a === "object" && !Array.isArray(a) && b && typeof b === "object" && !Array.isArray(b)) {
      var o = Object.assign({}, a); Object.keys(b).forEach(function (k) { o[k] = k in a ? merge(a[k], b[k]) : b[k]; }); return o;
    }
    return b;
  }
  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    var m = /(?:^|\/)data\/(\w+)\.json(?:\?|$)/.exec(url);
    if (!m || m[1] === "en") return _fetch(input, init);
    var name = m[1];
    return Promise.all([_fetch(input, init), getEn()]).then(function (res) {
      var r = res[0], en = res[1] || {};
      if (!r.ok || !en[name]) return r;
      return r.clone().json().then(function (j) {
        return new Response(JSON.stringify(merge(j, en[name])), { status: 200, headers: { "content-type": "application/json" } });
      }).catch(function () { return r; });
    });
  };

  /* ── 2. 화면 문구 ── */
  var DICT = window.I18N_DICT || {};
  var RULES = window.I18N_RULES || [];
  var HAN = /[가-힣]/;
  var SKIP = "script,style,textarea,[data-noi18n],.poem,.gb-card>p,.gb-meta b,.gb-reply p,.card .x";

  function tr(s) {
    if (!s || (!HAN.test(s) && s.indexOf("「") < 0)) return s;
    var t = s.trim(); if (!t) return s;
    if (DICT[t] != null) return s.replace(t, DICT[t]);
    var out = t;
    for (var i = 0; i < RULES.length; i++) out = out.replace(RULES[i][0], RULES[i][1]);
    return out === t ? s : s.replace(t, out);
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { var p = root.parentElement; if (p && !p.closest(SKIP)) { var v = tr(root.nodeValue); if (v !== root.nodeValue) root.nodeValue = v; } return; }
    if (root.nodeType !== 1 || root.closest && root.closest(SKIP)) return;
    ["placeholder", "title", "aria-label", "alt"].forEach(function (a) { if (root.hasAttribute && root.hasAttribute(a)) { var v = root.getAttribute(a), n = tr(v); if (n !== v) root.setAttribute(a, n); } });
    var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, null), n;
    while ((n = tw.nextNode())) {
      if (n.nodeType === 1) {
        if (n.matches(SKIP)) { continue; }
        ["placeholder", "title", "aria-label", "alt"].forEach(function (a) { if (n.hasAttribute(a)) { var v = n.getAttribute(a), x = tr(v); if (x !== v) n.setAttribute(a, x); } });
      } else {
        var pe = n.parentElement; if (!pe || pe.closest(SKIP)) continue;
        var v2 = tr(n.nodeValue); if (v2 !== n.nodeValue) n.nodeValue = v2;
      }
    }
  }
  var busy = false;
  function run(muts) {
    if (busy) return; busy = true;
    try {
      if (muts) muts.forEach(function (m) { if (m.type === "characterData") walk(m.target); else if (m.type === "attributes") { var el = m.target, v = el.getAttribute(m.attributeName); if (v && !el.closest(SKIP)) { var x = tr(v); if (x !== v) el.setAttribute(m.attributeName, x); } } else m.addedNodes.forEach(walk); });
      else walk(document.body);
      var t = tr(document.title); if (t !== document.title) document.title = t;
      /* 제목과 영어 부제가 같아지면 부제는 숨깁니다 (예: Floor guide / Floor Guide) */
      document.querySelectorAll(".head h2 > .en").forEach(function (sp) { var h = sp.parentNode.firstChild; if (h && h.nodeType === 3 && h.nodeValue.trim().toLowerCase() === sp.textContent.trim().toLowerCase()) sp.style.display = "none"; });
    } finally { busy = false; }
  }
  function start() {
    run();
    new MutationObserver(function (m) { run(m); }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "title", "aria-label", "alt"] });
    new MutationObserver(function () { var t = tr(document.title); if (t !== document.title) document.title = t; }).observe(document.querySelector("title") || document.head, { childList: true, characterData: true, subtree: true });
  }
  if (document.readyState !== "loading") start(); else document.addEventListener("DOMContentLoaded", start);
})();
