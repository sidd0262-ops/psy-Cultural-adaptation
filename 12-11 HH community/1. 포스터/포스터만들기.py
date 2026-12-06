# 12월 문화적응 프로그램 포스터 만들기
# 쓰는 법: 이 폴더에서  python 포스터만들기.py   (Pillow · playwright 필요, 크롬 사용)
# 1) 디자인원본.png 에서 사람 그림·보라 알약·붓 자국·아이콘을 오려 _조각/ 에 저장하고
# 2) 포스터.html 을 크롬으로 찍어 포스터.png (1122×1402, 인스타 4:5) 로 저장한다.
from pathlib import Path
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
PARTS = HERE / "_조각"
PARTS.mkdir(exist_ok=True)
BG = (250, 247, 242)

src = Image.open(HERE / "디자인원본.png").convert("RGB")


def normalize(im):
    """바탕색을 흰색으로 맞춘 그림 (mix-blend-mode: multiply 로 얹으면 바탕에 자연스럽게 섞임)"""
    chans = [c.point(lambda v, b=b: min(255, round(v * 255 / b))) for c, b in zip(im.split(), BG)]
    return Image.merge("RGB", chans)


def ink_sprite(box, color=(20, 20, 24), drop_blue=False):
    """검은 선만 남긴 투명 PNG (사람 그림·아이콘). drop_blue=True 면 닿아 있는 파란 선을 지움"""
    im = src.crop(box)
    g = im.convert("L")
    alpha = g.point(lambda v: max(0, min(255, round((220 - v) * 255 / 150))))
    if drop_blue:
        r, _, b = im.split()
        mask = Image.new("L", im.size, 0)
        rp, bp = r.load(), b.load()
        mp = mask.load()
        for y in range(im.size[1]):
            for x in range(im.size[0]):
                if bp[x, y] - rp[x, y] > 45:
                    mp[x, y] = 255
        mask = mask.filter(ImageFilter.MaxFilter(5))
        alpha.paste(0, mask=mask)
    out = Image.new("RGBA", im.size, color + (0,))
    out.putalpha(alpha)
    return out


# 1. 사람 그림 7명 (원본 그대로, 파란 선만 떼어냄)
FIGURES = {
    "스케이트": (148, 130, 252, 338),
    "지팡이": (552, 224, 656, 418),
    "반바지": (918, 108, 994, 322),
    "강아지": (164, 604, 296, 804),
    "유모차": (822, 818, 972, 1042),
    "곱슬머리": (144, 1052, 222, 1266),
    "긴머리": (544, 1092, 626, 1296),
}
for name, box in FIGURES.items():
    ink_sprite(box, drop_blue=True).save(PARTS / f"사람-{name}.png")

# 2. 보라 알약(글자·아이콘·붓 자국 지움)
pill = src.crop((318, 744, 798, 948))
r = pill.split()[0]
ink = r.point(lambda v: 255 if v < 215 else 0).filter(ImageFilter.MaxFilter(9))
# 오른쪽 위 붓 자국 자리는 좌우 대칭인 왼쪽 위 픽셀로 채움 (알약 가장자리 모양 유지)
w = pill.size[0]
pp, mp = pill.load(), ink.load()
for y in range(0, 70):
    for x in range(420, w):
        if mp[x, y]:
            pp[x, y] = pp[w - 1 - x, y]
            mp[x, y] = 0
fill = Image.new("RGB", pill.size, (234, 227, 242))
pill = Image.composite(fill, pill, ink)
soft = pill.filter(ImageFilter.GaussianBlur(3))
pill = Image.composite(soft, pill, ink.filter(ImageFilter.MaxFilter(5)))
normalize(pill).save(PARTS / "알약.png")

# 3. 파란 붓 자국들 (원본 그대로)
for name, box in {
    "반짝위": (782, 432, 862, 494),
    "반짝아래": (774, 736, 830, 796),
    "밑줄왼쪽": (330, 616, 436, 652),
    "밑줄오른쪽": (716, 612, 836, 646),
}.items():
    im = normalize(src.crop(box))
    # 파란 붓 자국만 남기고 나머지(알약 가장자리 등)는 흰색으로
    px = im.load()
    for y in range(im.size[1]):
        for x in range(im.size[0]):
            r_, g_, b_ = px[x, y]
            if b_ - r_ < 40:
                px[x, y] = (255, 255, 255)
    im.save(PARTS / f"{name}.png")

# 4. 달력·시계 아이콘
ink_sprite((382, 786, 434, 838)).save(PARTS / "달력.png")
ink_sprite((438, 862, 494, 916)).save(PARTS / "시계.png")

# 5. 크롬으로 찍기
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    br = pw.chromium.launch(channel="chrome", headless=True)
    page = br.new_page(viewport={"width": 1122, "height": 1402}, device_scale_factor=1)
    page.goto((HERE / "포스터.html").as_uri())
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(1200)
    page.screenshot(path=str(HERE / "포스터.png"))
    br.close()
print("저장:", HERE / "포스터.png")
