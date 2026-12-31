#!/usr/bin/env python3
"""Resumable half-body portrait queue for 《一世之尊》 core + major characters (38 total)."""
from __future__ import annotations

import pathlib
import sys
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "v6_bespoke" / "portraits"

STYLE_SUFFIX = (
    "Half-body bust-to-waist portrait (半身像立绘), 3/4 view facing slightly right, "
    "Song-dynasty gongbi mineral-color ink-outline (工笔重彩) Chinese xianxia wuxia character illustration, "
    "crisp delicate dark ink linework, refined painterly shading, "
    "atmospheric dark-parchment vignette background softly tinted by camp aura, "
    "centered head and shoulders with balanced headroom, square 1:1 composition, "
    "NO text, NO calligraphy, NO border, NO frame, NO watermark, NO seal stamp."
)

# Priority order: 11 core + 张远山 (12 preset Arena fighters) first, then 26 major characters.
PORTRAITS: list[tuple[str, str, str]] = [
    # --- 12 Core / Preset Arena Fighters ---
    ("char_001", "孟奇", "Young Chinese xianxia saber hero in his early 20s (孟奇/苏孟), sharp determined eyebrows and bright eyes, high black ponytail with antique gold ribbon, flowing obsidian-black and deep-crimson martial robe with bronze-gold trim, ornate long saber hilt visible over shoulder, subtle pale-gold lightning wisps."),
    ("char_003", "江芷微", "Young Chinese female sword prodigy in her early 20s (江芷微), pure heroic expression, crisp ink-black hair tied high with a cyan-jade hairpin, slate-teal and ivory martial swordswoman robe with subtle silver cloud patterns, slender ancient sword hilt diagonally behind her shoulder, pale cyan sword-qi aura."),
    ("char_002", "顾小桑", "Enchanting yet deeply enigmatic Chinese woman in her early 20s (顾小桑), delicate arched brows, subtle knowing half-smile, flowing ink-black hair with pearl-white lotus hairpin, pure ivory-white and soft pale-gold silk robes of the White Lotus sect, ethereal misty lotus aura."),
    ("char_004", "齐正言", "Aloof stoic Chinese young swordsman in his early 20s (齐正言), calm penetrating gaze, neatly tied black hair with dark-iron crown, indigo-slate and charcoal embroidered scholar-swordsman robe, faint frost-ice sword mist drifting around him."),
    ("char_005", "阮玉书", "Refined aristocratic Chinese noblewoman in her early 20s (阮玉书), serene graceful beauty, classical Song-dynasty coiffure with pale jade hairpins, moon-white and soft celadon silk hanfu, antique wooden guqin corner gently held in front, pale moonlight aura."),
    ("char_028", "元始天尊", "Supreme primordial Daoist sovereign (元始天尊), ageless majestic bearded face of transcendent calm, high jade-and-gold Daoist lotus crown, grand deep-navy and antique-gold cloud-patterned Daoist vestments, subtle cosmic primordial mist and faint golden halo behind head."),
    ("char_020", "魔佛", "Terrifying fallen-Buddha demonic grandmaster (魔佛阿难), handsome yet darkly charismatic ascetic face with eerie golden eyes, shaved head or dark-gold monastic band, ragged obsidian-and-burgundy kasaya robe with tarnished gold trim, faint dark crimson karma-flame aura."),
    ("char_080", "六道轮回之主", "Mysterious hooded cosmic sovereign (六道轮回之主), face partly veiled in divine twilight shadow with luminous starlike eyes, grand black-and-antique-gold wheel-patterned imperial cloak, faint translucent six-realms geometric halo glowing behind."),
    ("char_041", "高览", "Charismatic heroic Northern Zhou human emperor in his early 30s (高览), regal square jaw and commanding eyes, imperial black-and-gold mianguan-inspired crown, deep crimson and gold dragon-motif imperial battle robe, warm golden sovereign aura."),
    ("char_064", "韩广", "Unfathomably handsome demonic sect grandmaster in his 30s (韩广), slight mocking smile, long flowing black hair loosely bound with bronze clasp, luxurious dark plum-and-black silk robe with subtle silver filigree, faint dark violet smoke."),
    ("char_006", "赵恒", "Composed shrewd imperial prince in his mid-20s (赵恒), refined handsome face with watchful calculating eyes, gold-and-jade prince coronet, imperial crimson and charcoal silk robe with subtle gold cloud trim, faint golden dragon-qi mist."),
    ("char_007", "张远山", "Dependable upright Daoist swordsman in his mid-20s (张远山), warm honest face and resolute eyes, neat black topknot with wooden Daoist pin, deep-blue and ivory Zhenwu sect martial robe with taiji trim, calm azure qi aura."),

    # --- 26 Remaining Major Characters ---
    ("char_033", "陆大先生", "Enigmatic ancient scholar-sage appearing as a refined middle-aged man (陆大先生), gentle half-smile full of hidden depth, plain indigo-grey Confucian robe, holding a closed bamboo scroll, subtle misty mountain ink aura."),
    ("char_047", "王思远", "Fragile-looking yet ruthlessly brilliant young nobleman in his mid-20s (王思远), pale handsome scholarly face with piercing calm eyes, jade hair clasp, crisp jade-green and cream silk robe, holding a folded antique paper fan."),
    ("char_073", "天帝", "Ancient Celestial Emperor of the Nine Heavens (天帝/昊天), awe-inspiring bearded imperial face, tall radiant gold-and-jade celestial crown, luminous white-gold and royal-blue starlight imperial robes, faint solar ring behind head."),
    ("char_042", "苏无名", "Legendary stern middle-aged imperial constable and saber master (苏无名), weathered sharp features with quiet integrity, dark iron-and-crimson Six Doors constable official robe, antique bronze badge, faint cold blade-glint aura."),
    ("char_029", "灵宝天尊", "Fierce untamed supreme Daoist master (灵宝天尊), sharp noble features with blazing swordlike eyes, golden Daoist crown, sweeping emerald-teal and gold silk robes, faint four-swords spectral qi glimmer behind."),
    ("char_032", "真武大帝", "Mighty ancient Daoist war-god emperor (真武大帝), stern bearded countenance radiating righteous dread, black-and-gold celestial armor under flowing deep-indigo Daoist mantle, subtle turtle-serpent constellation aura."),
    ("char_022", "阿弥陀佛", "Compassionate supreme Buddha of the Western Pure Land (阿弥陀佛), serene luminous golden-toned face with downcast merciful eyes, classical ushnisha curls, saffron-and-gold lotus monastic robe, warm golden radiance."),
    ("char_108", "如来", "Supreme Shakyamuni Buddha (如来), dignified majestic serene face, classical dark-blue coiled hair curls, deep crimson-and-gold kasaya draped over one shoulder, radiant warm amber mandala glow behind."),
    ("char_021", "菩提古佛", "Ancient primordial Buddha-sage (菩提古佛/准提), calm wise enigmatic face, simple antique ochre-and-gold monastic robes, faint branch of glowing bodhi leaves framing the shoulders."),
    ("char_090", "孙悟空", "Mythic Monkey King Great Sage (孙悟空), fierce golden-eyed simian warrior face with defiant smirk, golden circlet headband, weathered antique-gold mountain-scale armor with ragged crimson cape, tip of golden-banded staff behind shoulder."),
    ("char_030", "道德天尊", "Tranquil primordial Daoist patriarch (道德天尊), kindly ancient sage with long flowing snow-white beard and serene half-closed eyes, simple pale grey-and-ivory silk Daoist robe, gentle yin-yang cloud mist."),
    ("char_015", "真慧", "Earnest broad-shouldered young Shaolin monk in his early 20s (真慧), pure honest gentle face with surprisingly bright golden-flecked eyes, shaved head with faint incense dots, humble saffron-brown monk robe, subtle warm Buddhist glow."),
    ("char_107", "青帝", "Ethereal ancient Wood Emperor (青帝), graceful ageless noble visage, emerald-jade crown with leaf motifs, flowing viridian-green and pale-gold silk robes, faint drifting emerald spirit leaves."),
    ("char_008", "符真真", "Clever poised young Daoist martial woman in her early 20s (符真真), observant gentle eyes, neat hair pinned with turquoise jade, pale blue-and-ivory Zhenwu Daoist robe, faint pale-azure talisman glow."),
    ("char_010", "玄悲", "Stern righteous senior Shaolin abbot-elder in his 50s (玄悲), gaunt resolute weathered face with deep-set fierce compassionate eyes, shaved head, deep russet-and-gold Shaolin kasaya, faint golden diamond-aura behind."),
    ("char_110", "古尔多", "Formidable steppe Golden Horde Khan in his 40s (古尔多), rugged sharp-eyed warrior monarch with braided dark beard, fur-trimmed iron-and-gold nomadic royal helmet and crimson-bronze lamellar armor, blazing grassland wind aura."),
    ("char_046", "王载", "Heroic boisterous Overlord clan patriarch in his 40s (王载), broad strong face with bold bright eyes and neat short beard, antique bronze-and-deep-teal aristocratic martial robe, aura of unyielding Overlord might."),
    ("char_011", "空闻", "Wise serene Shaolin Head Abbot in his 60s (空闻), calm benevolent elder face with white brows, shaved head, dignified golden-amber and dark-crimson abbot kasaya, wooden prayer beads, warm tranquil halo."),
    ("char_031", "冲和", "Transcendent Daoist sect leader in his 50s (冲和), refined calm noble face with neat dark-silver beard, classic azure-and-white Xuantian Daoist robe with crane motifs, jade whisk resting at chest, crisp mountain cloud aura."),
    ("char_075", "妖圣", "Majestic ancient Phoenix Demon Saint (妖圣/凤兮), breathtakingly proud regal woman of timeless beauty, ornate dark-gold phoenix feather crown, sweeping crimson-and-obsidian imperial feather-trimmed robes, faint amber-gold fire wisps."),
    ("char_091", "杨戬", "Peerless Three-Eyed Erlang Shen warrior-god (杨戬), strikingly handsome cold resolute face with a subtle glowing vertical third-eye mark on forehead, silver-and-pale-gold celestial battle armor, three-pointed glaive shaft behind shoulder."),
    ("char_065", "无生老母", "Serene yet unfathomably eerie primordial goddess (无生老母/金皇), ageless pale porcelain beauty with calm detached golden eyes, radiant white-and-gold lotus halo crown, immaculate snow-white silk robe with faint gold embroidery."),
    ("char_069", "魔主", "Colossal sovereign of the Nine Nether demons (魔主), stern scarred aristocratic dark-god visage with burning crimson eyes, jagged obsidian-and-iron demon crown, pitch-black plate armor trimmed in dark copper, swirling crimson-black miasma."),
    ("char_051", "杜怀伤", "Free-spirited swashbuckling veteran martial master in his 40s (杜怀伤), rough handsome grin and fearless eyes, wind-swept hair tied casually, dark slate-and-rust martial coat with worn leather sash, faint fierce saber wind."),
    ("char_070", "冥皇", "Solemn ancient Ruler of the Underworld (冥皇), pale dignified imperial face of somber majesty, black-jade imperial crown with hanging beads, obsidian-and-muted-indigo netherworld dragon robe, faint ghostly turquoise mist."),
    ("char_009", "清景", "Lively youthful Daoist disciple in his late teens (清景), bright alert friendly face, simple topknot with dark-wood pin, clean sky-blue and cream Xuantian Daoist apprentice robe, subtle crisp breeze aura."),

    # --- 7 Protagonist Multi-Stage Portrait Variants (Consistent Face & Signature Traits) ---
    ("char_001_v1", "孟奇·真定", "Same handsome young Chinese hero face, sharp determined brows and bright eyes as Su Meng, early 20s, shaved Shaolin novice monk head with faint incense dots, humble slate-grey and ochre Shaolin monk robe, plain steel precept-saber hilt strapped over shoulder, subtle golden Buddhist vigor."),
    ("char_001_v7", "孟奇·元始", "Same sharp handsome Chinese hero face and determined eyes as Su Meng (slightly more mature transcendent serenity), high antique-gold and jade YuXu lotus crown over sleek ink-black hair, grand obsidian-navy and gold primordial Daoist vestments, subtle cosmic chaos-lotus and pale-gold lightning halo behind."),
    ("char_002_v7", "顾小桑·真空", "Same enchanting Chinese woman face, delicate arched brows and subtle knowing half-smile as Gu Xiaosang, pure snow-white and pale-gold Vacuum Hometown holy silk robes, faint glowing white lotus mark between brows, delicate white-gold lotus halo behind."),
    ("char_003_v7", "江芷微·彼岸", "Same pure heroic Chinese female sword prodigy face and high ink-black ponytail as Jiang Zhiwei, frost-white and cyan-gold flowing immortal swordswoman robes, luminous pale-cyan TaiXu sword-qi rainbow aura behind."),
    ("char_004_v5", "齐正言·魔君", "Same aloof stoic Chinese young swordsman face and penetrating calm gaze as Qi Zhengyan, dark obsidian-and-deep-crimson Demon Lord silk robe with antique bronze trim, faint dark-crimson saber-qi and frost-fire mist drifting around."),
    ("char_005_v7", "阮玉书·广寒", "Same serene aristocratic Chinese noblewoman face as Ruan Yushu, luminous moon-silver and pale-celadon celestial silk hanfu, antique jade-trimmed guqin corner held in front, soft full-moon halo behind."),
    ("char_041_v3", "高览·将军", "Same commanding heroic Chinese face and square jaw as Gao Lan, dark-gold tied warrior topknot (NO emperor crown yet), weathered dark-iron and crimson Northern Zhou general lamellar armor and cloak, warm fierce battlefield aura."),

    # --- 6 Additional Protagonist-Team Multi-Stage Portrait Variants ---
    ("char_001_v5", "孟奇·元皇", "Same sharp handsome Chinese hero face, determined eyebrows and bright eyes as Su Meng (mid-20s mature heroic bearing), sleek high-bound ink-black hair with antique bronze-jade pin, grand indigo-black and antique-gold YuXu/XianJi coat with subtle cloud-thunder embroidery, faint golden lightning and star-compass aura behind."),
    ("char_006_v6", "赵恒·天子", "Same composed refined Chinese prince face and watchful calculating eyes as Zhao Heng, imperial gold-and-jade nine-tassel dragon crown, grand crimson-and-gold imperial dragon vestments with dark bronze trim, luminous golden Investiture-of-the-Gods radiance and faint dragon-qi mist behind."),
    ("char_007_v6", "张远山·法身", "Same warm upright Chinese Daoist swordsman face and resolute eyes as Zhang Yuanshan (late-20s seasoned grandmaster bearing), dark-gold Daoist crown over neat black topknot, deep-indigo and antique-gold Zhenwu grandmaster robe with taiji emblem, subtle taiji-constellation sword aura behind."),
    ("char_008_v6", "符真真·仙姿", "Same clever poised Chinese Daoist martial woman face and observant gentle eyes as Fu Zhenzhen, ornate turquoise-jade Daoist hairpin crown, flowing pale-azure and white-gold immortal Daoist robe, luminous pale-azure talisman constellation mist swirling behind."),
    ("char_009_v6", "清景·真君", "Same bright alert friendly Chinese Daoist face as Qingjing (mid-20s mature Daoist master bearing), refined azure-jade coronet over neat black topknot, crisp sky-blue and antique-gold Xuantian master robe, swirling mountain-cloud sword aura behind."),
    ("char_015_v6", "真慧·金身", "Same pure honest gentle young monk face and bright golden-flecked eyes as Zhenhui (mid-20s dignified Arhat bearing), shaved head with faint incense dots, grand antique-gold and crimson-saffron Shaolin grandmaster kasaya, luminous golden Arhat dharma halo behind."),
]


def status() -> int:
    done = [cid for cid, _, _ in PORTRAITS if (OUT_DIR / f"{cid}.webp").is_file()]
    todo = [(cid, nm) for cid, nm, _ in PORTRAITS if not (OUT_DIR / f"{cid}.webp").is_file()]
    print(f"Portraits: {len(done)}/{len(PORTRAITS)} done | {len(todo)} remaining")
    if todo:
        print("Next 10:", ", ".join(f"{cid}({nm})" for cid, nm in todo[:10]))
    return 0


def ingest(cid: str, src_path: str) -> int:
    valid = {c for c, _, _ in PORTRAITS}
    if cid not in valid:
        print(f"[ERROR] Unknown char_id: {cid}", file=sys.stderr)
        return 1
    src = pathlib.Path(src_path)
    if not src.is_file():
        print(f"[ERROR] Source not found: {src}", file=sys.stderr)
        return 1
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    im = Image.open(src).convert("RGB")
    w, h = im.size
    # Bias vertical crop slightly toward top for bust portraits if landscape/tall
    if w != h:
        side = min(w, h)
        left = (w - side) // 2
        top = int((h - side) * 0.15)
        im = im.crop((left, top, left + side, top + side))
    im = im.resize((384, 384), Image.Resampling.LANCZOS)
    out = OUT_DIR / f"{cid}.webp"
    im.save(out, "WEBP", quality=86, method=6)
    print(f"[OK] Saved {out.relative_to(ROOT)} ({out.stat().st_size} bytes, {im.size})")
    return 0


def main() -> int:
    if len(sys.argv) >= 2 and sys.argv[1] == "--status":
        return status()
    if len(sys.argv) >= 4 and sys.argv[1] == "--ingest":
        return ingest(sys.argv[2], sys.argv[3])
    if len(sys.argv) >= 3 and sys.argv[1] == "--prompt":
        target = sys.argv[2]
        for cid, nm, desc in PORTRAITS:
            if cid == target or nm == target:
                print(f"Generate an image: {desc} {STYLE_SUFFIX}")
                return 0
        print(f"[ERROR] Not found: {target}", file=sys.stderr)
        return 1
    return status()


if __name__ == "__main__":
    raise SystemExit(main())
