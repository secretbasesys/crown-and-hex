"""크라운 앤 헥스 — 16비트 캐주얼 픽셀 아트 생성 (크로마키 배경)."""
import os, subprocess, sys

ROOT = "/workspace/work/crown-and-hex"
RAW = os.path.join(ROOT, "assets_raw")
os.makedirs(RAW, exist_ok=True)

PIX = ("16-bit casual pixel art, crisp chunky pixels, hard edges, limited warm palette, "
       "chunky dark brown outline, SNES-era storybook RPG style, no anti-aliasing, "
       "no text, no letters, no numbers, no watermark, no drop shadow")
CHROMA = "isolated on pure flat chroma key green background (#00FF00), centered, full subject visible"

BUILD = ("small isometric-style building sprite seen from a high three-quarter top-down angle, "
         "warm storybook fantasy kingdom, readable silhouette at small size, " + PIX + ", " + CHROMA)
TILE = ("seamless top-down pixel texture tile, 16-bit strategy game terrain, perfectly square, tiling, "
        "flat even lighting, no border, no frame, no objects sticking out, " + PIX)

JOBS = [
    # ---------------- 지형 (6) ----------------
    ("t_meadow", "lush green meadow ground with tiny white and yellow wildflowers, short grass tufts, a few pebbles, " + TILE),
    ("t_forest", "dense dark green forest canopy seen from directly above, round tree crowns with lighter leaf clumps, " + TILE),
    ("t_mountain", "grey rocky mountain slope seen from above, angular stone ridges, tiny snow on peaks, " + TILE),
    ("t_river", "clear blue river water seen from above, gentle white ripple lines, small foam at edges, " + TILE),
    ("t_vein", "dark rocky ground with glowing amber gold ore crystals bursting out of cracks, " + TILE),
    ("t_ruins", "broken ancient stone floor with cracked pale flagstones, moss in the cracks, " + TILE),
    # ---------------- 건물 (16) ----------------
    ("b_capital", "royal capital castle, tall white stone keep with blue conical roofs and a golden crown banner on top, small wooden gate, " + BUILD),
    ("b_farm", "prosperous farm with neat rows of golden wheat, a tiny red-roofed barn and a scarecrow, " + BUILD),
    ("b_lumber", "woodcutter lumber camp with a stack of cut logs, tree stump, leaning axe and a small lean-to shed, " + BUILD),
    ("b_mine", "mine entrance carved into grey rock with wooden support beams, a small cart full of grey ore on rails, " + BUILD),
    ("b_village", "cozy village of three small cream plaster houses with orange clay tile roofs and smoking chimneys, " + BUILD),
    ("b_forge", "blacksmith forge, stone building with a glowing orange furnace mouth, big anvil outside and dark smoke from a chimney, " + BUILD),
    ("b_market", "cheerful market stall with red and cream striped awning, wooden crates, barrels and hanging goods, " + BUILD),
    ("b_keep", "sturdy grey stone fortress keep with battlements, small arrow slits, blue pennant flags, " + BUILD),
    ("b_mage", "tall slender mage tower of pale violet stone with a pointed purple roof, floating glowing cyan crystal at the top, " + BUILD),
    ("b_chapel", "small countryside chapel of white stone with a wooden bell tower, round rose window and a little graveyard fence, " + BUILD),
    ("b_granary", "round grain silo of cream stone with a wooden dome roof, stacks of wheat sacks beside it, " + BUILD),
    ("b_windmill", "windmill with four big canvas sails, white round stone body and brown wooden cap, " + BUILD),
    ("b_quarry", "stone quarry pit with cut rectangular stone blocks, a chisel and pulley crane, " + BUILD),
    ("b_trade", "trading post, wooden longhouse with a hanging signboard, stacked crates, barrels and a small wagon, " + BUILD),
    ("b_watch", "wooden watchtower on stilts with a ladder, simple railing platform and a small flag, " + BUILD),
    ("b_observatory", "royal observatory, white domed tower with a brass telescope poking out of an open slit, stars on the dome, " + BUILD),
    # ---------------- 지도자 (4) ----------------
    ("l_pioneer", "pixel art bust portrait of a young pioneer king with messy auburn hair, small gold circlet, green travel cloak, determined friendly grin, " + PIX + ", " + CHROMA),
    ("l_merchant", "pixel art bust portrait of a sharp-eyed merchant guildmaster woman with dark braided hair, gold earrings, teal coat with coin brooch, confident smirk, " + PIX + ", " + CHROMA),
    ("l_smith", "pixel art bust portrait of a burly master blacksmith man with a thick orange beard, leather apron, soot on his cheek, kind squint, " + PIX + ", " + CHROMA),
    ("l_mage", "pixel art bust portrait of a calm royal archmage woman with silver white hair, violet hood and star clasp, glowing cyan eyes, " + PIX + ", " + CHROMA),
    # ---------------- 자원 아이콘 (5) ----------------
    ("i_grain", "golden wheat sheaf icon, chunky pixels, bold dark outline, limited palette, " + PIX + ", " + CHROMA),
    ("i_wood", "stack of three cut logs with visible rings icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("i_iron", "silver grey iron ingot with a subtle shine icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("i_gold", "small stack of gold coins icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("i_prestige", "golden crown with three points and a tiny blue gem icon, chunky pixels, " + PIX + ", " + CHROMA),
    # ---------------- 계절 아이콘 (4) ----------------
    ("s_spring", "pink cherry blossom branch with two flowers icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("s_summer", "bright golden sun with short rays icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("s_autumn", "orange and red maple leaf icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("s_winter", "pale blue snowflake icon with six points, chunky pixels, " + PIX + ", " + CHROMA),
    # ---------------- 장면 (2) ----------------
    ("bg_title", "wide panoramic 16-bit pixel art landscape of a storybook fantasy kingdom at sunrise: hexagonal green farm plots, a white castle on a hill with blue roofs and gold banners, winding river, pine forest, distant purple mountains, warm golden light, no characters, no text, " + PIX),
    ("bg_ending", "wide panoramic 16-bit pixel art celebration scene of a thriving fantasy kingdom at sunset: crowned castle, banners, lanterns, wheat fields, tiny fireworks in the sky, warm orange and violet, no text, " + PIX),
    # ---------------- 칙령 아이콘 (8) ----------------
    ("k_supply", "burlap supply sack overflowing with grain and a small coin, chunky pixels, " + PIX + ", " + CHROMA),
    ("k_route", "wooden signpost with two pointing arrow boards, chunky pixels, " + PIX + ", " + CHROMA),
    ("k_patent", "gold medal with a star and a red ribbon, chunky pixels, " + PIX + ", " + CHROMA),
    ("k_reclaim", "small hoe stuck in brown soil beside a green sprout, chunky pixels, " + PIX + ", " + CHROMA),
    ("k_festival", "festive bunting banner with three triangular flags and ribbons, chunky pixels, " + PIX + ", " + CHROMA),
    ("k_fate", "glowing constellation of five pale blue stars connected by thin lines, chunky pixels, " + PIX + ", " + CHROMA),
    ("k_relic", "magnifying glass over a purple gem, chunky pixels, " + PIX + ", " + CHROMA),
    ("k_demolish", "pickaxe and broken brick rubble, chunky pixels, " + PIX + ", " + CHROMA),
    ("k_junk", "moldy old ledger book with torn pages and a green stain, chunky pixels, " + PIX + ", " + CHROMA),
    # ---------------- 유물 (20) ----------------
    ("r_crown", "small golden crown relic icon with a red jewel, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_banner", "tattered green and gold royal banner on a short pole relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_seal", "wax seal stamp of a merchant guild, dark red wax with a gold emblem, relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_anvil", "tiny blacksmith anvil with glowing orange sparks relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_crystal", "floating cyan star crystal relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_scales", "golden balance scales relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_moss", "round mossy grey stone with tiny green sprouts relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_compass", "brass compass with a red needle relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_hourglass", "wooden hourglass with golden sand relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_ring", "silver ring with a small blue stone relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_quill", "white feather quill pen with a small ink bottle relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_lantern", "small brass lantern with warm glowing light relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_key", "ornate golden key relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_feather", "single bright red feather relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_orb", "purple crystal ball on a small stand relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_hammer", "heavy war hammer with a stone head relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_bell", "small bronze hand bell relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_map", "rolled old parchment map tied with a red ribbon relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_coin", "ancient gold coin with an engraved crown relic icon, chunky pixels, " + PIX + ", " + CHROMA),
    ("r_acorn", "big brown acorn with a green cap relic icon, chunky pixels, " + PIX + ", " + CHROMA),
]

only = sys.argv[1:]
jobs = [j for j in JOBS if (not only or j[0] in only)]
print("jobs", len(jobs), flush=True)
for name, prompt in jobs:
    out = os.path.join(RAW, name + ".png")
    if os.path.exists(out) and os.path.getsize(out) > 20000:
        print("skip", name, flush=True)
        continue
    r = subprocess.run(["images", prompt, "--out", "work/crown-and-hex/assets_raw/%s.png" % name],
                       cwd="/workspace", capture_output=True, text=True)
    ok = os.path.exists(out)
    print(("OK " if ok else "FAIL ") + name, r.stdout.strip()[-160:], flush=True)
print("ALLDONE", flush=True)
