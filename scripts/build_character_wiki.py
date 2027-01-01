#!/usr/bin/env python3
"""Scan all 1,326 chapters of 《一世之尊》 in `data/novel/*.txt` and cross-reference
all 172 map POIs in `web/data.js` to produce:
  - `data/character_wiki.json`
  - `web/wiki_data.js` (`window.WIKI_DATA = ...;`)

ZERO verbatim novel prose is emitted — only original concise biographies, structured
chapter headers, character<->location footprints, co-occurrence graphs, and outline metadata.
"""
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NOVEL_DIR = ROOT / "data" / "novel"
DATA_JS = ROOT / "web" / "data.js"
OUT_JSON = ROOT / "data" / "character_wiki.json"
OUT_JS = ROOT / "web" / "wiki_data.js"
WORLD_TAGS_JSON = ROOT / "data" / "character_world_tags.json"

VOL_FILES = [
    (1, "vol1.txt"),
    (2, "vol2.txt"),
    (3, "vol3_a.txt"),
    (3, "vol3_b.txt"),
    (4, "vol4_a.txt"),
    (4, "vol4_b.txt"),
    (5, "vol5.txt"),
    (6, "vol6.txt"),
    (7, "vol7.txt"),
    (8, "vol8.txt"),
    (9, "extras.txt"),
]

VOL_META = {
    1: ("第一卷 · 少林初出", "晋周并立", "孟奇穿越入少林为杂役僧真定，误入六道轮回空间，历经隐皇堡、少华山、大安朝等初阶任务，初窥诸天万界之秘。"),
    2: ("第二卷 · 江东扬名", "晋周并立", "孟奇化名苏孟下山入世，游历邺都、四秀山、茂陵与广陵，结识江芷微、齐正言、阮玉书与赵恒，以狂刀之名初震江湖。"),
    3: ("第三卷 · 满堂花醉三千客", "晋周并立", "神都风云汇聚，孟奇周旋朝堂世家与魔门暗流，闯西游灵山死亡任务、过凌云渡，获佛前青灯与如来神掌传承。"),
    4: ("第四卷 · 西域东海风云", "正邪大战", "正邪大战爆发，足迹横跨西域瀚海（播密、鱼海、金刚寺）与东海（琅琊、东海剑庄、妖皇殿），证外景巅峰并探明顾小桑身世。"),
    5: ("第五卷 · 人皇北周天下", "大周一统", "北周人皇高览强势崛起，孟奇游走真武疑冢、封神西游与怒江神魔等小世界，法身之争渐启，南北大势重塑。"),
    6: ("第六卷 · 玉虚传说彼岸", "大周一统", "登临昆仑玉虚宫，涉足碧游仙迹与九重天遗秘，踏足法身与传说门槛，揭开元始、道德、灵宝与魔佛的万古布局。"),
    7: ("第七卷 · 封神末劫九幽", "末劫九幽", "长乐封天台封神大典开启，九幽魔潮汹涌侵世，诸天造化彼岸齐出，三清、魔佛、妖圣与无生老母展开终极博弈。"),
    8: ("第八卷 · 玉虚新纪元始", "玉虚新纪", "孟奇执掌元始道果开辟新纪元，诸天万界归序重塑，万界通识符联通古今仙凡，终局圆满落幕。"),
    9: ("番外 · 当时明月在", "玉虚新纪", "新纪元盛世群像番外，记录月宫厨神大赛等尘埃落定后的轻松日常与故人近况。"),
}

# Curated major & notable characters with original concise bios & relationships
CURATED_CHARS = [
    # 玉虚主角团
    {"name": "孟奇", "aliases": ["苏孟", "真定", "狂刀苏孟", "苏子远", "元皇", "雷刀狂僧"], "camp": "玉虚主角团", "faction": "少林 / 玉虚宫", "realm": "元始道果 / 彼岸", "tier": "core",
     "bio": "主角，原名苏孟，穿越为少林杂役僧真定，入六道轮回空间后以狂刀苏孟之名纵横诸天，终证元始道果开辟新纪元。",
     "curated_relations": [("顾小桑", "道侣"), ("江芷微", "队友/好友"), ("齐正言", "队友/好友"), ("阮玉书", "队友/好友"), ("赵恒", "队友/盟友"), ("玄悲", "师徒"), ("张远山", "队友"), ("符真真", "队友"), ("清景", "同门"), ("高览", "盟友"), ("魔佛", "宿敌"), ("六道轮回之主", "宿敌/传承")]},
    {"name": "顾小桑", "aliases": ["小桑", "罗教圣女"], "camp": "玉虚主角团", "faction": "罗教 / 真空家乡", "realm": "彼岸（无生老母转世布局）", "tier": "core",
     "bio": "罗教圣女，表面妖娆狡黠、实则深沉决绝，与孟奇在生死算计中暗生情愫并结为道侣，是贯穿全书的布局核心。",
     "curated_relations": [("孟奇", "道侣"), ("无生老母", "传承/博弈"), ("罗教教主", "同门/博弈"), ("阮玉书", "对手/好友")]},
    {"name": "江芷微", "aliases": ["芷微"], "camp": "玉虚主角团", "faction": "洗剑阁", "realm": "彼岸 / 剑道造化", "tier": "core",
     "bio": "洗剑阁天骄，性情直率纯粹、痴迷剑道，轮回小队核心战力，终生追寻无上剑意，与孟奇并肩走过诸天风云。",
     "curated_relations": [("孟奇", "队友/好友"), ("齐正言", "道侣"), ("阮玉书", "好友"), ("张远山", "队友"), ("戚夏", "同门"), ("剑皇", "传承")]},
    {"name": "齐正言", "aliases": ["正言"], "camp": "玉虚主角团", "faction": "浣花剑派 / 魔道", "realm": "造化 / 彼岸", "tier": "core",
     "bio": "浣花剑派弟子，外冷内热、谋定后动，善布局与寒冰剑法，是孟奇最信赖的轮回同伴之一。",
     "curated_relations": [("孟奇", "队友/好友"), ("江芷微", "道侣"), ("阮玉书", "队友"), ("张远山", "队友"), ("赵恒", "队友")]},
    {"name": "阮玉书", "aliases": ["玉书", "广寒仙子"], "camp": "玉虚主角团", "faction": "琅琊阮氏", "realm": "传说（新纪元广寒仙子）", "tier": "core",
     "bio": "蓬州琅琊阮氏千金，绝世才女、痴爱美食与音律，执掌度人琴，新纪元居月宫为广寒仙子。",
     "curated_relations": [("孟奇", "队友/好友"), ("江芷微", "好友"), ("齐正言", "队友"), ("赵恒", "队友")]},
    {"name": "赵恒", "aliases": ["晋王", "三皇子"], "camp": "玉虚主角团", "faction": "大晋皇室 / 玉虚", "realm": "传说 / 天子法身", "tier": "core",
     "bio": "大晋皇室三皇子晋王，城府深沉、帝王心术纯熟，后期证天子法身并密接封神榜，与孟奇屡次生死合作。",
     "curated_relations": [("孟奇", "队友/盟友"), ("高览", "对手/君臣"), ("江芷微", "队友"), ("阮玉书", "队友"), ("齐正言", "队友")]},
    {"name": "张远山", "aliases": ["远山"], "camp": "玉虚主角团", "faction": "真武派", "realm": "法身 / 传说", "tier": "major",
     "bio": "真武派传人，沉稳忠厚、重情重义，孟奇早期轮回小队队长与可靠兄长。",
     "curated_relations": [("孟奇", "队友"), ("符真真", "道侣"), ("江芷微", "队友"), ("齐正言", "队友"), ("真武大帝", "传承")]},
    {"name": "符真真", "aliases": ["真真"], "camp": "玉虚主角团", "faction": "真武派", "realm": "外景 / 法身", "tier": "major",
     "bio": "真武派女弟子，聪慧细致、善察人心，轮回小队早期成员。",
     "curated_relations": [("张远山", "道侣"), ("孟奇", "队友"), ("江芷微", "队友")]},
    {"name": "清景", "aliases": ["清景小道士"], "camp": "玉虚主角团", "faction": "玄天宗", "realm": "外景 / 法身", "tier": "major",
     "bio": "玄天宗少年道士，机灵热心，在隐皇堡等早期任务中与孟奇结下深厚情谊。",
     "curated_relations": [("孟奇", "同门/好友"), ("玄悲", "前辈"), ("张远山", "好友")]},

    # 佛门圣地
    {"name": "玄悲", "aliases": ["玄悲大师", "神僧玄悲"], "camp": "佛门圣地", "faction": "少林寺", "realm": "法身（顶尖）", "tier": "major",
     "bio": "少林戒律院首座、孟奇恩师，面冷心热、嫉恶如仇，在少林与正邪大战中多次舍身护持弟子。",
     "curated_relations": [("孟奇", "师徒"), ("空闻", "师徒/同门"), ("玄苦", "同门"), ("真慧", "师徒")]},
    {"name": "空闻", "aliases": ["空闻方丈"], "camp": "佛门圣地", "faction": "少林寺", "realm": "传说（少林方丈）", "tier": "major",
     "bio": "少林当代方丈，沉稳睿智、顾全大局，坐镇莲台山引领佛门中枢应对末劫。",
     "curated_relations": [("玄悲", "师徒/同门"), ("空见", "同门"), ("孟奇", "前辈/师门")]},
    {"name": "空见", "aliases": ["空见神僧"], "camp": "佛门圣地", "faction": "少林寺", "realm": "法身", "tier": "supporting",
     "bio": "少林高僧，德高望重，在少林重要佛事与外患应对中多次现身。",
     "curated_relations": [("空闻", "同门"), ("玄悲", "同门")]},
    {"name": "玄苦", "aliases": ["玄苦大师"], "camp": "佛门圣地", "faction": "少林寺", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "少林达摩院及藏经阁体系前辈高僧，传授孟奇基础佛门功法与规矩。",
     "curated_relations": [("孟奇", "师长"), ("玄悲", "同门")]},
    {"name": "玄心", "aliases": [], "camp": "佛门圣地", "faction": "少林寺", "realm": "外景", "tier": "supporting",
     "bio": "少林玄字辈高僧，参与寺内要务与对外联络。",
     "curated_relations": [("空闻", "同门"), ("玄悲", "同门")]},
    {"name": "真慧", "aliases": ["小胖子真慧"], "camp": "佛门圣地", "faction": "少林寺", "realm": "法身", "tier": "major",
     "bio": "孟奇在少林的师兄，性情纯真憨厚却天生佛骨惊人，是少林新一代扛鼎人物。",
     "curated_relations": [("孟奇", "同门/好友"), ("玄悲", "师徒"), ("真永", "同门")]},
    {"name": "真永", "aliases": [], "camp": "佛门圣地", "faction": "少林寺", "realm": "外景", "tier": "supporting",
     "bio": "少林真字辈师兄，曾多次照拂并指导真定。",
     "curated_relations": [("孟奇", "同门"), ("真慧", "同门")]},
    {"name": "真明", "aliases": [], "camp": "佛门圣地", "faction": "少林寺", "realm": "开窍 / 外景", "tier": "supporting",
     "bio": "少林年轻一代弟子，与孟奇同期修行。",
     "curated_relations": [("孟奇", "同门")]},
    {"name": "轮空法王", "aliases": ["轮空"], "camp": "佛门圣地", "faction": "金刚寺", "realm": "法身", "tier": "supporting",
     "bio": "西域葬神山金刚寺高僧，镇守密宗佛门重地，见证西域风云激荡。",
     "curated_relations": [("孟奇", "交集"), ("法海", "同道")]},
    {"name": "法海", "aliases": [], "camp": "佛门圣地", "faction": "佛门 / 诸天", "realm": "传说", "tier": "supporting",
     "bio": "佛门传说级人物，佛法森严凌厉，与诸天佛事布局密切相关。",
     "curated_relations": [("阿难", "传承"), ("迦叶", "同道")]},
    {"name": "魔佛", "aliases": ["魔佛阿难", "阿难"], "camp": "魔门九幽", "faction": "灵山 / 魔佛", "realm": "彼岸（顶层巨擘）", "tier": "core",
     "bio": "魔佛阿难，原佛陀大弟子却化魔入局，布局古今、算计诸天彼岸，是孟奇成长道路上最恐怖的宿敌之一。",
     "curated_relations": [("孟奇", "宿敌"), ("菩提古佛", "师徒/叛离"), ("阿弥陀佛", "博弈"), ("迦叶", "同门/对手"), ("顾小桑", "博弈")]},
    {"name": "菩提古佛", "aliases": ["菩提", "准提"], "camp": "太古彼岸", "faction": "灵山佛门", "realm": "古老者 / 彼岸", "tier": "major",
     "bio": "上古佛门至高存在，灵山净土开创者之一（准提道人因果），其布局贯穿西游与现实界。",
     "curated_relations": [("魔佛", "师徒"), ("迦叶", "师徒"), ("阿弥陀佛", "同道")]},
    {"name": "阿弥陀佛", "aliases": ["阿弥陀", "接引"], "camp": "太古彼岸", "faction": "西方极乐", "realm": "古老者 / 彼岸", "tier": "major",
     "bio": "佛教彼岸至高存在，坐镇净土与诸天大能对弈末劫。",
     "curated_relations": [("菩提古佛", "同道"), ("魔佛", "博弈"), ("元始天尊", "同级")]},
    {"name": "迦叶", "aliases": ["大迦叶"], "camp": "佛门圣地", "faction": "灵山", "realm": "造化 / 传说", "tier": "supporting",
     "bio": "灵山大阿罗汉，遗蜕坐镇大雷音寺塔林，守护佛门最后道统。",
     "curated_relations": [("阿难", "同门"), ("菩提古佛", "师徒")]},
    {"name": "药师王佛", "aliases": ["药师"], "camp": "佛门圣地", "faction": "东方净土", "realm": "造化 / 彼岸", "tier": "supporting",
     "bio": "佛门东方琉璃净土之主，在佛门重塑与末劫中占据要席。",
     "curated_relations": [("阿弥陀佛", "同道")]},
    {"name": "燃灯古佛", "aliases": ["燃灯"], "camp": "太古彼岸", "faction": "佛门 / 阐教", "realm": "彼岸", "tier": "supporting",
     "bio": "由道入佛的上古大能，灵山与封神因果的重要见证者。",
     "curated_relations": [("元始天尊", "师门"), ("阿弥陀佛", "同道")]},
    {"name": "观音", "aliases": ["观音菩萨", "慈航"], "camp": "佛门圣地", "faction": "佛门 / 阐教", "realm": "传说 / 造化", "tier": "supporting",
     "bio": "大慈大悲菩萨，曾涉西游与现实界多项因果。",
     "curated_relations": [("阿弥陀佛", "同门"), ("元始天尊", "师门")]},
    {"name": "弥勒", "aliases": ["弥勒佛", "未来佛"], "camp": "佛门圣地", "faction": "灵山 / 净土", "realm": "彼岸", "tier": "supporting",
     "bio": "未来佛，笑看诸天风云，在末劫终局中与各方彼岸反复落子。",
     "curated_relations": [("阿弥陀佛", "同道"), ("魔佛", "博弈")]},

    # 道门昆仑
    {"name": "元始天尊", "aliases": ["元始", "玉清元始天尊"], "camp": "道门昆仑", "faction": "昆仑玉虚宫", "realm": "道果（古老者）", "tier": "core",
     "bio": "三清之首、玉虚宫之主，布局万古将元始道果传承留给孟奇，是整部小说的终极棋手。",
     "curated_relations": [("孟奇", "传承"), ("灵宝天尊", "同门/兄弟"), ("道德天尊", "同门/兄弟"), ("天帝", "博弈"), ("魔佛", "博弈")]},
    {"name": "灵宝天尊", "aliases": ["通天教主", "灵宝"], "camp": "道门昆仑", "faction": "碧游宫 / 截教", "realm": "道果（古老者）", "tier": "major",
     "bio": "三清之一、截教教主，性格锋芒毕露、重义护短，与诛仙剑阵因果相连。",
     "curated_relations": [("元始天尊", "同门/兄弟"), ("道德天尊", "同门/兄弟"), ("多宝天尊", "师徒"), ("赵公明", "师徒")]},
    {"name": "道德天尊", "aliases": ["太上老君", "道德"], "camp": "道门昆仑", "faction": "兜率宫 / 人教", "realm": "道果（古老者）", "tier": "major",
     "bio": "三清之一、人教之主，清静无为却总在末劫关键处一锤定音。",
     "curated_relations": [("元始天尊", "同门/兄弟"), ("灵宝天尊", "同门/兄弟"), ("孟奇", "指点")]},
    {"name": "冲和", "aliases": ["冲和道长", "冲和真人"], "camp": "道门昆仑", "faction": "玄天宗", "realm": "法身 / 传说", "tier": "major",
     "bio": "玄天宗掌教高道，气质超然、襟怀坦荡，正道领袖之一，多次助阵孟奇与北周局势。",
     "curated_relations": [("孟奇", "好友/盟友"), ("清景", "师长"), ("高览", "盟友")]},
    {"name": "真武大帝", "aliases": ["真武", "荡魔天尊"], "camp": "道门昆仑", "faction": "真武派 / 天庭", "realm": "彼岸（真武疑冢）", "tier": "major",
     "bio": "太古大能，曾荡魔诸天，遗留真武疑冢与真武七截剑等无上传承。",
     "curated_relations": [("张远山", "传承"), ("孟奇", "传承/交集")]},
    {"name": "陆大先生", "aliases": ["陆大"], "camp": "道门昆仑", "faction": "大晋 / 散修", "realm": "传说（陆地神仙）", "tier": "major",
     "bio": "神神秘秘的绝顶高人，实为上古大能化身布局者，言语玄奥、多次在危局中点拨孟奇。",
     "curated_relations": [("孟奇", "指点/盟友"), ("高览", "交集"), ("王思远", "交集")]},
    {"name": "广成子", "aliases": [], "camp": "道门昆仑", "faction": "玉虚宫 / 阐教", "realm": "造化", "tier": "supporting",
     "bio": "阐教十二金仙之首，执掌番天印，在封神与昆仑秘辛中占重要地位。",
     "curated_relations": [("元始天尊", "师徒"), ("玉鼎真人", "同门")]},
    {"name": "玉鼎真人", "aliases": [], "camp": "道门昆仑", "faction": "玉虚宫 / 阐教", "realm": "传说 / 造化", "tier": "supporting",
     "bio": "阐教十二金仙之一、杨戬之师，八九玄功传承节点。",
     "curated_relations": [("元始天尊", "师徒"), ("杨戬", "师徒"), ("孟奇", "传承")]},
    {"name": "多宝天尊", "aliases": ["多宝"], "camp": "道门昆仑", "faction": "碧游宫 / 佛门", "realm": "彼岸", "tier": "supporting",
     "bio": "通天教主大弟子，后转入佛门成多宝如来，横跨道佛两脉。",
     "curated_relations": [("灵宝天尊", "师徒")]},
    {"name": "云鹤真人", "aliases": ["云鹤"], "camp": "道门昆仑", "faction": "纯阳宗", "realm": "法身", "tier": "supporting",
     "bio": "道门纯阳宗前辈高人，参与北境正邪之争。",
     "curated_relations": [("冲和", "同道")]},
    {"name": "吕洞宾", "aliases": [], "camp": "道门昆仑", "faction": "道门仙班", "realm": "传说", "tier": "supporting",
     "bio": "道门纯阳祖师传说人物，与纯阳宗传承相关。",
     "curated_relations": [("道德天尊", "师门")]},
    {"name": "镇元子", "aliases": [], "camp": "道门昆仑", "faction": "五庄观", "realm": "造化 / 彼岸", "tier": "supporting",
     "bio": "地仙之祖，执掌人参果树与地书，在西游与上古布局中举足轻重。",
     "curated_relations": [("孙悟空", "好友")]},
    {"name": "太乙真人", "aliases": [], "camp": "道门昆仑", "faction": "玉虚宫 / 阐教", "realm": "传说", "tier": "supporting",
     "bio": "阐教十二金仙之一，哪吒之师。",
     "curated_relations": [("元始天尊", "师徒"), ("哪吒", "师徒")]},

    # 大晋大周
    {"name": "高览", "aliases": ["大周人皇", "人皇高览"], "camp": "大晋大周", "faction": "北周皇室", "realm": "人皇 / 彼岸", "tier": "core",
     "bio": "北周人皇，气吞万里、雄才大略，一统南北建立人道大周，在长乐封天台主持封神大典。",
     "curated_relations": [("孟奇", "盟友"), ("赵恒", "对手/君臣"), ("韩广", "宿敌"), ("冲和", "盟友"), ("黄帝", "传承")]},
    {"name": "苏无名", "aliases": ["无名"], "camp": "大晋大周", "faction": "六扇门", "realm": "法身（顶尖）", "tier": "major",
     "bio": "大晋六扇门名震天下的神捕与刀道宗师，与孟奇结下深厚忘年之交，后期力扛正道大旗。",
     "curated_relations": [("孟奇", "好友/亦师亦友"), ("王载", "同道"), ("韩广", "对手")]},
    {"name": "司马石", "aliases": [], "camp": "大晋大周", "faction": "大晋司马氏", "realm": "法身 / 传说", "tier": "supporting",
     "bio": "西凉司马氏重臣与绝世高手，在大晋朝堂与西凉军政中执掌大权。",
     "curated_relations": [("赵恒", "君臣"), ("高览", "对手")]},
    {"name": "司马冲", "aliases": [], "camp": "大晋大周", "faction": "大晋司马氏", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "西凉司马氏年轻一辈英杰。",
     "curated_relations": [("司马石", "血亲")]},
    {"name": "曹献之", "aliases": [], "camp": "大晋大周", "faction": "陪京曹氏", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "大晋陪京曹氏家主一系人物，周旋于南北格局之间。",
     "curated_relations": [("高览", "交集")]},

    # 世家江湖
    {"name": "王载", "aliases": ["霸王传人"], "camp": "世家江湖", "faction": "江东王氏", "realm": "法身 / 传说", "tier": "major",
     "bio": "江东王氏家主级强者，霸王绝学传承者，气魄豪迈、纵横江东与神都。",
     "curated_relations": [("孟奇", "好友/对手"), ("王思远", "血亲/博弈"), ("霸王", "传承"), ("苏无名", "同道")]},
    {"name": "王思远", "aliases": ["思远"], "camp": "世家江湖", "faction": "江东王氏", "realm": "造化 / 传说", "tier": "major",
     "bio": "江东王氏算无遗策的绝世智者，表面病弱温润、实则心机深如渊海，屡次与孟奇隔空对弈。",
     "curated_relations": [("王载", "血亲/博弈"), ("孟奇", "对手/盟友"), ("陆大先生", "交集"), ("顾小桑", "博弈")]},
    {"name": "何九", "aliases": [], "camp": "世家江湖", "faction": "东海剑庄", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "东海剑庄少庄主，剑法精湛，与孟奇在东海与琅琊风波中结缘。",
     "curated_relations": [("何暮", "血亲"), ("何七", "父子"), ("孟奇", "好友")]},
    {"name": "何暮", "aliases": [], "camp": "世家江湖", "faction": "东海剑庄", "realm": "法身", "tier": "supporting",
     "bio": "东海剑庄名宿，在东海剑庄与海眼妖皇殿变故中起到重要作用。",
     "curated_relations": [("何九", "血亲"), ("江芷微", "同道")]},
    {"name": "崔栩", "aliases": [], "camp": "世家江湖", "faction": "平津崔氏", "realm": "法身", "tier": "supporting",
     "bio": "平津崔氏高层，执掌十四世家之一的朝野资源。",
     "curated_relations": [("赵恒", "君臣"), ("高览", "交集"), ("崔清河", "族人")]},
    {"name": "杜怀伤", "aliases": ["天杀道人"], "camp": "世家江湖", "faction": "江湖散修", "realm": "法身 / 传说", "tier": "major",
     "bio": "江湖快意恩仇的传奇强者，与孟奇亦友亦师，性格豪爽不羁。",
     "curated_relations": [("孟奇", "好友/前辈"), ("苏无名", "好友")]},
    {"name": "戚夏", "aliases": [], "camp": "世家江湖", "faction": "洗剑阁", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "洗剑阁传人，与江芷微、孟奇在隐皇堡及后续事件中并肩作战。",
     "curated_relations": [("江芷微", "同门"), ("孟奇", "好友")]},
    {"name": "言无疆", "aliases": [], "camp": "世家江湖", "faction": "江湖 / 轮回者", "realm": "外景", "tier": "supporting",
     "bio": "早期轮回任务中登场的江湖才俊，在隐皇堡等事件中留下印记。",
     "curated_relations": [("孟奇", "队友"), ("江芷微", "队友")]},
    {"name": "叶玉琦", "aliases": [], "camp": "世家江湖", "faction": "画眉山庄", "realm": "外景", "tier": "supporting",
     "bio": "画眉山庄出身的江湖剑客，曾卷入人榜与正邪风波。",
     "curated_relations": [("江芷微", "同道")]},
    {"name": "严无咎", "aliases": [], "camp": "世家江湖", "faction": "江湖名宿", "realm": "法身", "tier": "supporting",
     "bio": "正邪大战前后的成名强者，多次参与重大江湖冲突。",
     "curated_relations": [("苏无名", "同道")]},
    {"name": "卢大", "aliases": [], "camp": "世家江湖", "faction": "大晋江湖", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "江湖豪杰代表，曾牵涉大晋与西域多起事件。",
     "curated_relations": [("孟奇", "交集")]},
    {"name": "卓飞扬", "aliases": [], "camp": "世家江湖", "faction": "江湖 / 门派", "realm": "外景", "tier": "supporting",
     "bio": "江湖成名剑客，早中期在各州府留下战绩。",
     "curated_relations": [("孟奇", "交集")]},
    {"name": "剑皇", "aliases": [], "camp": "世家江湖", "faction": "上古武道", "realm": "传说 / 造化", "tier": "supporting",
     "bio": "上古绝世武道巨擘，留下截天七剑等旷世传承。",
     "curated_relations": [("孟奇", "传承"), ("江芷微", "传承")]},
    {"name": "霸王", "aliases": [], "camp": "世家江湖", "faction": "上古武道", "realm": "传说 / 造化", "tier": "supporting",
     "bio": "上古绝世霸主，留下霸王绝刀与无双战意传承。",
     "curated_relations": [("王载", "传承"), ("孟奇", "传承")]},
    {"name": "钱允", "aliases": [], "camp": "世家江湖", "faction": "新纪元", "realm": "凡俗 / 武者", "tier": "supporting",
     "bio": "番外《当时明月在》中的新纪元少年观众，通过万界通识符观看月宫厨神大赛直播。",
     "curated_relations": [("阮玉书", "敬仰")]},
    {"name": "铁衣楼主", "aliases": ["铁衣"], "camp": "世家江湖", "faction": "东海铁衣楼", "realm": "法身", "tier": "supporting",
     "bio": "东海铁衣楼之主，雄踞东海诸岛势力一方。",
     "curated_relations": [("何暮", "对手")]},

    # 魔门九幽
    {"name": "韩广", "aliases": ["魔师韩广"], "camp": "魔门九幽", "faction": "魔师宫 / 九幽", "realm": "传说 / 造化", "tier": "core",
     "bio": "魔门一代枭雄魔师韩广，惊才绝艳、纵横正邪，以绝世天资谋划法身与彼岸之道，是高览与孟奇的劲敌。",
     "curated_relations": [("高览", "宿敌"), ("孟奇", "宿敌"), ("苏无名", "对手"), ("九幽魔皇", "同道")]},
    {"name": "无生老母", "aliases": ["真空无生"], "camp": "魔门九幽", "faction": "罗教 / 真空家乡", "realm": "古老者 / 彼岸", "tier": "major",
     "bio": "执掌真空家乡的古老彼岸，罗教最高信仰，与顾小桑有着极深因果。",
     "curated_relations": [("顾小桑", "传承/博弈"), ("罗教教主", "师徒"), ("元始天尊", "博弈")]},
    {"name": "罗教教主", "aliases": [], "camp": "魔门九幽", "faction": "罗教", "realm": "传说 / 造化", "tier": "supporting",
     "bio": "罗教教主，隐身幕后统筹罗教在真实界的渗透与献祭布局。",
     "curated_relations": [("顾小桑", "同门/博弈"), ("无生老母", "信仰")]},
    {"name": "血衣教主", "aliases": ["血衣"], "camp": "魔门九幽", "faction": "荒荡山血衣教", "realm": "法身 / 传说", "tier": "supporting",
     "bio": "南荒血衣教之主，魔威赫赫、祸乱南境。",
     "curated_relations": [("欢喜菩萨", "同道"), ("孟奇", "对手")]},
    {"name": "欢喜菩萨", "aliases": [], "camp": "魔门九幽", "faction": "葬神沙漠欢喜庙", "realm": "法身", "tier": "supporting",
     "bio": "西域魔门欢喜庙首脑，与修罗寺、血衣教暗通款曲。",
     "curated_relations": [("血衣教主", "同道")]},
    {"name": "魔主", "aliases": ["九幽魔皇", "万识魔君"], "camp": "魔门九幽", "faction": "九幽魔巢", "realm": "古老者 / 彼岸", "tier": "major",
     "bio": "九幽深处魔道至高存在，末劫降临时引领魔潮冲击真实界。",
     "curated_relations": [("孟奇", "宿敌"), ("韩广", "同道"), ("地藏王", "对手")]},
    {"name": "冥皇", "aliases": ["酆都大帝"], "camp": "魔门九幽", "faction": "九幽地府 / 罗酆山", "realm": "古老者 / 彼岸", "tier": "major",
     "bio": "上古幽冥地府主宰，坐镇罗酆山与黄泉，掌控生死轮回权柄。",
     "curated_relations": [("地藏王", "同道/博弈"), ("孟婆", "君臣"), ("天帝", "博弈")]},
    {"name": "地藏王", "aliases": ["地藏"], "camp": "魔门九幽", "faction": "阴世地藏净土", "realm": "造化 / 彼岸", "tier": "supporting",
     "bio": "发宏愿度尽九幽的佛门圣者，镇守阴世净土与魔潮对峙。",
     "curated_relations": [("冥皇", "同道/博弈"), ("魔主", "对手")]},
    {"name": "孟婆", "aliases": [], "camp": "魔门九幽", "faction": "九幽黄泉", "realm": "传说", "tier": "supporting",
     "bio": "黄泉奈何桥畔执掌忘川之水的古老存在。",
     "curated_relations": [("冥皇", "君臣")]},

    # 太古彼岸
    {"name": "天帝", "aliases": ["昊天上帝", "昊天", "玉皇大帝", "天庭之主"], "camp": "太古彼岸", "faction": "九重天天庭", "realm": "古老者 / 彼岸", "tier": "major",
     "bio": "太古九重天天庭主宰，妖族衰落后统御仙神，布局封神与轮回。",
     "curated_relations": [("东皇太一", "传承/博弈"), ("元始天尊", "博弈"), ("西王母", "同道"), ("妖圣", "对手")]},
    {"name": "东皇太一", "aliases": ["东皇"], "camp": "太古彼岸", "faction": "上古天庭 / 妖族", "realm": "古老者 / 彼岸", "tier": "supporting",
     "bio": "太古妖族天帝，执掌混沌钟，留下轰动万古的妖族天庭遗迹。",
     "curated_relations": [("妖圣", "同道"), ("天帝", "博弈")]},
    {"name": "妖圣", "aliases": ["凤兮"], "camp": "太古彼岸", "faction": "东海海眼 / 妖皇殿", "realm": "古老者 / 彼岸", "tier": "major",
     "bio": "太古妖族大圣（本名凤兮），曾镇压东海海眼，与妖皇殿及上古妖庭因果皆系于此。",
     "curated_relations": [("东皇太一", "同道"), ("天帝", "对手"), ("孟奇", "交集")]},
    {"name": "黄帝", "aliases": ["轩辕"], "camp": "太古彼岸", "faction": "太古人族", "realm": "古老者 / 彼岸", "tier": "supporting",
     "bio": "上古人皇至尊，执掌轩辕剑，为人道人皇传承源头。",
     "curated_relations": [("高览", "传承"), ("炎帝", "同道"), ("蚩尤", "宿敌")]},
    {"name": "炎帝", "aliases": ["神农"], "camp": "太古彼岸", "faction": "太古人族", "realm": "古老者 / 彼岸", "tier": "supporting",
     "bio": "上古人族三皇之一，与炎陵岛及神农百草传承相关。",
     "curated_relations": [("黄帝", "同道")]},
    {"name": "伏羲", "aliases": ["人皇伏羲"], "camp": "太古彼岸", "faction": "太古人族 / 八卦", "realm": "古老者 / 彼岸", "tier": "supporting",
     "bio": "太古人皇，演先天八卦、奠定诸天卜算与阵法源头。",
     "curated_relations": [("女娲", "同道/兄妹"), ("黄帝", "传承")]},
    {"name": "女娲", "aliases": ["女娲娘娘"], "camp": "太古彼岸", "faction": "太古圣人", "realm": "古老者 / 彼岸", "tier": "supporting",
     "bio": "造人补天的太古圣人，其山河社稷图与人道因果贯穿诸天。",
     "curated_relations": [("伏羲", "同道/兄妹")]},
    {"name": "六道轮回之主", "aliases": ["六道"], "camp": "太古彼岸", "faction": "轮回空间", "realm": "彼岸（轮回中枢）", "tier": "core",
     "bio": "六道轮回空间的幕后执掌者，以轮回任务驱策孟奇等无数俊杰破局末劫，身份直指上古秘辛。",
     "curated_relations": [("孟奇", "宿敌/传承"), ("元始天尊", "博弈"), ("魔佛", "博弈")]},
    {"name": "素女道主", "aliases": ["素女"], "camp": "太古彼岸", "faction": "素女仙界", "realm": "传说 / 造化", "tier": "supporting",
     "bio": "东海离华岛素女仙界传承源头，与仙界音律、秘法相连。",
     "curated_relations": [("阮玉书", "传承")]},
    {"name": "大青根", "aliases": [], "camp": "太古彼岸", "faction": "上古大能", "realm": "造化 / 传说", "tier": "supporting",
     "bio": "上古奇特神木化身强者，行事古怪却屡涉诸天隐秘。",
     "curated_relations": [("孟奇", "交集")]},
    {"name": "西王母", "aliases": [], "camp": "太古彼岸", "faction": "昆仑瑶池", "realm": "造化 / 彼岸", "tier": "supporting",
     "bio": "上古昆仑瑶池女仙之首，与天庭和昆仑仙境紧密相连。",
     "curated_relations": [("天帝", "同道")]},
    {"name": "孔宣", "aliases": [], "camp": "太古彼岸", "faction": "上古大能", "realm": "造化", "tier": "supporting",
     "bio": "五色神光冠绝天下的上古大能，在封神与佛门中皆留赫赫威名。",
     "curated_relations": [("燃灯古佛", "交集")]},
    {"name": "陆压", "aliases": [], "camp": "太古彼岸", "faction": "妖族散仙", "realm": "传说 / 造化", "tier": "supporting",
     "bio": "神秘莫测的上古金乌散仙，执掌斩仙飞刀。",
     "curated_relations": [("东皇太一", "血亲/旧部")]},
    {"name": "蚩尤", "aliases": [], "camp": "太古彼岸", "faction": "上古魔族 / 九黎", "realm": "古老者", "tier": "supporting",
     "bio": "上古兵主，与黄帝逐鹿天下，留下诸多上古魔兵遗迹。",
     "curated_relations": [("黄帝", "宿敌")]},
    {"name": "后羿", "aliases": [], "camp": "太古彼岸", "faction": "太古巫族", "realm": "传说", "tier": "supporting",
     "bio": "上古射日英雄，其神箭与太古大巫因果深远。",
     "curated_relations": [("嫦娥", "道侣")]},
    {"name": "嫦娥", "aliases": [], "camp": "太古彼岸", "faction": "太古月宫", "realm": "传说", "tier": "supporting",
     "bio": "上古月宫仙子，与广寒仙子阮玉书及月宫因果相连。",
     "curated_relations": [("后羿", "道侣"), ("阮玉书", "传承")]},

    # 诸天小世界
    {"name": "隐皇", "aliases": [], "camp": "诸天小世界", "faction": "隐皇堡小世界", "realm": "外景", "tier": "supporting",
     "bio": "隐皇堡小世界幕后之主，是孟奇第一次正式六道轮回任务的核心目标。",
     "curated_relations": [("孟奇", "对手"), ("江芷微", "对手"), ("戚夏", "对手")]},
    {"name": "孙悟空", "aliases": ["齐天大圣", "大圣"], "camp": "诸天小世界", "faction": "西游灵山 / 花果山", "realm": "传说 / 造化", "tier": "major",
     "bio": "西游世界齐天大圣，五指山下镇压八百年，在灵山死亡任务与后续诸天布局中极富传奇色彩。",
     "curated_relations": [("孟奇", "交集/盟友"), ("牛魔王", "好友"), ("猪八戒", "同门"), ("沙悟净", "同门"), ("杨戬", "对手"), ("魔佛", "宿敌")]},
    {"name": "杨戬", "aliases": ["二郎神", "清源妙道真君"], "camp": "诸天小世界", "faction": "天庭 / 灌江口", "realm": "造化 / 传说", "tier": "major",
     "bio": "八九玄功绝顶传人、清源妙道真君，战力傲视三界，与孟奇功法因果深厚。",
     "curated_relations": [("玉鼎真人", "师徒"), ("孟奇", "传承/交集"), ("孙悟空", "对手"), ("哪吒", "同僚")]},
    {"name": "哪吒", "aliases": [], "camp": "诸天小世界", "faction": "天庭", "realm": "传说", "tier": "supporting",
     "bio": "天庭三坛海会大神，莲花化身、锋芒锐利，多次出现于西游与封神小世界。",
     "curated_relations": [("太乙真人", "师徒"), ("李靖", "血亲"), ("杨戬", "同僚")]},
    {"name": "姜子牙", "aliases": ["太公"], "camp": "诸天小世界", "faction": "封神世界", "realm": "传说", "tier": "supporting",
     "bio": "封神世界执榜之人，开启仙神敕封大局。",
     "curated_relations": [("元始天尊", "师徒"), ("申公豹", "同门/对手"), ("闻仲", "对手")]},
    {"name": "申公豹", "aliases": [], "camp": "诸天小世界", "faction": "封神世界", "realm": "传说", "tier": "supporting",
     "bio": "封神世界搅动风云的阐截过渡人物。",
     "curated_relations": [("姜子牙", "同门/对手")]},
    {"name": "赵公明", "aliases": [], "camp": "诸天小世界", "faction": "截教 / 碧游宫", "realm": "传说", "tier": "supporting",
     "bio": "截教外门大师兄，执掌定海神珠。",
     "curated_relations": [("灵宝天尊", "师徒"), ("三霄", "血亲")]},
    {"name": "三霄", "aliases": ["云霄"], "camp": "诸天小世界", "faction": "三霄岛 / 截教", "realm": "造化 / 传说", "tier": "supporting",
     "bio": "截教三霄娘娘，布九曲黄河阵名震封神。",
     "curated_relations": [("赵公明", "血亲"), ("灵宝天尊", "师徒")]},
    {"name": "闻仲", "aliases": ["闻太师"], "camp": "诸天小世界", "faction": "封神世界", "realm": "传说", "tier": "supporting",
     "bio": "截教门下、大商太师，忠义无双。",
     "curated_relations": [("姜子牙", "对手")]},
    {"name": "李靖", "aliases": ["托塔天王"], "camp": "诸天小世界", "faction": "天庭", "realm": "传说", "tier": "supporting",
     "bio": "天庭托塔天王，执掌天兵天将。",
     "curated_relations": [("哪吒", "血亲")]},
    {"name": "牛魔王", "aliases": [], "camp": "诸天小世界", "faction": "西游世界", "realm": "传说", "tier": "supporting",
     "bio": "西游大妖王，与孙悟空结义。",
     "curated_relations": [("孙悟空", "好友")]},
    {"name": "猪八戒", "aliases": ["天蓬"], "camp": "诸天小世界", "faction": "西游世界", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "西游取经人之一，曾掌天河水军。",
     "curated_relations": [("孙悟空", "同门"), ("唐僧", "师徒")]},
    {"name": "沙悟净", "aliases": ["沙僧"], "camp": "诸天小世界", "faction": "西游世界", "realm": "外景", "tier": "supporting",
     "bio": "西游取经团队弟子，原卷帘大将。",
     "curated_relations": [("孙悟空", "同门"), ("唐僧", "师徒")]},
    {"name": "唐僧", "aliases": ["金蝉子", "玄奘"], "camp": "诸天小世界", "faction": "西游灵山", "realm": "传说", "tier": "supporting",
     "bio": "西游取经之主，与佛门大兴因果紧密相连。",
     "curated_relations": [("孙悟空", "师徒"), ("猪八戒", "师徒"), ("沙悟净", "师徒")]},
    {"name": "燕赤霞", "aliases": [], "camp": "诸天小世界", "faction": "兰若寺世界", "realm": "外景", "tier": "supporting",
     "bio": "兰若黑山世界斩妖除魔的豪侠剑修。",
     "curated_relations": [("聂小倩", "交集"), ("黑山老妖", "宿敌")]},
    {"name": "聂小倩", "aliases": [], "camp": "诸天小世界", "faction": "兰若寺世界", "realm": "鬼仙", "tier": "supporting",
     "bio": "兰若寺世界经典人物，牵引黑山幽冥因果。",
     "curated_relations": [("宁采臣", "道侣"), ("燕赤霞", "交集"), ("黑山老妖", "宿敌")]},
    {"name": "宁采臣", "aliases": [], "camp": "诸天小世界", "faction": "兰若寺世界", "realm": "凡俗", "tier": "supporting",
     "bio": "兰若寺世界书生，与聂小倩相逢于兰若黑山。",
     "curated_relations": [("聂小倩", "道侣"), ("燕赤霞", "好友")]},
    {"name": "黑山老妖", "aliases": [], "camp": "诸天小世界", "faction": "兰若黑山世界", "realm": "法身", "tier": "supporting",
     "bio": "盘踞兰若黑山幽冥界域的千年鬼妖巨擘。",
     "curated_relations": [("燕赤霞", "宿敌"), ("聂小倩", "对手")]},

    # Supervisor-audited additions (36+ canon figures promoted to curated)
    {"name": "青帝", "aliases": [], "camp": "太古彼岸", "faction": "道门 / 妖族", "realm": "彼岸（古老者）", "tier": "major",
     "bio": "太古五帝之一，青帝长生与东海妖族因果皆深不可测，多次隔空参与末劫博弈。", "curated_relations": [("天帝", "博弈"), ("元始天尊", "同级")]},
    {"name": "如来", "aliases": ["释迦牟尼", "佛陀"], "camp": "太古彼岸", "faction": "灵山佛门", "realm": "彼岸（古老者）", "tier": "major",
     "bio": "灵山释迦牟尼佛陀，如来神掌创道之主，与魔佛、菩提、阿弥陀共撑佛门万古棋局。", "curated_relations": [("魔佛", "师徒/叛离"), ("菩提古佛", "同道"), ("阿弥陀佛", "同道")]},
    {"name": "何七", "aliases": [], "camp": "世家江湖", "faction": "东海剑庄", "realm": "法身 / 传说", "tier": "supporting",
     "bio": "东海剑庄庄主，剑道绝伦，镇守东海剑派门庭。", "curated_relations": [("何九", "父子"), ("何暮", "同族")]},
    {"name": "古尔多", "aliases": ["大汗"], "camp": "大晋大周", "faction": "草原金帐", "realm": "传说 / 造化", "tier": "major",
     "bio": "草原金帐大汗，雄才大略，率铁浮屠与大晋、北周鼎足争锋。", "curated_relations": [("高览", "对手"), ("赵恒", "对手")]},
    {"name": "崔清河", "aliases": [], "camp": "世家江湖", "faction": "平津崔氏", "realm": "法身 / 传说", "tier": "supporting",
     "bio": "平津崔氏家主，老成持重，执掌北境名门世家脉络。", "curated_relations": [("崔栩", "族人"), ("赵恒", "君臣")]},
    {"name": "白帝", "aliases": [], "camp": "太古彼岸", "faction": "上古五帝", "realm": "造化 / 彼岸", "tier": "supporting",
     "bio": "太古五帝之一，西方少昊金德之帝，补全五方天帝谱系。", "curated_relations": [("黄帝", "同道"), ("青帝", "同道")]},
    {"name": "九乱天尊", "aliases": [], "camp": "魔门九幽", "faction": "九幽魔门", "realm": "传说 / 造化", "tier": "supporting",
     "bio": "九幽与魔道中的古老强者，涉足诸天暗流。", "curated_relations": [("魔主", "交集")]},
    {"name": "无上真佛", "aliases": [], "camp": "佛门圣地", "faction": "佛门 / 诸天", "realm": "造化 / 彼岸", "tier": "supporting",
     "bio": "佛门高阶大能，在净土重塑与末劫博弈中现身。", "curated_relations": [("阿弥陀佛", "同道")]},
    {"name": "月摩尼光王菩萨", "aliases": ["月摩尼"], "camp": "佛门圣地", "faction": "佛门", "realm": "传说", "tier": "supporting",
     "bio": "佛门知名菩萨，佛光独树一帜，活跃于佛门与江湖交汇之际。", "curated_relations": [("迦叶", "同门")]},
    {"name": "雪冷钊", "aliases": [], "camp": "世家江湖", "faction": "江湖宗门", "realm": "法身 / 传说", "tier": "supporting",
     "bio": "天下绝顶高手之一，曾于人榜与天榜间留名。", "curated_relations": [("孟奇", "交集")]},
    {"name": "蒙南", "aliases": [], "camp": "世家江湖", "faction": "江湖散修", "realm": "法身", "tier": "supporting",
     "bio": "中后期江湖知名高手。", "curated_relations": [("孟奇", "交集")]},
    {"name": "心寂", "aliases": [], "camp": "佛门圣地", "faction": "轮回任务 · 少林", "realm": "外景", "tier": "supporting",
     "bio": "轮回任务世界少林高僧，见证孟奇早期历练与成长。", "curated_relations": [("孟奇", "交集")]},
    {"name": "朵儿察", "aliases": [], "camp": "诸天小世界", "faction": "轮回任务 · 少华山", "realm": "外景", "tier": "supporting",
     "bio": "早期轮回任务中的关键对手，令孟奇小队初次体会生死一线。", "curated_relations": [("孟奇", "对手")]},
    {"name": "百变书生", "aliases": [], "camp": "诸天小世界", "faction": "轮回任务 · 少华山", "realm": "开窍 / 外景", "tier": "supporting",
     "bio": "少华山轮回任务中的江湖人物。", "curated_relations": [("孟奇", "交集")]},
    {"name": "洛青", "aliases": [], "camp": "诸天小世界", "faction": "轮回任务 · 天定城", "realm": "外景", "tier": "supporting",
     "bio": "天定城轮回任务关键人物，参与多方智斗。", "curated_relations": [("孟奇", "交集")]},
    {"name": "陆观", "aliases": [], "camp": "诸天小世界", "faction": "大安朝 · 剑皇魔后世界", "realm": "法身", "tier": "supporting",
     "bio": "大安朝小世界关键人物，牵动剑皇与魔后往事。", "curated_relations": [("魔后", "交集")]},
    {"name": "魔后", "aliases": [], "camp": "诸天小世界", "faction": "大安朝 · 剑皇魔后世界", "realm": "传说 / 造化", "tier": "supporting",
     "bio": "大安朝剑皇魔后世界核心巨头，与剑皇情仇纠葛贯穿该界。", "curated_relations": [("剑皇", "宿敌/旧情"), ("陆观", "交集")]},
    {"name": "葛怀恩", "aliases": [], "camp": "玉虚主角团", "faction": "早期轮回小队", "realm": "开窍", "tier": "supporting",
     "bio": "孟奇初入轮回空间时的早期队友之一。", "curated_relations": [("孟奇", "队友"), ("张远山", "队友")]},
    {"name": "柯碧君", "aliases": [], "camp": "玉虚主角团", "faction": "早期轮回小队", "realm": "开窍", "tier": "supporting",
     "bio": "孟奇早期轮回任务同伴，后在任务中陨落或离队。", "curated_relations": [("孟奇", "队友")]},
    {"name": "南宫冲", "aliases": [], "camp": "诸天小世界", "faction": "现代/兰若周边世界", "realm": "外景", "tier": "supporting",
     "bio": "轮回任务世界中的知名角色。", "curated_relations": [("孟奇", "交集")]},
    {"name": "姥姥", "aliases": ["树妖姥姥"], "camp": "诸天小世界", "faction": "兰若寺世界", "realm": "外景", "tier": "supporting",
     "bio": "兰若寺任务世界千年树妖，与聂小倩、燕赤霞、黑山老妖纠葛极深。", "curated_relations": [("聂小倩", "主仆/压迫"), ("燕赤霞", "宿敌"), ("黑山老妖", "盟友")]},
    {"name": "九天玄女", "aliases": [], "camp": "太古彼岸", "faction": "天庭", "realm": "传说 / 造化", "tier": "supporting",
     "bio": "上古兵法与天庭玄女，曾助黄帝破蚩尤。", "curated_relations": [("黄帝", "盟友"), ("天帝", "同僚")]},
    {"name": "后土", "aliases": [], "camp": "太古彼岸", "faction": "九幽 / 巫族", "realm": "彼岸（古老者）", "tier": "supporting",
     "bio": "上古十二祖巫之一，身化轮回镇压九幽。", "curated_relations": [("冥皇", "同道"), ("蚩尤", "同族")]},
    {"name": "玄冥", "aliases": [], "camp": "太古彼岸", "faction": "上古巫族", "realm": "造化", "tier": "supporting",
     "bio": "上古十二祖巫之一，掌冰霜幽暗权柄。", "curated_relations": [("后土", "同族")]},
    {"name": "鲲鹏", "aliases": [], "camp": "太古彼岸", "faction": "太古妖族", "realm": "造化 / 彼岸", "tier": "supporting",
     "bio": "太古妖族巨擘，逍遥北冥、速度冠绝诸天。", "curated_relations": [("东皇太一", "旧部")]},
    {"name": "赤帝", "aliases": ["孙楚辞"], "camp": "太古彼岸", "faction": "上古五帝", "realm": "造化", "tier": "supporting",
     "bio": "太古五帝之一，火德至尊；现世传承与孙楚辞一脉相连。", "curated_relations": [("黄帝", "同道"), ("青帝", "同道")]},
    {"name": "黑帝", "aliases": ["林风啸"], "camp": "太古彼岸", "faction": "上古五帝", "realm": "造化", "tier": "supporting",
     "bio": "太古五帝之一，玄水北帝；现世传承与林风啸一脉相连。", "curated_relations": [("黄帝", "同道"), ("青帝", "同道")]},
    {"name": "帝俊", "aliases": [], "camp": "太古彼岸", "faction": "上古天庭", "realm": "彼岸（古老者）", "tier": "supporting",
     "bio": "上古妖族天帝，与东皇太一同掌太古天庭。", "curated_relations": [("东皇太一", "血亲/同道")]},
    {"name": "赤精子", "aliases": [], "camp": "道门昆仑", "faction": "玉虚宫 / 阐教", "realm": "造化", "tier": "supporting",
     "bio": "阐教十二金仙之一，阴阳镜传承节点。", "curated_relations": [("元始天尊", "师徒"), ("广成子", "同门")]},
    {"name": "云中子", "aliases": [], "camp": "道门昆仑", "faction": "玉虚宫 / 阐教", "realm": "传说 / 造化", "tier": "supporting",
     "bio": "阐教福德真仙，炼器造诣冠绝三界。", "curated_relations": [("元始天尊", "师徒")]},
    {"name": "黄龙真人", "aliases": [], "camp": "道门昆仑", "faction": "玉虚宫 / 阐教", "realm": "传说", "tier": "supporting",
     "bio": "阐教十二金仙之一。", "curated_relations": [("元始天尊", "师徒"), ("广成子", "同门")]},
    {"name": "哮天犬", "aliases": [], "camp": "道门昆仑", "faction": "灌江口 / 玉虚", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "二郎神杨戬座下神犬，随侍左右屡立奇功。", "curated_relations": [("杨戬", "主从")]},
    {"name": "苏妲己", "aliases": ["妲己"], "camp": "道门昆仑", "faction": "金鳌岛 / 封神", "realm": "传说", "tier": "supporting",
     "bio": "封神与上古妖族因果中的标志性人物。", "curated_relations": [("姜子牙", "对手")]},
    {"name": "文殊", "aliases": ["文殊菩萨", "文殊广法天尊"], "camp": "佛门圣地", "faction": "灵山 / 阐教", "realm": "造化", "tier": "supporting",
     "bio": "灵山大智慧菩萨，原阐教金仙转入佛门。", "curated_relations": [("观音", "同门"), ("阿弥陀佛", "同道")]},
    {"name": "普贤", "aliases": ["普贤菩萨"], "camp": "佛门圣地", "faction": "灵山 / 阐教", "realm": "造化", "tier": "supporting",
     "bio": "灵山大行菩萨，与文殊、观音并称。", "curated_relations": [("观音", "同门"), ("文殊", "同门")]},
    {"name": "达摩", "aliases": ["达摩祖师"], "camp": "佛门圣地", "faction": "少林寺", "realm": "传说 / 造化", "tier": "supporting",
     "bio": "东土禅宗少林祖师，遗留少林核心传承。", "curated_relations": [("空闻", "传承"), ("玄悲", "传承")]},
    {"name": "真常", "aliases": [], "camp": "佛门圣地", "faction": "少林寺", "realm": "外景", "tier": "supporting",
     "bio": "少林真字辈师兄。", "curated_relations": [("孟奇", "同门"), ("真慧", "同门")]},
    {"name": "顾长青", "aliases": [], "camp": "玉虚主角团", "faction": "金袋绿洲 / 顾氏", "realm": "法身", "tier": "supporting",
     "bio": "西域顾家堡核心长辈，与孟奇、顾小桑因果相关。", "curated_relations": [("顾小桑", "血亲"), ("孟奇", "交集")]},
    {"name": "元央", "aliases": [], "camp": "玉虚主角团", "faction": "主角团外围", "realm": "外景", "tier": "supporting",
     "bio": "与孟奇小队多次协同行动的原著重要配角。", "curated_relations": [("孟奇", "好友")]},
    {"name": "方华吟", "aliases": [], "camp": "玉虚主角团", "faction": "轮回者", "realm": "外景", "tier": "supporting",
     "bio": "六道轮回空间中登场的轮回者俊杰。", "curated_relations": [("孟奇", "交集")]},
    {"name": "魔皇", "aliases": ["魔皇爪"], "camp": "魔门九幽", "faction": "九幽魔域", "realm": "古老者 / 彼岸", "tier": "supporting",
     "bio": "九幽太古魔皇，与末劫魔潮及绝世神兵魔皇爪相关。", "curated_relations": [("魔主", "同道"), ("韩广", "传承")]},
    {"name": "妖皇", "aliases": [], "camp": "魔门九幽", "faction": "东海海眼 / 妖族星域", "realm": "古老者 / 彼岸", "tier": "supporting",
     "bio": "坐镇东海海眼妖皇殿的太古妖族至尊。", "curated_relations": [("妖圣", "同道"), ("东皇太一", "传承")]},
    {"name": "令狐涛", "aliases": [], "camp": "魔门九幽", "faction": "六极真魔 / 慈安寺", "realm": "法身", "tier": "supporting",
     "bio": "潜伏于郢城慈安寺的魔道高手，左道密议核心人物。", "curated_relations": [("孟奇", "对手")]},
    {"name": "沈岳", "aliases": [], "camp": "魔门九幽", "faction": "照影门", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "照影门魔道强者，早中期多次兴风作浪。", "curated_relations": [("孟奇", "对手")]},
    {"name": "蒋横川", "aliases": ["震惊百里"], "camp": "世家江湖", "faction": "江湖", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "绰号“震惊百里”的江湖成名豪侠。", "curated_relations": [("孟奇", "交集")]},
    {"name": "罗胜衣", "aliases": [], "camp": "世家江湖", "faction": "轮回 / 江湖", "realm": "外景", "tier": "supporting",
     "bio": "江湖与轮回任务中登场的特色强者。", "curated_relations": [("孟奇", "交集")]},
    {"name": "严冲", "aliases": ["刀气长河"], "camp": "世家江湖", "faction": "江湖", "realm": "法身", "tier": "supporting",
     "bio": "绰号“刀气长河”的刀道名宿。", "curated_relations": [("孟奇", "交集")]},
    {"name": "清余", "aliases": ["五方帝刀"], "camp": "世家江湖", "faction": "玄天宗", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "玄天宗杰出弟子，善使五方帝刀。", "curated_relations": [("冲和", "师门"), ("清景", "同门")]},
    {"name": "任秋水", "aliases": ["碧月剑仙"], "camp": "世家江湖", "faction": "江湖", "realm": "法身", "tier": "supporting",
     "bio": "绰号“碧月剑仙”的剑道前辈。", "curated_relations": [("江芷微", "同道")]},
    {"name": "卓潮生", "aliases": [], "camp": "世家江湖", "faction": "天地剑宗", "realm": "法身", "tier": "supporting",
     "bio": "天地剑宗掌教级剑修。", "curated_relations": [("江芷微", "同道")]},
    {"name": "穆云乐", "aliases": ["云乐"], "camp": "世家江湖", "faction": "世家", "realm": "外景", "tier": "supporting",
     "bio": "原著活跃的世家子弟。", "curated_relations": [("孟奇", "交集")]},
    {"name": "赵谦", "aliases": [], "camp": "大晋大周", "faction": "大晋皇室", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "大晋太子，卷入神都朝堂与皇位博弈。", "curated_relations": [("赵恒", "血亲/对手")]},
    {"name": "于半山", "aliases": [], "camp": "大晋大周", "faction": "北周 / 江湖", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "北周及江湖阵营活跃强者。", "curated_relations": [("高览", "同僚")]},
    {"name": "雷神", "aliases": [], "camp": "诸天小世界", "faction": "上古雷神", "realm": "造化 / 传说", "tier": "supporting",
     "bio": "上古雷道神祇，传承贯穿孟奇雷法修行。", "curated_relations": [("孟奇", "传承")]},
    {"name": "夏侯燕", "aliases": ["祖奶奶"], "camp": "世家江湖", "faction": "江湖", "realm": "法身", "tier": "supporting",
     "bio": "江湖名宿，人称“祖奶奶”。", "curated_relations": [("孟奇", "交集")]},
    {"name": "高通", "aliases": ["越西虎"], "camp": "世家江湖", "faction": "江湖", "realm": "开窍 / 外景", "tier": "supporting",
     "bio": "绰号“越西虎”的江湖豪客。", "curated_relations": [("孟奇", "交集")]},
    {"name": "郭胜", "aliases": ["郭瘸子"], "camp": "世家江湖", "faction": "江湖", "realm": "开窍", "tier": "supporting",
     "bio": "绰号“郭瘸子”的江湖人物。", "curated_relations": [("孟奇", "交集")]},
    {"name": "祝奎", "aliases": ["朱龙"], "camp": "世家江湖", "faction": "江湖 / 机关", "realm": "外景", "tier": "supporting",
     "bio": "擅长机关蛟龙“朱龙”的江湖高手。", "curated_relations": [("孟奇", "交集")]},
    {"name": "甘若虚", "aliases": [], "camp": "世家江湖", "faction": "江湖", "realm": "外景", "tier": "supporting", "bio": "原著活跃的江湖俊杰。", "curated_relations": [("孟奇", "交集")]},
    {"name": "崔清羽", "aliases": [], "camp": "世家江湖", "faction": "平津崔氏", "realm": "外景", "tier": "supporting", "bio": "平津崔氏年轻一辈。", "curated_relations": [("崔栩", "血亲")]},
    {"name": "乌横剑", "aliases": [], "camp": "世家江湖", "faction": "江湖", "realm": "外景", "tier": "supporting", "bio": "以剑闻名的原著江湖客。", "curated_relations": [("江芷微", "交集")]},
    {"name": "凌跃", "aliases": [], "camp": "世家江湖", "faction": "江湖", "realm": "外景", "tier": "supporting", "bio": "原著活跃的江湖人物。", "curated_relations": [("孟奇", "交集")]},
    {"name": "苏离", "aliases": [], "camp": "世家江湖", "faction": "江湖", "realm": "外景", "tier": "supporting", "bio": "原著中登场的人物。", "curated_relations": [("孟奇", "交集")]},
    {"name": "齐锦绣", "aliases": [], "camp": "世家江湖", "faction": "世家", "realm": "外景", "tier": "supporting", "bio": "原著中活跃的世家人物。", "curated_relations": [("齐正言", "交集")]},
    {"name": "沈醉", "aliases": [], "camp": "世家江湖", "faction": "江湖", "realm": "外景", "tier": "supporting", "bio": "原著中登场的江湖强者。", "curated_relations": [("孟奇", "交集")]},
    {"name": "尹冷辉", "aliases": [], "camp": "世家江湖", "faction": "江湖", "realm": "外景", "tier": "supporting", "bio": "原著中登场的江湖人物。", "curated_relations": [("孟奇", "交集")]},
    {"name": "孔昱", "aliases": [], "camp": "大晋大周", "faction": "大晋朝廷", "realm": "外景", "tier": "supporting", "bio": "神都朝廷与六扇门体系相关人物。", "curated_relations": [("苏无名", "交集")]},
    {"name": "弘能", "aliases": [], "camp": "佛门圣地", "faction": "佛门", "realm": "外景", "tier": "supporting", "bio": "佛门活跃僧众。", "curated_relations": [("玄悲", "交集")]},
    {"name": "谭平", "aliases": [], "camp": "世家江湖", "faction": "江湖", "realm": "开窍 / 外景", "tier": "supporting", "bio": "原著中登场的江湖人物。", "curated_relations": [("孟奇", "交集")]},
    {"name": "顾良", "aliases": [], "camp": "世家江湖", "faction": "顾氏", "realm": "开窍 / 外景", "tier": "supporting", "bio": "西域顾氏相关人物。", "curated_relations": [("顾长青", "血亲")]},
    {"name": "田括", "aliases": [], "camp": "世家江湖", "faction": "江湖", "realm": "外景", "tier": "supporting", "bio": "原著中登场的江湖人物。", "curated_relations": [("孟奇", "交集")]},
    {"name": "晏然", "aliases": [], "camp": "世家江湖", "faction": "江湖", "realm": "外景", "tier": "supporting", "bio": "原著中登场的江湖人物。", "curated_relations": [("孟奇", "交集")]},
    {"name": "冯元静", "aliases": [], "camp": "世家江湖", "faction": "江湖", "realm": "外景", "tier": "supporting", "bio": "原著中登场的江湖人物。", "curated_relations": [("孟奇", "交集")]},
    {"name": "白宁", "aliases": [], "camp": "世家江湖", "faction": "江湖", "realm": "外景", "tier": "supporting", "bio": "原著中登场的江湖人物。", "curated_relations": [("孟奇", "交集")]},
    {"name": "翁灵玉", "aliases": [], "camp": "世家江湖", "faction": "江湖", "realm": "外景", "tier": "supporting", "bio": "原著中登场的江湖人物。", "curated_relations": [("孟奇", "交集")]},
    {"name": "钱楷", "aliases": [], "camp": "世家江湖", "faction": "江湖", "realm": "外景", "tier": "supporting", "bio": "原著中登场的江湖人物。", "curated_relations": [("孟奇", "交集")]},
    # ── 实测全书遗漏补录（彼岸/天庭/地府/人榜天榜/轮回世界主角）──
    {"name": "金皇", "aliases": [], "camp": "太古彼岸", "faction": "金皇道统 / 罗教", "realm": "彼岸（古老者）", "tier": "core",
     "bio": "太古彼岸大能，与无生老母、西王母及顾小桑道果因果深重。", "curated_relations": [("顾小桑", "转世/因果"), ("无生老母", "化身/因果")]},
    {"name": "碧霞元君", "aliases": [], "camp": "道门昆仑", "faction": "东岳 / 碧游", "realm": "传说 / 造化", "tier": "major",
     "bio": "全书高频登场的道门仙真，在后期仙界与真实界风云中举足轻重。", "curated_relations": [("孟奇", "交集")]},
    {"name": "斗姆元君", "aliases": [], "camp": "太古彼岸", "faction": "天庭星斗", "realm": "彼岸 / 造化", "tier": "major",
     "bio": "天庭星斗与雷法体系核心母神，多次牵动星海与天庭局势。", "curated_relations": [("天帝", "同道")]},
    {"name": "渡世法王", "aliases": [], "camp": "佛门圣地", "faction": "西域 / 密宗", "realm": "法身 / 传说", "tier": "major",
     "bio": "西域佛门与密宗线重要法王，活跃于中后期正邪博弈。", "curated_relations": [("孟奇", "对手")]},
    {"name": "毒手魔君", "aliases": [], "camp": "魔门九幽", "faction": "邪魔外道", "realm": "法身", "tier": "supporting",
     "bio": "凶名赫赫的魔门法身强者，以毒功与诡道闻名江湖。", "curated_relations": [("孟奇", "对手")]},
    {"name": "月光菩萨", "aliases": [], "camp": "佛门圣地", "faction": "灵山", "realm": "造化", "tier": "supporting",
     "bio": "佛门净土重要菩萨，活跃于佛门线与后期大劫。", "curated_relations": [("药师王佛", "同道")]},
    {"name": "顽石真人", "aliases": [], "camp": "道门昆仑", "faction": "道门", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "道门活跃名宿，在多卷江湖与仙道事件中现身。", "curated_relations": [("冲和", "同道")]},
    {"name": "洗月先生", "aliases": [], "camp": "世家江湖", "faction": "江湖", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "江湖清雅名宿，以见识与身手闻名。", "curated_relations": [("孟奇", "交集")]},
    {"name": "寒冰仙子", "aliases": [], "camp": "世家江湖", "faction": "极北 / 仙道", "realm": "法身", "tier": "supporting",
     "bio": "擅长寒冰道法的女修名宿。", "curated_relations": [("孟奇", "交集")]},
    {"name": "清源道长", "aliases": [], "camp": "道门昆仑", "faction": "道门", "realm": "外景", "tier": "supporting",
     "bio": "道门中坚修士，屡见于前期与中期江湖历练。", "curated_relations": [("孟奇", "交集")]},
    {"name": "太乙救苦天尊", "aliases": ["太乙天尊"], "camp": "太古彼岸", "faction": "天庭 / 东方", "realm": "彼岸（古老者）", "tier": "major",
     "bio": "东方青华长乐界尊神，掌救苦度亡与幽冥权柄。", "curated_relations": [("天帝", "同道"), ("地藏王", "同道")]},
    {"name": "追魂魔君", "aliases": [], "camp": "魔门九幽", "faction": "魔门", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "魔门精于追踪与暗杀的悍将。", "curated_relations": [("韩广", "同阵营")]},
    {"name": "怜欲菩萨", "aliases": [], "camp": "魔门九幽", "faction": "欢喜禅 / 魔佛", "realm": "法身", "tier": "supporting",
     "bio": "与欢喜庙及魔佛一脉相关的菩萨级强者。", "curated_relations": [("欢喜菩萨", "同脉")]},
    {"name": "混元仙子", "aliases": [], "camp": "道门昆仑", "faction": "仙道", "realm": "法身", "tier": "supporting",
     "bio": "仙道活跃女修，擅长混元法术。", "curated_relations": [("孟奇", "交集")]},
    {"name": "血婴尊者", "aliases": [], "camp": "魔门九幽", "faction": "魔门", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "邪魔外道成名尊者。", "curated_relations": [("血衣教主", "同阵营")]},
    {"name": "万虫尊者", "aliases": [], "camp": "魔门九幽", "faction": "南荒 / 魔门", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "南荒蛊虫魔道高手。", "curated_relations": [("孟奇", "对手")]},
    {"name": "商水仙子", "aliases": [], "camp": "世家江湖", "faction": "江湖", "realm": "外景", "tier": "supporting",
     "bio": "江淮商水一带成名女侠。", "curated_relations": [("孟奇", "交集")]},
    {"name": "金鳞仙子", "aliases": [], "camp": "世家江湖", "faction": "东海", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "东海诸岛活跃女修。", "curated_relations": [("何暮", "交集")]},
    {"name": "孔雀妖王", "aliases": [], "camp": "诸天小世界", "faction": "妖族", "realm": "法身 / 传说", "tier": "supporting",
     "bio": "妖族强横妖王之一。", "curated_relations": [("妖圣", "同族")]},
    {"name": "紫微大帝", "aliases": [], "camp": "太古彼岸", "faction": "天庭四御", "realm": "彼岸（古老者）", "tier": "supporting",
     "bio": "太古天庭中天紫微北极大帝，掌众星与帝星权柄。", "curated_relations": [("天帝", "同道")]},
    {"name": "勾陈大帝", "aliases": [], "camp": "太古彼岸", "faction": "天庭四御", "realm": "造化 / 彼岸", "tier": "supporting",
     "bio": "太古天庭四御之一，统摄万兵与战伐。", "curated_relations": [("天帝", "同道")]},
    {"name": "长生大帝", "aliases": [], "camp": "太古彼岸", "faction": "天庭四御", "realm": "造化 / 彼岸", "tier": "supporting",
     "bio": "南极长生大帝，长生道统源头之一。", "curated_relations": [("天帝", "同道")]},
    {"name": "酆都大帝", "aliases": [], "camp": "太古彼岸", "faction": "九幽地府", "realm": "彼岸（古老者）", "tier": "supporting",
     "bio": "九幽地府至尊之一，执掌罗酆黑狱与幽冥秩序。", "curated_relations": [("冥皇", "同道"), ("地藏王", "同道")]},
    {"name": "太阴星君", "aliases": [], "camp": "太古彼岸", "faction": "太古天庭", "realm": "造化", "tier": "supporting",
     "bio": "太阴广寒星君，与广寒仙乐道统遥相呼应。", "curated_relations": [("嫦娥", "同道"), ("阮玉书", "道统")]},
    {"name": "太阳星君", "aliases": [], "camp": "太古彼岸", "faction": "太古天庭", "realm": "造化", "tier": "supporting",
     "bio": "太阳星域尊神，掌大日真火与扶桑神树因果。", "curated_relations": [("东皇太一", "同源")]},
    {"name": "白素贞", "aliases": ["白娘子"], "camp": "诸天小世界", "faction": "白蛇世界", "realm": "外景 / 法身", "tier": "supporting",
     "bio": "轮回任务世界核心人物，与许仙、小青、法海构成完整因果。", "curated_relations": [("法海", "宿敌"), ("许仙", "道侣"), ("小青", "姐妹")]},
    {"name": "许仙", "aliases": [], "camp": "诸天小世界", "faction": "白蛇世界", "realm": "凡俗", "tier": "supporting",
     "bio": "白蛇任务世界因果起点人物。", "curated_relations": [("白素贞", "道侣"), ("法海", "交集")]},
    {"name": "小青", "aliases": ["青蛇"], "camp": "诸天小世界", "faction": "白蛇世界", "realm": "开窍 / 外景", "tier": "supporting",
     "bio": "白蛇任务世界青蛇，重情刚烈。", "curated_relations": [("白素贞", "姐妹"), ("法海", "宿敌")]},
    {"name": "纣王", "aliases": ["帝辛"], "camp": "诸天小世界", "faction": "封神世界", "realm": "人皇", "tier": "supporting",
     "bio": "封神世界最后一位商王，牵动大劫与苏妲己、闻仲因果。", "curated_relations": [("苏妲己", "妃嫔"), ("闻仲", "君臣")]},
    {"name": "铁扇公主", "aliases": ["罗刹女"], "camp": "诸天小世界", "faction": "西游世界", "realm": "法身", "tier": "supporting",
     "bio": "西游世界牛魔王之妻，执掌芭蕉扇。", "curated_relations": [("牛魔王", "道侣"), ("孙悟空", "对手")]},
    {"name": "铁狂徒", "aliases": [], "camp": "世家江湖", "faction": "江湖", "realm": "法身 / 天榜", "tier": "supporting",
     "bio": "原著天榜层面活跃的狂放强者。", "curated_relations": [("孟奇", "交集")]},
    {"name": "唐景", "aliases": [], "camp": "世家江湖", "faction": "洗剑阁 / 人榜", "realm": "外景 / 人榜", "tier": "supporting",
     "bio": "人榜活跃剑修，洗剑阁一脉代表人物。", "curated_relations": [("江芷微", "同门")]},
]

# Authoritative per-realm canon techniques for Top 24 core/major characters (zero co-occurrence pollution!)
# Schema: { xuqi_kaiqiao|waijing|fashen|chuanshuo_zaohua_bian: { cuipo, huti, qingling, tiaoxi } }

# Grok-verified expansion roster (166 mid/low-frequency characters verified >= 2 hits in data/novel/*.txt)
GROK_EXPANDED_CHARS = [
    {"name": "流罗", "aliases": [], "camp": "太古彼岸", "faction": "九重天", "realm": "未知", "tier": "supporting", "bio": "九重天相关的古老人物，身负命定之劫，并有应身行走世间。", "curated_relations": []},
    {"name": "小紫", "aliases": [], "camp": "太古彼岸", "faction": "神兵器灵", "realm": "未知", "tier": "supporting", "bio": "古旧神兵相关的器灵少女，认孟奇为主，熟悉残躯山峰秘径。", "curated_relations": []},
    {"name": "齐桓公", "aliases": ["齐小白"], "camp": "道门昆仑", "faction": "玉虚宫", "realm": "法身", "tier": "supporting", "bio": "玉虚门下齐小白，六霸之首，杀兄夺位后证得法身开创大业。", "curated_relations": []},
    {"name": "愚僧", "aliases": [], "camp": "诸天小世界", "faction": "三大宗师", "realm": "法身", "tier": "supporting", "bio": "与天师女帝并称三大宗师，曾联手天师围杀黑山老妖而未果。", "curated_relations": []},
    {"name": "柳生明", "aliases": ["紫鹏神捕"], "camp": "大晋大周", "faction": "六扇门", "realm": "外景", "tier": "supporting", "bio": "六扇门八大神捕之一，号紫鹏神捕，柳漱玉之父，外景高手。", "curated_relations": []},
    {"name": "楚庄王", "aliases": ["楚庄"], "camp": "太古彼岸", "faction": "六霸", "realm": "法身", "tier": "supporting", "bio": "六霸之一，曾与玉虚宫有所牵连，传说至今仍可能在世。", "curated_relations": []},
    {"name": "黑天帝", "aliases": [], "camp": "太古彼岸", "faction": "伪彼岸", "realm": "传说", "tier": "supporting", "bio": "三位伪彼岸之一，掌凋零末日之意，极难缠，地位仅次魔主天帝。", "curated_relations": []},
    {"name": "吴道明", "aliases": ["太上天魔"], "camp": "魔门九幽", "faction": "魔道", "realm": "传说", "tier": "supporting", "bio": "魔道巨擘太上天魔，精通魔皇爪，与霸王时代恩怨相关。", "curated_relations": []},
    {"name": "闻横水", "aliases": ["花间公子"], "camp": "世家江湖", "faction": "地方镇将一脉", "realm": "未知", "tier": "supporting", "bio": "人称花间公子，世家联姻中的新郎，身边有镇场高手随行。", "curated_relations": []},
    {"name": "流苏", "aliases": ["青莲公子"], "camp": "世家江湖", "faction": "浣花剑派", "realm": "人榜", "tier": "supporting", "bio": "浣花剑派青莲公子，人榜成名较早，剑术风流名传江东。", "curated_relations": []},
    {"name": "赵毅", "aliases": ["晋亲王"], "camp": "大晋大周", "faction": "大晋皇室", "realm": "未知", "tier": "supporting", "bio": "大晋三皇子，封晋亲王，赵恒之兄，待人表面礼贤下士。", "curated_relations": []},
    {"name": "端木北", "aliases": ["海纳百川"], "camp": "世家江湖", "faction": "铁衣楼江东楼", "realm": "外景", "tier": "supporting", "bio": "铁衣楼江东楼之主，号海纳百川，江湖上颇有名望的一方强者。", "curated_relations": []},
    {"name": "玄真", "aliases": ["佛心掌"], "camp": "佛门圣地", "faction": "佛门", "realm": "人榜", "tier": "supporting", "bio": "人榜高手，绰号佛心掌，与当世人榜群雄同列。", "curated_relations": []},
    {"name": "独孤世", "aliases": ["武皇"], "camp": "诸天小世界", "faction": "江湖宗师", "realm": "法身", "tier": "supporting", "bio": "号为武皇，百晓堂所评一品高手，曾与老道江上大战。", "curated_relations": []},
    {"name": "陆中齐", "aliases": [], "camp": "世家江湖", "faction": "陆府", "realm": "未知", "tier": "supporting", "bio": "陆府家生子，熟悉府中内外事务，曾向外来者说明高通暴毙传闻。", "curated_relations": []},
    {"name": "樊长苗", "aliases": [], "camp": "世家江湖", "faction": "江湖人榜", "realm": "人榜", "tier": "supporting", "bio": "人榜有名的年轻高手，一度升至人榜前列，为同辈所关注议论。", "curated_relations": []},
    {"name": "秦霜华", "aliases": [], "camp": "大晋大周", "faction": "六扇门", "realm": "未知", "tier": "supporting", "bio": "六扇门女捕头，办案时情绪外露，后在缉拿邪教中崭露头角。", "curated_relations": []},
    {"name": "宋全略", "aliases": [], "camp": "世家江湖", "faction": "宋家", "realm": "开窍", "tier": "supporting", "bio": "宋家子弟，修后土生死剑，曾与同辈联手对敌却难展剑法。", "curated_relations": []},
    {"name": "曲白眉", "aliases": [], "camp": "世家江湖", "faction": "长华岛", "realm": "未知", "tier": "supporting", "bio": "长华岛岛主，宴请天道盟使者，被卷入岛上神秘强者相关风波。", "curated_relations": []},
    {"name": "范离双", "aliases": ["大日使者"], "camp": "世家江湖", "faction": "金乌派", "realm": "未知", "tier": "supporting", "bio": "金乌派掌门，号大日使者，曾恭迎夜帝并请教炼兵之事。", "curated_relations": []},
    {"name": "盘古", "aliases": [], "camp": "太古彼岸", "faction": "上古开天", "realm": "传说", "tier": "supporting", "bio": "上古盘古开天辟地，身化万物，是洪荒宇宙开辟的源头人物，诸天神话共同追溯的古神。", "curated_relations": []},
    {"name": "许飞翎", "aliases": [], "camp": "道门昆仑", "faction": "护国观", "realm": "开窍", "tier": "supporting", "bio": "护国观嫡传，曾交感嫦娥仙子，向来客介绍观中典故轶闻。", "curated_relations": []},
    {"name": "高浮沉", "aliases": ["神目剑"], "camp": "世家江湖", "faction": "越西剑客", "realm": "未知", "tier": "supporting", "bio": "越西剑客，号神目剑，自恃剑法曾主动挑战，江湖上小有名气。", "curated_relations": []},
    {"name": "邱万生", "aliases": [], "camp": "世家江湖", "faction": "藏剑楼", "realm": "外景", "tier": "supporting", "bio": "藏剑楼楼主，性如烈火，与阮氏老爷子同辈，出剑狠辣闻名。", "curated_relations": []},
    {"name": "萧坤", "aliases": ["九王"], "camp": "大晋大周", "faction": "皇室", "realm": "未知", "tier": "supporting", "bio": "当朝九王，曾入京议事，面对直呼父皇名讳的场面颇为尴尬。", "curated_relations": []},
    {"name": "白泽", "aliases": [], "camp": "太古彼岸", "faction": "妖族上古", "realm": "传说", "tier": "supporting", "bio": "上古神兽白泽，通晓天下精怪名目与应对之法，曾授黄帝《白泽图》，是妖族智圣象征。", "curated_relations": []},
    {"name": "法华林", "aliases": ["法华林菩萨"], "camp": "佛门圣地", "faction": "弥勒一脉", "realm": "菩萨", "tier": "supporting", "bio": "弥勒座下侍者菩萨，随佛降世重修，于诸天争锋中承受重压。", "curated_relations": []},
    {"name": "冰雪仙尊", "aliases": [], "camp": "世家江湖", "faction": "冰雪仙宫", "realm": "法身", "tier": "supporting", "bio": "冰雪仙宫之主，气息清寒，曾现身于韩广等人所涉的高阶冲突。", "curated_relations": []},
    {"name": "空慧", "aliases": [], "camp": "佛门圣地", "faction": "少林藏经阁", "realm": "外景", "tier": "supporting", "bio": "少林守阁高僧，与空闻同辈，身负暗伤，镇守藏经阁多年。", "curated_relations": []},
    {"name": "玄元子", "aliases": [], "camp": "道门昆仑", "faction": "真武派", "realm": "地榜", "tier": "supporting", "bio": "真武派庶务首座，地榜有名，曾参与少林相关的各派交涉。", "curated_relations": []},
    {"name": "王怀恩", "aliases": [], "camp": "世家江湖", "faction": "王家隐脉", "realm": "未知", "tier": "supporting", "bio": "王家隐脉长老，曾拜会当时掌教，坦言族中多数人更为自私。", "curated_relations": []},
    {"name": "九头虫", "aliases": ["九头驸马"], "camp": "诸天小世界", "faction": "西游碧波潭", "realm": "未知", "tier": "supporting", "bio": "碧波潭九头虫，盗取祭赛国舍利，又搅乱取经队伍，神通不凡，是西游中少见的多首妖王。", "curated_relations": []},
    {"name": "降龙罗汉", "aliases": [], "camp": "佛门圣地", "faction": "灵山雷音寺", "realm": "传说", "tier": "supporting", "bio": "灵山降龙罗汉，佛门十八罗汉中的著名尊者，西游与诸天佛事中常作为护法罗汉出场。", "curated_relations": []},
    {"name": "大日如来", "aliases": ["毗卢遮那"], "camp": "佛门圣地", "faction": "密教佛门", "realm": "传说", "tier": "supporting", "bio": "大日如来为密教至高佛陀，象征法界本体光明，与显教如来并立，是佛门高位存在。", "curated_relations": []},
    {"name": "楚云羽", "aliases": ["挪星移月"], "camp": "世家江湖", "faction": "江湖人榜", "realm": "人榜", "tier": "supporting", "bio": "人榜前二十高手，号挪星移月，曾与王载交手战成平局。", "curated_relations": []},
    {"name": "朱吾", "aliases": ["白泽妖王"], "camp": "太古彼岸", "faction": "妖族", "realm": "人仙", "tier": "supporting", "bio": "白泽妖王，昔年最强之妖，曾达人仙顶峰，后被少林祖师镇压。", "curated_relations": []},
    {"name": "东王公", "aliases": [], "camp": "太古彼岸", "faction": "天庭仙界", "realm": "传说", "tier": "supporting", "bio": "上古东王公，与西王母相对的男仙之首，掌东方仙真名录，是天庭仙界高位古神。", "curated_relations": []},
    {"name": "烛九阴", "aliases": [], "camp": "太古彼岸", "faction": "十二祖巫", "realm": "传说", "tier": "supporting", "bio": "十二祖巫之烛九阴，掌昼夜四时，睁眼为昼闭眼为夜，是巫族时间与幽冥相关的祖巫。", "curated_relations": []},
    {"name": "镜言菩萨", "aliases": ["镜言"], "camp": "魔门九幽", "faction": "欢喜一脉", "realm": "法身", "tier": "supporting", "bio": "欢喜一脉菩萨级人物，江湖传闻中常与霸王绝刀等并提。", "curated_relations": []},
    {"name": "邪欲菩萨", "aliases": [], "camp": "魔门九幽", "faction": "素女道", "realm": "未知", "tier": "supporting", "bio": "素女道高人，座下有天女行走江湖，与欢喜一脉往来密切。", "curated_relations": []},
    {"name": "华严", "aliases": ["华严神僧"], "camp": "佛门圣地", "faction": "普贤斋", "realm": "未知", "tier": "supporting", "bio": "普贤斋主持，人称华严神僧，笑口常开，曾接见往来的年轻俊杰。", "curated_relations": []},
    {"name": "转轮王", "aliases": [], "camp": "太古彼岸", "faction": "地府十殿", "realm": "传说", "tier": "supporting", "bio": "地府第十殿转轮王，专司亡魂投胎转世，决定六道去向，是轮回秩序的关键执行者。", "curated_relations": []},
    {"name": "恨天大帝", "aliases": [], "camp": "魔门九幽", "faction": "原始魔道", "realm": "传说", "tier": "supporting", "bio": "魔皇爪第三代主人，承原始魔道余绪，恨意深重名动一方。", "curated_relations": []},
    {"name": "钱千", "aliases": [], "camp": "世家江湖", "faction": "神都会武馆", "realm": "外景", "tier": "supporting", "bio": "神都会武馆高手，四十岁便达天人合一，曾当众向苏少侠邀战。", "curated_relations": []},
    {"name": "刑天", "aliases": [], "camp": "太古彼岸", "faction": "上古巫族", "realm": "传说", "tier": "supporting", "bio": "上古刑天与天帝争神，被断首后以乳为目以脐为口，操干戚而舞，是不屈战神象征。", "curated_relations": []},
    {"name": "不动明王", "aliases": [], "camp": "佛门圣地", "faction": "密教佛门", "realm": "传说", "tier": "supporting", "bio": "不动明王为佛门忿怒尊，以智慧火焚尽魔障，镇守道场，是佛门降魔体系中的高位明王。", "curated_relations": []},
    {"name": "毗卢遮那佛", "aliases": ["大日如来"], "camp": "佛门圣地", "faction": "华严佛门", "realm": "传说", "tier": "supporting", "bio": "毗卢遮那佛为华严教主，象征法身遍一切处，是佛门法身佛的最高代表之一。", "curated_relations": []},
    {"name": "相柳", "aliases": ["相繇"], "camp": "太古彼岸", "faction": "上古妖神", "realm": "传说", "tier": "supporting", "bio": "共工之臣相柳，九首蛇身，所到之处化为泽国，后被大禹诛杀，是上古著名凶神。", "curated_relations": []},
    {"name": "银角大王", "aliases": [], "camp": "诸天小世界", "faction": "西游平顶山", "realm": "未知", "tier": "supporting", "bio": "平顶山莲花洞银角大王，与兄金角大王同为老君童子下界，持玉净瓶等宝，参与擒拿唐僧。", "curated_relations": []},
    {"name": "大势至菩萨", "aliases": [], "camp": "佛门圣地", "faction": "西方极乐", "realm": "传说", "tier": "supporting", "bio": "西方三圣之一大势至菩萨，与阿弥陀佛、观音并立，以智慧光摄受众生，是佛门高位菩萨。", "curated_relations": []},
    {"name": "洗月真人", "aliases": ["洗月"], "camp": "道门昆仑", "faction": "道门", "realm": "法身", "tier": "supporting", "bio": "人间巅峰强者之一，与邪君鬼王如意僧等并列，属道门高人。", "curated_relations": []},
    {"name": "大妙相菩萨", "aliases": ["大妙相"], "camp": "佛门圣地", "faction": "弥勒一脉", "realm": "法身", "tier": "supporting", "bio": "弥勒座下侍者，与法华林菩萨一同降世，重修以迎本尊降临。", "curated_relations": []},
    {"name": "黄眉大王", "aliases": ["黄眉老佛"], "camp": "诸天小世界", "faction": "西游小雷音寺", "realm": "未知", "tier": "supporting", "bio": "弥勒座下童子黄眉大王，假扮佛祖设小雷音寺，以金铙困住悟空，是西游中极难缠的妖王。", "curated_relations": []},
    {"name": "阎罗王", "aliases": ["阎罗天子"], "camp": "太古彼岸", "faction": "地府十殿", "realm": "传说", "tier": "supporting", "bio": "地府阎罗王，十殿阎罗中最著名的一位，掌审判亡魂善恶，是阴司秩序的核心执行者。", "curated_relations": []},
    {"name": "鸿钧", "aliases": ["鸿钧道祖"], "camp": "太古彼岸", "faction": "道门源头", "realm": "传说", "tier": "supporting", "bio": "鸿钧道祖为道门至高源头，曾讲道紫霄，分宝诸圣，是仙道秩序与封神大势的幕后奠定者。", "curated_relations": []},
    {"name": "云飞扬", "aliases": ["云九爷"], "camp": "世家江湖", "faction": "云家", "realm": "未知", "tier": "supporting", "bio": "江湖人称云九爷，豪爽重义，暗中收拢地方势力为其效力。", "curated_relations": []},
    {"name": "王秉宁", "aliases": [], "camp": "世家江湖", "faction": "王氏", "realm": "未知", "tier": "supporting", "bio": "王氏前辈，白发持卦盘，曾与王思远等人共御外魔幻化之敌。", "curated_relations": []},
    {"name": "土行孙", "aliases": [], "camp": "诸天小世界", "faction": "封神西岐", "realm": "未知", "tier": "supporting", "bio": "惧留孙弟子土行孙，精通土遁，先为商军所用后归西岐，娶邓婵玉，是封神战中奇兵人物。", "curated_relations": []},
    {"name": "道行天尊", "aliases": [], "camp": "道门昆仑", "faction": "玉虚宫阐教", "realm": "传说", "tier": "supporting", "bio": "玉虚十二金仙之一道行天尊，韦护之师，封神战中坐镇阐教，参与破商军大阵。", "curated_relations": []},
    {"name": "雷震子", "aliases": [], "camp": "诸天小世界", "faction": "封神西岐", "realm": "未知", "tier": "supporting", "bio": "云中子弟子雷震子，生有风雷双翅，为文王义子，封神战中屡建奇功，是西岐空中战力。", "curated_relations": []},
    {"name": "清虚道德真君", "aliases": [], "camp": "道门昆仑", "faction": "玉虚宫阐教", "realm": "传说", "tier": "supporting", "bio": "玉虚十二金仙之一清虚道德真君，黄天化之师，封神战中遣徒下山并亲自参与关键战事。", "curated_relations": []},
    {"name": "羲和", "aliases": [], "camp": "太古彼岸", "faction": "上古日神", "realm": "传说", "tier": "supporting", "bio": "上古羲和为帝俊之妻，生十日并御日车，是太阳运行与上古天庭日神体系的核心女神。", "curated_relations": []},
    {"name": "白骨夫人", "aliases": ["白骨精"], "camp": "诸天小世界", "faction": "西游白虎岭", "realm": "未知", "tier": "supporting", "bio": "白虎岭白骨夫人，善变化之术，三戏唐僧欲食其肉，终被孙悟空识破击杀，是西游著名妖魔。", "curated_relations": []},
    {"name": "敖广", "aliases": ["东海龙王"], "camp": "太古彼岸", "faction": "四海龙族", "realm": "传说", "tier": "supporting", "bio": "东海龙王敖广，四海龙族之首，曾因悟空索取定海神针与天庭交涉，是龙族代表人物。", "curated_relations": []},
    {"name": "女魃", "aliases": ["旱魃"], "camp": "太古彼岸", "faction": "上古天女", "realm": "传说", "tier": "supporting", "bio": "黄帝之女女魃，又称旱魃，曾助黄帝破蚩尤风伯雨师，所到之处大旱，是上古灾异女神。", "curated_relations": []},
    {"name": "九璃", "aliases": [], "camp": "世家江湖", "faction": "江湖散人", "realm": "未知", "tier": "minor", "bio": "出身寒微却偶得神兵的江湖人物，因气息与来历遭人当面指摘。", "curated_relations": []},
    {"name": "皇甫菲", "aliases": [], "camp": "世家江湖", "faction": "聚神庄", "realm": "未知", "tier": "minor", "bio": "聚神庄小姐，曾被安排与月之乡联姻，牵动庄中传承之争。", "curated_relations": []},
    {"name": "叶三", "aliases": [], "camp": "世家江湖", "faction": "江湖散修", "realm": "未知", "tier": "minor", "bio": "江湖年轻高手，曾击败同龄对手，令对方多年无颜归乡。", "curated_relations": []},
    {"name": "真妙", "aliases": [], "camp": "佛门圣地", "faction": "少林", "realm": "蓄气", "tier": "minor", "bio": "少林真字辈弟子，与真常真本同辈，曾参与寺内年轻一代比试。", "curated_relations": []},
    {"name": "陈钊", "aliases": [], "camp": "诸天小世界", "faction": "极北宗门", "realm": "外景", "tier": "minor", "bio": "极北之地奇才，未满三十便晋升宗师，行事沉稳寡言。", "curated_relations": []},
    {"name": "陈王", "aliases": [], "camp": "诸天小世界", "faction": "陈国", "realm": "未知", "tier": "minor", "bio": "一方诸侯君主，曾召见竹林讲学者，令门客震动不已。", "curated_relations": []},
    {"name": "婴宁", "aliases": [], "camp": "诸天小世界", "faction": "百花夫人一脉", "realm": "未知", "tier": "minor", "bio": "百花夫人之女，性情天真烂漫，随母现身于聊斋相关世界。", "curated_relations": []},
    {"name": "白七姑", "aliases": [], "camp": "世家江湖", "faction": "白家", "realm": "未知", "tier": "minor", "bio": "白家出身的女子，与米家常有联姻，性情直爽不让须眉。", "curated_relations": []},
    {"name": "云月", "aliases": [], "camp": "诸天小世界", "faction": "夜帝一脉", "realm": "未知", "tier": "minor", "bio": "甜美少女，与多名姐妹同处一处，常卷入彼此算计之中。", "curated_relations": []},
    {"name": "戒杀", "aliases": [], "camp": "世家江湖", "faction": "江湖散修", "realm": "未知", "tier": "minor", "bio": "孟奇曾专程寻访的人物，与天命道人一线牵连，身份隐秘。", "curated_relations": []},
    {"name": "金安成", "aliases": [], "camp": "诸天小世界", "faction": "天定城", "realm": "未知", "tier": "minor", "bio": "天定城中人物，与段明诚失踪案有所牵连，常出入天香楼。", "curated_relations": []},
    {"name": "公子羽", "aliases": [], "camp": "诸天小世界", "faction": "江湖访客", "realm": "未知", "tier": "minor", "bio": "曾递上拜帖求见的人物，在李聃相关风波前后现身。", "curated_relations": []},
    {"name": "唐明月", "aliases": ["唐九小姐"], "camp": "世家江湖", "faction": "邑城唐家", "realm": "未知", "tier": "minor", "bio": "邑城唐家九小姐，曾以唐氏身份拜见孟奇，卷入家主之争。", "curated_relations": []},
    {"name": "李重康", "aliases": [], "camp": "大晋大周", "faction": "江湖人士", "realm": "未知", "tier": "minor", "bio": "曾多次欲向朝廷自首却又止步的人物，被孟奇看破隐秘。", "curated_relations": []},
    {"name": "姚星流", "aliases": [], "camp": "世家江湖", "faction": "姚家", "realm": "开窍", "tier": "minor", "bio": "姚家少年剑修，十七岁已开四窍，剑道天赋名动一方。", "curated_relations": []},
    {"name": "秦霜莲", "aliases": [], "camp": "诸天小世界", "faction": "天师府相关", "realm": "未知", "tier": "minor", "bio": "与史天高同行的修行者，曾入天师府大殿，行事谨慎。", "curated_relations": []},
    {"name": "高乾元", "aliases": ["九指蓝血"], "camp": "诸天小世界", "faction": "无相剑蛊一脉", "realm": "未知", "tier": "minor", "bio": "九指蓝血高手，与无相剑蛊一脉气息相关，行事狠辣果决。", "curated_relations": []},
    {"name": "唐忍", "aliases": [], "camp": "世家江湖", "faction": "邑城唐家", "realm": "开窍", "tier": "minor", "bio": "邑城唐家长老，曾是族中最有望踏入半步外景的高手。", "curated_relations": []},
    {"name": "段明诚", "aliases": [], "camp": "诸天小世界", "faction": "天定城段家", "realm": "未知", "tier": "minor", "bio": "段向非之子，于天定城失踪，成为首个轮回任务追查核心。", "curated_relations": []},
    {"name": "宋炳德", "aliases": [], "camp": "世家江湖", "faction": "南荒散修", "realm": "外景", "tier": "minor", "bio": "流落南荒的外景高手，自称背井离乡多年，终得外景修为。", "curated_relations": []},
    {"name": "殷飞龙", "aliases": [], "camp": "诸天小世界", "faction": "天道盟", "realm": "未知", "tier": "minor", "bio": "天道盟巡查使者，曾赴宴并要求岛主配合追查线索。", "curated_relations": []},
    {"name": "纪陶", "aliases": [], "camp": "大晋大周", "faction": "反晋势力", "realm": "开窍", "tier": "minor", "bio": "参与针对赵恒的截杀布置，拳劲带有青电，行事狠厉。", "curated_relations": []},
    {"name": "吴钜", "aliases": [], "camp": "诸天小世界", "faction": "星辰试炼同伴", "realm": "未知", "tier": "minor", "bio": "圆脸小胖子，能感应天上星辰，在同伴试炼中表现突出。", "curated_relations": []},
    {"name": "蒋盛洪", "aliases": [], "camp": "大晋大周", "faction": "军中亲兵", "realm": "未知", "tier": "minor", "bio": "军中亲兵统领，信重本地副将，与三教九流多有往来。", "curated_relations": []},
    {"name": "崔锦绣", "aliases": [], "camp": "诸天小世界", "faction": "天定城崔家", "realm": "未知", "tier": "minor", "bio": "天定城中女剑手，曾迎接心瑜夫妇，并与真定切磋刀剑。", "curated_relations": []},
    {"name": "十心上人", "aliases": ["十心"], "camp": "世家江湖", "faction": "鱼海江湖", "realm": "未知", "tier": "minor", "bio": "活跃于鱼海一带的江湖上人，当地号称小江东，与其相关情节展开。", "curated_relations": []},
    {"name": "尤还多", "aliases": ["立地阎罗"], "camp": "世家江湖", "faction": "赫连山七十二匪", "realm": "开窍", "tier": "minor", "bio": "赫连山七十二匪之首，绰号立地阎罗，开窍有成的凶悍匪首。", "curated_relations": []},
    {"name": "灵感大王", "aliases": [], "camp": "诸天小世界", "faction": "西游通天河", "realm": "未知", "tier": "minor", "bio": "通天河灵感大王，本是观音莲花池金鱼，下界兴风作浪，强索童男童女，后被观音收回。", "curated_relations": []},
    {"name": "顾横", "aliases": [], "camp": "道门昆仑", "faction": "道门同门", "realm": "未知", "tier": "minor", "bio": "道门弟子，修炼广成图录，与主修道德天鉴的杨兮之同门。", "curated_relations": []},
    {"name": "真德", "aliases": [], "camp": "佛门圣地", "faction": "少林", "realm": "蓄气", "tier": "minor", "bio": "少林弟子，法号真德，由杂役安排转入武僧院修行。", "curated_relations": []},
    {"name": "赵柏", "aliases": [], "camp": "诸天小世界", "faction": "博乐君府", "realm": "未知", "tier": "minor", "bio": "博乐君府上门客，面黄无须，热心引荐经历相仿的好友。", "curated_relations": []},
    {"name": "孙越秀", "aliases": [], "camp": "世家江湖", "faction": "碧月剑派", "realm": "未知", "tier": "minor", "bio": "碧月剑派女弟子，负伤求援并请人清除血迹，事后许诺厚报。", "curated_relations": []},
    {"name": "胡斗", "aliases": [], "camp": "大晋大周", "faction": "魏王府", "realm": "未知", "tier": "minor", "bio": "魏王赵恒身边宦官，随主微服出行，深谙宫廷城府与进退。", "curated_relations": []},
    {"name": "杜青青", "aliases": [], "camp": "诸天小世界", "faction": "兰若寺副本", "realm": "未知", "tier": "minor", "bio": "南宫冲未婚妻，随其赴兰若寺一带斩妖，卷入佛门古刹相关事件。", "curated_relations": []},
    {"name": "孔昭", "aliases": [], "camp": "诸天小世界", "faction": "洛邑守藏室副本", "realm": "未知", "tier": "minor", "bio": "鲁地士人，慕名前往洛邑守藏室，求教周礼与道德之学。", "curated_relations": []},
    {"name": "张宗宪", "aliases": [], "camp": "世家江湖", "faction": "天定城张家", "realm": "未知", "tier": "minor", "bio": "携妻李心瑜出行遇险，得少林僧人搭救，后与天定城线索相连。", "curated_relations": []},
    {"name": "周永", "aliases": [], "camp": "魔门九幽", "faction": "尹冷辉所属教门", "realm": "未知", "tier": "minor", "bio": "一方教主，与尹冷辉同行，卷入巫蛊与魔道争斗的漩涡。", "curated_relations": []},
    {"name": "崔浩", "aliases": [], "camp": "世家江湖", "faction": "东市世家少年", "realm": "未知", "tier": "minor", "bio": "东市游荡的世家少年，与狐朋狗友同行，初入江湖见闻浅薄。", "curated_relations": []},
    {"name": "真量", "aliases": [], "camp": "佛门圣地", "faction": "少林", "realm": "蓄气", "tier": "minor", "bio": "少林武僧，蓄气小成，好借对练之名欺凌与己有隙的同门。", "curated_relations": []},
    {"name": "武王", "aliases": [], "camp": "诸天小世界", "faction": "封神周室", "realm": "未知", "tier": "minor", "bio": "周室之主，伐纣吊民，其功业与封神敕封神灵密切相关。", "curated_relations": []},
    {"name": "季兴", "aliases": [], "camp": "世家江湖", "faction": "海外岛屿", "realm": "未知", "tier": "minor", "bio": "乘楼船返回出生之地，前呼后拥，途中忆及授业恩师。", "curated_relations": []},
    {"name": "陈文登", "aliases": [], "camp": "世家江湖", "faction": "江湖护卫", "realm": "未知", "tier": "minor", "bio": "精于护卫布置的江湖人士，曾整编护卫队并多方收集情报。", "curated_relations": []},
    {"name": "真本", "aliases": [], "camp": "佛门圣地", "faction": "少林", "realm": "未知", "tier": "minor", "bio": "少林真字辈弟子，与真常、真妙同辈，被视为寺中后起之秀。", "curated_relations": []},
    {"name": "圆蒙", "aliases": ["圆蒙大师"], "camp": "佛门圣地", "faction": "长华寺", "realm": "未知", "tier": "minor", "bio": "长华寺方丈，曾赠护身符予香客，后与寺中隐秘及圆寂之事相关。", "curated_relations": []},
    {"name": "秦卿", "aliases": [], "camp": "诸天小世界", "faction": "九乡副本", "realm": "未知", "tier": "minor", "bio": "九乡事件中被禁锢的女子化名，因天之乡主人倾心而牵动局势。", "curated_relations": []},
    {"name": "李心瑜", "aliases": [], "camp": "世家江湖", "faction": "天定城张家", "realm": "未知", "tier": "minor", "bio": "张宗宪之妻，与夫君一同遇险获救，事后恭谨致谢并询问法号。", "curated_relations": []},
    {"name": "玄空", "aliases": [], "camp": "佛门圣地", "faction": "少林", "realm": "未知", "tier": "minor", "bio": "少林僧人，常被师弟以小事相扰，于寺中戒律与人情间周旋。", "curated_relations": []},
    {"name": "念雪", "aliases": [], "camp": "世家江湖", "faction": "风月场所", "realm": "未知", "tier": "minor", "bio": "风月场所四姐妹之一，与念风等一同迎客，属市井江湖人物。", "curated_relations": []},
    {"name": "田广", "aliases": [], "camp": "诸天小世界", "faction": "司寇田横府", "realm": "未知", "tier": "minor", "bio": "司寇田横长子，对朝中任命极为不满，主张尽早铲除政敌。", "curated_relations": []},
    {"name": "钟维", "aliases": [], "camp": "世家江湖", "faction": "钟家", "realm": "未知", "tier": "minor", "bio": "钟太平之子，自认学医无天赋，在严父面前仍小声辩解。", "curated_relations": []},
    {"name": "蔡杨", "aliases": [], "camp": "世家江湖", "faction": "江湖故人", "realm": "未知", "tier": "minor", "bio": "孟奇早年相识之人，多年后重逢，旧日心思已淡如过眼云烟。", "curated_relations": []},
    {"name": "李蒹葭", "aliases": ["蒹葭"], "camp": "诸天小世界", "faction": "李氏", "realm": "未知", "tier": "minor", "bio": "少女李蒹葭，曾为李聃取名，出现在相关奇遇场景之中。", "curated_relations": []},
    {"name": "陈潇", "aliases": [], "camp": "世家江湖", "faction": "风云庄", "realm": "未知", "tier": "minor", "bio": "风云庄女弟子，途中遇沙暴，提议入破庙暂避，同行者应允。", "curated_relations": []},
    {"name": "玄藏", "aliases": [], "camp": "佛门圣地", "faction": "少林", "realm": "未知", "tier": "minor", "bio": "少林僧人，手持戒尺神情严肃，曾当面询问寺中往来之事。", "curated_relations": []},
    {"name": "张元礼", "aliases": [], "camp": "世家江湖", "faction": "陇南张氏", "realm": "未知", "tier": "minor", "bio": "陇南张氏嫡子，家学渊源，曾率同伴在狭窄之地围攻强敌。", "curated_relations": []},
    {"name": "吴成", "aliases": [], "camp": "魔门九幽", "faction": "雪神宫余孽", "realm": "未知", "tier": "minor", "bio": "雪神宫余孽，以北货铺东家身份潜伏，深居简出暗中行事。", "curated_relations": []},
    {"name": "法证", "aliases": [], "camp": "佛门圣地", "faction": "万年庙", "realm": "未知", "tier": "minor", "bio": "万年庙挂单僧人，擅长超度法事，受岛上主人延请查验异状。", "curated_relations": []},
    {"name": "伍修贤", "aliases": [], "camp": "诸天小世界", "faction": "六道轮回", "realm": "开窍", "tier": "minor", "bio": "中州小派嫡传，欲考武进士为捕头，后入轮回并已开眼窍。", "curated_relations": []},
    {"name": "明通", "aliases": [], "camp": "佛门圣地", "faction": "水月庵", "realm": "未知", "tier": "minor", "bio": "水月庵僧人，活在前任庵主阴影中，自信不足而武道难进。", "curated_relations": []},
    {"name": "田简", "aliases": [], "camp": "诸天小世界", "faction": "司寇田横府", "realm": "未知", "tier": "minor", "bio": "司寇田横亲信家仆，奉命赴城西竹林探察，街头颇受敬畏。", "curated_relations": []},
    {"name": "郭喜", "aliases": [], "camp": "诸天小世界", "faction": "轮回副本", "realm": "未知", "tier": "minor", "bio": "某次轮回中孟奇所据肉身原主，胆小却常夸口，后被单独留下。", "curated_relations": []},
    {"name": "文伯", "aliases": [], "camp": "世家江湖", "faction": "江湖随从", "realm": "未知", "tier": "minor", "bio": "随行老者，劝同行少女尽客人之道，行事谨慎不愿多言。", "curated_relations": []},
    {"name": "玄痴", "aliases": [], "camp": "佛门圣地", "faction": "少林", "realm": "未知", "tier": "minor", "bio": "少林黄衣僧人，与玄苦同辈，对晚辈弟子的反应并不意外。", "curated_relations": []},
    {"name": "文成", "aliases": [], "camp": "大晋大周", "faction": "军中", "realm": "未知", "tier": "minor", "bio": "军中副将，与同僚纪陶不睦，常借公事之便故意刁难对方。", "curated_relations": []},
    {"name": "苏子华", "aliases": [], "camp": "世家江湖", "faction": "苏家", "realm": "未知", "tier": "minor", "bio": "苏离庶出长子，生母为陪嫁丫鬟，性情柔和寡言，身有隐患。", "curated_relations": []},
    {"name": "王晋", "aliases": ["王大侠"], "camp": "诸天小世界", "faction": "六道轮回", "realm": "开窍", "tier": "minor", "bio": "早期轮回者，开眼窍高手，在首个轮回任务中遭追杀身亡。", "curated_relations": []},
    {"name": "曹飞月", "aliases": [], "camp": "世家江湖", "faction": "曹家", "realm": "外景", "tier": "minor", "bio": "曹家嫡系宗师，曾负责看守地仙湖，知晓族中隐秘往来。", "curated_relations": []},
    {"name": "沙六", "aliases": ["沙六小姐"], "camp": "世家江湖", "faction": "江湖民女", "realm": "未知", "tier": "minor", "bio": "江湖弱女子，曾遭恶徒欺凌，危难中仍欲以死保全名节。", "curated_relations": []},
    {"name": "于子恒", "aliases": ["子恒"], "camp": "世家江湖", "faction": "金光洞", "realm": "外景", "tier": "minor", "bio": "金光洞绝顶高手，常捧剑侍立议事之所，似神游却保持警觉。", "curated_relations": []},
    {"name": "玉兔", "aliases": [], "camp": "太古彼岸", "faction": "月宫", "realm": "未知", "tier": "minor", "bio": "月宫玉兔，伴随嫦娥居于广寒，负责捣药，是天庭月府传说中的灵兽与侍从。", "curated_relations": []},
    {"name": "牛头", "aliases": [], "camp": "太古彼岸", "faction": "地府阴司", "realm": "未知", "tier": "minor", "bio": "地府牛头，与马面同为阴司差役，负责押解、看守地狱门户，是地府最常见的鬼卒形象。", "curated_relations": []},
    {"name": "阮伯高", "aliases": [], "camp": "世家江湖", "faction": "琅琊阮家", "realm": "外景", "tier": "minor", "bio": "琅琊阮家留守宗师，危急时欲动用家族底牌与雪山派相关后手。", "curated_relations": []},
    {"name": "玄恩", "aliases": ["玄恩师兄"], "camp": "佛门圣地", "faction": "少林杂役院", "realm": "未知", "tier": "minor", "bio": "少林杂役院师兄，负责管束新进沙弥，曾接引孟奇等人入寺修行。", "curated_relations": []},
    {"name": "高翠兰", "aliases": [], "camp": "诸天小世界", "faction": "西游副本", "realm": "未知", "tier": "minor", "bio": "西游相关事件中的女子，被顺手灭口以伪造凶手、误导追查。", "curated_relations": []},
    {"name": "黑无常", "aliases": ["范无救"], "camp": "太古彼岸", "faction": "地府阴司", "realm": "未知", "tier": "minor", "bio": "地府黑无常，与白无常搭档勾魂索魄，押解亡魂入阴司，是民间与地府最常见的鬼使。", "curated_relations": []},
    {"name": "马面", "aliases": [], "camp": "太古彼岸", "faction": "地府阴司", "realm": "未知", "tier": "minor", "bio": "地府马面，与牛头搭档执役，押送亡魂、维持阴司秩序，是地府鬼卒中的标志人物。", "curated_relations": []},
    {"name": "千里眼", "aliases": [], "camp": "太古彼岸", "faction": "天庭", "realm": "未知", "tier": "minor", "bio": "天庭千里眼，目力极远，常与顺风耳一并监察下界动静，是天庭耳目神将。", "curated_relations": []},
    {"name": "心禅", "aliases": [], "camp": "佛门圣地", "faction": "佛寺", "realm": "未知", "tier": "minor", "bio": "白眉老僧，与心寂同辈，主张保全寺中香火，行事沉稳。", "curated_relations": []},
    {"name": "萧梁", "aliases": ["大师兄萧梁"], "camp": "世家江湖", "faction": "江湖宗门", "realm": "未知", "tier": "minor", "bio": "某派大师兄，与掌门嫡子黄华枫同门，曾因门中纠纷与苏孟等人对质。", "curated_relations": []},
    {"name": "白无常", "aliases": ["谢必安"], "camp": "太古彼岸", "faction": "地府阴司", "realm": "未知", "tier": "minor", "bio": "地府白无常，与黑无常一并执行勾魂，负责接引亡魂上路，是阴司鬼使中的代表。", "curated_relations": []},
    {"name": "吕火", "aliases": [], "camp": "世家江湖", "faction": "江湖世家", "realm": "未知", "tier": "minor", "bio": "江湖少年，正值憧憬侠义之年，随长辈行走时对江湖旧事不以为意。", "curated_relations": []},
    {"name": "陈宇", "aliases": [], "camp": "诸天小世界", "faction": "苏格兰场", "realm": "未知", "tier": "minor", "bio": "顾良警察学校同窗，后入苏格兰场见习，与顾良再度重逢叙旧。", "curated_relations": []},
    {"name": "熊城主", "aliases": [], "camp": "世家江湖", "faction": "地方城池", "realm": "未知", "tier": "minor", "bio": "一方城主，见闻广博，曾因惊天动地之名而恍然，亦为局势突变所惊。", "curated_relations": []},
    {"name": "叶玉颜", "aliases": [], "camp": "世家江湖", "faction": "画眉山庄", "realm": "未知", "tier": "minor", "bio": "画眉山庄庄主陆之平之妻，陆之平常于坟前追忆，情深不忘。", "curated_relations": []},
    {"name": "林怡", "aliases": [], "camp": "世家江湖", "faction": "大慧剑门", "realm": "未知", "tier": "minor", "bio": "大慧剑门中人，曾率弟子拜见苏先生，对蕴含时光奥妙的剑法心生震动。", "curated_relations": []},
    {"name": "方邱", "aliases": [], "camp": "世家江湖", "faction": "洗剑阁", "realm": "未知", "tier": "minor", "bio": "洗剑阁弟子，曾与同门姜蓝同行，惊叹对手剑法并辨认古旧留字。", "curated_relations": []},
    {"name": "顺风耳", "aliases": [], "camp": "太古彼岸", "faction": "天庭", "realm": "未知", "tier": "minor", "bio": "天庭顺风耳，耳听极远，与千里眼配合探查三界异动，是天庭监察体系中的神将。", "curated_relations": []},
    {"name": "余元", "aliases": [], "camp": "诸天小世界", "faction": "封神截教", "realm": "未知", "tier": "minor", "bio": "截教余元，善炼奇宝与旁门法术，封神战中下山助商，是截教外门战力之一。", "curated_relations": []},
    {"name": "龙女", "aliases": [], "camp": "佛门圣地", "faction": "南海普陀", "realm": "未知", "tier": "minor", "bio": "观音座下龙女，常与善财童子一并侍奉左右，是南海普陀佛门眷属中的常见人物。", "curated_relations": []},
    {"name": "柯长乐", "aliases": [], "camp": "世家江湖", "faction": "柯家", "realm": "未知", "tier": "minor", "bio": "柯家子弟，比试失利后谨慎前行，力求挽回家族颜面。", "curated_relations": []},
    {"name": "唐九", "aliases": ["唐九小姐"], "camp": "世家江湖", "faction": "唐家", "realm": "未知", "tier": "minor", "bio": "唐家小姐，幼年家变后与兄长唐二公子相依，曾与孟奇偶遇见礼。", "curated_relations": []},
    {"name": "神魔乱舞", "aliases": [], "camp": "诸天小世界", "faction": "神话论坛", "realm": "未知", "tier": "minor", "bio": "神话论坛中的活跃用户，佩有诸多勋章，曾发帖议论苍天宗相关隐秘。", "curated_relations": []},
    {"name": "姑射山人", "aliases": [], "camp": "诸天小世界", "faction": "神话论坛", "realm": "未知", "tier": "minor", "bio": "论坛管理者，熟悉古旧文字，曾应何暮之请协助辨认古老字形。", "curated_relations": []},
    {"name": "曹斐", "aliases": [], "camp": "世家江湖", "faction": "曹家", "realm": "外景", "tier": "minor", "bio": "曹家绝顶高手，被禁于炼兵重地，由族中子弟看守。", "curated_relations": []},
    {"name": "徐进", "aliases": ["征西将军"], "camp": "大晋大周", "faction": "征西军", "realm": "未知", "tier": "minor", "bio": "征西将军，曾亲至探问谈判底线，与地方神捕各有算计。", "curated_relations": []},
    {"name": "曲甜荷", "aliases": [], "camp": "世家江湖", "faction": "武馆", "realm": "未知", "tier": "minor", "bio": "武馆女弟子，性情爽朗，曾与苏先生笑谈馆中比试胜负之事。", "curated_relations": []},
    {"name": "顾苏同", "aliases": [], "camp": "诸天小世界", "faction": "顾家", "realm": "未知", "tier": "minor", "bio": "顾家长子，年幼聪慧好问，常依偎在母亲身边打听家中琐事。", "curated_relations": []},
    {"name": "鹤童", "aliases": [], "camp": "诸天小世界", "faction": "白蛇仙府", "realm": "未知", "tier": "minor", "bio": "南极仙翁座下鹤童，白蛇故事中常随仙翁下界，参与赐药、点化与调解仙凡因果。", "curated_relations": []},
    {"name": "雷公", "aliases": [], "camp": "太古彼岸", "faction": "天庭雷部", "realm": "未知", "tier": "minor", "bio": "天庭雷部雷公，掌行雷刑罚，与电母配合行云布雨，是天庭气象与刑律体系中的神祇。", "curated_relations": []},
    {"name": "守劫", "aliases": [], "camp": "道门昆仑", "faction": "玄天宗", "realm": "法身", "tier": "minor", "bio": "玄天宗太上长老，现身玉皇山一带，受晚辈以师叔祖之礼参拜。", "curated_relations": []},
    {"name": "日光菩萨", "aliases": [], "camp": "佛门圣地", "faction": "药师佛土", "realm": "传说", "tier": "minor", "bio": "药师佛座下日光菩萨，与月光菩萨并侍左右，掌光明破暗，是东方净土的重要菩萨。", "curated_relations": []},
]

CURATED_REALM_TECHNIQUES = {
    "孟奇": {
        "xuqi_kaiqiao": {"cuipo": ["燃木刀法", "阿难破戒刀法"], "huti": ["金钟罩"], "qingling": ["如影随形腿"], "tiaoxi": ["少林易筋调息"]},
        "waijing": {"cuipo": ["阿难破戒刀法", "紫雷七击", "天外飞仙"], "huti": ["金钟罩", "八九玄功"], "qingling": ["咫尺天涯"], "tiaoxi": ["八九玄功·自愈"]},
        "fashen": {"cuipo": ["阿难破戒刀法", "如来神掌", "霸王绝刀"], "huti": ["八九玄功", "丈六金身"], "qingling": ["筋斗云意"], "tiaoxi": ["法身滴血重生"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["诸果之因", "无极印", "元始一印"], "huti": ["混沌青莲"], "qingling": ["时光长河步"], "tiaoxi": ["一元复始"]},
    },
    "江芷微": {
        "xuqi_kaiqiao": {"cuipo": ["浣花剑法", "太上剑经"], "huti": ["守中剑幕"], "qingling": ["剑影轻身"], "tiaoxi": ["剑心息气"]},
        "waijing": {"cuipo": ["太上剑经", "截天七剑"], "huti": ["无垢剑幕"], "qingling": ["掠影御风"], "tiaoxi": ["澄明剑心"]},
        "fashen": {"cuipo": ["截天七剑", "长生剑"], "huti": ["虚空剑域"], "qingling": ["一剑渡虚"], "tiaoxi": ["剑意涤伤"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["截天七剑·极致", "太上忘情剑"], "huti": ["万剑护道"], "qingling": ["剑光遁空"], "tiaoxi": ["剑道不朽"]},
    },
    "顾小桑": {
        "xuqi_kaiqiao": {"cuipo": ["无生剑法", "罗教幻刃"], "huti": ["白莲幻雾"], "qingling": ["轻烟踏莲"], "tiaoxi": ["无生调息"]},
        "waijing": {"cuipo": ["无生剑法", "真空大手印", "天魔音"], "huti": ["真空虚影"], "qingling": ["莲华瞬身"], "tiaoxi": ["白莲回春"]},
        "fashen": {"cuipo": ["真空大手印", "无生大道"], "huti": ["真空不染身"], "qingling": ["无影踏空"], "tiaoxi": ["太古莲台愈伤"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["金皇大道", "真空家乡"], "huti": ["彼岸莲华障"], "qingling": ["一念归墟"], "tiaoxi": ["莲华不灭"]},
    },
    "齐正言": {
        "xuqi_kaiqiao": {"cuipo": ["浑天宝鉴·白云烟", "太极剑"], "huti": ["玫霞荡"], "qingling": ["寒梅步"], "tiaoxi": ["浣花心法"]},
        "waijing": {"cuipo": ["浑天宝鉴·土昆仑", "太极剑意"], "huti": ["浑天护体罡"], "qingling": ["踏雪无痕"], "tiaoxi": ["太极归元"]},
        "fashen": {"cuipo": ["浑天宝鉴·金晨曦", "血苍穹"], "huti": ["浑天魔铠"], "qingling": ["冷影遁空"], "tiaoxi": ["玄阴自愈"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["浑天宝鉴·圆满"], "huti": ["玄穹护道"], "qingling": ["虚空步"], "tiaoxi": ["本源复原"]},
    },
    "阮玉书": {
        "xuqi_kaiqiao": {"cuipo": ["琅琊琴艺", "天魔琴音"], "huti": ["清音障壁"], "qingling": ["凌波微步"], "tiaoxi": ["静心曲"]},
        "waijing": {"cuipo": ["凤凰神音", "天魔琴"], "huti": ["水月琴幕"], "qingling": ["鹤唳身法"], "tiaoxi": ["素女清音"]},
        "fashen": {"cuipo": ["凤凰神音", "广寒仙乐"], "huti": ["清辉仙障"], "qingling": ["广寒踏月"], "tiaoxi": ["瑶台仙露"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["广寒仙乐·绝响", "音律大道"], "huti": ["大道清音"], "qingling": ["月影横空"], "tiaoxi": ["仙乐复元"]},
    },
    "赵恒": {
        "xuqi_kaiqiao": {"cuipo": ["神都皇族剑法", "天子剑法·初式"], "huti": ["龙气护体"], "qingling": ["御风步"], "tiaoxi": ["皇道吐纳"]},
        "waijing": {"cuipo": ["天子剑法", "皇道龙拳"], "huti": ["帝王威仪"], "qingling": ["九五腾云"], "tiaoxi": ["气运调息"]},
        "fashen": {"cuipo": ["天子剑法", "皇极大道"], "huti": ["天子法身"], "qingling": ["御空巡天"], "tiaoxi": ["国运愈体"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["天子之道", "人皇气象"], "huti": ["万民护道"], "qingling": ["九州一步"], "tiaoxi": ["气运长存"]},
    },
    "张远山": {
        "xuqi_kaiqiao": {"cuipo": ["纯阳剑法", "纯阳无极功"], "huti": ["纯阳护体"], "qingling": ["梯云步"], "tiaoxi": ["纯阳导引"]},
        "waijing": {"cuipo": ["纯阳无极功", "纯阳剑阵"], "huti": ["两仪护身"], "qingling": ["云鹤步"], "tiaoxi": ["太极回气"]},
        "fashen": {"cuipo": ["纯阳剑道", "纯阳无极功·大成"], "huti": ["纯阳金身"], "qingling": ["御虚乘风"], "tiaoxi": ["元气归元"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["纯阳仙道"], "huti": ["太上清辉"], "qingling": ["逍遥游"], "tiaoxi": ["纯阳复始"]},
    },
    "高览": {
        "xuqi_kaiqiao": {"cuipo": ["北周军中刀法"], "huti": ["铁血战甲"], "qingling": ["行军轻身"], "tiaoxi": ["战阵调息"]},
        "waijing": {"cuipo": ["杀伐武道", "千军破阵"], "huti": ["军煞护体"], "qingling": ["疾风冲阵"], "tiaoxi": ["百战回气"]},
        "fashen": {"cuipo": ["杀伐法身", "军道绝学"], "huti": ["兵煞不侵"], "qingling": ["铁骑踏虚"], "tiaoxi": ["战意重塑"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["人皇镇世印"], "huti": ["人道长河护体"], "qingling": ["山河一步"], "tiaoxi": ["九州生机"]},
    },
    "韩广": {
        "xuqi_kaiqiao": {"cuipo": ["韩氏家传武学"], "huti": ["魔元护体"], "qingling": ["幽影步"], "tiaoxi": ["魔门吐纳"]},
        "waijing": {"cuipo": ["魔师宫绝学", "权谋杀局"], "huti": ["天魔护身"], "qingling": ["鬼魅遁法"], "tiaoxi": ["暗魔调息"]},
        "fashen": {"cuipo": ["魔主法身绝学"], "huti": ["魔域屏障"], "qingling": ["无影魔遁"], "tiaoxi": ["九幽回元"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["灭天魔道"], "huti": ["万魔不灭"], "qingling": ["魔光横渡"], "tiaoxi": ["真魔复生"]},
    },
    "王思远": {
        "xuqi_kaiqiao": {"cuipo": ["江东王氏家学"], "huti": ["星棋护身"], "qingling": ["从容步法"], "tiaoxi": ["静算调息"]},
        "waijing": {"cuipo": ["天机算术", "阵法推演"], "huti": ["奇门护障"], "qingling": ["移星换斗"], "tiaoxi": ["清心养神"]},
        "fashen": {"cuipo": ["天机算尽", "江东王氏法身"], "huti": ["八卦镇盘"], "qingling": ["瞬移算位"], "tiaoxi": ["天机续命"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["天机大道"], "huti": ["因果迷障"], "qingling": ["乾坤一瞬"], "tiaoxi": ["大道推演"]},
    },
    "陆大先生": {
        "xuqi_kaiqiao": {"cuipo": ["纯阳剑法"], "huti": ["纯阳真气"], "qingling": ["鹤行步"], "tiaoxi": ["纯阳息气"]},
        "waijing": {"cuipo": ["纯阳无极功", "陆地剑气"], "huti": ["纯阳护罩"], "qingling": ["青云步"], "tiaoxi": ["道门调息"]},
        "fashen": {"cuipo": ["纯阳剑道", "纯阳无极功"], "huti": ["无极护体"], "qingling": ["乘云御风"], "tiaoxi": ["太清回元"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["纯阳仙道"], "huti": ["清虚护道"], "qingling": ["一步仙途"], "tiaoxi": ["仙元复始"]},
    },
    "苏无名": {
        "xuqi_kaiqiao": {"cuipo": ["浣花剑法", "太上剑经"], "huti": ["剑心护体"], "qingling": ["流云步"], "tiaoxi": ["剑息归元"]},
        "waijing": {"cuipo": ["太上剑经", "截天七剑"], "huti": ["太上剑幕"], "qingling": ["掠风剑遁"], "tiaoxi": ["澄明调息"]},
        "fashen": {"cuipo": ["截天七剑", "太上剑道"], "huti": ["剑道法域"], "qingling": ["无痕剑步"], "tiaoxi": ["剑意愈体"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["截天七剑·通神"], "huti": ["无上剑障"], "qingling": ["一剑破空"], "tiaoxi": ["剑心不灭"]},
    },
    "冲和": {
        "xuqi_kaiqiao": {"cuipo": ["纯阳剑法"], "huti": ["纯阳护体"], "qingling": ["云鹤步"], "tiaoxi": ["纯阳吐纳"]},
        "waijing": {"cuipo": ["纯阳无极功", "纯阳剑法"], "huti": ["两仪剑幕"], "qingling": ["道风步"], "tiaoxi": ["清虚回气"]},
        "fashen": {"cuipo": ["纯阳剑道", "纯阳无极功"], "huti": ["纯阳法身障"], "qingling": ["御剑万里"], "tiaoxi": ["道元归宗"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["纯阳仙道"], "huti": ["太极护道"], "qingling": ["虚空踏风"], "tiaoxi": ["纯阳不灭"]},
    },
    "古尔多": {
        "xuqi_kaiqiao": {"cuipo": ["草原刀术"], "huti": ["狼皮铁身"], "qingling": ["逐日步"], "tiaoxi": ["狂血调息"]},
        "waijing": {"cuipo": ["草原杀伐武学"], "huti": ["苍狼罡气"], "qingling": ["长风奔袭"], "tiaoxi": ["蛮血回春"]},
        "fashen": {"cuipo": ["草原武道法身"], "huti": ["金帐护体"], "qingling": ["天狼踏空"], "tiaoxi": ["巨灵愈伤"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["长生天杀伐印"], "huti": ["苍穹战体"], "qingling": ["草原风雷"], "tiaoxi": ["不灭战血"]},
    },
    "魔佛": {
        "xuqi_kaiqiao": {"cuipo": ["阿难破戒刀法·本源"], "huti": ["佛魔护体"], "qingling": ["魔步"], "tiaoxi": ["禅魔调息"]},
        "waijing": {"cuipo": ["阿难破戒刀法", "佛魔双修"], "huti": ["丈六魔身"], "qingling": ["无相魔遁"], "tiaoxi": ["魔莲愈体"]},
        "fashen": {"cuipo": ["佛魔金身", "如来魔掌"], "huti": ["大自在魔障"], "qingling": ["一念横空"], "tiaoxi": ["吞元复原"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["他化自在天魔刀", "佛魔大道"], "huti": ["魔佛不灭"], "qingling": ["诸天投影"], "tiaoxi": ["一念佛魔生"]},
    },
    "元始天尊": {
        "xuqi_kaiqiao": {"cuipo": ["玉虚基础道法"], "huti": ["清气护身"], "qingling": ["驾云"], "tiaoxi": ["三清吐纳"]},
        "waijing": {"cuipo": ["玉虚仙法"], "huti": ["太清清光"], "qingling": ["纵地金光"], "tiaoxi": ["玉虚调息"]},
        "fashen": {"cuipo": ["元始金章"], "huti": ["玉虚法域"], "qingling": ["缩地成寸"], "tiaoxi": ["造化回元"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["诸果之因", "元始一印"], "huti": ["混沌青莲"], "qingling": ["诸天一步"], "tiaoxi": ["道果永存"]},
    },
    "道德天尊": {
        "xuqi_kaiqiao": {"cuipo": ["道门玄法"], "huti": ["紫气护体"], "qingling": ["清风步"], "tiaoxi": ["无为调息"]},
        "waijing": {"cuipo": ["一气化三清·初"], "huti": ["太极清光"], "qingling": ["青牛踏云"], "tiaoxi": ["自然回元"]},
        "fashen": {"cuipo": ["一气化三清"], "huti": ["玄黄玲珑意"], "qingling": ["虚空自在"], "tiaoxi": ["阴阳调和"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["道德大道", "太极图意"], "huti": ["万法归虚"], "qingling": ["道化十方"], "tiaoxi": ["无极复始"]},
    },
    "灵宝天尊": {
        "xuqi_kaiqiao": {"cuipo": ["截教剑法"], "huti": ["剑气护身"], "qingling": ["流云遁"], "tiaoxi": ["剑元调息"]},
        "waijing": {"cuipo": ["青萍剑意"], "huti": ["截教剑阵"], "qingling": ["剑光瞬移"], "tiaoxi": ["清气愈伤"]},
        "fashen": {"cuipo": ["诛仙剑意"], "huti": ["万仙阵影"], "qingling": ["斩空剑步"], "tiaoxi": ["上清复元"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["截天大道", "诛仙四剑意"], "huti": ["剑开混沌"], "qingling": ["纵横诸天"], "tiaoxi": ["大道长存"]},
    },
    "无生老母": {
        "xuqi_kaiqiao": {"cuipo": ["无生幻术"], "huti": ["白莲微光"], "qingling": ["踏莲"], "tiaoxi": ["无生调息"]},
        "waijing": {"cuipo": ["真空大手印"], "huti": ["白莲护体"], "qingling": ["莲华瞬影"], "tiaoxi": ["真空回春"]},
        "fashen": {"cuipo": ["无生大道"], "huti": ["真空家乡障"], "qingling": ["无生渡空"], "tiaoxi": ["莲台重生"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["真空家乡·终极"], "huti": ["万法皆空"], "qingling": ["一念归真"], "tiaoxi": ["不生不灭"]},
    },
    "金皇": {
        "xuqi_kaiqiao": {"cuipo": ["金皇初印"], "huti": ["金光护体"], "qingling": ["流光步"], "tiaoxi": ["太古调息"]},
        "waijing": {"cuipo": ["金皇古印"], "huti": ["不朽金障"], "qingling": ["瞬移金光"], "tiaoxi": ["金皇回元"]},
        "fashen": {"cuipo": ["金皇法相"], "huti": ["太古神衣"], "qingling": ["横渡星河"], "tiaoxi": ["神血愈伤"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["金皇大道"], "huti": ["彼岸金光"], "qingling": ["无界穿梭"], "tiaoxi": ["道果长青"]},
    },
    "青帝": {
        "xuqi_kaiqiao": {"cuipo": ["乙木剑气"], "huti": ["生机护体"], "qingling": ["木影步"], "tiaoxi": ["青木回春"]},
        "waijing": {"cuipo": ["青帝长生功"], "huti": ["碧波青障"], "qingling": ["乘风化木"], "tiaoxi": ["万木复苏"]},
        "fashen": {"cuipo": ["青帝木皇功"], "huti": ["长生青莲"], "qingling": ["虚空化枝"], "tiaoxi": ["生生不息"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["建木大道"], "huti": ["万古长青"], "qingling": ["岁月穿梭"], "tiaoxi": ["生机永驻"]},
    },
    "霸王": {
        "xuqi_kaiqiao": {"cuipo": ["霸王刀法"], "huti": ["霸体初成"], "qingling": ["踏山步"], "tiaoxi": ["狂战吐纳"]},
        "waijing": {"cuipo": ["霸王绝刀·初"], "huti": ["战意护体"], "qingling": ["雷霆奔袭"], "tiaoxi": ["热血回气"]},
        "fashen": {"cuipo": ["霸王绝刀"], "huti": ["霸王金身"], "qingling": ["裂空猛冲"], "tiaoxi": ["战神愈体"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["无双霸道"], "huti": ["万法难折"], "qingling": ["气吞万里"], "tiaoxi": ["战意不灭"]},
    },
    "空闻": {
        "xuqi_kaiqiao": {"cuipo": ["罗汉拳", "少林棍法"], "huti": ["金钟罩"], "qingling": ["少林身法"], "tiaoxi": ["易筋调息"]},
        "waijing": {"cuipo": ["拈花指", "般若掌"], "huti": ["金刚不坏神功"], "qingling": ["菩提步"], "tiaoxi": ["洗髓易筋"]},
        "fashen": {"cuipo": ["如来神掌·初"], "huti": ["丈六金身"], "qingling": ["莲华渡江"], "tiaoxi": ["佛光愈体"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["掌中佛国"], "huti": ["不动明王身"], "qingling": ["一苇渡虚"], "tiaoxi": ["净土复元"]},
    },
    "玄悲": {
        "xuqi_kaiqiao": {"cuipo": ["少林罗汉拳"], "huti": ["金钟罩"], "qingling": ["禅步"], "tiaoxi": ["易筋吐纳"]},
        "waijing": {"cuipo": ["拈花指", "阿难破戒刀法"], "huti": ["金刚不坏"], "qingling": ["袈裟渡空"], "tiaoxi": ["佛门调息"]},
        "fashen": {"cuipo": ["大金刚掌", "如来神掌"], "huti": ["护法金身"], "qingling": ["禅意瞬身"], "tiaoxi": ["佛光普照"]},
        "chuanshuo_zaohua_bian": {"cuipo": ["佛门法印"], "huti": ["万法不侵"], "qingling": ["虚空禅步"], "tiaoxi": ["金身复原"]},
    },
}

CHAP_RE = re.compile(r"^(第[一二三四五六七八九十百千0-9]+章[^\n]{0,40}|番外[一二三四五六七八九十0-9]+[^\n]{0,40})")

# Honorific-anchored discovery for recurring minor characters
HONORIFICS = (
    "道长", "大师", "师兄", "师弟", "师姐", "师妹", "前辈", "教主", "庄主", "阁主",
    "门主", "宗主", "帮主", "楼主", "殿主", "城主", "法王", "天尊", "大帝", "仙子",
    "菩萨", "古佛", "真人", "居士", "公子", "姑娘", "王爷", "皇子", "大帅", "将军",
    "捕头", "长老", "方丈", "掌门",
)
TITLE_RE = re.compile(r"(?:^|[，。！？：“”\s、；与和跟对向从])([\u4e00-\u9fa5]{2,3})(?:" + "|".join(HONORIFICS) + r")")

DISCOVER_STOP = {
    "江东王氏", "琅琊阮氏", "凌家", "雷部", "周郡", "宁武", "卢龙夏", "陈姓", "清晰加", "冲销", "杜当归", "白泽妖", "魔皇爪", "林风啸", "孙楚辞",
    "自己", "他们", "她们", "我们", "你们", "众人", "大家", "有人", "一人", "那人", "此人", "来人",
    "这位", "那位", "各位", "诸位", "其他", "另外", "几个", "两个", "三个", "许多", "不少", "所有",
    "少林", "玉虚", "洗剑", "浣花", "玄天", "真武", "金刚", "血衣", "罗教", "神都", "长乐", "茂陵",
    "广陵", "琅琊", "邺都", "西凉", "东海", "北周", "大晋", "六扇", "政事", "皇宫", "皇帝", "人皇",
    "魔门", "佛门", "道门", "正道", "邪派", "世家", "江湖", "天下", "朝廷", "门派", "宗门", "弟子",
    "少年", "青年", "老者", "女子", "男子", "和尚", "道士", "黑衣", "白衣", "青衣", "红衣", "紫衣",
    "灰衣", "黄衣", "金衣", "一个", "那个", "这个", "什么", "怎么", "知道", "觉得", "看到", "听到",
    "不知", "没有", "不是", "就是", "还是", "也是", "都是", "却是", "只是", "但是", "可是", "虽然",
    "因为", "所以", "于是", "然后", "接着", "随后", "终于", "其实", "原来", "果然", "真的", "难道",
    "刚才", "现在", "以前", "之前", "以后", "之后", "此时", "这时", "那时", "突然", "忽然", "连忙",
    "当年", "如今", "那位", "本门", "师门", "同门", "护法", "首座", "内门", "外门", "上古", "太古",
    "普通", "强大", "可怕", "神秘", "古老", "年轻", "绝顶", "巅峰", "先天", "开窍", "外景", "法身",
    "传说", "造化", "彼岸", "魔教", "朝堂", "圣地", "禁地", "秘境", "空间", "任务", "小队", "团队",
    "刚才", "先前", "刚才", "以及", "并且", "或者", "还是", "作为", "成为", "面对", "看向", "对着",
    "朝着", "带着", "跟着", "看着", "听着", "说着", "笑着", "问着", "答道", "开口", "沉声", "淡淡",
    "轻轻", "微微", "缓缓", "冷冷", "似乎", "仿佛", "好像", "好像", "几乎", "完全", "绝对", "根本",
    "比如", "例如", "包括", "尤其", "特别", "非常", "十分", "极其", "相当", "比较", "稍微", "甚至",
    "不仅", "不只", "除了", "而且", "不过", "然而", "否则", "总之", "既然", "只要", "只有", "无论",
    "不管", "即使", "哪怕", "尽管", "因为", "由于", "为了", "按照", "根据", "关于", "对于", "至于",
    "以及", "然后", "接着", "同时", "最后", "起初", "当初", "后来", "后来", "曾经", "已经", "一直",
    "总是", "经常", "偶尔", "重新", "继续", "准备", "打算", "想要", "希望", "必须", "应该", "能够",
    "可以", "愿意", "不敢", "不会", "不能", "不要", "不用", "不必", "居然", "竟然", "果然", "难怪",
    "幸好", "还好", "可惜", "恐怕", "大概", "也许", "或许", "一定", "肯定", "必定", "势必", "当然",
    "自然", "果然", "的确", "确实", "实在", "实在", "正在", "即将", "马上", "立刻", "顿时", "瞬间",
    "片刻", "半晌", "良久", "许久", "慢慢", "渐渐", "越来", "越来越", "有些", "有点", "一些", "一点",
    "这里", "那里", "哪里", "此处", "彼处", "当中", "其中", "之中", "之外", "之内", "之上", "之下",
    "身边", "眼前", "面前", "身后", "背后", "头顶", "脚下", "心里", "心中", "脑海", "耳边", "口中",
    "身上", "手中", "手里", "怀里", "怀中", "袖中", "脸上", "眼中", "眉间", "嘴角", "神色", "表情",
    "目光", "眼神", "声音", "语气", "气息", "气势", "力量", "实力", "境界", "修为", "功法", "武功",
    "招式", "剑法", "刀法", "掌法", "拳法", "身法", "心法", "法宝", "神兵", "利器", "丹药", "灵药",
    "东西", "事情", "问题", "办法", "机会", "结果", "原因", "目的", "秘密", "消息", "情报", "关系",
    "感觉", "想法", "念头", "意思", "打算", "计划", "安排", "要求", "条件", "规矩", "习惯", "性格",
    "样子", "模样", "身份", "来历", "背景", "名字", "称号", "绰号", "称呼", "传说", "故事", "记忆",
    "时候", "时间", "岁月", "日子", "年头", "百年", "千年", "万年", "十天", "三天", "半月", "一月",
    "一位", "二位", "三位", "几位", "每位", "诸位", "两派", "三派", "四派", "各派", "本派", "贵派",
    "魔皇", "妖皇", "鬼王", "魔王", "妖王", "龙王", "天王", "亲王", "郡王", "藩王", "圣女", "圣子",
    "老祖", "祖师", "太上", "先祖", "祖先", "前任", "现任", "下任", "新任", "上任", "各位", "哪位",
    "另外", "别的", "别人", "他人", "旁人", "外人", "敌人", "仇人", "友人", "故人", "熟人", "亲人",
    "家人", "主人", "客人", "凡人", "常人", "武人", "仙人", "神人", "圣人", "高人", "强人", "坏人",
    "好人", "活人", "死人", "小人", "大人", "贵人", "恶人", "善人", "奇人", "怪人", "美人", "佳人",
    "美人", "美人", "黑山", "兰若", "封神", "西游", "灵山", "南荒", "北荒", "西域", "瀚海", "东海",
    "中州", "江东", "蓬州", "桓州", "南州", "华洲", "昆仑", "大周", "前朝", "上代", "这代", "下代",
    "两位", "百丈", "褐袍", "沙家",
    "掌教", "青衫", "青灯", "月光", "金章", "银章", "青绶", "商水", "寒冰", "苍天宗", "混元",
    "离殇", "渡世", "青莲", "恭喜", "扇门总", "殊广法", "代欢喜", "的佛陀", "乙救苦", "广法",
    "云集", "怜欲", "顽石", "文殊", "金鳞", "黑袍", "青袍", "白袍", "红袍", "紫袍", "灰袍",
    "道门", "佛祖", "天庭", "九幽", "幽冥", "地府", "人间", "世间", "诸天", "万界", "彼岸",
    "内景", "外景", "宗师", "半步", "圆满", "大成", "小成", "初阶", "高阶", "低阶", "顶级",
    "顶尖", "普通", "寻常", "一般", "真正", "所谓", "传说", "历史", "古老", "昔日", "当年",
    "本座", "贫僧", "贫道", "老衲", "老道", "老夫", "本王", "朕与", "寡人", "小生", "晚生",
    "在下", "阁下", "足下", "兄台", "师叔", "师伯", "师祖", "师太", "师娘", "夫人", "少爷",
    "小姐", "管家", "掌柜", "小二", "统领", "副统领", "参将", "校尉", "都尉", "巡抚", "知府",
    "县令", "刺史", "太守", "侍郎", "尚书", "丞相", "宰相", "国师", "太师", "太子", "皇女",
    "公主", "王妃", "娘娘", "太后", "皇上", "陛下", "殿下", "将军", "元帅", "先锋", "暗探",
    "密探", "细作", "刺客", "杀手", "盗贼", "强盗", "山贼", "马匪", "海盗", "水贼", "邪修",
    "魔修", "散修", "剑修", "刀修", "佛修", "道修", "妖修", "鬼修", "武者", "修士", "仙神",
    "神灵", "神明", "妖魔", "邪魔", "恶魔", "天魔", "心魔", "魔头", "魔物", "妖物", "鬼物",
    "怪物", "异兽", "妖兽", "神兽", "灵兽", "凶兽", "荒兽", "龙族", "凤族", "妖族", "人族",
    "魔族", "巫族", "鬼族", "仙族", "神族", "蛮族", "异族", "外族", "我族", "本族", "同族",
    "王氏", "阮氏", "崔氏", "卢氏", "高氏", "苏氏", "江氏", "赵氏", "周氏", "曹氏", "司马",
}
BAD_SUBSTR = set("的了是在有和这中大为上个我以要时来用们生到作地于出就分对成会可主发年动同工也能下过子说产种面而方后多定行学法所民得经之着等部度里如水化高自二理起小物现实加量都两体制机当使点从业本去把性好应开它合还因由其些然前外天政四日那社义事平形相全表间样与关各重新线内数正心反你明看原又么利比但质气第向命此变条只没结解问意建月无系军很情者最立代想已通并提直题党程展果料象员革位入常文总次品式活设及管特件长求老头基资边流路级少图山统接知较将组见计别她手角期根论运农指几九区强放决西被干做必战先回则任取据处队南给色光门即保治北造百规热领七海口东导器压志世金增争济阶油思术极交受联什认六共权收证改清己美再采转更单风切打白教速花带安场身车例真务具万每目至达走积示议声报斗完类八离华名确才科张信马节话米整空元况今集温传土许步群广石记需段研界拉林律叫且究观越织装影算低持音众书布复容儿须际商非验连断深难近矿千周委素技备半办省列习响约支般史感劳便团往酸历市克何除消构府称太准精值号率族维划选标写存候毛亲快效斯院查江型眼王按格养易置派层片始却专状育厂京识适属圆包火住调满县局照参红细引听该铁价严龙飞")


def load_pois():
    txt = DATA_JS.read_text(encoding="utf-8")
    m = re.search(r"window\.WORLD_DATA\s*=\s*(\{.*\})\s*;?\s*$", txt, flags=re.S)
    data = json.loads(m.group(1))
    pois = []
    for p in data.get("pois", []):
        name = p["name"]
        clean = re.sub(r"[（(\[].*?[）)\]]", "", name).strip()
        terms = []
        if "·" in clean:
            parts = [x.strip() for x in clean.split("·") if len(x.strip()) >= 2]
            terms.extend(parts)
        elif len(clean) >= 2:
            terms.append(clean)
        terms = [t for t in dict.fromkeys(terms) if len(t) >= 2 and t not in ("大晋", "北周", "西域", "中州", "江东", "东海", "北荒", "南荒")]
        if terms:
            pois.append({"id": p["id"], "name": name, "plane": p.get("plane", "real"), "terms": terms[:2]})
    return pois


def load_chapters():
    chapters = []
    for vol_num, fname in VOL_FILES:
        fpath = NOVEL_DIR / fname
        if not fpath.exists():
            continue
        raw = fpath.read_text(encoding="utf-8", errors="ignore")
        cur_title = None
        buf = []

        def flush():
            if cur_title and buf:
                text = "\n".join(buf).strip()
                if len(text) >= 120:
                    chapters.append((vol_num, cur_title, text))

        for ln in raw.splitlines():
            s = ln.strip()
            m = CHAP_RE.match(s)
            if m:
                flush()
                cur_title = m.group(1).strip()
                buf = []
            else:
                buf.append(ln)
        flush()
    return chapters


def discover_minor_chars(chapters, known_names):
    """Multi-pattern full-novel discovery: honorifics, dharma names, verb-anchored & intro-anchored."""
    SURNAMES = (
        "孟苏江齐阮赵顾高张符清玄空真冲何王崔卢杜陆韩言戚严叶曹周宁司卓萧钱陈李刘杨黄林郭徐孙胡朱马梁宋郑谢唐冯于董程袁邓许傅沈曾彭吕蒋蔡贾丁魏薛阎余潘戴夏钟汪田任姜范方石姚谭廖邹熊金郝孔白康毛邱秦史侯邵段雷龙黎贺倪汤滕殷罗安常乐元卜平穆尹湛祁禹狄明伏成谈茅庞纪舒屈项祝蓝闵席季麻强路危童颜梅盛刁骆樊凌霍虞万支管莫经房裘缪解应宗丁宣邓郁单杭洪包诸左吉钮龚邢滑裴荣翁荀羊惠甄曲封芮羿储靳松井段富巫乌焦巴弓牧车侯蓬全班仰秋仲伊宫仇栾甘厉戎祖武景詹束龙幸司韶郜黎薄印宿怀蒲邰索咸籍赖蔺屠蒙池乔阴苍双闻莘党翟贡劳逄姬申扶堵冉宰郦雍桑桂濮牛寿通边扈燕冀浦尚农温别庄晏柴瞿充慕连茹习宦艾鱼容向古易慎戈庾终居衡步耿满弘匡国文寇广禄东欧沃利蔚越夔隆师巩聂晁融冷辛阚简饶毋沙丰巢关相查后荆红游竺权盖益桓古"
    )
    VERBS = (
        r"(?:说道|笑道|问道|沉声道|淡淡道|轻笑道|冷笑道|微微笑道|叹道|点头|摇头|开口|哼道|喝道|"
        r"惊道|奇道|急道|怒道|叫道|喊道|低声道|传音道|拱手|抱拳|微微一愣|脸色一变|眉头一皱|"
        r"神色一凝|瞳孔一缩|心中一动|心里一凛|转头看向|望向|看向|站起身|迈步|挥刀|出剑|拔剑)"
    )
    P_TITLE = re.compile(r"(?:^|[，。！？：“”\s、；与和跟对向从])([" + SURNAMES + r"玄空真清妙法慧圆明觉悟道云青白赤黑金银玉紫苍太无][\u4e00-\u9fa5]{1,2})(?:" + "|".join(HONORIFICS) + r")")
    P_DHARMA = re.compile(r"(?:^|[，。！？：“”\s、；])([玄空真清妙法慧圆明觉悟道云青白赤黑金银玉紫苍太无][\u4e00-\u9fa5])(?:大师|师兄|师弟|师姐|师妹|道长|真人|前辈|方丈|首座|长老|菩萨|古佛|天尊|仙子|法王)")
    P_VERB3 = re.compile(r"(?:^|[，。！？：“”\s、；])([" + SURNAMES + r"][\u4e00-\u9fa5]{2})(?:微微|轻轻|淡淡|冷冷|嘿嘿|哈哈|呵呵|沉默|沉吟|叹了口气|摇了摇头|点了点头|拱了拱手|抱了抱拳|笑了一声|冷哼一声|皱了皱眉|转过头|眯起眼|看了看|望了望|摸了摸|深吸口气)?" + VERBS)
    P_VERB2 = re.compile(r"(?:^|[，。！？：“”\s、；])([" + SURNAMES + r"][\u4e00-\u9fa5])" + VERBS)
    P_INTRO = re.compile(r"(?:名为|名叫|唤作|自称|外号|绰号|人称)([“「]?[" + SURNAMES + r"][\u4e00-\u9fa5]{1,2})")
    P_NICK = re.compile(r"[“「]([\u4e00-\u9fa5]{2,6})[”」]((?:欧阳|司马|夏侯|诸葛|慕容|独孤|上官|皇甫|令狐|公孙|宇文|长孙|端木|[" + SURNAMES[:160] + r"])[\u4e00-\u9fa5]{1,2})")
    P_RANK = re.compile(r"(?:人榜|地榜|天榜)第[一二三四五六七八九十百0-9]+[的、，\s]{0,3}(?:[“「]([\u4e00-\u9fa5]{2,6})[”」])?([" + SURNAMES[:160] + r"][\u4e00-\u9fa5]{1,2})")
    P_QUOTE_AFTER = re.compile(r"[”」]([" + SURNAMES[:160] + r"][\u4e00-\u9fa5]{1,2})(?:微微|轻轻|淡淡|冷冷|沉声|笑着|微笑|冷笑|点头|摇头|叹|问|说|喝|开口|低声|道)")

    BAD_CHARS = set("的了着过地得之而则者们位名个中内外前后上下旁侧处时里面有无人这那此彼各某非是为被把将向从在对与和及让叫令使见看听说问答笑叹喊回来到找请拜谢杀打破灭救帮带跟陪送留拿取得获失弃藏隐现露变化成作若如似像比由因但却只仅全皆俱并亦又再仍还更最极太真很好多少大小老新高低长短深浅远近左右东西南北本贵该其我你您吾尔汝咱众诸")
    BAD_END = set("竟便才传先道说笑微点摇的了着过啊呢吗吧呀哦哈哼叹问喝叫喊看听想知觉会能要可去来出进上下")
    BAD_NICK_WORDS = {
        "成员", "强者", "真意", "神通", "法身", "高手", "剑法", "刀法", "掌法", "功法", "秘法", "绝学", "神话", "组织", "宗门", "门派", "弟子", "长老", "首座", "护法", "师兄", "师弟", "师姐", "师妹", "前辈", "晚辈", "老者", "少年", "青年", "男子", "女子", "自己", "他们", "我们", "你们", "这个", "那个", "什么", "怎么", "一个", "两个", "几个", "不知", "没有", "不是", "就是", "还是", "也是", "都是",
        "危险", "明白自", "程度", "程度就", "苏少侠", "孟少侠", "安排任", "安排拦", "何须神", "齐发",
        "何等恐", "何等宝", "莫名消", "雷光闪", "张开", "冲击", "冲刷", "王大公", "周身星", "周围虚",
        "解开", "言简意", "任人感", "金身所", "强归强", "应该就", "强半筹", "明显也", "强横恐", "解放",
        "元神逃", "金帐状", "任务共", "常年不", "清清冷", "常欢已", "经受不", "汪洋隔", "邱非入", "范离双",
        "任奎踏", "罗睺都", "罗睺手", "玄真没", "玄真稍", "贾真初", "贾真突", "贾真没",
    }
    BAD_WORDS_EXTRA = {
        "双手", "平平", "沙哑", "清雅", "齐声", "唐姓", "紫绶", "金刚印", "法证", "元皇",
        "黄龙", "祖奶奶", "越西虎", "郭瘸子", "朱龙", "云乐",
        "闻言", "高声", "满意", "郑重", "厉声", "平静", "齐齐", "古怪", "白衣", "青衣", "黑衣",
        "红衣", "黄衣", "紫衣", "灰衣", "蓝衣", "金衣", "银衣", "白袍", "青袍", "黑袍", "红袍",
        "黄袍", "紫袍", "灰袍", "道长", "大师", "前辈", "晚辈", "师兄", "师弟", "师姐", "师妹",
        "老者", "少年", "青年", "男子", "女子", "少女", "妇人", "大汉", "壮汉", "老道", "老僧",
        "道人", "僧人", "和尚", "尼姑", "方丈", "掌门", "庄主", "阁主", "门主", "宗主", "教主",
        "楼主", "殿主", "城主", "帮主", "堂主", "护法", "长老", "首座", "太上", "明镜", "金刚",
        "清源", "青莲", "太一", "太清", "玉清", "上清", "真武", "玄天", "真传", "真气", "真元",
        "道行", "道果", "道法", "道门", "佛门", "魔门", "法身", "法宝", "法王", "古佛", "菩萨",
        "天尊", "大帝", "仙子", "真人", "居士", "公子", "姑娘", "王爷", "皇子", "大帅", "将军",
        "捕头", "金章", "银章", "铜章", "黑山", "白山", "青山", "赤色", "金色", "银色", "黑色",
        "白色", "青色", "红色", "紫色", "蓝色", "黄色", "灰色", "孟奇微", "孟奇追", "孟奇含",
        "孟奇轻", "孟奇苦", "孟奇又", "孟奇笑", "孟奇暗", "孟奇点", "孟奇摇", "孟奇摇", "孟奇听",
        "江芷微点", "齐桓公", "清源妙", "明悟", "真我", "真意", "真解", "真经", "真灵", "真仙",
        "空明", "空灵", "云集", "云端", "云雾", "云霄", "云海", "白云", "青云", "紫云", "黑云",
        "红云", "黄云", "风云", "雷霆", "闪电", "日月", "天地", "乾坤", "阴阳", "五行", "八卦",
        "四象", "三清", "九幽", "黄泉", "罗酆", "灵山", "昆仑", "少林", "玉虚", "洗剑", "浣花",
        "无生", "罗教", "血衣", "灭天", "神都", "长乐", "茂陵", "广陵", "琅琊", "邺都", "西凉",
        "东海", "北周", "大晋", "大周", "草原", "西域", "南荒", "北荒", "瀚海", "鱼海", "播密",
        "兰柯", "邑城", "郢城", "陪京", "龙台", "妖皇", "无忧", "万界", "诸天", "轮回", "混沌",
        "洪荒", "太古", "上古", "中古", "近古", "今生", "来世", "前世", "过去", "未来", "现在",
        "白虎", "青龙", "朱雀", "玄武", "麒麟", "凤凰", "真龙", "金乌", "鲲鹏", "饕餮", "穷奇",
        "金箍", "封神", "西游", "大安", "少华", "隐皇", "碧游", "兜率", "八景", "紫霄", "凌霄",
        "平淡", "冷漠", "淡然", "漠然", "凛然", "肃然", "黯然", "茫然", "骇然", "愕然", "默然",
        "欣然", "安然", "泰然", "卓然", "傲然", "断然", "决然", "毅然", "赫然", "陡然", "霍然",
        "方才", "恰巧", "恰好", "恰似", "常人", "常理", "常规", "常常", "常有", "平时", "平日",
        "平生", "平常", "平素", "平安", "宁静", "安静", "寂静", "沉静", "冷静", "幽静", "清静",
        "明朗", "明白", "明智", "明显", "明确", "明知", "明言", "明了", "空虚", "空洞", "空旷",
        "高傲", "高冷", "高深", "高妙", "高超", "高明", "高大", "高位", "高手", "高人", "高僧",
        "高道", "林立", "石碑", "石像", "石室", "石门", "石阶", "石桥", "石台", "石殿", "石窟",
        "金身", "金光", "金芒", "金焰", "金莲", "金钟", "金印", "金丹", "金仙", "金刚", "金甲",
        "白骨", "白雾", "白光", "白芒", "白影", "白发", "白眉", "白须", "白莲", "青光", "青芒",
        "青雾", "青烟", "青石", "青铜", "青萍", "黑雾", "黑烟", "黑光", "黑影", "黑发", "黑水",
        "红光", "红芒", "红雾", "红尘", "紫光", "紫芒", "紫气", "紫雷", "紫电", "玉牌", "玉册",
        "玉简", "玉瓶", "玉盒", "玉台", "玉阶", "玉石", "玉佩", "玉像", "玉虚", "太上", "太古",
        "太虚", "太初", "太极", "太阴", "太阳", "太岁", "太白", "无敌", "无穷", "无尽", "无限",
        "无量", "无上", "无双", "无畏", "无边", "无垠", "无法", "无力", "无心", "无情", "无意",
        "无辜", "无聊", "无奈", "无非", "无疑", "无妨", "无碍", "无恙", "无事", "无用", "无礼",
        "毛病", "章法", "江河", "江南", "江东", "江北", "江湖", "山川", "山河", "山岳", "山峰",
        "山谷", "山洞", "山崖", "山林", "山庄", "山门", "水波", "水流", "水面", "水榭", "水位",
        "方圆", "方位", "方向", "方法", "方式", "方案", "方便", "方寸", "安稳", "安心", "安危",
        "安全", "安详", "安宁", "安顿", "安置", "安排", "安装", "安慰", "严厉", "严肃", "严格",
        "严密", "严谨", "严峻", "严重", "严寒", "严冬", "厉鬼", "厉色", "厉芒", "古怪", "古老",
        "古典", "古董", "古迹", "古墓", "古庙", "古寺", "古刹", "古道", "古树", "古井", "古籍",
        "周遭", "周围", "周边", "周身", "周全", "周密", "周到", "周旋", "周游", "周天", "周而",
        "田野", "田地", "农田", "马车", "马匹", "马贼", "马匪", "牛头", "龙气", "龙威", "龙吟",
        "龙象", "龙虎", "龙宫", "龙门", "龙舟", "龙台", "虎啸", "虎步", "虎踞", "虎视", "萧瑟",
        "萧条", "萧索", "萧然", "谢意", "谢过", "谢罪", "感谢", "多谢", "陆地", "陆续", "陶醉",
        "余波", "余威", "余地", "余生", "余光", "余音", "余孽", "余党", "余粮", "余款", "夏末",
        "秋风", "冬雪", "春风", "春天", "夏天", "秋天", "冬天", "春日", "夏日", "秋日", "冬日",
        "温润", "温和", "温柔", "温暖", "温度", "温泉", "温养", "温习", "温馨", "温情", "温顺",
        "石块", "石壁", "石柱", "石板", "石桌", "石凳", "石椅", "石床", "石棺", "石函", "石缝",
        "程某", "某位", "某个", "某种", "某些", "某处", "某日", "某人", "某年", "某月", "某地",
        "纪元", "年代", "年月", "年纪", "年龄", "年轻", "年幼", "年长", "年迈", "年老", "年少",
        "叶落", "叶子", "叶片", "花瓣", "花朵", "花草", "树木", "树林", "树叶", "树干", "树枝",
        "宋末", "明朝", "清朝", "汉朝", "唐朝", "晋朝", "周朝", "秦朝", "商朝", "夏朝", "元朝",
        "钱财", "钱粮", "金钱", "银子", "银两", "金子", "金银", "珠宝", "宝物", "宝贝", "宝藏",
        "雷声", "雷鸣", "雷火", "雷光", "雷劫", "雷池", "雷法", "风雷", "天雷", "神雷", "阴雷",
        "连连", "连忙", "连续", "连带", "连同", "连累", "连接", "连通", "连环", "连绵", "连夜",
        "钟声", "钟鸣", "洪钟", "古钟", "铜钟", "铁钟", "警钟", "晨钟", "暮钟", "晚钟", "东钟",
        "罗汉", "罗刹", "罗网", "罗盘", "星辰", "星宿", "星光", "星辉", "星海", "星空", "星域",
        "星河", "星辰", "星系", "星球", "星辰", "苏醒", "复苏", "苏生", "康健", "康宁", "康庄",
        "康乐", "孟浪", "孟夏", "孟秋", "孟冬", "孟春", "胡说", "胡言", "胡乱", "胡闹", "胡为",
        "胡扯", "胡诌", "胡来", "胡思", "胡想", "胡猜", "胡人", "胡商", "胡姬", "胡须", "胡子",
        "舒缓", "舒畅", "舒适", "舒服", "舒展", "舒心", "舒朗", "舒坦", "屈指", "屈辱", "屈服",
        "屈从", "屈身", "屈膝", "屈伸", "屈曲", "顾忌", "顾虑", "顾及", "顾惜", "顾念", "顾全",
        "顾盼", "顾影", "照顾", "兼顾", "关隘", "关卡", "关口", "关头", "关键", "关系", "关联",
        "关切", "关心", "关注", "关照", "关闭", "关上", "关门", "关押", "关禁", "关乎", "关涉",
        "简短", "简单", "简洁", "简便", "简陋", "简略", "简朴", "简易", "简而言之", "简直",
        "冷笑", "冷哼", "冷喝", "冷声", "冷峻", "冷酷", "冷冽", "冷寂", "冷清", "冷眼", "冷暖",
        "冷气", "冷风", "冷汗", "冷血", "冷场", "冷落", "冷静", "冷淡", "冷漠", "冷峻", "冷硬",
        "满脸", "满面", "满身", "满怀", "满心", "满意", "满足", "满满", "满口", "满嘴", "满眼",
        "满目", "满是", "满堂", "满场", "满地", "满天", "满载", "满月", "满贯", "满溢", "满盈",
        "强横", "强悍", "强壮", "强大", "强盛", "强势", "强硬", "强烈", "强求", "强迫", "强行",
        "强制", "强夺", "强抢", "强攻", "强敌", "强者", "强人", "强盗", "强健", "强调", "增强",
        "管教", "管理", "管辖", "管事", "管家", "管用", "管束", "管制", "管辖", "不管", "尽管",
        "哪怕", "宁愿", "宁可", "宁肯", "安宁", "宁静", "宁和", "宁谧", "宁日", "宁馨", "康宁",
        "莫非", "莫名", "莫测", "莫大", "莫逆", "莫须", "莫若", "莫如", "莫过", "莫属", "莫不",
        "庄严", "庄重", "庄园", "庄稼", "庄户", "山庄", "农庄", "村庄", "钱庄", "别庄", "义庄",
        "应声", "应允", "答应", "应承", "应付", "应对", "应急", "应该", "应当", "应验", "应运",
        "应时", "应景", "应酬", "应战", "应邀", "应聘", "应届", "响应", "回应", "对应", "反应",
        "适应", "顺应", "感应", "呼应", "照应", "接应", "内应", "策应", "供应", "报应", "效应",
        "向往", "向来", "向导", "向着", "向上", "向下", "向前", "向后", "向左", "向右", "向东",
        "向西", "向南", "向北", "向内", "向外", "方向", "去向", "动向", "趋势", "趋向", "倾向",
        "偏向", "朝向", "面向", "背向", "反向", "正向", "单向", "双向", "多向", "航向", "风向",
        "任性", "任意", "任凭", "任由", "任重", "任务", "任命", "任用", "任职", "任期", "任内",
        "任免", "担任", "出任", "就任", "上任", "离任", "卸任", "连任", "胜任", "兼任", "代理",
        "伏诛", "伏击", "伏法", "伏笔", "伏案", "伏地", "伏拜", "伏低", "埋伏", "潜伏", "蛰伏",
        "起伏", "降伏", "收伏", "降服", "屈服", "佩服", "信服", "顺服", "驯服", "制服", "克服",
        "成全", "成功", "成就", "成名", "成人", "成仙", "成佛", "成魔", "成圣", "成神", "成熟",
        "成败", "成长", "成立", "成员", "成分", "成本", "成绩", "成果", "成效", "诚心", "诚意",
        "诚恳", "诚挚", "诚实", "真诚", "虔诚", "忠诚", "赤诚", "精诚", "热诚", "开诚", "坦诚",
        "明悟", "明王", "云游", "云雾", "青帝", "玄武", "空闻", "空见", "道德", "太乙", "玉鼎",
        "圆蒙", "真定", "真慧", "真永", "真明", "玄悲", "玄苦", "玄心", "清景", "冲和", "高览",
        "孟奇", "苏孟", "江芷微", "齐正言", "阮玉书", "赵恒", "顾小桑", "张远山", "符真真",
        "方圆", "方丈", "方才", "方面", "方式", "方法", "方便", "方位", "方案", "方向", "方寸",
        "陆大", "韩广", "王载", "王思远", "杜怀伤", "苏无名", "崔栩", "何九", "何暮", "叶玉琦",
        "周郡", "司马石", "司马冲", "严无咎", "戚夏", "言无疆", "曹献之", "卢大", "卓飞扬",
        "钱允", "顾长青", "陈", "李", "张", "王", "赵", "钱", "孙", "李",
    }

    title_c = Counter()
    dharma_c = Counter()
    verb_c = Counter()
    intro_c = Counter()
    nick_map = defaultdict(Counter)  # name -> Counter(epithet)
    rank_c = Counter()

    for _, _, text in chapters:
        for m in P_TITLE.findall(text):
            title_c[m] += 1
        for m in P_DHARMA.findall(text):
            dharma_c[m] += 1
        for m in P_VERB3.findall(text):
            verb_c[m] += 1
        for m in P_VERB2.findall(text):
            verb_c[m] += 1
        for m in P_INTRO.findall(text):
            intro_c[m.lstrip("“「")] += 1
        for ep, nm in P_NICK.findall(text):
            if ep not in BAD_NICK_WORDS and nm not in BAD_NICK_WORDS:
                nick_map[nm][ep] += 1
        for ep, nm in P_RANK.findall(text):
            if nm not in BAD_NICK_WORDS:
                rank_c[nm] += 1
                if ep and ep not in BAD_NICK_WORDS:
                    nick_map[nm][ep] += 1
        for m in P_QUOTE_AFTER.findall(text):
            verb_c[m] += 1

    # Merge weighted scores
    candidates = {}
    def add_cand(name, score):
        if len(name) < 2 or len(name) > 3:
            return
        if name in known_names or name in DISCOVER_STOP or name in BAD_WORDS_EXTRA or name in BAD_NICK_WORDS:
            return
        if any(name in kn or kn in name for kn in known_names):
            return
        if name[0] in BAD_CHARS or name[-1] in BAD_CHARS or name[-1] in BAD_END:
            return
        if any(bad in name for bad in ("的", "了", "着", "过", "总", "副", "代", "于", "在", "为", "是", "与", "和", "跟", "门", "派", "宗", "教", "宫", "殿", "阁", "楼", "院", "堂", "山", "湖", "海", "河", "江", "城", "州", "郡", "国", "朝", "府", "寺", "观", "庙", "塔", "台", "庄", "谷", "洞", "崖", "峰", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "百", "千", "万", "第", "竟", "便", "才", "传", "成员", "强者")):
            return
        if any(ch in "0123456789，。！？“”：；、（）「」" for ch in name):
            return
        candidates[name] = candidates.get(name, 0) + score

    for k, v in title_c.items():
        if v >= 3:
            add_cand(k, v * 2)
    for k, v in dharma_c.items():
        if v >= 2:
            add_cand(k, v * 3)
    for k, v in verb_c.items():
        if v >= 2:
            add_cand(k, v * 4)
    for k, v in intro_c.items():
        if v >= 1:
            add_cand(k, v * 5)
    for k, epc in nick_map.items():
        tot = sum(epc.values())
        if tot >= 1:
            add_cand(k, tot * 6)
    for k, v in rank_c.items():
        add_cand(k, v * 8)

    # Collapse 3-char prefix duplicates (e.g. 徐悲沉/徐悲心 -> 徐悲)
    all_2char = {k for k in candidates if len(k) == 2} | {k for k in known_names if len(k) == 2}
    deduped = {k: v for k, v in candidates.items() if not (len(k) == 3 and k[:2] in all_2char)}
    # Sort by score and keep top 290 genuine candidates with aliases
    ranked = sorted(deduped.items(), key=lambda x: -x[1])[:290]
    out = []
    for name, score in ranked:
        eps = [ep for ep, _ in nick_map.get(name, Counter()).most_common(2)]
        out.append((name, score, eps))
    return out


def infer_camp(text_locs, cooc_counter, char_camp_map):
    if cooc_counter:
        camp_scores = Counter()
        for cname, w in cooc_counter.most_common(8):
            cm = char_camp_map.get(cname)
            if cm:
                camp_scores[cm] += w
        if camp_scores:
            return camp_scores.most_common(1)[0][0]
    return "世家江湖"


def main():
    pois = load_pois()
    chapters = load_chapters()
    print(f"Loaded {len(pois)} POIs and {len(chapters)} chapters.")

    base_chars = list(CURATED_CHARS) + list(GROK_EXPANDED_CHARS)
    extra_chars_path = ROOT / "data" / "grok_extra_chars.json"
    if extra_chars_path.is_file():
        known_char_names = set()
        for ec in base_chars:
            known_char_names.add(ec["name"])
            for al in ec.get("aliases") or []:
                known_char_names.add(al)
        for ec in json.loads(extra_chars_path.read_text(encoding="utf-8")):
            if ec["name"] not in known_char_names:
                base_chars.append(ec)
                known_char_names.add(ec["name"])
    grok_narr_path = ROOT / "data" / "grok_career_narratives.json"
    grok_narratives = json.loads(grok_narr_path.read_text(encoding="utf-8")) if grok_narr_path.is_file() else {}
    known_names = set()
    for ch in base_chars:
        known_names.add(ch["name"])
        for al in ch["aliases"]:
            known_names.add(al)

    minor_list = discover_minor_chars(chapters, known_names)
    print(f"Discovered {len(minor_list)} recurring minor characters.")

    roster = []
    for idx, ch in enumerate(base_chars):
        roster.append({
            "id": f"char_{idx+1:03d}",
            "name": ch["name"],
            "aliases": ch["aliases"],
            "camp": ch["camp"],
            "faction": ch["faction"],
            "realm": ch["realm"],
            "tier": ch["tier"],
            "bio": ch["bio"],
            "curated_relations": ch["curated_relations"],
        })
    for j, (mname, _, meps) in enumerate(minor_list):
        roster.append({
            "id": f"char_{len(base_chars)+j+1:03d}",
            "name": mname,
            "aliases": meps,
            "camp": None,  # inferred after co-occurrence pass
            "faction": "江湖 / 原著人物",
            "realm": "未知",
            "tier": "minor",
            "bio": "",
            "curated_relations": [],
        })

    # ------------------------------------------------------------------
    # Post-ID-assignment canon calibration (preserves all char_XXX IDs
    # and portrait bindings while merging duplicates before text scan).
    # ------------------------------------------------------------------
    GARBAGE_ALIASES = {
        "林风啸", "孙楚辞", "酆都大帝", "测测", "映照出", "征服",
        "刚刚好", "天杀道人", "魔皇爪", "九幽魔皇", "万识魔君",
    }
    CANON_MERGES = {
        "char_190": ("char_001", ["清源道长", "苏小孟", "君子剑", "狂刀"]),
        "char_214": ("char_002", ["小紫", "玉珑紫", "大罗妖女", "大罗圣女", "白莲圣母"]),
        "char_452": ("char_116", ["心寂大师", "少华山少林方丈"]),
        "char_368": ("char_290", ["唐九", "唐九小姐"]),
        "char_259": ("char_246", ["毗卢遮那", "毗卢遮那佛"]),
        "char_189": ("char_054", ["寒冰仙子"]),
        "char_183": ("char_054", ["斗姆元君"]),
        "char_497": ("char_033", ["陆之平", "一心剑", "天下第一剑"]),
        "char_426": ("char_144", ["明霞仙子"]),
        "char_263": ("char_188", ["洗月真人", "闻好古"]),
        "char_436": ("char_216", ["愚僧大师"]),
        "char_287": ("char_387", ["戒杀", "萨仁高娃"]),
        "char_445": ("char_334", ["法证大师"]),
        "char_474": ("char_087", ["隐皇堡堡主"]),
        "char_462": ("char_280", ["叶三公子", "叶孝杰"]),
        "char_386": ("char_476", ["离殇公子", "夜帝", "花匠"]),
        "char_451": ("char_224", ["端木楼主", "海纳百川"]),
        "char_397": ("char_213", ["柳漱玉", "玄女传人"]),
        "char_389": ("char_548", ["皇甫庄主", "天元皇者"]),
        "char_081": ("char_181", ["西王母", "瑶池金母"]),
        "char_063": ("char_181", ["无生老母", "真空无生"]),
        "char_249": ("char_105", ["东王公", "太昊"]),
        "char_131": ("char_032", ["黑帝", "荡魔天尊", "真武荡魔天尊"]),
        "char_130": ("char_073", ["赤帝", "火皇", "凤兮"]),
        "char_077": ("char_146", ["女娲", "女娲娘娘"]),
    }
    CANON_OVERRIDES = {
        "char_001": {
            "bio": "主角，地球穿越者魂穿大晋神都苏氏庶子苏子远，入少林法号真定，被逐后化名苏孟行走江湖（九乡世界曾化装清源道长）；在仙迹持元始天尊称号，终证元始道果开辟新纪元。",
        },
        "char_002": {
            "realm": "彼岸（金皇做减求空产物）",
            "bio": "罗教圣女、大罗妖女，实为金皇做减求空的独立产物；体内曾寄居金皇意志「小紫（玉珑紫）」与之争夺主导权，末劫反吞金皇证彼岸，独掌真空家乡。",
        },
        "char_003": {
            "realm": "造化（新纪元剑神）",
            "add_aliases": ["玉鼎真人（仙迹）"],
        },
        "char_004": {
            "realm": "造化",
            "bio": "浣花剑派出身，初修浑天宝鉴，后得魔主传承，证魔帝法身、造化果位，镇守九幽教化魔界。",
        },
        "char_006": {
            "remove_aliases": ["晋王", "三皇子"],
            "add_aliases": ["魏王", "五皇子"],
            "bio": "大晋皇室五皇子、封号魏王（非三皇子晋王赵毅），后为皇太弟、大晋/大周皇帝，统理人道政务。",
        },
        "char_007": {
            "realm": "开窍巅峰（卷四身亡）",
            "bio": "真武派弟子、早期轮回小队队长，卷四西游死亡任务中身亡；后世转世为孟奇三弟子于半山。",
        },
        "char_008": {
            "realm": "开窍巅峰（卷四身亡）",
            "bio": "北周影华庵传人、张远山道侣，卷四西游死亡任务中身亡；后世转世为孟奇四弟子齐锦绣。",
        },
        "char_009": {
            "camp": "道门昆仑",
            "realm": "开窍（隐皇堡身亡）",
            "bio": "玄天宗弟子，首个轮回任务（隐皇堡）中身亡。",
        },
        "char_010": {
            "add_aliases": ["唐展", "七绝手"],
            "realm": "造化（地藏金身）",
            "bio": "少林菩提院高僧，出家前为七绝手唐展、苏子远之舅；观《地藏度魂经》证地藏菩萨金身，新纪元坐镇阴世地府。",
        },
        "char_011": {
            "realm": "法身（罗汉·卷四圆寂）",
            "bio": "少林方丈、降龙罗汉，早期天榜第三，卷四正邪大战后圆寂。",
        },
        "char_015": {
            "add_aliases": ["方阿七"],
            "realm": "外景",
            "bio": "孟奇在少林的小师弟，俗名方阿七，实为杨戬封印记忆后化生之一缕分神。",
        },
        "char_019": {
            "camp": "佛门圣地",
            "faction": "兰柯寺 / 佛门",
            "bio": "佛门高僧，出场落在南荒兰柯寺一线（非白蛇世界设定）。",
        },
        "char_020": {
            "bio": "佛祖第二弟子阿难（雷神斩出之佛门身），逆练如来神掌入魔，参与共建六道轮回。",
        },
        "char_031": {
            "faction": "纯阳宗",
            "add_aliases": ["初阳真仙"],
            "realm": "地仙",
            "bio": "纯阳宗掌教、初阳真仙，纯阳道体，早期天榜第二，卷四正邪大战以死明志陨落，卷七末封神榜归位后始具复活契机。",
        },
        "char_032": {
            "realm": "造化圆满（证彼岸陨落）",
            "bio": "五方五帝之北方黑帝、真武荡魔天尊，造化圆满，证彼岸失败陨落。",
        },
        "char_033": {
            "faction": "画眉山庄",
            "realm": "造化",
            "bio": "本名陆之平，绰号一心剑、天下第一剑，与夫人叶玉颜共建画眉山庄，本纪元自证的剑道造化大能。",
        },
        "char_037": {
            "faction": "万象门",
            "bio": "万象门法身符篆修士，卷六天榜第十。",
        },
        "char_041": {
            "realm": "造化（大周人皇）",
        },
        "char_042": {
            "faction": "洗剑阁",
            "add_aliases": ["天外神剑"],
            "realm": "造化",
            "bio": "洗剑阁掌门、江芷微师尊，绰号天外神剑，早期地榜第一，后证太上道体晋天榜，终成造化剑道巨擘。",
        },
        "char_046": {
            "faction": "周郡王氏",
            "realm": "法身",
            "bio": "桓州周郡王氏「守正剑」，早期人榜前十天骄，后证法身。",
        },
        "char_049": {
            "camp": "玉虚主角团",
            "faction": "玉虚宫",
            "add_aliases": ["天缺剑"],
            "realm": "地仙",
            "bio": "邺都少年出身，孟奇大弟子、天缺剑，后证地仙，娶辉光小圣嫡女九璃。",
        },
        "char_054": {
            "faction": "画眉山庄 / 仙迹",
            "realm": "人仙",
            "bio": "人称寒冰仙子，画眉山庄实际掌权人（陆之平妻妹），在仙迹持「斗姆元君」称号。",
        },
        "char_062": {
            "faction": "灭天门",
            "add_aliases": ["天帝（神话）"],
        },
        "char_065": {
            "add_aliases": ["血海罗刹"],
            "realm": "人仙",
            "bio": "血衣教教主，号血海罗刹；瑶池之战欲借九幽血魔斩杀孟奇，失败身死。",
        },
        "char_068": {
            "add_aliases": ["黄泉"],
            "remove_aliases": ["酆都大帝"],
            "bio": "九幽一侧之冥皇黄泉（与菩提三尸酆都大帝并非同一人）。",
        },
        "char_073": {
            "faction": "妖族 / 天海源",
            "bio": "五方五帝之南方火皇，本名凤兮，妖族第一圣，曾甘愿替代女娲为妖皇做减求空，早已坐化。",
        },
        "char_116": {
            "camp": "诸天小世界",
            "faction": "少华山世界 · 少林寺",
            "bio": "少华山轮回世界的少林方丈（非真实界方丈空闻）。",
        },
        "char_127": {
            "faction": "九幽 / 轮回",
            "bio": "先天之土、大地之气化形，证彼岸后化为轮回印（非洪荒十二祖巫设定）。",
        },
        "char_144": {
            "camp": "玉虚主角团",
            "faction": "玉虚宫",
            "bio": "孟奇二弟子，人称明霞仙子，洞府小南海万象岛。",
        },
        "char_146": {
            "camp": "太古彼岸",
            "faction": "太古彼岸 / 人族母神",
            "realm": "彼岸",
            "bio": "太古成道之妖皇，实为人族母神女娲娘娘，向来不理妖族尘事。",
        },
        "char_157": {
            "camp": "玉虚主角团",
            "faction": "玉虚宫",
            "realm": "地仙",
            "bio": "张远山转世，孟奇三弟子，后证地仙。",
        },
        "char_168": {
            "camp": "玉虚主角团",
            "faction": "玉虚宫",
            "bio": "符真真转世，孟奇四弟子。",
        },
        "char_181": {
            "bio": "五方五帝之西方金皇，即瑶池西王母，亦在罗教化名无生老母；顾小桑为其做减求空之独立产物。",
        },
        "char_182": {
            "add_aliases": ["瞿九娘"],
            "faction": "仙迹",
            "bio": "仙迹成员瞿九娘（持「碧霞元君」称号），非上古东岳神。",
        },
        "char_184": {
            "camp": "魔门九幽",
            "faction": "罗教",
            "realm": "地仙",
            "bio": "前罗教法王，真空法体，地仙境，金鳌岛事件中身亡。",
        },
        "char_188": {
            "camp": "诸天小世界",
            "faction": "九乡世界 · 月之乡",
            "realm": "外景",
            "bio": "九乡任务世界「月之乡」当家，本名闻好古，初入外景。",
        },
        "char_213": {
            "camp": "道门昆仑",
            "faction": "素女道",
            "realm": "外景",
            "bio": "原名柳漱玉，素女道玄女传人，踏入外景未久，后被九天玄女回归替代。",
        },
        "char_216": {
            "camp": "诸天小世界",
            "faction": "兰若寺世界",
            "bio": "兰若寺轮回世界三大宗师之一，与天师、女帝并称。",
        },
        "char_244": {
            "add_aliases": ["九凤", "九头大圣"],
            "realm": "造化圆满",
            "bio": "太古九凤、上古九头虫，造化圆满，亡于万佛同坠。",
        },
        "char_246": {
            "bio": "佛门法身佛号（密教大日如来 / 华严毗卢遮那佛）；正文中高频出现者多为《大日如来剑法》，非灵山释迦本尊。",
        },
        "char_280": {
            "faction": "邑城叶家",
            "realm": "普通武者",
            "bio": "邑城叶家嫡子叶孝杰，曾求娶邑城唐家九小姐唐明月。",
        },
        "char_290": {
            "faction": "邑城唐家",
            "realm": "普通武者",
            "bio": "邑城唐家长房嫡女，人称唐九小姐，曾在花月楼提醒孟奇。",
        },
        "char_321": {
            "realm": "外景",
            "bio": "长华寺方丈，遗言「灵山何处寻」。",
        },
        "char_334": {
            "realm": "开窍 / 僧人",
        },
        "char_351": {
            "realm": "凡人 / 配角",
        },
        "char_387": {
            "faction": "草原皓月家族",
            "realm": "外景",
            "bio": "本名萨仁高娃，草原皓月家族首领，执冥海剑而杀意入体。",
        },
        "char_425": {
            "camp": "玉虚主角团",
            "faction": "玉虚宫",
            "bio": "罗胜衣转世，孟奇五弟子，铁拳无敌。",
        },
        "char_476": {
            "camp": "魔门九幽",
            "faction": "罗教 / 海外仙界",
            "realm": "天仙",
            "bio": "继任罗教法王，号夜帝、离殇公子，天仙境。",
        },
        "char_504": {
            "camp": "太古彼岸",
            "faction": "梅山 / 妖族",
            "realm": "造化",
        },
        "char_514": {
            "name": "阮瑶光",
            "add_aliases": ["阮摇光"],
        },
        "char_199": {
            "add_aliases": ["孔雀妖王大离", "大离"],
        },
        "char_248": {
            "add_aliases": ["白泽妖王朱吾"],
        },
        "char_395": {
            "add_aliases": ["守静"],
        },
        "char_548": {
            "camp": "诸天小世界",
            "faction": "九乡世界 · 聚神庄",
            "realm": "外景",
            "bio": "九乡任务世界聚神庄庄主，历代最强天元皇者，突破外景后发疯入山。",
        },
        # Top-20 high-mention template-bio enrichments
        "char_487": {
            "camp": "魔门九幽",
            "faction": "灭天门 / 魔道",
            "realm": "传说",
            "bio": "绰号「百缺天魔」，魔道巨擘，多次与孟奇及正道周旋。",
        },
        "char_477": {
            "camp": "魔门九幽",
            "faction": "九幽 / 海外魔道",
            "realm": "法身",
            "bio": "绰号「阴祖」，修习幽冥阴寒魔功的法身强者。",
        },
        "char_505": {
            "camp": "世家江湖",
            "faction": "术数奇人",
            "realm": "传说",
            "bio": "绰号「数圣」，精擅术数推演之传说境奇人，非彼岸大能。",
        },
        "char_478": {
            "camp": "大晋大周",
            "faction": "六扇门 / 仙迹",
            "realm": "法身",
            "add_aliases": ["广成天尊（仙迹）"],
            "bio": "大晋六扇门血牙神捕，在仙迹持「广成天尊」称号。",
        },
        "char_504": {
            "camp": "太古彼岸",
            "faction": "梅山 / 妖族",
            "realm": "造化",
            "bio": "梅山大圣，上古妖族造化境大能，后与孟奇并肩应对末劫。",
        },
        "char_492": {
            "camp": "大晋大周",
            "faction": "大晋江湖 / 朝廷",
            "realm": "外景",
            "bio": "大晋中州活跃的外景强者，卷三茂陵与神都风云亲历者。",
        },
        "char_536": {
            "camp": "世家江湖",
            "faction": "江湖散修",
            "realm": "外景",
            "bio": "绰号「刀疤」，活跃于神都与江东的江湖好手。",
        },
        "char_498": {
            "camp": "世家江湖",
            "faction": "江湖奇人",
            "realm": "外景",
            "bio": "绰号「盗王」，轻功与潜行冠绝江湖的外景奇人。",
        },
        "char_483": {
            "camp": "大晋大周",
            "faction": "大晋皇室",
            "realm": "法身",
            "bio": "大晋皇室秦王，号「八极天龙」，皇室法身强者。",
        },
        "char_511": {
            "camp": "世家江湖",
            "faction": "周郡王氏",
            "realm": "外景",
            "bio": "桓州周郡王氏英杰，曾活跃于邺都与人榜风云。",
        },
        "char_515": {
            "camp": "世家江湖",
            "faction": "神都苏氏",
            "realm": "开窍",
            "bio": "神威侯苏离之子、神都苏氏子弟，与苏子远（孟奇）同族。",
        },
        "char_530": {
            "camp": "世家江湖",
            "faction": "刀道名宿",
            "realm": "外景",
            "bio": "绰号「天刀」，以凌厉刀道闻名江湖的宗师级人物。",
        },
        "char_560": {
            "camp": "诸天小世界",
            "faction": "诸天强者",
            "realm": "法身",
            "bio": "绰号「混世金仙」，活跃于诸天星海与二十八界的法身强者。",
        },
        "char_495": {
            "camp": "世家江湖",
            "faction": "江湖名宿",
            "realm": "外景",
            "bio": "绰号「红酥手」，卷三活跃于华洲与神都的外景女侠。",
        },
        "char_500": {
            "camp": "世家江湖",
            "faction": "江湖剑修",
            "realm": "外景",
            "bio": "绰号「八荒伏魔剑」，卷四西域与中州活跃的外景剑修。",
        },
        "char_545": {
            "camp": "世家江湖",
            "faction": "江东名医",
            "realm": "外景",
            "bio": "绰号「九不神医」，医术高绝、性情奇特的江东名医。",
        },
        "char_499": {
            "camp": "大晋大周",
            "faction": "六扇门",
            "realm": "外景巅峰",
            "bio": "大晋六扇门「金眼神捕」，坐镇神都与江东缉凶。",
        },
        "char_494": {
            "camp": "世家江湖",
            "faction": "桓州江湖",
            "realm": "外景",
            "bio": "绰号「赤阳剑」，卷三活跃于邺都与桓州的外景剑客。",
        },
        "char_506": {
            "camp": "道门昆仑",
            "faction": "封神世界 / 孟奇化身",
            "realm": "传说",
            "bio": "孟奇在封神世界之化身，成为新的大道化身（非道德天尊本尊）。",
        },
        "char_534": {
            "camp": "世家江湖",
            "faction": "桓州江湖",
            "realm": "外景",
            "bio": "绰号「落花公子」，活跃于邺都与桓州的年轻外景名宿。",
        },
    }

    # Non-canon 白蛇 entries (4) + zero-hit filler entries (16) = 20 removed post-ID-assignment
    CANON_REMOVALS = {
        "char_206", "char_207", "char_208", "char_375",
        "char_038", "char_044", "char_055", "char_056", "char_057",
        "char_076", "char_084", "char_085", "char_095", "char_096",
        "char_200", "char_201", "char_202", "char_204", "char_205", "char_211",
    }

    r_by_id = {c["id"]: c for c in roster}
    removed_names = {r_by_id[rid]["name"] for rid in CANON_REMOVALS if rid in r_by_id}
    # Strip extraction garbage aliases across entire roster first
    for c in roster:
        c["aliases"] = [a for a in (c.get("aliases") or []) if a not in GARBAGE_ALIASES]

    # Track merged duplicate name -> primary name for relation rewriting
    dup_name_to_primary = {}
    for dup_id, (pri_id, extra_aliases) in CANON_MERGES.items():
        dup = r_by_id.get(dup_id)
        pri = r_by_id.get(pri_id)
        if not dup or not pri:
            raise ValueError(f"CANON_MERGES missing id: {dup_id} -> {pri_id}")
        dup_name_to_primary[dup["name"]] = pri["name"]
        seen = set(pri["aliases"])
        for tok in [dup["name"]] + list(extra_aliases) + list(dup.get("aliases") or []):
            if tok and tok != pri["name"] and tok not in GARBAGE_ALIASES and tok not in seen:
                pri["aliases"].append(tok)
                seen.add(tok)
        # Migrate curated relations
        for rel in dup.get("curated_relations") or []:
            if rel not in pri["curated_relations"]:
                pri["curated_relations"].append(rel)

    # Remove merged duplicates & non-canon/0-hit entries from roster
    roster = [c for c in roster if c["id"] not in CANON_MERGES and c["id"] not in CANON_REMOVALS]
    r_by_id = {c["id"]: c for c in roster}

    # Rewrite curated_relations targeting merged duplicate names, drop removed/self-loops
    for c in roster:
        new_rels = []
        seen_rel = set()
        for rel in c.get("curated_relations") or []:
            if isinstance(rel, (tuple, list)) and len(rel) >= 2:
                tgt = dup_name_to_primary.get(rel[0], rel[0])
                if tgt == c["name"] or tgt in removed_names:
                    continue
                key = (tgt, rel[1])
                if key not in seen_rel:
                    seen_rel.add(key)
                    new_rels.append((tgt, rel[1]))
            else:
                new_rels.append(rel)
        c["curated_relations"] = new_rels

    # Apply canon bio/faction/camp/realm/alias overrides
    for cid, ov in CANON_OVERRIDES.items():
        c = r_by_id.get(cid)
        if not c:
            raise ValueError(f"CANON_OVERRIDES missing id: {cid}")
        for field in ("name", "camp", "faction", "realm", "bio"):
            if field in ov:
                c[field] = ov[field]
        if "remove_aliases" in ov:
            rem = set(ov["remove_aliases"])
            c["aliases"] = [a for a in c["aliases"] if a not in rem]
        if "add_aliases" in ov:
            seen = set(c["aliases"])
            for a in ov["add_aliases"]:
                if a and a != c["name"] and a not in seen:
                    c["aliases"].append(a)
                    seen.add(a)
    print(f"Applied {len(CANON_MERGES)} merges and {len(CANON_OVERRIDES)} overrides -> {len(roster)} characters.")

    name_to_id = {}
    alias_to_id = {}
    for c in roster:
        name_to_id[c["name"]] = c["id"]
        alias_to_id[c["name"]] = c["id"]
        for al in c["aliases"]:
            alias_to_id[al] = c["id"]

    # Pre-compile fast keyword scan lists
    char_terms = [(c["id"], [c["name"]] + c["aliases"]) for c in roster]

    # Per-character accumulators
    mentions = Counter()
    chap_count = Counter()
    vols_seen = defaultdict(set)
    first_chap = {}
    last_chap = {}
    char_locs = defaultdict(Counter)       # cid -> Counter(poi_id)
    char_loc_fvol = defaultdict(dict)      # cid -> {poi_id: min_vol}
    cooc = defaultdict(Counter)            # cid -> Counter(other_cid)
    char_timeline_cands = defaultdict(list)  # cid -> list of (score, vol, chap_title, poi_id, poi_name, comp_ids)
    char_realms = defaultdict(Counter)     # cid -> Counter(realm/ranking clue)
    char_sigs = defaultdict(Counter)       # cid -> Counter(signature technique / weapon)
    char_vol_stats = defaultdict(lambda: defaultdict(lambda: {"chaps": 0, "mentions": 0, "locs": Counter(), "comps": Counter(), "kchaps": []}))
    REALM_RE = re.compile(r"(彼岸|造化|传说|法身|外景|开窍|人榜|地榜|天榜)")
    SIGNATURES = [
        "如来神掌", "阿难破戒刀法", "八九玄功", "截天七剑", "紫雷七击", "金钟罩", "天外飞仙",
        "度人琴", "霸王绝刀", "诛仙四剑", "绝仙剑", "太极图", "盘古幡", "混沌钟", "封神榜",
        "今生镜", "佛前青灯", "镇狱明王", "天子剑法", "皇极惊世剑", "元始金章", "三宝玉如意",
        "青萍剑", "无极印", "五方帝刀", "番天印", "斩仙飞刀", "生死簿", "六道轮回盘",
        "大日如来咒", "七杀碑", "天魔解体", "冰心诀", "真武七截剑", "浣花剑法", "魔皇爪",
        "万界通识符", "人皇剑", "轩辕剑", "定海神珠", "山河社稷图", "九曲黄河阵", "一气化三清",
        "拈花指", "罗汉拳", "易筋经", "洗髓经", "沾衣十八跌", "雷神刀", "不死印", "造化青莲",
        "昊天镜", "诸果之因", "元始道果", "玉虚神算", "无量道体", "六极真魔", "天意刀",
        "因果刀", "玄天剑", "红尘刀", "斩道剑", "辟邪神雷", "阴阳镜", "杏黄旗",
    ]
    SIG_RE = re.compile("|".join(re.escape(s) for s in SIGNATURES))

    # Build per-volume outline accumulators
    roster_name_map = {c["id"]: c["name"] for c in roster}
    roster_alias_map = {c["id"]: c["aliases"] for c in roster}
    vol_chaps = defaultdict(list)
    vol_chars = defaultdict(Counter)
    vol_locs = defaultdict(Counter)

    poi_by_id = {p["id"]: p for p in pois}

    for vol_num, chap_title, text in chapters:
        present_chars = {}
        for cid, terms in char_terms:
            cnt = 0
            for t in terms:
                cnt += text.count(t)
            if cnt > 0:
                present_chars[cid] = cnt

        present_pois = {}
        for p in pois:
            pcnt = sum(text.count(t) for t in p["terms"])
            if pcnt > 0:
                present_pois[p["id"]] = pcnt

        # Record volume outline stats
        top_c_chap = [cid for cid, _ in sorted(present_chars.items(), key=lambda x: -x[1])[:6]]
        top_p_chap = [pid for pid, _ in sorted(present_pois.items(), key=lambda x: -x[1])[:4]]
        vol_chaps[vol_num].append({
            "chapter": chap_title,
            "char_score": sum(present_chars.values()),
            "characters": top_c_chap,
            "locations": top_p_chap,
        })
        for cid, cnt in present_chars.items():
            mentions[cid] += cnt
            chap_count[cid] += 1
            vols_seen[cid].add(vol_num)
            vol_chars[vol_num][cid] += cnt
            if cid not in first_chap:
                first_chap[cid] = f"第{vol_num}卷 · {chap_title}"
            last_chap[cid] = f"第{vol_num}卷 · {chap_title}"

        for pid, pcnt in present_pois.items():
            vol_locs[vol_num][pid] += pcnt

        # Co-occurrence among top 18 present chars (fast & clean)
        active_cids = [cid for cid, _ in sorted(present_chars.items(), key=lambda x: -x[1])[:18]]
        for i in range(len(active_cids)):
            a = active_cids[i]
            for j in range(i + 1, len(active_cids)):
                b = active_cids[j]
                w = min(present_chars[a], present_chars[b], 5)
                cooc[a][b] += w
                cooc[b][a] += w

        # Character <-> POI footprints & timeline candidates
        best_poi = max(present_pois.items(), key=lambda x: x[1])[0] if present_pois else None
        for cid, cnt in present_chars.items():
            # Lightweight realm/ranking clue detection around first mention in chapter
            pos = text.find(roster_name_map[cid])
            if pos >= 0:
                seg = text[max(0, pos - 90):min(len(text), pos + 120)]
                for rm in REALM_RE.findall(seg):
                    char_realms[cid][rm] += 1
            # Strict subject-constrained skill detection (eliminates Meng Qi co-occurrence pollution)
            c_names = [roster_name_map[cid]] + [a for a in (roster_alias_map.get(cid) or []) if len(a) >= 2]
            name_alt = "|".join(re.escape(n) for n in c_names)
            subj_pat = re.compile(rf"(?:{name_alt})[^。！？\n]{{0,18}}(?:施展|催动|使出|运起|修炼|祭起|斩出|打出|演练|领悟|悟出)[^。！？\n]{{0,18}}")
            for m_seg in subj_pat.findall(text):
                for sg in SIG_RE.findall(m_seg):
                    char_sigs[cid][sg] += 1
            vs = char_vol_stats[cid][vol_num]
            vs["chaps"] += 1
            vs["mentions"] += cnt
            if best_poi:
                vs["locs"][best_poi] += 1
            for oc in active_cids:
                if oc != cid:
                    vs["comps"][oc] += 1
            vs["kchaps"].append((cnt * (2 if best_poi else 1), chap_title))
            if present_pois:
                for pid, pcnt in present_pois.items():
                    char_locs[cid][pid] += min(cnt, pcnt, 4)
                    if pid not in char_loc_fvol[cid] or vol_num < char_loc_fvol[cid][pid]:
                        char_loc_fvol[cid][pid] = vol_num
            # Store compact timeline candidate
            tscore = cnt * (2 if best_poi else 1)
            comps = [x for x in active_cids if x != cid][:4]
            char_timeline_cands[cid].append((tscore, vol_num, chap_title, best_poi, comps))

    # Infer camp & auto-bio for discovered minor characters
    char_by_id = {c["id"]: c for c in roster}
    curated_camp_map = {c["id"]: c["camp"] for c in roster if c["camp"]}
    for c in roster:
        if not c["camp"]:
            c["camp"] = infer_camp(char_locs[c["id"]], cooc[c["id"]], curated_camp_map)

    # Build final character list (only keep characters with >= 2 mentions if minor)
    REALM_ORDER = {"彼岸": 7, "造化": 6, "传说": 5, "法身": 4, "外景": 3, "开窍": 2}
    SECRET_ORG_MAP = {
        "孟奇": "仙迹 · 元皇",
        "冲和": "仙迹",
        "陆大先生": "仙迹",
        "江芷微": "仙迹",
        "高览": "仙迹",
        "阮玉书": "仙迹",
        "寒冰仙子": "仙迹",
        "清源道长": "仙迹",
        "月光菩萨": "仙迹",
        "顽石真人": "仙迹",
        "洗月先生": "仙迹",
        "陆压": "神话",
        "何暮": "神话",
        "严无咎": "神话",
        "商水仙子": "神话",
        "金鳞仙子": "神话",
        "血婴尊者": "神话",
        "追魂魔君": "神话",
        "怜欲菩萨": "神话",
        "混元仙子": "神话",
    }
    world_tags = json.loads(WORLD_TAGS_JSON.read_text("utf-8")) if WORLD_TAGS_JSON.is_file() else {}
    characters_out = []
    for c in roster:
        cid = c["id"]
        if mentions[cid] < 2 and c["tier"] == "minor":
            continue
        # Fill auto-detected realm / ranking clue for minor characters
        realm_val = c["realm"]
        if realm_val == "未知" and char_realms[cid]:
            top_ranks = [k for k in ("天榜", "地榜", "人榜") if char_realms[cid][k] > 0]
            best_r = max((k for k in REALM_ORDER if char_realms[cid][k] > 0), key=lambda k: REALM_ORDER[k], default="")
            parts = []
            if best_r:
                parts.append(best_r)
            if top_ranks:
                parts.append(top_ranks[0])
            if parts:
                realm_val = " · ".join(parts)
        # Locations (top 12)
        locs = [
            {
                "poi_id": pid,
                "poi_name": poi_by_id[pid]["name"],
                "hits": hits,
                "first_vol": char_loc_fvol[cid].get(pid, 1),
            }
            for pid, hits in char_locs[cid].most_common(12)
            if pid in poi_by_id
        ]
        # Timeline (up to 24 milestones for core/major/supporting, 5 for minor)
        tl_cap = 5 if c["tier"] == "minor" else 24
        cands = char_timeline_cands[cid]
        # Pick top milestones per volume, then cap
        by_vol = defaultdict(list)
        for item in cands:
            by_vol[item[1]].append(item)
        picked = []
        vlist = sorted(by_vol.keys())
        per_v = max(1, min(4, tl_cap // max(1, len(vlist))))
        for v in vlist:
            top_v = sorted(by_vol[v], key=lambda x: -x[0])[:per_v]
            picked.extend(top_v)
        if len(picked) > tl_cap:
            picked = sorted(picked, key=lambda x: -x[0])[:tl_cap]
        # Restore chronological order by volume + chapter order
        chap_order = {(v, t): idx for idx, (v, t, _) in enumerate(chapters)}
        picked.sort(key=lambda x: chap_order.get((x[1], x[2]), 0))
        timeline = [
            {
                "volume": v,
                "chapter": ct,
                "poi_id": pid,
                "poi_name": poi_by_id[pid]["name"] if pid and pid in poi_by_id else None,
                "companions": [char_by_id[x]["name"] for x in comps if x in char_by_id],
            }
            for _, v, ct, pid, comps in picked
        ]

        # Relations: curated first, then top co-occurrence
        rels = []
        seen_rel = set()
        for tname, rtype in c["curated_relations"]:
            tid = alias_to_id.get(tname) or name_to_id.get(tname)
            if tid and tid != cid and tid not in seen_rel:
                seen_rel.add(tid)
                rels.append({
                    "target_id": tid,
                    "target_name": char_by_id[tid]["name"],
                    "type": rtype,
                    "weight": max(10, cooc[cid].get(tid, 0)),
                    "curated": True,
                })
        rel_cap = 10 if c["tier"] == "minor" else 16
        for tid, w in cooc[cid].most_common(20):
            if tid == cid or tid in seen_rel:
                continue
            seen_rel.add(tid)
            rels.append({
                "target_id": tid,
                "target_name": char_by_id[tid]["name"],
                "type": "同章交集",
                "weight": w,
                "curated": False,
            })
            if len(rels) >= rel_cap:
                break

        bio = c["bio"]
        v_str = f"第{min(vols_seen[cid])}—{max(vols_seen[cid])}卷" if vols_seen[cid] else "全书"
        top_l = "、".join(x["poi_name"] for x in locs[:4]) if locs else "诸界"
        top_r = "、".join(x["target_name"] for x in rels[:4]) if rels else "江湖群雄"
        if not bio:
            ep_txt = f"绰号「{'、'.join(c['aliases'])}」，" if c["aliases"] else ""
            bio = f"{ep_txt}活跃于{v_str}的原著人物（{realm_val}），常现于{top_l}，与{top_r}等有同章交集。"

        # Rich structured non-verbatim Career Overview (生平履历概述) + Volume-by-Volume Stages
        tbr = CURATED_REALM_TECHNIQUES.get(c["name"])
        if tbr:
            ordered = []
            for st_key in ("xuqi_kaiqiao", "waijing", "fashen", "chuanshuo_zaohua_bian"):
                st = tbr.get(st_key) or {}
                for cat_key in ("cuipo", "huti", "qingling", "tiaoxi"):
                    for sk in st.get(cat_key) or []:
                        if sk not in ordered:
                            ordered.append(sk)
            sigs = ordered[:10]
        else:
            sigs = [sg for sg, _ in char_sigs[cid].most_common(6)]
        sig_clause = f"常涉功法/神兵：{'、'.join(sigs)}。" if sigs else ""
        ep_clause = f"江湖称「{' / '.join(c['aliases'])}」。" if c["aliases"] else ""
        fc_txt = first_chap.get(cid, "—")
        lc_txt = last_chap.get(cid, "—")
        key_ev_titles = "；".join(f"第{t['volume']}卷《{t['chapter']}》" for t in timeline[:3])
        career_parts = [
            f"【身份与境界】隶属{c['camp']}（{c['faction']}），境界/榜单定位：{realm_val}。{ep_clause}{sig_clause}",
            f"【登场跨度】全书共登场 {chap_count[cid]} 章、累计提及 {mentions[cid]} 次；初见于 {fc_txt}，末见于 {lc_txt}。",
            f"【足迹与交集】主要活动于{top_l}等处，核心关联人物包括{top_r}。",
        ]
        if key_ev_titles:
            career_parts.append(f"【关键节点】代表性登场章节：{key_ev_titles}。")
        career_summary = "".join(career_parts)

        # Build detailed volume-by-volume career stages (cap minor to top 4 volumes for fast payload)
        MAX_ALIVE_VOL = {"char_007": 4, "char_008": 4, "char_011": 4}
        max_v = MAX_ALIVE_VOL.get(cid)
        v_items = sorted(char_vol_stats[cid].items(), key=lambda x: x[0])
        if max_v is not None:
            v_items = [(vn, vs) for vn, vs in v_items if vn <= max_v]
        if c["tier"] == "minor" and len(v_items) > 4:
            v_items = sorted(sorted(v_items, key=lambda x: -x[1]["mentions"])[:4], key=lambda x: x[0])
        career_stages = []
        for vn, vs in v_items:
            vtitle, vera, _ = VOL_META.get(vn, (f"第{vn}卷", "", ""))
            slocs = [{"poi_id": pid, "poi_name": poi_by_id[pid]["name"]} for pid, _ in vs["locs"].most_common(4) if pid in poi_by_id]
            scomps = [char_by_id[oc]["name"] for oc, _ in vs["comps"].most_common(5) if oc in char_by_id]
            top_kc = [t for _, t in sorted(vs["kchaps"], key=lambda x: -x[0])[:3]]
            loc_str = "、".join(x["poi_name"] for x in slocs) if slocs else "诸界隐秘之地"
            comp_str = "、".join(scomps) if scomps else "独立行事"
            kc_str = "、".join(f"《{t}》" for t in top_kc) if top_kc else ""
            narr = grok_narratives.get(c["name"], {}).get(str(vn)) or (
                f"在「{vtitle}」（{vera}）阶段，共登场 {vs['chaps']} 章（提及 {vs['mentions']} 次），主要现身于{loc_str}，同章交集较多的人物为{comp_str}。"
                + (f"关键节点章节包括{kc_str}。" if kc_str else "")
            )
            if cid == "char_031":
                narr = narr.replace("玄天宗冲和", "纯阳宗冲和").replace("玄天宗主", "纯阳宗掌教").replace("玄天宗", "纯阳宗")
            elif cid == "char_046":
                narr = narr.replace("江东王氏", "周郡王氏")
            career_stages.append({
                "volume": vn,
                "vol_title": vtitle,
                "era": vera,
                "chap_count": vs["chaps"],
                "mentions": vs["mentions"],
                "locations": slocs,
                "companions": scomps,
                "narrative": narr,
            })

        portrait_dir = ROOT / "assets" / "v6_bespoke" / "portraits"
        portrait_file = portrait_dir / f"{cid}.webp"
        portrait_url = f"../assets/v6_bespoke/portraits/{cid}.webp" if portrait_file.is_file() else ""
        STAGE_DEFS = {
            "char_001": [(1, 1, "真定·少林僧", "char_001_v1"), (2, 3, "狂刀苏孟", "char_001"), (4, 6, "仙迹·元皇", "char_001_v5"), (7, 8, "玉虚元始", "char_001_v7")],
            "char_002": [(1, 6, "罗教圣女", "char_002"), (7, 8, "真空白莲", "char_002_v7")],
            "char_003": [(1, 6, "洗剑天骄", "char_003"), (7, 8, "剑道彼岸", "char_003_v7")],
            "char_004": [(1, 4, "浣花剑客", "char_004"), (5, 8, "魔君血穹苍", "char_004_v5")],
            "char_005": [(1, 6, "琅琊才女", "char_005"), (7, 8, "广寒仙子", "char_005_v7")],
            "char_006": [(1, 5, "大晋魏王", "char_006"), (6, 8, "天子法身", "char_006_v6")],
            "char_007": [(1, 4, "真武弟子", "char_007"), (5, 8, "真武法身", "char_007_v6")],
            "char_008": [(1, 4, "真武女侠", "char_008"), (5, 8, "真武仙姿", "char_008_v6")],
            "char_009": [(1, 4, "玄天道童", "char_009"), (5, 8, "玄天真君", "char_009_v6")],
            "char_015": [(1, 4, "少林武僧", "char_015"), (5, 8, "金身法身", "char_015_v6")],
            "char_041": [(1, 5, "北周将军", "char_041_v3"), (6, 8, "大周人皇", "char_041")],
        }
        portrait_stages = [
            {"min_vol": lo, "max_vol": hi, "label": lbl, "url": f"../assets/v6_bespoke/portraits/{stem}.webp"}
            for lo, hi, lbl, stem in STAGE_DEFS.get(cid, [])
            if (portrait_dir / f"{stem}.webp").is_file()
        ]
        wt_info = world_tags.get(c["name"]) or {}
        wt = wt_info.get("world_type") or ("小世界" if c["camp"] == "诸天小世界" else "主世界")
        wn = wt_info.get("world_name") or ("诸天异界" if wt == "小世界" else "真实界")
        wc = wt_info.get("world_camp") or (c["camp"] if c["camp"] != "诸天小世界" else "诸天群雄")
        if cid == "char_019" or wn == "白蛇世界":
            wt, wn, wc = "主世界", "真实界", "佛门圣地"
        out_vols = sorted(v for v in vols_seen[cid] if max_v is None or v <= max_v)
        out_tl = [t for t in timeline if max_v is None or not t.get("volume") or t["volume"] <= max_v]
        characters_out.append({
            "id": cid,
            "name": c["name"],
            "aliases": c["aliases"],
            "camp": c["camp"],
            "world_type": wt,
            "world_name": wn,
            "world_camp": wc,
            "secret_org": SECRET_ORG_MAP.get(c["name"], ""),
            "faction": c["faction"],
            "realm": realm_val,
            "tier": c["tier"],
            "portrait": portrait_url,
            "portrait_stages": portrait_stages,
            "bio": bio,
            "signatures": sigs,
            "techniques_by_realm": tbr or {},
            "career_summary": career_summary,
            "career_stages": career_stages,
            "mentions": mentions[cid],
            "chapter_count": chap_count[cid],
            "volumes": out_vols,
            "first_chapter": first_chap.get(cid, ""),
            "last_chapter": last_chap.get(cid, ""),
            "locations": locs,
            "timeline": out_tl,
            "relations": rels,
        })

    # Sort characters: tier priority then mentions desc
    tier_rank = {"core": 0, "major": 1, "supporting": 2, "minor": 3}
    characters_out.sort(key=lambda x: (tier_rank.get(x["tier"], 9), -x["mentions"]))

    # Build reverse-engineered outline (9 volumes incl. extras)
    outline_out = []
    for vnum in sorted(VOL_META.keys()):
        vtitle, vera, vsummary = VOL_META[vnum]
        vlist = vol_chaps.get(vnum, [])
        top_c = [
            {"id": cid, "name": char_by_id[cid]["name"], "mentions": mcnt}
            for cid, mcnt in vol_chars[vnum].most_common(12)
            if cid in char_by_id
        ]
        top_l = [
            {"poi_id": pid, "poi_name": poi_by_id[pid]["name"], "hits": hcnt}
            for pid, hcnt in vol_locs[vnum].most_common(10)
            if pid in poi_by_id
        ]
        # Pick ~18 evenly spread high-density milestone chapters
        key_chaps = []
        if vlist:
            target_n = min(18, len(vlist))
            bucket_sz = len(vlist) / target_n
            for b in range(target_n):
                s = int(b * bucket_sz)
                e = max(s + 1, int((b + 1) * bucket_sz))
                best = max(vlist[s:e], key=lambda x: x["char_score"])
                key_chaps.append({
                    "chapter": best["chapter"],
                    "characters": [
                        {"id": cid, "name": char_by_id[cid]["name"]}
                        for cid in best["characters"] if cid in char_by_id
                    ],
                    "locations": [
                        {"poi_id": pid, "poi_name": poi_by_id[pid]["name"]}
                        for pid in best["locations"] if pid in poi_by_id
                    ],
                })
        outline_out.append({
            "volume": vnum,
            "title": vtitle,
            "era": vera,
            "chapter_count": len(vlist),
            "arc_summary": vsummary,
            "top_characters": top_c,
            "top_locations": top_l,
            "key_chapters": key_chaps,
        })

    # Build graph export (top 115 characters, strongest ~340 edges)
    g_chars = characters_out[:115]
    g_ids = {c["id"] for c in g_chars}
    g_nodes = [
        {
            "id": c["id"],
            "name": c["name"],
            "camp": c["camp"],
            "world_type": c["world_type"],
            "world_name": c["world_name"],
            "world_camp": c["world_camp"],
            "tier": c["tier"],
            "mentions": c["mentions"],
            "faction": c["faction"],
            "realm": c["realm"],
        }
        for c in g_chars
    ]
    edge_map = {}
    for c in g_chars:
        for rel in c["relations"]:
            tid = rel["target_id"]
            if tid not in g_ids:
                continue
            key = tuple(sorted((c["id"], tid)))
            prev = edge_map.get(key)
            if not prev or (rel["curated"] and not prev["curated"]) or (rel["curated"] == prev["curated"] and rel["weight"] > prev["weight"]):
                edge_map[key] = {
                    "source": key[0],
                    "target": key[1],
                    "type": rel["type"],
                    "weight": rel["weight"],
                    "curated": rel["curated"],
                }
    g_edges = sorted(edge_map.values(), key=lambda e: (-int(e["curated"]), -e["weight"]))[:340]

    camps = list(dict.fromkeys([
        "玉虚主角团", "佛门圣地", "道门昆仑", "大晋大周",
        "世家江湖", "魔门九幽", "太古彼岸", "诸天小世界",
    ]))

    world_counts = dict(Counter(c["world_type"] for c in characters_out))
    sw_counts = Counter(c["world_name"] for c in characters_out if c["world_type"] == "小世界")
    small_worlds = [{"name": k, "count": v} for k, v in sw_counts.most_common()]

    payload = {
        "meta": {
            "version": "7.2",
            "title": "一世之尊 · 人物传记、关系图谱与全书大纲",
            "total_chapters": len(chapters),
            "total_characters": len(characters_out),
            "curated_count": sum(1 for c in characters_out if c["tier"] != "minor"),
            "discovered_count": sum(1 for c in characters_out if c["tier"] == "minor"),
            "total_graph_edges": len(g_edges),
            "camps": camps,
            "world_types": ["主世界", "小世界"],
            "world_counts": world_counts,
            "small_worlds": small_worlds,
        },
        "characters": characters_out,
        "graph": {"nodes": g_nodes, "edges": g_edges},
        "outline": outline_out,
    }

    OUT_JSON.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    OUT_JS.write_text(
        "// Auto-generated by scripts/build_character_wiki.py\n"
        f"window.WIKI_DATA = {json.dumps(payload, ensure_ascii=False)};\n",
        encoding="utf-8",
    )
    js_mb = OUT_JS.stat().st_size / (1024 * 1024)
    print(f"WIKI BUILD OK: {len(characters_out)} chars ({payload['meta']['curated_count']} curated + {payload['meta']['discovered_count']} discovered) | {len(g_nodes)} graph nodes / {len(g_edges)} edges | {len(outline_out)} outline vols | web/wiki_data.js = {js_mb:.2f} MB")
    print("Sample discovered minor chars:", [x["name"] for x in characters_out if x["tier"] == "minor"][:30])


if __name__ == "__main__":
    main()
