#!/usr/bin/env python3
"""검색용 페이지 만들기 — ATELIER KANEIKO

data/*.json 을 읽어 작품·글·곡·방마다 검색 로봇이 읽을 수 있는 페이지
(/photo/작품id/index.html 등)와 sitemap.xml, robots.txt 를 만듭니다.
방문객이 그 주소로 들어오면 평소와 같은 화면(#/photo/작품id)이 열립니다.

작품이나 글을 추가·수정한 뒤에는 저장소 맨 위에서 한 번 실행하세요:
    python3 tools/build_seo.py
"""
import html
import json
import os
import re
import shutil
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://atelierkaneiko.com"
OUT_DIRS = ["photo", "literature", "music", "exhibition", "cinema", "journey", "about", "traces"]


def load(name):
    with open(os.path.join(ROOT, "data", name + ".json"), encoding="utf-8") as f:
        return json.load(f)


def esc(s):
    return html.escape(str(s or ""), quote=True)


def short(s, n=150):
    s = re.sub(r"\s+", " ", str(s or "")).strip()
    return s if len(s) <= n else s[: n - 1].rstrip() + "…"


def nice_date(d):
    m = re.match(r"(\d{4})-(\d{2})-(\d{2})", str(d or ""))
    return f"{m.group(1)}. {int(m.group(2))}. {int(m.group(3))}" if m else str(d or "")


def build_rss():
    """새 글·산행 기록·노래를 모아 rss.xml 을 만듭니다 (네이버 서치어드바이저 RSS 제출용)."""
    from email.utils import format_datetime
    from datetime import datetime, timezone, timedelta
    KST = timezone(timedelta(hours=9))
    def pd(d):
        nums = re.findall(r"\d+", str(d or ""))
        if len(nums) < 3:
            return None
        return datetime(int(nums[0]), int(nums[1]), int(nums[2]), 9, 0, tzinfo=KST)
    items = []
    for w in load("writings"):
        img = w.get("photo") and f'<img src="{SITE}/photos/{w["photo"]}.jpg" alt="{esc(w["title"])}"><br>' or ""
        items.append((pd(w.get("date")), f"「{w['title']}」 · {w.get('place','')}", f"{SITE}/literature/{w['id']}/", img + esc(w.get("text")).replace(chr(10), "<br>"), True))
    for w in load("walks"):
        img = w.get("photo") and f'<img src="{SITE}/photos/{w["photo"]}.jpg" alt="{esc(w["title"])}"><br>' or ""
        facts = " · ".join(x for x in [w.get("course"), w.get("km") and f"{w['km']}km", w.get("time"), w.get("up") and f"오름 {w['up']}m"] if x)
        items.append((pd(w.get("date")), f"[산행 기록] {w['title']}", f"{SITE}/trail/#{w['id']}", img + esc(w.get("lede") or "") + "<br>" + esc(facts), True))
    for t in load("music")["tracks"]:
        if t.get("date"):
            img = t.get("cover") and f'<img src="{SITE}/photos/{t["cover"]}.jpg" alt="{esc(t["title"])}"><br>' or ""
            items.append((pd(t.get("date")), f"[노래] 「{t['title']}」", f"{SITE}/music/{t['id']}/", img + esc(t.get("intro") or "") + "<br><br>" + esc(t.get("lyrics") or "").replace(chr(10), "<br>"), True))
    items = sorted([i for i in items if i[0]], key=lambda i: i[0], reverse=True)[:40]
    out = ['<?xml version="1.0" encoding="UTF-8"?>', '<rss version="2.0"><channel>',
           '<title>ATELIER KANEIKO · 걷고, 머물고, 쓰다</title>', f'<link>{SITE}/</link>',
           '<description>Kan Eiko의 디지털 전시관 — 산행 기록, 시와 산문, 노래</description>', '<language>ko</language>']
    for d, title, link, desc, _ in items:
        out.append(f"<item><title>{esc(title)}</title><link>{esc(link)}</link><guid>{esc(link)}</guid>"
                   f"<pubDate>{format_datetime(d)}</pubDate><description><![CDATA[{desc}]]></description></item>")
    out.append("</channel></rss>")
    with open(os.path.join(ROOT, "rss.xml"), "w", encoding="utf-8") as f:
        f.write("\n".join(out) + "\n")
    return len(items)


def main():
    template = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    site, photos, writings, music, films, exhibitions = (
        load("site"), load("photos"), load("writings"), load("music"), load("films"), load("exhibitions"))
    author = site.get("author", "Kan Eiko")
    default_img = SITE + "/brand/og-winter.jpg"

    pages = []  # (path, title, description, image, body_html)

    def add(path, title, desc, img=None, body=""):
        pages.append((path, title, desc, img or default_img, body))

    # 방(room) 페이지
    add("exhibition", "전시 · ATELIER KANEIKO", "Kan Eiko의 계절 기획전. 걷다가 멈춘 자리에서 찍은 사진과 그 앞에서 떠오른 문장들.")
    add("photo", "사진 아카이브 · ATELIER KANEIKO", "눈 덮인 능선과 숲, 노을과 바다. 산과 둘레길, 바다를 걸으며 찍은 사진 작품과 작가 노트.")
    add("literature", "시와 산문 · ATELIER KANEIKO", "걷다가 멈춘 자리에서 쓴 Kan Eiko의 시와 산문.")
    add("music", "음악 전시실 · ATELIER KANEIKO", "Kan Eiko가 가사를 쓰고 AI 보컬이 부른 노래. 겨울 타이틀곡 「선자령의 하얀 기록」.")
    add("story", "전시관 이야기 · ATELIER KANEIKO", "아뜰리에 칸에이코는 일상 너머에서 발견한 풍경과 생각, 감정을 사진과 글, 음악으로 기록하는 독립 디지털 전시관입니다.")
    add("about", "작가의 방 · ATELIER KANEIKO", f"{author} — 직장인. 여행자. 기록자. 걷다가 멈춘 자리에서 만난 순간을 사진과 글, 노래로 남깁니다.")
    add("traces", "머문 흔적 · ATELIER KANEIKO", "어떤 풍경 앞에서 잠시 멈추셨나요? 마음에 남은 순간을 한 줄 남겨 주세요.")

    # 전시
    for e in exhibitions:
        cov = (e.get("cover") or {}).get("photo")
        cp = next((p for p in photos["photos"] if p["id"] == cov), None)
        add(f"exhibition/{e['id']}", f"{e.get('label', '')} 「{e.get('title', '')}」 · ATELIER KANEIKO",
            short(e.get("intro") or e.get("subtitle")), cp and f"{SITE}/photos/{cp['file']}.jpg",
            f"<h1>{esc(e.get('title'))}</h1><p>{esc(e.get('period'))}</p><p>{esc(e.get('intro'))}</p>")

    # 사진 작품
    for p in photos["photos"]:
        place, d = p.get("place", ""), nice_date(p.get("date"))
        desc = " · ".join(x for x in [place, d] if x)
        if p.get("note"):
            desc += " — " + p["note"]
        img = f"{SITE}/photos/{p['file']}.jpg"
        add(f"photo/{p['id']}", f"{p['title']} · {place} · {author}", short(desc), img,
            f"<h1>{esc(p['title'])}</h1><p>{esc(p.get('en'))}</p><p>{esc(place)} · {esc(d)}</p>"
            f"<img src=\"/photos/{esc(p['file'])}.jpg\" alt=\"{esc(p['title'])} — {esc(place)}\"><p>{esc(p.get('note'))}</p>")

    # 시와 산문
    for w in writings:
        pp = next((p for p in photos["photos"] if p["file"] == w.get("photo") or p["id"] == w.get("photo")), None)
        img = pp and f"{SITE}/photos/{pp['file']}.jpg" or (w.get("photo") and f"{SITE}/photos/{w['photo']}.jpg")
        add(f"literature/{w['id']}", f"「{w['title']}」 · {w.get('place', '')} · {author}",
            short(w.get("text")), img,
            f"<h1>{esc(w['title'])}</h1><p>{esc(w.get('place'))} · {esc(w.get('date'))}</p>"
            f"<p>{esc(w.get('text')).replace(chr(10), '<br>')}</p>")

    # 노래
    for t in music["tracks"]:
        add(f"music/{t['id']}", f"「{t['title']}」 · {author} · SEASON RECORDS",
            short(t.get("intro") or t.get("lyrics")), t.get("cover") and f"{SITE}/photos/{t['cover']}.jpg",
            f"<h1>{esc(t['title'])}</h1><p>{esc(t.get('intro'))}</p><p>{esc(t.get('lyrics')).replace(chr(10), '<br>')}</p>")

    # 뮤직비디오 (상영 중인 것만)
    for f in films["films"]:
        if f.get("status") in ("planned", "hidden"):
            continue
        add(f"cinema/{f['id']}", f"「{f['title']}」 {f.get('kind', '')} · {author}",
            short(f.get("note")), f.get("poster") and f"{SITE}/photos/{f['poster']}.jpg",
            f"<h1>{esc(f['title'])}</h1><p>{esc(f.get('note'))}</p>")

    # 이전에 만든 검색용 페이지 지우기 (index.html 만, 다른 파일은 건드리지 않음)
    for d in OUT_DIRS:
        base = os.path.join(ROOT, d)
        if not os.path.isdir(base):
            continue
        for dirpath, _, files in os.walk(base):
            if "index.html" in files:
                os.remove(os.path.join(dirpath, "index.html"))
        for dirpath, dirs, files in sorted(os.walk(base, topdown=False), reverse=False):
            if not os.listdir(dirpath) and dirpath != base:
                os.rmdir(dirpath)
        if not os.listdir(base):
            os.rmdir(base)

    for path, title, desc, img, body in pages:
        url = f"{SITE}/{path}/"
        page = template
        page = re.sub(r"<title>.*?</title>", f"<title>{esc(title)}</title>", page, count=1)
        page = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{esc(desc)}">', page, count=1)
        page = re.sub(r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{url}">', page, count=1)
        page = re.sub(r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{url}">', page, count=1)
        page = re.sub(r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{esc(title)}">', page, count=1)
        page = re.sub(r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{esc(desc)}">', page, count=1)
        page = re.sub(r'<meta property="og:image" content="[^"]*">', f'<meta property="og:image" content="{img}">', page, count=1)
        if img != default_img:  # 크기 정보는 정사각형 로고에만 맞으므로 다른 사진이면 뺍니다
            page = re.sub(r'\n<meta property="og:image:(width|height)" content="\d+">', "", page)
        if body:
            page = re.sub(r'(<main id="view"[^>]*>).*?(</main>)',
                          lambda m: m.group(1) + f'<section class="band"><div class="wrap"><article>{body}</article></div></section>' + m.group(2),
                          page, count=1, flags=re.S)
        out = os.path.join(ROOT, path, "index.html")
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(out, "w", encoding="utf-8") as f:
            f.write(page)

    today = date.today().isoformat()
    urls = [f"{SITE}/", f"{SITE}/trail/"] + [f"{SITE}/{p[0]}/" for p in pages]
    # 웹툰 회차 페이지 (webtoon/작품id/회차/index.html 은 직접 만든 페이지라 지우거나 새로 만들지 않음)
    if load("site").get("webtoons"):
        urls.append(f"{SITE}/webtoon/")
    for t in load("site").get("webtoons", []):
        urls += [SITE + e["href"] for e in t.get("episodes", []) if e.get("href", "").startswith("/")]
    with open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')
        for u in urls:
            f.write(f"  <url><loc>{u}</loc><lastmod>{today}</lastmod></url>\n")
        f.write("</urlset>\n")
    with open(os.path.join(ROOT, "robots.txt"), "w", encoding="utf-8") as f:
        f.write(f"User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /moved.html\n\nSitemap: {SITE}/sitemap.xml\n")
    n = build_rss()
    print(f"검색용 페이지 {len(pages)}개, sitemap 주소 {len(urls)}개, RSS 글 {n}개를 만들었습니다.")


if __name__ == "__main__":
    main()
