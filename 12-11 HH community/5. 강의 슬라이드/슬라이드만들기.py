# 12/11 강의 슬라이드 만들기
# 쓰는 법: 이 폴더에서  python 슬라이드만들기.py
#   필요: node + pptxgenjs (처음 한 번 `npm install pptxgenjs`), playwright + 크롬, Pillow
# 1) 파란 크레용 선 장식(assets/deco-*.png, 투명)을 만들고
# 2) node build.js 로 강의슬라이드.pptx 와 _미리보기/preview.html 을 만들고
# 3) 미리보기를 장마다 그림으로 찍어 _미리보기/ 에 저장 (확인용)
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
PREV = HERE / "_미리보기"
PREV.mkdir(exist_ok=True)

FILTER = """
<filter id="crayon" x="-10%" y="-10%" width="120%" height="120%">
  <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="4" result="warp"/>
  <feDisplacementMap in="SourceGraphic" in2="warp" scale="4" xChannelSelector="R" yChannelSelector="G" result="line"/>
  <feTurbulence type="fractalNoise" baseFrequency="0.33" numOctaves="3" seed="9" result="grain"/>
  <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0.62  0 0 0 0 0.58  0 0 0 0 0.95  0 0 0 -12 5" result="light"/>
  <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0.16  0 0 0 0 0.09  0 0 0 0 0.62  0 0 0 6 -2.6" result="dark"/>
  <feComposite in="light" in2="line" operator="in" result="lightOn"/>
  <feComposite in="dark" in2="line" operator="in" result="darkOn"/>
  <feMerge><feMergeNode in="line"/><feMergeNode in="darkOn"/><feMergeNode in="lightOn"/></feMerge>
</filter>"""

DECO = {  # 1920×1080 기준 파란 길
    "deco-title": ["M -40,90 C 60,150 120,200 160,260",
                   "M 1500,-40 C 1540,80 1640,150 1960,160",
                   "M 520,1120 C 700,930 1220,930 1400,1120",
                   "M -40,820 C 120,840 240,920 300,1120",
                   "M 1960,860 C 1840,880 1760,960 1730,1120"],
    "deco-section": ["M -40,960 C 300,760 760,820 940,1120",
                     "M 1960,140 C 1780,170 1660,90 1620,-40"],
    "deco-journey": ["M -40,640 C 100,620 180,610 260,600",
                     "M 260,600 C 420,520 570,680 727,600 C 890,520 1030,680 1193,600 C 1360,520 1500,680 1660,600",
                     "M 1660,600 C 1760,570 1850,600 1960,640"],
    "deco-key": ["M -40,1000 C 400,880 800,1060 1200,940 S 1760,900 1960,980"],
}

with sync_playwright() as pw:
    br = pw.chromium.launch(channel="chrome", headless=True)
    page = br.new_page(viewport={"width": 1920, "height": 1080})
    for name, paths in DECO.items():
        d = "".join(f'<path d="{p}"/>' for p in paths)
        page.set_content(f"""<html><body style="margin:0;background:transparent">
<svg width="1920" height="1080" viewBox="0 0 1920 1080"><defs>{FILTER}</defs>
<g fill="none" stroke="#3a27c9" stroke-width="18" stroke-linecap="round" filter="url(#crayon)">{d}</g></svg></body></html>""")
        page.screenshot(path=str(ASSETS / f"{name}.png"), omit_background=True)
    br.close()

# 앱 QR 코드
import qrcode
APP_URL = "https://sidd0262-ops.github.io/psy-Cultural-adaptation/"
q = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, box_size=20, border=1)
q.add_data(APP_URL); q.make(fit=True)
q.make_image(fill_color="black", back_color="white").save(ASSETS / "qr.png")

subprocess.run(["node", "build.js"], cwd=HERE, check=True)

# 클라우드(구글 슬라이드)에서 잘 열리게 ZIP 안의 폴더 항목을 뺌
import zipfile, shutil
src = HERE / "강의슬라이드.pptx"; tmp = HERE / "_tmp.pptx"
with zipfile.ZipFile(src) as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
    for item in zin.infolist():
        if not item.filename.endswith("/"):
            zout.writestr(item, zin.read(item.filename))
shutil.move(tmp, src)

with sync_playwright() as pw:
    br = pw.chromium.launch(channel="chrome", headless=True)
    page = br.new_page(viewport={"width": 1920, "height": 1080})
    page.goto((PREV / "preview.html").as_uri())
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(1500)
    n = page.locator("section").count()
    shots = []
    for i in range(1, n + 1):
        p = PREV / f"slide-{i:02d}.png"
        page.locator(f"#s{i}").screenshot(path=str(p))
        shots.append(p)
    br.close()

# 한눈에 보기 (4장씩 한 줄)
ims = [Image.open(p).resize((480, 270)) for p in shots]
rows = (len(ims) + 3) // 4
sheet = Image.new("RGB", (4 * 480 + 30, rows * 270 + (rows + 1) * 10), (120, 120, 120))
for k, im in enumerate(ims):
    sheet.paste(im, (10 + (k % 4) * 485 - (k % 4) * 5 + (k % 4) * 5, 10 + (k // 4) * 280))
sheet.save(PREV / "한눈에보기.png")
print("완료:", HERE / "강의슬라이드.pptx", f"({n}장)")
