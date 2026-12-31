#!/usr/bin/env python3
"""Resumable half-body portrait queue for all 300 characters + 13 variants (313 total) of 《一世之尊》."""
from __future__ import annotations

import json
import pathlib
import re
import sys
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "v6_bespoke" / "portraits"
WIKI_JSON = ROOT / "data" / "character_wiki.json"

STYLE_SUFFIX = (
    "Half-body bust-to-waist portrait (半身像立绘), 3/4 view facing slightly right, "
    "Song-dynasty gongbi mineral-color ink-outline (工笔重彩) Chinese xianxia wuxia character illustration, "
    "crisp delicate dark ink linework, refined painterly shading, "
    "atmospheric dark-parchment vignette background softly tinted by camp aura, "
    "centered head and shoulders with balanced headroom, square 1:1 composition, "
    "NO text, NO calligraphy, NO border, NO frame, NO watermark, NO seal stamp."
)

# 51 hand-crafted entries (38 base core/major + 13 protagonist multi-stage variants).
# IDs match current data/character_wiki.json.
HAND_CRAFTED: list[tuple[str, str, str]] = [
    # --- 12 Core / Preset Arena Fighters ---
    ("char_001", "孟奇", "Young Chinese xianxia saber hero in his early 20s (孟奇/苏孟), sharp determined eyebrows and bright eyes, high black ponytail with antique gold ribbon, flowing obsidian-black and deep-crimson martial robe with bronze-gold trim, ornate long saber hilt visible over shoulder, subtle pale-gold lightning wisps."),
    ("char_003", "江芷微", "Young Chinese female sword prodigy in her early 20s (江芷微), pure heroic expression, crisp ink-black hair tied high with a cyan-jade hairpin, slate-teal and ivory martial swordswoman robe with subtle silver cloud patterns, slender ancient sword hilt diagonally behind her shoulder, pale cyan sword-qi aura."),
    ("char_002", "顾小桑", "Enchanting yet deeply enigmatic Chinese woman in her early 20s (顾小桑), delicate arched brows, subtle knowing half-smile, flowing ink-black hair with pearl-white lotus hairpin, pure ivory-white and soft pale-gold silk robes of the White Lotus sect, ethereal misty lotus aura."),
    ("char_004", "齐正言", "Aloof stoic Chinese young swordsman in his early 20s (齐正言), calm penetrating gaze, neatly tied black hair with dark-iron crown, indigo-slate and charcoal embroidered scholar-swordsman robe, faint frost-ice sword mist drifting around him."),
    ("char_005", "阮玉书", "Refined aristocratic Chinese noblewoman in her early 20s (阮玉书), serene graceful beauty, classical Song-dynasty coiffure with pale jade hairpins, moon-white and soft celadon silk hanfu, antique wooden guqin corner gently held in front, pale moonlight aura."),
    ("char_028", "元始天尊", "Supreme primordial Daoist sovereign (元始天尊), ageless majestic bearded face of transcendent calm, high jade-and-gold Daoist lotus crown, grand deep-navy and antique-gold cloud-patterned Daoist vestments, subtle cosmic primordial mist and faint golden halo behind head."),
    ("char_020", "魔佛", "Terrifying fallen-Buddha demonic grandmaster (魔佛阿难), handsome yet darkly charismatic ascetic face with eerie golden eyes, shaved head or dark-gold monastic band, ragged obsidian-and-burgundy kasaya robe with tarnished gold trim, faint dark crimson karma-flame aura."),
    ("char_078", "六道轮回之主", "Mysterious hooded cosmic sovereign (六道轮回之主), face partly veiled in divine twilight shadow with luminous starlike eyes, grand black-and-antique-gold wheel-patterned imperial cloak, faint translucent six-realms geometric halo glowing behind."),
    ("char_041", "高览", "Charismatic heroic Northern Zhou human emperor in his early 30s (高览), regal square jaw and commanding eyes, imperial black-and-gold mianguan-inspired crown, deep crimson and gold dragon-motif imperial battle robe, warm golden sovereign aura."),
    ("char_062", "韩广", "Unfathomably handsome demonic sect grandmaster in his 30s (韩广), slight mocking smile, long flowing black hair loosely bound with bronze clasp, luxurious dark plum-and-black silk robe with subtle silver filigree, faint dark violet smoke."),
    ("char_006", "赵恒", "Composed shrewd imperial prince in his mid-20s (赵恒), refined handsome face with watchful calculating eyes, gold-and-jade prince coronet, imperial crimson and charcoal silk robe with subtle gold cloud trim, faint golden dragon-qi mist."),
    ("char_007", "张远山", "Dependable upright Daoist swordsman in his mid-20s (张远山), warm honest face and resolute eyes, neat black topknot with wooden Daoist pin, deep-blue and ivory Zhenwu sect martial robe with taiji trim, calm azure qi aura."),

    # --- 26 Remaining Major Characters ---
    ("char_033", "陆大先生", "Enigmatic ancient scholar-sage appearing as a refined middle-aged man (陆大先生), gentle half-smile full of hidden depth, plain indigo-grey Confucian robe, holding a closed bamboo scroll, subtle misty mountain ink aura."),
    ("char_047", "王思远", "Fragile-looking yet ruthlessly brilliant young nobleman in his mid-20s (王思远), pale handsome scholarly face with piercing calm eyes, jade hair clasp, crisp jade-green and cream silk robe, holding a folded antique paper fan."),
    ("char_071", "天帝", "Ancient Celestial Emperor of the Nine Heavens (天帝/昊天), awe-inspiring bearded imperial face, tall radiant gold-and-jade celestial crown, luminous white-gold and royal-blue starlight imperial robes, faint solar ring behind head."),
    ("char_042", "苏无名", "Legendary stern middle-aged imperial constable and saber master (苏无名), weathered sharp features with quiet integrity, dark iron-and-crimson Six Doors constable official robe, antique bronze badge, faint cold blade-glint aura."),
    ("char_029", "灵宝天尊", "Fierce untamed supreme Daoist master (灵宝天尊), sharp noble features with blazing swordlike eyes, golden Daoist crown, sweeping emerald-teal and gold silk robes, faint four-swords spectral qi glimmer behind."),
    ("char_032", "真武大帝", "Mighty ancient Daoist war-god emperor (真武大帝), stern bearded countenance radiating righteous dread, black-and-gold celestial armor under flowing deep-indigo Daoist mantle, subtle turtle-serpent constellation aura."),
    ("char_022", "阿弥陀佛", "Compassionate supreme Buddha of the Western Pure Land (阿弥陀佛), serene luminous golden-toned face with downcast merciful eyes, classical ushnisha curls, saffron-and-gold lotus monastic robe, warm golden radiance."),
    ("char_106", "如来", "Supreme Shakyamuni Buddha (如来), dignified majestic serene face, classical dark-blue coiled hair curls, deep crimson-and-gold kasaya draped over one shoulder, radiant warm amber mandala glow behind."),
    ("char_021", "菩提古佛", "Ancient primordial Buddha-sage (菩提古佛/准提), calm wise enigmatic face, simple antique ochre-and-gold monastic robes, faint branch of glowing bodhi leaves framing the shoulders."),
    ("char_088", "孙悟空", "Mythic Monkey King Great Sage (孙悟空), fierce golden-eyed simian warrior face with defiant smirk, golden circlet headband, weathered antique-gold mountain-scale armor with ragged crimson cape, tip of golden-banded staff behind shoulder."),
    ("char_030", "道德天尊", "Tranquil primordial Daoist patriarch (道德天尊), kindly ancient sage with long flowing snow-white beard and serene half-closed eyes, simple pale grey-and-ivory silk Daoist robe, gentle yin-yang cloud mist."),
    ("char_015", "真慧", "Earnest broad-shouldered young Shaolin monk in his early 20s (真慧), pure honest gentle face with surprisingly bright golden-flecked eyes, shaved head with faint incense dots, humble saffron-brown monk robe, subtle warm Buddhist glow."),
    ("char_105", "青帝", "Ethereal ancient Wood Emperor (青帝), graceful ageless noble visage, emerald-jade crown with leaf motifs, flowing viridian-green and pale-gold silk robes, faint drifting emerald spirit leaves."),
    ("char_008", "符真真", "Clever poised young Daoist martial woman in her early 20s (符真真), observant gentle eyes, neat hair pinned with turquoise jade, pale blue-and-ivory Zhenwu Daoist robe, faint pale-azure talisman glow."),
    ("char_010", "玄悲", "Stern righteous senior Shaolin abbot-elder in his 50s (玄悲), gaunt resolute weathered face with deep-set fierce compassionate eyes, shaved head, deep russet-and-gold Shaolin kasaya, faint golden diamond-aura behind."),
    ("char_108", "古尔多", "Formidable steppe Golden Horde Khan in his 40s (古尔多), rugged sharp-eyed warrior monarch with braided dark beard, fur-trimmed iron-and-gold nomadic royal helmet and crimson-bronze lamellar armor, blazing grassland wind aura."),
    ("char_046", "王载", "Heroic boisterous Overlord clan patriarch in his 40s (王载), broad strong face with bold bright eyes and neat short beard, antique bronze-and-deep-teal aristocratic martial robe, aura of unyielding Overlord might."),
    ("char_011", "空闻", "Wise serene Shaolin Head Abbot in his 60s (空闻), calm benevolent elder face with white brows, shaved head, dignified golden-amber and dark-crimson abbot kasaya, wooden prayer beads, warm tranquil halo."),
    ("char_031", "冲和", "Transcendent Daoist sect leader in his 50s (冲和), refined calm noble face with neat dark-silver beard, classic azure-and-white Xuantian Daoist robe with crane motifs, jade whisk resting at chest, crisp mountain cloud aura."),
    ("char_073", "妖圣", "Majestic ancient Phoenix Demon Saint (妖圣/凤兮), breathtakingly proud regal woman of timeless beauty, ornate dark-gold phoenix feather crown, sweeping crimson-and-obsidian imperial feather-trimmed robes, faint amber-gold fire wisps."),
    ("char_089", "杨戬", "Peerless Three-Eyed Erlang Shen warrior-god (杨戬), strikingly handsome cold resolute face with a subtle glowing vertical third-eye mark on forehead, silver-and-pale-gold celestial battle armor, three-pointed glaive shaft behind shoulder."),
    ("char_063", "无生老母", "Serene yet unfathomably eerie primordial goddess (无生老母/金皇), ageless pale porcelain beauty with calm detached golden eyes, radiant white-and-gold lotus halo crown, immaculate snow-white silk robe with faint gold embroidery."),
    ("char_067", "魔主", "Colossal sovereign of the Nine Nether demons (魔主), stern scarred aristocratic dark-god visage with burning crimson eyes, jagged obsidian-and-iron demon crown, pitch-black plate armor trimmed in dark copper, swirling crimson-black miasma."),
    ("char_051", "杜怀伤", "Free-spirited swashbuckling veteran martial master in his 40s (杜怀伤), rough handsome grin and fearless eyes, wind-swept hair tied casually, dark slate-and-rust martial coat with worn leather sash, faint fierce saber wind."),
    ("char_068", "冥皇", "Solemn ancient Ruler of the Underworld (冥皇), pale dignified imperial face of somber majesty, black-jade imperial crown with hanging beads, obsidian-and-muted-indigo netherworld dragon robe, faint ghostly turquoise mist."),
    ("char_009", "清景", "Lively youthful Daoist disciple in his late teens (清景), bright alert friendly face, simple topknot with dark-wood pin, clean sky-blue and cream Xuantian Daoist apprentice robe, subtle crisp breeze aura."),

    # --- 13 Protagonist Multi-Stage Portrait Variants ---
    ("char_001_v1", "孟奇·真定", "Same handsome young Chinese hero face, sharp determined brows and bright eyes as Su Meng, early 20s, shaved Shaolin novice monk head with faint incense dots, humble slate-grey and ochre Shaolin monk robe, plain steel precept-saber hilt strapped over shoulder, subtle golden Buddhist vigor."),
    ("char_001_v5", "孟奇·元皇", "Same sharp handsome Chinese hero face, determined eyebrows and bright eyes as Su Meng (mid-20s mature heroic bearing), sleek high-bound ink-black hair with antique bronze-jade pin, grand indigo-black and antique-gold YuXu/XianJi coat with subtle cloud-thunder embroidery, faint golden lightning and star-compass aura behind."),
    ("char_001_v7", "孟奇·元始", "Same sharp handsome Chinese hero face and determined eyes as Su Meng (slightly more mature transcendent serenity), high antique-gold and jade YuXu lotus crown over sleek ink-black hair, grand obsidian-navy and gold primordial Daoist vestments, subtle cosmic chaos-lotus and pale-gold lightning halo behind."),
    ("char_002_v7", "顾小桑·真空", "Same enchanting Chinese woman face, delicate arched brows and subtle knowing half-smile as Gu Xiaosang, pure snow-white and pale-gold Vacuum Hometown holy silk robes, faint glowing white lotus mark between brows, delicate white-gold lotus halo behind."),
    ("char_003_v7", "江芷微·彼岸", "Same pure heroic Chinese female sword prodigy face and high ink-black ponytail as Jiang Zhiwei, frost-white and cyan-gold flowing immortal swordswoman robes, luminous pale-cyan TaiXu sword-qi rainbow aura behind."),
    ("char_004_v5", "齐正言·魔君", "Same aloof stoic Chinese young swordsman face and penetrating calm gaze as Qi Zhengyan, dark obsidian-and-deep-crimson Demon Lord silk robe with antique bronze trim, faint dark-crimson saber-qi and frost-fire mist drifting around."),
    ("char_005_v7", "阮玉书·广寒", "Same serene aristocratic Chinese noblewoman face as Ruan Yushu, luminous moon-silver and pale-celadon celestial silk hanfu, antique jade-trimmed guqin corner held in front, soft full-moon halo behind."),
    ("char_006_v6", "赵恒·天子", "Same composed refined Chinese prince face and watchful calculating eyes as Zhao Heng, imperial gold-and-jade nine-tassel dragon crown, grand crimson-and-gold imperial dragon vestments with dark bronze trim, luminous golden Investiture-of-the-Gods radiance and faint dragon-qi mist behind."),
    ("char_007_v6", "张远山·法身", "Same warm upright Chinese Daoist swordsman face and resolute eyes as Zhang Yuanshan (late-20s seasoned grandmaster bearing), dark-gold Daoist crown over neat black topknot, deep-indigo and antique-gold Zhenwu grandmaster robe with taiji emblem, subtle taiji-constellation sword aura behind."),
    ("char_008_v6", "符真真·仙姿", "Same clever poised Chinese Daoist martial woman face and observant gentle eyes as Fu Zhenzhen, ornate turquoise-jade Daoist hairpin crown, flowing pale-azure and white-gold immortal Daoist robe, luminous pale-azure talisman constellation mist swirling behind."),
    ("char_009_v6", "清景·真君", "Same bright alert friendly Chinese Daoist face as Qingjing (mid-20s mature Daoist master bearing), refined azure-jade coronet over neat black topknot, crisp sky-blue and antique-gold Xuantian master robe, swirling mountain-cloud sword aura behind."),
    ("char_015_v6", "真慧·金身", "Same pure honest gentle young monk face and bright golden-flecked eyes as Zhenhui (mid-20s dignified Arhat bearing), shaved head with faint incense dots, grand antique-gold and crimson-saffron Shaolin grandmaster kasaya, luminous golden Arhat dharma halo behind."),
    ("char_041_v3", "高览·将军", "Same commanding heroic Chinese face and square jaw as Gao Lan, dark-gold tied warrior topknot (NO emperor crown yet), weathered dark-iron and crimson Northern Zhou general lamellar armor and cloak, warm fierce battlefield aura."),
]

HAND_OVERRIDES: dict[str, str] = {
    "金皇": "Ancient supreme primordial goddess-empress (金皇), ageless radiant regal beauty with serene transcendent golden eyes, ornate imperial gold-and-white-jade phoenix lotus crown, luminous pure-gold and ivory silk vestments, faint golden dharma sun halo behind.",
    "碧霞元君": "Noble Daoist mountain goddess (碧霞元君/太山女神), serene graceful countenance of compassionate majesty, turquoise-jade and gold celestial cloud hairpin crown, pale-azure and antique-gold Daoist immortal robe, subtle drifting mountain mist.",
    "斗姆元君": "Ancient supreme goddess of the constellations (斗姆元君), serene solemn celestial visage with faint starlight forehead mark, tall antique-gold starry crown, deep-midnight-blue and gold silk vestments, swirling Dipper constellation aura behind.",
    "渡世法王": "Formidable Western Regions esoteric Buddhist grandmaster (渡世法王) in his 50s, sharp ascetic face with piercing dark-gold eyes, crimson-and-saffron Tibetan-inspired monastic kasaya with bronze prayer beads, faint swirling dark-gold tantric halo.",
    "太乙救苦天尊": "Compassionate supreme Eastern celestial sovereign (太乙救苦天尊), serene bearded noble face full of tranquil mercy, jade-and-gold Daoist lotus crown, turquoise-blue and ivory cloud vestments, faint soft amber lotus mist.",
    "霸王": "Ancient peerless Overlord warrior-king (霸王) in his 30s, fierce charismatic square-jawed visage with blazing battle-intent eyes, dark-bronze war-crown over wild black hair, heavy obsidian-and-crimson ancient lamellar armor, dramatic golden-red saber-qi aura.",
    "东皇太一": "Mythic primordial Demon Celestial Emperor (东皇太一), awe-inspiring ancient sovereign with radiant golden eyes, grand solar gold-and-obsidian imperial crown, dark-crimson and gold starlight mantle, faint ancient golden bell silhouette glow behind.",
    "苏妲己": "Bewitching legendary fox-spirit noblewoman (苏妲己), breathtakingly alluring classical beauty with slightly tilted eyes and enigmatic smile, ornate gold-and-crimson phoenix hairpin, flowing crimson-and-ivory silk palace robes, faint misty rose-gold foxfire wisps.",
    "弥勒": "Joyous enigmatic Future Buddha (弥勒佛), serene round smiling benevolent face with wise twinkling eyes, simple antique-gold and ochre loose monastic robe, wooden prayer beads, warm amber lotus radiance behind.",
    "素女道主": "Transcendent ancient Daoist goddess (素女道主), pure ethereal beauty with calm detached eyes, simple white-jade hairpin over dark hair, immaculate pale-celadon and snow-white silk immortal robe, faint silver-white mist aura.",
    "女娲": "Primordial creator goddess (女娲), timeless compassionate divine beauty with gentle dignified gaze, ancient gold-and-jade serpent-motif crown, flowing jade-green and ivory silk robes, faint celestial rainbow mist behind.",
    "伏羲": "Ancient primordial Human Emperor sage (伏羲), majestic serene bearded face, antique jade-and-bronze archaic crown, deep-indigo and ivory silk robe with faint Eight Trigrams motif, subtle golden diagram halo.",
    "黄帝": "Supreme ancient Yellow Emperor (黄帝/轩辕), heroic regal bearded sovereign face, ancient imperial gold-jade crown, luminous imperial ochre-gold and bronze dragon battle vestments, radiant sovereign aura.",
    "炎帝": "Ancient primordial Flame Emperor (炎帝/神农), noble warm weathered bearded face, antique bronze-and-amber crown, deep-crimson and russet-gold archaic robes with subtle medicinal-herb motif, warm hearth-gold mist.",
    "蚩尤": "Fearsome ancient war-god chieftain (蚩尤), muscular rugged fierce face with glowing amber eyes, jagged bronze-horn war helm, dark iron-and-crimson archaic armor, blazing copper-red battle mist.",
    "哪吒": "Fiery youthful celestial warrior prince (哪吒), sharp spirited teenage face with resolute eyes, red silk ribbons trailing around shoulders and hair buns, crimson-and-gold celestial battle vest, faint amber flame wisps behind.",
    "姜子牙": "Wise ancient strategist-sage (姜子牙), kindly weathered elder face with long white beard and sharp knowing eyes, simple hemp-and-slate Daoist scholar cap and pale-ivory robe, subtle misty cloud aura.",
    "唐僧": "Gentle serene Buddhist pilgrim monk (唐僧/玄奘), refined handsome ascetic young monk face with calm compassionate eyes, shaved head, ornate crimson-and-gold brocade kasaya, warm soft Buddhist halo.",
    "猪八戒": "Jovial burly mythic warrior-monk (猪八戒), humorous rugged broad face with slight boar-tusk hint and clever eyes, dark-iron monk headband, loose navy-slate pilgrim robe, weathered iron rake shaft behind shoulder.",
    "沙悟净": "Stoic loyal river-spirit monk (沙悟净), stern weathered bearded face with steady earnest eyes, large skull-bead-inspired dark wooden prayer necklace, deep-teal and ochre rough pilgrim robe, faint misty river aura.",
    "牛魔王": "Colossal proud bull-demon king (牛魔王), bold rugged bearded warrior face with curved dark-gold bull horns, heavy bronze-and-crimson demon armor with fur collar, fierce warm amber-red aura.",
    "聂小倩": "Hauntingly graceful ghostly noblewoman (聂小倩), delicate pale melancholic beauty, classical Song-dynasty coiffure with silver hairpin, flowing moon-white and pale-lavender silk robe, faint ethereal blue-white mist.",
    "燕赤霞": "Rough heroic bearded ghost-hunting swordsman (燕赤霞) in his 40s, wild determined eyes and hearty scowl, disheveled black hair with red cloth tie, weathered slate-and-brown martial robe with bamboo sword-box strap behind shoulder.",
    "法海": "Severe righteous Buddhist master (法海) in his 40s, sharp ascetic handsome face with blazing unyielding eyes, shaved head, crisp golden-saffron and crimson-trimmed kasaya, wooden zen staff edge visible behind shoulder.",
    "迦叶": "Ancient dignified senior Arhat (大迦叶), serene gaunt elder monk face full of quiet wisdom, shaved head, worn antique-ochre and gold monastic kasaya, faint translucent golden stupa halo.",
    "观音": "Merciful serene Bodhisattva (观音菩萨), timeless compassionate gender-transcendent graceful face, ornate white-jade lotus crown draped with pale veil, pure snow-white and pale-gold flowing silk robes, soft luminous halo.",
    "燃灯古佛": "Ancient primordial Lamp Buddha (燃灯古佛), venerable serene elder Buddha face, classical coiled dark curls, deep-amber and bronze-gold archaic kasaya, faint glowing antique oil-lamp radiance behind head.",
    "药师王佛": "Radiant Medicine Buddha (药师王佛), serene luminous indigo-gold tinted graceful visage, classic ushnisha curls, deep-lapis and gold monastic robe, faint glowing jade-blue healing aura.",
    "广成子": "Noble senior Daoist immortal (广成子), stern dignified middle-aged sage face with neat dark beard, tall antique-gold Daoist crown, slate-blue and ivory cloud vestments, faint bronze seal shimmer.",
    "玉鼎真人": "Refined wise Daoist sword-sage (玉鼎真人), calm sharp scholarly face in his 40s, simple jade Daoist crown, pale-teal and white silk Daoist robe, subtle sword-qi aura.",
    "多宝天尊": "Majestic opulent Daoist-Buddhist patriarch (多宝天尊), serene commanding face with slight golden halo, ornate gold-and-jade crown, rich crimson-gold and emerald silk vestments, faint jewel-light shimmer.",
    "太乙真人": "Eccentric cheerful senior Daoist immortal (太乙真人), lively kindly round face with white-streaked beard, tall gold Daoist crown, crimson-trimmed ivory and pale-gold robe, subtle misty cloud wisps.",
    "镇元子": "Venerable ancient Earth Immortal patriarch (镇元子), calm dignified elder face with long flowing silver beard, dark-jade Daoist crown, warm earth-ochre and pale-gold silk robes, faint drifting green spirit aura.",
    "吕洞宾": "Charismatic transcendent Daoist sword-immortal (吕洞宾), handsome carefree scholar-immortal face with neat dark beard, classic Daoist blue-white robe and azure-jade hair clasp, slender sword hilt behind shoulder, crisp cloud mist.",
    "地藏王": "Solemn merciful Underworld Bodhisattva (地藏王), serene resolute pale face with compassionate eyes, ornate five-buddha gold-bronze crown, deep-crimson and antique-gold kasaya, faint soft amber-turquoise halo.",
    "孟婆": "Mysterious ageless underworld keeper (孟婆), calm pale enigmatic mature woman face with quiet ancient eyes, silver hairpin in dark-grey streaked hair, muted slate-indigo and ochre traditional robe, faint turquoise mist.",
    "琅琊阮氏": "Dignified aristocratic clan matriarch-elder (琅琊阮氏) in her 50s, serene noble countenance, classical Song-dynasty jade hairpins, refined celadon-and-ivory embroidered silk hanfu, faint pale-jade mist.",
    "江东王氏": "Commanding aristocratic clan patriarch (江东王氏) in his 50s, strong dignified square face with neat silver-streaked beard, antique bronze-and-jade coronet, deep-teal and gold silk aristocratic robe, subtle warm aura.",
}

FEMALE_RE = re.compile(
    r"女|姑|姐|妹|妃|后|母|姬|娘|仙子|圣女|尼|庵|婆|霞|莲|月|玉书|芷微|小桑|真真|小倩|妲己|嫦娥|"
    r"王母|碧霞|斗姆|素女|女娲|玉琦|戚夏|静月|明溪|水仙|灵儿|彩衣|素素|青青|红袖|柳氏|夫人|小姐|师太|道姑"
)
MONK_RE = re.compile(r"僧|和尚|佛|菩萨|罗汉|法王|大师|方丈|禅|空|玄悲|玄苦|玄心|真慧|真永|真明|真禅|慧|戒|弥勒|阿难|迦叶|法海|愚僧|圆蒙")
DAOIST_RE = re.compile(r"道|真人|真君|天尊|道主|道长|仙|宗主|掌教|冲和|清景|远山|玉虚|碧游|纯阳|玄天|真武|三清|太乙|广成|云鹤|清")
IMPERIAL_RE = re.compile(r"皇|帝|王|太子|皇子|天子|可汗|汗|将军|元帅|大帅|侯|公|丞相|郡守|捕|六扇门|晋|周")
DEMON_RE = re.compile(r"魔|妖|鬼|煞|血衣|罗教|九幽|邪|冥|尸|蛊|夜叉|罗刹|骷髅|修罗|欢喜")
ELDER_RE = re.compile(r"老|长老|掌门|方丈|教主|庄主|家主|前辈|先生|伯|叔|爷|祖|师|太上|古老者")
YOUNG_RE = re.compile(r"少|童|儿|青年|少年|弟子|小")
SWORD_RE = re.compile(r"剑|青莲|洗剑|浣花|孤峰")
BLADE_RE = re.compile(r"刀|霸王|狂刀|斩")
QIN_RE = re.compile(r"琴|音|箫|笛|曲")
SPEAR_RE = re.compile(r"枪|戟|棍|矛|棒")
FAN_RE = re.compile(r"扇|谋|智|策|书|儒")

CAMP_PALETTE = {
    "玉虚主角团": "slate-indigo, obsidian, and antique-gold robes with subtle pale-gold lightning/cloud aura",
    "佛门圣地": "saffron, russet-gold, and warm amber monastic robes with soft golden Buddhist aura",
    "道门昆仑": "azure, celadon, and ivory Daoist silk robes with crisp mountain-cloud aura",
    "大晋大周": "imperial crimson, charcoal, and bronze-gold official/martial robes with warm dragon-qi mist",
    "世家江湖": "refined teal, jade-green, and cream Song-dynasty martial robes with atmospheric ink-mist aura",
    "魔门九幽": "dark plum, obsidian, and tarnished crimson robes with faint dark violet or crimson miasma",
    "太古彼岸": "grand deep-navy, white-gold, and antique-bronze celestial vestments with subtle cosmic halo mist",
    "诸天小世界": "classical teal-grey, ochre, and antique-gold mythic wuxia robes with misty twilight aura",
}

def _build_heuristic_desc(ch: dict) -> str:
    name = ch["name"]
    camp = ch.get("camp", "世家江湖")
    faction = ch.get("faction", "")
    realm = ch.get("realm", "")
    bio = ch.get("bio", "")
    sigs = " ".join(ch.get("signatures") or [])
    blob = f"{name} {faction} {realm} {bio} {sigs}"

    is_female = bool(FEMALE_RE.search(name)) or ("女" in bio[:20] and "男女" not in bio[:20])
    is_monk = bool(MONK_RE.search(name)) or (camp == "佛门圣地" and not is_female and "居士" not in blob)
    is_daoist = bool(DAOIST_RE.search(name)) or (camp == "道门昆仑" and not is_monk)
    is_imperial = bool(IMPERIAL_RE.search(name + " " + faction))
    is_demon = bool(DEMON_RE.search(name + " " + faction)) or camp == "魔门九幽"
    is_elder = bool(ELDER_RE.search(name)) or any(k in blob for k in ["长老", "掌教", "家主", "老者", "前辈", "老僧"])
    is_young = (not is_elder) and (bool(YOUNG_RE.search(name)) or "人榜" in realm or "年轻" in bio[:30])

    # Age & expression
    if is_elder:
        age = "dignified elder in their 50s–60s" if is_female else "weathered wise elder in his 50s–60s with neat silver-streaked beard"
    elif is_young:
        age = "poised young woman in her early 20s" if is_female else "spirited young man in his early 20s"
    else:
        age = "graceful mature woman in her late 20s–30s" if is_female else "resolute seasoned martial master in his 30s–40s"

    # Subject & hair
    if is_monk and not is_female:
        subj = f"Chinese Buddhist monk ({name}), {age}, shaved head with faint incense dots, serene determined eyes"
    elif is_daoist:
        if is_female:
            subj = f"Chinese female Daoist cultivator ({name}), {age}, classical hair pinned with jade hairpin, calm perceptive eyes"
        else:
            subj = f"Chinese Daoist master ({name}), {age}, neat black topknot with jade or wooden Daoist pin, calm focused eyes"
    elif is_imperial:
        if is_female:
            subj = f"Chinese noblewoman/royal ({name}), {age}, refined Song-dynasty headdress with gold-jade hairpins, dignified expression"
        else:
            subj = f"Chinese imperial commander/noble ({name}), {age}, bronze-and-gold coronet or warrior hair clasp, commanding gaze"
    elif is_demon:
        if is_female:
            subj = f"Enigmatic Chinese demonic sect woman ({name}), {age}, sleek dark hair with silver-obsidian hairpin, sharp alluring eyes"
        else:
            subj = f"Formidable Chinese demonic sect martial master ({name}), {age}, dark tied hair, sharp brooding charismatic eyes"
    else:
        if is_female:
            subj = f"Chinese wuxia heroine ({name}), {age}, ink-black hair tied neatly with jade hairpin, clear heroic expression"
        else:
            subj = f"Chinese wuxia martial artist ({name}), {age}, neat black hair bound in a topknot or ponytail, sharp resolute eyes"

    # Weapon hint
    wep = ""
    if SWORD_RE.search(blob):
        wep = "ancient slender sword hilt visible behind shoulder, "
    elif BLADE_RE.search(blob):
        wep = "heavy long saber hilt visible behind shoulder, "
    elif QIN_RE.search(blob):
        wep = "corner of an antique wooden guqin or jade flute lightly held, "
    elif SPEAR_RE.search(blob):
        wep = "shaft of a bronze-tipped spear or halberd faintly behind shoulder, "
    elif FAN_RE.search(blob):
        wep = "holding a folded antique paper fan or bamboo scroll, "

    palette = CAMP_PALETTE.get(camp, CAMP_PALETTE["世家江湖"])
    return f"{subj}, {wep}{palette}."


def load_all_portraits() -> list[tuple[str, str, str]]:
    items = list(HAND_CRAFTED)
    seen = {cid for cid, _, _ in items}
    if not WIKI_JSON.is_file():
        return items
    data = json.loads(WIKI_JSON.read_text(encoding="utf-8"))
    tier_rank = {"core": 0, "major": 1, "supporting": 2, "minor": 3}
    extras = [c for c in data["characters"] if c["id"] not in seen]
    extras.sort(key=lambda c: (tier_rank.get(c.get("tier", "minor"), 9), -(c.get("mentions") or 0), c["id"]))
    for ch in extras:
        cid = ch["id"]
        nm = ch["name"]
        desc = HAND_OVERRIDES.get(nm) or _build_heuristic_desc(ch)
        # Clean stray typo in吕洞宾 override if any
        items.append((cid, nm, desc))
    return items


# Keep compatibility for callers importing PORTRAITS
PORTRAITS: list[tuple[str, str, str]] = load_all_portraits()


def status() -> int:
    done = [cid for cid, _, _ in PORTRAITS if (OUT_DIR / f"{cid}.webp").is_file()]
    todo = [(cid, nm) for cid, nm, _ in PORTRAITS if not (OUT_DIR / f"{cid}.webp").is_file()]
    print(f"Portraits: {len(done)}/{len(PORTRAITS)} done | {len(todo)} remaining")
    if todo:
        print("Next 10:", ", ".join(f"{cid}({nm})" for cid, nm in todo[:10]))
    return 0


def next_batch(n: int) -> int:
    out = []
    for cid, nm, desc in PORTRAITS:
        if (OUT_DIR / f"{cid}.webp").is_file():
            continue
        out.append({"id": cid, "name": nm, "prompt": f"Generate an image: {desc} {STYLE_SUFFIX}"})
        if len(out) >= n:
            break
    print(json.dumps(out, ensure_ascii=False))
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
    if len(sys.argv) >= 3 and sys.argv[1] == "--next":
        return next_batch(int(sys.argv[2]))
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
