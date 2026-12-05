// 12/11 문화적응 집단상담 — 강의 슬라이드 만들기
// 같은 내용(SLIDES)으로 강의슬라이드.pptx 와 미리보기용 _미리보기/preview.html 을 함께 만든다.
// 실행은 슬라이드만들기.py 가 한다 (장식 그림 → 이 파일 → 미리보기 그림).
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");

const W = 10, H = 5.625;            // 16:9 (inch)
const PX = 192;                     // 미리보기: 1 inch = 192px → 1920×1080
const EN = "Shantell Sans", KO = "Gowun Dodum";
const INK = "18181C", BLUE = "4632CD", SUB = "6A6680", LAV = "ECE5F6", LAV2 = "F5F1FB", PAPER = "FAF7F2", WHITE = "FFFFFF";
// 앱과 같은 4단계 색·이모지
const ST = {
  mar: { en: "Marginalization", ko: "주변화", emoji: "🍂", tc: "7B68C8", bg: "F0EDFB" },
  sep: { en: "Separation", ko: "분리", emoji: "🏠", tc: "E07B1F", bg: "FFF1E2" },
  ass: { en: "Assimilation", ko: "동화", emoji: "🦎", tc: "1E9E5A", bg: "E3F8EC" },
  int: { en: "Integration", ko: "통합", emoji: "🌈", tc: "2F7FE0", bg: "E6F1FF" },
};
const FIG = {   // 사람 그림 (가로/세로 비율)
  skate: ["assets/사람-스케이트.png", 104 / 208], cane: ["assets/사람-지팡이.png", 104 / 194],
  man: ["assets/사람-반바지.png", 76 / 214], dog: ["assets/사람-강아지.png", 132 / 200],
  stroller: ["assets/사람-유모차.png", 150 / 224], curly: ["assets/사람-곱슬머리.png", 78 / 214],
  woman: ["assets/사람-긴머리.png", 82 / 204],
};

// ---------- 요소 만들기 도우미 ----------
const P = (t, o = {}) => ({ t, f: EN, s: 16, c: INK, ...o });          // 영어 문단
const K = (t, o = {}) => ({ t, f: KO, s: 12, c: SUB, ...o });          // 한국어 문단
const text = (x, y, w, h, paras, o = {}) => ({ kind: "text", x, y, w, h, paras, align: "left", valign: "top", ...o });
const box = (x, y, w, h, o = {}) => ({ kind: "shape", shape: "roundRect", x, y, w, h, fill: LAV, line: null, r: 0.18, ...o });
const circle = (x, y, d, o = {}) => ({ kind: "shape", shape: "ellipse", x, y, w: d, h: d, fill: LAV, line: INK, lw: 1.5, ...o });
const img = (src, x, y, w, h) => ({ kind: "image", src, x, y, w, h });
const fig = (name, x, y, h, flip = false) => ({ kind: "image", src: FIG[name][0], x, y, w: h * FIG[name][1], h, flip });
const deco = (name) => img(`assets/${name}.png`, 0, 0, W, H);
const title = (en, ko, color = INK) => [
  text(0.6, 0.38, 8.8, 0.6, [P(en, { s: 28, b: true, c: color })]),
  text(0.6, 0.98, 8.8, 0.35, [K(ko, { s: 14 })]),
];
const bubble = (t, x, y, w, o = {}) => ({ ...box(x, y, w, 0.42, { fill: o.fill || WHITE, line: INK, lw: 1.5, r: 0.21 }),
  label: [P(t, { s: 14, b: true, f: o.ko ? KO : EN, align: "center" })] });

// ---------- 슬라이드 ----------
const SLIDES = [];
const add = (els, notes) => SLIDES.push({ els, notes });

// 1. 표지
add([
  deco("deco-title"),
  fig("skate", 0.75, 1.75, 1.45), fig("stroller", 8.2, 2.05, 1.6),
  bubble("Hello!", 0.35, 1.2, 1.0), bubble("안녕하세요", 8.35, 1.5, 1.3, { fill: LAV, ko: true }),
  text(1.5, 0.68, 7, 0.4, [{ runs: [P("HH community "), P("× ", { c: BLUE }), P("Maum Project")], s: 15, align: "center" }]),
  text(1.5, 1.08, 7, 1.6, [P("Cultural Adaptation", { s: 40, b: true, align: "center", sa: 0 }), P("Group Counseling", { s: 40, b: true, align: "center" })]),
  text(1.5, 2.78, 7, 0.4, [K("문화적응 집단상담", { s: 18, c: INK, align: "center" })]),
  text(1.5, 3.35, 7, 0.7, [P("Different paths, walking together", { s: 18, c: BLUE, b: true, align: "center" }),
    K("서로 다른 길에서 온 우리, 함께 걷는 시간", { s: 12, align: "center" })]),
  { ...box(3.4, 4.2, 3.2, 0.5, { r: 0.25 }), label: [{ runs: [P("Friday, Dec 11"), K("  ·  12월 11일 (금)", { s: 12 })], s: 15, align: "center" }] },
], "인사와 프로그램 소개. (약 1분)");

// 2. 구역: 프로그램 소개
const section = (no, en, ko, sub, figs) => add([
  deco("deco-section"), ...figs,
  text(1.0, 1.0, 6.8, 0.8, [P(no, { s: 54, b: true, c: BLUE })]),
  text(1.0, 1.8, 6.6, 2.6, [P(en, { s: 38, b: true, sa: 6 }), K(ko, { s: 18, c: INK, sa: 14 }),
    ...(sub ? [P(sub[0], { s: 16, b: true, c: BLUE, sa: 0 }), K(sub[1], { s: 12 })] : [])]),
], "");
section("01", "Program Introduction", "프로그램 소개", null, [fig("cane", 7.7, 1.9, 1.9)]);

// 3. 마음프로젝트
add([
  ...title("Maum Project", "마음프로젝트"),
  box(0.6, 1.55, 5.7, 3.35, { fill: LAV }),
  text(0.95, 1.85, 5.05, 2.9, [
    P("A professional psychological support team", { s: 22, b: true, sa: 10 }),
    P("Counseling psychology majors and their supervising professor", { s: 16, sa: 4 }),
    K("상담심리 전공자와 지도 교수로 이루어진 팀이에요.", { s: 13, sa: 14 }),
    P("Caring for hearts beyond cultures", { s: 17, b: true, c: BLUE, sa: 2 }),
    K("문화를 넘어 마음을 돌봅니다", { s: 13 }),
  ]),
  fig("woman", 6.95, 2.25, 1.75), fig("curly", 7.85, 2.2, 1.8), fig("man", 8.75, 2.15, 1.85),
  bubble("Salam", 6.75, 1.6, 0.95, { fill: LAV }),
], "마음프로젝트 팀 소개: 상담심리 전공자와 지도 교수로 이루어진 팀. (약 1분)");

// 4. 우리의 목표
const goal = (x, emoji, en, ko, den, dko) => [
  box(x, 1.55, 4.25, 2.35, { fill: LAV2, line: INK, lw: 1.25 }),
  circle(x + 0.35, 1.85, 0.75, { fill: LAV, line: null }),
  text(x + 0.35, 1.85, 0.75, 0.75, [P(emoji, { s: 26, align: "center" })], { valign: "middle" }),
  text(x + 1.25, 1.88, 2.85, 0.75, [P(en, { s: 20, b: true }), K(ko, { s: 13 })], { valign: "middle" }),
  text(x + 0.35, 2.8, 3.6, 1.0, [P(den, { s: 15, sa: 2 }), K(dko, { s: 12 })]),
];
add([
  ...title("Our Goal", "우리의 목표"),
  ...goal(0.6, "🌱", "Peace of mind", "마음의 안정", "Feeling safe and steady in a new place", "낯선 곳에서도 마음이 편안하고 단단하게"),
  ...goal(5.15, "🤝", "Cultural adaptation", "문화적응", "Living well with two cultures", "두 문화와 함께 잘 살아가기"),
  text(0.6, 4.2, 8.8, 0.8, [P("We support migrants and their families through short-term counseling.", { s: 16, b: true, c: BLUE, align: "center", sa: 2 }),
    K("단기 상담으로 이주민과 가족의 심리적 안정과 문화적응을 도와요.", { s: 12, align: "center" })]),
], "목표: 단기 상담으로 심리적 안정과 문화적응 지원. (약 1분)");

// 5. 오늘의 여정
const STOPS = [["Professor's Talk", "교수님 강의"], ["How-to Video", "사용 안내 영상"], ["Try the App", "앱 해 보기"], ["Sharing Together", "모두의 이야기 나누기"]];
const SX = [260, 727, 1193, 1660].map((p) => p / PX);
add([
  ...title("Today's Journey", "오늘의 여정"),
  deco("deco-journey"),
  ...STOPS.flatMap(([en, ko], i) => [
    circle(SX[i] - 0.26, 3.125 - 0.26, 0.52, { fill: LAV }),
    text(SX[i] - 0.26, 3.125 - 0.26, 0.52, 0.52, [P(String(i + 1), { s: 18, b: true, align: "center" })], { valign: "middle" }),
    text(SX[i] - 1.1, 3.6, 2.2, 0.8, [P(en, { s: 16, b: true, align: "center" }), K(ko, { s: 12, align: "center" })]),
  ]),
  fig("dog", 0.55, 1.45, 1.25), bubble("Xin chào", 7.6, 1.5, 1.25),
], "오늘 순서 안내: 강의 → 사용 안내 영상 → 앱 해 보기 → 함께 나누기. (30초)");

// 6. 구역: 문화적응 이해하기
section("02", "Understanding Cultural Adaptation", "문화적응 이해하기", null, [fig("skate", 7.8, 1.85, 1.9)]);

// 7. 4가지 마음 상태 (2×2)
const cell = (s, x, y, home, korea) => [
  box(x, y, 2.2, 1.62, { fill: ST[s].bg, line: ST[s].tc, lw: 1.5 }),
  text(x + 0.18, y + 0.1, 1.9, 1.45, [
    P(ST[s].emoji, { s: 18, sa: 0 }),
    P(ST[s].en, { s: 14, b: true, c: ST[s].tc, sa: 0 }),
    K(ST[s].ko, { s: 12, c: INK, sa: 4 }),
    P(`Home ${home} · Korea ${korea}`, { s: 11, c: SUB }),
    K(`고향 ${home} · 한국 ${korea}`, { s: 10 }),
  ]),
];
add([
  ...title("Our Attitude Toward Culture", "문화에 반응하는 우리들의 자세"),
  text(0.6, 1.6, 4.0, 3.5, [
    P("When we adapt to a new culture, we go through 4 states of mind.", { s: 18, b: true, sa: 4 }),
    K("낯선 문화에 적응하는 과정에는 4가지 마음 상태가 있어요.", { s: 13, sa: 16 }),
    P("Two questions:", { s: 14, b: true, c: BLUE, sa: 4 }),
    P("① Do I keep my home culture?", { s: 14, sa: 0 }),
    K("고향 문화를 지키고 있나요?", { s: 11, sa: 6 }),
    P("② Do I connect with people in Korea?", { s: 14, sa: 0 }),
    K("한국 사람들과 관계를 맺고 있나요?", { s: 11 }),
  ]),
  ...cell("sep", 4.95, 1.5, "✓", "✗"), ...cell("int", 7.25, 1.5, "✓", "✓"),
  ...cell("mar", 4.95, 3.27, "✗", "✗"), ...cell("ass", 7.25, 3.27, "✗", "✓"),
], "베리(Berry)의 문화적응 모델. 두 가지 질문(고향 문화 지키기 / 한국 사람들과 관계 맺기)으로 4가지 마음 상태가 나뉜다. (약 2분)");

// 8~11. 상태 하나씩
const state = (no, s, home, korea, heart, quote, desc, figName) => add([
  ...title(`${no}  ${ST[s].en}`, `상태 ${no} · ${ST[s].ko}`, ST[s].tc),
  circle(0.75, 1.55, 1.85, { fill: ST[s].bg, line: ST[s].tc, lw: 2 }),
  text(0.75, 1.55, 1.85, 1.85, [P(ST[s].emoji, { s: 60, align: "center" })], { valign: "middle" }),
  text(0.55, 3.6, 2.25, 0.6, [P(`Home ${home} · Korea ${korea}`, { s: 12, c: SUB, align: "center" }), K(`고향 ${home} · 한국 ${korea}`, { s: 10, align: "center" })]),
  text(3.1, 1.45, 5.6, 0.85, [P(heart[0], { s: 26, b: true }), K(heart[1], { s: 14 })]),
  box(3.1, 2.4, 5.6, 1.2, { fill: ST[s].bg }),
  text(3.35, 2.4, 5.1, 1.2, [P(quote[0], { s: 19, b: true, c: ST[s].tc, sa: 2 }), K(quote[1], { s: 13, c: INK })], { valign: "middle" }),
  text(3.1, 3.85, 4.9, 1.2, [P(desc[0], { s: 16, sa: 2 }), K(desc[1], { s: 12 })]),
  fig(figName, 8.55, 3.45, 1.7),
], "");
state(1, "mar", "✗", "✗", ["Lost Mind", "길을 잃은 마음"], ["“Where am I? Who am I?”", "“여기는 어디지? 나는 누구지?”"],
  ["Everything feels strange and tiring. I want to hide.", "모든 것이 낯설고 지쳐서 숨고 싶은 상태"], "cane");
state(2, "sep", "✓", "✗", ["Homesick Heart", "고향이 그리운 마음"], ["“I hate Korea! I only want to meet my friends from home.”", "“한국 싫어! 고향 친구들만 만나고 싶어.”"],
  ["I only look for what is familiar.", "익숙한 것만 찾게 되는 상태"], "curly");
state(3, "ass", "✗", "✓", ["Desire to Fit In", "닮아가려는 마음"], ["“I want to look like a Korean!”", "“한국 사람처럼 보이고 싶어!”"],
  ["I try to erase my home colors and fit only into Korea.", "고향의 색을 지우고 한국에만 맞추려는 상태"], "skate");
state(4, "int", "✓", "✓", ["Harmonious Heart", "함께 어울리는 마음"], ["“Me from my hometown and me in Korea are both precious.”", "“고향의 나도, 한국의 나도 소중해.”"],
  ["I enjoy both cultures in harmony.", "두 문화를 조화롭게 즐기는 상태"], "stroller");
SLIDES[7].notes = "주변화: 모든 것이 낯설고 지쳐서 숨고 싶은 마음. (약 2분)";
SLIDES[8].notes = "분리: 고향이 그리워 익숙한 것만 찾는 마음. (약 2분)";
SLIDES[9].notes = "동화: 고향의 색을 지우고 한국에만 맞추려는 마음. (약 2분)";
SLIDES[10].notes = "통합: 고향의 나도 한국의 나도 소중하게 여기며 두 문화를 함께 즐기는 마음. (약 2분)";

// 12. 핵심 1: 누구나 겪어요
add([
  deco("deco-key"),
  fig("man", 0.7, 3.55, 1.5), fig("woman", 1.6, 3.65, 1.4), fig("dog", 8.0, 3.55, 1.4),
  text(1.3, 0.85, 7.4, 1.5, [P("Everyone goes through", { s: 36, b: true, align: "center" }), P("these stages.", { s: 36, b: true, align: "center" })]),
  text(1.3, 2.35, 7.4, 0.45, [K("이 단계는 누구나 경험해요.", { s: 18, c: INK, align: "center" })]),
  text(1.2, 3.0, 7.6, 1.0, [P("It may hurt and feel hard, but it is never wrong.", { s: 18, b: true, c: BLUE, align: "center", sa: 2 }),
    K("아프고 힘들 수 있지만, 절대 틀린 것은 아니에요.", { s: 13, align: "center" })]),
], "핵심 1: 이 4가지 상태는 누구나 겪는 과정이고, 어느 상태에 있어도 틀린 것이 아니다. (약 1~2분)");

// 13. 핵심 2: 열린 마음
add([
  fig("curly", 0.75, 3.6, 1.55), fig("stroller", 8.35, 3.5, 1.65),
  bubble("Hello!", 0.7, 0.55, 1.0), bubble("안녕하세요", 3.1, 0.42, 1.35, { fill: LAV, ko: true }), bubble("Bonjour", 5.65, 0.45, 1.15),
  bubble("Habari!", 8.0, 0.6, 1.1, { fill: LAV }), bubble("Salam", 2.6, 4.75, 0.95, { fill: LAV }), bubble("Xin chào", 6.2, 4.75, 1.2),
  text(1.3, 1.35, 7.4, 1.5, [P("Meet different cultures", { s: 36, b: true, align: "center" }), P("with an open mind.", { s: 36, b: true, align: "center" })]),
  text(1.3, 2.85, 7.4, 0.45, [K("열린 마음으로 서로 다른 문화를 대해요.", { s: 18, c: INK, align: "center" })]),
  { ...box(2.6, 3.55, 4.8, 0.75, { r: 0.37 }), label: [P("Different paths, walking together", { s: 17, b: true, c: BLUE, align: "center" }), K("서로 다른 길에서 온 우리, 함께 걷는 시간", { s: 11, align: "center" })] },
], "핵심 2: 서로 다른 문화를 열린 마음으로 대하는 것이 중요하다. (약 1~2분)");

// 14. 구역: 나의 이야기
section("03", "My Story", "나의 이야기", ["4 questions in the app", "앱 속 4가지 질문"], [fig("woman", 7.9, 1.9, 1.9)]);

// 15. 4가지 질문 (앱과 같은 질문)
const Q = [
  ["The day I decided on Korea", "How did you feel when you decided to come to Korea?", "한국에 오기로 결심했을 때 어떤 마음이었나요?"],
  ["What keeps me going", "What gives you strength when you feel tired in Korea?", "한국에서 지칠 때 나에게 힘이 되는 것은 무엇인가요?"],
  ["When I felt treated unfairly", "When did you feel discriminated against in Korea for being different?", "한국에서 다르다는 이유로 차별을 느낀 적은 언제인가요?"],
  ["What I need now", "What do you need most now for your life in Korea?", "한국에서 살아가는 나에게 지금 가장 필요한 것은 무엇인가요?"],
];
add([
  ...title("My Story: 4 Questions", "나의 이야기: 4가지 질문"),
  ...Q.flatMap(([t, en, ko], i) => {
    const x = i % 2 ? 5.1 : 0.6, y = i < 2 ? 1.45 : 3.4;
    return [
      box(x, y, 4.3, 1.82, { fill: LAV2, line: INK, lw: 1.25 }),
      circle(x + 0.22, y + 0.2, 0.45, { fill: LAV }),
      text(x + 0.22, y + 0.2, 0.45, 0.45, [P(String(i + 1), { s: 16, b: true, align: "center" })], { valign: "middle" }),
      text(x + 0.8, y + 0.2, 3.35, 0.45, [P(t, { s: 15, b: true, c: BLUE })], { valign: "middle" }),
      text(x + 0.25, y + 0.75, 3.85, 0.95, [P(en, { s: 14, sa: 2 }), K(ko, { s: 11 }),
        ...(i === 2 ? [{ runs: [P("If never, write “None.”", { s: 10.5, b: true, c: BLUE }), K("  없다면 ‘없어요’", { s: 10.5, c: BLUE })] }] : [])]),
    ];
  }),
], "앱 '나의 이야기'의 4가지 질문: 이주 배경 · 지지 자원 · 차별 경험 · 내게 필요한 것. 3번은 없다면 '없어요'라고 써도 된다. (약 2분)");

// 16. 다음: 나는 지금 어디쯤? → 영상 → 앱
const BX = [1.55, 3.8, 6.05, 8.3];
add([
  ...title("Where Am I Now?", "나는 지금 어디쯤 있을까?"),
  text(0.6, 1.45, 8.8, 0.7, [P("In the app, choose your place on the bar.", { s: 18, b: true, sa: 2 }), K("앱의 막대에서 지금 나의 자리를 골라 보세요.", { s: 13 })]),
  { kind: "line", x: BX[0], y: 2.95, w: BX[3] - BX[0], color: INK, lw: 2.5 },
  ...[0, 1, 2].map((i) => circle((BX[i] + BX[i + 1]) / 2 - 0.08, 2.87, 0.16, { fill: WHITE, line: INK, lw: 1.5 })),
  ...["mar", "sep", "ass", "int"].flatMap((s, i) => [
    circle(BX[i] - 0.38, 2.57, 0.76, { fill: ST[s].bg, line: ST[s].tc, lw: 2 }),
    text(BX[i] - 0.38, 2.57, 0.76, 0.76, [P(ST[s].emoji, { s: 24, align: "center" })], { valign: "middle" }),
    text(BX[i] - 1.0, 3.42, 2.0, 0.6, [P(ST[s].en, { s: 13, b: true, c: ST[s].tc, align: "center" }), K(ST[s].ko, { s: 11, align: "center" })]),
  ]),
  { ...box(1.6, 4.3, 6.8, 0.78, { r: 0.39 }), label: [P("Up next: How-to video → Let's try the app together!", { s: 16, b: true, align: "center" }), K("다음: 사용 안내 영상을 보고, 함께 앱을 해 봐요!", { s: 12, align: "center" })] },
], "앱 2단계 '나의 지금 마음 확인하기' 막대 소개(4단계 + 사이 자리). 이어서 사용 안내 영상으로 넘어간다. (약 1분)");

// 17. 영상 보기
add([
  ...title("Let's Watch the How-to Video", "사용 안내 영상 함께 보기"),
  box(2.2, 1.5, 5.6, 2.75, { fill: LAV, line: INK, lw: 1.5, r: 0.22 }),
  circle(4.4, 2.27, 1.2, { fill: BLUE, line: null }),
  text(4.4, 2.27, 1.2, 1.2, [P("▶", { s: 40, c: WHITE, align: "center" })], { valign: "middle" }),
  text(1.5, 4.45, 7.0, 0.8, [P("4 min 25 sec · English voice · English & Korean subtitles", { s: 16, b: true, align: "center", sa: 2 }),
    K("4분 25초 · 영어 음성 · 영어·한국어 자막", { s: 12, align: "center" })]),
  fig("man", 0.75, 3.4, 1.65), fig("curly", 8.65, 3.35, 1.7),
], "여기서 사용설명서.mp4 를 함께 봐요 (4분 25초). 구글 슬라이드에서는 삽입 → 동영상 → 구글 드라이브로 영상을 이 자리에 넣을 수 있어요.");

// 18. 앱 QR 코드
const STEPS = [["Open your phone camera", "휴대폰 카메라를 켜요"], ["Point it at the QR code", "QR 코드를 비춰요"], ["Tap the link that appears", "화면에 뜨는 링크를 눌러요"]];
add([
  ...title("Scan the QR Code", "휴대폰 카메라로 QR 코드를 찍어 주세요"),
  box(0.85, 1.45, 3.0, 3.0, { fill: WHITE, line: INK, lw: 1.5, r: 0.2 }),
  img("assets/qr.png", 1.0, 1.6, 2.7, 2.7),
  text(0.45, 4.6, 3.8, 0.35, [P("sidd0262-ops.github.io/psy-Cultural-adaptation", { s: 10.5, c: SUB, align: "center" })]),
  ...STEPS.flatMap(([en, ko], i) => [
    circle(4.6, 1.55 + i * 0.85, 0.52, { fill: LAV }),
    text(4.6, 1.55 + i * 0.85, 0.52, 0.52, [P(String(i + 1), { s: 18, b: true, align: "center" })], { valign: "middle" }),
    text(5.35, 1.5 + i * 0.85, 4.0, 0.65, [P(en, { s: 18, b: true, sa: 0 }), K(ko, { s: 12 })], { valign: "middle" }),
  ]),
  { ...box(4.6, 4.2, 4.8, 0.78, { r: 0.39 }), label: [P("Then: Avatar → How I feel now → My story", { s: 13, b: true, align: "center" }), K("그다음: 아바타 → 지금 마음 → 나의 이야기", { s: 11, align: "center" })] },
], "각자 휴대폰 카메라로 QR 코드를 찍어 앱에 들어가요. QR이 안 되면 아래 주소를 직접 입력. 늦게 온 분도 이 화면으로 들어올 수 있어요.");

// ---------- pptx 쓰기 ----------
async function writePptx(out) {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_16x9";
  pres.title = "Cultural Adaptation Group Counseling";
  pres.theme = { headFontFace: EN, bodyFontFace: EN };
  for (const s of SLIDES) {
    const sl = pres.addSlide();
    sl.background = { color: PAPER };
    for (const e of s.els) {
      if (e.kind === "image") {
        sl.addImage({ path: path.join(__dirname, e.src), x: e.x, y: e.y, w: e.w, h: e.h, flipH: !!e.flip,
          altText: e.src.includes("deco") ? "Blue crayon path (decoration)" : "Line drawing of a person" });
      } else if (e.kind === "line") {
        sl.addShape(pres.ShapeType.line, { x: e.x, y: e.y, w: e.w, h: 0, line: { color: e.color, width: e.lw } });
      } else if (e.kind === "shape") {
        const o = { x: e.x, y: e.y, w: e.w, h: e.h, fill: e.fill ? { color: e.fill } : { type: "none" },
          line: e.line ? { color: e.line, width: e.lw || 1 } : { type: "none" } };
        if (e.shape === "roundRect") { o.rectRadius = e.r; }
        if (e.label) {
          sl.addText(runsOf(e.label), { ...o, shape: e.shape === "roundRect" ? pres.ShapeType.roundRect : pres.ShapeType.ellipse,
            margin: 0, valign: "middle", align: "center" });
        } else {
          sl.addShape(e.shape === "roundRect" ? pres.ShapeType.roundRect : pres.ShapeType.ellipse, o);
        }
      } else if (e.kind === "text") {
        sl.addText(runsOf(e.paras), { x: e.x, y: e.y, w: e.w, h: e.h, margin: 0, valign: e.valign, align: e.align, isTextBox: true, fit: "none" });
      }
    }
    if (s.notes) sl.addNotes(s.notes);
  }
  await pres.writeFile({ fileName: out });
}
function runsOf(paras) {
  const out = [];
  paras.forEach((p, i) => {
    const runs = p.runs || [p];
    runs.forEach((r, j) => {
      const last = j === runs.length - 1;
      out.push({ text: r.t, options: {
        fontFace: r.f || p.f || EN, fontSize: r.s || p.s, bold: !!(r.b ?? p.b), color: r.c || p.c || INK,
        align: p.align, paraSpaceAfter: p.sa ?? 4, breakLine: last && i < paras.length - 1 } });
    });
  });
  return out;
}

// ---------- 미리보기 HTML ----------
function writePreview(out) {
  const pt = (v) => (v * PX / 72).toFixed(2) + "px";
  const pos = (e) => `left:${e.x * PX}px;top:${e.y * PX}px;width:${e.w * PX}px;height:${e.h * PX}px;`;
  const paraHtml = (paras) => paras.map((p) => {
    const runs = (p.runs || [p]).map((r) => `<span style="font-family:'${r.f || p.f || EN}';font-size:${pt(r.s || p.s)};font-weight:${(r.b ?? p.b) ? 700 : 400};color:#${r.c || p.c || INK}">${esc(r.t)}</span>`).join("");
    return `<div style="text-align:${p.align || "inherit"};margin-bottom:${pt(p.sa ?? 4)}">${runs}</div>`;
  }).join("");
  const slides = SLIDES.map((s, i) => {
    const els = s.els.map((e) => {
      if (e.kind === "image") return `<img src="../${e.src}" style="position:absolute;${pos(e)}${e.flip ? "transform:scaleX(-1);" : ""}">`;
      if (e.kind === "line") return `<div style="position:absolute;left:${e.x * PX}px;top:${e.y * PX - e.lw * PX / 144}px;width:${e.w * PX}px;border-top:${pt(e.lw)} solid #${e.color}"></div>`;
      if (e.kind === "shape") {
        const r = e.shape === "ellipse" ? "50%" : `${e.r * PX}px`;
        const inner = e.label ? `<div style="display:flex;flex-direction:column;justify-content:center;height:100%;text-align:center">${paraHtml(e.label)}</div>` : "";
        return `<div style="position:absolute;box-sizing:border-box;${pos(e)}border-radius:${r};background:${e.fill ? "#" + e.fill : "transparent"};${e.line ? `border:${pt(e.lw || 1)} solid #${e.line};` : ""}">${inner}</div>`;
      }
      const jc = { top: "flex-start", middle: "center", bottom: "flex-end" }[e.valign];
      return `<div style="position:absolute;${pos(e)}display:flex;flex-direction:column;justify-content:${jc};text-align:${e.align};outline:1px dashed rgba(255,0,0,.0)">${paraHtml(e.paras)}</div>`;
    }).join("\n");
    return `<section id="s${i + 1}" style="position:relative;width:${W * PX}px;height:${H * PX}px;background:#${PAPER};overflow:hidden">${els}</section>`;
  }).join("\n");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Gowun+Dodum&family=Shantell+Sans:wght@400;700&display=block" rel="stylesheet">
<style>body{margin:0;background:#888} section{margin:0 0 20px} div{line-height:normal}</style></head><body>${slides}</body></html>`);
}
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

(async () => {
  writePreview(path.join(__dirname, "_미리보기", "preview.html"));
  await writePptx(path.join(__dirname, "강의슬라이드.pptx"));
  console.log("slides:", SLIDES.length);
})();
