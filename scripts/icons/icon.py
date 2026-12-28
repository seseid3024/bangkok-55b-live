# -*- coding: utf-8 -*-
"""리캅 아이콘: 방콕 왓 아룬(새벽 사원) 탑 모양 + 가운데 탑이 불꽃(파이어족).
도형을 좌표로 그려 크게 만든 뒤 줄여서 쓴다(모든 크기가 같은 그림)."""
import sys, math
import numpy as np
from PIL import Image, ImageDraw

M = 1024            # 원본 한 변
SS = 4              # 가장자리를 부드럽게: 두 배로 그려 줄인다
U = M / 1024.0      # 1024 기준 좌표 → 원본 좌표


def cubic(p0, p1, p2, p3, n=48):
    t = np.linspace(0, 1, n, endpoint=False)[:, None]
    p0, p1, p2, p3 = map(np.array, (p0, p1, p2, p3))
    return ((1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3).tolist()


def path(segs):
    """segs: ('M',p) ('L',p) ('C',p1,p2,p3) → 점 목록"""
    pts, cur = [], None
    for s in segs:
        if s[0] == 'M': cur = s[1]; pts.append(list(cur))
        elif s[0] == 'L': cur = s[1]; pts.append(list(cur))
        elif s[0] == 'C':
            pts += cubic(cur, s[1], s[2], s[3]); cur = s[3]; pts.append(list(cur))
    return pts


def rrect(x0, y0, x1, y1, r):
    """모서리 둥근 네모(점 목록)"""
    r = min(r, (x1 - x0) / 2, (y1 - y0) / 2)
    pts = []
    for cx, cy, a0 in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        for i in range(9):
            a = math.radians(a0 + i * 90 / 8)
            pts.append([cx + r * math.cos(a), cy + r * math.sin(a)])
    return pts


def flame_segs(cx, top, w, h):
    """불꽃 겉모양. 아래는 평평(단 위에 앉는다). cx 가운데, top 꼭대기 y."""
    P = lambda u, v: (cx + u * w, top + v * h)
    return [
        ('M', P(0.07, 0.00)),
        ('C', P(0.11, 0.21), P(0.50, 0.38), P(0.50, 0.70)),
        ('C', P(0.50, 0.87), P(0.40, 0.97), P(0.27, 1.00)),
        ('L', P(-0.27, 1.00)),
        ('C', P(-0.40, 0.97), P(-0.50, 0.87), P(-0.50, 0.70)),
        ('C', P(-0.50, 0.55), P(-0.41, 0.45), P(-0.31, 0.34)),
        ('C', P(-0.30, 0.44), P(-0.25, 0.51), P(-0.16, 0.53)),
        ('C', P(-0.22, 0.34), P(-0.11, 0.13), P(0.07, 0.00)),
    ]


def core_segs(cx, top, w, h):
    """불꽃 속(밝은 심)"""
    P = lambda u, v: (cx + u * w, top + v * h)
    return [
        ('M', P(0.05, 0.50)),
        ('C', P(0.08, 0.63), P(0.27, 0.69), P(0.27, 0.82)),
        ('C', P(0.27, 0.91), P(0.17, 0.955), P(0.02, 0.955)),
        ('C', P(-0.15, 0.955), P(-0.25, 0.91), P(-0.25, 0.81)),
        ('C', P(-0.25, 0.71), P(-0.12, 0.66), P(0.05, 0.50)),
    ]


def flame(cx, top, w, h): return path(flame_segs(cx, top, w, h))
def core(cx, top, w, h): return path(core_segs(cx, top, w, h))


def spire(cx, base, w, h):
    """옆 탑 몸통: 태국 탑처럼 아래는 종 모양, 위는 가늘고 긴 끝"""
    L = [('M', (cx - w / 2, base)),
         ('C', (cx - w / 2, base - 0.20 * h), (cx - 0.34 * w, base - 0.30 * h), (cx - 0.20 * w, base - 0.37 * h)),
         ('C', (cx - 0.11 * w, base - 0.44 * h), (cx - 0.075 * w, base - 0.74 * h), (cx, base - h)),
         ('C', (cx + 0.075 * w, base - 0.74 * h), (cx + 0.11 * w, base - 0.44 * h), (cx + 0.20 * w, base - 0.37 * h)),
         ('C', (cx + 0.34 * w, base - 0.30 * h), (cx + w / 2, base - 0.20 * h), (cx + w / 2, base))]
    return path(L)


def mark(scale=1.0, cy=512.0, water=False):
    """그림 조각들을 1024 기준 좌표로 돌려준다. scale 1.0 = 안드로이드 둥근 틀 안전 영역에 맞는 크기.
    왓 아룬: 넓은 단 위에 계단식 기단, 가운데 큰 탑(여기서는 불꽃), 양옆 작은 탑."""
    s = scale
    cx = 512.0
    gap = 6 * s
    plat = (404 * s, 22 * s)
    tiers = [(252 * s, 24 * s), (206 * s, 24 * s), (162 * s, 24 * s), (120 * s, 24 * s)]
    fw, fh = 168 * s, 286 * s
    H = plat[1] + gap + sum(h for _, h in tiers) + gap * len(tiers) + fh
    bottom = cy + H / 2
    body = []
    y = bottom
    body.append(rrect(cx - plat[0] / 2, y - plat[1], cx + plat[0] / 2, y, 7 * s)); y -= plat[1] + gap
    yplat = y
    for w, h in tiers:
        body.append(rrect(cx - w / 2, y - h, cx + w / 2, y, 6 * s)); y -= h + gap
    ftop = y - fh
    fl = flame(cx, ftop, fw, fh)
    co = core(cx, ftop, fw, fh)
    for sx in (-1, 1):
        x = cx + sx * 168 * s
        yb = yplat
        body.append(rrect(x - 31 * s, yb - 20 * s, x + 31 * s, yb, 5 * s)); yb -= 20 * s + gap
        body.append(rrect(x - 23 * s, yb - 18 * s, x + 23 * s, yb, 5 * s)); yb -= 18 * s + gap
        body.append(spire(x, yb, 40 * s, 156 * s))
    wat = []
    if water:
        yw = bottom + 16 * s
        for w, h, dy in ((250 * s, 10 * s, 0), (130 * s, 9 * s, 24 * s)):
            wat.append(rrect(cx - w / 2, yw + dy, cx + w / 2, yw + dy + h, 5 * s))
    return dict(body=body, flame=fl, core=co, top=ftop, bottom=bottom, cx=cx, water=wat)


def mask(polys):
    im = Image.new('L', (M * SS, M * SS), 0)
    d = ImageDraw.Draw(im)
    for p in polys:
        d.polygon([(x * U * SS, y * U * SS) for x, y in p], fill=255)
    return np.asarray(im.resize((M, M), Image.LANCZOS), dtype=np.float32) / 255.0


def hexc(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float32)


def background():
    yy, xx = np.mgrid[0:M, 0:M].astype(np.float32)
    d = np.sqrt(((xx - M * 0.5) / (M * 0.78)) ** 2 + ((yy - M * 0.60) / (M * 0.78)) ** 2)
    t = np.clip(d, 0, 1); t = t * t * (3 - 2 * t)
    c0, c1 = hexc('#1B2947'), hexc('#080B13')
    return c0[None, None, :] * (1 - t[..., None]) + c1[None, None, :] * t[..., None]


def foreground(scale=1.0, cy=512.0, glow=True, water=False):
    """(rgb, alpha) — 배경 없는 그림"""
    g = mark(scale, cy, water)
    yy, xx = np.mgrid[0:M, 0:M].astype(np.float32)
    top, bot = g['top'] * U, g['bottom'] * U
    t = np.clip((yy - top) / (bot - top), 0, 1)[..., None]
    # 위는 불빛(주황), 아래는 금빛
    stops = [(0.00, hexc('#FF6A2B')), (0.42, hexc('#FF9A2E')), (0.72, hexc('#FFC24A')), (1.00, hexc('#F2A93B'))]
    col = np.zeros((M, M, 3), np.float32)
    for (a, ca), (b, cb) in zip(stops[:-1], stops[1:]):
        w = np.clip((t - a) / (b - a), 0, 1)
        sel = ((t >= a) & (t <= b)).astype(np.float32)
        col = col * (1 - sel) + (ca * (1 - w) + cb * w) * sel
    a_body = np.maximum(mask(g['body']), mask([g['flame']]))
    a_core = mask([g['core']])
    core_col = hexc('#FFE9A6')
    rgb = col * (1 - a_core[..., None]) + core_col * a_core[..., None]
    alpha = a_body
    if g['water']:
        alpha = np.maximum(alpha, mask(g['water']) * 0.42)
    glow_a = None
    if glow:
        fx, fy = g['cx'] * U, (g['top'] + (g['bottom'] - g['top']) * 0.50) * U
        r = 330 * scale * U
        dd = ((xx - fx) ** 2 + (yy - fy) ** 2) / (r * r)
        glow_a = np.exp(-dd * 2.2) * 0.34
    return rgb, alpha, glow_a


def to_img(arr, mode='RGB'):
    return Image.fromarray(np.clip(arr + 0.5, 0, 255).astype(np.uint8), mode)


def layers(scale=1.0, cy=512.0):
    """(배경 RGB 배열 — 빛 포함, 그림 RGB 배열, 그림 알파 0~1)"""
    rgb, a, ga = foreground(scale, cy)
    bg = background()
    bg = bg * (1 - ga[..., None]) + hexc('#FF7A30') * ga[..., None]
    return bg, rgb, a


def compose(scale=1.0, cy=512.0):
    bg, rgb, a = layers(scale, cy)
    return to_img(bg * (1 - a[..., None]) + rgb * a[..., None])


def stat_vector():
    """알림·상태바용 단색 아이콘(24 기준 좌표). 불꽃(속은 뚫림) + 단 세 개."""
    f = lambda v: ('%.2f' % v).rstrip('0').rstrip('.')
    cx, top, fw, fh = 12.0, 1.9, 8.6, 12.6
    def segs(L):
        o = []
        for q in L:
            if q[0] in 'ML': o.append('%s%s,%s' % (q[0], f(q[1][0]), f(q[1][1])))
            else: o.append('C' + ' '.join('%s,%s' % (f(x), f(y)) for x, y in q[1:]))
        return ''.join(o) + 'Z'
    d = segs(flame_segs(cx, top, fw, fh)) + segs(core_segs(cx, top, fw, fh))
    bars = []
    y = top + fh + 0.8
    for w in (7.2, 11.4, 15.6):
        h, r = 1.6, 0.5
        x0 = cx - w / 2
        bars.append('M%s,%sh%sa%s,%s 0 0 1 %s,%sv%sa%s,%s 0 0 1 -%s,%sh-%sa%s,%s 0 0 1 -%s,-%sv-%sa%s,%s 0 0 1 %s,-%sz' % (
            f(x0 + r), f(y), f(w - 2 * r), f(r), f(r), f(r), f(r), f(h - 2 * r), f(r), f(r), f(r), f(r),
            f(w - 2 * r), f(r), f(r), f(r), f(r), f(h - 2 * r), f(r), f(r), f(r), f(r)))
        y += h + 0.8
    return d, ''.join(bars), y - 0.8
