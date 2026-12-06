# -*- coding: utf-8 -*-
"""큰 화면에 띄울 QR 코드 화면(qr.html) 만들기 — python QR화면만들기.py
QR 그림은 파일 안에 들어 있어서 인터넷이 없어도 보여요. (글꼴만 인터넷에서 받아요. 없으면 맑은 고딕)"""
import io
from pathlib import Path
import qrcode
import qrcode.image.svg

APP_URL = "https://sidd0262-ops.github.io/psy-Cultural-adaptation/"
OUT = Path(__file__).resolve().parent / "qr.html"

q = qrcode.QRCode(border=0, error_correction=qrcode.constants.ERROR_CORRECT_M)
q.add_data(APP_URL)
q.make(fit=True)
buf = io.BytesIO()
q.make_image(image_factory=qrcode.image.svg.SvgPathImage).save(buf)
svg = buf.getvalue().decode("utf-8")
svg = svg[svg.index("<svg"):]  # xml 머리말 빼기

GREETINGS = ["Hello!", "안녕하세요", "Xin chào", "Salam", "Olá!", "Bonjour", "Habari!", "Kumusta!", "Hola!", "Namaste"]

html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>QR · Cultural Adaptation Journey</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>
  * {{ box-sizing: border-box; }}
  html, body {{ margin: 0; height: 100%; }}
  body {{
    font-family: "Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif;
    color: #2B2D42; letter-spacing: -0.01em; word-break: keep-all;
    background: linear-gradient(180deg, #CFE6FF 0%, #FFF6EC 100%);
    display: flex; align-items: center; justify-content: center; overflow: hidden;
  }}
  /* 16:9 무대: 어떤 모니터에서도 비율을 지켜요 */
  .stage {{ width: min(100vw, 177.78vh); height: min(56.25vw, 100vh); position: relative;
    display: flex; flex-direction: column; padding: 3.2% 4.5% 2.6%; font-size: min(0.5208vw, 0.9259vh); }}
  .hello {{ display: flex; flex-wrap: wrap; gap: 1.2em; justify-content: center; margin-bottom: 2.8em; }}
  .hello span {{ background: #fff; border: 0.16em solid #2B2D42; border-radius: 2em; padding: 0.3em 1em;
    font-size: 2.6em; font-weight: 600; position: relative; }}
  .hello span:nth-child(odd) {{ background: #E9E4FF; }}
  .main {{ flex: 1; display: flex; gap: 6em; align-items: center; justify-content: center; }}
  .qr-card {{ background: #fff; border-radius: 3em; padding: 3.6em; box-shadow: 0 1.2em 3em rgba(60, 80, 140, .16);
    display: flex; flex-direction: column; align-items: center; gap: 1.6em; }}
  .qr-card svg {{ width: 52em; height: 52em; display: block; }}
  .qr-card svg path {{ fill: #2B2D42; }}
  .url {{ font-size: 2.2em; color: #767B95; }}
  .text {{ max-width: 80em; }}
  .for {{ display: inline-block; background: #fff; color: #FF6F9F; font-weight: 700; font-size: 2.8em;
    border-radius: 2em; padding: 0.35em 1.1em; margin-bottom: 1em; }}
  h1 {{ font-size: 7.4em; line-height: 1.15; margin: 0; font-weight: 800; }}
  .ko-h {{ font-size: 3.9em; color: #4A4F68; margin: 0.35em 0 1.1em; font-weight: 600; }}
  ol {{ list-style: none; padding: 0; margin: 0; display: grid; gap: 1.1em; }}
  li {{ display: flex; align-items: center; gap: 0.9em; background: rgba(255, 255, 255, .78);
    border-radius: 1.4em; padding: 0.75em 1.3em; }}
  li b {{ flex: none; width: 1.7em; height: 1.7em; border-radius: 50%; background: #FF6F9F; color: #fff;
    display: grid; place-items: center; font-size: 2.6em; }}
  li .en {{ font-size: 3.5em; font-weight: 700; display: block; line-height: 1.3; }}
  li .ko {{ font-size: 2.7em; color: #4A4F68; display: block; line-height: 1.4; }}
  .foot {{ text-align: center; font-size: 2.3em; color: #767B95; margin-top: 1.6em; }}
  .foot b {{ color: #2B2D42; }}
  .fs {{ position: fixed; right: 1.2em; bottom: 1.2em; font: 600 15px/1 inherit; font-family: inherit;
    border: 0; background: #2B2D42; color: #fff; border-radius: 99px; padding: 12px 18px; cursor: pointer; opacity: .75; }}
  .fs:hover {{ opacity: 1; }}
  :fullscreen .fs, body.full .fs {{ display: none; }}
</style>
</head>
<body>
  <div class="stage">
    <div class="hello">{"".join(f"<span>{g}</span>" for g in GREETINGS)}</div>
    <div class="main">
      <div class="qr-card">
        {svg}
        <div class="url">{APP_URL.replace("https://", "").rstrip("/")}</div>
      </div>
      <div class="text">
        <div class="for">For migrants &amp; families living in Korea</div>
        <h1>Scan the QR code<br>with your phone camera</h1>
        <p class="ko-h">휴대폰 카메라로 QR 코드를 찍어 주세요</p>
        <ol>
          <li><b>1</b><div><span class="en">Open your phone camera</span><span class="ko">휴대폰 카메라를 켜요</span></div></li>
          <li><b>2</b><div><span class="en">Point it at the QR code</span><span class="ko">QR 코드를 비춰요</span></div></li>
          <li><b>3</b><div><span class="en">Tap the link that appears</span><span class="ko">화면에 뜨는 링크를 눌러요</span></div></li>
        </ol>
      </div>
    </div>
    <div class="foot"><b>Cultural Adaptation Journey</b> · 문화적응 여정 &nbsp;|&nbsp; Different paths, walking together · 서로 다른 길에서 온 우리, 함께 걷는 시간</div>
  </div>
  <button class="fs" onclick="document.documentElement.requestFullscreen?.(); document.body.classList.add('full');">⛶ 전체 화면 (F11)</button>
  <script>document.addEventListener("fullscreenchange", () => document.body.classList.toggle("full", !!document.fullscreenElement));</script>
</body>
</html>
"""
OUT.write_text(html, encoding="utf-8")
print("완성:", OUT)
