# 12월 문화적응 프로그램 포스터 만들기
# 쓰는 법: 이 폴더에서  python 포스터만들기.py   (Pillow · playwright 필요, 크롬 사용)
# 1) 디자인원본.png 가운데 글자를 지운 바탕과 장식 조각(알약·붓 자국·아이콘)을 _조각/ 에 만들고
# 2) 포스터.html 을 크롬으로 찍어 포스터.png (1122×1402, 인스타 4:5) 로 저장한다.
from pathlib import Path
from PIL import Image, ImageFilter, ImageChops

HERE = Path(__file__).resolve().parent
PARTS = HERE / "_조각"
PARTS.mkdir(exist_ok=True)
BG = (250, 247, 242)

src = Image.open(HERE / "디자인원본.png").convert("RGB")


def normalize(im):
    """바탕색을 흰색으로 맞춘 그림 (mix-blend-mode: multiply 로 얹으면 바탕에 자연스럽게 섞임)"""
    chans = [c.point(lambda v, b=b: min(255, round(v * 255 / b))) for c, b in zip(im.split(), BG)]
    return Image.merge("RGB", chans)


def ink_sprite(box, color):
    """어두운 선만 남긴 투명 PNG (아이콘용)"""
    g = src.crop(box).convert("L")
    alpha = g.point(lambda v: max(0, min(255, round((215 - v) * 255 / 150))))
    out = Image.new("RGBA", g.size, color + (0,))
    out.putalpha(alpha)
    return out


# 1. 글자 지운 바탕
bg = src.copy()
bg.paste(BG, (290, 428, 896, 746))
bg.paste(BG, (290, 746, 842, 950))
bg.save(PARTS / "바탕.png")

# 2. 보라 알약(글자·아이콘·붓 자국 지움)
pill_box = (318, 744, 798, 948)
pill = src.crop(pill_box)
r = pill.split()[0]
ink = r.point(lambda v: 255 if v < 215 else 0).filter(ImageFilter.MaxFilter(9))
# 알약 안 글자 자리 → 보라색, 오른쪽 위 붓 자국 자리 → 바탕색
fill = Image.new("RGB", pill.size, (234, 227, 242))
fill.paste(BG, (455, 0, pill.size[0], 50))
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
    normalize(src.crop(box)).save(PARTS / f"{name}.png")

# 4. 달력·시계 아이콘 (알약 안의 선 그림)
ink_sprite((382, 786, 434, 838), (20, 20, 24)).save(PARTS / "달력.png")
ink_sprite((438, 862, 494, 916), (20, 20, 24)).save(PARTS / "시계.png")

# 5. 크롬으로 찍기
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    br = pw.chromium.launch(channel="chrome", headless=True)
    page = br.new_page(viewport={"width": 1122, "height": 1402}, device_scale_factor=1)
    page.goto((HERE / "포스터.html").as_uri())
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(800)
    page.screenshot(path=str(HERE / "포스터.png"))
    br.close()
print("저장:", HERE / "포스터.png")
