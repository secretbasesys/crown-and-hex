"""원화 -> 픽셀 아트(다운샘플 + 팔레트 양자화 + NEAREST 업스케일) -> WebP."""
import os, sys
import numpy as np
import cv2
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "assets_raw")
DST = os.path.join(ROOT, "assets")
os.makedirs(DST, exist_ok=True)


def chroma(path):
    img = Image.open(path).convert("RGB")
    a = np.array(img).astype(np.int16)
    r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    mask = (g > 110) & (g - r > 40) & (g - b > 40)
    alpha = np.where(mask, 0, 255).astype(np.uint8)
    alpha = cv2.erode(alpha, np.ones((3, 3), np.uint8), iterations=1)
    # 외곽 초록 번짐 제거: 알파 경계 안쪽 1px의 녹색 기운을 줄임
    rgba = np.dstack([np.array(img), alpha])
    ys, xs = np.where(alpha > 30)
    if len(xs) == 0:
        raise SystemExit("empty cutout " + path)
    pad = 4
    x0, x1 = max(0, xs.min() - pad), min(rgba.shape[1], xs.max() + 1 + pad)
    y0, y1 = max(0, ys.min() - pad), min(rgba.shape[0], ys.max() + 1 + pad)
    return rgba[y0:y1, x0:x1]


def pixelize(rgba, w, h, colors=48):
    im = Image.fromarray(rgba, "RGBA")
    small = im.resize((w, h), Image.LANCZOS)
    arr = np.array(small)
    rgb = Image.fromarray(arr[:, :, :3], "RGB")
    q = rgb.quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.NONE).convert("RGB")
    out = np.array(q)
    alpha = np.where(arr[:, :, 3] > 110, 255, 0).astype(np.uint8)
    alpha = cv2.erode(alpha, np.ones((2, 2), np.uint8), iterations=1)
    # 초록 테두리 억제: 알파가 살아있는 픽셀 중 과도하게 녹색인 것 보정
    r = out[:, :, 0].astype(np.int16); g = out[:, :, 1].astype(np.int16); b = out[:, :, 2].astype(np.int16)
    bad = (alpha > 0) & (g - r > 70) & (g - b > 70)
    out[bad, 0] = (out[bad, 0] * 3 // 5 + g[bad] // 5 + 20)
    out[bad, 1] = (out[bad, 1] * 4 // 5)
    out[bad, 2] = (out[bad, 2] * 3 // 5 + g[bad] // 5 + 20)
    return np.dstack([out, alpha])


def fit_square(rgba, w, h, pad=1.0, anchor="center"):
    sh, sw = rgba.shape[:2]
    s = min(w * pad / sw, h * pad / sh)
    nw, nh = max(1, int(sw * s)), max(1, int(sh * s))
    im = Image.fromarray(rgba, "RGBA").resize((nw, nh), Image.LANCZOS)
    canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ox = (w - nw) // 2
    oy = h - nh if anchor == "bottom" else (h - nh) // 2
    canvas.paste(im, (ox, oy), im)
    return canvas


def save_sprite(name, px=128, out=384, colors=48, pad=0.98):
    rgba = chroma(os.path.join(SRC, name + ".png"))
    sq = fit_square(rgba, px, px, pad=pad)
    small = pixelize(np.array(sq), px, px, colors=colors)
    im = Image.fromarray(small, "RGBA").resize((out, out), Image.NEAREST)
    p = os.path.join(DST, name + ".webp")
    im.save(p, "WEBP", quality=90, method=6)
    return os.path.getsize(p)


def save_icon(name, px=48, out=144, colors=28):
    rgba = chroma(os.path.join(SRC, name + ".png"))
    sq = fit_square(rgba, px, px, pad=0.99)
    small = pixelize(np.array(sq), px, px, colors=colors)
    im = Image.fromarray(small, "RGBA").resize((out, out), Image.NEAREST)
    p = os.path.join(DST, name + ".webp")
    im.save(p, "WEBP", quality=90, method=6)
    return os.path.getsize(p)


def save_tile(name, px=96, out=192, colors=32):
    img = Image.open(os.path.join(SRC, name + ".png")).convert("RGB")
    iw, ih = img.size
    s = min(iw, ih)
    img = img.crop(((iw - s) // 2, (ih - s) // 2, (iw - s) // 2 + s, (ih - s) // 2 + s)).resize((px, px), Image.LANCZOS)
    q = img.quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.NONE).convert("RGB")
    q = q.resize((out, out), Image.NEAREST)
    p = os.path.join(DST, name + ".webp")
    q.save(p, "WEBP", quality=88, method=6)
    return os.path.getsize(p)


def save_event(name, px=80, out=240, colors=52):
    img = Image.open(os.path.join(SRC, name + ".png")).convert("RGB")
    iw, ih = img.size
    s = min(iw, ih)
    img = img.crop(((iw - s) // 2, (ih - s) // 2, (iw - s) // 2 + s, (ih - s) // 2 + s)).resize((px, px), Image.LANCZOS)
    q = img.quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.NONE).convert("RGB")
    q = q.resize((out, out), Image.NEAREST)
    p = os.path.join(DST, name + ".webp")
    q.save(p, "WEBP", quality=86, method=6)
    return os.path.getsize(p)


def save_scene(name, w=1280, h=720, q=80):
    img = Image.open(os.path.join(SRC, name + ".png")).convert("RGB")
    iw, ih = img.size
    t = w / h
    if iw / ih > t:
        nw = int(ih * t)
        img = img.crop(((iw - nw) // 2, 0, (iw - nw) // 2 + nw, ih))
    else:
        nh = int(iw / t)
        img = img.crop((0, (ih - nh) // 2, iw, (ih - nh) // 2 + nh))
    img = img.resize((w, h), Image.LANCZOS)
    img = img.quantize(colors=200, method=Image.MEDIANCUT, dither=Image.NONE).convert("RGB")
    p = os.path.join(DST, name + ".webp")
    img.save(p, "WEBP", quality=q, method=6)
    return os.path.getsize(p)


BUILDINGS = ["b_capital", "b_farm", "b_lumber", "b_mine", "b_village", "b_forge", "b_market", "b_keep",
             "b_mage", "b_chapel", "b_granary", "b_windmill", "b_quarry", "b_trade", "b_watch", "b_observatory",
             "b_aqueduct", "b_shipyard", "b_library", "b_guild", "b_smelter", "b_cathedral", "b_harbor"]
LEADERS = ["l_pioneer", "l_merchant", "l_smith", "l_mage", "l_river", "l_warden", "l_saint", "l_alchemist", "l_bishop"]
ICONS = ["i_grain", "i_wood", "i_iron", "i_gold", "i_prestige", "i_crest",
         "s_spring", "s_summer", "s_autumn", "s_winter"]
EVENTS = ["e_caravan", "e_ruins", "e_migrants", "e_mercenary", "e_bandit", "e_wolf",
          "e_famine", "e_festival", "e_scribe", "e_plague",
          "e_seeds", "e_well", "e_harvest", "e_pilgrim", "e_frost", "e_oldking", "e_auction",
          "e_bandit_again", "e_bandit_bounty", "e_caravan_second", "e_hungry_return", "e_drought_wanderers", "e_wolf_pack", "e_sanctum", "e_forge_fire", "e_smuggler",
          "e_endless_envoy", "e_endless_mercenary", "e_endless_golden", "e_endless_wall", "e_endless_coronation"]
TILES = ["t_meadow", "t_forest", "t_mountain", "t_river", "t_vein", "t_ruins"]
SCENES = ["bg_title", "bg_ending"]
DECREES = ["k_supply","k_route","k_patent","k_reclaim","k_festival","k_fate","k_relic","k_junk","k_demolish"]
RELICS = ["r_crown", "r_banner", "r_seal", "r_anvil", "r_crystal", "r_scales", "r_moss", "r_compass",
          "r_hourglass", "r_ring", "r_quill", "r_lantern", "r_key", "r_feather", "r_orb", "r_hammer",
          "r_bell", "r_map", "r_coin", "r_acorn",
          "r_ledger", "r_sickle", "r_censer", "r_shield", "r_grimoire", "r_well", "r_cart", "r_seedbank",
          "r_sigil", "r_horn", "r_bulwark"]

names = sys.argv[1:] or (BUILDINGS + LEADERS + ICONS + TILES + SCENES + RELICS + DECREES + EVENTS)
for n in names:
    if not os.path.exists(os.path.join(SRC, n + ".png")):
        print("MISSING", n); continue
    if n in EVENTS:
        sz = save_event(n)
    elif n in BUILDINGS:
        sz = save_sprite(n)
    elif n in LEADERS:
        sz = save_sprite(n, px=144, out=432, colors=56, pad=0.99)
    elif n in RELICS or n in DECREES:
        sz = save_sprite(n, px=72, out=216, colors=36)
    elif n in ICONS:
        sz = save_icon(n)
    elif n in TILES:
        sz = save_tile(n)
    else:
        sz = save_scene(n)
    print(n, round(sz / 1024, 1), "KB", flush=True)
print("DONE")
