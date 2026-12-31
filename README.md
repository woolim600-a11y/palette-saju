# 별자리 운명서 — 사주팔자 · 자미두수 12궁 (정적 웹앱 MVP)

100% 클라이언트 사이드 운세 웹앱. 생년월일은 브라우저(기기) 안에서만 계산되고 서버로 전송·저장되지 않습니다. 서버비 $0 (GitHub Pages 정적 호스팅).

## 구성
- `index.html` — 홈(랜딩) · 몰입형 1문항 스텝 입력 · 결과 화면 · 궁 상세 시트
- `assets/css/style.css` — 딥 네이비 + 골드 성좌 테마 (모바일 390px 대응)
- `assets/js/vendor/iztro.min.js` — iztro v2.7.1 (자미두수 12궁·14주성·사화·대한·유년·유월, ko-KR)
- `assets/js/vendor/lunar.js` — lunar-javascript v1.8.3 (음양력 변환·사주팔자·십성·대운)
- `assets/js/data.js` — 해석 텍스트(12궁·14주성·일간 10종·2027 십성별 총평 등)
- `assets/js/engine.js` — 계산 엔진 래퍼 (`SajuEngine.compute(input)`)
- `assets/js/interp.js` — 계산 결과 → 화면 문장 (`MYUNGI_INTERP.buildAll(result)`)
- `assets/js/app.js` — 스텝 UI·결과 렌더·명반 시트·공유 복사

## 계산 방식
- **양력 ↔ 음력**: lunar-javascript. 윤달은 음력 월을 음수로 넘겨 처리하며, 그 해에 윤달이 없으면 입력 단계에서 안내합니다.
- **사주팔자**: lunar-javascript `EightChar` (절기 기준 월주). 시진은 12지시(자시 0~해시 22시 대표값)로 계산합니다. 시간을 모르면 시주를 비우고 오행·십성은 3기둥(6글자) 기준이며, 대운은 정오 기준 근사치입니다.
- **자미두수**: iztro `astro.bySolar(날짜, timeIndex, 성별, fixLeap=true, 'ko-KR')`. 음력 입력은 lunar-javascript로 양력 변환 후 동일 경로로 계산합니다.
- **십성**: 일간 기준으로 직접 계산하며(비견·겁재·식신·상관·편재·정재·편관·정관·편인·정인) lunar-javascript 결과와 일치를 확인했습니다.
- **2027 정미년**: 사주는 일간 대비 천간 丁의 십성, 자미두수는 `horoscope('2027-06-15')`의 유년 명궁·유년 사화와 `monthlyList(2027)`의 유월 흐름을 사용합니다.

## 유료 상품 링크 바꾸는 곳
`assets/js/app.js`의 `ctaHTML()` 함수 안에서 관리합니다.
- 현재 판매 중: 그로블 「별자리 운명서 2027 사주·자미두수 12궁 심화해석북」 7,900원 → `https://www.groble.im/products/s5VQ9R` (2026-12-31 교체, 기존 kvJaFx 화투패 메인 버튼은 제거)
- 준비 중 상품(한입사주 라이트 1,900원)은 `prod-soon` 블록입니다. 상품이 열리면 `prod-main`과 같은 링크 블록으로 교체하면 됩니다.

## 안내 문구
- 재미로 보는 운세·명리 참고 콘텐츠입니다.
- 입력한 생년월일은 기기 안에서만 계산되며 서버에 저장되지 않습니다.
- 가짜 결제 폼·허위 리뷰·허위 할인은 넣지 않았습니다.

## 화면 크기 미리보기 (검수용)
Pages에 함께 올라가는 `preview.html`은 앱을 지정한 크기의 iframe에 띄워 스크린샷을 찍는 검수용 하네스입니다.
예: `preview.html?w=390&h=844&auto=result&gender=F&date=1995.05.14&hour=6&theme=2027&scroll=%23sec-ziwei`

## 로컬 확인
`python3 -m http.server 8000` 후 브라우저에서 `http://localhost:8000/` 를 엽니다. (계산 라이브러리가 모두 로컬 번들이라 인터넷 없이도 계산됩니다. 웹폰트만 Google Fonts를 사용하며, 막혀도 시스템 서체로 표시됩니다.)
