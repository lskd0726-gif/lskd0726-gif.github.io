import subprocess, glob
from PIL import Image, ImageDraw, ImageFont
B="/usr/share/fonts/truetype/nanum/NanumSquareB.ttf"
BG="/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf"
W,H=1080,1920
SRC=glob.glob("/root/.claude/uploads/*/b4711ac2-*.mp4")[0]
LOGO=glob.glob("/root/.claude/uploads/*/04724a24-image.png")[0]
def ctext(d,y,t,size,fill,stroke=0,font=B,sf=(0,0,0,255),shadow=0):
    f=ImageFont.truetype(font,size); w=d.textlength(t,font=f); x=(W-w)/2
    if shadow: d.text((x+shadow,y+shadow),t,font=f,fill=(0,0,0,170),stroke_width=stroke,stroke_fill=(0,0,0,170))
    d.text((x,y),t,font=f,fill=fill,stroke_width=stroke,stroke_fill=sf)
# ---- static overlay
ov=Image.new("RGBA",(W,H),(0,0,0,0)); d=ImageDraw.Draw(ov)
src=Image.open(LOGO).convert("RGB").crop((365,545,1670,800))
a=src.convert("L").point(lambda v:max(0,min(255,int((v-35)*3.2))))
logo=src.convert("RGBA"); logo.putalpha(a)
lw=300; logo=logo.resize((lw,int(logo.height*lw/logo.width)),Image.LANCZOS)
ov.alpha_composite(logo,((W-lw)//2,1570))
ctext(d,190,"우사기 라이브",96,(255,255,255,255),stroke=7,shadow=5)      # 약
ctext(d,280,"실화?",190,(255,214,0,255),stroke=11,shadow=7)              # 강
ctext(d,1450,"요즘 난리난 그 영상 · 더미 텍스트 자리",38,(225,230,240,255),stroke=3,font=BG)
ov.save("overlay_static.png")
# ---- Korean subtitle segments (start,end,text,emphasis word)
segs=[
(0.5,3.0,"츠읍 츳 츳",None),
(3.0,5.0,"이~야~ 싫어싫어 츠읍 츳 츠읍","싫어싫어"),
(5.0,8.5,"하이야핫~ 푸르 푸르 야핫~ 이·이·이·야핫",None),
(8.5,11.0,"푸르르르르르륵 우라라 우 라~",None),
(11.0,12.6,"싫어 싫어","싫어 싫어"),
(14.5,16.5,"하이야핫~ 푸르 푸르 야핫~",None),
(16.5,19.0,"이~야~ 싫어싫어","싫어싫어"),
(19.0,21.0,"하이야핫~ 푸르 푸르 야핫~",None),
(21.0,23.9,"우 라~ 츠이예~ 츠이예~",None),
(25.5,28.0,"이~야~ 싫어싫어","싫어싫어"),
(28.0,30.0,"하이야핫~ 푸르 푸르 야핫~ 츠이예~ 츠이예~",None),
(30.0,32.5,"핫 핫 핫 핫 이야 이야 이야 이야",None),
(32.5,34.5,"하이야핫~ 푸르 푸르 야핫~ 우르르르르르르르",None),
(34.5,37.0,"이~야~ 싫어싫어 츠이예~ 츠이예~","싫어싫어"),
(44.0,46.6,"이야아아앗하~!!!","!!!"),
]
inputs=["-i",SRC,"-i","overlay_static.png"]; fc=[]
for i,(s,e,t,hl) in enumerate(segs):
    im=Image.new("RGBA",(W,100),(0,0,0,0)); dd=ImageDraw.Draw(im)
    size=60 if len(t)<=22 else 48
    f=ImageFont.truetype(B,size); tw=dd.textlength(t,font=f); x=(W-tw)/2; y=14
    for part,col in ([(t,(255,255,255,255))] if not hl else []):
        pass
    if hl and hl in t:
        pre,post=t.split(hl,1)
        parts=[(pre,(255,255,255,255)),(hl,(255,214,0,255)),(post,(255,255,255,255))]
    else: parts=[(t,(255,255,255,255))]
    cx=x
    for p,col in parts:
        dd.text((cx,y),p,font=f,fill=col,stroke_width=6,stroke_fill=(0,0,0,255)); cx+=dd.textlength(p,font=f)
    fn=f"sub{i:02d}.png"; im.save(fn); inputs+=["-i",fn]
chain="[0:v]split[a][b];[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=40:5,eq=brightness=-0.25[bg];[b]scale=1080:-2[fg];[bg][fg]overlay=0:(H-h)/2+20[v0];[v0][1:v]overlay=0:0[v1]"
last="v1"
for i,(s,e,t,hl) in enumerate(segs):
    chain+=f";[{last}][{i+2}:v]overlay=0:1310:enable='between(t,{s},{e})'[v{i+2}]"; last=f"v{i+2}"
chain+=f";[{last}]format=yuv420p[v]"
subprocess.run(["ffmpeg","-v","error","-y",*inputs,"-filter_complex",chain,"-map","[v]","-map","0:a","-c:v","libx264","-crf","20","-preset","medium","-r","30","-c:a","aac","-b:a","160k","-movflags","+faststart","usagi_live_rap_reels.mp4"],check=True)
