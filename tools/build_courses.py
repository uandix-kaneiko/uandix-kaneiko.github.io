"""나만 보는 코스 지도(/my/courses/) 만들기.
코스 원본(JSON)은 저장소에 두지 않습니다. 사용: python3 tools/build_courses.py 코스.json 비밀번호 [산행기록.json]
페이지는 비밀번호로 AES-GCM 암호화되어 올라갑니다."""
import json, sys, os, base64, html
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

src, pw = sys.argv[1], sys.argv[2]
C = json.load(open(src, encoding="utf-8"))
LOG = json.load(open(sys.argv[3], encoding="utf-8")) if len(sys.argv) > 3 else []
G = {"near": "근교 반나절", "metro": "수도권 하루", "gangwon": "강원 원정"}
LV = {"하": 1, "하중": 2, "중하": 2, "중": 3, "중상": 4, "상": 5}

inner = r"""<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>나의 코스 지도 · ATELIER KANEIKO</title>
<link href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&display=swap" rel="stylesheet">
<style>
:root{--bg:#F3F0E8;--paper:#FBF8F2;--ink:#252420;--mute:#6B6156;--line:rgba(81,67,56,.15);--walnut:#514338;--brass:#B59A6A;--acc:#8a5a3a;--c-near:#8FA486;--c-metro:#3D6A8A;--c-gangwon:#C8714E}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.7 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;word-break:keep-all}
a{color:inherit}
.wrap{max-width:1080px;margin:0 auto;padding:0 22px}
header{padding:38px 0 26px;border-bottom:1px solid var(--line)}
.tnav{display:flex;justify-content:space-between;align-items:center;margin:0;padding:16px 0 12px;border-bottom:1px solid var(--line);font-size:13.5px}.tnav a{color:var(--mute);text-decoration:none}.tnav+header{padding-top:26px}.tnav a:hover{color:var(--ink)}
.eye{display:flex;justify-content:space-between;gap:12px;white-space:nowrap;font-family:"Cormorant Garamond",serif;letter-spacing:.2em;font-size:12.5px;color:var(--mute)}
h1{font-family:"Gowun Batang",serif;font-weight:400;font-size:clamp(30px,6vw,46px);margin:18px 0 6px}
.lede{margin:0;color:var(--mute);font-family:"Gowun Batang",serif}
.lede b{color:var(--ink);font-weight:400}
.k{font-size:11.5px;letter-spacing:.18em;color:var(--mute);display:flex;align-items:center;gap:12px;margin:34px 0 14px}
.k span:first-child{font-family:"Gowun Batang",serif;letter-spacing:.04em;font-size:14px;color:var(--ink)}.k i{flex:1;height:1px;background:var(--line)}
.picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.pick{background:var(--paper);border:1px solid var(--line);padding:18px 18px 16px;border-top:2px solid var(--gc)}
.pick small{font-size:11px;letter-spacing:.14em;color:var(--mute)}
.pick b{display:block;font-family:"Gowun Batang",serif;font-weight:400;font-size:19px;margin:6px 0 4px}
.pick p{margin:0;font-size:13px;color:var(--mute)}
.bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.chip{border:1px solid var(--line);background:transparent;border-radius:999px;padding:6px 13px;font:inherit;font-size:13px;color:var(--ink);cursor:pointer}
.chip[aria-pressed=true]{background:var(--walnut);color:var(--bg);border-color:var(--walnut)}
.bar .sp{flex:1}
.list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:16px}
.card{background:var(--paper);border:1px solid var(--line);padding:20px 20px 16px;position:relative}
.card .g{display:inline-flex;align-items:center;gap:7px;font-size:11.5px;letter-spacing:.12em;color:var(--mute)}
.card .g i{width:8px;height:8px;border-radius:50%;background:var(--gc)}
.card h3{font-family:"Gowun Batang",serif;font-weight:400;font-size:21px;margin:6px 0 4px;line-height:1.35}
.card .done{position:absolute;right:16px;top:16px;font-size:11px;color:var(--acc);border:1px solid rgba(138,90,58,.35);border-radius:999px;padding:2px 9px}
.route{margin:0 0 12px;font-size:13.5px;color:var(--mute)}
.stats{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px;padding:10px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.stats b{font-weight:600}
dl{display:grid;grid-template-columns:62px 1fr;gap:3px 10px;margin:12px 0 10px;font-size:13px}dt{color:var(--mute)}dd{margin:0}
.note{font-family:"Gowun Batang",serif;font-size:14px;margin:0 0 12px}
.links{display:flex;gap:14px;font-size:13px}.links a{color:var(--acc);text-decoration:none;border-bottom:1px solid rgba(138,90,58,.35)}
.cal{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px}
.mo{background:var(--paper);border:1px solid var(--line);padding:12px 12px 10px;font-size:12.5px}
.mo b{font-family:"Cormorant Garamond",serif;font-size:18px;font-weight:500;display:block;margin-bottom:4px}
.mo.now{border-color:var(--walnut);box-shadow:inset 0 0 0 1px var(--walnut)}
.mo span{display:block;color:var(--mute);line-height:1.6}
.sum{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.sum div{padding:14px 4px;text-align:center;border-right:1px solid var(--line)}.sum div:last-child{border-right:0}
.sum b{display:block;font-family:"Cormorant Garamond",serif;font-size:26px;font-weight:500;line-height:1.1}.sum small{font-size:11.5px;color:var(--mute)}
.log{margin-top:6px}.lm{font-family:"Cormorant Garamond",serif;font-size:15px;letter-spacing:.14em;color:var(--mute);margin:18px 0 4px}
.lr{display:grid;grid-template-columns:64px minmax(0,1fr) auto;gap:2px 14px;align-items:baseline;padding:11px 0;border-bottom:1px solid var(--line)}
.lr .d{font-family:"Cormorant Garamond",serif;font-size:17px}.lr .d small{display:block;font-family:inherit;font-size:11px;color:var(--mute);letter-spacing:.08em}
.lr .p{font-family:"Gowun Batang",serif;font-size:15.5px}.lr .p em{font-style:normal;font-size:11px;color:var(--mute);border:1px solid var(--line);border-radius:999px;padding:1px 7px;margin-left:6px;font-family:-apple-system,sans-serif;vertical-align:2px}
.lr .m{font-size:12.5px;color:var(--mute);text-align:right;white-space:nowrap}.lr .m a{color:var(--acc);text-decoration:none;border-bottom:1px solid rgba(138,90,58,.35);margin-left:8px}
.more{margin-top:12px;background:none;border:1px solid var(--line);border-radius:999px;padding:7px 16px;font:inherit;font-size:13px;color:var(--ink);cursor:pointer}
@media(max-width:760px){.sum b{font-size:22px}.lr{grid-template-columns:52px minmax(0,1fr)}.lr .m{grid-column:2;text-align:left}}
footer{margin:46px 0 60px;padding-top:18px;border-top:1px solid var(--line);font-size:12.5px;color:var(--mute);display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
.empty{color:var(--mute);padding:20px 0}
@media(max-width:760px){.eye{font-size:10.5px;letter-spacing:.14em}.picks{grid-template-columns:1fr}.list{grid-template-columns:1fr}.cal{grid-template-columns:repeat(3,minmax(0,1fr))}}
</style></head><body><div class="wrap">
<nav class="tnav"><a href="/trail/">← 능선 위의 계절</a><a href="/">전시관</a></nav>
<header><div class="eye"><span>ATELIER KANEIKO · PRIVATE</span><span>COURSE ATLAS</span></div>
<h1>나의 코스 지도</h1><p class="lede">성수에서 출발하는 산과 둘레길 <b id="cnt"></b>곳. 이번 주는 이 안에서 고르기만 하면 됩니다.</p></header>
<div class="k"><span>이번 달에 걷기 좋은 길</span><i></i><span id="mon"></span></div>
<div class="picks" id="picks"></div>
<div class="k"><span>걸어온 길</span><i></i><span>MY TRAIL LOG</span></div>
<div class="sum" id="sum"></div>
<div class="log" id="log"></div>
<div class="k"><span>모든 코스</span><i></i><span>ALL COURSES</span></div>
<div class="bar" id="fg"></div>
<div class="bar" id="fs" style="margin-top:8px"></div>
<div class="list" id="list"></div>
<div class="k"><span>계절 달력</span><i></i><span>12 MONTHS</span></div>
<div class="cal" id="cal"></div>
<footer><span>거리·시간·이동 시간은 대략입니다. 출발 전 통제·날씨·주차를 꼭 확인하세요.</span><a href="/">ATELIER KANEIKO로 →</a></footer>
</div>
<script>
const C=__DATA__,G=__G__,LV=__LV__,LOG=__LOG__;
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const M=new Date().getMonth()+1;$("#cnt").textContent=C.length;$("#mon").textContent=M+"월";
const gc=g=>`var(--c-${g})`;
// 이번 달 추천: 무리별로 한 곳씩, 안 가 본 곳 먼저
const pick=g=>{const a=C.filter(c=>c.g===g&&c.months.includes(M));a.sort((x,y)=>(x.done?1:0)-(y.done?1:0)||x.months.length-y.months.length||LV[x.lv]-LV[y.lv]);return a[0]};
$("#picks").innerHTML=Object.keys(G).map(g=>{const c=pick(g);return c?`<a class="pick" style="--gc:${gc(g)};text-decoration:none" href="#c-${c.id}"><small>${G[g]}</small><b>${esc(c.name)}</b><p>${c.km}km · ${esc(c.h)} · 난이도 ${esc(c.lv)} · 차 ${esc(c.car)}</p></a>`:""}).join("");
let fg="all",fs="all",hideDone=false;
const seasons=["봄","여름","가을","겨울"];
const draw=()=>{
 $("#fg").innerHTML=[["all","전체"],...Object.entries(G)].map(([k,v])=>`<button class="chip" data-g="${k}" aria-pressed="${fg===k}">${v}</button>`).join("");
 $("#fs").innerHTML=[["all","모든 계절"],...seasons.map(s=>[s,s])].map(([k,v])=>`<button class="chip" data-s="${k}" aria-pressed="${fs===k}">${v}</button>`).join("")+`<span class="sp"></span><button class="chip" data-d aria-pressed="${hideDone}">안 가 본 곳만</button>`;
 const L=C.filter(c=>(fg==="all"||c.g===fg)&&(fs==="all"||c.season.includes(fs))&&(!hideDone||!c.done));
 $("#list").innerHTML=L.length?L.map(c=>`<article class="card" id="c-${c.id}" style="--gc:${gc(c.g)}"><div class="g"><i></i>${G[c.g]}</div>${(c.visits&&c.visits.length)?`<span class="done">다녀옴 · ${c.visits.map(v=>+v.slice(5,7)+"."+v.slice(8)).join(", ")}</span>`:(c.done?'<span class="done">다녀옴</span>':"")}<h3>${esc(c.name)}</h3><p class="route">${esc(c.route)}</p><div class="stats"><span><b>${c.km}</b>km</span><span>${esc(c.h)}</span><span>난이도 <b>${esc(c.lv)}</b></span><span>차 ${esc(c.car)}</span></div><dl><dt>대중교통</dt><dd>${esc(c.pt)}</dd><dt>들머리</dt><dd>${esc(c.park)}</dd><dt>계절</dt><dd>${c.season.join(" · ")} · ${c.months.sort((a,b)=>a-b).join(", ")}월</dd></dl><p class="note">${esc(c.note)}</p><div class="links"><a href="https://map.kakao.com/?q=${encodeURIComponent(c.park.replace(/\(.*\)/,""))}" target="_blank" rel="noopener">지도에서 보기</a>${c.done?`<a href="/trail/#${c.done}">능선 위의 계절 기록</a>`:""}</div></article>`).join(""):'<p class="empty">조건에 맞는 코스가 없어요.</p>';
};
document.addEventListener("click",e=>{const b=e.target.closest(".chip");if(!b)return;if(b.dataset.g)fg=b.dataset.g;else if(b.dataset.s)fs=b.dataset.s;else if("d" in b.dataset)hideDone=!hideDone;draw()});
draw();
{const done=LOG.filter(r=>r.km),km=done.reduce((a,r)=>a+r.km,0),up=LOG.reduce((a,r)=>a+(r.up||0),0),mons=new Set(LOG.map(r=>r.d.slice(0,7))).size;
$("#sum").innerHTML=`<div><b>${LOG.length}</b><small>번 걸음</small></div><div><b>${km.toFixed(1)}</b><small>km</small></div><div><b>${up.toLocaleString()}</b><small>m 오름</small></div><div><b>${mons}</b><small>개월</small></div>`;
const W=["일","월","화","수","목","금","토"],R=[...LOG].sort((a,b)=>b.d.localeCompare(a.d));let all=false;
const drawLog=()=>{let html="",lm="";(all?R:R.slice(0,6)).forEach(r=>{const dt=new Date(r.d+"T00:00:00"),m=r.d.slice(0,7);if(m!==lm){lm=m;html+=`<div class="lm">${dt.getFullYear()}. ${dt.getMonth()+1}</div>`}
html+=`<div class="lr"><div class="d">${dt.getMonth()+1}.${String(dt.getDate()).padStart(2,"0")}<small>${W[dt.getDay()]}요일</small></div><div class="p">${esc(r.place)}<em>${esc(r.kind)}</em></div><div class="m">${r.km?r.km+"km":""}${r.t?" · "+r.t:""}${r.up?" · ↑"+r.up+"m":""}${r.trail?`<a href="/trail/#${r.trail}">기록</a>`:""}</div></div>`});
$("#log").innerHTML=html+(R.length>6?`<button class="more" id="more">${all?"접기":"전체 "+R.length+"회 보기"}</button>`:"");const b=$("#more");if(b)b.onclick=()=>{all=!all;drawLog()}};drawLog();}
$("#cal").innerHTML=Array.from({length:12},(_,i)=>{const m=i+1,srt=(x,y)=>x.months.length-y.months.length||(x.done?1:0)-(y.done?1:0),pool=C.filter(c=>c.months.includes(m)).sort(srt),a=[];["gangwon","metro","near"].forEach(g=>{const c=pool.find(c=>c.g===g);if(c)a.push(c)});pool.forEach(c=>{if(a.length<4&&!a.includes(c))a.push(c)});return `<div class="mo${m===M?" now":""}"><b>${m}월</b>${a.map(c=>`<span>${esc(c.name.split(/[ –]/)[0])}</span>`).join("")}</div>`}).join("");
</script></body></html>"""
inner = inner.replace("__DATA__", json.dumps(C, ensure_ascii=False)).replace("__G__", json.dumps(G, ensure_ascii=False)).replace("__LV__", json.dumps(LV)).replace("__LOG__", json.dumps(LOG, ensure_ascii=False))

salt, iv, n = os.urandom(16), os.urandom(12), 600000
key = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=n).derive(pw.encode())
ct = AESGCM(key).encrypt(iv, inner.encode("utf-8"), None)
b = lambda x: base64.b64encode(x).decode()
data = json.dumps({"s": b(salt), "i": b(iv), "n": n, "c": b(ct)})

gate = r"""<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#F3F0E8"><title>Private</title>
<link href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=Cormorant+Garamond:wght@500&display=swap" rel="stylesheet">
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#E4DED2;color:#252420;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif;padding:20px}
.frame{width:min(360px,100%);border:1px solid #B59A6A;padding:5px;background:#FBF8F2}.box{border:1px solid #B59A6A;padding:34px 24px 26px;text-align:center}
.eye{font-family:"Cormorant Garamond",serif;font-size:12.5px;letter-spacing:.24em;color:#8a7a62}h1{font-family:"Gowun Batang",serif;font-weight:400;font-size:27px;margin:8px 0 18px;color:#514338}
p{margin:0 0 14px;color:#6B6156;font-size:14.5px}input[type=password]{width:100%;font-size:22px;letter-spacing:.3em;text-align:center;padding:12px;border:1px solid #dccdb5;background:#fff;color:#252420;outline:none}
input:focus{border-color:#B59A6A}button{margin-top:12px;width:100%;min-height:50px;border:0;background:#514338;color:#FBF8F2;font-size:16px;cursor:pointer}
label{display:flex;gap:8px;justify-content:center;align-items:center;margin-top:14px;font-size:13.5px;color:#6B6156}#msg{min-height:22px;margin-top:10px;font-size:14px;color:#a2413a}</style></head>
<body><form class="frame" id="f" autocomplete="off"><div class="box"><div class="eye">ATELIER KANEIKO · PRIVATE</div><h1>나의 코스 지도</h1>
<p>비밀번호를 넣어 주세요</p><input id="pw" type="password" maxlength="40" aria-label="비밀번호" autofocus><button id="go">열기</button>
<label><input type="checkbox" id="keep" checked> 이 기기에서 기억하기</label><div id="msg" aria-live="polite"></div></div></form>
<script id="data" type="application/json">__ENC__</script>
<script>{const D=JSON.parse(document.getElementById('data').textContent),K='ak-courses-key';
const u=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));const imp=r=>crypto.subtle.importKey('raw',r,'AES-GCM',true,['decrypt']);
const show=async k=>{const p=await crypto.subtle.decrypt({name:'AES-GCM',iv:u(D.i)},k,u(D.c));document.open();document.write(new TextDecoder().decode(p));document.close()};
(async()=>{try{const r=localStorage.getItem(K);if(r)await show(await imp(u(r)))}catch(e){try{localStorage.removeItem(K)}catch(_){}}})();
document.getElementById('f').addEventListener('submit',async e=>{e.preventDefault();const m=document.getElementById('msg'),b=document.getElementById('go');m.textContent='';b.disabled=true;b.textContent='여는 중…';
try{const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(document.getElementById('pw').value),'PBKDF2',false,['deriveKey']);
const k=await crypto.subtle.deriveKey({name:'PBKDF2',salt:u(D.s),iterations:D.n,hash:'SHA-256'},base,{name:'AES-GCM',length:256},true,['decrypt']);
if(document.getElementById('keep').checked){try{const raw=new Uint8Array(await crypto.subtle.exportKey('raw',k));localStorage.setItem(K,btoa(String.fromCharCode(...raw)))}catch(_){}}
await show(k)}catch(err){m.textContent='비밀번호가 맞지 않아요';b.disabled=false;b.textContent='열기';document.getElementById('pw').select()}});}</script></body></html>"""
out = "my/courses/index.html"
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, "w", encoding="utf-8").write(gate.replace("__ENC__", data))
open("/home/claude/private/courses-plain.html", "w", encoding="utf-8").write(inner)
print("ok", out, len(C))
