# -*- coding: utf-8 -*-
"""리캅 아이콘 파일을 한 번에 만든다(앱 · 웹 · 아이폰 · 알림용).
사용: python -X utf8 scripts/icons/make_icons.py <저장소 폴더> <견본을 둘 폴더>
그림 모양과 색은 icon.py 에 있다."""
import sys, pathlib
import numpy as np
from PIL import Image, ImageDraw
import icon as I

repo = pathlib.Path(sys.argv[1]); prev = pathlib.Path(sys.argv[2])
res = repo / "android/app/src/main/res"
M = I.M

def shape_mask(size, kind):
    m = Image.new("L", (size * 4, size * 4), 0); d = ImageDraw.Draw(m)
    if kind == "circle": d.ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
    else: d.rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=int(size * 4 * 0.22), fill=255)
    return m.resize((size, size), Image.LANCZOS)

# --- 안드로이드: 배경 층 · 그림 층 (108dp 기준, 가운데 72dp 가 보임)
bg, rgb, a = I.layers(1.04)
bg_img = I.to_img(bg)
fg_img = I.to_img(np.dstack([rgb, a * 255.0]), "RGBA")
full = I.to_img(bg * (1 - a[..., None]) + rgb * a[..., None])
for dens, px in (("mdpi", 108), ("hdpi", 162), ("xhdpi", 216), ("xxhdpi", 324), ("xxxhdpi", 432)):
    d = res / ("mipmap-" + dens); d.mkdir(parents=True, exist_ok=True)
    bg_img.resize((px, px), Image.LANCZOS).save(d / "ic_launcher_background.png", optimize=True)
    fg_img.resize((px, px), Image.LANCZOS).save(d / "ic_launcher_foreground.png", optimize=True)
    # 예전 방식 아이콘(안드로이드 8 미만용, 지금은 쓰이지 않지만 같은 그림으로 맞춰 둔다)
    lp = px * 48 // 108
    c0 = int(M * (1 - 72 / 108) / 2); crop = full.crop((c0, c0, M - c0, M - c0)).resize((lp, lp), Image.LANCZOS)
    for name, kind in (("ic_launcher.png", "round_rect"), ("ic_launcher_round.png", "circle")):
        o = Image.new("RGBA", (lp, lp), (0, 0, 0, 0)); o.paste(crop, (0, 0), shape_mask(lp, kind)); o.save(d / name, optimize=True)

# --- 웹 · 아이폰
web = I.compose(1.34)            # 홈 화면·아이폰(모서리는 기기가 깎는다)
mask = I.compose(1.20)           # 안드로이드 크롬 설치용(둥글게 잘려도 그림이 남게)
small = I.compose(1.55)          # 탭·머리 아이콘(작게 보여도 불꽃이 보이게)
web.resize((512, 512), Image.LANCZOS).save(repo / "assets/icon-512.png", optimize=True)
web.resize((192, 192), Image.LANCZOS).save(repo / "assets/icon-192.png", optimize=True)
web.resize((180, 180), Image.LANCZOS).save(repo / "assets/icon-180.png", optimize=True)
mask.resize((512, 512), Image.LANCZOS).save(repo / "assets/icon-maskable-512.png", optimize=True)
small.resize((192, 192), Image.LANCZOS).convert("RGBA").save(repo / "assets/icon.png", optimize=True)

# --- 알림·상태바용 단색 아이콘
d, bars, bottom = I.stat_vector()
(res / "drawable/ic_stat_happy.xml").write_text("""<?xml version="1.0" encoding="utf-8"?>
<!-- 상태바·알림에 쓰는 작은 아이콘(불꽃과 단). 안드로이드는 작은 아이콘의 색을 버리고 모양(알파)만 쓰기 때문에
     컬러 런처 아이콘을 그대로 쓰면 흰 네모로 보인다. 그래서 단색 벡터를 따로 둔다.
     파일 이름은 예전 그대로 둔다(코드가 이 이름으로 부른다). 모양은 scripts/icons/make_icons.py 가 만든다. -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <!-- 불꽃: 바깥 모양과 속 모양을 한 경로에 넣고 evenOdd 로 속을 뚫는다(최소 지원 버전 26). -->
    <path
        android:fillColor="#FFFFFFFF"
        android:fillType="evenOdd"
        android:pathData="%s" />
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="%s" />
</vector>
""" % (d, bars), encoding="utf-8")
print("알림 아이콘 아래 끝 y =", round(bottom, 2))

# --- 견본
prev.mkdir(parents=True, exist_ok=True)
web.save(prev / "리캅_아이콘_1024.png")
sheet = Image.new("RGB", (1500, 700), (24, 27, 33))
sheet.paste(web.resize((600, 600), Image.LANCZOS), (40, 50), shape_mask(600, "round_rect"))
c0 = int(M * (1 - 72 / 108) / 2); vis = full.crop((c0, c0, M - c0, M - c0))
x = 700
for sz in (300, 150, 96, 56):
    sheet.paste(vis.resize((sz, sz), Image.LANCZOS), (x, 50), shape_mask(sz, "circle")); x += sz + 34
x = 700
for sz in (300, 150, 96, 56):
    sheet.paste(vis.resize((sz, sz), Image.LANCZOS), (x, 390), shape_mask(sz, "round_rect")); x += sz + 34
sheet.save(prev / "리캅_아이콘_견본.png")
# 알림 아이콘 견본(벡터를 직접 그려 확인): 불꽃·심·단을 24 좌표로 그린다
pv = Image.new("L", (24 * 40, 24 * 40), 0); dr = ImageDraw.Draw(pv)
cx, top, fw, fh = 12.0, 1.9, 8.6, 12.6
dr.polygon([(x * 40, y * 40) for x, y in I.flame(cx, top, fw, fh)], fill=255)
dr.polygon([(x * 40, y * 40) for x, y in I.core(cx, top, fw, fh)], fill=0)
y = top + fh + 0.8
for w in (7.2, 11.4, 15.6):
    dr.rounded_rectangle(((cx - w / 2) * 40, y * 40, (cx + w / 2) * 40, (y + 1.6) * 40), radius=20, fill=255); y += 2.4
out = Image.new("RGB", (520, 240), (24, 27, 33))
for i, sz in enumerate((192, 96, 48, 24)):
    out.paste(Image.new("RGB", (sz, sz), (235, 235, 235)), (20 + sum((192, 96, 48, 24)[:i]) + i * 30, 24), pv.resize((sz, sz), Image.LANCZOS))
out.save(prev / "알림아이콘_견본.png")
print("ok")
