#!/usr/bin/env node
/**
 * Deterministic generator for data/game_towns.json (3-tier coverage for all 228 WORLD_DATA POIs).
 * Strictly enforces:
 * - Canon resident anti-OOC (faction/location affinity check + no high-tier/Bian/Fashen misplacement)
 * - 3-tier classification: l2 (32) / town_page (city+town+sect) / wild_menu (wild+water+hazard)
 * - Compact payload (~180KB) using shared anchor/event templates resolved by web/game/towns.js
 * - Zero Math.random()
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

function fnv1a(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function pick(arr, seedStr, offset = 0) {
  if (!arr || !arr.length) return null;
  return arr[fnv1a(seedStr + "#" + offset) % arr.length];
}

// 1. Read-only inputs
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "web/data.js"), "utf8"), ctx);
const wd = ctx.window.WORLD_DATA;
const gi = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game_interiors.json"), "utf8"));
const trade = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game_trade.json"), "utf8"));
const wiki = JSON.parse(fs.readFileSync(path.join(ROOT, "data/character_wiki.json"), "utf8"));

const allInteriorIds = new Set([...Object.keys(wd.interior_maps || {}), ...Object.keys(gi.interior_maps || {})]);
const regionById = Object.fromEntries((wd.regions || []).map(r => [r.id, r]));

// 2. Anti-OOC canon character filter
const FORBIDDEN_REALM_RE = /彼岸|道果|造化|传说|天仙|地仙|人仙|圣人|魔佛|元始|道德|灵宝|道尊|无生|混元|大帝|古皇|妖圣|天帝|阿弥陀|菩提|如来/;
const HIGH_VIP_RE = /法身|绝顶|掌教|教主|宗主|方丈|大汗|皇帝|天皇|魔皇|菩萨/;
const FORBIDDEN_NAMES = new Set([
  "孟奇", "苏孟", "真定", "元始天尊", "魔佛", "六道轮回之主", "灵宝天尊",
  "道德天尊", "阿弥陀佛", "无生老母", "顾妖", "青帝", "伏皇", "妖皇", "东皇",
  "昊天上帝", "金皇", "道尊", "截教教主", "彼岸", "高览", "韩广", "陆大先生",
  "冲和", "空闻", "欢喜菩萨", "王思远", "苏无名", "何七", "顾小桑"
]);

const safeCanonChars = (wiki.characters || []).filter(c => {
  if (!c || !c.id || !c.name) return false;
  if (FORBIDDEN_NAMES.has(c.name)) return false;
  const realm = String(c.realm || "");
  if (FORBIDDEN_REALM_RE.test(realm)) return false;
  if (c.tier === "mythic" || c.tier === "bian") return false;
  return true;
});

const canonByName = new Map();
for (const c of safeCanonChars) {
  canonByName.set(c.name, c);
  for (const al of (c.aliases || [])) {
    if (al && !canonByName.has(al)) canonByName.set(al, c);
  }
}

function charMatchesPoi(ch, p) {
  const cf = String(ch.faction || "");
  const pf = String(p.faction || "");
  const pName = String(p.name || "").replace(/[（(][^）)]*[）)]/g, "");
  const pTokens = [
    ...pf.split(/[/·、，,s（）()]+/),
    ...pName.split(/[·s]+/)
  ].filter(t => t.length >= 2 && !/真实界|大晋|北周|江湖|散修|无|诸国|小世界/.test(t));

  if (pTokens.some(tk => cf.includes(tk))) return true;
  // Also allow if char's summary explicitly mentions the POI name
  const shortName = pName.split("·").pop() || "";
  if (shortName.length >= 2 && String(ch.summary || "").includes(shortName)) return true;
  return false;
}

// 3. Curated original resident NPC pool (36 grounded wuxia characters with region/style affinity)
const ORIGINAL_NPCS = [
  // City
  { id: "orig_npc_shen_laoban", name: "沈算盘", title: "南北杂货东家", types: ["city", "town"], style: "city", personality: "精明护短、消息灵通", faction: "商贾行会", realm: "蓄气", lines: ["客官莫看我铺面不大，官道上哪批货断了档，我比驿丞早半日知道。", "跑商最忌贪最后一成利，见风色不对，赶紧落袋为安。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_gu_shuoshu", name: "顾半仙", title: "茶肆说书先生", types: ["city", "town"], style: "city", personality: "嗜茶好古、嘴碎心热", faction: "江湖散人", realm: "蓄气", lines: ["一壶粗茶三文钱，听我讲讲法身高人一剑断江的旧事，不比干赶路强？", "城里新来的面孔我都认得，近来六扇门暗桩换了两拨，客官行事留神。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_pei_buhou", name: "裴铁面", title: "退隐老捕头", types: ["city"], style: "city", personality: "板正刚直、惜才重义", faction: "六扇门旧部", realm: "开窍", lines: ["我在衙门干了三十年，手里没沾无辜血的好汉，我便敬你三分。", "城外官道近来有黑风盗冒充镖师，夜行莫贪近路。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_lin_yaoshi", name: "林青囊", title: "济世堂坐馆郎中", types: ["city", "town"], style: "city", personality: "温润寡言、手稳心细", faction: "医道散修", realm: "蓄气", lines: ["江湖人总爱硬扛暗伤，等真气冲窍时才来求药，那可要多花三倍诊金。", "带两瓶金创散上路，关键时刻比多带一把铁刀顶用。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_he_tiejiang", name: "何大锤", title: "官坊老铁匠", types: ["city", "town"], style: "city", personality: "暴脾气、极爱兵刃", faction: "百炼坊", realm: "蓄气", lines: ["好刀要靠人养，刃口都卷成锯齿了，还指望它替你挡外景一击？", "北周卢龙铁虽贵，打出来的刀背就是比寻常熟铁多扛三成劲。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_su_niangzi", name: "苏三娘", title: "醉仙楼女掌柜", types: ["city"], style: "city", personality: "泼辣利落、八面玲珑", faction: "市井豪客", realm: "开窍", lines: ["进了我的门，不管你是世家公子还是江洋大盗，酒钱照付，闹事的自己滚出去。", "想打听城里哪位高人近来闭关？先点一坛好酒再说。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_wen_shusheng", name: "温守墨", title: "书肆老校书", types: ["city"], style: "city", personality: "迂腐却通掌故", faction: "文渊书社", realm: "凡人", lines: ["莫说武夫不读书，世家谱牒、山川志略里藏着多少前人留下的秘境线索。", "前日有位蓝衫剑客来借前朝县志，临走还留了一锭松烟墨。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_zhao_chefu", name: "赵快鞭", title: "官驿老车把式", types: ["city", "town"], style: "city", personality: "爽朗健谈、认路极准", faction: "天下车马行", realm: "蓄气", lines: ["这方圆五百里的驿道，哪段雨后塌方、哪处山坳藏匪，闭着眼我都能摸过去。", "天气转坏时宁可多歇四个时辰，也别拿干粮和腿脚跟老天爷赌气。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_qi_biaotou", name: "戚镇山", title: "威远镖局总镖头", types: ["city", "town"], style: "city", personality: "沉稳持重、重诺守信", faction: "镖行", realm: "开窍", lines: ["走镖走的是人情和脸面，到了地头先拜码头，能省去一半无谓的刀兵。", "若手里缺银子，去委托板接一趟短途押运，稳当又涨见识。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_bai_dangpu", name: "白掌柜", title: "聚宝典当朝奉", types: ["city"], style: "city", personality: "眼毒心冷、童叟无欺", faction: "典当行", realm: "凡人", lines: ["真货假货逃不过我这双老眼，便是小世界带出来的奇珍，我也敢出公道价。", "手头紧时拿多余兵刃来折银，总好过饿着肚子去闯山门。"], isOriginal: true, tag: "同人原创" },

  // Town / Pass / Port / Frontier / Desert
  { id: "orig_npc_lu_chuanfu", name: "卢老舵", title: "古渡口老船夫", types: ["town", "city"], style: "water", personality: "粗豪嗜酒、通晓水性", faction: "漕帮旧人", realm: "蓄气", lines: ["大江水急，顺风一日三百里，逆风三日挪不出十里，行船全看天色。", "江心起白雾时别催我开船，那底下藏着水妖还是沉船，谁也说不准。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_meng_shubing", name: "孟老卒", title: "边关退伍校尉", types: ["town", "city"], style: "frontier", personality: "沧桑警惕、重袍泽情", faction: "边军旧部", realm: "开窍", lines: ["关外风沙大，刀刃要常抹羊油，不然还没见着马贼先锈死了。", "当年正邪大战前夕，也是这般天色，商队稀稀拉拉的，透着一股邪性。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_chen_haishang", name: "陈浪里", title: "东海走私海商", types: ["town", "city"], style: "water", personality: "胆大狡黠、重义气", faction: "东海船帮", realm: "开窍", lines: ["海外仙山的珊瑚鲛珠运进中州，一趟就够吃三年——前提是你躲得过海眼风暴。", "港口里穿粗布短打的别小瞧，说不定哪位就是剑庄或海岛放出来的眼线。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_yan_kezhai", name: "严老板", title: "荒驿独门客栈掌柜", types: ["town"], style: "town", personality: "面冷心善、守规矩", faction: "江湖客栈", realm: "蓄气", lines: ["方圆百里就我这一盏灯，热汤馒头管够，但夜里听到门外敲门千万别乱应。", "住一晚歇透了再上路，省得半道力竭成了山贼的肥羊。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_ma_tuodui", name: "马胡子", title: "瀚海驼队大把式", types: ["town", "city"], style: "desert", personality: "豪爽直率、识星辨路", faction: "西域商队", realm: "开窍", lines: ["进沙漠前水囊和干粮宁多勿少，黑沙暴一来，金银珠宝还不如一捧淡水值钱。", "羊脂玉和胡香带去中州最抢手，换回茶叶丝绸，一去一回翻倍挣。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_wu_yishi", name: "吴驿丞", title: "镇集驿站主簿", types: ["town"], style: "town", personality: "谨小慎微、爱记账本", faction: "驿传", realm: "凡人", lines: ["过往公文和江湖悬赏都从我这儿过手，近来官道还算太平，就是委托积了不少。", "若是赶路急，驿站里备着干粮和路引，按规矩领便是。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_tang_yufu", name: "唐二丫", title: "渡头鱼市东家", types: ["town"], style: "water", personality: "伶俐爽快、眼明手快", faction: "江畔渔户", realm: "凡人", lines: ["刚出水的江鲜炖成热汤，喝完浑身暖洋洋的，比啃硬干粮舒坦多了！", "听说前几日有外景高人踏波而过，惊得整片江面的鱼半天不敢露头。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_duan_muke", name: "段百草", title: "镇集药材贩子", types: ["town"], style: "town", personality: "精于辨药、爱讨价还价", faction: "药商", realm: "蓄气", lines: ["山里采来的野参灵草，识货的当宝贝，不识货的拿去喂马，客官可要留心。", "南荒蛊草和北地老参差价最大，跑商的都知道这门道。"], isOriginal: true, tag: "同人原创" },

  // Sect
  { id: "orig_npc_jueyuan", name: "觉远知客", title: "山门知客僧", types: ["sect"], style: "buddhist", personality: "平和谦逊、深藏不露", faction: "佛门", realm: "开窍", lines: ["阿弥陀佛，施主远来辛苦。佛门清静地，还请敛去锋芒，斋堂尚有热粥。", "习武先修心，杀业过重者踏入山门，便是钟声也会令其心神不宁。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_huineng_cook", name: "慧明火工", title: "斋堂老火工僧", types: ["sect"], style: "buddhist", personality: "憨厚健谈、臂力惊人", faction: "佛门", realm: "蓄气", lines: ["别看我天天烧火切菜，挑水劈柴三十年，一身外功筋骨可不输外院武僧。", "出门在外干粮要带足，来我这儿装满素饼再下山吧。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_qingfeng_dao", name: "清风道人", title: "道观知客道长", types: ["sect"], style: "taoist", personality: "飘逸随性、喜论阴阳", faction: "道门", realm: "开窍", lines: ["福生无量天尊，居士眉宇间隐有锋锐之气，不妨在丹房静坐半日吐纳一番。", "道门重自然，破境最忌急功近利，真气圆融方能水到渠成。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_xuanhe_dan", name: "玄鹤丹师", title: "外院炼丹执事", types: ["sect"], style: "taoist", personality: "痴迷丹道、语带药香", faction: "道门", realm: "开窍", lines: ["上好的赤砂与雪莲难寻，居士若在山野得了灵药，不妨来我这儿换些丹丸。", "这炉清心丸刚出炉，最宜调理暗伤。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_xie_jianke", name: "谢青锋", title: "剑阁守剑执事", types: ["sect"], style: "sword", personality: "孤傲干脆、只认剑意", faction: "剑派", realm: "外景", lines: ["既入剑门，废话少说。拿稳你的兵刃，接我三招不退，便有资格论剑。", "好剑配明主，剑身蒙尘不是剑的错，是握剑之人失了锋芒。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_song_shijian", name: "宋小怜", title: "试剑坪弟子", types: ["sect"], style: "sword", personality: "英气好胜、嘴硬心软", faction: "剑派", realm: "蓄气", lines: ["师父让我守着剑坪，可每天光擦剑哪够过瘾？你也是闯荡江湖的，要不要切磋两手？", "听说洗剑青砥石磨出来的刃口最利，集市上可不好买。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_yan_zhangyuan", name: "严武师", title: "宗门外院教头", types: ["sect"], style: "sect", personality: "严苛干练、护短", faction: "武林宗门", realm: "开窍", lines: ["下盘不稳就想学高深招式，上了生死台第一个丢命！先把基本功扎牢。", "宗门悬赏和历练任务都在演武坪挂着，缺善功银两的自己去挑。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_fang_shuji", name: "方管事", title: "宗门庶务执事", types: ["sect"], style: "sect", personality: "精打细算、照章办事", faction: "武林宗门", realm: "蓄气", lines: ["库房里兵甲丹药一应俱全，若是本门弟子，按阶位还有折扣。", "外头江湖风云变幻，山门里的柴米油盐可一天不能断。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_yin_hufa", name: "阴九幽", title: "左道巡山护法", types: ["sect"], style: "evil", personality: "阴鸷冷笑、弱肉强食", faction: "魔道左道", realm: "外景", lines: ["正道伪君子嘴上仁义道德，背地里还不是抢地盘？到了这儿，拳头大才是规矩。", "身上杀业重了怕六扇门？呵，来黑市花点银子，有的是法子替你抹干净。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_xue_yaotong", name: "赤练娘", title: "魔门秘药管事", types: ["sect"], style: "evil", personality: "妖冶乖张、喜怒无常", faction: "魔道左道", realm: "开窍", lines: ["咯咯，敢单枪匹马走进这山门，倒有几分胆色。要不要买两瓶秘药防身？", "别乱碰坛子里的东西，沾上一滴，连开窍武者都要脱层皮。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_shi_shijia", name: "施管家", title: "世家外府大管家", types: ["sect", "city"], style: "clan", personality: "矜持体面、眼界极高", faction: "江湖世家", realm: "开窍", lines: ["世家底蕴不在一城一池，而在百年传承的功法与人脉。客官行事还须知礼。", "府中偶有外务委托，若能办得漂亮，少不了银钱与门路。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_qi_shoucang", name: "齐老阁主", title: "藏经楼守阁老者", types: ["sect"], style: "sect", personality: "淡泊睿智、点拨后辈", faction: "江湖名宿", realm: "外景", lines: ["天下武学殊途同归，莫因一招一式的得失困住眼界。", "阁中残卷虽多，能读懂几分，终究看你自己走过多少生死路。"], isOriginal: true, tag: "同人原创" },

  // Versatile wanderers
  { id: "orig_npc_feng_youxia", name: "风断云", title: "独行游侠", types: ["city", "town", "sect"], style: "any", personality: "洒脱不羁、行踪飘忽", faction: "江湖散修", realm: "开窍", lines: ["我刚从百里外赶来，听说这附近近来不太平，正准备去凑个热闹。", "独行江湖最讲究留一手退路，打得过就打，打不过脚底抹油不丢人。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_liu_yinshi", name: "柳青衣", title: "采风画师", types: ["city", "town"], style: "any", personality: "文雅好奇、善察秋毫", faction: "江湖雅客", realm: "凡人", lines: ["我走遍真实界画山川舆图，每到一处总爱听听当地老人讲古。", "这方水土的气象与别处大不相同，你若留心街巷传闻，兴许能挖出宝来。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_gong_qiaojia", name: "公输小六", title: "机关游匠", types: ["city", "town", "sect"], style: "any", personality: "机灵跳脱、痴迷奇巧", faction: "墨家遗脉", realm: "蓄气", lines: ["别看这只是个寻常渡口，底下石墩的榫卯可是前朝大匠留的手艺！", "若在秘境捡到什么怪铜片，千万别当废铁卖了。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_xu_xianshi", name: "徐半瞎", title: "街头相师", types: ["city", "town"], style: "any", personality: "神叨却偶有准语", faction: "江湖术士", realm: "蓄气", lines: ["客官印堂隐现赤光，近十日必有一场机缘或血光——别急，听我细说。", "大劫将至前，总有异象先兆，多攒些底牌准没错。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_yue_nvxia", name: "岳红裳", title: "游历女剑客", types: ["city", "town", "sect"], style: "any", personality: "仗义爽朗、疾恶如仇", faction: "江湖散修", realm: "开窍", lines: ["那些欺行霸市的恶霸最让人手痒，若遇到恶人挡道，算我一个！", "听说这片地界出产的好货在别州能翻倍卖，顺路带点也不亏。"], isOriginal: true, tag: "同人原创" },
  { id: "orig_npc_han_keshang", name: "韩客商", title: "跨州行商", types: ["city", "town"], style: "any", personality: "圆滑实在、精熟行情", faction: "行商帮", realm: "凡人", lines: ["中州茶瓷、北周烈酒、西域玉香、东海珊瑚，摸清产销两头就不愁没银子。", "如今世道不太平，行商也得练两手防身功夫才敢出远门。"], isOriginal: true, tag: "同人原创" }
];

// 4. Shared living anchor templates & event templates (keeps JSON compact)
const ANCHOR_TEMPLATES = {
  city: [
    { kind: "yi", tag: "衣", name: "百炼兵甲坊", hint: "兵刃防具·典当", u: 0.18, v: 0.72 },
    { kind: "shi", tag: "食", name: "酒楼茶肆", hint: "佳肴·补满干粮", u: 0.38, v: 0.80 },
    { kind: "zhu", tag: "住", name: "迎宾大客栈", hint: "歇息疗伤·听传闻", u: 0.64, v: 0.80 },
    { kind: "xing", tag: "行", name: "官道车马驿", hint: "路程估算·出城", u: 0.84, v: 0.72 }
  ],
  town: [
    { kind: "yi", tag: "衣", name: "集镇兵甲摊", hint: "兵甲采买·折银", u: 0.18, v: 0.72 },
    { kind: "shi", tag: "食", name: "驿道茶饭铺", hint: "热食·补满干粮", u: 0.38, v: 0.80 },
    { kind: "zhu", tag: "住", name: "官道驿栈", hint: "歇息疗伤·候天色", u: 0.64, v: 0.80 },
    { kind: "xing", tag: "行", name: "镇口车马行", hint: "路程估算·启程", u: 0.84, v: 0.72 }
  ],
  town_water: [
    { kind: "yi", tag: "衣", name: "港市杂货铺", hint: "兵甲采买·折银", u: 0.18, v: 0.72 },
    { kind: "shi", tag: "食", name: "渡头鱼肆", hint: "热食·补满干粮", u: 0.38, v: 0.80 },
    { kind: "zhu", tag: "住", name: "临江客栈", hint: "歇息疗伤·候天色", u: 0.64, v: 0.80 },
    { kind: "xing", tag: "行", name: "舟行渡口", hint: "路程估算·启程", u: 0.84, v: 0.72 }
  ],
  sect_buddhist: [
    { kind: "yi", tag: "衣", name: "寺内库房", hint: "僧衣兵刃·折银", u: 0.18, v: 0.72 },
    { kind: "shi", tag: "食", name: "佛门斋堂", hint: "素斋·补满干粮", u: 0.38, v: 0.80 },
    { kind: "zhu", tag: "住", name: "客僧禅房", hint: "挂单调息·候天色", u: 0.64, v: 0.80 },
    { kind: "xing", tag: "行", name: "山门石阶", hint: "路程估算·下山", u: 0.84, v: 0.72 }
  ],
  sect_taoist: [
    { kind: "yi", tag: "衣", name: "器阁剑库", hint: "道袍兵刃·折银", u: 0.18, v: 0.72 },
    { kind: "shi", tag: "食", name: "道观清斋", hint: "辟谷丹粮·补干粮", u: 0.38, v: 0.80 },
    { kind: "zhu", tag: "住", name: "静修丹房", hint: "打坐调息·候天色", u: 0.64, v: 0.80 },
    { kind: "xing", tag: "行", name: "山门玉阶", hint: "路程估算·出山", u: 0.84, v: 0.72 }
  ],
  sect_evil: [
    { kind: "yi", tag: "衣", name: "黑市兵库", hint: "秘器兵甲·典当", u: 0.18, v: 0.72 },
    { kind: "shi", tag: "食", name: "暗堂食肆", hint: "烈酒肉脯·补干粮", u: 0.38, v: 0.80 },
    { kind: "zhu", tag: "住", name: "隐秘石室", hint: "调息避风·候天色", u: 0.64, v: 0.80 },
    { kind: "xing", tag: "行", name: "秘道哨卡", hint: "路程估算·离坛", u: 0.84, v: 0.72 }
  ],
  sect: [
    { kind: "yi", tag: "衣", name: "执事库房", hint: "兵甲衣袍·折银", u: 0.18, v: 0.72 },
    { kind: "shi", tag: "食", name: "门派膳堂", hint: "清膳·补满干粮", u: 0.38, v: 0.80 },
    { kind: "zhu", tag: "住", name: "客院静室", hint: "歇息疗伤·听传闻", u: 0.64, v: 0.80 },
    { kind: "xing", tag: "行", name: "山门驿道", hint: "路程估算·下山", u: 0.84, v: 0.72 }
  ]
};

const EVENT_TEMPLATES = {
  city_market: {
    id: "city_market", title: "市集平息商行纷争", kind: "commission", tag: "同人原创", isOriginal: true,
    desc: "{poiName}长街茶楼外，两名外州客商因货单成色争执不下，引来不少闲汉围观起哄。",
    choices: [
      { label: "出面公道调停", hint: "银两 +22 · 善功 +8", effect: { silver: 22, merit: 8 }, resultText: "你三言两语点明货色折算的公道法子，双方各退一步，掌柜奉上谢仪。" },
      { label: "暗中记下双方透露的商路行情", hint: "善功 +6 · 银两 +10", effect: { merit: 6, silver: 10 }, resultText: "你不动声色听完争执，摸清了临近两州近期的紧俏货脉络。" }
    ]
  },
  city_teahouse: {
    id: "city_teahouse", title: "茶肆赏银听风", kind: "commission", tag: "同人原创", isOriginal: true,
    desc: "{poiName}老茶肆里说书声正酣，角落几位行脚客压低声音谈论着{faction}近期的动向。",
    choices: [
      { label: "请客一壶好茶细听端详", hint: "银两 -8 · 善功 +12 · 恢复气血", effect: { silver: -8, merit: 12, hpDelta: 15 }, resultText: "几杯清茶下肚，行脚客打开话匣，说了不少颇有价值的江湖见闻。" },
      { label: "静坐品茶恢复精神", hint: "恢复气血 · 干粮 +1", effect: { hpDelta: 20, rations: 1 }, resultText: "半盏清茶配两块茶点，赶路的疲惫消解了大半。" }
    ]
  },
  town_escort: {
    id: "town_escort", title: "镇口商队短途照应", kind: "commission", tag: "同人原创", isOriginal: true,
    desc: "一支停靠在{poiName}的货车刚修好车轴，领队怕镇外土坡有毛贼盯梢，想请位武者护送十里。",
    choices: [
      { label: "随行护送一程", hint: "银两 +26 · 善功 +6 · 略耗气血", effect: { silver: 26, merit: 6, hpDelta: -5 }, resultText: "一路平安无事，几个探头探脑的泼皮见你腰悬兵刃便知难而退，领队爽快结清酬银。" },
      { label: "替其指点避匪岔路", hint: "银两 +12 · 干粮 +2", effect: { silver: 12, rations: 2 }, resultText: "领队记下你所指的官道近路，连声道谢并赠了银钱与路途干粮。" }
    ]
  },
  town_ferry_trade: {
    id: "town_ferry_trade", title: "渡头查验过境货单", kind: "commission", tag: "同人原创", isOriginal: true,
    desc: "{poiName}码头积压了数批转运货物，管事人手不足，愿出碎银请你帮着核验封条防人夹带。",
    choices: [
      { label: "替管事逐箱核验", hint: "银两 +20 · 干粮 +2", effect: { silver: 20, rations: 2 }, resultText: "你眼力老辣，一眼识破两件假货，管事佩服不已，结清酬银并赠了路粮。" },
      { label: "顺道向船老大打听近海风向", hint: "善功 +8", effect: { merit: 8 }, resultText: "船老大说了几处近期商路冷门行情与暗礁位置。" }
    ]
  },
  sect_spar: {
    id: "sect_spar", title: "演武坪切磋印证", kind: "commission", tag: "同人原创", isOriginal: true,
    desc: "{poiName}外院演武坪上有年轻弟子正在演练招式，见你气度不凡，拱手邀你拆解几招。",
    choices: [
      { label: "点到为止切磋三合", hint: "善功 +10 · 略耗气血", effect: { merit: 10, hpDelta: -6 }, resultText: "双方点到即止，对方心服口服，奉上一份门派历练谢礼。" },
      { label: "在一旁指点步法破绽", hint: "银两 +16 · 善功 +5", effect: { silver: 16, merit: 5 }, resultText: "几句切中要害的点拨令弟子豁然开朗，执事特意备了茶水与银钱致谢。" }
    ]
  },
  sect_errand: {
    id: "sect_errand", title: "山门采买传信", kind: "commission", tag: "同人原创", isOriginal: true,
    desc: "{faction}庶务执事正为{poiName}山门急缺的一批灯油纸墨发愁，问你是否愿顺手帮着清点交接。",
    choices: [
      { label: "出手相助清点入库", hint: "银两 +20 · 干粮 +2", effect: { silver: 20, rations: 2 }, resultText: "账目清清爽爽，执事大喜，结了酬银还塞给你两包耐放的干粮。" },
      { label: "顺道打听门中近况", hint: "善功 +6", effect: { merit: 6 }, resultText: "执事边核账边透露了几桩近期江湖风声，助你看清局势。" }
    ]
  },
  wild_forage: {
    id: "wild_forage", title: "山野寻药与古碑拓印", kind: "encounter", tag: "同人原创", isOriginal: true,
    desc: "行至{poiName}一处背阴山坳，岩缝间隐见灵草幽香，旁侧半埋着一方风化古碑。",
    choices: [
      { label: "仔细采药并整理干粮", hint: "干粮 +2 · 银两 +12", effect: { rations: 2, silver: 12 }, resultText: "你在崖畔采得几株品相不错的野药，顺手补足了随身干粮。" },
      { label: "静心临摹古碑剑痕", hint: "善功 +8 · 略耗气血", effect: { merit: 8, hpDelta: -6 }, resultText: "碑面刀剑残留的意韵震得你气血微涌，却也让你对劲力运转多了一分体悟。" }
    ]
  },
  wild_hunter: {
    id: "wild_hunter", title: "荒野老猎户的避风火堆", kind: "encounter", tag: "同人原创", isOriginal: true,
    desc: "暮色渐沉，林边升起一缕青烟。一名熟悉{poiName}地形的老猎户正烤着野味，抬眼打量你的行装。",
    choices: [
      { label: "赠银十两换取小路图与热食", hint: "银两 -10 · 恢复气血 · 干粮 +3", effect: { silver: -10, hpDelta: 25, rations: 3 }, resultText: "老猎户爽快收下碎银，递来热肉干与一张标注避险山径的草图。" },
      { label: "抱拳寒暄几句继续赶路", hint: "善功 +4 · 无损耗", effect: { merit: 4 }, resultText: "你谢过好意，记下他提醒的避风口位置，趁天未全黑继续前行。" }
    ]
  },
  water_salvage: {
    id: "water_salvage", title: "江海沉木与漂流木匣", kind: "encounter", tag: "同人原创", isOriginal: true,
    desc: "{poiName}浪头拍岸，几块黑沉沉的古船木板随潮涌来，中间卡着一只铜扣斑驳的防水木匣。",
    choices: [
      { label: "运起轻功踏浪取匣", hint: "银两 +24 · 略耗气血", effect: { silver: 24, hpDelta: -8 }, resultText: "你借着退潮一瞬掠出数丈取回木匣，里头藏着几锭前朝官银与受潮商票。" },
      { label: "在岸边稳妥打捞漂浮物资", hint: "干粮 +2 · 银两 +8", effect: { rations: 2, silver: 8 }, resultText: "你不冒涉险之风，只在浅滩拾得几袋封蜡完好的海船干粮与散碎铜钱。" }
    ]
  },
  water_ferry: {
    id: "water_ferry", title: "雾中渔火问津", kind: "encounter", tag: "同人原创", isOriginal: true,
    desc: "薄雾笼罩{poiName}水面，一叶乌篷船悄然靠岸，老艄公提着油灯询问你是否要借火歇脚。",
    choices: [
      { label: "登舟喝一碗热姜汤休整", hint: "银两 -8 · 恢复气血", effect: { silver: -8, hpDelta: 28 }, resultText: "热辣姜汤驱散了满身水寒，你趁机调息半个时辰，精神大振。" },
      { label: "向艄公打听水路暗礁", hint: "善功 +6", effect: { merit: 6 }, resultText: "老艄公指点了几处潮汐规律与江湖客常走的隐蔽泊位，令你受益匪浅。" }
    ]
  },
  hazard_ruin: {
    id: "hazard_ruin", title: "险地残阵探微", kind: "encounter", tag: "同人原创", isOriginal: true,
    desc: "{poiName}断壁残垣间残留着微弱的禁制波动，碎石堆下隐约露出半截铭文残片。",
    choices: [
      { label: "小心破开外围禁制取物", hint: "善功 +12 · 银两 +18 · 消耗气血", effect: { merit: 12, silver: 18, hpDelta: -12 }, resultText: "残阵余威震伤了你的经脉，但你成功起出一枚古旧玉简与几块灵材碎屑。" },
      { label: "远观阵纹以意印证武学", hint: "善功 +7 · 无伤", effect: { merit: 7 }, resultText: "你未敢轻触核心阵眼，只在外围静观阵纹流转，倒也悟出几分借势卸力的门道。" }
    ]
  },
  hazard_camp: {
    id: "hazard_camp", title: "前人遗留的隐蔽营地", kind: "encounter", tag: "同人原创", isOriginal: true,
    desc: "在{poiName}一处背风石隙里，你发现前人探险者留下的熄灭火塘与半袋封口干粮。",
    choices: [
      { label: "借此避风调息并补给", hint: "恢复气血 · 干粮 +2", effect: { hpDelta: 22, rations: 2 }, resultText: "你在石隙中布下简易警戒，安稳打坐调息了一阵，顺手收起尚可食用的干粮。" },
      { label: "翻检石缝中留下的探路笔记", hint: "善功 +6 · 银两 +10", effect: { merit: 6, silver: 10 }, resultText: "笔记上画着此地几处险恶煞气口的方位，夹页里还藏着一张未兑现的银票。" }
    ]
  }
};

const ARCHETYPES = {
  city: { id: "city", label: "城池", tier: "town_page", desc: "州府重镇与皇朝大邑，商贾云集、衙署驿站俱全。" },
  town: { id: "town", label: "镇集", tier: "town_page", desc: "官道驿镇、关隘渡口与海港集市，南来北往消息灵通。" },
  sect: { id: "sect", label: "宗门", tier: "town_page", desc: "佛道名刹、剑派世家或左道山门，武风炽盛、门规森严。" },
  wild: { id: "wild", label: "山野", tier: "wild_menu", desc: "群山密林、荒漠草原与古道驿野，人烟稀少而奇遇暗藏。" },
  water: { id: "water", label: "水域", tier: "wild_menu", desc: "大江险渡、东海诸岛与深渊海眼，风浪无常、暗流涌动。" },
  hazard: { id: "hazard", label: "险地", tier: "wild_menu", desc: "秘境残界、九幽魔域与太古遗迹，步步杀机亦藏惊世机缘。" }
};

function classifyPoi(p) {
  const hasInt = allInteriorIds.has(p.id);
  const name = p.name || "";
  const cat = p.category || "";
  const plane = p.plane || "real";

  let townType = "city";
  if (p.id === "poi_wangchaoshi") {
    townType = "town"; // East Sea auction hub island
  } else if (cat === "imperial_city" || cat === "city" || cat === "clan") {
    townType = "city";
  } else if (cat === "sect") {
    if (/残骸|废墟|古坟|魔坟|疑冢|绝地/.test(name)) townType = "hazard";
    else townType = "sect";
  } else if (cat === "port") {
    if (/海眼|妖殿|凶海|死海|深渊|岛/.test(name) && !/港|城|镇|庄|市|渡|拍卖/.test(name)) townType = "water";
    else townType = "town";
  } else if (cat === "pass") {
    if (/关|城|镇|驿|渡|市|堡|寨|村|坊|营/.test(name)) townType = "town";
    else if (/海|江|河|湖|泽|岛|渊|滩/.test(name)) townType = "water";
    else townType = "wild";
  } else {
    if (/海|江|河|湖|泽|岛|渊|水|泉|潭|港/.test(name)) townType = "water";
    else if (/山|岭|林|谷|漠|原|峰|洞|崖|荒/.test(name) && plane === "real" && !/魔|血|鬼|煞|死|绝|坟|墓|狱/.test(name)) townType = "wild";
    else townType = "hazard";
  }

  const tier = hasInt ? "l2" : (townType === "city" || townType === "town" || townType === "sect") ? "town_page" : "wild_menu";
  return { tier, townType, hasCustomL2: hasInt };
}

function pickBackdrop(p, townType) {
  if (wd.interior_maps && wd.interior_maps[p.id]) return wd.interior_maps[p.id].image;
  if (gi.interior_maps && gi.interior_maps[p.id]) return gi.interior_maps[p.id].image;
  if (townType === "wild" || townType === "water" || townType === "hazard") return null;
  const nm = (p.name || "") + " " + (p.faction || "") + " " + (p.canon_note || "");
  const rid = p.region_id || "";
  if (townType === "sect") {
    if (/血衣|魔|罗教|素女|无常|修罗|灭天|邪|鬼|幽/.test(nm)) {
      return pick(["../assets/game/interiors/poi_xueyijiao.jpg", "../assets/game/interiors/poi_xiuluosi.jpg"], p.id);
    }
    if (/寺|禅|佛|庵|塔|雷音|金刚|少林/.test(nm)) {
      return pick(["../assets/v3/terrain/l2_shaolin_ground.jpg", "../assets/v4/terrain/l2_jingangsi_ground.jpg"], p.id);
    }
    if (/剑|庄|刀|楼|谷/.test(nm)) {
      return pick([
        "../assets/v3/terrain/l2_xijiange_ground.jpg",
        "../assets/v6_bespoke/terrain/l2_sixiushan_ground.jpg",
        "../assets/v6_bespoke/terrain/l2_donghai_jianzhuang_ground.jpg",
        "../assets/v6_bespoke/terrain/l2_huamei_ground.jpg"
      ], p.id);
    }
    return pick([
      "../assets/v3/terrain/l2_yuxugong_ground.jpg",
      "../assets/v6_bespoke/terrain/l2_yuhuang_ground.jpg",
      "../assets/v6_bespoke/terrain/l2_chunyang_ground.jpg",
      "../assets/v6_bespoke/terrain/l2_zhenwu_ground.jpg"
    ], p.id);
  }
  if (townType === "town") {
    if (rid === "zone_jiangdong" || rid === "zone_east_sea" || /渡|港|海|江|水|湾|岛/.test(nm)) {
      return pick(["../assets/v6_bespoke/terrain/l2_yuhai_ground.jpg", "../assets/v6_bespoke/terrain/l2_yicheng_ground.jpg"], p.id);
    }
    if (rid === "zone_south_wildlands") return "../assets/v6_bespoke/terrain/l2_luyang_ground.jpg";
    return pick(["../assets/v6_bespoke/terrain/l2_changchuan_ground.jpg", "../assets/v6_bespoke/terrain/l2_wenan_ground.jpg", "../assets/v6_bespoke/terrain/l2_yicheng_ground.jpg"], p.id);
  }
  if (rid === "zone_beizhou" || rid === "zone_gezhou_hexi" || rid === "zone_steppe") {
    return pick(["../assets/v4/terrain/l2_changle_ground.jpg", "../assets/v6_bespoke/terrain/l2_pingjin_ground.jpg", "../assets/v6_bespoke/terrain/l2_peijing_ground.jpg"], p.id);
  }
  if (rid === "zone_jiangdong" || rid === "zone_east_sea") {
    return pick(["../assets/v6_bespoke/terrain/l2_guangling_ground.jpg", "../assets/v4/terrain/l2_langya_ground.jpg", "../assets/v6_bespoke/terrain/l2_yuhai_ground.jpg"], p.id);
  }
  if (rid === "zone_south_wildlands") return "../assets/v6_bespoke/terrain/l2_luyang_ground.jpg";
  return pick(["../assets/v6_bespoke/terrain/l2_maoling_ground.jpg", "../assets/v6_bespoke/terrain/l2_yedu_ground.jpg", "../assets/v6_bespoke/terrain/l2_yingcheng_ground.jpg", "../assets/v6_bespoke/terrain/l2_changchuan_ground.jpg"], p.id);
}

function buildSpecialty(p) {
  const goods = trade.goods || [];
  const realGoods = goods.filter(g => !g.smallWorldOnly);
  const swGoods = goods.filter(g => g.smallWorldOnly);
  const rid = p.region_id || "";

  let buyLow = realGoods.filter(g => (g.originPois || []).includes(p.id)).map(g => g.id);
  if (buyLow.length < 2) {
    buyLow = buyLow.concat(realGoods.filter(g => g.originZone === rid && !buyLow.includes(g.id)).map(g => g.id));
  }
  if (!buyLow.length && p.plane !== "real") {
    buyLow = [pick(swGoods, p.id, 1).id, pick(swGoods, p.id, 2).id].filter((v, i, a) => v && a.indexOf(v) === i);
  }
  if (!buyLow.length) buyLow = [pick(realGoods, p.id, 3).id];
  buyLow = buyLow.slice(0, 2);

  let sellHigh = realGoods.filter(g => (g.demandZones || []).includes(rid) && !buyLow.includes(g.id)).map(g => g.id);
  if (!sellHigh.length) sellHigh = realGoods.filter(g => !buyLow.includes(g.id)).slice(0, 3).map(g => g.id);
  const pickedHigh = [];
  if (sellHigh.length) pickedHigh.push(pick(sellHigh, p.id, 4));
  if (sellHigh.length > 1) {
    const second = sellHigh.find(id => id !== pickedHigh[0] && id === pick(sellHigh, p.id, 5)) || sellHigh.find(id => id !== pickedHigh[0]);
    if (second) pickedHigh.push(second);
  }

  const gMap = Object.fromEntries(goods.map(g => [g.id, g.name]));
  const lowNames = buyLow.map(id => gMap[id]).filter(Boolean).join("、");
  const highNames = pickedHigh.map(id => gMap[id]).filter(Boolean).join("、");
  const isHub = (trade.pricing?.hubPois || []).includes(p.id);
  const note = isHub
    ? `商贸大埠：本地${lowNames}货源充足，外地${highNames}在此溢价颇高。`
    : `本地常以${lowNames}价平易购，运来${highNames}则颇受商行欢迎。`;

  return { buyLow, sellHigh: pickedHigh, priceBias: isHub ? 1.07 : (p.category === "imperial_city" ? 1.05 : 1.0), note };
}

function selectResidents(p, townType) {
  const residents = [];
  const usedIds = new Set();

  // Strict faction/location-affinity canon candidates
  const candidates = [];
  for (const figName of (p.key_figures || [])) {
    const ch = canonByName.get(figName);
    if (!ch || candidates.some(x => x.id === ch.id)) continue;
    if (charMatchesPoi(ch, p)) candidates.push(ch);
  }
  for (const ch of safeCanonChars) {
    if (candidates.length >= 6) break;
    if (candidates.some(x => x.id === ch.id)) continue;
    if (HIGH_VIP_RE.test(String(ch.realm || ""))) continue;
    if (charMatchesPoi(ch, p)) candidates.push(ch);
  }

  if (candidates.length) {
    const first = candidates[fnv1a(p.id + ":c1") % Math.min(candidates.length, 4)];
    if (first) {
      usedIds.add(first.id);
      const fac = first.faction || p.faction || "本地势力";
      const lines = [
        `${p.name}这一带的风向近来颇有变动，${fac}同道多有戒备。`,
        `道友既来到${p.name}，不妨多留意附近传闻，摸清本地规矩再行事。`,
        `修行之道急不得，我在${p.name}驻足这些时日，倒也悟出几分火候。`
      ];
      residents.push({
        kind: "canon", charId: first.id, name: first.name,
        title: first.faction || p.faction || "江湖人物", realm: first.realm || "",
        line: pick(lines, first.id + ":" + p.id, 1), isOriginal: false
      });
    }
    if (candidates.length > 1 && (fnv1a(p.id + ":c2flag") % 2 === 0)) {
      const rest = candidates.filter(c => !usedIds.has(c.id));
      const second = rest[fnv1a(p.id + ":c2") % Math.min(rest.length, 4)];
      if (second) {
        usedIds.add(second.id);
        residents.push({
          kind: "canon", charId: second.id, name: second.name,
          title: second.faction || p.faction || "江湖人物", realm: second.realm || "",
          line: `若要在${p.name}置办物事或打探门路，切记先看清天色与局势。`, isOriginal: false
        });
      }
    }
  }

  const targetCount = (townType === "city" || townType === "sect") ? 2 : (fnv1a(p.id + ":cnt") % 2 === 0 ? 2 : 1);
  if (residents.length < targetCount) {
    const nm = (p.name || "") + " " + (p.faction || "");
    const rid = p.region_id || "";
    let stylePref = null;
    if (townType === "sect" || /血衣|魔|罗教|素女|无常|修罗|灭天|邪|鬼|幽/.test(nm)) {
      if (/血衣|魔|罗教|素女|无常|修罗|灭天|邪|鬼|幽/.test(nm)) stylePref = "evil";
      else if (/寺|禅|佛|庵|塔|雷音|金刚|少林/.test(nm)) stylePref = "buddhist";
      else if (/观|道|宫|玄|真武|纯阳|玉虚/.test(nm)) stylePref = "taoist";
      else if (/剑|庄|刀/.test(nm)) stylePref = "sword";
      else stylePref = "sect";
    } else if (rid === "zone_hanhai") {
      stylePref = "desert";
    } else if (rid === "zone_steppe" || rid === "zone_gezhou_hexi") {
      stylePref = "frontier";
    } else if (rid === "zone_east_sea" || /渡|港|海|江|岛/.test(nm)) {
      stylePref = "water";
    } else if (p.category === "clan") {
      stylePref = "clan";
    }

    const effType = (townType === "city" || townType === "town" || townType === "sect") ? townType : "city";
    let pool = ORIGINAL_NPCS.filter(n =>
      (n.style === stylePref) || (n.types.includes(effType) && (n.style === "any" || n.style === effType))
    );
    if (!pool.length) pool = ORIGINAL_NPCS.filter(n => n.types.includes(effType));
    if (!pool.length) pool = ORIGINAL_NPCS;

    let tries = 0;
    while (residents.length < targetCount && tries < 10) {
      const npc = pick(pool, p.id + ":orig", tries++);
      if (!npc || usedIds.has(npc.id)) continue;
      usedIds.add(npc.id);
      residents.push({
        kind: "original", npcId: npc.id, name: npc.name,
        title: npc.title, realm: npc.realm,
        line: pick(npc.lines, p.id + ":" + npc.id, 0),
        isOriginal: true, tag: "同人原创"
      });
    }
  }
  return residents;
}

function anchorStyleFor(p, townType) {
  const nm = (p.name || "") + " " + (p.faction || "");
  if (townType === "sect") {
    if (/血衣|魔|罗教|素女|无常|修罗|灭天|邪|鬼|幽/.test(nm)) return "sect_evil";
    if (/寺|禅|佛|庵|塔|雷音|金刚|少林/.test(nm)) return "sect_buddhist";
    if (/观|道|宫|玄|真武|纯阳|玉虚/.test(nm)) return "sect_taoist";
    return "sect";
  }
  if (townType === "town") {
    return /渡|港|海|江|水|湾|岛/.test(nm) ? "town_water" : "town";
  }
  return "city";
}

function eventIdsFor(p, townType, tier) {
  if (tier === "wild_menu") {
    if (townType === "wild") return ["wild_forage", "wild_hunter"];
    if (townType === "water") return ["water_salvage", "water_ferry"];
    return ["hazard_ruin", "hazard_camp"];
  }
  if (townType === "sect") return ["sect_spar", "sect_errand"];
  if (townType === "town") return /渡|港|海|江|岛/.test(p.name || "") ? ["town_ferry_trade", "town_escort"] : ["town_escort"];
  return ["city_market", "city_teahouse"];
}

function buildRumors(p, townType, specialty, tier) {
  const reg = regionById[p.region_id];
  const regName = reg ? reg.name.split("·")[0] : "江湖";
  const fac = p.faction || "本地各方";
  const gMap = Object.fromEntries((trade.goods || []).map(g => [g.id, g.name]));
  const lowName = gMap[specialty.buyLow[0]] || "本地土产";
  const highName = gMap[specialty.sellHigh[0]] || "外州紧俏货";
  const canonNote = String(p.canon_note || "").replace(/[（(][^）)]*L2[^）)]*[）)]/gi, "").trim();

  if (tier === "wild_menu") {
    const pool = {
      wild: [
        `山中樵夫传言，${p.name}深处每逢雨雾天便有古碑微光，偶有散修在石缝里拾得前人遗物。`,
        `过往商队提及，${p.name}一带近来山匪与妖兽出没频仍，独行武者须备足干粮与金创药。`,
        `${regName}老猎户说，${p.name}背阴坡常生百年灵草，只是多半有凶禽猛兽守着。`
      ],
      water: [
        `老船夫低声提醒，${p.name}水面看似平静，实则暗流湍急，唯有识水性的老舵手敢在雾天行舟。`,
        `听闻近来有海外散修在${p.name}附近打捞出前朝沉船木匣，引得不少江湖客暗中窥伺。`,
        `${regName}渔民相传，${p.name}潮落之时礁石间偶现灵光，却也常有水妖借浪袭船。`
      ],
      hazard: [
        `曾在${p.name}外围侥幸脱身的武者言道，此地残存古阵与煞气，未至${p.recommended_realm || "开窍"}莫轻易深入。`,
        `江湖密闻称，${p.name}与诸天秘境气机隐隐相连，每逢大劫前夕便有异象浮现。`,
        `${fac}曾派人探查${p.name}，带回几块刻满古篆的残碑，却对碑文内容讳莫如深。`
      ]
    };
    const rText = canonNote.length >= 16 && (fnv1a(p.id + ":wr") % 2 === 0)
      ? `行脚客谈起${p.name}：${canonNote.slice(0, 62)}${canonNote.length > 62 ? "……" : ""}`
      : pick(pool[townType] || pool.hazard, p.id, 1);
    return [{ text: rText, tag: ARCHETYPES[townType].label + "见闻" }];
  }

  const rumors = [];
  if (canonNote.length >= 12) {
    rumors.push({ text: `本地掌故：${canonNote.slice(0, 74)}${canonNote.length > 74 ? "……" : ""}`, tag: "风土掌故" });
  } else {
    rumors.push({ text: `${p.name}扼守${regName}要冲，${fac}在此经营多年，过往武林中人多会在此落脚打探风声。`, tag: "风土掌故" });
  }
  rumors.push({ text: `行商口风：近来${p.name}的${lowName}货色齐整、价钱公道；若运来${highName}，商行多半愿出高价收下。`, tag: "商路行情" });
  const extraPool = [
    `茶肆暗语：听说${regName}近来六道任务频发，不少散修都在暗中攒善功、备丹药，不敢轻易招惹${fac}。`,
    `坊间异闻：前几日夜里有人见一道剑光掠过${p.name}上空，城中各大势力顿时紧张了不少。`,
    `江湖消息：${p.name}附近官道与偏径近来风声不一，赶路前先在客栈或驿站问清天色与路况，能少吃许多暗亏。`,
    `旧闻新提：老一辈常说${fac}在${p.name}留有不传之秘，但凡尘武者若无足够声望或实力，连门槛都摸不到。`
  ];
  rumors.push({ text: pick(extraPool, p.id, 7), tag: "江湖传闻" });
  return rumors;
}

// 5. Generate
const towns = {};
const stats = {
  totalBasePois: wd.pois.length,
  tiers: { l2: 0, town_page: 0, wild_menu: 0 },
  byType: { city: 0, town: 0, sect: 0, wild: 0, water: 0, hazard: 0 },
  canonResidentSlots: 0,
  originalResidentSlots: 0,
  uniqueCanonNpcs: new Set(),
  uniqueOriginalNpcs: new Set()
};

function makeEntry(p, isBasePoi) {
  const { tier, townType, hasCustomL2 } = classifyPoi(p);
  const reg = regionById[p.region_id];
  const specialty = buildSpecialty(p);
  const rumors = buildRumors(p, townType, specialty, tier);
  const eventIds = eventIdsFor(p, townType, tier);

  const entry = {
    id: p.id,
    name: p.name,
    tier,
    townType,
    regionId: p.region_id || "",
    regionName: reg ? reg.name : "",
    plane: p.plane || "real",
    faction: p.faction || "",
    hasCustomL2,
    subtitle: (p.canon_note && String(p.canon_note).trim())
      ? String(p.canon_note).replace(/[（(][^）)]*L2[^）)]*[）)]/gi, "").trim().slice(0, 56)
      : `${reg ? reg.name.split("·")[0] : "真实界"} · ${ARCHETYPES[townType].label}`,
    rumors,
    eventIds
  };

  if (tier === "l2" || tier === "town_page") {
    const residents = selectResidents(p, townType);
    entry.backdrop = pickBackdrop(p, townType);
    entry.specialty = specialty;
    entry.residents = residents;
    if (tier === "town_page") {
      entry.anchorStyle = anchorStyleFor(p, townType);
    }
    if (isBasePoi) {
      for (const r of residents) {
        if (r.kind === "canon") { stats.canonResidentSlots++; stats.uniqueCanonNpcs.add(r.charId); }
        else { stats.originalResidentSlots++; stats.uniqueOriginalNpcs.add(r.npcId); }
      }
    }
  }

  if (isBasePoi) {
    stats.tiers[tier]++;
    stats.byType[townType]++;
  }
  return entry;
}

for (const p of wd.pois) towns[p.id] = makeEntry(p, true);
for (const gp of (gi.game_pois || [])) {
  if (!towns[gp.id]) towns[gp.id] = makeEntry(gp, false);
}

const out = {
  meta: {
    version: 1,
    scope: "3-tier coverage for all 228 WORLD_DATA POIs (+ game_pois)",
    tiers: stats.tiers,
    byType: stats.byType,
    uniqueCanonNpcs: stats.uniqueCanonNpcs.size,
    uniqueOriginalNpcs: stats.uniqueOriginalNpcs.size
  },
  archetypes: ARCHETYPES,
  anchorTemplates: ANCHOR_TEMPLATES,
  eventTemplates: EVENT_TEMPLATES,
  originalNpcs: Object.fromEntries(ORIGINAL_NPCS.map(n => [n.id, n])),
  towns
};

const outPath = path.join(ROOT, "data/game_towns.json");
fs.writeFileSync(outPath, JSON.stringify(out), "utf8");
const sizeKB = (fs.statSync(outPath).size / 1024).toFixed(1);
console.log("Generated compact data/game_towns.json:", sizeKB, "KB");
console.log("Summary:", JSON.stringify({
  totalBasePois: stats.totalBasePois,
  totalEntries: Object.keys(towns).length,
  tiers: stats.tiers,
  byType: stats.byType,
  canonResidentSlots: stats.canonResidentSlots,
  originalResidentSlots: stats.originalResidentSlots,
  uniqueCanonNpcs: stats.uniqueCanonNpcs.size,
  uniqueOriginalNpcs: stats.uniqueOriginalNpcs.size
}, null, 2));

// Quick anti-OOC spot check on previously flagged POIs
for (const id of ["poi_jinzhang", "poi_lulong", "poi_wangchaoshi", "poi_lihuadao", "poi_shaolin", "poi_bayangu"]) {
  const t = towns[id];
  if (!t) continue;
  console.log("CHECK", id, "|", t.tier, "|", t.townType, "| residents:", (t.residents || []).map(r => r.name + "(" + r.kind + "/" + r.title + ")").join(", "));
}

