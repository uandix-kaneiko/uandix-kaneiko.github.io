# 운영 안내서 — ATELIER KANEIKO · 걷고, 머물고, 쓰다.

홈페이지의 작품과 전시 정보는 모두 `data` 폴더에 들어 있습니다.
화면(디자인)은 손대지 않고 이 파일들만 고치면, 작품 수·전시 정보·연결 링크가 자동으로 바뀝니다.

| 파일 | 담긴 내용 |
|---|---|
| `data/site.json` | 이름, 지금 전시, 주제곡, 작가 소개, 시집 |
| `data/exhibitions.json` | 계절 기획전 (지금 전시·지난 전시·다음 전시) |
| `data/photos.json` | 사진 작품 (사진 전시실) |
| `data/writings.json` | 시와 산문 (문학 전시실) |
| `data/music.json` | 곡과 재생목록 (음악 전시실) |
| `data/films.json` | 영상 작품 (영상 전시실) |
| `data/walks.json` | 산행 기록 (산행 블로그 글과 연결) |
| `data/travel.json` | 여행 페이지 |

파일 넣는 곳
- 사진: `photos/이름.jpg` (긴 변 1600px 정도), 목록용 작은 사진: `photos/thumb/이름.jpg` (긴 변 640px)
- 음악: `music/tracks/이름.mp3`
- 영상: `videos/이름.mp4` (720p, 50MB 이하 권장)

> 가장 쉬운 방법: 사진·글·음악·영상을 Claude에게 보내면 크기 조정, 얼굴 확인, 데이터 정리까지 해서 올려 드립니다.
> 직접 고칠 때는 GitHub에서 파일을 열고 연필(편집) 버튼을 누릅니다.

## 직접 고칠 때 꼭 지킬 것
- 글자는 큰따옴표 `" "` 안에 씁니다.
- 항목 사이에는 쉼표 `,` 를 넣고, 마지막 항목 뒤에는 넣지 않습니다.
- 줄바꿈은 `\n`, 빈 줄은 `\n\n` 으로 씁니다.
- 사진 이름은 `.jpg` 를 빼고 씁니다. (예: `photos/m08-tidal-flat.jpg` → `"m08-tidal-flat"`)
- `id` 는 영문 소문자와 하이픈으로 된 짧은 이름입니다. 작품 주소가 되므로 한 번 정하면 바꾸지 않습니다.

## 작품 주소 (공유용 고유 URL)
| 화면 | 주소 |
|---|---|
| 메인 전시실 | `https://atelierkaneiko.com/` |
| 계절 기획전 | `#/exhibition`, `#/exhibition/2026-spring` |
| 사진 한 점 (전체 화면) | `#/photo/sanjeong-evening` |
| 글 한 편 | `#/literature/chamseongdan` |
| 곡 하나 | `#/music/later-missing-today` |
| 영상 하나 | `#/cinema/seonun-maple-road` |
| 여정 · 작가의 방 · 지난 전시 | `#/journey`, `#/about`, `#/archive` |

예전 주소(`#exhibition`, `#w-새벽`, `#m-곡` 등)도 새 주소로 자동 연결됩니다.

## 사진 작품 추가 (`data/photos.json`)
```json
{
  "id": "first-snow-ridge",
  "file": "ss03-snow-ridge",
  "title": "첫눈의 능선",
  "en": "First Snow on the Ridge",
  "date": "2026-12-06",
  "place": "선자령",
  "cat": "forest",
  "note": "작가 노트 한두 줄",
  "writing": "first-snow",
  "walk": "seonjaryeong",
  "song": "first-snow-song",
  "ratio": "1600/1200"
}
```
- `cat`: `sunset` 일출·일몰, `forest` 숲, `sea` 바다, `maple` 단풍, `city` 도시, `travel` 여행 (새 분류는 맨 위 `categories` 에 추가)
- `writing`, `walk`, `song`, `film`: 이어질 글·산행·곡·영상의 id. 없으면 빼도 됩니다.
- `ratio`: 사진의 가로/세로 픽셀. 세로 사진은 사진 전시실에서 자동으로 좁고 길게 걸립니다.
- `"draftTitle": true` 가 붙은 작품은 제목이 임시(가제)입니다. 제목을 정하고 이 줄을 지우면 '가제' 표시가 사라집니다.
- 다른 사람 얼굴이 알아보이는 사진은 올리지 않습니다.

## 시와 산문 추가 (`data/writings.json`)
```json
{
  "id": "first-snow",
  "title": "첫눈",
  "place": "선자령",
  "date": "2026. 12. 6",
  "season": "2026-winter",
  "photo": "ss03-snow-ridge",
  "walk": "seonjaryeong",
  "text": "눈이 먼저 와서\n길을 지우고 있었다"
}
```
- 글은 전시 화면에서 함께 걸린 사진의 부(예: 제4부) 바로 뒤에 걸립니다. 사진이 작품 목록에 없으면 `"part": "부id"` 를 적습니다.
- 지금 있는 다섯 편은 `"sample": true` 가 붙은 자리 표시용 글입니다. 직접 쓰신 글로 바꾸고 이 줄을 지우면 '샘플 글' 표시가 사라집니다.

## 곡 추가 (`data/music.json`)
1. 음악 파일을 `music/tracks/곡이름.mp3` 로 올립니다.
2. `tracks` 에 한 곡을 추가합니다.
```json
{
  "id": "first-snow-song",
  "title": "첫눈의 길",
  "file": "music/tracks/first-snow-song.mp3",
  "duration": 210,
  "date": "2026. 12. 10",
  "season": "2026-winter",
  "cover": "ss03-snow-ridge",
  "intro": "제작 배경",
  "note": "작가 노트",
  "lyrics": "가사 첫 줄\n가사 둘째 줄",
  "related": { "exhibition": "2026-winter", "writing": "first-snow", "walk": "seonjaryeong" }
}
```
3. `playlists` 에서 그 계절의 `tracks` 목록에 id 를 넣습니다.
- 주제곡을 바꾸려면 `data/site.json` 의 `themeSong` 을 그 곡의 id 로 바꿉니다.
- `cover` 는 앨범 표지로 쓸 사진 이름입니다. `lyrics` 가 비어 있으면 "가사가 아직 등록되지 않았어요."가 보입니다.

## 영상 추가 (`data/films.json`)
```json
{
  "id": "first-snow-film",
  "title": "첫눈의 길",
  "en": "Path of First Snow",
  "kind": "산행 영상",
  "date": "2026-12-06",
  "place": "선자령",
  "file": "videos/first-snow-film.mp4",
  "poster": "ss03-snow-ridge",
  "duration": 90,
  "orient": "landscape",
  "note": "한 줄 소개",
  "walk": "seonjaryeong",
  "photo": "first-snow-ridge"
}
```
- `poster`: 영화 포스터처럼 보일 사진 이름 (photos 폴더)
- `orient`: 가로 영상은 `landscape`, 세로 영상은 `portrait`
- 아직 만들지 않은 작품은 `"status": "planned"` 로 두면 '제작 예정' 포스터로 보입니다.
- 영상을 재생하면 배경음악이 잠시 멈추고, 영상을 멈추면 다시 이어집니다.

## 새 계절 전시 열기 (`data/exhibitions.json`)
1. 다음 전시 항목의 `status` 를 `"current"` 로, 지금 전시는 `"archived"` 로 바꿉니다.
2. `data/site.json` 의 `currentExhibition` 을 새 전시 id 로 바꿉니다.
3. 새 전시의 `works`(사진 작품 id), `writings`, `films`, `walks`, `song`, `cover` 를 채웁니다.
- `cover` 는 첫 화면 맨 위의 큰 사진(지난 전시 표지로도 씀), `featured` 는 첫 화면 「대표 작품」에 걸 사진 id 입니다.
- 첫 화면의 부별 사진은 `data/photos.json` 의 `parts` 에 적은 `face`(사진 id)입니다. 없으면 그 부의 첫 사진이 걸립니다.
- `colors.wall` 은 Warm 조명에서 첫 화면 벽의 색입니다.
- 끝난 전시는 '지난 전시'에 계속 보관되어 언제든 다시 볼 수 있습니다.

## 조명
- 화면 오른쪽 위 **조명**에서 Warm(따뜻한 문학의 방, 기본) · White(현대 미술관) · Dark(영화와 음악 감상)를 고릅니다.
- 고른 조명은 다음 방문에도 그대로 유지됩니다. 색은 `css/site.css` 맨 위 변수에서 바꿀 수 있습니다.

## 백업
- 개편 전 홈페이지는 GitHub의 `backup/before-atelier` 브랜치에 그대로 보관되어 있습니다.
- 모든 변경은 GitHub 커밋 기록에 남아 언제든 이전 상태로 되돌릴 수 있습니다.

## 한 사이트로 합친 페이지 (2026-11-30)
- 산행 블로그 「능선 위의 계절」 → `trail/` 폴더 · https://atelierkaneiko.com/trail/
- 나가사키·사가·속초 여행 페이지는 2026-12-01 공개 사이트에서 내렸습니다. (`/nagasaki/` 는 홈으로 이동) 나가사키 사진과 「머문 도시」 전시도 함께 내렸습니다.
- 같은 사이트 안이라 홈페이지와 블로그를 오가도 음악이 끊기지 않고 이어집니다.
- 이제 블로그 수정은 이 저장소의 해당 폴더에서 합니다. 옛 저장소(trail-blog, nagasaki)는 이사 안내만 남아 있습니다.

## 가족 여행 페이지 (2026-12-21)
- 주소: https://atelierkaneiko.com/family/yufuin/ — 전시관 메뉴·사이트맵에는 넣지 않은 가족 전용 페이지입니다.
- 내용은 가족 비밀번호로 암호화(PBKDF2-SHA256 60만 회 + AES-256-GCM)되어 저장소에는 암호문만 있습니다. 비밀번호는 저장소에 적지 않습니다.
- 수정할 때는 원본을 고친 뒤 같은 방식으로 다시 암호화해서 `family/yufuin/index.html` 을 바꿉니다.
- 결제 금액은 이 페이지에 넣지 않습니다.
- 방명록(글·사진): `worker/index.js` 의 `/api/family/<여행>/...` 가 처리하고, 방명록 「머문 흔적」과 같은 Durable Object(SQLite)에 `fam_posts`·`fam_photos` 표로 저장합니다. 사진은 화면용(긴 쪽 1280px)으로 줄여서 올라갑니다.
- 방명록 열쇠: Cloudflare → Workers & Pages → kaneiko → Settings → Variables and Secrets 의 `FAMILY_KEY`(Secret, 가족 비밀번호와 같은 값). 저장소에는 넣지 않습니다. 10분에 10번 틀리면 잠시 막힙니다.

## 방명록 「머문 흔적」 (2026-12-01)
- 주소: https://atelierkaneiko.com/#/traces · 관리: https://atelierkaneiko.com/#/traces/admin
- 남긴 글은 바로 공개되지 않고, 관리 화면에서 「승인」한 글만 벽에 걸립니다.
- 저장: Cloudflare Durable Object(SQLite). 코드는 `worker/index.js`, 설정은 `wrangler.jsonc`.
- 관리 키: Cloudflare → Workers & Pages → kaneiko → Settings → Variables and Secrets 의 `ADMIN_KEY`(Secret). 저장소에는 넣지 않습니다.
- 막는 장치: 이메일 받지 않음, 이름 20자·글 200자, 링크 금지, 같은 곳에서 10분에 3개까지, 자동 등록 함정 칸.

## 검색용 페이지 (2026-12-01)
- 작품·글·곡·뮤직비디오마다 `/photo/작품id/` 같은 검색용 주소가 있습니다. 방문객이 들어오면 평소 화면(#/photo/작품id)으로 열립니다.
- **작품이나 글을 추가·수정하면** 저장소 맨 위에서 `python3 tools/build_seo.py` 를 한 번 실행해 페이지와 sitemap.xml 을 새로 만드세요.
- 메뉴 정리: 영상 전시실은 음악 전시실 안 「뮤직비디오」로 합쳤고(#/cinema 는 음악실로 이동), 지난 전시는 끝난 전시가 생기면 메뉴에 자동으로 나타납니다.

## 방문 수 (2026-12-01)
- 관리 화면(#/traces/admin) 맨 위 「방문 · 작가 기기 제외」에 오늘·최근 7일·지금까지 방문자와 많이 들른 방·작품이 나옵니다.
- 기기마다 임의 번호만 쓰고(이름·쿠키·IP 저장 없음), 하루 여러 번 들어와도 한 사람으로 셉니다. 검색 로봇은 세지 않습니다.
- 관리 키를 넣은 기기·브라우저는 작가 기기로 기억되어 세지 않습니다. 새 기기·브라우저는 관리 화면을 한 번 열어 키를 넣으면 됩니다.
- 「사진과 글, 실제로 본 사람」(2026-12-28): 작품마다 연 사람·읽은(본) 사람·보통 머문 시간이 나옵니다. 읽음은 한 번에 10초 이상 머물고 글 끝까지, 봄은 크게 열어 5초 이상입니다. 기준은 `worker/index.js` 의 `READ_SEC`·`LOOK_SEC` 이고, 바꾸면 지난 기록에도 적용됩니다(관리 화면 안내 문구도 함께 고치세요).
- 코드: `js/visit.js`(보내기), `worker/index.js`(/api/visit, /api/read, /api/stats).

## 웹툰 (2026-12-19)
- 웹툰관: https://atelierkaneiko.com/webtoon/ (`webtoon/index.html`). 작품 소개·세계·등장인물·회차 목록이 있고, 회차 목록은 `webtoons` 의 `episodes`·`next` 에서 자동으로 읽습니다. 인물·세계 그림은 `webtoon/assets/`.
- 문학 전시실 안 「웹툰」 칸에도 걸립니다. 목록은 `data/site.json` 의 `webtoons` 에 있습니다.
- 다음 화 예고는 `"next": { "no": 2, "title": "금지된 왕국", "status": "준비 중" }` 로 적고, 그 화를 올리면 `episodes` 로 옮깁니다.
- 3화 공개(2026. 12. 20)와 함께 맨 위 메뉴·바닥 메뉴·휴대폰 메뉴 바에 「웹툰」(/webtoon/)을 추가했습니다.
- 회차 페이지는 `webtoon/작품id/회차/` 폴더에 직접 만든 페이지(index.html + 그림 파일)입니다. 예: `webtoon/hanayeotdeon-dal/01/`
- 새 회차를 올릴 때: 폴더를 하나 더 만들고(`02/`), `webtoons` 의 `episodes` 에 한 줄 추가한 뒤 `python3 tools/build_seo.py` 를 실행합니다.
```json
{ "no": 2, "title": "금지된 왕국", "date": "2027. 1. 10", "href": "/webtoon/hanayeotdeon-dal/02/" }
```
- 공유 미리보기 그림은 각 회차 폴더의 `og.jpg`(1200×630), 목록 표지는 `thumb.jpg` 입니다.
- build_seo.py 는 webtoon 폴더를 지우거나 덮어쓰지 않고, 회차 주소만 sitemap 에 넣습니다.
