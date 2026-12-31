#!/usr/bin/env python3
"""Extract 《一世之尊》 full novel into per-volume UTF-8 files and build canon_index.json."""
import json
import os
import re
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAR_PATH = os.environ.get("NOVEL_RAR_PATH", "")
INNER_NAME = "《一世之尊》（精校版全本）作者：爱潜水的乌贼.txt"
OUT_DIR = ROOT / "data" / "novel"

VOL_RE = re.compile(r'^(第[一二三四五六七八九十]+卷\s+.+)$')
CHAP_RE = re.compile(r'^(第[一二三四五六七八九十百千万0-9]+章\s*.*)$')
EXTRA_RE = re.compile(r'^(番外[一二三四五六七八九十]*\s*.*)$')

CANON_ENTITIES = {
    "regions_cities": [
        "神都", "茂陵", "江东", "琅琊", "清河", "北周", "长乐", "草原", "西凉",
        "桓州", "葛州", "陇西", "河西", "河东", "西域", "死亡瀚海", "流沙集",
        "葬神山", "南荒", "东海", "海外", "昆仑", "西极", "大晋", "大魏", "大齐",
        "大周", "漠北", "塞外", "大草原", "安平", "平阳", "南阳", "襄阳", "洛阳",
        "长安", "晋阳", "广陵", "金陵", "姑苏", "临安", "建康", "青州", "扬州",
        "荆州", "凉州", "幽州", "并州", "冀州", "豫州", "雍州", "益州", "交州",
        "徐州", "兖州", "梁州", "沧州", "朔方", "雁门", "玉门", "敦煌", "瀚海",
        "少华山", "少室山", "嵩山", "华山", "泰山", "峨眉", "终南", "蜀山", "天山",
        "北漠", "雪山", "瀚海城", "白水", "黑水", "渭水", "黄河", "长江", "东海龙宫",
        "归墟", "蓬莱", "方丈", "瀛洲", "碧游", "灵台方寸山", "武夷", "青城",
        "苍梧", "云梦", "巫山", "五指山", "火焰山", "圣火山", "魔坟", "葬帝谷",
        "落日峰", "黑水河", "金帐", "王庭", "铁浮屠", "草原王庭", "瀚海荒漠",
    ],
    "sects_clans": [
        "少林", "少林寺", "金刚寺", "洗剑阁", "真武山", "武当", "玉虚宫", "碧游宫",
        "昆仑山", "菩提院", "达摩院", "藏经阁", "杂役院", "武僧院", "大雄宝殿",
        "舍利塔林", "琅琊阮氏", "清河崔氏", "神都王氏", "南宫", "东海蓬莱",
        "魔教", "魔宗", "六道魔教", "天魔宗", "大魔神", "真空家乡", "无生教",
        "罗教", "六扇门", "捕神", "神侯府", "人皇", "皇城", "大晋皇朝", "北周皇朝",
        "太清", "上清", "玉清", "天庭", "九重天", "九幽", "阿修罗", "妖族", "妖圣",
        "佛门", "大雷音寺", "灵山", "阿弥陀佛", "菩提", "纯阳宗", "玄天宗",
        "太上宗", "北周皇室", "王氏", "崔氏", "阮氏", "陆氏", "苏氏", "赵氏",
        "高氏", "孟氏", "司空", "江氏", "谢氏", "卢氏", "郑氏", "裴氏",
    ],
    "small_worlds": [
        "隐皇堡", "轮回空间", "六道轮回", "死亡任务", "西游", "封神", "黑山老妖",
        "剑皇", "陆观", "朵儿察", "魔坟", "圣火山", "十二相神", "少华山",
        "碧游宫", "绝刀", "真武", "阿修罗", "真空家乡", "地球", "风云", "神雕",
        "天龙", "仙剑", "诛仙", "聊斋", "三国", "白蛇", "倩女", "笑傲", "倚天",
        "射雕", "中古", "上古", "太古", "洪荒", "纪元", "天庭遗迹", "灵山遗迹",
        "大雷音寺", "南荒秘境", "海眼", "蓬莱仙岛", "鬼市", "黄泉", "忘川",
        "血海", "地府", "幽冥", "八景宫", "首阳山", "兜率宫", "玉京", "凌霄",
        "天宫", "紫微", "南天门", "北极", "天河", "瑶池", "蟠桃", "兜率",
        "绝仙", "诛仙阵", "万仙阵", "朝歌", "西岐", "陈塘关", "牧野", "孟津",
        "花果山", "水帘洞", "火焰山", "小雷音寺", "兰若寺", "郭北县", "金华",
    ],
    "characters": [
        "孟奇", "苏孟", "江芷微", "齐正言", "阮玉书", "张远山", "顾小桑",
        "高览", "罗胜衣", "符真真", "清景", "葛怀恩", "柯碧君", "赵恒",
        "王思远", "苏无名", "陆大先生", "冲和", "玄悲", "空闻", "玄苦",
        "真定", "真慧", "真永", "真观", "真常", "顾尔多", "陆观", "朵儿察",
        "安国邪", "韩广", "魔佛", "阿难", "元始天尊", "道德天尊", "灵宝天尊",
        "无生老母", "金皇", "彼岸", "人皇", "妖圣", "天帝", "昊天", "青帝",
        "魔皇", "黄泉", "冥皇", "邪王", "剑皇", "霸王", "雷神", "玄女",
    ],
}

DIR_RE = re.compile(r'(东|西|南|北|万里|千里|百里|位于|坐落|地处|距离|相距|边境|交界|之中|之外|尽头)')


def main():
    rar_path = sys.argv[1] if len(sys.argv) > 1 else RAR_PATH
    if not rar_path:
        print("Usage: NOVEL_RAR_PATH=/path/to/novel.rar python3 scripts/extract_novel_canon.py", file=sys.stderr)
        return 1
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    print(f"Extracting {INNER_NAME} from {rar_path}...")
    proc = subprocess.run(["bsdtar", "-xOf", rar_path, INNER_NAME], capture_output=True, check=True)
    text = proc.stdout.decode("gb18030", errors="replace")
    lines = text.splitlines()
    print(f"Decoded {len(text):,} chars, {len(lines):,} lines.")

    # Locate volumes & extras
    vol_starts = []
    extra_start = None
    for i, raw in enumerate(lines):
        s = raw.strip()
        if VOL_RE.match(s) and len(s) < 40:
            vol_starts.append((i, s))
        elif s == "番外" and extra_start is None:
            extra_start = i

    print(f"Found {len(vol_starts)} volumes, extra_start={extra_start}")
    volumes_meta = []
    for idx, (st, title) in enumerate(vol_starts):
        en = vol_starts[idx + 1][0] if idx + 1 < len(vol_starts) else (extra_start if extra_start else len(lines))
        vol_lines = lines[st:en]
        vol_num = idx + 1
        # Save full volume file or split vol3 & vol4 in half
        if vol_num in (3, 4):
            chap_positions = [j for j, l in enumerate(vol_lines) if CHAP_RE.match(l.strip())]
            mid_chap = chap_positions[len(chap_positions) // 2] if chap_positions else len(vol_lines) // 2
            for part_name, sl in (("a", vol_lines[:mid_chap]), ("b", vol_lines[mid_chap:])):
                out_file = OUT_DIR / f"vol{vol_num}_{part_name}.txt"
                out_file.write_text("\n".join(sl), encoding="utf-8")
                volumes_meta.append({
                    "file": out_file.name,
                    "volume": vol_num,
                    "part": part_name,
                    "title": f"{title} ({part_name.upper()})",
                    "lines": len(sl),
                    "chars": sum(len(x) for x in sl),
                })
        else:
            out_file = OUT_DIR / f"vol{vol_num}.txt"
            out_file.write_text("\n".join(vol_lines), encoding="utf-8")
            volumes_meta.append({
                "file": out_file.name,
                "volume": vol_num,
                "part": "full",
                "title": title,
                "lines": len(vol_lines),
                "chars": sum(len(x) for x in vol_lines),
            })

    if extra_start is not None:
        ext_lines = lines[extra_start:]
        out_file = OUT_DIR / "extras.txt"
        out_file.write_text("\n".join(ext_lines), encoding="utf-8")
        volumes_meta.append({
            "file": out_file.name,
            "volume": 9,
            "part": "extras",
            "title": "番外（11篇）",
            "lines": len(ext_lines),
            "chars": sum(len(x) for x in ext_lines),
        })

    # Scan chapter-by-chapter index
    entity_stats = {}
    all_terms = []
    for cat, names in CANON_ENTITIES.items():
        for name in names:
            if name not in entity_stats:
                entity_stats[name] = {
                    "category": cat,
                    "count": 0,
                    "first_vol": None,
                    "first_chap": None,
                    "vol_counts": defaultdict(int),
                    "samples": [],
                }
                all_terms.append(name)

    cur_vol = "序"
    cur_chap = "序"
    for raw in lines:
        s = raw.strip()
        if not s:
            continue
        if VOL_RE.match(s) and len(s) < 40:
            cur_vol = s
            continue
        if CHAP_RE.match(s) and len(s) < 60:
            cur_chap = s
            continue
        if EXTRA_RE.match(s) and len(s) < 40:
            cur_vol = "番外"
            cur_chap = s
            continue
        for term in all_terms:
            if term in s:
                st = entity_stats[term]
                c = s.count(term)
                st["count"] += c
                st["vol_counts"][cur_vol] += c
                if st["first_chap"] is None:
                    st["first_vol"] = cur_vol
                    st["first_chap"] = cur_chap
                if len(st["samples"]) < 4 and (len(st["samples"]) == 0 or DIR_RE.search(s)):
                    st["samples"].append({
                        "vol": cur_vol,
                        "chap": cur_chap,
                        "text": s[:120],
                    })

    # Serialize cleanly
    serial = {}
    for k, v in entity_stats.items():
        serial[k] = {
            "category": v["category"],
            "count": v["count"],
            "first_vol": v["first_vol"],
            "first_chap": v["first_chap"],
            "vol_counts": dict(v["vol_counts"]),
            "samples": v["samples"],
        }

    index_path = OUT_DIR / "canon_index.json"
    index_path.write_text(
        json.dumps({"volumes": volumes_meta, "entities": serial}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Wrote {len(volumes_meta)} volume files + {index_path.name}")
    # Print quick highlights of contested terms
    for key in ["少华山", "少室山", "神都", "茂陵", "桓州", "葛州", "流沙集", "死亡瀚海", "葬神山", "金刚寺", "洗剑阁", "真武山", "玉虚宫", "江芷微", "玄悲", "齐正言", "罗胜衣", "符真真", "顾小桑"]:
        info = serial.get(key)
        if info:
            print(f"  [{key}] count={info['count']} | first={info['first_vol']} / {info['first_chap']}")


if __name__ == "__main__":
    main()
