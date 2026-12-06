# 12/11 참가자용 타임라인 그림 만들기
# 쓰는 법: 이 폴더에서  python 타임라인만들기.py   (playwright 필요, 크롬 사용)
# 사람 그림·알약·붓 자국은 ../1. 포스터/_조각/ 을 같이 씀 (없으면 ../1. 포스터/포스터만들기.py 를 먼저 실행)
from pathlib import Path
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent

with sync_playwright() as pw:
    br = pw.chromium.launch(channel="chrome", headless=True)
    page = br.new_page(viewport={"width": 1122, "height": 1402}, device_scale_factor=1)
    page.goto((HERE / "타임라인.html").as_uri())
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(1200)
    page.screenshot(path=str(HERE / "타임라인.png"))
    br.close()
print("저장:", HERE / "타임라인.png")
