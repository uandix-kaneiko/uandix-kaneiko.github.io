/* ATELIER KANEIKO — 방문 수 세기
   기기마다 임의 번호 하나만 만들어 보냅니다 (이름·쿠키 없음).
   관리 화면(머문 흔적 관리)에서 관리 키를 넣은 기기는 "작가 기기"로 기억해 세지 않습니다. */
(function () {
  var ME = "atelier-me", VID = "atelier-vid", last = "", sent = false;
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function vid() {
    var v = get(VID);
    if (!v) { v = (Date.now().toString(36) + Math.random().toString(36).slice(2, 12)).slice(0, 20); set(VID, v); }
    return v;
  }
  function isMe() { return get(ME) === "1" || !!get("atelier-traces-key"); }
  function track(path) {
    path = String(path || "home").replace(/^\/+|\/+$/g, "") || "home";
    if (path === last || isMe() || /^traces\/admin/.test(path)) return;
    last = path;
    var body = JSON.stringify({ vid: vid(), path: path, ref: sent ? "" : (document.referrer || "") }); sent = true;
    try {
      if (navigator.sendBeacon) navigator.sendBeacon("/api/visit", new Blob([body], { type: "application/json" }));
      else fetch("/api/visit", { method: "POST", headers: { "content-type": "application/json" }, body: body, keepalive: true });
    } catch (e) {}
  }
  /* 사진·글을 실제로 보았는지: 화면이 켜져 있는 동안만 초를 세고, 글은 끝까지 내려갔는지도 함께 보냅니다.
     read("literature/글id", 끝까지 봤는지 알려 주는 함수) · read("") 는 작품에서 나옴 */
  var cur = null, MAXSEC = 600;
  function step() {
    if (!cur) return;
    var now = Date.now();
    if (cur.at) cur.ms = Math.min(MAXSEC * 1000, cur.ms + Math.min(now - cur.at, 2000));
    cur.at = document.visibilityState === "visible" ? now : 0;
    if (!cur.end && cur.at && cur.ms >= 3000) { // 처음 3초는 화면이 자리 잡는 시간이라 보지 않음
      try { cur.end = !!cur.atEnd(); } catch (e) {} }
  }
  function flush() {
    if (!cur) return;
    step();
    var sec = Math.floor(cur.ms / 1000);
    if (cur.opened && sec === cur.sent && cur.end === cur.sentEnd) return;
    var body = JSON.stringify({ vid: vid(), path: cur.path, add: sec - cur.sent, sec: sec, end: cur.end });
    cur.opened = true; cur.sent = sec; cur.sentEnd = cur.end;
    try {
      if (navigator.sendBeacon) navigator.sendBeacon("/api/read", new Blob([body], { type: "application/json" }));
      else fetch("/api/read", { method: "POST", headers: { "content-type": "application/json" }, body: body, keepalive: true });
    } catch (e) {}
  }
  function read(path, atEnd) {
    path = String(path || "");
    if (cur && cur.path === path) return;
    flush(); cur = null;
    if (!path || isMe()) return;
    cur = { path: path, atEnd: atEnd || function () { return true; }, ms: 0, at: 0, end: false, opened: false, sent: 0, sentEnd: false };
    flush();
  }
  setInterval(step, 1000);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") flush(); else step(); });
  addEventListener("pagehide", flush);
  function markMe(key) {
    cur = null;
    set(ME, "1");
    try { fetch("/api/stats", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + key }, body: JSON.stringify({ vid: vid() }) }); } catch (e) {}
  }
  window.AtelierVisit = { track: track, read: read, markMe: markMe, isMe: isMe };
})();
