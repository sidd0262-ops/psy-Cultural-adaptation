import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import {
  getFirestore, collection, addDoc, onSnapshot, query, orderBy,
  deleteDoc, doc, getDocs, updateDoc, increment, deleteField
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

/* ============ 🔥 Firebase (기존과 동일 — 기존 이야기가 그대로 보여요) ============ */
const firebaseConfig = {
  apiKey: "AIzaSyCO9ZM-CM4rDIizZPHxo_Tx0ST89fADrgc",
  authDomain: "maum-project-f249b.firebaseapp.com",
  projectId: "maum-project-f249b",
  storageBucket: "maum-project-f249b.firebasestorage.app",
  messagingSenderId: "638023840601",
  appId: "1:638023840601:web:c55ce7b2a80e6d6018d248"
};
const db = getFirestore(initializeApp(firebaseConfig));
const postsCol = collection(db, "posts");
// 관리자는 '삭제'만 할 수 있어요 (내용 보기·공개로 바꾸기는 글쓴이만)
const ADMIN_PW = "0530";

/* ============ 📚 내용 ============ */
// 문화적응 4단계. 순서는 기존 데이터와 같아요: 0 주변화, 1 분리, 2 동화, 3 통합
const TYPES = [
  { key: "주변화", en: "Marginalization", emoji: "🍂", short: "어디에도 속하지 않는 느낌", tc: "#7B68C8", tbg: "#F0EDFB",
    desc: "고향 문화도, 한국 문화도 나와 조금 멀게 느껴져요. 내가 어디에 속하는지 헷갈릴 수 있어요. 이런 마음도 자연스러워요." },
  { key: "분리", en: "Separation", emoji: "🏠", short: "고향 문화를 꼭 지켜요", tc: "#E07B1F", tbg: "#FFF1E2",
    desc: "고향 문화를 가장 소중하게 지켜요. 한국 문화와는 아직 조금 거리를 두고 있어요." },
  { key: "동화", en: "Assimilation", emoji: "🦎", short: "한국 문화에 맞춰가요", tc: "#1E9E5A", tbg: "#E3F8EC",
    desc: "한국 생활에 맞춰 살아가려고 해요. 고향 문화보다 한국 문화를 더 많이 따르고 있어요." },
  { key: "통합", en: "Integration", emoji: "🌈", short: "두 문화 모두 즐겨요", tc: "#2F7FE0", tbg: "#E6F1FF",
    desc: "고향 문화도, 한국 문화도 함께 즐겨요. 두 문화를 모두 가지고 살아가요." }
];
// 막대 위의 자리: 1(주변화) ~ 4(통합), 0.5 단위. 1.5·2.5·3.5는 두 단계 사이(경계)예요.
const POSITIONS = [1, 1.5, 2, 2.5, 3, 3.5, 4];
const posLeft = (p) => 12.5 + (p - 1) * 25;              // 막대에서의 가로 위치(%)
const posStage = (p) => Math.min(3, Math.floor(p) - 1);  // 예전 방식 저장용 (경계면 앞 단계)
const isHalf = (p) => p % 1 !== 0;

// 나의 이야기 질문 (2026-11-28 7차: 이주 배경 · 지지 자원 · 차별 경험 · 내게 필요한 것).
// 규칙: 질문마다 "한국" · 쉬운 한 문장 · 쉼표 없이 · 한 질문에 한 가지만. 답은 순서(0~3)로 저장돼요.
const QUESTIONS = [
  { title: "한국행을 결심하던 날", q: "한국에 오기로 결심했을 때 어떤 마음이었나요?", ph: "" },
  { title: "나를 버티게 해준 것", q: "한국에서 지칠 때 나에게 힘이 되는 것은 무엇인가요?", ph: "" },
  { title: "차별을 느낀 순간", q: "한국에서 외국인이거나 다른 나라에서 왔다는 이유로 차별을 느낀 적은 언제인가요?", ph: "" },
  { title: "지금 나에게 필요한 것", q: "한국에서 살아가는 나에게 지금 가장 필요한 것은 무엇인가요?", ph: "",
    hint: "예: 이야기 나눌 친구, 한국어 공부, 병원·비자 같은 정보, 일자리, 쉼 (무엇이든 괜찮아요)" }  // 12/11 리뷰어 피드백: 예시가 있어야 떠올리기 쉬움
];
const POST_V = 3;  // 지금 질문으로 쓴 이야기
// 예전 질문으로 쓴 이야기는 그때 질문 제목으로 보여 줘요 (v1 · v2)
const V1_TITLES = ["한국에 오게 된 이유", "나를 버티게 해준 것", "나에게 힘이 되는 응원의 한마디", "그만두고 싶었던 순간"];
const V2_TITLES = ["한국행을 결심하던 날", "나를 버티게 해준 것", "내 마음에 남은 한마디", "가장 어려웠던 순간"];
const qTitles = (post) => (post.v >= POST_V ? QUESTIONS.map((q) => q.title) : post.v === 2 ? V2_TITLES : V1_TITLES);

/* ============ 🎨 아바타 (성별 없이 모양·색·표정·꾸미기로 만들어요) ============ */
// 딱 보면 알 수 있게: 캐릭터마다 대표 색(def)과 대표 특징(판다 눈 무늬, 동물 코, 눈사람 모자…)을 가져요.
// 모양을 고르면 대표 색이 입혀지고, 색 탭에서 언제든 바꿀 수 있어요.
// point: 두 번째 색이 칠해지는 부분 이름 (색 탭에 그대로 보여요)
const INK = "#2B2D42";
const AV_KINDS = [
  { id: "short", label: "짧은 머리", point: "머리 색", human: true, def: { c: "#F6C9A3", h: "#2E2420" } },
  { id: "long", label: "긴 머리", point: "머리 색", human: true, def: { c: "#FFE3CC", h: "#6B4128" } },
  { id: "bob", label: "단발머리", point: "머리 색", human: true, def: { c: "#E2A97E", h: "#2E2420" } },
  { id: "curly", label: "곱슬머리", point: "머리 색", human: true, def: { c: "#C1855A", h: "#2E2420" } },
  { id: "ghost", label: "유령", point: "무늬 색", def: { c: "#FFFFFF", h: "#B79CFF" } },
  { id: "alien", label: "외계인", point: "더듬이 색", def: { c: "#8FD694", h: "#6C63FF" } },
  { id: "cat", label: "고양이", point: "귀 안쪽 색", def: { c: "#FF9F6B", h: "#FFB3C7" } },
  { id: "bear", label: "곰", point: "귀 안쪽 색", def: { c: "#C1855A", h: "#6B4128" } },
  { id: "bunny", label: "토끼", point: "귀 안쪽 색", def: { c: "#FFFFFF", h: "#FFB3C7" } },
  { id: "dog", label: "강아지", point: "귀 색", def: { c: "#FFE3CC", h: "#6B4128" } },
  { id: "panda", label: "판다", point: "무늬 색", def: { c: "#FFFFFF", h: "#2E2420" } },
  { id: "fox", label: "여우", point: "귀 안쪽 색", def: { c: "#FF8A3D", h: "#F2F2F2" } },
  { id: "penguin", label: "펭귄", point: "부리 색", def: { c: "#4A5068", h: "#FF8A3D" } },
  { id: "frog", label: "개구리", point: "볼 색", def: { c: "#8FD694", h: "#FFB3C7" } },
  { id: "robot", label: "로봇", point: "불빛 색", def: { c: "#A7B0BE", h: "#4D9DFF" } },
  { id: "dino", label: "공룡", point: "등 가시 색", def: { c: "#5CC08A", h: "#FF8A3D" } },
  { id: "unicorn", label: "유니콘", point: "갈기 색", def: { c: "#FFFFFF", h: "#B79CFF" } },
  { id: "pumpkin", label: "호박", point: "꼭지 색", def: { c: "#FF8A3D", h: "#3FB58A" } },
  { id: "snowman", label: "눈사람", point: "목도리 색", def: { c: "#FFFFFF", h: "#C8553D" } }
];
const AV_COLORS = ["#FFE3CC", "#F6C9A3", "#E2A97E", "#C1855A", "#8D5A3B", "#5E3B26",
  "#FFFFFF", "#FFD166", "#FF9EC4", "#8FD694", "#5CC08A", "#7CC6FE", "#B79CFF", "#FF9F6B", "#FF8A3D", "#A7B0BE", "#4A5068"];
const AV_ACCENTS = ["#2E2420", "#6B4128", "#E3A93C", "#C8553D", "#9AA5B1", "#F2F2F2",
  "#6C63FF", "#B79CFF", "#FF6F9F", "#FFB3C7", "#FF8A3D", "#3FB58A", "#4D9DFF"];
const AV_FACES = [
  { id: "smile", label: "웃음" }, { id: "grin", label: "활짝" }, { id: "wink", label: "윙크" }, { id: "calm", label: "차분" },
  { id: "wow", label: "깜짝" }, { id: "shy", label: "수줍음" }, { id: "sad", label: "시무룩" }
];
const AV_ITEMS = [
  { id: "none", label: "없음" }, { id: "beanie", label: "털모자" }, { id: "ribbon", label: "리본" }, { id: "glasses", label: "안경" },
  { id: "crown", label: "왕관" }, { id: "flower", label: "꽃" }, { id: "phones", label: "헤드폰" },
  { id: "cap", label: "야구 모자" }, { id: "sunglasses", label: "선글라스" }, { id: "cheeks", label: "볼 터치" },
  { id: "freckles", label: "주근깨" }, { id: "star", label: "별 장식" }
];
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const kindOf = (id) => AV_KINDS.find((x) => x.id === id) || AV_KINDS[0];
const randomAvatar = () => { const k = pick(AV_KINDS); return { k: k.id, c: k.def.c, h: k.def.h, f: "smile", a: "none" }; };
function normAv(av) {
  const ok = (list, v, d) => (list.some((x) => (x.id ?? x) === v) ? v : d);
  return {
    k: ok(AV_KINDS, av?.k, "short"), c: ok(AV_COLORS, av?.c, "#F6C9A3"), h: ok(AV_ACCENTS, av?.h, "#2E2420"),
    f: ok(AV_FACES, av?.f, "smile"), a: ok(AV_ITEMS, av?.a, "none")
  };
}
// 모양을 바꾸면 그 캐릭터의 대표 색을 입혀요 (사람끼리 바꿀 때는 고른 피부·머리 색을 그대로 둬요)
function switchKind(av, id) {
  const from = kindOf(av.k), to = kindOf(id);
  const keep = from.human && to.human;
  return { ...av, k: id, c: keep ? av.c : to.def.c, h: keep ? av.h : to.def.h };
}
const isDark = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 110; };

// 모든 캐릭터는 같은 그림체(둥근 얼굴 + 진한 테두리)로 그려요
let ghostSeq = 0;
function avatarSVG(raw) {
  const { k, c, h, f, a } = normAv(raw);
  const S = `stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;
  const S2 = `stroke="${INK}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"`;
  // 눈 위치·크기·색 (개구리는 머리 위, 외계인은 큰 눈, 판다는 까만 무늬 위 흰 눈)
  const G = { L: 39, R: 61, Y: 55, er: 1, eye: INK };
  let back = "", head = `<circle cx="50" cy="55" r="30" fill="${c}" ${S}/>`, mid = "", front = "";
  const nose = (fill, rx = 4, ry = 3) => `<ellipse cx="50" cy="61" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
  switch (k) {
    case "short":
      front = `<path d="M20 54 C18 28 36 20 50 20 C66 20 82 28 80 54 C76 44 70 40 62 37 C56 44 42 44 35 37 C28 41 23 46 20 54 Z" fill="${h}" ${S}/>`;
      break;
    case "long":
      back = `<path d="M18 52 C16 24 34 18 50 18 C66 18 84 24 82 52 L84 90 Q50 96 16 90 Z" fill="${h}" ${S}/>`;
      front = `<path d="M21 50 C22 30 36 22 50 22 C64 22 78 30 79 50 C72 40 62 35 50 35 C38 35 28 40 21 50 Z" fill="${h}" ${S}/>`;
      break;
    case "bob":
      // 단발머리: 턱 언저리에서 일자로 끝나는 옆머리 + 눈썹 위 일자 앞머리
      back = `<path d="M17 50 C15 24 33 17 50 17 C67 17 85 24 83 50 L84 75 Q84 79 79.5 79 L20.5 79 Q16 79 16 75 Z" fill="${h}" ${S}/>`;
      front = `<path d="M21 50 C20 30 34 21 50 21 C66 21 80 30 79 50 C77 45 74 42 70 41 L30 41 C26 42 23 45 21 50 Z" fill="${h}" ${S}/>
        <path d="M21.5 46 Q19.5 62 21.5 77 L29 77 Q26.5 61 29 43 Z M78.5 46 Q80.5 62 78.5 77 L71 77 Q73.5 61 71 43 Z" fill="${h}" ${S}/>`;
      break;
    case "curly":
      back = [[24, 46], [27, 32], [37, 22], [50, 18], [63, 22], [73, 32], [76, 46]]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="${h}" ${S}/>`).join("");
      front = [[36, 31], [50, 27], [64, 31]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8.5" fill="${h}" ${S}/>`).join("");
      break;
    case "ghost": {
      // 둥근 머리 + 물결 밑단 + 손 흔드는 팔 + 바닥 그림자 → 둥둥 떠 있는 유령
      const body = "M22 58 C22 30 35 17 50 17 C65 17 78 30 78 58 L78 81 Q78 89 71.5 86.5 Q66 84.5 63 89.5 Q59 95 54.5 89.5 Q50 84.5 45.5 89.5 Q41 95 37 89.5 Q34 84.5 28.5 86.5 Q22 89 22 81 Z";
      back = `<ellipse cx="50" cy="97" rx="17" ry="2.6" fill="${INK}" opacity=".13"/>
        <path d="M24 62 Q12 60 9 68 Q15 71 24 70 Z" fill="${c}" ${S}/>
        <path d="M75 60 Q84 54 86 44 Q87 37 91.5 39 Q95 41 92 50 Q88 61 76 67 Z" fill="${c}" ${S}/>`;
      // 그림마다 다른 이름을 써야 해요 (숨겨진 화면의 같은 이름을 빌려 쓰면 무늬가 몸 밖으로 삐져나와요)
      const clip = `gh-clip-${++ghostSeq}`;
      head = `<clipPath id="${clip}"><path d="${body}"/></clipPath>
        <path d="${body}" fill="${c}"/>
        <g clip-path="url(#${clip})"><path d="M10 79 Q30 72 50 78 Q70 84 90 76 L90 100 L10 100 Z" fill="${h}" opacity=".9"/></g>
        <path d="${body}" fill="none" ${S}/>
        <path d="M31 38 Q34 27 44 23" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity=".85"/>`;
      break;
    }
    case "alien":
      // 위가 넓은 달걀 머리 + 더듬이 2개 + 커다란 반짝 눈
      back = `<path d="M40 27 L31 10 M60 27 L69 10" fill="none" ${S}/>
        <circle cx="31" cy="9" r="5.5" fill="${h}" ${S}/><circle cx="69" cy="9" r="5.5" fill="${h}" ${S}/>`;
      head = `<path d="M50 23 C71 23 85 35 84 53 C83 72 68 87 50 87 C32 87 17 72 16 53 C15 35 29 23 50 23 Z" fill="${c}" ${S}/>`;
      Object.assign(G, { L: 37, R: 63, Y: 52, er: 1.7 });
      break;
    case "cat":
      // 뾰족 귀 + 이마 줄무늬 + 분홍 코 + 수염
      back = `<path d="M23 44 L26 14 L47 29 Z M77 44 L74 14 L53 29 Z" fill="${c}" ${S}/>
        <path d="M29 35 L30 22 L40 29 Z M71 35 L70 22 L60 29 Z" fill="${h}"/>`;
      mid = `<path d="M44 28 L45.5 36 M50 26.5 L50 35 M56 28 L54.5 36" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" opacity=".3"/>
        <path d="M46.5 60 L53.5 60 L50 63.5 Z" fill="#FF7F9F" ${S2}/>`;
      front = `<path d="M18 60 L32 62.5 M18 67 L32 66.5 M82 60 L68 62.5 M82 67 L68 66.5" ${S2} fill="none"/>`;
      break;
    case "bear":
      // 동그란 귀 + 밝은 주둥이 + 까만 코
      back = `<circle cx="27" cy="31" r="11" fill="${c}" ${S}/><circle cx="73" cy="31" r="11" fill="${c}" ${S}/>
        <circle cx="27" cy="31" r="5.5" fill="${h}"/><circle cx="73" cy="31" r="5.5" fill="${h}"/>`;
      mid = `<ellipse cx="50" cy="66" rx="13" ry="10" fill="#fff" opacity=".55"/>` + nose(INK, 4.5, 3.2);
      break;
    case "bunny":
      // 긴 귀 + 분홍 코
      back = `<ellipse cx="38" cy="19" rx="8.5" ry="20" fill="${c}" ${S}/><ellipse cx="62" cy="19" rx="8.5" ry="20" fill="${c}" ${S}/>
        <ellipse cx="38" cy="20" rx="4" ry="13" fill="${h}"/><ellipse cx="62" cy="20" rx="4" ry="13" fill="${h}"/>`;
      mid = `<path d="M47 60 Q50 58.5 53 60 Q51.5 63 50 63 Q48.5 63 47 60 Z" fill="#FF7F9F" ${S2}/>`;
      break;
    case "dog":
      // 축 늘어진 귀 + 한쪽 눈 얼룩 + 주둥이 + 까만 코 + 혀
      back = `<ellipse cx="21" cy="50" rx="9.5" ry="19" transform="rotate(18 21 50)" fill="${h}" ${S}/><ellipse cx="79" cy="50" rx="9.5" ry="19" transform="rotate(-18 79 50)" fill="${h}" ${S}/>`;
      mid = `<ellipse cx="62" cy="53" rx="9" ry="8" fill="${h}" opacity=".35"/>
        <ellipse cx="50" cy="67" rx="13" ry="9.5" fill="#fff" opacity=".6"/>` + nose(INK, 4.5, 3.2);
      break;
    case "panda": {
      // 까만 귀 + 까만 눈 무늬(그 위에 흰 눈) + 작은 코
      back = `<circle cx="27" cy="31" r="10.5" fill="${h}" ${S}/><circle cx="73" cy="31" r="10.5" fill="${h}" ${S}/>`;
      mid = `<ellipse cx="38.5" cy="56" rx="8.5" ry="10" transform="rotate(-25 38.5 56)" fill="${h}"/>
        <ellipse cx="61.5" cy="56" rx="8.5" ry="10" transform="rotate(25 61.5 56)" fill="${h}"/>` + nose(INK, 3.5, 2.6);
      G.eye = isDark(h) ? "#fff" : INK;
      break;
    }
    case "fox":
      // 큰 뾰족 귀(끝이 까만) + 흰 뺨 + 까만 코
      back = `<path d="M20 47 L21 9 L46 28 Z M80 47 L79 9 L54 28 Z" fill="${c}" ${S}/>
        <path d="M21 9 L21.6 19 L29 15.5 Z M79 9 L78.4 19 L71 15.5 Z" fill="${INK}"/>
        <path d="M26 37 L26.5 21 L38 29 Z M74 37 L73.5 21 L62 29 Z" fill="${h}"/>`;
      mid = `<path d="M21 58 Q28 85 50 86 Q72 85 79 58 Q66 70 50 69 Q34 70 21 58 Z" fill="#fff"/>` + nose(INK, 3.8, 2.8);
      break;
    case "penguin":
      // 짙은 머리 + 흰 얼굴(하트 모양) + 주황 부리
      mid = `<path d="M50 40 C38 31 25 41 27 58 C29 75 40 84 50 84 C60 84 71 75 73 58 C75 41 62 31 50 40 Z" fill="#fff"/>
        <path d="M45 59 L55 59 L50 65 Z" fill="${h}" ${S2}/>`;
      break;
    case "frog":
      // 머리 위로 툭 튀어나온 눈 + 넓은 얼굴 + 볼
      back = `<circle cx="33" cy="34" r="13" fill="${c}" ${S}/><circle cx="67" cy="34" r="13" fill="${c}" ${S}/>
        <circle cx="33" cy="34" r="8.5" fill="#fff"/><circle cx="67" cy="34" r="8.5" fill="#fff"/>`;
      head = `<ellipse cx="50" cy="61" rx="36" ry="25" fill="${c}" ${S}/>`;
      mid = `<path d="M26 44 C30 50 36 50 40 47 M60 47 C64 50 70 50 74 44" fill="${c}"/>
        <ellipse cx="27" cy="67" rx="6" ry="3.8" fill="${h}"/><ellipse cx="73" cy="67" rx="6" ry="3.8" fill="${h}"/>`;
      Object.assign(G, { L: 33, R: 67, Y: 34 });
      break;
    case "robot":
      // 네모 머리 + 안테나 + 얼굴 화면 + 나사
      back = `<path d="M50 26 L50 13" ${S}/><circle cx="50" cy="10" r="5.5" fill="${h}" ${S}/>
        <rect x="12" y="47" width="10" height="17" rx="3" fill="${h}" ${S}/><rect x="78" y="47" width="10" height="17" rx="3" fill="${h}" ${S}/>`;
      head = `<rect x="20" y="25" width="60" height="58" rx="15" fill="${c}" ${S}/>`;
      mid = `<rect x="27" y="40" width="46" height="36" rx="10" fill="#EAF6FF" ${S2}/>
        <circle cx="27" cy="32" r="2" fill="${INK}" opacity=".5"/><circle cx="73" cy="32" r="2" fill="${INK}" opacity=".5"/>`;
      Object.assign(G, { Y: 54 });
      break;
    case "dino":
      // 꼬마 공룡 (몸까지 그려요): 머리~등을 따라 난 가시 + 꼬리 + 줄무늬 있는 밝은 배 + 짧은 팔·다리 + 넓은 주둥이
      back = [[43, 17, -18], [56, 16, 14], [67, 21, 42], [74, 31, 66], [73, 70, 78]].map(([x, y, r]) =>
          `<path d="M${x - 7.5} ${y + 5} Q${x} ${y - 19} ${x + 7.5} ${y + 5} Z" transform="rotate(${r} ${x} ${y})" fill="${h}" ${S}/>`).join("") +
        `<path d="M66 82 Q86 86 93 70 Q97 84 86 91 Q77 95 64 93 Z" fill="${c}" ${S}/>
        <ellipse cx="50" cy="80" rx="21" ry="15" fill="${c}" ${S}/>
        <ellipse cx="50" cy="83" rx="12.5" ry="10.5" fill="#FFF1CC" ${S2}/>
        <path d="M41 79 Q50 81 59 79 M40 85 Q50 87 60 85" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" fill="none" opacity=".35"/>
        <path d="M31 72 Q23 74 25 80 Q29 81 33 77 Z M69 72 Q77 74 75 80 Q71 81 67 77 Z" fill="${c}" ${S2}/>
        <ellipse cx="40" cy="95" rx="7.5" ry="4" fill="${c}" ${S2}/><ellipse cx="60" cy="95" rx="7.5" ry="4" fill="${c}" ${S2}/>`;
      head = `<path d="M50 15 C66 15 76 26 76 40 C76 50 79 56 75 62 C71 68 61 71 50 71 C39 71 29 68 25 62 C21 56 24 50 24 40 C24 26 34 15 50 15 Z" fill="${c}" ${S}/>`;
      mid = `<ellipse cx="46" cy="46" rx="1.8" ry="1.3" fill="${INK}"/><ellipse cx="54" cy="46" rx="1.8" ry="1.3" fill="${INK}"/>`;
      Object.assign(G, { L: 40, R: 60, Y: 37, my: -13, by: -14 });
      break;
    case "unicorn":
      // 말 얼굴: 위아래로 긴 얼굴 + 분홍 주둥이(콧구멍) + 쫑긋 귀 + 흐르는 갈기 + 금색 뿔
      back = `<path d="M33 31 L29 9 L45 24 Z M67 31 L71 9 L55 24 Z" fill="${c}" ${S}/>
        <path d="M33 21 L32 14 L39 22 Z M67 21 L68 14 L61 22 Z" fill="#FFB3C7"/>
        <path d="M64 24 C84 28 90 52 82 76 C79 64 76 52 68 42 Z" fill="${h}" ${S}/>`;
      head = `<path d="M50 20 C66 20 74 32 74 46 C74 56 71 62 71 70 C71 84 62 91 50 91 C38 91 29 84 29 70 C29 62 26 56 26 46 C26 32 34 20 50 20 Z" fill="${c}" ${S}/>`;
      mid = `<ellipse cx="50" cy="78" rx="17" ry="11" fill="#FFE1EA" ${S2}/>
        <ellipse cx="44" cy="76" rx="2.2" ry="1.6" fill="${INK}" opacity=".7"/><ellipse cx="56" cy="76" rx="2.2" ry="1.6" fill="${INK}" opacity=".7"/>`;
      front = `<path d="M38 31 C38 19 56 16 62 25 C56 24 52 28 50 36 C48 30 44 28 38 31 Z" fill="${h}" ${S}/>
        <path d="M45 24 L50 1 L55 24 Z" fill="#FFD166" ${S}/><path d="M46.8 16 L53.2 14 M46 20.5 L54 18.5" ${S2}/>`;
      Object.assign(G, { L: 39, R: 61, Y: 50, my: 16, by: -4 });
      break;
    case "pumpkin":
      // 골이 진 넓은 호박 + 꼭지 + 잎
      head = `<ellipse cx="50" cy="58" rx="36" ry="28" fill="${c}" ${S}/>
        <path d="M37 32 Q26 58 37 85 M63 32 Q74 58 63 85" fill="none" stroke="${INK}" stroke-width="1.8" opacity=".4"/>`;
      back = `<path d="M47 32 Q46 20 52 14 L57 17 Q51 23 53 32 Z" fill="${h}" ${S}/>
        <path d="M54 22 Q64 12 72 18 Q64 26 54 22 Z" fill="#3FB58A" ${S2}/>`;
      break;
    case "snowman":
      // 하얀 눈덩이 + 까만 모자 + 당근 코 + 목도리
      front = `<rect x="30" y="26" width="40" height="6" rx="3" fill="${INK}"/>
        <rect x="37" y="6" width="26" height="22" rx="3" fill="${INK}"/><rect x="37" y="21" width="26" height="5" fill="${h}"/>
        <path d="M26 76 Q50 89 74 76 L76 85 Q50 98 24 85 Z" fill="${h}" ${S}/><path d="M60 84 L63 97 L70 95 L66 82" fill="${h}" ${S}/>`;
      mid = `<path d="M50 59.5 L64 62.5 L50 65 Z" fill="#FF8A3D" ${S2}/>`;
      Object.assign(G, { Y: 53 });
      break;
  }
  // 표정 (눈 위치·크기·색은 캐릭터에 맞춰요)
  const { L, R, Y, er, eye, my = 0, by = 0, noMouth = false } = G;
  const dot = (x, r = 3.6) => `<circle cx="${x}" cy="${Y}" r="${r * er}" fill="${eye}"/>` +
    (er > 1 ? `<circle cx="${x - r * er * 0.35}" cy="${Y - r * er * 0.35}" r="${r * er * 0.32}" fill="#fff"/>` : "");
  const ES = `stroke="${eye}" stroke-width="2.6" stroke-linecap="round" fill="none"`;
  const arcUp = (x) => `<path d="M${x - 5} ${Y + 1} Q${x} ${Y - 5} ${x + 5} ${Y + 1}" ${ES}/>`;
  const arcDown = (x) => `<path d="M${x - 5} ${Y - 1} Q${x} ${Y + 3} ${x + 5} ${Y - 1}" ${ES}/>`;
  // 볼·입은 캐릭터에 따라 위아래로 옮겨요 (유니콘은 주둥이에 입, 티라노는 이빨 입을 따로 그려서 입 없음)
  const blush = (o) => `<g transform="translate(0 ${by})"><ellipse cx="33" cy="66" rx="5" ry="3" fill="#FF7F9F" opacity="${o}"/><ellipse cx="67" cy="66" rx="5" ry="3" fill="#FF7F9F" opacity="${o}"/></g>`;
  const mouth = (d) => (noMouth ? "" : `<g transform="translate(0 ${my})">${d}</g>`);
  const smileMouth = `<path d="M43 66 Q50 72 57 66" fill="none" ${S}/>`;
  const faces = {
    smile: dot(L) + dot(R) + mouth(smileMouth) + blush(0.35),
    grin: arcUp(L) + arcUp(R) + mouth(`<path d="M41 64 Q50 64 59 64 Q58 76 50 76 Q42 76 41 64 Z" fill="#7A2E3A" ${S}/>`) + blush(0.35),
    wink: dot(L) + arcUp(R) + mouth(smileMouth) + blush(0.35),
    calm: arcDown(L) + arcDown(R) + mouth(`<path d="M46 67 Q50 69.5 54 67" fill="none" ${S}/>`),
    wow: dot(L, 4.2) + dot(R, 4.2) + mouth(`<ellipse cx="50" cy="69" rx="4" ry="5" fill="${INK}"/>`),
    shy: dot(L, 3) + dot(R, 3) + mouth(`<path d="M46 67 Q50 70 54 67" fill="none" ${S}/>`) + blush(0.7),
    sad: dot(L) + dot(R) + mouth(`<path d="M43 70 Q50 64 57 70" fill="none" ${S}/>`)
  };
  const items = {
    none: "",
    beanie: `<path d="M24 40 C24 15 76 15 76 40 Z" fill="#FF7A7A" ${S}/><rect x="21" y="35" width="58" height="9" rx="4.5" fill="#FFB3B3" ${S}/><circle cx="50" cy="14" r="5" fill="#fff" ${S}/>`,
    ribbon: `<path d="M71 30 L60 22 L60 38 Z M71 30 L82 22 L82 38 Z" fill="#FF6F9F" ${S}/><circle cx="71" cy="30" r="3.5" fill="#FF6F9F" ${S}/>`,
    glasses: `<circle cx="${L}" cy="${Y}" r="9" fill="rgba(255,255,255,.25)" ${S}/><circle cx="${R}" cy="${Y}" r="9" fill="rgba(255,255,255,.25)" ${S}/><path d="M${L + 9} ${Y} L${R - 9} ${Y}" ${S}/>`,
    crown: `<path d="M33 32 L35 14 L44 24 L50 10 L56 24 L65 14 L67 32 Z" fill="#FFD166" ${S}/>`,
    flower: [0, 72, 144, 216, 288].map((d) => {
      const r = (d * Math.PI) / 180;
      return `<circle cx="${(29 + Math.cos(r) * 5.5).toFixed(1)}" cy="${(31 + Math.sin(r) * 5.5).toFixed(1)}" r="4.6" fill="#fff" stroke="${INK}" stroke-width="1.8"/>`;
    }).join("") + `<circle cx="29" cy="31" r="3.4" fill="#FFD166" stroke="${INK}" stroke-width="1.8"/>`,
    cap: `<path d="M23 40 C23 15 77 15 77 40 Z" fill="#4D9DFF" ${S}/><path d="M60 38 Q80 34 90 40 Q80 45 60 42 Z" fill="#4D9DFF" ${S}/><circle cx="50" cy="17" r="2.5" fill="${INK}"/>`,
    sunglasses: `<rect x="${L - 10}" y="${Y - 6}" width="19" height="12" rx="5" fill="${INK}" ${S}/><rect x="${R - 9}" y="${Y - 6}" width="19" height="12" rx="5" fill="${INK}" ${S}/><path d="M${L + 9} ${Y - 1} L${R - 9} ${Y - 1}" ${S}/><path d="M${L - 7} ${Y - 3} L${L - 2} ${Y - 3}" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>`,
    cheeks: `<ellipse cx="33" cy="66" rx="7" ry="4.5" fill="#FF5C8A" opacity=".55"/><ellipse cx="67" cy="66" rx="7" ry="4.5" fill="#FF5C8A" opacity=".55"/>`,
    freckles: [[31, 63], [35, 66], [29, 67], [69, 63], [65, 66], [71, 67]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#8D5A3B"/>`).join(""),
    star: `<path d="M73 18 L76.5 25.5 L84.5 26.5 L78.5 32 L80 40 L73 36 L66 40 L67.5 32 L61.5 26.5 L69.5 25.5 Z" fill="#FFD166" ${S}/>`,
    phones: `<path d="M21 56 C21 21 79 21 79 56" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><rect x="13" y="47" width="12" height="20" rx="5" fill="#6C63FF" ${S}/><rect x="75" y="47" width="12" height="20" rx="5" fill="#6C63FF" ${S}/>`
  };
  const all = `${back}${head}${mid}${faces[f]}${front}${items[a]}`;
  // 유령은 살짝 기울여서 떠다니는 느낌을 줘요
  return `<svg class="av" viewBox="0 0 100 100" aria-hidden="true">${k === "ghost" ? `<g transform="rotate(-6 50 58)">${all}</g>` : all}</svg>`;
}

// 예전 이야기는 이모지 아바타예요
const avatarOf = (m) => (m?.avatar ? avatarSVG(m.avatar) : `<span>${esc(m?.emoji || "🙂")}</span>`);

/* ============ 🧠 상태 ============ */
const freshMe = () => ({ name: "", avatar: randomAvatar(), pos: null, answers: ["", "", "", ""] });
let me = freshMe();
let editingPostId = null;   // 수정 중인 이야기 (이 휴대폰에서 쓴 공개 글 또는 비밀번호 확인을 마친 글)
let editingHasPin = false;  // 수정 중인 글에 이미 비밀번호가 있는지 (있으면 비공개로 올릴 때 다시 묻지 않아요)
let specStage = null;       // 단계 이름을 눌러서 보고 있는 설명 (null이면 내 위치 설명)
let allPosts = [];
let filterType = "all";
let deckIdx = 0;

/* ============ 🛠️ 도우미 ============ */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} }
};
let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}
const typeStyle = (i) => `--tc:${TYPES[i].tc};--tbg:${TYPES[i].tbg}`;
const typeIndex = (key) => TYPES.findIndex((t) => t.key === key);
function fmtDate(ts) {
  try {
    const d = ts?.toDate ? ts.toDate() : new Date(ts);
    if (isNaN(d)) return "";
    return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
  } catch { return ""; }
}
// 이야기 속 한 사람의 위치 (예전 이야기는 단계 이름만 있어서 그 단계 자리로 봐요)
function memberPos(m) {
  if (typeof m?.pos === "number" && POSITIONS.includes(m.pos)) return m.pos;
  const i = typeIndex(m?.type);
  return i >= 0 ? i + 1 : null;
}
function posBadge(p, both = false) {
  if (p === null) return "";
  // 한국어 + English 보기: 단계 이름을 두 언어로 (화면 번역이 다시 바꾸지 않게 막아요)
  if (both) {
    const nm = (i) => `${TYPES[i].key} ${TYPES[i].en}`;
    const inner = !isHalf(p) ? `${TYPES[p - 1].emoji} ${nm(p - 1)}`
      : `${TYPES[Math.floor(p) - 1].emoji} ${nm(Math.floor(p) - 1)} · ${TYPES[Math.floor(p)].emoji} ${nm(Math.floor(p))} 사이 (in between)`;
    return `<span class="pos-badge notranslate" translate="no" style="${typeStyle(isHalf(p) ? Math.floor(p) - 1 : p - 1)}">${inner}</span>`;
  }
  if (!isHalf(p)) { const i = p - 1; return `<span class="pos-badge" style="${typeStyle(i)}">${TYPES[i].emoji} <span>${TYPES[i].key}</span></span>`; }
  const a = Math.floor(p) - 1, b = a + 1;
  return `<span class="pos-badge" style="${typeStyle(a)}">${TYPES[a].emoji} <span>${TYPES[a].key}</span> · ${TYPES[b].emoji} <span>${TYPES[b].key}</span> <span>사이</span></span>`;
}
const miniSpec = (p) => `<div class="mini-spec">${TYPES.map((_, i) => `<i style="${typeStyle(i)}"></i>`).join("")}${p !== null ? `<span class="dot" style="left:${posLeft(p)}%"></span>` : ""}</div>
  <div class="mini-labels">${TYPES.map((t) => `<span>${t.key}</span>`).join("")}</div>`;

// 🔐 내 글 비밀번호 = 숫자 4자리 (아무 숫자나, 예: 0828). 그대로 저장하지 않고 암호처럼 바꿔서 저장해요.
const PIN_RE = /^\d{4}$/;
const randomSalt = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("");
async function hashPin(pin, salt) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${pin}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const pinInputHTML = (id) => `<input type="tel" inputmode="numeric" maxlength="4" class="pin-input notranslate" translate="no" id="${id}" autocomplete="off" aria-label="비밀번호 숫자 4자리">`;
function bindPinInput(el) { el.addEventListener("input", () => { el.value = el.value.replace(/\D/g, "").slice(0, 4); }); }


/* ============ 🌐 언어 (한국어 · English) ============ */
const UI_LANGS = [["ko", "한국어"], ["en", "English"]];
const phoneKo = () => (navigator.languages || [navigator.language || ""]).some((l) => /^ko(-|$)/i.test(l || ""));
let uiLang = store.get("ui-lang", null) || (phoneKo() ? "ko" : "en");
if (!UI_LANGS.some(([c]) => c === uiLang)) { uiLang = "en"; store.set("ui-lang", uiLang); }
const langGridHTML = () => `<div class="lang-grid notranslate" translate="no">${UI_LANGS.map(([c, n]) =>
  `<button type="button" data-ui-lang="${c}" class="${c === uiLang ? "on" : ""}">${n}</button>`).join("")}</div>`;
const currentLang = () => uiLang;
function langName(code, inLang = uiLang === "ko" ? "ko" : "en") {
  try { return new Intl.DisplayNames([inLang], { type: "language" }).of(code) || code; } catch { return code; }
}

/* ============ 🔤 이야기 번역 ============ */
// 답변을 하나씩 따로 보내 언어를 각각 알아낸 뒤 번역해요.
let trMode = store.get("tr-mode", "orig");
if (!["orig", "ko", "en", "both"].includes(trMode)) trMode = "orig";
// 번역 기억. 12/6: 여러 언어를 한 묶음으로 보내 언어를 잘못 알아본 결과가 남아 있어서 새 이름으로 다시 시작해요
store.del("tr-cache");
const trCache = new Map(store.get("tr-cache-2", []));
let saveTimer;
function saveTrCache() { clearTimeout(saveTimer); saveTimer = setTimeout(() => store.set("tr-cache-2", [...trCache.entries()].slice(-2500)), 400); }
const trKey = (tl, sl, text) => (sl === "auto" ? `${tl}|${text}` : `${tl}|${sl}>${text}`);
const inflight = new Map();

// Google 번역 서버가 요청이 많다고 잠시 막으면(google.com/sorry로 보냄) 브라우저에는 '연결 실패'로만 보여요.
// 인터넷은 되는데 실패하면 막힌 것으로 보고, 잠시 동안 요청을 보내지 않아요 (계속 보내면 더 오래 막혀요)
const TR_PAUSE = 60000;
let trBlockedUntil = 0;
const trErr = (msg) => Object.assign(new Error(msg), { busy: msg === "busy", offline: msg === "offline" });
async function fetchTr(texts, tl, sl) {
  if (!navigator.onLine) throw trErr("offline");
  if (Date.now() < trBlockedUntil) throw trErr("busy");
  let res;
  try {
    res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${encodeURIComponent(tl)}&dt=t`, {
      method: "POST", body: new URLSearchParams({ q: texts.join("\n") })
    });
  } catch {
    if (!navigator.onLine) throw trErr("offline");
    trBlockedUntil = Date.now() + TR_PAUSE; throw trErr("busy");
  }
  if (res.status === 429 || res.status === 403) { trBlockedUntil = Date.now() + TR_PAUSE; throw trErr("busy"); }
  if (!res.ok) throw new Error(`translate ${res.status}`);
  const d = await res.json();
  const src = d?.[2] || (sl === "auto" ? "" : sl);
  const full = (d?.[0] || []).map((s) => s?.[0] || "").join("");
  if (!full.trim()) throw new Error("empty translation");
  if (texts.length === 1) return [{ t: full, src }];
  const lines = full.split("\n");
  if (lines.length !== texts.length) throw new Error("line mismatch");
  return lines.map((t) => ({ t: t.trim(), src }));
}
// 인터넷이 잠깐 끊기거나 서버가 바쁠 때는 조금 기다렸다가 두 번 더 시도해요
async function fetchTrRetry(texts, tl, sl) {
  for (let i = 0; ; i++) {
    try { return await fetchTr(texts, tl, sl); }
    catch (err) {
      if (i >= 2 || err.busy || err.offline || err.message === "line mismatch") throw err;
      await new Promise((r) => setTimeout(r, i ? 2000 : 700));
    }
  }
}
// 번역기에 맡기지 않는 답: 글자가 없는 답(숫자·이모지만)은 그대로, 아주 짧은 흔한 답은 정해 둔 말로
// (번역기는 "OK" → "승인", "No" → "아니"처럼 짧은 낱말을 어색하게 옮겨요)
const SHORT_EN = { none: "없어요", nothing: "없어요", no: "없어요", nope: "없어요", "n/a": "없어요", "not yet": "아직 없어요",
  ok: "괜찮아요", okay: "괜찮아요", yes: "네", hi: "안녕하세요", hello: "안녕하세요",
  "i don't know": "잘 모르겠어요", "i dont know": "잘 모르겠어요", idk: "잘 모르겠어요", "not sure": "잘 모르겠어요" };
const SHORT_KO = { "없어요": "None", "없음": "None", "없다": "None", "없습니다": "None", "없어": "None", "없네요": "None",
  "아직 없어요": "Not yet", "아직": "Not yet", "모르겠어요": "I'm not sure", "잘 모르겠어요": "I'm not sure",
  "네": "Yes", "예": "Yes", "아니요": "No", "괜찮아요": "I'm okay" };
function quickTr(text, tl) {
  if (!text.replace(/[\s\d\p{P}\p{S}]/gu, "")) return { t: text, src: "" };
  const k = text.trim().toLowerCase().replace(/[.!~…]+$/, "").trim();
  if (SHORT_EN[k]) return { t: tl === "ko" ? SHORT_EN[k] : text, src: "en" };
  if (SHORT_KO[k]) return { t: tl === "en" ? SHORT_KO[k] : text, src: "ko" };
  return null;
}
function translateMany(texts, tl, sl = "auto") {
  const out = new Array(texts.length), todo = [];
  texts.forEach((x, i) => {
    const k = trKey(tl, sl, x);
    const quick = sl === "auto" && (tl === "ko" || tl === "en") ? quickTr(x, tl) : null;
    if (quick) out[i] = Promise.resolve(quick);
    else if (trCache.has(k)) out[i] = Promise.resolve(trCache.get(k));
    else if (inflight.has(k)) out[i] = inflight.get(k);
    else todo.push(i);
  });
  const chunks = [];
  let chunk = [], len = 0;
  // 원래 언어를 Google이 알아보게 할 때(auto)는 하나씩 따로 보내요.
  // 묶어 보내면 묶음 전체를 한 언어로 봐서, 영어 답이 한국어 묶음에 섞이면 '한국어'로 잘못 알아봐요
  const maxN = sl === "auto" ? 1 : 40;
  for (const i of todo) {
    if (chunk.length && (len + texts[i].length > 1500 || chunk.length >= maxN)) { chunks.push(chunk); chunk = []; len = 0; }
    chunk.push(i); len += texts[i].length + 1;
  }
  if (chunk.length) chunks.push(chunk);
  for (const c of chunks) {
    const strs = [...new Set(c.map((i) => texts[i]))];
    // PC용 크롬이면 먼저 이 컴퓨터 안의 번역기로, 안 되면(지원 안 하는 언어 등) Google 번역으로
    const google = (s) => fetchTrRetry([s], tl, sl).then((r) => r[0]);
    const one = () => Promise.all(strs.map((s) => (sl === "auto" && LOCAL_OK ? localTranslate(s, tl).catch(() => google(s)) : google(s))));
    // 막혔거나 인터넷이 끊겼으면 하나씩 다시 보내지 않아요
    const p = (strs.length > 1 && !strs.some((s) => s.includes("\n"))
      ? fetchTr(strs, tl, sl).catch((err) => (err.busy || err.offline ? Promise.reject(err) : one())) : one())
      .then((rs) => { rs.forEach((r, j) => trCache.set(trKey(tl, sl, strs[j]), r)); saveTrCache(); return rs; })
      .finally(() => strs.forEach((s) => inflight.delete(trKey(tl, sl, s))));
    strs.forEach((s, j) => inflight.set(trKey(tl, sl, s), p.then((rs) => rs[j])));
    c.forEach((i) => (out[i] = inflight.get(trKey(tl, sl, texts[i]))));
  }
  return out;
}
const translateText = (text, tl) => translateMany([text], tl)[0];

// 저장된 번역: 글의 tr = { orig: 원문 답 4개, ko: [...], en: [...], src: [...] }
// - 올릴 때 쓴 사람의 기기가 번역에 성공하면 같이 저장해요 (pretranslate)
// - PC용 크롬(모니터)은 번역이 없는 글을 이 컴퓨터 안에서 번역해서 저장해 줘요 (backfillTr)
// 모두의 이야기는 저장된 번역을 꺼내 보여 줘서, 휴대폰도 번역 서버에 묻지 않아요.
// orig와 지금 답이 다르면(고친 글) 그 번역은 쓰지 않아요.
const TR_LANGS = ["ko", "en"];

/* 💻 이 컴퓨터 안의 번역기 (PC용 크롬 138 이상). 번역 서버에 묻지 않아서 막히지 않고, 글이 밖으로 나가지 않아요.
   처음 한 번은 언어별 번역 파일을 받아야 해요 → 이야기 번역 창의 [이 컴퓨터에서 번역 준비하기] */
const LOCAL_OK = "Translator" in self && "LanguageDetector" in self;
// 크롬 번역기가 지원하는 언어 중 이주민이 많이 쓰는 언어 (필리핀어·몽골어·우즈베크어·네팔어 등은 지원 안 함 → Google 번역)
const LOCAL_LANGS = ["ko", "en", "vi", "zh", "zh-Hant", "ja", "th", "id", "ru", "hi", "bn", "es", "fr", "ar", "tr", "uk", "pt", "de"];
const localCode = (c) => {
  c = String(c || "");
  if (/^zh/i.test(c)) return /hant|tw|hk|mo/i.test(c) ? "zh-Hant" : "zh";
  return c.split("-")[0].toLowerCase();
};
let detectorP = null;
const localTrs = new Map();
function getDetector() {
  if (!detectorP) detectorP = LanguageDetector.create().catch((e) => { detectorP = null; throw e; });
  return detectorP;
}
function localPair(src, tl) {
  const k = `${src}>${tl}`;
  if (!localTrs.has(k)) localTrs.set(k, Translator.availability({ sourceLanguage: src, targetLanguage: tl })
    .then((a) => { if (a !== "available") throw trErr("not-ready"); return Translator.create({ sourceLanguage: src, targetLanguage: tl }); })
    .catch((e) => { localTrs.delete(k); throw e; }));
  return localTrs.get(k);
}
// 크롬의 언어 알아보기는 아주 짧은 낱말에서 자주 틀려요 (예: "응원" → 아이슬란드어, "쉼" → 중국어).
// 그래서 글자 모양으로 확실한 언어(한글·일본 가나·태국 글자)는 먼저 정하고, 나머지만 크롬에게 물어요
function guessLang(text, found) {
  const letters = text.replace(/[\s\d\p{P}\p{S}]/gu, "");
  const share = (re) => (letters.match(re) || []).length / (letters.length || 1);
  if (share(/[가-힣ㄱ-ㆎ]/g) >= 0.5) return "ko";
  if (share(/[぀-ヿ]/g) > 0) return "ja";
  if (share(/[฀-๿]/g) >= 0.5) return "th";
  const [best] = found;
  if (best && best.detectedLanguage !== "und" && best.confidence >= 0.3) return best.detectedLanguage;
  // "Hi", "OK"처럼 짧은 영어: 영어가 두 번째 안에 있고 영어 글자만 있으면 영어로 봐요
  if (/^[\x20-\x7e]+$/.test(text) && found.slice(0, 2).some((x) => x.detectedLanguage === "en")) return "en";
  return null;
}
async function localTranslate(text, tl) {
  const quick = quickTr(text, tl);
  if (quick) return quick;
  const lang = guessLang(text, await (await getDetector()).detect(text));
  if (!lang) throw trErr("unknown-lang");
  const src = localCode(lang);
  if (src === tl) return { t: text, src: lang };
  // 바로 가는 번역 파일이 없으면 영어를 거쳐요 (예: 베트남어 → 영어 → 한국어). 그래서 언어마다 '그 언어↔영어' 파일 하나면 돼요
  const want = (e) => { if (LOCAL_LANGS.includes(src)) wantLangs.add(src); throw e; };
  const direct = await localPair(src, tl).catch(() => null);
  let t;
  if (direct) t = await direct.translate(text);
  else if (src !== "en" && tl !== "en") {
    const toEn = await localPair(src, "en").catch(want);
    t = await (await localPair("en", tl)).translate(await toEn.translate(text));
  } else t = await (await localPair(src, tl).catch(want)).translate(text);
  if (!t || !t.trim()) throw new Error("empty translation");
  return { t, src: lang };
}
async function localStatus() {
  if (!LOCAL_OK) return "none";
  try {
    const a = await Promise.all([["ko", "en"], ["en", "ko"]].map(([s, t]) => Translator.availability({ sourceLanguage: s, targetLanguage: t })));
    return a.every((x) => x === "available") ? "ready" : "not";
  } catch { return "none"; }
}
// 번역 파일은 언어마다 하나예요 (영어를 받으면 한국어↔영어가 같이 준비돼요).
// 크롬은 화면을 한 번 누를 때 언어 하나만 받게 해 줘요 → 반드시 누른 그 순간에 불러야 해요
const pairFor = (code) => ({ sourceLanguage: code, targetLanguage: code === "en" ? "ko" : "en" });
async function langReady(code) {
  try { return (await Translator.availability(pairFor(code))) === "available"; } catch { return false; }
}
function prepLang(code) {
  store.set("local-tr", true);  // 이 컴퓨터는 모니터로 쓰기로 함 → 아래 '자동 받기'를 켜요
  return Translator.create(pairFor(code)).then(() => true, (e) => { console.warn("번역 파일 받기 실패", code, e); return false; });
}
// 자동 받기: 준비 버튼을 누른 컴퓨터에서, 아직 받지 않은 언어의 글이 있으면 화면을 누를 때(◀ ▶ 등) 그 언어를 받아요
const wantLangs = new Set();
document.addEventListener("click", () => {
  if (!LOCAL_OK || !wantLangs.size || !store.get("local-tr", false)) return;
  const code = wantLangs.values().next().value;
  wantLangs.delete(code);
  prepLang(code).then((ok) => { if (ok) { backfillTr(); if (trMode !== "orig") applyTranslations(); } });
}, true);
async function pretranslate(answers) {
  const idx = answers.map((a, i) => (a ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return null;
  const texts = idx.map((i) => answers[i]);
  const run = Promise.all(TR_LANGS.map((tl) => Promise.allSettled(translateMany(texts, tl))));
  const res = await Promise.race([run, new Promise((r) => setTimeout(r, 6000, null))]);
  if (!res) return null;
  const tr = { orig: answers.slice(), ko: answers.map(() => ""), en: answers.map(() => ""), src: answers.map(() => "") };
  let ok = false;
  res.forEach((rs, li) => rs.forEach((r, j) => {
    if (r.status !== "fulfilled" || !r.value?.t) return;
    const k = idx[j];
    tr[TR_LANGS[li]][k] = r.value.t;
    if (!tr.src[k]) tr.src[k] = r.value.src || "";
    ok = true;
  }));
  return ok ? tr : null;
}
// 서버에서 받은 글의 저장된 번역을 번역 기억(trCache)에 넣어요 → 볼 때 번역 서버에 묻지 않아요
const postAnswers = (p) => (((p.family || [])[0] || {}).answers || []).map((a) => a || "");
// 이 글의 답 하나(i)에 맞는 저장된 번역 (예전 형식 family[0].tr도 읽어요)
function storedTrAt(p, i) {
  const a = postAnswers(p)[i];
  const tr = p.tr && p.tr.orig?.[i] === a ? p.tr : ((p.family || [])[0] || {}).tr;
  return tr && TR_LANGS.every((tl) => tr[tl]?.[i]) ? tr : null;
}
const hasFullTr = (p) => postAnswers(p).every((a, i) => !a || storedTrAt(p, i));
function useStoredTr(posts) {
  for (const p of posts) postAnswers(p).forEach((a, i) => {
    const tr = a && storedTrAt(p, i);
    if (tr) TR_LANGS.forEach((tl) => trCache.set(trKey(tl, "auto", a), { t: tr[tl][i], src: tr.src?.[i] || "" }));
  });
}
// PC용 크롬(모니터): 번역이 없는 글을 이 컴퓨터 안에서 번역해 저장해 줘요 → 휴대폰에서도 바로 번역이 보여요.
// 이 컴퓨터 안 번역기로만 해요 (Google 번역 서버에 요청을 몰아 보내지 않게)
const trSaveTried = new Set();
let backfilling = false, backfillAgain = false;
async function backfillTr() {
  if (!LOCAL_OK || (await localStatus()) !== "ready") return;
  if (backfilling) { backfillAgain = true; return; }
  backfilling = true;
  try {
    do {
      backfillAgain = false;
      for (const p of allPosts) {
        const answers = postAnswers(p);
        if (!answers.some(Boolean) || hasFullTr(p)) continue;
        const sig = p.id + "|" + answers.join("\u0001");
        if (trSaveTried.has(sig)) continue;
        trSaveTried.add(sig);
        const tr = { orig: answers, ko: answers.map(() => ""), en: answers.map(() => ""), src: answers.map(() => "") };
        try {
          for (const [i, a] of answers.entries()) {
            if (!a) continue;
            for (const tl of TR_LANGS) {
              const r = await localTranslate(a, tl);
              tr[tl][i] = r.t; tr.src[i] = tr.src[i] || r.src;
              trCache.set(trKey(tl, "auto", a), r);
            }
          }
        } catch { continue; }  // 이 컴퓨터가 지원하지 않는 언어가 있으면 저장하지 않아요
        saveTrCache();
        try { await updateDoc(doc(db, "posts", p.id), { tr }); }
        catch (err) { console.warn("번역 저장 실패", err); }
      }
    } while (backfillAgain);
  } finally { backfilling = false; }
}

/* ============ 🌐 앱 화면 번역 ============ */
// 화면의 글자를 하나씩 찾아 고른 언어로 바꿔요. 새로 생기는 글자도 자동으로 바꿔요.
const tState = new WeakMap(), aState = new WeakMap();
const TR_ATTRS = ["placeholder", "aria-label"];
function skipEl(el) {
  const c = el.closest('[translate="no"], .notranslate, script, style, textarea, svg');
  return !!c && c !== document.documentElement;
}
// skipBlocks: 문장 덩어리 안의 글자는 덩어리째 번역하니까 하나씩 따로 번역하지 않아요 (조각 번역 방지)
function collectItems(skipBlocks = false) {
  const items = [];
  const memo = new Map();
  const inBlock = (el) => {
    for (let a = el; a && a !== document.body; a = a.parentElement) {
      if (!memo.has(a)) memo.set(a, isSentenceBlock(a) && !hasNoTr(a));
      if (memo.get(a)) return true;
    }
    return false;
  };
  const add = (st, valid, set, auto, el) => {
    if (!/\p{L}/u.test(st.orig)) return;
    const m = st.orig.match(/^(\s*)([\s\S]*?)(\s*)$/);
    items.push({ st, valid, set, auto, el, pre: m[1], core: m[2], post: m[3] });
  };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const p = n.parentElement;
    if (!p || skipEl(p) || p.closest("[data-tr-dict]") || (skipBlocks && inBlock(p))) continue;
    let st = tState.get(n);
    if (!st || n.nodeValue !== st.shown) { st = { orig: n.nodeValue, shown: n.nodeValue }; tState.set(n, st); }
    add(st, () => tState.get(n) === st && n.nodeValue === st.shown, (s) => { st.shown = s; n.nodeValue = s; }, !!p.closest(".qb"), p);
  }
  document.body.querySelectorAll("[placeholder], [aria-label]").forEach((el) => {
    if (skipEl(el)) return;
    let m = aState.get(el);
    if (!m) aState.set(el, (m = {}));
    TR_ATTRS.forEach((a) => {
      const v = el.getAttribute(a);
      if (v === null) return;
      let st = m[a];
      if (!st || v !== st.shown) m[a] = st = { orig: v, shown: v };
      add(st, () => m[a] === st && el.getAttribute(a) === st.shown, (s) => { st.shown = s; el.setAttribute(a, s); }, false, null);
    });
  });
  return items;
}
/* ============ 📚 검수한 번역 사전 (i18n/<언어>.json) ============ */
// 사전에 있는 문장은 사전대로, 없는 글자만 Google 번역으로 바로 번역해요. (원문 목록: i18n/source.json)
const dicts = new Map();
async function loadDict(tl) {
  if (!dicts.has(tl)) dicts.set(tl, fetch(`i18n/${tl}.json`).then((r) => (r.ok ? r.json() : null))
    .then((o) => (o ? new Map(Object.entries(o)) : null)).catch(() => null));
  return dicts.get(tl);
}
const normKey = (s) => String(s).replace(/\s+/g, " ").trim();
const HANGUL = /[가-힣]/;
const INLINE_TAGS = new Set(["B", "STRONG", "SMALL", "SPAN", "BR", "I", "EM"]);
function isBlockOnly(el) {
  if (!el.firstElementChild || ["SCRIPT", "STYLE", "TEXTAREA"].includes(el.tagName)) return false;
  for (const c of el.querySelectorAll("*")) {
    if (!INLINE_TAGS.has(c.tagName) || c.id || c.matches(".qb")) return false;
  }
  return HANGUL.test(el.textContent);
}
const isSentenceBlock = (el) => isBlockOnly(el) && !(el.parentElement && isBlockOnly(el.parentElement));
// 번역하면 안 되는 부분(별명·버튼 모양 등)이 든 덩어리는 통째로 Google에 보내지 않아요 (사전에 있을 때만 바꿔요)
const hasNoTr = (el) => !!el.querySelector('[translate="no"], .notranslate');
// 🔢 영어 규칙: 숫자가 바뀌는 문장·단계 이름이 든 칸은 사전 대신 규칙으로 바꿔요
const EN_STAGE = { 주변화: "Marginalization", 분리: "Separation", 동화: "Assimilation", 통합: "Integration" };
// 좁은 칸(막대 아래 이름표 등)용: 칸이 모자랄 때만 이 자리에서 하이픈(-)으로 나뉘어요 (­ = 보이지 않는 나눔 표시)
const EN_STAGE_SHY = { 주변화: "Mar­gin­al­i­za­tion", 분리: "Sep­a­ra­tion", 동화: "As­sim­i­la­tion", 통합: "In­te­gra­tion" };
const ST = "(주변화|분리|동화|통합)";
function enRule(s) {
  let m;
  const people = (n) => (n === "1" ? "1 person" : `${n} people`);
  if ((m = s.match(/^지금 (\d+)명의 이야기가 모여 있어요\.$/))) return `${people(m[1])} shared a story so far.`;
  if ((m = s.match(/^지금까지 <b>(\d+)명<\/b>이 이야기를 나눴어요\.$/))) return `So far, <b>${people(m[1])}</b> shared a story.`;
  if ((m = s.match(/^(\d+)번 질문에 답해 주세요$/))) return `Please answer question ${m[1]}`;
  if ((m = s.match(/^전체 <b>(\d+)<\/b>$/))) return `All <b>${m[1]}</b>`;
  if ((m = s.match(/^(🤍|❤️) 공감 (\d+)$/))) return `${m[1]} Me too ${m[2]}`;
  if ((m = s.match(/^색 (#[0-9A-Fa-f]{6})$/))) return `Color ${m[1]}`;
  if ((m = s.match(/^번역 중… (\d+)\/(\d+)$/))) return `Translating… ${m[1]}/${m[2]}`;
  if ((m = s.match(/^(\d+)개 번역 실패$/))) return `${m[1]} could not be translated`;
  if ((m = s.match(/^원문 · (.+)$/))) return `Original · ${m[1]}`;
  if ((m = s.match(/^지금은 <b>(비공개|공개)<\/b> 상태예요\.$/))) return `This story is <b>${m[1] === "공개" ? "public" : "private"}</b> now.`;
  if ((m = s.match(new RegExp(`^${ST}와 ${ST} 사이(?: (\\d+)개)?$`)))) return `Between ${EN_STAGE[m[1]]} and ${EN_STAGE[m[2]]}${m[3] ? `: ${m[3]}` : ""}`;
  if ((m = s.match(new RegExp(`^${ST} (\\d+)개$`)))) return `${EN_STAGE[m[1]]}: ${m[2]}`;
  // 단계 이름이 든 칸 (막대 이름표·자리 표시·설명 머리): 이름만 바꿔서 한글이 하나도 안 남으면 써요
  const t = s.replace(new RegExp(ST, "g"), (w) => EN_STAGE_SHY[w]).replace(/사이/g, "(in between)")
    .replace(/내 위치/g, "My spot").replace(/<b>(\d+)<\/b>개/g, "<b>$1</b>");
  return HANGUL.test(t) ? null : t;
}
const ruleTr = (tl, s) => (tl === "en" ? enRule(s) : null);
// 사전에도 규칙에도 없는 문장 덩어리는 조각내지 않고 문장 통째로 Google 번역해요
const autoBlocks = new Map();
const blockTr = (tl, dict, key) => (tl === "ko" ? null : dict?.get(key) ?? ruleTr(tl, key) ?? autoBlocks.get(`${tl}|${key}`) ?? null);
const bState = new WeakMap();
function applyDictBlocks(tl, dict) {
  const pending = new Map();
  for (const el of document.body.querySelectorAll("*")) {
    if (skipEl(el)) continue;
    const st = bState.get(el);
    if (st && el.dataset.trDict) {
      if (el.innerHTML === st.shown) {
        const want = blockTr(tl, dict, st.key);
        if (want == null) { el.innerHTML = st.orig; delete el.dataset.trDict; bState.delete(el); }
        else if (want !== st.tr) { el.innerHTML = want; st.tr = want; st.shown = el.innerHTML; }
        continue;
      }
      delete el.dataset.trDict; bState.delete(el);
    }
    if (tl === "ko" || el.closest("[data-tr-dict]") || !isSentenceBlock(el)) continue;
    const key = normKey(el.innerHTML), tr = blockTr(tl, dict, key);
    if (tr == null) { if (!hasNoTr(el)) pending.set(key, normKey(el.textContent)); continue; }
    const orig = el.innerHTML;
    el.innerHTML = tr;
    el.dataset.trDict = "1";
    bState.set(el, { orig, key, tr, shown: el.innerHTML });
  }
  if (!pending.size) return;
  const keys = [...pending.keys()];
  Promise.allSettled(translateMany(keys.map((k) => pending.get(k)), tl, "ko")).then((rs) => {
    rs.forEach((r, i) => r.status === "fulfilled" && r.value?.t && autoBlocks.set(`${tl}|${keys[i]}`, esc(r.value.t)));
    if (uiLang === tl && rs.some((r) => r.status === "fulfilled")) applyDictBlocks(tl, dict);
  });
}
function seedDictTexts(tl, dict) {
  if (!dict || dict.__seeded) return;
  for (const [k, v] of dict) if (!k.includes("<")) trCache.set(trKey(tl, "ko", k), { t: v, src: "ko" });
  dict.__seeded = true;
}
async function translatePage() {
  const tl = uiLang;
  const dict = tl === "ko" ? null : await loadDict(tl);
  if (uiLang !== tl) return;
  applyDictBlocks(tl, dict);
  const items = collectItems(tl !== "ko");
  if (tl === "ko") { items.forEach((it) => it.st.shown !== it.st.orig && it.set(it.st.orig)); return; }
  const apply = (it, t) => { if (uiLang === tl && it.valid()) { const s = it.pre + t + it.post; if (s !== it.st.shown) it.set(s); } };
  // 규칙으로 바꿀 수 있는 글자(숫자가 든 문장·단계 이름)는 바로 바꿔요
  const left = items.filter((it) => { if (it.auto) return true; const r = ruleTr(tl, it.core); if (r == null) return true; apply(it, r); return false; });
  const ui = left.filter((it) => !it.auto), answers = left.filter((it) => it.auto);
  seedDictTexts(tl, dict);
  await seedTypeNames(tl);
  const ps = translateMany(ui.map((it) => it.core), tl, "ko").map((p, i) => p.then((r) => apply(ui[i], r.t)));
  answers.forEach((it) => ps.push(translateText(it.core, tl).then((r) => {
    const same = !r.src || r.src.split("-")[0] === tl.split("-")[0];
    apply(it, same ? it.core : r.t);
  })));
  return Promise.allSettled(ps);
}
// 단계 이름(동화·분리…)은 한 단어라 잘못 번역되기 쉬워서, 영어 이름(Assimilation…)을 써요
async function seedTypeNames(tl) {
  if (TYPES.every((t) => trCache.has(trKey(tl, "ko", t.key)))) return;
  const rs = await Promise.allSettled(translateMany(TYPES.map((t) => t.en), tl, "en"));
  rs.forEach((r, i) => r.status === "fulfilled" && trCache.set(trKey(tl, "ko", TYPES[i].key), { t: r.value.t, src: "ko" }));
}
// 🧺 번역할 글자 모으기 (개발용: 주소 끝에 ?harvest)
if (new URLSearchParams(location.search).has("harvest")) {
  const seen = new Map();
  const ctxOf = (el) => normKey((el.closest("p, li, h1, h2, h3, dt, dd, summary, button, label, .toast, div") || el).textContent).slice(0, 300);
  window.__harvest = () => {
    for (const el of document.body.querySelectorAll("*")) {
      if (skipEl(el) || el.closest("[data-tr-dict], .qb, .f-chip, #board-count, .post-head") || !isSentenceBlock(el)) continue;
      const k = normKey(el.innerHTML);
      if (!seen.has(k)) seen.set(k, { key: k, kind: "html", ctx: ctxOf(el.parentElement || el) });
    }
    const inBlock = (el) => { for (let a = el; a && a !== document.body; a = a.parentElement) if (isSentenceBlock(a)) return true; return false; };
    collectItems().forEach((it) => {
      if (it.auto || !HANGUL.test(it.core) || (it.el && inBlock(it.el))) return;
      const k = normKey(it.core);
      if (!seen.has(k)) seen.set(k, { key: k, kind: "text", ctx: it.el ? ctxOf(it.el) : "(입력칸 안내 글자)" });
    });
    return seen.size;
  };
  window.__harvestDump = () => [...seen.values()];
  // 평소에는 열기 어려운 창(안내 책자·완료 창)도 모을 수 있게 열어 줘요 (글은 올리지 않아요)
  window.__openGuide = (name) => openGuide(name);
  window.__openDone = (editing, isPrivate) => openDoneSheet(normAv(me.avatar), editing, isPrivate);
  window.__openPin = () => openPinSheet();
}

let pageTimer;
new MutationObserver(() => {
  if (uiLang === "ko") return;
  clearTimeout(pageTimer); pageTimer = setTimeout(translatePage, 60);
}).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: TR_ATTRS });

function applyLangAttrs() {
  const h = document.documentElement;
  h.lang = uiLang;
  // 상단 언어 버튼: 지금 언어 이름(그 언어로) + 짧은 코드(작은 화면용)
  const cur = UI_LANGS.find(([c]) => c === uiLang);
  $("#ln-name").textContent = cur?.[1] || uiLang;
  $("#ln-code").textContent = uiLang.split("-")[0].toUpperCase();
  if (uiLang === "ko") h.removeAttribute("translate"); else h.setAttribute("translate", "no");
}
async function setUiLang(code) {
  if (code === uiLang) return;
  uiLang = code; store.set("ui-lang", code);
  applyLangAttrs();
  $$("[data-ui-lang]").forEach((b) => b.classList.toggle("on", b.dataset.uiLang === code));
  await translatePage();
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-ui-lang]");
  if (b) setUiLang(b.dataset.uiLang);
});

// 이야기 번역: 작은 버튼 → 누르면 고르는 창 (원문 / 한국어 / English)
// '다른 언어도 준비하기' 버튼 칸: 나중에 다시 작업하려고 잠시 숨김 (true로 바꾸면 다시 보여요)
const SHOW_MORE_LANGS = false;
const TR_OPTS = [{ v: "orig", label: "원문" }, { v: "ko", label: "한국어" }, { v: "en", label: "English" }, { v: "both", label: "한국어 + English" }];
function renderTrSeg() { $("#tr-cur").textContent = TR_OPTS.find((o) => o.v === trMode)?.label || "원문"; }
$("#tr-btn").onclick = () => {
  openSheet(`<h3>이야기 번역</h3>
    <p class="muted center">여러 나라 언어로 쓴 이야기를 한 언어로 모아 봐요. (Google 번역)</p>
    <p class="muted center"><b>한국어 + English</b>는 두 언어를 함께 보여 줘요. 모니터로 함께 볼 때 좋아요.</p>
    <div class="action-list">${TR_OPTS.map((o) =>
      `<button type="button" class="btn ${o.v === trMode ? "btn-primary" : "btn-soft"}" data-tr="${o.v}">${o.label}</button>`).join("")}</div>
    ${LOCAL_OK ? `<div class="local-tr">
      <div class="field-label">이 컴퓨터에서 번역하기</div>
      <p class="muted">PC용 크롬은 번역 서버 없이 이 컴퓨터 안에서 번역할 수 있어요. 막히지 않아요. 큰 화면에 띄울 컴퓨터에서 행사 전에 한 번 눌러 주세요.</p>
      <button type="button" class="btn btn-soft" id="local-prep">이 컴퓨터에서 번역 준비하기</button>
      <p class="muted center" id="local-st" aria-live="polite"></p>
      ${SHOW_MORE_LANGS ? `<div class="field-label local-more">다른 언어도 준비하기 (누를 때마다 한 언어씩)</div>
      <div class="local-langs notranslate" translate="no">${LOCAL_LANGS.filter((c) => c !== "ko" && c !== "en").map((c) =>
        `<button type="button" class="lang-chip" data-local-lang="${c}">${esc(langName(c))}</button>`).join("")}</div>` : ""}
    </div>` : ""}`);
  $$("#sheet-body [data-tr]").forEach((b) => (b.onclick = () => {
    trMode = b.dataset.tr; store.set("tr-mode", trMode);
    closeSheet(); renderTrSeg(); renderFeed();
  }));
  const prep = $("#local-prep"), st = $("#local-st");
  if (!prep) return;
  const READY = "✅ 이 컴퓨터에서 번역할 수 있어요";
  const after = () => { backfillTr(); if (trMode !== "orig") applyTranslations(); };
  const showChips = () => $$("#sheet-body [data-local-lang]").forEach(async (b) => b.classList.toggle("on", await langReady(b.dataset.localLang)));
  localStatus().then((s) => { if (st.isConnected && !st.textContent) st.textContent = s === "ready" ? READY : "아직 준비하지 않았어요"; });
  showChips();
  // 기본: 영어 파일 하나로 한국어↔영어가 준비돼요
  prep.onclick = () => {
    prep.disabled = true;
    st.textContent = "준비 중…";
    prepLang("en").then(async () => {
      prep.disabled = false;
      const ok = (await localStatus()) === "ready";
      if (st.isConnected) st.textContent = ok ? READY : "준비하지 못했어요. 크롬을 최신으로 업데이트해 주세요";
      if (ok) after();
    });
  };
  $$("#sheet-body [data-local-lang]").forEach((b) => (b.onclick = () => {
    if (b.classList.contains("on")) return;
    b.classList.add("busy");
    prepLang(b.dataset.localLang).then(async (ok) => {
      b.classList.remove("busy");
      b.classList.toggle("on", ok && (await langReady(b.dataset.localLang)));
      if (ok) after();
    });
  }));
};

const NT = (s) => `<span translate="no" class="notranslate">${esc(s)}</span>`;
const baseLang = (c) => (c || "").toLowerCase().split("-")[0];
// 한국어 + English 보기: 한 답변을 두 언어로 나란히. 쓴 사람의 언어는 '원문', 나머지는 '번역'이라고 표시해요
async function bothHTML(orig) {
  const [rKo, rEn] = await Promise.all([translateText(orig, "ko"), translateText(orig, "en")]);
  const src = baseLang(rKo.src || rEn.src);
  const tag = (name, isOrig) => `<span class="bi-tag notranslate" translate="no">${name} · ${isOrig ? (name === "English" ? "Original" : "원문") : (name === "English" ? "Translated" : "번역")}</span>`;
  const ko = src === "ko" ? orig : rKo.t, en = src === "en" ? orig : rEn.t;
  const other = src && src !== "ko" && src !== "en"
    ? `<span class="orig notranslate" translate="no">원문 Original · ${esc(langName(src, "ko"))} ${esc(langName(src, "en"))}<br>${esc(orig)}</span>` : "";
  return `<span class="bi bi-ko">${tag("한국어", src === "ko")}${NT(ko)}</span><span class="bi bi-en">${tag("English", src === "en")}${NT(en)}</span>${other}`;
}
async function oneHTML(orig, tl) {
  const r = await translateText(orig, tl);
  const same = !r.src || baseLang(r.src) === baseLang(tl);
  return same ? NT(orig)
    : `${NT(r.t)}<span class="orig">원문 · ${esc(langName(r.src))}<br>${NT(orig)}</span>`;
}
// 질문 제목의 영어: 검수한 사전에서, 없으면(예전 질문) 번역해서
async function fillEnTitles(run) {
  const dict = await loadDict("en");
  await Promise.allSettled($$("#feed-list .ql-en[data-ko]").map(async (el) => {
    const ko = el.dataset.ko;
    const en = dict?.get(ko) ?? (await translateMany([ko], "en", "ko")[0]).t;
    if (run === trRun && el.isConnected) el.textContent = en;
  }));
}
let trRun = 0, trAuto = 0;
async function applyTranslations() {
  const run = ++trRun;
  const els = $$("#feed-list .qb[data-orig]");
  const status = $("#tr-status");
  if (trMode === "orig" || !els.length) { status.textContent = ""; return; }
  const tl = trMode, queue = [...els];
  if (tl === "both") fillEnTitles(run);
  let done = 0, failed = 0, busy = false;
  const worker = async () => {
    while (queue.length && run === trRun) {
      const el = queue.shift(), orig = el.dataset.orig;
      el.classList.add("tr-loading");
      try {
        const html = await (tl === "both" ? bothHTML(orig) : oneHTML(orig, tl));
        if (run !== trRun || !el.isConnected) return;
        el.innerHTML = html;
      } catch (err) {
        console.error(err); failed++;
        if (err.busy) busy = true;
        const why = err.offline ? "번역하지 못했어요 (인터넷 연결 확인)" : "번역 서버가 잠시 바빠요. 조금 뒤에 다시 번역해요";
        if (el.isConnected) el.innerHTML = `${NT(orig)}<span class="orig">${why}</span>`;
      } finally {
        el.classList.remove("tr-loading");
        done++;
        if (run === trRun) {
          if (done < els.length) status.textContent = `번역 중… ${done}/${els.length}`;
          else if (!failed) { status.textContent = "번역 완료"; trAuto = 0; }
          else {
            status.innerHTML = `<span>${failed}개 번역 실패</span>${busy ? " · <span>번역 서버가 잠시 바빠요</span>" : ""} <button type="button" class="tr-retry">다시 시도</button>`;
            // 실패하면 잠시 뒤 저절로 한 번 더 해 봐요 (모니터로 보여 줄 때 누르지 않아도 되게)
            // 서버가 막혔을 때는 막힘이 풀릴 때까지 기다렸다가 해요
            const wait = busy ? Math.max(5000, trBlockedUntil - Date.now() + 1000) : 5000;
            if (trAuto < 3) { trAuto++; setTimeout(() => run === trRun && applyTranslations(), wait); }
          }
        }
      }
    }
  };
  await Promise.all([1, 2, 3, 4].map(worker));
}
$("#tr-status").addEventListener("click", (e) => { if (e.target.closest(".tr-retry")) { trAuto = 0; trBlockedUntil = 0; applyTranslations(); } });
window.addEventListener("online", () => { trAuto = 0; if (trMode !== "orig") applyTranslations(); });

/* ============ 🧭 탭 ============ */
function showTab(name) {
  $$(".view").forEach((v) => v.classList.add("hidden"));
  $(`#view-${name}`).classList.remove("hidden");
  $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
  window.scrollTo({ top: 0, behavior: "smooth" });
  // 모두의 이야기 사용법은 처음 한 번만 저절로 떠요 (다시 보려면 Help)
  if (name === "board") { syncDeck(); if (!store.get("seen-guide-board-v3")) { store.set("seen-guide-board-v3", true); openGuide("board"); } }
}
$$(".tab").forEach((t) => (t.onclick = () => showTab(t.dataset.tab)));

/* ============ 📖 안내 문구 ============ */
const typeListHTML = () => `<ul class="type-list">${TYPES.map((t, k) =>
  `<li style="${typeStyle(k)}"><b>${t.emoji} ${t.key}</b><small class="ko-only notranslate" translate="no"> (${t.en})</small><br>${t.desc}</li>`).join("")}</ul>`;

// 💡 알아 두세요 (안내 = 노란 상자)
const SPECTRUM_LIST = `<ul class="dot-list">
    <li>4단계에 <b>좋고 나쁜 것은 없어요.</b></li>
    <li><span>문화적응은 하나로 딱 정해지지 않아요. 생활 속에서 <b>여러 모습이 섞여</b> 나타나요.</span>
      <div class="info-ex"><span class="ex-label">예</span>라면이나 불고기 같은 한국 음식은 좋아하지만, K-POP 같은 음악은 싫어해요.</div></li>
    <li>그래서 <b>나의 지금 마음 확인하기</b>는 지금 내가 가장 많이 느끼는 마음을 알아보는 거예요. 마음은 시간이 지나면 바뀔 수 있어요.</li>
  </ul>`;
const SPECTRUM_HTML = `<div class="info-box"><div class="info-title">💡 알아 두세요</div>${SPECTRUM_LIST}</div>`;

// 💌 모두의 이야기 사용법: 작은 안내 책자처럼 "문단 하나 = 한 장"으로 넘겨 읽어요
// 각 장: [작은 파트 이름] → 그림(화면의 버튼 모양) → 제목 → 설명 한 문단
const chap = (part, visual, title, text) => `
  ${part ? `<div class="ch-part">${part}</div>` : ""}
  <div class="ch-visual">${visual}</div>
  <h2>${title}</h2>
  <p class="ch-text">${text}</p>`;
const bigChip = (html) => `<span class="ui-chip ch-chip">${html}</span>`;
const noteBox = (text) => `<div class="info-box ch-note"><p>${text}</p></div>`;
const BOARD_SLIDES = [
  () => chap("", `<div class="big-emo">💌</div>`, "모두의 이야기",
    "참여한 모든 사람의 이야기가 이곳에 모여요."),
  () => chap("이야기 보기", bigChip("◀ ▶"), "한 장씩 넘겨 보기",
    "옆으로 밀거나 버튼을 눌러서 이야기를 <b>한 장씩</b> 넘겨 봐요."),
  () => chap("이야기 보기", `<div class="pf-demo"><span class="pf-stop full" style="${typeStyle(0)}">2</span><span class="pf-stop half">1</span><span class="pf-stop full on" style="${typeStyle(1)}">3</span></div>`, "자리별로 모아 보기",
    "막대 위의 숫자를 누르면 그 자리의 이야기만 모아 봐요. 두 단계 <b>사이</b>에 있는 이야기도 따로 모여 있어요."),
  () => chap("이야기 보기", bigChip(`<span class="ln-ic notranslate" translate="no">文A</span> 이야기 번역 ▾`), "한 언어로 바꿔 보기",
    "여러 나라 언어로 쓴 이야기를 <b>한 언어로</b> 바꿔 봐요. 원문도 함께 보여요."),
  () => chap("마음 나누기", bigChip("🤍 공감"), "공감 전하기",
    "마음을 전해요. 이야기 하나에 한 번 누를 수 있어요."),
  () => chap("마음 나누기", bigChip("⋯"), "내 이야기 고치기",
    "공개 이야기는 쓴 휴대폰에서 고칠 수 있어요. 비공개 이야기는 <b>비밀번호(숫자 4자리)</b>로 열어요."),
  () => chap("알아 두세요", `<div class="big-emo">💡</div>`, "비공개 이야기",
    "") .replace('<p class="ch-text"></p>', noteBox("비공개 이야기는 글이 흐리게 가려져 있어요. 쓴 사람만 비밀번호(숫자 4자리)로 볼 수 있어요.")),
  () => chap("알아 두세요", `<div class="big-emo">💡</div>`, "관리자는 삭제만",
    "").replace('<p class="ch-text"></p>', noteBox("관리자는 이야기를 <b>삭제만</b> 할 수 있어요.")),
  () => chap("", `<div class="big-emo">🤍</div>`, "이제 이야기를 만나 볼까요?",
    "다른 사람의 이야기는 <b>따뜻한 마음</b>으로 읽어 주세요.")
];

// ❓ Help 창: 참여 방법 · 4단계 설명 · 언어 · 관리자 메뉴 (아래 설명서 탭 대신)
const HELP_HTML = () => `<div class="big-emo">🧭</div><h2>도움말</h2>
  <div class="help-sec"><h3>참여하는 방법</h3>
    <ol class="num-steps">
      <li><b>아바타 만들기</b><br>모양·색·표정을 골라 나의 캐릭터를 꾸미고 별명을 써요.</li>
      <li><b>나의 지금 마음 확인하기</b><br>4단계 막대에서 지금 내 마음과 가장 가까운 곳을 눌러요.</li>
      <li><b>나의 이야기 쓰기</b><br>한국에서의 생활을 떠올리며 질문 4개에 답해요.</li>
      <li><b>이야기 올리기</b><br>공개로 올리거나, 숫자 4자리 비밀번호를 정하고 비공개로 올려요.</li>
    </ol></div>
  <div class="help-sec"><h3>문화적응 4단계</h3>
    <p>심리학자 <b>존 베리(John W. Berry)</b>는 새로운 나라에서 살아가는 사람의 마음을 <b>두 가지 질문</b>으로 살펴봤어요.</p>
    <div class="q-axis">
      <div>❶ <b>고향 문화</b>(언어·음식·전통)를 계속 지키고 싶나요?</div>
      <div>❷ <b>한국 사람들</b>과 관계를 맺으며 살고 싶나요?</div>
    </div>
    ${typeListHTML()}${SPECTRUM_HTML}</div>
  <div class="help-sec"><h3>편한 언어 고르기</h3>
    <p class="muted">화면 오른쪽 위 <span class="ui-chip notranslate" translate="no">文A ▾</span> 버튼으로도 언제든 바꿀 수 있어요.</p>${langGridHTML()}</div>
  <details class="help-sec admin">
    <summary>관리자 메뉴 (선생님용)</summary>
    <p class="muted">관리자는 이야기를 <b>삭제만</b> 할 수 있어요. 하나씩 지울 때는 카드의 ⋯ 버튼을 눌러요. 아래 버튼은 모든 이야기를 한 번에 지워요. 되돌릴 수 없어요.</p>
    <input type="password" id="admin-pw" placeholder="관리자 비밀번호" autocomplete="off">
    <button id="del-all" class="btn btn-danger">전체 삭제</button>
  </details>`;

// 안내창들. 첫 팝업은 들어올 때마다 저절로 떠요 (체크 상자 없음, 닫기는 왼쪽 위 ✕)
const GUIDES = {
  intro: {
    btn: "시작하기",
    html: () => `<div class="big-emo">👋</div><h2>문화적응 여정에 오신 걸 환영해요!</h2>
       <p>낯선 나라에서 살아가는 <b>나의 마음</b>을 돌아보고,<br>다른 사람들과 <b>이야기를 나누는</b> 곳이에요.</p>
       <p class="lang-ask">편한 언어를 골라 주세요${uiLang === "ko" ? ` <span class="notranslate muted" translate="no">· Choose your language</span>` : ""}</p>
       ${langGridHTML()}`
  },
  lang: {
    btn: "확인",
    html: () => `<div class="big-emo"><span class="ln-ic big-ln notranslate" translate="no" aria-hidden="true">文A</span></div><h2>언어 고르기 <span class="notranslate muted" translate="no">· Language</span></h2>
       <p>편한 언어를 골라 주세요. 화면이 바로 바뀌어요.</p>${langGridHTML()}`
  },
  board: { btn: "이야기 보러 가기", slides: BOARD_SLIDES },
  help: { btn: "닫기", html: HELP_HTML }
};

// onClose: 창이 닫힐 때(✕·바깥 누르기·버튼) 한 번 실행할 일
// locked: ✕가 없고 바깥을 눌러도 안 닫혀요 (이야기가 올라간 뒤 완료 창)
let sheetOnClose = null, sheetLocked = false;
function openSheet(html, onClose = null, { locked = false } = {}) {
  // ✕와 손잡이는 흰 머리줄(.sheet-top)에 있어서, 창을 내려도 글자 위에 겹치지 않아요
  $("#sheet-body").innerHTML = `<div class="sheet-top">${locked ? "" : `<button type="button" class="sheet-x" aria-label="닫기">✕</button>`}<div class="grabber"></div></div>${html}`;
  $("#sheet").classList.remove("hidden");
  $("#sheet-body").scrollTop = 0;
  sheetOnClose = onClose; sheetLocked = locked;
}
function closeSheet() {
  $("#sheet").classList.add("hidden");
  const f = sheetOnClose; sheetOnClose = null;
  if (f) f();
}
$("#sheet").addEventListener("click", (e) => { if ((e.target.id === "sheet" && !sheetLocked) || e.target.closest(".sheet-x")) closeSheet(); });

function openGuide(name, after = null) {
  const g = GUIDES[name];
  if (g.slides) return openSlides(g.slides.map((f) => f()), g.btn, after);
  openSheet(`<div class="slide">${g.html()}</div>
    <div class="sheet-foot"><span></span><button class="btn btn-primary" id="g-next">${g.btn}</button></div>`, after);
  $("#g-next").onclick = closeSheet;
  if (name === "help") bindAdmin();
}
// 한 장씩 넘겨 읽는 안내창: 옆으로 밀거나 [◀ 이전] [다음 ▶], 마지막 장은 [확인]
function openSlides(slides, lastBtn, after = null) {
  let i = 0;
  openSheet(`<div class="car"><div class="car-track">${slides.map((h) => `<section class="slide car-slide">${h}</section>`).join("")}</div></div>
    <div class="car-foot">
      <button type="button" class="btn btn-ghost" id="car-prev">◀ 이전</button>
      <div class="car-count" aria-live="polite"></div>
      <button type="button" class="btn btn-primary" id="car-next"></button>
    </div>`, after);
  const last = slides.length - 1;
  const go = (n) => {
    i = Math.max(0, Math.min(last, n));
    $(".car-track").style.transform = `translateX(${-100 * i}%)`;
    $$(".car-slide").forEach((el, k) => el.setAttribute("aria-hidden", k !== i));
    $(".car-count").innerHTML = `<b>${i + 1}</b> / ${slides.length}`;
    $("#car-prev").style.visibility = i ? "visible" : "hidden";
    $("#car-next").textContent = i === last ? lastBtn : "다음 ▶";
    $("#sheet-body").scrollTop = 0;
  };
  $("#car-prev").onclick = () => go(i - 1);
  $("#car-next").onclick = () => (i === last ? closeSheet() : go(i + 1));
  // 옆으로 밀기 (위아래 스크롤은 그대로)
  const car = $(".car"); let x0 = null, y0 = 0;
  car.addEventListener("pointerdown", (e) => { x0 = e.clientX; y0 = e.clientY; });
  car.addEventListener("pointercancel", () => (x0 = null));
  car.addEventListener("pointerup", (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(i + (dx < 0 ? 1 : -1));
  });
  go(0);
}
$$("[data-open-guide]").forEach((b) => (b.onclick = () => openGuide(b.dataset.openGuide)));
$("#help-top").onclick = () => openGuide($("#view-board").classList.contains("hidden") ? "help" : "board");
// 2단계의 알아 두세요: 접지 않고 바로 보여 줘요
$("#spectrum-note").innerHTML = `<div class="info-title">💡 알아 두세요</div>${SPECTRUM_LIST}`;

/* ============ STEP 1: 아바타 만들기 (탭: 모양 | 색 | 표정 | 꾸미기) ============ */
const AV_TABS = [["k", "모양"], ["c", "색"], ["f", "표정"], ["a", "꾸미기"]];
let avTab = "k";
function renderBuilder() {
  const av = (me.avatar = normAv(me.avatar));
  const kind = AV_KINDS.find((x) => x.id === av.k);
  const keep = Object.fromEntries($$("#av-options .av-opts").map((r) => [r.dataset.row, r.scrollLeft]));
  const opts = (row, list, make, cls = "") => `<div class="av-opts wrap ${cls}" data-row="${row}">${list.map(make).join("")}</div>`;
  // 그림 아래에 이름을 붙여서 딱 보면 알 수 있게 해요.
  // 모양 칸은 각 캐릭터를 '대표 색'으로 보여 줘요 (지금 고른 색으로 칠하면 다 비슷해 보여요)
  const tile = (key, x, svg) => `<button type="button" class="av-opt ${x.id === av[key] ? "on" : ""}" data-av="${key}" data-v="${x.id}" title="${x.label}">
      <span class="av-pic">${svg}</span><span class="av-lab">${x.label}</span></button>`;
  const pic = (key, list) => opts(key, list, (x) => tile(key, x, avatarSVG(key === "k" ? switchKind({ ...av, a: "none" }, x.id) : { ...av, [key]: x.id })), "lab");
  const sw = (key, list) => opts(key, list, (x) => `<button type="button" class="av-sw ${x === av[key] ? "on" : ""}" style="background:${x}" data-av="${key}" data-v="${x}" aria-label="색 ${x}"></button>`, "sw");
  const panels = {
    k: pic("k", AV_KINDS),
    c: `<div class="av-row-h">${kind?.human ? "피부색" : "몸 색"}</div>${sw("c", AV_COLORS)}<div class="av-row-h">${kind?.point || "포인트 색"}</div>${sw("h", AV_ACCENTS)}`,
    f: pic("f", AV_FACES),
    a: pic("a", AV_ITEMS)
  };
  $("#av-preview").innerHTML = avatarSVG(av);
  $("#av-options").innerHTML = `<div class="av-tabs" role="tablist">${AV_TABS.map(([k, l]) =>
    `<button type="button" role="tab" class="${k === avTab ? "on" : ""}" data-avtab="${k}" aria-selected="${k === avTab}">${l}</button>`).join("")}</div>
    <div class="av-panel">${panels[avTab]}</div>`;
  $$("#av-options .av-opts").forEach((r) => { if (keep[r.dataset.row]) r.scrollLeft = keep[r.dataset.row]; });
  $("#user-name").value = me.name;
  $("#start-btn").textContent = editingPostId ? "다음" : "여정 시작하기";
}
$("#av-options").onclick = (e) => {
  const t = e.target.closest("[data-avtab]");
  if (t) { avTab = t.dataset.avtab; renderBuilder(); return; }
  const b = e.target.closest("[data-av]"); if (!b) return;
  if (b.dataset.av === "k") me.avatar = switchKind(me.avatar, b.dataset.v);
  else me.avatar[b.dataset.av] = b.dataset.v;
  renderBuilder(); saveDraft();
};
$("#user-name").addEventListener("input", (e) => { me.name = e.target.value; saveDraft(); });
$("#user-name").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); $("#start-btn").click(); } });
$("#start-btn").onclick = () => {
  me.name = $("#user-name").value.trim();
  if (!me.name) { toast("별명을 먼저 써 주세요"); $("#user-name").focus(); return; }
  saveDraft(); goPos();
};

// 여정은 3단계: ① 아바타 → ② 내 위치 → ③ 나의 이야기 (+ 완료)
function goStep(id) {
  ["#step-avatar", "#step-pos", "#step-write"].forEach((s) => $(s).classList.toggle("hidden", s !== id));
  $("#edit-banner").classList.toggle("hidden", !editingPostId || !["#step-pos", "#step-write"].includes(id));
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function goPos() { goStep("#step-pos"); renderWrite(); }
function goWrite() { goStep("#step-write"); renderWrite(); }
$("#pos-next").onclick = () => {
  if (me.pos === null) { toast("막대에서 지금 내 위치를 골라 주세요"); return; }
  goWrite();
};
$("#back-pos").onclick = goPos;

/* ============ STEP 2: 나의 지금 마음 확인하기 ============ */
function renderWrite() {
  $("#me-row").innerHTML = `<div class="av-sm">${avatarSVG(me.avatar)}</div><b class="notranslate" translate="no">${esc(me.name)}</b>`;
  renderSpectrum();
  // 이 질문들은 무엇을 살펴보나요? → 맨 위에, 접지 않고 바로 보여 줘요
  $("#qa-write").innerHTML = `
    <div class="q-about">
      <div class="q-about-title">이 질문들은 무엇을 살펴보나요?</div>
      <dl class="def-list">
        <div><dt>이주 배경</dt><dd>한국에 오기로 결심한 이유와 그때의 마음 (1번)</dd></div>
        <div><dt>지지 자원</dt><dd>한국에서 힘들 때 나에게 힘이 되어 준 것 (2번)</dd></div>
        <div><dt>차별 경험</dt><dd>한국에서 외국인이거나 다른 나라에서 왔다는 이유로 겪은 불편하고 억울한 일 (3번)</dd></div>
        <div><dt>내게 필요한 것</dt><dd>한국에서 더 잘 지내기 위해 지금 필요한 것 (4번)</dd></div>
      </dl>
    </div>` + QUESTIONS.map((q, qi) => `
    <div class="qw">
      <div class="qw-h"><span class="qw-n">${qi + 1}</span><span class="qw-title">${q.title}</span></div>
      <p class="qw-q">${q.q}</p>${q.hint ? `<p class="qw-hint">${q.hint}</p>` : ""}
      <textarea data-qidx="${qi}" placeholder="${esc(q.ph)}">${esc(me.answers[qi] || "")}</textarea>
    </div>`).join("");
  $("#share-btn").textContent = editingPostId ? "수정한 이야기 올리기" : "이야기 올리기";
}
$("#qa-write").addEventListener("input", (e) => {
  const t = e.target.closest("textarea[data-qidx]"); if (!t) return;
  me.answers[+t.dataset.qidx] = t.value; saveDraft();
});

// 🧭 4단계 막대: 막대를 누르거나 밀면 내 아바타가 그 자리(0.5 단위)로 움직여요
function renderSpectrum() {
  const p = me.pos;
  $("#spectrum").innerHTML = `<div class="spec">
    <div class="spec-track" id="spec-track">
      <div class="spec-zones">${TYPES.map((_, i) => `<i style="${typeStyle(i)}"></i>`).join("")}</div>
      <div class="spec-stops">${POSITIONS.map((x) => `<button type="button" class="spec-stop ${isHalf(x) ? "half" : ""} ${x === p ? "on" : ""}" style="left:${posLeft(x)}%" data-pos="${x}" aria-label="${isHalf(x) ? `${TYPES[Math.floor(x) - 1].key}와 ${TYPES[Math.floor(x)].key} 사이` : TYPES[x - 1].key}"></button>`).join("")}</div>
      <div class="spec-avatar ${p === null ? "wait" : ""}" id="spec-avatar" style="left:${posLeft(p ?? 1)}%">${avatarSVG(me.avatar)}</div>
    </div>
    <div class="spec-labels">${TYPES.map((t, i) => `<button type="button" class="spec-label ${specStage === i ? "on" : ""}" style="${typeStyle(i)}" data-stage="${i}"><span class="emo">${t.emoji}</span><b>${t.key}</b></button>`).join("")}</div>
    <p class="spec-help">단계 이름을 누르면 아래에 설명이 나와요.</p>
    <div id="spec-desc">${specDescHTML()}</div>
  </div>`;
}
function specDescHTML() {
  const p = me.pos;
  const one = (i, mine) => `<div class="spec-desc" style="${typeStyle(i)}"><div class="sd-h">${TYPES[i].emoji} ${TYPES[i].key} <small class="ko-only notranslate" translate="no">(${TYPES[i].en})</small>${mine ? `<span class="sd-mine">내 위치</span>` : ""}</div>${TYPES[i].desc}</div>`;
  if (specStage !== null) return one(specStage, p === specStage + 1);
  if (p === null) return "";
  if (!isHalf(p)) return one(p - 1, true);
  const a = Math.floor(p) - 1, b = a + 1;
  return `<div class="spec-desc both" style="--a-bg:${TYPES[a].tbg};--b-bg:${TYPES[b].tbg};--a-c:${TYPES[a].tc}">
    <div class="sd-h">${TYPES[a].emoji} ${TYPES[a].key} · ${TYPES[b].emoji} ${TYPES[b].key} 사이<span class="sd-mine">내 위치</span></div>
    <p style="margin:2px 0 6px">두 단계의 마음이 함께 있어요.</p>
    <ul class="dot-list"><li><b>${TYPES[a].key}</b>: ${TYPES[a].short}</li><li><b>${TYPES[b].key}</b>: ${TYPES[b].short}</li></ul>
  </div>`;
}
function setPos(p, { final = true } = {}) {
  me.pos = p;
  const av = $("#spec-avatar");
  if (av) { av.style.left = `${posLeft(p)}%`; av.classList.remove("wait"); }
  $$("#spectrum .spec-stop").forEach((s) => s.classList.toggle("on", +s.dataset.pos === p));
  if (final) {
    specStage = null;
    $$("#spectrum .spec-label").forEach((l) => l.classList.remove("on"));
    $("#spec-desc").innerHTML = specDescHTML();
    saveDraft();
  }
}
function posFromX(clientX) {
  const r = $("#spec-track").getBoundingClientRect();
  const pct = ((clientX - r.left) / r.width) * 100;
  const p = Math.round((1 + (pct - 12.5) / 25) * 2) / 2;
  return Math.min(4, Math.max(1, p));
}
let dragging = false;
$("#spectrum").addEventListener("pointerdown", (e) => {
  const track = e.target.closest("#spec-track"); if (!track) return;
  dragging = true;
  track.setPointerCapture?.(e.pointerId);
  setPos(posFromX(e.clientX), { final: false });
});
$("#spectrum").addEventListener("pointermove", (e) => {
  if (!dragging) return;
  const p = posFromX(e.clientX);
  if (p !== me.pos) setPos(p, { final: false });
});
const endDrag = () => { if (!dragging) return; dragging = false; if (me.pos !== null) setPos(me.pos); };
$("#spectrum").addEventListener("pointerup", endDrag);
$("#spectrum").addEventListener("pointercancel", endDrag);
$("#spectrum").addEventListener("click", (e) => {
  const s = e.target.closest("[data-pos]");
  if (s) { setPos(+s.dataset.pos); return; }
  const l = e.target.closest("[data-stage]");
  if (l) {
    const i = +l.dataset.stage;
    specStage = specStage === i ? null : i;
    $$("#spectrum .spec-label").forEach((x) => x.classList.toggle("on", +x.dataset.stage === specStage));
    $("#spec-desc").innerHTML = specDescHTML();
  }
});

$("#back-btn").onclick = () => { goStep("#step-avatar"); renderBuilder(); };
$("#edit-cancel").onclick = () => { resetJourney(); toast("수정을 그만뒀어요"); };

/* ============ 💾 임시 저장 ============ */
// 쓰던 이야기는 이번 방문(이 탭) 동안만 기억해요. 새로 들어오면 빈칸으로 시작 —
// 같은 기기를 여러 사람이 써도 앞 사람의 별명·답이 남지 않게 (예전에는 기기에 계속 남았음)
const draftStore = {
  get(k) { try { const v = sessionStorage.getItem(k); return v === null ? null : JSON.parse(v); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { sessionStorage.removeItem(k); } catch {} }
};
store.del("draft-v2");  // 예전 방식으로 기기에 남아 있던 쓰던 이야기 지우기
function saveDraft() { if (!editingPostId) draftStore.set("draft-v2", me); }
function loadDraft() {
  const d = draftStore.get("draft-v2");
  if (d && (d.name || d.answers?.some(Boolean))) {
    me = { ...freshMe(), ...d, avatar: normAv(d.avatar), answers: [0, 1, 2, 3].map((k) => d.answers?.[k] || "") };
    if (!POSITIONS.includes(me.pos)) me.pos = null;
    toast("쓰던 이야기를 불러왔어요");
  }
}

/* ============ 📮 이야기 올리기 (공유 창) ============ */
const peopleCount = () => allPosts.reduce((n, p) => n + (p.family || []).length, 0);
$("#share-btn").onclick = () => {
  if (!me.name.trim()) { toast("별명을 먼저 써 주세요"); goStep("#step-avatar"); renderBuilder(); return; }
  if (me.pos === null) {
    toast("막대에서 지금 내 위치를 골라 주세요");
    goPos();
    return;
  }
  // 나의 이야기 4개는 모두 꼭 써야 해요
  const empty = me.answers.findIndex((a) => !(a || "").trim());
  if (empty !== -1) {
    toast(`${empty + 1}번 질문에 답해 주세요`);
    const t = $(`#qa-write textarea[data-qidx="${empty}"]`);
    t?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => t?.focus(), 350);
    return;
  }
  openShareSheet();
};
// 공유 창 (7차): 큰 버튼 2개 — [공개로 올리기] 분홍 / [비공개로 올리기] 아이스 블루
// 공개: 누르면 바로 올라가요 (쓴 휴대폰에서 수정 가능) → 완료 창
// 비공개: 비밀번호(숫자 4자리) 창 → 올라가면 완료 창 (이미 비밀번호가 있는 글을 수정할 때는 다시 묻지 않아요)
function openShareSheet() {
  const editing = !!editingPostId;
  openSheet(`<div class="share-sheet">
    <h2>${editing ? "수정한 이야기를 올릴까요?" : "나의 이야기를 함께 나눌까요?"}</h2>
    <div class="share-msg">
      <p class="sm-strong">지금 ${peopleCount()}명의 이야기가 모여 있어요.</p>
      <p>내 이야기가 누군가에게는 '나만 그런 게 아니구나' 하는 위로가 돼요.</p>
    </div>
    <div class="share-opt">
      <button type="button" class="btn btn-primary" id="sh-pub">공개로 올리기</button>
      <p class="share-note">모두가 읽고 🤍 공감을 보낼 수 있어요. 이 휴대폰에서 언제든 수정할 수 있어요.</p>
    </div>
    <div class="share-opt">
      <button type="button" class="btn btn-ice" id="sh-priv">비공개로 올리기</button>
      <p class="share-note">글은 흐리게 가려져서 다른 사람에게는 보이지 않아요. 아바타와 내 위치만 보여요.</p>
    </div>
    <button type="button" class="link-btn share-back" id="sh-back">◀ 다시 고치기</button>
  </div>`);
  $("#sh-back").onclick = closeSheet;
  $("#sh-pub").onclick = () => submitStory(false);
  $("#sh-priv").onclick = () => (editingHasPin ? submitStory(true) : openPinSheet());
}
// 비밀번호 정하기 창: ✕나 바깥을 누르면 공유 창으로 돌아가서 공개/비공개를 다시 고를 수 있어요
function openPinSheet() {
  openSheet(`<div class="share-sheet pin-sheet">
    <h2>비밀번호 정하기</h2>
    <p class="muted center">비공개 글은 이 비밀번호로 다시 보거나 수정하거나 공개로 바꿀 수 있어요.</p>
    <div class="pin-field">
      <span class="field-label">숫자 4자리</span>
      <small>예: 0828 · 잊지 않을 숫자로 정해 주세요</small>
      ${pinInputHTML("sh-pin")}
      <button type="button" class="btn btn-ice" id="sh-priv-go">비공개로 올리기</button>
    </div>
  </div>`, openShareSheet);
  bindPinInput($("#sh-pin"));
  setTimeout(() => $("#sh-pin")?.focus(), 300);
  $("#sh-priv-go").onclick = () => {
    const pin = $("#sh-pin").value;
    if (!PIN_RE.test(pin)) { toast("숫자 4자리를 넣어 주세요 (예: 0828)"); $("#sh-pin").focus(); return; }
    submitStory(true, pin);
  };
}
async function submitStory(isPrivate, pin = "") {
  const editing = !!editingPostId;
  $$(".share-sheet button").forEach((b) => (b.disabled = true));
  try {
    const member = {
      name: me.name.trim(), avatar: normAv(me.avatar), pos: me.pos, type: TYPES[posStage(me.pos)].key,
      answers: me.answers.map((a) => (a || "").trim()), lang: currentLang()
    };
    // 비공개로 올릴 때만 비밀번호를 암호처럼 바꿔서 저장해요
    const pinData = pin ? await (async () => { const pinSalt = randomSalt(); return { pinSalt, pinHash: await hashPin(pin, pinSalt) }; })() : {};
    // 답을 한국어·영어로 한 번 번역해서 같이 저장해요. 고칠 때도 새로 번역해서 예전 번역을 바꿔요
    let tr = await pretranslate(member.answers).catch(() => null);
    const trData = () => (tr ? { tr } : editing ? { tr: deleteField() } : {});
    const write = () => (editing
      ? updateDoc(doc(db, "posts", editingPostId), { family: [member], private: isPrivate, v: POST_V, ...pinData, ...trData() })
      : addDoc(postsCol, { v: POST_V, familyName: "", family: [member], private: isPrivate, ...pinData, ...trData(), hearts: 0, timestamp: new Date() }));
    // 혹시 서버 규칙이 번역 칸을 막으면 번역 없이 다시 올려요 (글이 안 올라가는 일은 없게)
    const ref = await write().catch((err) => {
      if (err?.code !== "permission-denied" || !tr) throw err;
      tr = null; return write();
    });
    if (!editing) {
      // 이 휴대폰에서 쓴 글로 기억해요 (공개 글은 이 휴대폰에서만 수정할 수 있어요)
      store.set("my-posts", [...store.get("my-posts", []), ref.id]);
    }
    resetJourney();
    deckIdx = 0;
    openDoneSheet(member.avatar, editing, isPrivate);
  } catch (err) {
    console.error(err);
    $$(".share-sheet button").forEach((b) => (b.disabled = false));
    toast(err?.code === "permission-denied" ? "서버가 잠겨 있어 올릴 수 없어요. 관리자에게 알려 주세요" : "오류가 났어요. 인터넷 연결을 확인하고 다시 눌러 주세요");
  }
}
// 올라갔어요 창: 이미 올라간 뒤라 ✕ 없이, [모두의 이야기 보러 가기] 버튼으로 이어져요
function openDoneSheet(avatar, editing, isPrivate) {
  const title = editing ? "수정을 마쳤어요!" : isPrivate ? "비공개로 올라갔어요" : "이야기가 올라갔어요!";
  const text = isPrivate
    ? "글은 다른 사람에게 보이지 않고, 아바타와 내 위치만 함께 있어요. 비밀번호로 언제든 다시 볼 수 있어요."
    : "이 휴대폰에서 언제든 수정할 수 있어요. 모두의 이야기에서 다른 사람들의 이야기도 읽어 보세요.";
  openSheet(`<div class="done-sheet center">
    <div class="av-big">${avatarSVG(avatar)}</div>
    <h2>${title}</h2>
    <p class="muted">${text}</p>
    <button type="button" class="btn btn-primary" id="go-board">모두의 이야기 보러 가기</button>
    <div class="done-links">
      <button type="button" id="ext-share" class="link-btn">친구에게 링크 보내기</button>
      <span aria-hidden="true">·</span>
      <button type="button" id="new-story" class="link-btn">새 이야기 쓰기</button>
    </div>
  </div>`, null, { locked: true });
  // "모두의 이야기 보러 가기" → 이야기보다 사용법 책자가 먼저 떠요 (매번)
  $("#go-board").onclick = () => { store.set("seen-guide-board-v3", true); showTab("board"); openGuide("board"); };
  $("#new-story").onclick = closeSheet;
  $("#ext-share").onclick = async () => {
    const data = { title: "문화적응 여정", text: "나의 문화적응 이야기를 나눴어요. 당신의 이야기도 들려주세요.", url: location.href.split("#")[0] };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(data.url); toast("링크를 복사했어요"); }
    } catch {}
  };
}

function resetJourney() {
  me = freshMe(); editingPostId = null; editingHasPin = false; specStage = null;
  draftStore.del("draft-v2");
  renderBuilder(); goStep("#step-avatar");
}

/* ============ 💌 모두의 이야기 (카드 한 장씩) ============ */
onSnapshot(query(postsCol, orderBy("timestamp", "desc")), (snap) => {
  allPosts = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  useStoredTr(allPosts);
  renderFeed();
  backfillTr();
}, (err) => {
  console.error(err);
  $("#board-count").textContent = err?.code === "permission-denied"
    ? "서버가 잠겨 있어 이야기를 불러올 수 없어요. 관리자에게 알려 주세요. (Firebase 보안 규칙)"
    : "이야기를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.";
});

// 자리별로 모아 보기: 이야기 카드의 막대와 같은 모양. 4단계 + 두 단계 사이 3곳 = 7자리, 자리마다 이야기 수
const atPos = (post, x) => (post.family || []).some((m) => memberPos(m) === x);
function renderFilters() {
  const people = peopleCount();
  $("#board-count").innerHTML = `지금까지 <b>${people}명</b>이 이야기를 나눴어요.`;
  if (filterType !== "all" && !POSITIONS.includes(+filterType)) filterType = "all";
  const counts = POSITIONS.map((x) => allPosts.filter((p) => atPos(p, x)).length);
  const sel = filterType === "all" ? null : +filterType;
  const now = sel === null
    ? `<span class="pf-hint">막대의 숫자를 누르면 그 자리의 이야기만 모아 봐요</span>`
    : `${posBadge(sel)}<span class="pf-n"><b>${counts[POSITIONS.indexOf(sel)]}</b>개</span>`;
  $("#filter-chips").innerHTML = `
    <div class="pf-top">
      <button type="button" class="f-chip ${sel === null ? "active" : ""}" data-filter="all">전체 <b>${allPosts.length}</b></button>
      <div class="pf-now">${now}</div>
    </div>
    <div class="pf-bar">
      <div class="pf-zones">${TYPES.map((_, i) => `<i style="${typeStyle(i)}"></i>`).join("")}</div>
      ${POSITIONS.map((x, k) => {
        const half = isHalf(x), n = counts[k];
        const name = half ? `${TYPES[Math.floor(x) - 1].key}와 ${TYPES[Math.floor(x)].key} 사이` : TYPES[x - 1].key;
        const st = `left:${posLeft(x)}%${half ? "" : `;${typeStyle(x - 1)}`}`;
        return `<button type="button" class="pf-stop ${half ? "half" : "full"} ${sel === x ? "on" : ""} ${n ? "" : "zero"}"
          data-filter="${x}" style="${st}" aria-label="${name} ${n}개" ${n ? "" : "disabled"}>${n}</button>`;
      }).join("")}
    </div>
    <div class="pf-labels">${TYPES.map((t, i) => `<span style="${typeStyle(i)}">${t.emoji} ${t.key}</span>`).join("")}</div>`;
}
$("#filter-chips").onclick = (e) => {
  const b = e.target.closest("[data-filter]"); if (!b) return;
  filterType = b.dataset.filter; deckIdx = 0; renderFeed();
};
const filteredPosts = () => (filterType === "all" ? allPosts : allPosts.filter((p) => atPos(p, +filterType)));

function postHTML(post, liked) {
  const titles = qTitles(post), both = trMode === "both";
  // 한국어 + English 보기: 질문 제목도 두 언어로 (영어는 fillEnTitles가 채워요)
  const qlHTML = (t) => (both && t
    ? `<span class="notranslate" translate="no">${esc(t)}</span><span class="ql-en notranslate" translate="no" data-ko="${esc(t)}"></span>`
    : esc(t));
  const members = (post.family || []).map((m) => {
    const p = memberPos(m);
    const answers = post.private ? "" : (m.answers || []).map((a, qi) => a ? `
      <div class="qa"><div class="ql">${qlHTML(titles[qi] || "")}</div><div class="qb" data-orig="${esc(a)}"${m.lang ? ` lang="${esc(m.lang)}"` : ""}>${esc(a)}</div></div>` : "").join("");
    return `<div class="member">
      <div class="post-head">
        <div class="av-sm">${avatarOf(m)}</div>
        <div class="who"><b translate="no" class="notranslate">${esc(m.name)}</b>${m.role ? `<small>${esc(m.role)}</small>` : ""}</div>
      </div>
      ${posBadge(p, both)}
      ${miniSpec(p)}
      ${post.private ? "" : answers || `<div class="no-ans">작성된 답변이 없어요</div>`}
    </div>`;
  }).join("");
  const privateBox = post.private ? `<div class="private-box">
      <div class="fake" aria-hidden="true">${"<i></i>".repeat(7)}</div>
      <div class="private-cover"><b>🔒 비공개 이야기예요</b><small>쓴 사람만 볼 수 있어요</small></div>
    </div>` : "";
  return `<article class="post">
    ${post.familyName ? `<div class="fam-banner">🏡 <span translate="no" class="notranslate">${esc(post.familyName)}</span></div>` : ""}
    ${members}${privateBox}
    <div class="post-foot">
      <button class="heart ${liked.includes(post.id) ? "on" : ""}" data-heart="${post.id}">${liked.includes(post.id) ? "❤️" : "🤍"} 공감 ${post.hearts || 0}</button>
      <span class="date">${fmtDate(post.timestamp)}</span>
      <button class="more" data-more="${post.id}" aria-label="더보기">⋯</button>
    </div>
  </article>`;
}

function renderFeed() {
  renderFilters();
  const list = filteredPosts();
  const deck = $("#feed-list");
  $("#deck-nav").classList.toggle("hidden", list.length < 2);
  if (!list.length) {
    deck.innerHTML = `<div class="card empty"><div class="big-emo">🌱</div>
      <p>${filterType === "all" ? "아직 이야기가 없어요.<br>첫 번째 이야기를 들려주세요!" : "이 자리의 이야기는 아직 없어요."}</p></div>`;
    deckIdx = 0;
    return;
  }
  const liked = store.get("liked", []);
  deck.innerHTML = list.map((p) => postHTML(p, liked)).join("");
  deckIdx = Math.min(deckIdx, list.length - 1);
  syncDeck();
  applyTranslations();
}
// 지금 보고 있는 카드로 다시 맞춰요 (새 이야기가 들어와도 보던 카드를 유지)
function syncDeck() {
  const deck = $("#feed-list"), card = deck.children[deckIdx];
  if (card) { deck.style.scrollBehavior = "auto"; deck.scrollLeft = card.offsetLeft - deck.offsetLeft; deck.style.scrollBehavior = ""; }
  updateDeckNav();
}
function updateDeckNav() {
  const n = $("#feed-list").querySelectorAll(".post").length;
  $("#deck-count").textContent = n ? `${deckIdx + 1} / ${n}` : "0 / 0";
  $("#deck-prev").disabled = deckIdx <= 0;
  $("#deck-next").disabled = deckIdx >= n - 1;
}
let deckRaf;
$("#feed-list").addEventListener("scroll", () => {
  cancelAnimationFrame(deckRaf);
  deckRaf = requestAnimationFrame(() => {
    const deck = $("#feed-list"), w = deck.children[0]?.offsetWidth || 1;
    deckIdx = Math.max(0, Math.round(deck.scrollLeft / (w + 14)));
    updateDeckNav();
  });
});
const goCard = (d) => {
  const deck = $("#feed-list"), n = deck.querySelectorAll(".post").length;
  const i = Math.max(0, Math.min(n - 1, deckIdx + d));
  const card = deck.children[i];
  if (card) deck.scrollTo({ left: card.offsetLeft - deck.offsetLeft, behavior: "smooth" });
};
$("#deck-prev").onclick = () => goCard(-1);
$("#deck-next").onclick = () => goCard(1);

$("#feed-list").addEventListener("click", async (e) => {
  const h = e.target.closest("[data-heart]");
  if (h) {
    // 공감은 이야기 하나에 한 번만 (이 휴대폰 기준)
    const id = h.dataset.heart, liked = store.get("liked", []);
    if (liked.includes(id)) { toast("이미 공감했어요"); return; }
    try {
      await updateDoc(doc(db, "posts", id), { hearts: increment(1) });
      store.set("liked", [...liked, id]);
      toast("마음을 전했어요");
    } catch (err) { console.error(err); toast("공감을 보내지 못했어요"); }
    return;
  }
  const m = e.target.closest("[data-more]");
  if (m) openPostMenu(m.dataset.more);
});

/* ============ ⋯ 내 이야기 열기 (비밀번호 숫자 4자리) / 관리자 삭제 ============ */
// ⋯ 메뉴: 이 휴대폰에서 쓴 공개 글 → 바로 수정 / 비공개 글 → 비밀번호 / 그 밖 → 관리자 삭제만
function openPostMenu(id) {
  const p = allPosts.find((x) => x.id === id); if (!p) return;
  const mine = store.get("my-posts", []).includes(id);
  if (mine && !p.private) {
    openSheet(`<h3>내 이야기</h3>
      <p class="muted center">이 휴대폰에서 쓴 공개 이야기예요.</p>
      <div class="action-list">
        <button class="btn btn-primary" id="pm-edit">수정하기</button>
        <button class="btn btn-ghost" id="pm-cancel">닫기</button>
      </div>
      <p class="center"><button type="button" class="link-btn" id="pm-admin">관리자 삭제</button></p>`);
    $("#pm-edit").onclick = () => { closeSheet(); startEdit(p); };
    $("#pm-admin").onclick = () => openAdminDelete(id);
    $("#pm-cancel").onclick = closeSheet;
    return;
  }
  if (!p.pinHash) {
    openSheet(`<h3>이 이야기는…</h3>
      <p class="muted center">${p.v >= 2 ? "공개 이야기는 쓴 사람의 휴대폰에서만 수정할 수 있어요." : "예전 방식으로 올린 이야기예요."}<br>관리자는 삭제만 할 수 있어요.</p>
      <div class="action-list">
        <button class="btn btn-soft" id="pm-admin">관리자 삭제</button>
        <button class="btn btn-ghost" id="pm-cancel">닫기</button>
      </div>`);
    $("#pm-admin").onclick = () => openAdminDelete(id);
    $("#pm-cancel").onclick = closeSheet;
    return;
  }
  openSheet(`<h3>내 이야기 열기</h3>
    <p class="muted center">내 이야기라면 <b>비밀번호(숫자 4자리)</b>를 넣어 주세요.<br>다시 보기·수정·공개 바꾸기·삭제를 할 수 있어요.</p>
    ${pinInputHTML("pm-pin")}
    <div class="action-list">
      <button class="btn btn-primary" id="pm-open">열기</button>
      <button class="btn btn-ghost" id="pm-cancel">닫기</button>
    </div>
    <p class="center"><button type="button" class="link-btn" id="pm-admin">관리자 삭제</button></p>`);
  const input = $("#pm-pin");
  bindPinInput(input);
  const tryOpen = async () => {
    const pin = input.value;
    if (pin.length !== 4) { toast("숫자 4자리를 넣어 주세요 (예: 0828)"); input.focus(); return; }
    if ((await hashPin(pin, p.pinSalt)) !== p.pinHash) { toast("비밀번호가 맞지 않아요"); input.select(); return; }
    openOwnerSheet(p.id);
  };
  $("#pm-open").onclick = tryOpen;
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") tryOpen(); });
  $("#pm-cancel").onclick = closeSheet;
  $("#pm-admin").onclick = () => openAdminDelete(id);
  setTimeout(() => input.focus(), 50);
}
// 비밀번호 확인을 마친 글쓴이만 여기까지 와요
function openOwnerSheet(id) {
  const p = allPosts.find((x) => x.id === id); if (!p) { closeSheet(); return; }
  const m = (p.family || [])[0] || {};
  const titles = qTitles(p);
  const story = (m.answers || []).map((a, qi) => a ? `<div class="qa"><div class="ql">${esc(titles[qi])}</div><div class="qb">${esc(a)}</div></div>` : "").join("");
  openSheet(`<h3>내 이야기</h3>
    <p class="muted center">지금은 <b>${p.private ? "비공개" : "공개"}</b> 상태예요.</p>
    <div class="my-story">${story || `<div class="no-ans">작성된 답변이 없어요</div>`}</div>
    <div class="action-list">
      <button class="btn btn-soft" id="ow-edit">수정하기</button>
      <button class="btn btn-soft" id="ow-vis">${p.private ? "공개로 바꾸기" : "비공개로 바꾸기"}</button>
      <button class="btn btn-danger" id="ow-del">삭제하기</button>
      <button class="btn btn-ghost" id="ow-close">닫기</button>
    </div>`);
  $("#ow-close").onclick = closeSheet;
  $("#ow-edit").onclick = () => { closeSheet(); startEdit(p); };
  $("#ow-vis").onclick = async () => {
    try {
      await updateDoc(doc(db, "posts", id), { private: !p.private });
      closeSheet(); toast(p.private ? "공개로 바꿨어요" : "비공개로 바꿨어요");
    } catch (err) { console.error(err); toast("바꾸지 못했어요. 다시 해 주세요"); }
  };
  armDelete($("#ow-del"), id);
}
// 삭제는 두 번 눌러야 돼요 (실수 방지)
function armDelete(btn, id) {
  let armed = false;
  btn.onclick = async () => {
    if (!armed) { armed = true; btn.textContent = "정말 삭제할까요? 한 번 더 누르세요"; return; }
    btn.disabled = true;
    try { await deleteDoc(doc(db, "posts", id)); closeSheet(); toast("삭제했어요"); }
    catch (err) { console.error(err); btn.disabled = false; toast("삭제하지 못했어요"); }
  };
}
// 관리자: 삭제만 할 수 있어요 (내용 보기·수정·공개 바꾸기 없음)
function openAdminDelete(id) {
  openSheet(`<h3>관리자 삭제</h3>
    <p class="muted center">관리자는 이야기를 <b>삭제만</b> 할 수 있어요.</p>
    <input type="password" id="ad-pw" placeholder="관리자 비밀번호" autocomplete="off">
    <div class="action-list">
      <button class="btn btn-danger" id="ad-del">삭제하기</button>
      <button class="btn btn-ghost" id="ad-cancel">닫기</button>
    </div>`);
  $("#ad-cancel").onclick = closeSheet;
  const btn = $("#ad-del");
  let armed = false;
  btn.onclick = async () => {
    if ($("#ad-pw").value !== ADMIN_PW) { toast("관리자 비밀번호가 맞지 않아요"); return; }
    if (!armed) { armed = true; btn.textContent = "정말 삭제할까요? 한 번 더 누르세요"; return; }
    btn.disabled = true;
    try { await deleteDoc(doc(db, "posts", id)); closeSheet(); toast("삭제했어요"); }
    catch (err) { console.error(err); btn.disabled = false; toast("삭제하지 못했어요"); }
  };
}

function startEdit(p) {
  const m = (p.family || [])[0] || {};
  editingPostId = p.id; editingHasPin = !!p.pinHash; specStage = null;
  me = {
    name: m.name || "", avatar: normAv(m.avatar), pos: memberPos(m),
    answers: [0, 1, 2, 3].map((k) => m.answers?.[k] || "")
  };
  showTab("journey");
  goPos();
  toast("고친 다음 마지막 화면에서 '수정한 이야기 올리기'를 눌러 주세요");
}

/* ============ 🔐 관리자 전체 삭제 (Help 창 맨 아래) ============ */
const bindAdmin = () => ($("#del-all").onclick = async () => {
  if ($("#admin-pw").value !== ADMIN_PW) { toast("관리자 비밀번호가 맞지 않아요"); return; }
  if (!confirm("모든 이야기를 지울까요? 되돌릴 수 없어요.")) return;
  try {
    const s = await getDocs(postsCol);
    await Promise.all(s.docs.map((d) => deleteDoc(doc(db, "posts", d.id))));
    $("#admin-pw").value = "";
    toast("전체 삭제를 마쳤어요");
  } catch (err) { console.error(err); toast("삭제 중 오류가 났어요"); }
});

/* ============ 📲 오프라인 지원 (설치 안내는 뺐어요. 서비스 워커만 둬요) ============ */
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(console.error);

/* ============ 🚀 시작 ============ */
applyLangAttrs();
renderTrSeg();
loadDraft();
renderBuilder();
// 환영 + 편한 언어 고르기
// 사이트(앱)에 들어올 때마다 떠요. 닫으면 이번 방문(탭) 동안만 다시 안 떠요 → 새로 열면 또 떠요
const introKey = "intro-shown";
const introShown = () => { try { return sessionStorage.getItem(introKey) === "1"; } catch { return false; } };
if (!introShown()) openGuide("intro", () => { try { sessionStorage.setItem(introKey, "1"); } catch {} });
if (uiLang !== "ko") translatePage();
