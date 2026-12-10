#!/usr/bin/env python3
"""Animarble 릴스 템플릿.

가로/세로 아무 영상이나 넣으면 아래 틀로 1080x1920 릴스를 만든다.
  - 맨 위: 제목 1줄(흰색, 작게) + 제목 2줄(파란색, 크고 굵게)
  - 가운데: 원본 영상 (뒤 배경은 같은 영상을 흐리게)
  - 영상 바로 아래: 한글 자막 (강조 단어는 파란색)
  - 맨 아래: Animarble 로고 (작게)

사용법:
  python3 make_reel.py 입력영상.mp4 설정.json [출력.mp4]

설정 JSON 예시 (usagi_live_rap.json 참고):
  {"title1": "우사기 라이브", "title2": "실화?",
   "subs": [{"start": 3.0, "end": 5.0, "text": "이~야~ 싫어싫어", "highlight": "싫어싫어"}]}
subs는 비워도 된다.
"""
import json, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, "assets/fonts/NanumSquareB.ttf")
LOGO = os.path.join(HERE, "assets/animarble_logo.png")
W, H = 1080, 1920
WHITE = (255, 255, 255, 255)
BLUE = (40, 140, 255, 255)   # 강조색
LOGO_W, LOGO_Y = 300, 1570
TITLE1_Y, TITLE1_SIZE = 190, 96
TITLE2_Y, TITLE2_SIZE = 280, 190
SUB_Y = 1310


def center_text(d, y, text, size, fill, stroke, shadow=0):
    f = ImageFont.truetype(FONT, size)
    x = (W - d.textlength(text, font=f)) / 2
    if shadow:
        d.text((x + shadow, y + shadow), text, font=f, fill=(0, 0, 0, 170),
               stroke_width=stroke, stroke_fill=(0, 0, 0, 170))
    d.text((x, y), text, font=f, fill=fill, stroke_width=stroke, stroke_fill=(0, 0, 0, 255))


def static_overlay(cfg, path):
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    logo = Image.open(LOGO).convert("RGBA")
    logo = logo.resize((LOGO_W, int(logo.height * LOGO_W / logo.width)), Image.LANCZOS)
    ov.alpha_composite(logo, ((W - LOGO_W) // 2, LOGO_Y))
    if cfg.get("title1"):
        center_text(d, TITLE1_Y, cfg["title1"], TITLE1_SIZE, WHITE, 7, shadow=5)
    if cfg.get("title2"):
        size = TITLE2_SIZE
        while d.textlength(cfg["title2"], font=ImageFont.truetype(FONT, size)) > 1000:
            size -= 5   # 긴 제목은 화면 폭에 맞게 줄임
        center_text(d, TITLE2_Y + (TITLE2_SIZE - size) // 2, cfg["title2"], size, BLUE, 11, shadow=7)
    ov.save(path)


def sub_image(text, highlight, path):
    im = Image.new("RGBA", (W, 100), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    size = 60 if len(text) <= 22 else 48
    f = ImageFont.truetype(FONT, size)
    parts = [(text, WHITE)]
    if highlight and highlight in text:
        pre, post = text.split(highlight, 1)
        parts = [(pre, WHITE), (highlight, BLUE), (post, WHITE)]
    x = (W - d.textlength(text, font=f)) / 2
    for p, col in parts:
        d.text((x, 14), p, font=f, fill=col, stroke_width=6, stroke_fill=(0, 0, 0, 255))
        x += d.textlength(p, font=f)
    im.save(path)


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    src, cfg_path = sys.argv[1], sys.argv[2]
    out = sys.argv[3] if len(sys.argv) > 3 else os.path.splitext(os.path.basename(cfg_path))[0] + "_reels.mp4"
    cfg = json.load(open(cfg_path, encoding="utf-8"))
    subs = cfg.get("subs", [])
    tmp = tempfile.mkdtemp()
    static_overlay(cfg, f"{tmp}/overlay.png")
    inputs = ["-i", src, "-i", f"{tmp}/overlay.png"]
    src_w = int(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                                "stream=width", "-of", "csv=p=0", src], capture_output=True, text=True).stdout.strip() or 1080)
    # 저화질 원본은 노이즈를 줄이고 고품질로 확대한 뒤 선명하게 보정
    enhance = "hqdn3d=1.5:1.5:6:6,scale=1080:-2:flags=lanczos,unsharp=5:5:0.9:3:3:0.4" if src_w < 1080 else "scale=1080:-2:flags=lanczos"
    chain = ("[0:v]split[a][b];"
             "[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=40:5,eq=brightness=-0.25[bg];"
             f"[b]{enhance}[fg];[bg][fg]overlay=0:(H-h)/2+20[v0];[v0][1:v]overlay=0:0[v1]")
    last = "v1"
    for i, s in enumerate(subs):
        p = f"{tmp}/sub{i:03d}.png"
        sub_image(s["text"], s.get("highlight"), p)
        inputs += ["-i", p]
        chain += f";[{last}][{i + 2}:v]overlay=0:{SUB_Y}:enable='between(t,{s['start']},{s['end']})'[s{i}]"
        last = f"s{i}"
    chain += f";[{last}]format=yuv420p[v]"
    subprocess.run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", chain,
                    "-map", "[v]", "-map", "0:a?", "-c:v", "libx264", "-crf", "16", "-preset", "slow", "-profile:v", "high",
                    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out], check=True)
    print("done:", out)


if __name__ == "__main__":
    main()
