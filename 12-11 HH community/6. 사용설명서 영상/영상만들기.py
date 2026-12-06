# -*- coding: utf-8 -*-
"""문화적응 여정 사용설명서 영상 만들기 (1920x1080) — 영상 2개

  ① 사용설명서_영어화면.mp4   : 앱 영어 화면 + 영어 음성 + 영어 자막(위·크게) / 한국어 자막(아래)  → 참가자용
  ② 사용설명서_한국어화면.mp4 : 앱 한국어 화면 + 한국어 음성 + 한국어 자막(위·크게) / 영어 자막(아래) → 봉사자용

  python 영상만들기.py                  # 영어 화면 영상: 촬영 + 음성 + 영상 합치기
  python 영상만들기.py --lang en        # 영어 화면 영상만 (ko = 한국어 화면 영상만)
  python 영상만들기.py --compose        # 촬영은 건너뛰고 다시 합치기 (자막·음성·배치 고칠 때)

필요: pip install pillow imageio-ffmpeg playwright qrcode edge-tts  (크롬이 설치돼 있어야 해요)
- 촬영할 때는 시연용 가짜 서버를 붙여서 실제 '모두의 이야기'에 글이 올라가지 않아요. 영상 속 이야기는 모두 예시예요.
- 음성은 Microsoft 신경망 음성(edge-tts, 인터넷 필요)으로 만들어요. 자막 문장을 그대로 읽어요.
"""
import functools, http.server, json, math, os, socketserver, subprocess, sys, threading, time, urllib.parse, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP = HERE.parent.parent               # 앱 파일이 있는 저장소 루트 (12-11 HH community/6. 사용설명서 영상/ 에서 두 칸 위)
BUILD = HERE / "_build"                # 촬영한 화면·음성 (커밋하지 않아요)
APP_URL = "https://sidd0262-ops.github.io/psy-Cultural-adaptation/"
PORT = 8799
VW, VH, DPR = 390, 844, 2              # 휴대폰 화면 크기

# 언어별 설정: 화면 언어(브라우저 언어) · 음성 · 결과 파일
LANGS = {
    "en": {"locale": "en-US", "voice": "en-US-AvaNeural", "rate": "-8%", "out": "사용설명서_영어화면.mp4"},
    "ko": {"locale": "ko-KR", "voice": "ko-KR-SunHiNeural", "rate": "-5%", "out": "사용설명서_한국어화면.mp4"},
}
LANG = "en"                            # 지금 만드는 영상의 언어 (main에서 바꿔요)


def shots():
    return BUILD / LANG


def other(lang):
    return "ko" if lang == "en" else "en"


# ───────────────────────── 시연용 예시 이야기 (실제 사람이 아니에요) ─────────────────────────
DEMO_POSTS_JS = r"""
delete window.Translator; delete window.LanguageDetector;   // 촬영 때는 크롬 안 번역기 대신 아래 시연용 번역을 써요
window.__DEMO_POSTS__ = [
  { id: "d1", data: { v: 3, familyName: "", private: false, hearts: 5, timestamp: new Date("2026-12-10T10:00:00"),
    family: [{ name: "Minh", pos: 2.5, type: "분리", lang: "vi",
      avatar: { k: "fox", c: "#FF8A3D", h: "#F2F2F2", f: "smile", a: "glasses" },
      answers: ["Tôi vừa háo hức vừa hơi lo lắng.", "Gọi video với gia đình giúp tôi có thêm sức mạnh.",
                "Có người nói chuyện với tôi bằng giọng khó chịu vì tôi nói tiếng Hàn chưa giỏi.", "Tôi cần một người bạn Hàn Quốc để trò chuyện."] }] } },
  { id: "d2", data: { v: 3, familyName: "", private: false, hearts: 8, timestamp: new Date("2026-12-09T15:00:00"),
    family: [{ name: "Anna", pos: 4, type: "통합", lang: "en",
      avatar: { k: "bunny", c: "#FFFFFF", h: "#FFB3C7", f: "grin", a: "ribbon" },
      answers: ["I was excited to start a new life.", "My friends from church help me a lot.",
                "Sometimes people stare at me on the bus.", "I need more time to practice Korean."] }] } },
  { id: "d3", data: { v: 3, familyName: "", private: false, hearts: 3, timestamp: new Date("2026-12-08T09:00:00"),
    family: [{ name: "달빛", pos: 3, type: "동화", lang: "ko",
      avatar: { k: "bear", c: "#C1855A", h: "#6B4128", f: "calm", a: "beanie" },
      answers: ["새로운 일을 해 보고 싶어서 설렜어요.", "회사 동료들이 친절하게 도와줘요.",
                "가게에서 제 말을 못 알아듣는 척했어요.", "주말에 함께 운동할 친구가 필요해요."] }] } },
  { id: "d4", data: { v: 3, familyName: "", private: true, hearts: 2, timestamp: new Date("2026-12-07T19:00:00"),
    family: [{ name: "하루", pos: 1.5, type: "주변화", lang: "ko",
      avatar: { k: "ghost", c: "#FFFFFF", h: "#B79CFF", f: "shy", a: "none" }, answers: [] }] } }
];
"""
# 내가 쓰는 답 (영상 속 참가자)
MY_NAME = {"en": "Sky", "ko": "하늘"}
MY_ANSWERS = {
    "en": ["I wanted to study in a new place. I was excited!", "Video calls with my friends back home give me strength.",
           "Some people ignored me because of my accent.", "I need a friend to talk with in Korean."],
    "ko": ["새로운 곳에서 공부해 보고 싶어서 설렜어요.", "고향 친구들과 영상 통화를 하면 힘이 나요.",
           "말투 때문에 무시당한 적이 있어요.", "한국어로 편하게 이야기할 친구가 필요해요."],
}
# 이야기 번역(Google) 대신 쓸 시연용 번역: 원문 → (한국어, 영어, 원래 언어)
DEMO_TR = {
    "Tôi vừa háo hức vừa hơi lo lắng.": ("설레기도 하고 조금 걱정되기도 했어요.", "I was excited and a little worried.", "vi"),
    "Gọi video với gia đình giúp tôi có thêm sức mạnh.": ("가족과 영상 통화를 하면 힘이 나요.", "Video calls with my family give me strength.", "vi"),
    "Có người nói chuyện với tôi bằng giọng khó chịu vì tôi nói tiếng Hàn chưa giỏi.":
        ("한국어를 잘 못한다고 불친절하게 말하는 사람이 있었어요.", "Some people spoke to me rudely because my Korean is not good yet.", "vi"),
    "Tôi cần một người bạn Hàn Quốc để trò chuyện.": ("이야기를 나눌 한국 친구가 필요해요.", "I need a Korean friend to talk with.", "vi"),
    "I was excited to start a new life.": ("새로운 삶을 시작한다는 게 설렜어요.", None, "en"),
    "My friends from church help me a lot.": ("교회 친구들이 많이 도와줘요.", None, "en"),
    "Sometimes people stare at me on the bus.": ("가끔 버스에서 사람들이 저를 빤히 쳐다봐요.", None, "en"),
    "I need more time to practice Korean.": ("한국어를 연습할 시간이 더 필요해요.", None, "en"),
    "새로운 일을 해 보고 싶어서 설렜어요.": (None, "I was excited to try a new job.", "ko"),
    "회사 동료들이 친절하게 도와줘요.": (None, "My coworkers kindly help me.", "ko"),
    "가게에서 제 말을 못 알아듣는 척했어요.": (None, "At a store, they pretended not to understand me.", "ko"),
    "주말에 함께 운동할 친구가 필요해요.": (None, "I need a friend to exercise with on weekends.", "ko"),
    MY_ANSWERS["ko"][0]: (None, "I wanted to study in a new place, so I was excited.", "ko"),
    MY_ANSWERS["ko"][1]: (None, "Video calls with my friends back home give me strength.", "ko"),
    MY_ANSWERS["ko"][2]: (None, "I was ignored once because of my accent.", "ko"),
    MY_ANSWERS["ko"][3]: (None, "I need a friend to talk with comfortably in Korean.", "ko"),
    MY_ANSWERS["en"][0]: ("새로운 곳에서 공부하고 싶었어요. 설렜어요!", None, "en"),
    MY_ANSWERS["en"][1]: ("고향 친구들과 영상 통화를 하면 힘이 나요.", None, "en"),
    MY_ANSWERS["en"][2]: ("말투 때문에 저를 무시한 사람들이 있었어요.", None, "en"),
    MY_ANSWERS["en"][3]: ("한국어로 이야기할 친구가 필요해요.", None, "en"),
}
MOCK_APP_JS = "export function initializeApp(){ return {}; }"
MOCK_FS_JS = r"""
const posts = window.__DEMO_POSTS__ || [];
const listeners = [];
const emit = () => { const snap = { docs: posts.map((p) => ({ id: p.id, data: () => ({ ...p.data }) })) }; listeners.forEach((f) => f(snap)); };
export const getFirestore = () => ({});
export const collection = () => ({});
export const query = () => ({});
export const orderBy = () => ({});
export const doc = (db, col, id) => ({ id });
export const increment = (n) => ({ __inc: n });
export const deleteField = () => ({ __del: true });
export function onSnapshot(q, cb) { listeners.push(cb); setTimeout(emit, 200); return () => {}; }
export async function addDoc(col, data) { const id = "me" + Date.now(); posts.unshift({ id, data }); setTimeout(emit, 30); return { id }; }
export async function updateDoc(ref, patch) {
  const p = posts.find((x) => x.id === ref.id);
  if (p) for (const k in patch) {
    const v = patch[k];
    if (v && v.__del) delete p.data[k];
    else p.data[k] = v && v.__inc ? (p.data[k] || 0) + v.__inc : v;
  }
  emit();
}
export async function deleteDoc() {}
export async function getDocs() { return { docs: [] }; }
"""

# ───────────────────────── 장(章) 이름 (영어, 한국어) ─────────────────────────
CHAPTERS = [
    ("Welcome", "환영해요"),
    ("Getting started", "시작하기"),
    ("Step 1  Make your avatar", "1단계 아바타 만들기"),
    ("Step 2  How I feel now", "2단계 나의 지금 마음"),
    ("Step 3  My story", "3단계 나의 이야기"),
    ("Step 4  Share your story", "4단계 이야기 올리기"),
    ("Step 5  Everyone's stories", "5단계 모두의 이야기"),
    ("Help", "도움말"),
]


# ═════════════════════════ 1. 촬영 ═════════════════════════
class Recorder:
    def __init__(self, page):
        self.page, self.items, self.caps, self.n = page, [], [], 0
        self.chap = 0

    def chapter(self, i):
        self.chap = i

    def cap(self, en, ko):
        """자막 한 개 = 영어 + 한국어. 영상 언어 쪽이 위·크게, 음성도 그 언어로 읽어요"""
        self.caps.append({"en": en, "ko": ko, "chap": self.chap})

    def snap(self, dur, tap=None, box=None, fade=True):
        self.n += 1
        name = f"f{self.n:04d}.png"
        self.page.screenshot(path=str(shots() / name))
        self.items.append({"img": name, "dur": dur, "cap": len(self.caps) - 1, "tap": tap, "box": box, "fade": fade})

    def card(self, kind, dur=2):
        self.items.append({"card": kind, "dur": dur, "cap": len(self.caps) - 1, "fade": True})

    def _box(self, sel):
        loc = self.page.locator(sel).first
        loc.scroll_into_view_if_needed()
        self.page.wait_for_timeout(250)
        return loc, loc.bounding_box()

    def tap(self, sel, wait=700, ring=0.9):
        loc, b = self._box(sel)
        self.snap(ring, tap=[b["x"] + b["width"] / 2, b["y"] + b["height"] / 2])
        loc.click()
        self.page.wait_for_timeout(wait)

    def hl(self, sel, dur=2.0, pad=6):
        _, b = self._box(sel)
        self.snap(dur, box=[b["x"] - pad, b["y"] - pad, b["width"] + pad * 2, b["height"] + pad * 2])

    def type(self, text, step=2):
        for i in range(0, len(text), step):
            self.page.keyboard.type(text[i:i + step])
            self.page.wait_for_timeout(40)
            self.snap(0.12, fade=False)

    def scroll(self, y, target="window", steps=6):
        js_get = "window.scrollY" if target == "window" else f"document.querySelector('{target}').scrollTop"
        y0 = self.page.evaluate(js_get)
        for k in range(1, steps + 1):
            yy = y0 + (y - y0) * (1 - (1 - k / steps) ** 2)
            if target == "window":
                self.page.evaluate(f"window.scrollTo(0, {yy})")
            else:
                self.page.evaluate(f"document.querySelector('{target}').scrollTop = {yy}")
            self.page.wait_for_timeout(30)
            self.snap(0.07, fade=False)


def serve_app():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Quiet, directory=str(APP))
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", PORT), handler)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def _tr_one(q, tl):
    if q in DEMO_TR:
        ko, en, src = DEMO_TR[q]
        t = {"ko": ko, "en": en}.get(tl)
        return (t or q), src
    src = "ko" if any("가" <= ch <= "힣" for ch in q) else "en"
    return q, src


def fake_translate(route):
    body = urllib.parse.parse_qs(route.request.post_data or "")
    q = (body.get("q") or [""])[0]
    url = urllib.parse.urlparse(route.request.url)
    tl = urllib.parse.parse_qs(url.query).get("tl", ["ko"])[0]
    parts = [_tr_one(line, tl) for line in q.split("\n")]
    full = "\n".join(t for t, _ in parts)
    route.fulfill(status=200, content_type="application/json", body=json.dumps([[[full, q, None, None]], None, parts[0][1]]))


def capture_avatars(page):
    """환영 장면에 쓸 아바타 줄 그림 (앱의 캐릭터 그대로)"""
    kinds = ["short", "cat", "curly", "panda", "long", "fox", "bunny", "dino", "bob", "penguin", "alien", "bear"]
    page.evaluate("""(kinds) => {
      const box = document.createElement('div');
      box.id = 'av-row-shot';
      box.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;display:flex;gap:6px;padding:6px;background:transparent';
      for (const k of kinds) {
        const svg = document.querySelector(`.av-opt[data-av="k"][data-v="${k}"] svg`);
        if (!svg) continue;
        const c = svg.cloneNode(true); c.style.cssText = 'width:64px;height:64px;display:block'; box.appendChild(c);
      }
      document.body.appendChild(box);
      const st = document.createElement('style'); st.id = 'av-row-style';
      st.textContent = 'html,body{background:transparent!important} body>*:not(#av-row-shot){visibility:hidden!important}';
      document.head.appendChild(st);
    }""", kinds)
    page.locator("#av-row-shot").screenshot(path=str(shots() / "avatars.png"), omit_background=True)
    page.evaluate("document.getElementById('av-row-shot').remove(); document.getElementById('av-row-style').remove()")


def capture():
    from playwright.sync_api import sync_playwright
    shots().mkdir(parents=True, exist_ok=True)
    for f in shots().glob("f*.png"):
        f.unlink()
    srv = serve_app()
    with sync_playwright() as pw:
        br = pw.chromium.launch(channel="chrome", headless=True, args=[f"--lang={LANGS[LANG]['locale']}"])
        ctx = br.new_context(viewport={"width": VW, "height": VH}, device_scale_factor=DPR, is_mobile=True,
                             has_touch=True, locale=LANGS[LANG]["locale"], service_workers="block")
        ctx.add_init_script(DEMO_POSTS_JS)
        ctx.route("https://www.gstatic.com/firebasejs/**/firebase-app.js",
                  lambda r: r.fulfill(status=200, content_type="text/javascript", body=MOCK_APP_JS))
        ctx.route("https://www.gstatic.com/firebasejs/**/firebase-firestore.js",
                  lambda r: r.fulfill(status=200, content_type="text/javascript", body=MOCK_FS_JS))
        ctx.route("https://translate.googleapis.com/**", fake_translate)
        page = ctx.new_page()
        page.goto(f"http://127.0.0.1:{PORT}/index.html")
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(2500)
        capture_avatars(page)
        R = Recorder(page)
        script(R, page)
        br.close()
    srv.shutdown()
    (shots() / "timeline.json").write_text(json.dumps({"items": R.items, "caps": R.caps}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"[{LANG}] 촬영 끝: 화면 {R.n}장, 자막 {len(R.caps)}개")


def script(R, page):
    # ── 환영
    R.chapter(0)
    R.cap("Nice to meet you! From now on, please listen carefully to how the app works, and follow along.",
          "반가워요. 지금부터 앱 설명을 잘 듣고 따라와 주세요.")
    R.card("hello")
    R.cap("Starting a life in a new country is not easy. This app helps you look back on your feelings about life in Korea.",
          "새로운 나라에서 살아가는 건 쉽지 않아요. 이 앱으로 한국 생활에서 느낀 내 마음을 돌아볼 수 있어요.")
    R.card("about")
    R.cap("You can also share your story with people who walked a similar path. There are no right or wrong answers. Your story matters.",
          "비슷한 길을 걸어온 사람들과 이야기를 나눌 수도 있어요. 정답은 없어요. 여러분의 이야기는 소중해요.")
    R.card("about")
    R.cap("Let's learn how to use the app, step by step.", "앱 사용 방법을 하나씩 함께 알아봐요.")
    R.card("title")

    # ── 시작하기
    R.chapter(1)
    R.cap("First, scan the QR code on the big screen with your phone camera. Then tap the link that appears.",
          "먼저 큰 화면의 QR 코드를 휴대폰 카메라로 찍어요. 그리고 화면에 뜨는 링크를 눌러요.")
    R.card("qr")
    R.cap("When the app opens, a welcome window appears. Choose the language you are comfortable with: Korean or English.",
          "앱을 열면 환영 창이 나와요. 편한 언어를 골라요. 한국어와 영어가 있어요.")
    R.snap(1.5)
    R.hl(".sheet .lang-grid", 2)
    R.cap("Then tap Start.", "그리고 [시작하기]를 눌러요.")
    R.tap("#g-next", wait=600)
    R.cap("You can change the language anytime with this button at the top.", "위쪽의 이 버튼으로 언제든 언어를 바꿀 수 있어요.")
    R.hl(".topbar .lang-btn", 2)

    # ── 1단계 아바타
    R.chapter(2)
    R.cap("Step one. Make an avatar that looks like you.", "1단계. 나를 닮은 아바타를 만들어요.")
    R.snap(2)
    R.cap("In the Shape tab, pick a character you like.", "[모양]에서 마음에 드는 캐릭터를 골라요.")
    R.tap('[data-av="k"][data-v="cat"]')
    R.snap(1)
    R.cap("In the Color tab, you can change the colors.", "[색]에서 색을 바꿀 수 있어요.")
    R.tap('[data-avtab="c"]', wait=500)
    R.tap('[data-av="c"][data-v="#FFD166"]', wait=500)
    R.tap('[data-av="h"][data-v="#FF6F9F"]', wait=500)
    R.snap(0.8)
    R.cap("You can also choose a face and extras.", "[표정]과 [꾸미기]도 골라 보세요.")
    R.tap('[data-avtab="f"]', wait=500)
    R.tap('[data-av="f"][data-v="grin"]', wait=500)
    R.tap('[data-avtab="a"]', wait=500)
    R.tap('[data-av="a"][data-v="flower"]', wait=500)
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(200)
    R.snap(1)
    R.cap("Type a nickname. Other people will see this name. It does not have to be your real name.",
          "별명을 써요. 다른 사람에게 보이는 이름이에요. 진짜 이름이 아니어도 괜찮아요.")
    R.tap("#user-name", wait=300)
    R.type(MY_NAME[LANG], step=1)
    R.snap(1)
    R.cap("Then tap the pink button, Start my journey.", "분홍 버튼 [여정 시작하기]를 눌러요.")
    R.tap("#start-btn", wait=900)

    # ── 2단계 지금 마음
    R.chapter(3)
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(300)
    R.cap("Step two. How do you feel now? On the bar, tap the spot closest to your feelings.",
          "2단계. 지금 내 마음은 어디쯤일까요? 막대에서 내 마음과 가장 가까운 곳을 눌러요.")
    R.snap(2)
    R.cap("You can also choose a spot between two stages. Your avatar moves there.",
          "두 단계 사이도 고를 수 있어요. 내 아바타가 그 자리로 움직여요.")
    R.tap('.spec-stop[data-pos="3.5"]', wait=900)
    R.snap(1)
    R.cap("An explanation of your spot appears below.", "아래에 내 자리에 대한 설명이 나와요.")
    R.hl("#spec-desc", 2)
    R.cap("Tap a stage name to read about that stage.", "단계 이름을 누르면 그 단계의 설명을 볼 수 있어요.")
    R.tap('.spec-label[data-stage="3"]', wait=600)
    R.hl("#spec-desc", 2)
    R.cap("Remember: no stage is good or bad. Your feelings can change over time.",
          "기억해 주세요. 4단계에 좋고 나쁜 것은 없어요. 마음은 시간이 지나면 바뀔 수 있어요.")
    y = page.evaluate("document.querySelector('#spectrum-note').getBoundingClientRect().top + window.scrollY - 120")
    R.scroll(y)
    R.hl("#spectrum-note", 2)
    R.cap("Tap Next.", "[다음]을 눌러요.")
    R.tap("#pos-next", wait=900)

    # ── 3단계 나의 이야기
    R.chapter(4)
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(300)
    R.cap("Step three. Think about your life in Korea, and answer four questions.",
          "3단계. 한국에서의 생활을 떠올리며 질문 4개에 답해요.")
    R.snap(2)
    R.hl(".q-about", 2)
    R.cap("Please answer all four questions.", "4개 모두 답해야 올릴 수 있어요.")
    for qi, ans in enumerate(MY_ANSWERS[LANG]):
        if qi == 3:
            R.cap("When you finish, tap Share my story.", "다 쓰면 [이야기 올리기]를 눌러요.")
        top = page.evaluate(f"document.querySelector('textarea[data-qidx=\"{qi}\"]').closest('.qw').getBoundingClientRect().top + window.scrollY - 90")
        R.scroll(top)
        R.tap(f'textarea[data-qidx="{qi}"]', wait=200, ring=0.6)
        R.type(ans, step=3 if LANG == "en" else 2)
        R.snap(0.6)
    R.tap("#share-btn", wait=900)

    # ── 4단계 올리기
    R.chapter(5)
    R.cap("Step four. There are two ways to share your story.", "4단계. 이야기를 올리는 방법은 두 가지예요.")
    R.snap(2)
    R.cap("Share publicly: everyone can read your story and say Me too.", "[공개로 올리기]: 모두가 내 이야기를 읽고 공감을 보낼 수 있어요.")
    R.hl("#sh-pub", 2)
    R.cap("Share privately: your answers are hidden. Only your avatar and your spot are shown.",
          "[비공개로 올리기]: 내 글은 가려지고, 아바타와 내 자리만 보여요.")
    R.hl("#sh-priv", 2)
    R.cap("If you share privately, set a 4-digit PIN. Choose numbers you will not forget.",
          "비공개로 올리면 숫자 4자리 비밀번호를 정해요. 잊지 않을 숫자로 정해 주세요.")
    R.tap("#sh-priv", wait=900)
    R.tap("#sh-pin", wait=200, ring=0.6)
    R.type("0828", step=1)
    R.snap(0.8)
    R.cap("With this PIN, you can see or edit your story later.", "이 비밀번호로 나중에 내 글을 다시 보거나 고칠 수 있어요.")
    R.snap(1)
    R.tap("#sh-priv-go", wait=2500)
    R.cap("Your story is shared! Now tap See everyone's stories.", "이야기가 올라갔어요! 이제 [모두의 이야기 보러 가기]를 눌러요.")
    R.snap(1.5)
    R.tap("#go-board", wait=900)

    # ── 5단계 모두의 이야기
    R.chapter(6)
    R.cap("Step five. First, a short guide appears. Read it page by page.", "5단계. 먼저 짧은 사용법이 나와요. 한 장씩 넘겨 읽어요.")
    R.snap(1.5)
    for k in range(8):
        R.tap("#car-next", wait=500, ring=0.5)
        R.snap(0.7)
    R.cap("When you finish, tap See the stories.", "다 읽었으면 [이야기 보러 가기]를 눌러요.")
    R.tap("#car-next", wait=1000)
    R.cap("Here, you can read the stories of everyone who joined. The stories in this video are only examples.",
          "이곳에서 참여한 모든 사람의 이야기를 읽을 수 있어요. 영상 속 이야기는 예시예요.")
    R.snap(2)
    R.cap("Private stories look blurred, like this.", "비공개 이야기는 이렇게 흐리게 가려져 보여요.")
    R.hl("#feed-list .post:nth-child(1) .private-box", 2)
    R.cap("Tap the arrows, or swipe, to see the next story.", "화살표를 누르거나 옆으로 밀어서 다음 이야기를 봐요.")
    R.tap("#deck-next", wait=900)
    R.snap(1)
    R.cap("If a story touches your heart, tap Me too. You can do this once for each story.",
          "마음에 닿은 이야기에는 [공감]을 눌러요. 이야기 하나에 한 번 누를 수 있어요.")
    R.tap("#feed-list .post:nth-child(2) [data-heart]", wait=900)
    R.snap(1.5)
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(300)
    R.cap("Tap a number on the bar to see only the stories from that spot.", "막대의 숫자를 누르면 그 자리의 이야기만 모아 봐요.")
    R.snap(1)
    R.tap('.pf-stop[data-filter="4"]', wait=900)
    R.snap(1.5)
    R.tap('[data-filter="all"]', wait=900)
    R.cap("Stories in other languages can be translated. Tap Translate stories, and choose Korean, English, or both.",
          "다른 언어로 쓴 이야기도 번역해서 읽을 수 있어요. [이야기 번역]을 누르고 한국어, 영어, 또는 둘 다를 골라요.")
    R.tap("#tr-btn", wait=700)
    R.tap('#sheet-body [data-tr="both"]', wait=1800)
    R.tap("#deck-next", wait=1500)
    y = page.evaluate("document.querySelector('#feed-list .post:nth-child(2) .qa').getBoundingClientRect().top + window.scrollY - 140")
    R.scroll(y)
    R.snap(2.5)
    R.cap("After everyone shares, we will look at the stories together on the big screen, and talk.",
          "모두 올리고 나면, 큰 화면으로 이야기를 함께 보며 나눠요.")
    R.snap(2)

    # ── 도움말
    R.chapter(7)
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(300)
    R.cap("If you have a question, tap Help at the top. It explains the steps and the four stages.",
          "궁금한 것이 있으면 위쪽 [Help]를 눌러요. 참여 방법과 문화적응 4단계 설명이 있어요.")
    R.tap('.tab[data-tab="journey"]', wait=700)
    R.tap("#help-top", wait=900)
    R.snap(1)
    h = page.evaluate("document.querySelector('#sheet-body .help-sec:nth-of-type(2)').offsetTop - 70")
    R.scroll(h, target="#sheet-body", steps=8)
    R.snap(1.5)
    R.chapter(0)
    R.cap("We all came from different paths, but we can walk together. Now, let's try it together!",
          "우리는 서로 다른 길에서 왔지만, 함께 걸을 수 있어요. 이제 같이 해 볼까요?")
    R.card("end", 3)


# ═════════════════════════ 2. 음성 ═════════════════════════
SR = 24000  # 음성 표본 주기 (Hz)


def say_text(t):
    return t.replace("[", "").replace("]", "")


def tts_all(caps):
    """자막마다 음성(wav)을 만들어요. 한 번 만든 음성은 다시 써요(_build/tts)."""
    import asyncio, hashlib, wave
    import edge_tts, imageio_ffmpeg
    d = BUILD / "tts"
    d.mkdir(parents=True, exist_ok=True)
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    voice, rate = LANGS[LANG]["voice"], LANGS[LANG]["rate"]
    out = []
    for c in caps:
        text = say_text(c[LANG])
        key = hashlib.md5(f"{voice}|{rate}|{text}".encode()).hexdigest()[:12]
        mp3, wav = d / f"{key}.mp3", d / f"{key}.wav"
        if not wav.exists():
            for attempt in range(3):
                try:
                    asyncio.run(edge_tts.Communicate(text, voice, rate=rate).save(str(mp3)))
                    break
                except Exception as e:
                    print("  음성 다시 시도:", e); time.sleep(2)
            subprocess.run([ff, "-y", "-loglevel", "error", "-i", str(mp3), "-ac", "1", "-ar", str(SR), "-sample_fmt", "s16", str(wav)], check=True)
        with wave.open(str(wav)) as w:
            pcm = w.readframes(w.getnframes())
        out.append(pcm)
    return out


# ═════════════════════════ 3. 영상 합치기 ═════════════════════════
W, H, FPS = 1920, 1080, 30
PINK, INK, SUB = (255, 111, 159), (43, 45, 66), (74, 79, 104)
LAV = (233, 228, 255)
SCREEN_H = 980
SCREEN_W = round(SCREEN_H * VW / VH)        # 453
PHONE_X, PHONE_Y = 150, (H - SCREEN_H) // 2  # 화면 왼쪽 위
CSS = SCREEN_W / VW                          # CSS 1px → 영상 픽셀
PANEL_X, PANEL_W = 770, 1040
GREETINGS = ["Hello!", "안녕하세요", "Xin chào", "Salam", "Olá!", "Bonjour", "Habari!", "Kumusta!", "Hola!", "Namaste"]


def font_path(weight):
    cache = BUILD / "fonts"
    cache.mkdir(parents=True, exist_ok=True)
    p = cache / f"Pretendard-{weight}.otf"
    if not p.exists():
        try:
            urllib.request.urlretrieve(f"https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/packages/pretendard/dist/public/static/Pretendard-{weight}.otf", p)
        except Exception:
            return "C:/Windows/Fonts/malgunbd.ttf" if weight != "Regular" else "C:/Windows/Fonts/malgun.ttf"
    return str(p)


@functools.lru_cache(None)
def F(weight, size):
    from PIL import ImageFont
    return ImageFont.truetype(font_path(weight), size)


def _greedy(draw, words, font, width):
    lines, cur = [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=font) <= width or not cur:
            cur = t
        else:
            lines.append(cur); cur = w
    if cur:
        lines.append(cur)
    return lines


def wrap(draw, text, font, width):
    """띄어쓰기 단위로 줄을 나누되, 줄 길이가 고르게 되도록 폭을 줄여 봐요 (마지막 줄만 짧게 남지 않게)"""
    words = text.split(" ")
    best = _greedy(draw, words, font, width)
    w = width
    while w > width * 0.5:
        w -= 10
        t = _greedy(draw, words, font, w)
        if len(t) > len(best):
            break
        best = t
    return best


@functools.lru_cache(None)
def background():
    from PIL import Image
    top, bot = (207, 230, 255), (255, 246, 236)
    g = Image.new("RGB", (1, H))
    for y in range(H):
        t = y / (H - 1)
        g.putpixel((0, y), tuple(round(a + (b - a) * t) for a, b in zip(top, bot)))
    return g.resize((W, H))


def rounded_mask(size, r):
    from PIL import Image, ImageDraw
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size[0] - 1, size[1] - 1], r, fill=255)
    return m


def shadowed_card(img, box, r, fill=(255, 255, 255)):
    from PIL import Image, ImageDraw, ImageFilter
    x0, y0, x1, y1 = box
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([x0, y0 + 12, x1, y1 + 12], r, fill=(60, 80, 140, 40))
    sh = sh.filter(ImageFilter.GaussianBlur(18))
    img.alpha_composite(sh)
    ImageDraw.Draw(img).rounded_rectangle(box, r, fill=fill)


def progress_bar(d, x0, x1, progress):
    d.rounded_rectangle([x0, H - 30, x1, H - 22], 4, fill=(255, 255, 255))
    d.rounded_rectangle([x0, H - 30, x0 + max(8, round((x1 - x0) * progress)), H - 22], 4, fill=PINK)


def caption_panel(img, cap, progress):
    """오른쪽 자막: 영상 언어(위·크게) → 다른 언어(아래)"""
    from PIL import ImageDraw
    d = ImageDraw.Draw(img)
    ch_en, ch_ko = CHAPTERS[cap["chap"]]
    c1, c2 = (ch_en, ch_ko) if LANG == "en" else (ch_ko, ch_en)
    f1, f2 = F("Bold", 32), F("Medium", 28)
    w1 = d.textlength(c1, font=f1)
    w2 = d.textlength(c2, font=f2)
    d.rounded_rectangle([PANEL_X, 110, PANEL_X + w1 + w2 + 96, 110 + 64], 32, fill=(255, 255, 255))
    d.text((PANEL_X + 30, 142), c1, font=f1, fill=PINK, anchor="lm")
    d.text((PANEL_X + 30 + w1 + 36, 143), c2, font=f2, fill=(118, 123, 149), anchor="lm")
    fa, fb = F("Bold", 54), F("Medium", 38)
    la = wrap(d, cap[LANG], fa, PANEL_W - 120)
    lb = wrap(d, cap[other(LANG)], fb, PANEL_W - 120)
    ha, hb = len(la) * 76, len(lb) * 58
    ch = 64 + ha + 46 + hb + 64
    cy0 = max(210, (H - ch) // 2)
    shadowed_card(img, (PANEL_X, cy0, PANEL_X + PANEL_W, cy0 + ch), 36)
    d = ImageDraw.Draw(img)
    y = cy0 + 64
    d.rounded_rectangle([PANEL_X + 34, y + 6, PANEL_X + 42, y + ha - 12], 4, fill=PINK)
    for ln in la:
        d.text((PANEL_X + 66, y), ln, font=fa, fill=INK); y += 76
    y += 14
    d.line([PANEL_X + 66, y, PANEL_X + PANEL_W - 60, y], fill=(236, 238, 245), width=3)
    y += 30
    for ln in lb:
        d.text((PANEL_X + 66, y), ln, font=fb, fill=SUB); y += 58
    name = "Cultural Adaptation Journey · 문화적응 여정" if LANG == "en" else "문화적응 여정 · Cultural Adaptation Journey"
    d.text((PANEL_X, H - 76), name, font=F("Medium", 26), fill=(118, 123, 149))
    progress_bar(d, PANEL_X, PANEL_X + PANEL_W, progress)


def subtitle_strip(img, cap):
    """카드 장면 아래 자막 (영상 언어 위, 다른 언어 아래)"""
    from PIL import ImageDraw
    d = ImageDraw.Draw(img)
    fa, fb = F("Bold", 46), F("Medium", 34)
    la = wrap(d, cap[LANG], fa, 1500)
    lb = wrap(d, cap[other(LANG)], fb, 1500)
    h = 36 + len(la) * 62 + 14 + len(lb) * 50 + 34
    y0 = H - 56 - h
    shadowed_card(img, (160, y0, W - 160, H - 56), 32)
    d = ImageDraw.Draw(img)
    y = y0 + 36
    for ln in la:
        d.text((W // 2, y), ln, font=fa, fill=INK, anchor="ma"); y += 62
    y += 14
    for ln in lb:
        d.text((W // 2, y), ln, font=fb, fill=SUB, anchor="ma"); y += 50
    return y0


def phone(img, shot):
    from PIL import Image
    bez = 16
    x0, y0 = PHONE_X - bez, PHONE_Y - bez
    shadowed_card(img, (x0, y0, x0 + SCREEN_W + bez * 2, y0 + SCREEN_H + bez * 2), 64, fill=(34, 36, 52))
    s = Image.open(shots() / shot).convert("RGB").resize((SCREEN_W, SCREEN_H), Image.LANCZOS)
    img.paste(s, (PHONE_X, PHONE_Y), rounded_mask((SCREEN_W, SCREEN_H), 48))


def qr_image(size):
    import qrcode
    from PIL import Image
    q = qrcode.QRCode(border=2, box_size=10, error_correction=qrcode.constants.ERROR_CORRECT_M)
    q.add_data(APP_URL); q.make(fit=True)
    return q.make_image(fill_color=(43, 45, 66), back_color="white").convert("RGB").resize((size, size), Image.NEAREST)


def bubble(img, x, y, text, fill):
    """포스터처럼 말풍선 인사말"""
    from PIL import ImageDraw
    d = ImageDraw.Draw(img)
    f = F("SemiBold", 38)
    w = d.textlength(text, font=f) + 64
    h = 72
    d.polygon([(x + 34, y + h - 4), (x + 58, y + h - 4), (x + 40, y + h + 20)], fill=INK)
    d.polygon([(x + 39, y + h - 6), (x + 53, y + h - 6), (x + 42, y + h + 11)], fill=fill)
    d.rounded_rectangle([x, y, x + w, y + h], 36, fill=fill, outline=INK, width=4)
    d.text((x + w / 2, y + h / 2 + 1), text, font=f, fill=INK, anchor="mm")


def two_lines(d, cx, y, en, ko, size_en, size_ko, color_ko=PINK):
    """영어·한국어 두 줄 제목: 영상 언어가 위·크게"""
    if LANG == "en":
        d.text((cx, y), en, font=F("ExtraBold", size_en), fill=INK, anchor="mm")
        d.text((cx, y + size_en * 0.5 + size_ko), ko, font=F("SemiBold", size_ko), fill=color_ko, anchor="mm")
    else:
        d.text((cx, y), ko, font=F("ExtraBold", size_en), fill=INK, anchor="mm")
        d.text((cx, y + size_en * 0.5 + size_ko), en, font=F("SemiBold", size_ko), fill=color_ko, anchor="mm")


def card_slide(kind, cap, progress):
    from PIL import Image, ImageDraw
    img = background().convert("RGBA")
    strip_top = subtitle_strip(img, cap)
    d = ImageDraw.Draw(img)
    cx = W // 2
    if kind == "hello":
        spots = [(150, 70), (560, 40), (1000, 64), (1440, 40), (90, 330), (1560, 300), (330, 560), (1300, 560), (760, 620)]
        for i, (x, y) in enumerate(spots):
            if y + 100 < strip_top:
                bubble(img, x, y, GREETINGS[i % len(GREETINGS)], LAV if i % 2 == 0 else (255, 255, 255))
        d = ImageDraw.Draw(img)
        if LANG == "en":
            d.text((cx, 270), "For migrants & families", font=F("ExtraBold", 92), fill=INK, anchor="mm")
            d.text((cx, 385), "living in Korea", font=F("ExtraBold", 92), fill=INK, anchor="mm")
            d.text((cx, 480), "한국에 사는 이주민과 가족을 위해 만들었어요", font=F("SemiBold", 42), fill=PINK, anchor="mm")
        else:
            d.text((cx, 300), "한국에 사는 이주민과 가족을 위해", font=F("ExtraBold", 84), fill=INK, anchor="mm")
            d.text((cx, 420), "For migrants & families living in Korea", font=F("SemiBold", 42), fill=PINK, anchor="mm")
    elif kind == "about":
        av = Image.open(shots() / "avatars.png").convert("RGBA")
        scale = 1500 / av.width
        av = av.resize((round(av.width * scale), round(av.height * scale)), Image.LANCZOS)
        img.alpha_composite(av, (cx - av.width // 2, 150))
        d = ImageDraw.Draw(img)
        two_lines(d, cx, 150 + av.height + 95, "Your feelings. Your story.", "나의 마음, 나의 이야기", 84, 44)
    elif kind == "title":
        shadowed_card(img, (cx - 640, 110, cx + 640, strip_top - 60), 48)
        d = ImageDraw.Draw(img)
        mid = (110 + strip_top - 60) // 2
        top_label = "How to use the app · 사용 설명서" if LANG == "en" else "사용 설명서 · How to use the app"
        d.text((cx, mid - 150), top_label, font=F("SemiBold", 40), fill=PINK, anchor="mm")
        if LANG == "en":
            d.text((cx, mid - 40), "Cultural Adaptation Journey", font=F("ExtraBold", 86), fill=INK, anchor="mm")
            d.text((cx, mid + 70), "문화적응 여정", font=F("Bold", 60), fill=SUB, anchor="mm")
        else:
            d.text((cx, mid - 40), "문화적응 여정", font=F("ExtraBold", 100), fill=INK, anchor="mm")
            d.text((cx, mid + 70), "Cultural Adaptation Journey", font=F("Bold", 54), fill=SUB, anchor="mm")
    else:  # qr, end
        top, bot = 60, strip_top - 40
        shadowed_card(img, (cx - 760, top, cx + 760, bot), 48)
        d = ImageDraw.Draw(img)
        qs = bot - top - 80
        img.paste(qr_image(qs), (cx - 720, top + 40))
        tx = cx - 720 + qs + 70
        y = top + 70
        pick = (lambda en, ko: (en, ko)) if LANG == "en" else (lambda en, ko: (ko, en))
        if kind == "qr":
            a, b = pick("Scan the QR code", "QR 코드로 들어가요")
            d.text((tx, y), a, font=F("ExtraBold", 72), fill=INK)
            d.text((tx, y + 92), b, font=F("SemiBold", 44), fill=SUB)
            y += 190
            for i, (en, ko) in enumerate([("Open your phone camera", "휴대폰 카메라를 켜요"), ("Point it at the QR code", "QR 코드를 비춰요"),
                                          ("Tap the link", "뜨는 링크를 눌러요")]):
                a, b = pick(en, ko)
                d.text((tx, y), f"{i + 1}  {a}", font=F("Bold", 40), fill=INK)
                d.text((tx + 52, y + 50), b, font=F("Regular", 30), fill=SUB)
                y += 100
        else:
            if LANG == "en":
                d.text((tx, y), "Different paths,", font=F("ExtraBold", 72), fill=INK)
                d.text((tx, y + 88), "walking together", font=F("ExtraBold", 72), fill=INK)
                d.text((tx, y + 190), "서로 다른 길에서 온 우리, 함께 걸어요", font=F("SemiBold", 38), fill=SUB)
            else:
                d.text((tx, y), "서로 다른 길에서 온 우리,", font=F("ExtraBold", 64), fill=INK)
                d.text((tx, y + 84), "함께 걸어요", font=F("ExtraBold", 64), fill=INK)
                d.text((tx, y + 190), "Different paths, walking together", font=F("SemiBold", 38), fill=SUB)
            a, b = pick("Now, let's try it together!", "이제 같이 해 볼까요?")
            d.text((tx, y + 270), a, font=F("Bold", 48), fill=PINK)
            a, b = pick("Scan the QR code to start", "QR 코드를 찍고 시작해요")
            d.text((tx, y + 360), a, font=F("Bold", 36), fill=INK)
            d.text((tx, y + 410), b, font=F("Regular", 30), fill=SUB)
    d = ImageDraw.Draw(img)
    progress_bar(d, 160, W - 160, progress)
    return img


def overlay(base, it, sec):
    """누르는 곳(분홍 동그라미)·강조 상자를 그려요. sec = 이 장면이 시작되고 흐른 시간(초)"""
    from PIL import Image, ImageDraw
    if not it.get("tap") and not it.get("box"):
        return base
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    if it.get("tap"):
        s = sec - it.get("lead", 0)                # 설명을 듣는 동안 기다렸다가 → 마지막에 눌러요
        if s >= 0:
            x = PHONE_X + it["tap"][0] * CSS
            y = PHONE_Y + it["tap"][1] * CSS
            k = min(1, s / 0.45)
            r = 46 - 18 * k
            d.ellipse([x - r, y - r, x + r, y + r], outline=PINK + (round(255 * k),), width=6)
            d.ellipse([x - 16, y - 16, x + 16, y + 16], fill=PINK + (round(150 * k),))
            if s > 0.5:
                p = min(1, (s - 0.5) / 0.4)
                rr = 28 + 40 * p
                d.ellipse([x - rr, y - rr, x + rr, y + rr], outline=PINK + (round(200 * (1 - p)),), width=5)
    if it.get("box"):
        bx, by, bw, bh = it["box"]
        x0, y0 = PHONE_X + bx * CSS, PHONE_Y + by * CSS
        x1, y1 = x0 + bw * CSS, y0 + bh * CSS
        a = round(170 + 85 * math.sin(sec * math.pi * 1.2) ** 2)
        d.rounded_rectangle([x0, y0, x1, y1], 16, outline=PINK + (a,), width=6)
    out = base.copy()
    out.alpha_composite(ov)
    return out


def compose():
    from PIL import Image
    import imageio_ffmpeg, wave
    tl = json.loads((shots() / "timeline.json").read_text(encoding="utf-8"))
    items, caps = tl["items"], tl["caps"]
    voices = tts_all(caps)
    LEAD_IN, TAIL = 0.35, 0.9
    # 자막마다: 음성이 끝나고 조금 쉴 때까지 + 읽을 시간만큼은 화면을 보여 줘요
    for ci, c in enumerate(caps):
        idx = [i for i, it in enumerate(items) if it["cap"] == ci]
        if not idx:
            continue
        vdur = len(voices[ci]) / 2 / SR
        read = len(c["en"].split()) / 2.6 + 1.0 if LANG == "en" else len(c["ko"]) / 7 + 1.0
        need = max(3.0, LEAD_IN + vdur + TAIL, read)
        have = sum(items[i]["dur"] for i in idx)
        if have < need:
            last = items[idx[-1]]
            if last.get("tap"):
                last["lead"] = need - have   # 누르기 전에 기다려요
            last["dur"] += need - have
    total = sum(it["dur"] for it in items)
    out = HERE / LANGS[LANG]["out"]
    print(f"[{LANG}] 영상 길이: {int(total // 60)}분 {round(total % 60)}초")

    # 음성 길 만들기: 자막이 시작되면 0.35초 뒤에 말해요
    pcm = bytearray(int((total + 1) * SR) * 2)
    t, starts = 0.0, {}
    for it in items:
        starts.setdefault(it["cap"], t)
        t += it["dur"]
    for ci, v in enumerate(voices):
        if ci not in starts:
            continue
        o = int((starts[ci] + LEAD_IN) * SR) * 2
        pcm[o:o + len(v)] = v[: max(0, len(pcm) - o)]
    wav = shots() / "narration.wav"
    with wave.open(str(wav), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(bytes(pcm))

    ff = imageio_ffmpeg.get_ffmpeg_exe()
    proc = subprocess.Popen([ff, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
                             "-i", "-", "-i", str(wav), "-map", "0:v", "-map", "1:a",
                             "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
                             "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", str(out)], stdin=subprocess.PIPE)
    elapsed, prev, frames_done, fade_n = 0.0, None, 0, round(0.25 * FPS)
    for n, it in enumerate(items):
        cap = caps[it["cap"]]
        prog = (elapsed + it["dur"]) / total
        if "card" in it:
            base = card_slide(it["card"], cap, prog)
        else:
            base = background().convert("RGBA")
            phone(base, it["img"])
            caption_panel(base, cap, prog)
        elapsed += it["dur"]
        nf = max(1, round(elapsed * FPS) - frames_done)
        moving = bool(it.get("tap") or it.get("box"))
        static = None if moving else base.convert("RGB").tobytes()
        for f in range(nf):
            fading = prev is not None and it.get("fade") and f < fade_n
            if static is not None and not fading:
                proc.stdin.write(static); continue
            fr = overlay(base, it, f / FPS).convert("RGB")
            if fading:
                fr = Image.blend(prev, fr, (f + 1) / (fade_n + 1))
            proc.stdin.write(fr.tobytes())
        frames_done += nf
        prev = overlay(base, it, nf / FPS).convert("RGB") if moving else base.convert("RGB")
    proc.stdin.close(); proc.wait()
    print(f"[{LANG}] 완성: {out.name} ({out.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    langs = ["en"]                     # 한국어 화면 영상은 12/7에 안 만들기로 함 (필요하면 --lang ko)
    if "--lang" in sys.argv:
        langs = [sys.argv[sys.argv.index("--lang") + 1]]
    for lg in langs:
        LANG = lg
        if "--compose" not in sys.argv:
            capture()
        compose()
