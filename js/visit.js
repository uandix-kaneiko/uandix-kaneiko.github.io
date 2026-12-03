/* ATELIER KANEIKO — 방문 수 세기
   기기마다 임의 번호 하나만 만들어 보냅니다 (이름·쿠키 없음).
   관리 화면(머문 흔적 관리)에서 관리 키를 넣은 기기는 "작가 기기"로 기억해 세지 않습니다. */
(function () {
  var ME = "atelier-me", VID = "atelier-vid", last = "";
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
    var body = JSON.stringify({ vid: vid(), path: path });
    try {
      if (navigator.sendBeacon) navigator.sendBeacon("/api/visit", new Blob([body], { type: "application/json" }));
      else fetch("/api/visit", { method: "POST", headers: { "content-type": "application/json" }, body: body, keepalive: true });
    } catch (e) {}
  }
  function markMe(key) {
    set(ME, "1");
    try { fetch("/api/stats", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + key }, body: JSON.stringify({ vid: vid() }) }); } catch (e) {}
  }
  window.AtelierVisit = { track: track, markMe: markMe, isMe: isMe };
})();
