#!/usr/bin/env python3
"""Animarble 사진 릴스 템플릿 (사진 여러 장 → 짧은 릴스 영상).

영상 템플릿(make_reel.py)과 같은 틀:
  맨 위 제목(흰색 작은 줄 + 파란색 큰 줄) / 가운데 사진 / 맨 아래 작은 Animarble 로고.
사진은 모두 같은 4:5 비율로 잘라 크기를 통일하고, 장마다 살짝 줌인된다.

사용법:
  python3 make_photo_reel.py 설정.json [출력.mp4]

설정 JSON 예시 (jjk_exhibition.json 참고):
  {"title1": "...", "title2": "...", "duration": 10,
   "photos": [{"path": "a.jpg", "cx": 0.5, "cy": 0.5, "zoom": 1.0}, ...]}
  cx, cy: 잘라낼 중심 (0~1, 사진 기준 비율), zoom: 1이면 최대 크기로 자르고, 작을수록 확대.
"""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageOps
import make_reel as T

FPS = 30
PW, PH = 840, 1050            # 사진 영역 (4:5)
PY = 500                      # 사진 위쪽 위치
LOGO_Y = 1590
RADIUS = 28
ZOOM_END = 1.05               # 장마다 끝날 때 확대 비율


def crop45(im, cx, cy, zoom):
    W, H = im.size
    if W / H > 4 / 5:
        ch = H * zoom; cw = ch * 4 / 5
    else:
        cw = W * zoom; ch = cw * 5 / 4
        if ch > H:
            ch = H * zoom; cw = ch * 4 / 5
    x0 = min(max(cx * W - cw / 2, 0), W - cw)
    y0 = min(max(cy * H - ch / 2, 0), H - ch)
    return im.crop((int(x0), int(y0), int(x0 + cw), int(y0 + ch)))


def main():
    cfg_path = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.splitext(os.path.basename(cfg_path))[0] + "_reels.mp4"
    cfg = json.load(open(cfg_path, encoding="utf-8"))
    base = os.path.dirname(os.path.abspath(cfg_path))
    T.LOGO_Y = LOGO_Y
    ov_path = os.path.join(base, ".overlay_tmp.png")
    T.static_overlay(cfg, ov_path)
    overlay = Image.open(ov_path).convert("RGBA"); os.remove(ov_path)

    mask = Image.new("L", (PW, PH), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, PW, PH), RADIUS, fill=255)

    slides = []
    for p in cfg["photos"]:
        im = ImageOps.exif_transpose(Image.open(os.path.join(base, p["path"]))).convert("RGB")
        c = crop45(im, p.get("cx", 0.5), p.get("cy", 0.5), p.get("zoom", 1.0))
        big = c.resize((int(PW * ZOOM_END) + 2, int(PH * ZOOM_END) + 2), Image.LANCZOS)
        bg = ImageOps.fit(c, (T.W, T.H)).filter(ImageFilter.GaussianBlur(45))
        bg = ImageEnhance.Brightness(bg).enhance(0.6)
        slides.append((big, bg))

    total = int(cfg.get("duration", 10) * FPS)
    n = len(slides)
    proc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
                             "-s", f"{T.W}x{T.H}", "-r", str(FPS), "-i", "-",
                             "-c:v", "libx264", "-crf", "20", "-preset", "medium", "-pix_fmt", "yuv420p",
                             "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    for f in range(total):
        i = min(f * n // total, n - 1)
        start, end = i * total / n, (i + 1) * total / n
        t = (f - start) / max(end - start - 1, 1)
        big, bg = slides[i]
        s = 1 + (ZOOM_END - 1) * t
        w, h = int(PW * s), int(PH * s)
        ph = big.resize((w, h), Image.BILINEAR)
        ph = ph.crop(((w - PW) // 2, (h - PH) // 2, (w - PW) // 2 + PW, (h - PH) // 2 + PH))
        frame = bg.copy()
        frame.paste(ph, ((T.W - PW) // 2, PY), mask)
        frame = Image.alpha_composite(frame.convert("RGBA"), overlay).convert("RGB")
        proc.stdin.write(frame.tobytes())
    proc.stdin.close()
    if proc.wait() != 0:
        sys.exit("ffmpeg failed")
    print("done:", out)


if __name__ == "__main__":
    main()
