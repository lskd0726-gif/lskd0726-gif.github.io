#!/usr/bin/env python3
"""Animarble 빠른 넘김 릴스 (이미 세로 9:16인 이미지들을 빠르게 넘기기).

"멈춰서 골라봐" 같은 밈용. 이미지를 화면 전체에 깔고 같은 틀(제목 위, 로고 아래)을 얹어
빠르게 반복해서 넘긴다.

사용법:
  python3 make_flip_reel.py 설정.json [출력.mp4]

설정 JSON 예시 (year_end_boyfriend.json 참고):
  {"title1": "...", "title2": "...",
   "seconds_per_image": 0.3, "loops": 3,
   "images": ["a.webp", "b.webp"]}
"""
import json, os, subprocess, sys
from PIL import Image, ImageOps
import make_reel as T

FPS = 30


def main():
    cfg_path = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.splitext(os.path.basename(cfg_path))[0] + "_reels.mp4"
    cfg = json.load(open(cfg_path, encoding="utf-8"))
    base = os.path.dirname(os.path.abspath(cfg_path))
    ov_path = os.path.join(base, ".overlay_tmp.png")
    T.static_overlay(cfg, ov_path)
    overlay = Image.open(ov_path).convert("RGBA"); os.remove(ov_path)

    frames = []
    for p in cfg["images"]:
        im = ImageOps.fit(Image.open(os.path.join(base, p)).convert("RGB"), (T.W, T.H), Image.LANCZOS)
        frames.append(Image.alpha_composite(im.convert("RGBA"), overlay).convert("RGB").tobytes())

    n = len(frames)
    if "duration" in cfg:   # 전체 길이(초)를 정하면 장마다 프레임을 고르게 나눔
        total = round(cfg["duration"] * FPS)
        seq = [frames[min(f * n // total, n - 1)] for f in range(total)]
    else:
        per = max(1, round(cfg.get("seconds_per_image", 0.3) * FPS))
        seq = [fr for fr in frames for _ in range(per)]
    proc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
                             "-s", f"{T.W}x{T.H}", "-r", str(FPS), "-i", "-",
                             "-c:v", "libx264", "-crf", "16", "-preset", "slow", "-pix_fmt", "yuv420p",
                             "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    for _ in range(cfg.get("loops", 3)):
        for fr in seq:
            proc.stdin.write(fr)
    proc.stdin.close()
    if proc.wait() != 0:
        sys.exit("ffmpeg failed")
    print("done:", out)


if __name__ == "__main__":
    main()
