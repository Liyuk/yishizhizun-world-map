/* Auto-synced with data/game_talents.json */
var EMBEDDED_TALENTS_DATA = {"version":2,"maxActiveTalents":6,"creationRoll":{"traitCount":4,"maxRerolls":5,"slots":["positive","positive","positive_or_neutral","negative_or_neutral"]},"tiers":[{"id":"fan","name":"凡","label":"凡品","color":"#968971","bg":"rgba(150,137,113,0.14)","border":"rgba(150,137,113,0.38)","weight":42,"powerMul":1,"budgetCost":2},{"id":"liang","name":"良","label":"良品","color":"#5ea38c","bg":"rgba(94,163,140,0.15)","border":"rgba(94,163,140,0.42)","weight":30,"powerMul":1.45,"budgetCost":4},{"id":"jing","name":"精","label":"精品","color":"#5c90b8","bg":"rgba(92,144,184,0.16)","border":"rgba(92,144,184,0.44)","weight":16,"powerMul":2,"budgetCost":7},{"id":"zhen","name":"珍","label":"珍品","color":"#9e75c9","bg":"rgba(158,117,201,0.16)","border":"rgba(158,117,201,0.44)","weight":8,"powerMul":2.7,"budgetCost":11},{"id":"jue","name":"绝","label":"绝品","color":"#d4af67","bg":"rgba(212,175,103,0.16)","border":"rgba(212,175,103,0.48)","weight":3.2,"powerMul":3.5,"budgetCost":17},{"id":"shen","name":"神","label":"神品","color":"#c84b31","bg":"rgba(200,75,49,0.17)","border":"rgba(200,75,49,0.50)","weight":0.8,"powerMul":4.5,"budgetCost":26}],"equipBudgets":{"fan":{"label":"凡品","minBudget":4,"maxBudget":6,"minAffixes":1,"maxAffixes":1,"maxTier":"jing","tierWeights":{"fan":60,"liang":30,"jing":10,"zhen":0,"jue":0,"shen":0}},"liqi":{"label":"利器","minBudget":10,"maxBudget":14,"minAffixes":1,"maxAffixes":2,"maxTier":"zhen","tierWeights":{"fan":30,"liang":40,"jing":22,"zhen":8,"jue":0,"shen":0}},"baobing":{"label":"宝兵","minBudget":20,"maxBudget":32,"minAffixes":2,"maxAffixes":3,"maxTier":"jue","tierWeights":{"fan":10,"liang":28,"jing":34,"zhen":20,"jue":8,"shen":0}},"shenbing":{"label":"绝世神兵","minBudget":48,"maxBudget":68,"minAffixes":3,"maxAffixes":3,"maxTier":"shen","tierWeights":{"fan":0,"liang":10,"jing":28,"zhen":34,"jue":21,"shen":7}},"zaohua":{"label":"造化至宝","minBudget":90,"maxBudget":120,"minAffixes":3,"maxAffixes":4,"maxTier":"shen","tierWeights":{"fan":0,"liang":0,"jing":12,"zhen":30,"jue":38,"shen":20}}},"stackCaps":{"outerAtkPct":{"min":-0.25,"max":0.12},"innerAtkPct":{"min":-0.25,"max":0.12},"maxHpPct":{"min":-0.25,"max":0.12},"maxGuardPct":{"min":-0.25,"max":0.12},"speedPct":{"min":-0.2,"max":0.3},"qiRatePct":{"min":-0.2,"max":0.3},"piercePct":{"min":-0.2,"max":0.3},"dodgePct":{"min":-0.2,"max":0.3},"resistSealPct":{"min":-0.2,"max":0.3},"weaponAtkPct":{"min":-0.15,"max":0.12},"critChance":{"min":-0.05,"max":0.06},"critDmgPct":{"min":-0.15,"max":0.1},"skillPowerPct":{"min":-0.15,"max":0.08},"guardIgnorePct":{"min":0,"max":0.06},"reflectPct":{"min":0,"max":0.1},"dmgReducePct":{"min":-0.12,"max":0.05},"healMul":{"min":-0.25,"max":0.45},"meritMul":{"min":-0.15,"max":0.35},"practiceMul":{"min":-0.2,"max":0.4},"shopDiscountDelta":{"min":-0.25,"max":0.2},"rationMulDelta":{"min":-0.55,"max":0.35},"combinedOuterAtkCap":0.16},"diminishingRule":{"sameStatOnItemAllowed":false,"specialAffixDiminishAfter":2,"specialAffixDiminishFactor":0.5},"legacyMigration":{"佛缘深厚":"tr_buddha_fate","剑心通明":"tr_sword_heart","世家遗孤":"tr_clan_heir","江湖散修":"tr_jianghu_wanderer","天生神力":"tr_innate_might","气海宽阔":"tr_vast_qihai","玲珑心窍":"tr_exquisite_heart","刀骨天成":"tr_blade_bone"},"innateTraits":[{"id":"tr_innate_might","name":"天生神力","polarity":"positive","tier":"zhen","mutexGroup":"strength","rollable":true,"acquirable":false,"removable":false,"legacyName":"天生神力","desc":"自幼筋骨雄健，举鼎扛石如常，拳刀所至势大力沉。","effects":{"bili":2,"maxHpPct":0.035,"outerAtkPct":0.035},"acquireHint":"先天命格"},{"id":"tr_iron_arm","name":"猿臂蜂腰","polarity":"positive","tier":"liang","mutexGroup":"strength","rollable":true,"acquirable":false,"removable":false,"desc":"双臂修长有力，出招舒展，外功发力多出几分后劲。","effects":{"bili":1,"outerAtk":2,"piercePct":0.014},"acquireHint":"先天命格"},{"id":"tr_brute_force","name":"蛮力过人","polarity":"neutral","tier":"liang","mutexGroup":"strength","rollable":true,"acquirable":false,"removable":false,"desc":"力大却不擅精微变化，挥砍凶猛而身法略显滞重。","effects":{"bili":2,"outerAtkPct":0.028,"shenfa":-4,"dodgePct":-0.05},"acquireHint":"先天命格"},{"id":"tr_frail_limbs","name":"筋骨羸弱","polarity":"negative","tier":"liang","mutexGroup":"strength","rollable":true,"acquirable":false,"removable":true,"desc":"先天底子偏薄，负重持重兵颇为吃力，需靠横练或破境脱胎。","effects":{"bili":-5,"outerAtkPct":-0.07,"maxHpPct":-0.05},"acquireHint":"开窍破境或禅房调理可化解"},{"id":"tr_diamond_marrow","name":"洗髓灵骨","polarity":"positive","tier":"jue","mutexGroup":"constitution","rollable":true,"acquirable":true,"removable":false,"desc":"骨髓澄澈如玉，气血生生不息，受创亦能迅速复原。","effects":{"gengu":3,"maxHpPct":0.042,"healMul":0.042},"acquireHint":"先天或达摩院洗髓奇遇"},{"id":"tr_sturdy_frame","name":"皮糙肉厚","polarity":"positive","tier":"fan","mutexGroup":"constitution","rollable":true,"acquirable":true,"removable":false,"desc":"历经风霜打磨，扛击打能力远胜寻常江湖客。","effects":{"gengu":1,"maxHp":8,"dmgReducePct":0.01},"acquireHint":"先天或历经十场恶战"},{"id":"tr_glass_cannon_body","name":"玉质脆骨","polarity":"neutral","tier":"jing","mutexGroup":"constitution","rollable":true,"acquirable":false,"removable":false,"desc":"经络敏感通透，催动内劲格外凌厉，但身躯不耐重击。","effects":{"zhenqi":2,"innerAtkPct":0.032,"gengu":-5,"maxHpPct":-0.08},"acquireHint":"先天命格"},{"id":"tr_chronic_chill","name":"旧疾寒气","polarity":"negative","tier":"liang","mutexGroup":"constitution","rollable":true,"acquirable":false,"removable":true,"desc":"幼年落下的寒症，阴雨风雪天尤甚，气血运转略缓。","effects":{"gengu":-4,"maxHp":-22,"healMul":-0.1},"acquireHint":"药王院调理或服高阶疗伤丹可除"},{"id":"tr_wind_step","name":"步履生风","polarity":"positive","tier":"jing","mutexGroup":"agility","rollable":true,"acquirable":true,"removable":false,"desc":"足下轻灵飘忽，腾挪闪避间常令对手劈空。","effects":{"shenfa":2,"speedPct":0.028,"dodgePct":0.025},"acquireHint":"先天或轻功圆满领悟"},{"id":"tr_swift_shadow","name":"缩地雏形","polarity":"positive","tier":"shen","mutexGroup":"agility","rollable":true,"acquirable":false,"removable":false,"desc":"隐合太古缩地成寸之理，进退只在一瞬之间。","effects":{"shenfa":3,"speedPct":0.042,"dodgePct":0.035,"critChance":0.01},"acquireHint":"先天异数"},{"id":"tr_nimble_frail","name":"轻燕无骨","polarity":"neutral","tier":"liang","mutexGroup":"agility","rollable":true,"acquirable":false,"removable":false,"desc":"身轻如燕、闪避极佳，却难蓄重势硬碰硬。","effects":{"shenfa":2,"dodgePct":0.032,"bili":-4,"outerAtkPct":-0.05},"acquireHint":"先天命格"},{"id":"tr_heavy_foot","name":"步履沉重","polarity":"negative","tier":"fan","mutexGroup":"agility","rollable":true,"acquirable":false,"removable":true,"desc":"下盘虽稳，腾挪换步却慢上半拍。","effects":{"shenfa":-4,"speedPct":-0.06,"dodgePct":-0.05},"acquireHint":"修习轻灵身法至大成可改"},{"id":"tr_vast_qihai","name":"气海宽阔","polarity":"positive","tier":"zhen","mutexGroup":"qi_sea","rollable":true,"acquirable":false,"removable":false,"legacyName":"气海宽阔","desc":"丹田较常人宽广数分，真气浑厚绵长，护体不易枯竭。","effects":{"zhenqi":2,"maxGuardPct":0.049,"qiRatePct":0.035},"acquireHint":"先天命格"},{"id":"tr_pure_qi","name":"先天一炁","polarity":"positive","tier":"shen","mutexGroup":"qi_sea","rollable":true,"acquirable":false,"removable":false,"desc":"胎中自带一缕纯阳先天炁，内功威力与回气俱属上乘。","effects":{"zhenqi":3,"innerAtkPct":0.039,"qiRatePct":0.042},"acquireHint":"先天异数"},{"id":"tr_turbulent_qi","name":"真气躁烈","polarity":"neutral","tier":"jing","mutexGroup":"qi_sea","rollable":true,"acquirable":false,"removable":false,"desc":"真元如烈火烹油，摧破伤敌极痛，但自身护体消散更快。","effects":{"innerAtkPct":0.039,"critChance":0.014,"maxGuardPct":-0.1},"acquireHint":"先天命格"},{"id":"tr_narrow_dantian","name":"丹田狭隘","polarity":"negative","tier":"liang","mutexGroup":"qi_sea","rollable":true,"acquirable":false,"removable":true,"desc":"经脉窄细，储气有限，长战易觉后继乏力。","effects":{"zhenqi":-5,"maxGuardPct":-0.08,"qiRatePct":-0.06},"acquireHint":"点亮气海/膻中并突破开窍可扩"},{"id":"tr_exquisite_heart","name":"玲珑心窍","polarity":"positive","tier":"zhen","mutexGroup":"intellect","rollable":true,"acquirable":false,"removable":false,"legacyName":"玲珑心窍","desc":"七窍玲珑，观人出招即知破绽，学艺事半功倍。","effects":{"wuxing":2,"resistSealPct":0.042,"piercePct":0.028,"meritMul":0.08},"acquireHint":"先天命格"},{"id":"tr_eidetic","name":"过目不忘","polarity":"positive","tier":"jing","mutexGroup":"intellect","rollable":true,"acquirable":false,"removable":false,"desc":"典籍招式过眼即记，研习武学进度显著提升。","effects":{"wuxing":2,"practiceMul":0.18},"acquireHint":"先天命格"},{"id":"tr_bookworm","name":"纸上谈兵","polarity":"neutral","tier":"fan","mutexGroup":"intellect","rollable":true,"acquirable":false,"removable":false,"desc":"熟读武经通晓法理，却临阵杀伐决断略迟。","effects":{"wuxing":2,"practiceMul":0.15,"outerAtkPct":-0.05,"critChance":-0.02},"acquireHint":"先天命格"},{"id":"tr_dull_root","name":"钝根笨拙","polarity":"negative","tier":"fan","mutexGroup":"intellect","rollable":true,"acquirable":false,"removable":true,"desc":"悟性迟钝，参悟秘籍较慢，唯靠水磨工夫苦修。","effects":{"wuxing":-5,"practiceMul":-0.15},"acquireHint":"多门功法圆满后可顿悟褪去"},{"id":"tr_serene_dao","name":"道心澄明","polarity":"positive","tier":"jue","mutexGroup":"willpower","rollable":true,"acquirable":true,"removable":false,"desc":"心如古井无波，邪魅魅惑与点穴震荡皆难动摇分毫。","effects":{"dingli":3,"resistSealPct":0.053,"dmgReducePct":0.014},"acquireHint":"先天或静室参禅奇遇"},{"id":"tr_zen_mountain","name":"禅定如山","polarity":"positive","tier":"liang","mutexGroup":"willpower","rollable":true,"acquirable":true,"removable":false,"desc":"临危不乱，调息运功时极不易被外力打断。","effects":{"dingli":1,"resistSealPct":0.028,"healMul":0.028},"acquireHint":"先天或少林听经领悟"},{"id":"tr_bloodlust","name":"杀心难抑","polarity":"neutral","tier":"jing","mutexGroup":"willpower","rollable":true,"acquirable":true,"removable":true,"desc":"交手愈久杀意愈炽，暴击更狠，却难守心神抗封穴。","effects":{"critChance":0.021,"critDmgPct":0.035,"dingli":-5,"resistSealPct":-0.1},"acquireHint":"可于佛前忏悔或静室涤心化解"},{"id":"tr_restless_mind","name":"心猿意马","polarity":"negative","tier":"fan","mutexGroup":"willpower","rollable":true,"acquirable":false,"removable":true,"desc":"思绪纷杂，易被敌手虚招诱骗与封脉。","effects":{"dingli":-4,"resistSealPct":-0.08,"qiRatePct":-0.04},"acquireHint":"禅房静坐或突破境界可平复"},{"id":"tr_blade_bone","name":"刀骨天成","polarity":"positive","tier":"zhen","mutexGroup":"blade_affinity","rollable":true,"acquirable":false,"removable":false,"legacyName":"刀骨天成","desc":"握刀即有霸烈之气贯臂，刀法威力与悟性皆胜常人。","effects":{"bili":1,"weaponKinds":["blade"],"weaponAtkPct":0.049,"practiceMul":0.12},"acquireHint":"先天命格"},{"id":"tr_sever_blade","name":"断势狂刀","polarity":"positive","tier":"jue","mutexGroup":"blade_affinity","rollable":true,"acquirable":true,"removable":false,"desc":"深得一刀断流之意，挥刀斩击可撕裂敌方护体。","effects":{"weaponKinds":["blade"],"weaponAtkPct":0.042,"guardIgnorePct":0.028,"critDmgPct":0.028},"acquireHint":"先天或阿难破戒刀圆满"},{"id":"tr_reckless_chop","name":"有进无退","polarity":"neutral","tier":"liang","mutexGroup":"blade_affinity","rollable":true,"acquirable":false,"removable":false,"desc":"招招抢攻不留余地，外攻与破防俱增，闪避大减。","effects":{"outerAtkPct":0.032,"piercePct":0.021,"dodgePct":-0.08},"acquireHint":"先天命格"},{"id":"tr_blade_shy","name":"畏刃怯锋","polarity":"negative","tier":"fan","mutexGroup":"blade_affinity","rollable":true,"acquirable":false,"removable":true,"desc":"对利刃相交略有忌惮，劈砍出招失却几分决绝。","effects":{"outerAtkPct":-0.05,"piercePct":-0.05},"acquireHint":"实战胜场达 5 场后自动克服"},{"id":"tr_sword_heart","name":"剑心通明","polarity":"positive","tier":"zhen","mutexGroup":"sword_affinity","rollable":true,"acquirable":false,"removable":false,"legacyName":"剑心通明","desc":"天生剑胎，持剑对敌如臂使指，研习剑谱一日千里。","effects":{"wuxing":1,"weaponKinds":["sword","dagger"],"weaponAtkPct":0.049,"practiceMul":0.15},"acquireHint":"先天命格"},{"id":"tr_lone_sword","name":"孤峰剑骨","polarity":"positive","tier":"jue","mutexGroup":"sword_affinity","rollable":true,"acquirable":true,"removable":false,"desc":"剑势清冷孤绝，直指破绽，暴击与破防兼备。","effects":{"weaponKinds":["sword","dagger"],"weaponAtkPct":0.035,"critChance":0.021,"piercePct":0.021},"acquireHint":"先天或洗剑阁剑道奇遇"},{"id":"tr_ornate_sword","name":"华而不实","polarity":"negative","tier":"fan","mutexGroup":"sword_affinity","rollable":true,"acquirable":false,"removable":true,"desc":"招式好看却欠几分实打实的力道，破防偏弱。","effects":{"piercePct":-0.07,"skillPowerPct":-0.04},"acquireHint":"演武切磋胜 5 场后褪去"},{"id":"tr_fist_spirit","name":"拳意通神","polarity":"positive","tier":"jing","mutexGroup":"fist_affinity","rollable":true,"acquirable":true,"removable":false,"desc":"赤手空拳亦能打出雷霆暗劲，近身缠斗极占便宜。","effects":{"bili":1,"shenfa":1,"weaponKinds":["fist","dagger"],"weaponAtkPct":0.042},"acquireHint":"先天或拳掌功法圆满"},{"id":"tr_iron_palm","name":"铁砂老茧","polarity":"positive","tier":"liang","mutexGroup":"fist_affinity","rollable":true,"acquirable":true,"removable":false,"desc":"双掌久经沙石熬炼，外攻与护体皆有精进。","effects":{"outerAtk":3,"maxGuard":6,"pierce":1},"acquireHint":"先天或罗汉堂苦修获得"},{"id":"tr_soft_knuckle","name":"手腕乏力","polarity":"negative","tier":"fan","mutexGroup":"fist_affinity","rollable":true,"acquirable":false,"removable":true,"desc":"腕力稍欠，近身发劲容易泄力。","effects":{"bili":-3,"pierce":-4},"acquireHint":"臂力达 65 或演武磨砺后消失"},{"id":"tr_subdue_staff","name":"伏魔杖骨","polarity":"positive","tier":"jing","mutexGroup":"staff_affinity","rollable":true,"acquirable":true,"removable":false,"desc":"擅使禅杖长棍，扫荡八方，守中带攻稳如磐石。","effects":{"gengu":1,"weaponKinds":["staff","spear","polearm"],"weaponAtkPct":0.046,"maxGuardPct":0.021},"acquireHint":"先天或少林棍法圆满"},{"id":"tr_long_reach","name":"长兵通达","polarity":"positive","tier":"liang","mutexGroup":"staff_affinity","rollable":true,"acquirable":false,"removable":false,"desc":"一寸长一寸强，持长兵抢攻时更易打出先机。","effects":{"weaponKinds":["staff","spear","polearm"],"weaponAtkPct":0.032,"piercePct":0.017},"acquireHint":"先天命格"},{"id":"tr_clumsy_pole","name":"不擅重器","polarity":"negative","tier":"fan","mutexGroup":"staff_affinity","rollable":true,"acquirable":false,"removable":true,"desc":"持长兵转折不够圆融，攻速略滞。","effects":{"speedPct":-0.04,"bili":-2},"acquireHint":"突破开窍后自愈"},{"id":"tr_buddha_fate","name":"佛缘深厚","polarity":"positive","tier":"zhen","mutexGroup":"buddha_tao","rollable":true,"acquirable":true,"removable":false,"legacyName":"佛缘深厚","desc":"宿具慧根，与佛门法脉契合，调息疗伤与善功皆得眷顾。","effects":{"dingli":1,"healMul":0.07,"meritMul":0.12},"acquireHint":"先天或少林达摩院印可"},{"id":"tr_dao_bone","name":"道骨仙风","polarity":"positive","tier":"jue","mutexGroup":"buddha_tao","rollable":true,"acquirable":false,"removable":false,"desc":"清静自然，合乎玄门吐纳之理，内息绵延不绝。","effects":{"zhenqi":2,"wuxing":1,"qiRatePct":0.039,"innerAtkPct":0.025},"acquireHint":"先天命格"},{"id":"tr_demon_seed","name":"魔种暗藏","polarity":"neutral","tier":"zhen","mutexGroup":"buddha_tao","rollable":true,"acquirable":true,"removable":true,"desc":"心底潜伏一缕魔性，摧破凌厉异常，却令调息效用折损。","effects":{"skillPowerPct":0.042,"critChance":0.017,"healMul":-0.18,"resistSealPct":-0.06},"acquireHint":"入魔奇遇或禅院涤荡可除"},{"id":"tr_karmic_debt","name":"因果缠身","polarity":"negative","tier":"jing","mutexGroup":"buddha_tao","rollable":true,"acquirable":false,"removable":true,"desc":"前尘旧债未了，六道结算善功常被扣去一成。","effects":{"meritMul":-0.1,"dingli":-3},"acquireHint":"完成 3 次六道轮回任务后了结"},{"id":"tr_vajra_body","name":"不动明王体","polarity":"positive","tier":"jue","mutexGroup":"guard_style","rollable":true,"acquirable":true,"removable":false,"desc":"护体真气凝如钟鼎，受击时反震之力令强敌生畏。","effects":{"gengu":2,"maxGuardPct":0.042,"reflectPct":0.021,"dmgReducePct":0.017},"acquireHint":"先天或金钟罩圆满"},{"id":"tr_rebound_pulse","name":"反震奇脉","polarity":"positive","tier":"jing","mutexGroup":"guard_style","rollable":true,"acquirable":false,"removable":false,"desc":"经脉自成回旋，招架护体时可借力打力。","effects":{"maxGuard":9,"reflectPct":0.017,"resistSeal":2},"acquireHint":"先天命格"},{"id":"tr_thorn_shell","name":"以伤换伤","polarity":"neutral","tier":"liang","mutexGroup":"guard_style","rollable":true,"acquirable":false,"removable":false,"desc":"不重躲闪而专修反震与拼命打法。","effects":{"reflectPct":0.021,"outerAtkPct":0.021,"dodgePct":-0.08,"maxHpPct":-0.04},"acquireHint":"先天命格"},{"id":"tr_thin_guard","name":"护体单薄","polarity":"negative","tier":"liang","mutexGroup":"guard_style","rollable":true,"acquirable":false,"removable":true,"desc":"外放护体真气易散，面对重击较难久撑。","effects":{"maxGuardPct":-0.1,"gengu":-2},"acquireHint":"护体功法修至大成可补足"},{"id":"tr_clan_heir","name":"世家遗孤","polarity":"positive","tier":"jing","mutexGroup":"wealth","rollable":true,"acquirable":false,"removable":false,"legacyName":"世家遗孤","desc":"虽家道中落，仍通晓商道人情，怀揣祖传盘缠。","effects":{"shopDiscountDelta":-0.1,"startSilver":60,"wuxing":1},"acquireHint":"先天命格"},{"id":"tr_merchant_eye","name":"慧眼识珠","polarity":"positive","tier":"liang","mutexGroup":"wealth","rollable":true,"acquirable":true,"removable":false,"desc":"精于估价议价，市集买药置办兵刃皆能省下银两。","effects":{"shopDiscountDelta":-0.08,"startSilver":35},"acquireHint":"先天或行商奇遇"},{"id":"tr_lavish_hand","name":"挥金如土","polarity":"neutral","tier":"fan","mutexGroup":"wealth","rollable":true,"acquirable":false,"removable":false,"desc":"出手阔绰易结善缘，但买东西总比别人贵上一成。","effects":{"startSilver":90,"meritMul":0.05,"shopDiscountDelta":0.1},"acquireHint":"先天命格"},{"id":"tr_empty_purse","name":"囊中羞涩","polarity":"negative","tier":"fan","mutexGroup":"wealth","rollable":true,"acquirable":false,"removable":true,"desc":"出身寒微，身无长物，起步盘缠捉襟见肘。","effects":{"startSilver":-40,"shopDiscountDelta":0.05},"acquireHint":"积蓄银两超 300 两后洗去"},{"id":"tr_jianghu_wanderer","name":"江湖散修","polarity":"positive","tier":"jing","mutexGroup":"travel","rollable":true,"acquirable":false,"removable":false,"legacyName":"江湖散修","desc":"惯于风餐露宿、独行千里，最省干粮且步履轻快。","effects":{"rationMulDelta":-0.35,"speedPct":0.028,"shenfa":1},"acquireHint":"先天命格"},{"id":"tr_iron_sole","name":"日行千里","polarity":"positive","tier":"liang","mutexGroup":"travel","rollable":true,"acquirable":true,"removable":false,"desc":"脚力惊人，长途跋涉不易倦怠。","effects":{"rationMulDelta":-0.2,"speed":4},"acquireHint":"先天或长途跋涉获得"},{"id":"tr_pampered","name":"娇生惯养","polarity":"negative","tier":"fan","mutexGroup":"travel","rollable":true,"acquirable":false,"removable":true,"desc":"不惯风霜苦旅，赶路消耗干粮较多。","effects":{"rationMulDelta":0.25,"gengu":-2},"acquireHint":"历经十日江湖行旅后褪去"},{"id":"tr_heaven_favored","name":"鸿运当头","polarity":"positive","tier":"shen","mutexGroup":"fortune","rollable":true,"acquirable":false,"removable":false,"desc":"福缘深厚，常于绝处逢生，六道与奇遇回报俱佳。","effects":{"meritMul":0.14,"critChance":0.017,"dodgePct":0.017,"wuxing":1},"acquireHint":"先天异数"},{"id":"tr_lucky_star","name":"吉人天相","polarity":"positive","tier":"liang","mutexGroup":"fortune","rollable":true,"acquirable":false,"removable":false,"desc":"逢凶化吉，危急关头总能避开要害。","effects":{"dodgePct":0.017,"dmgReducePct":0.01,"meritMul":0.05},"acquireHint":"先天命格"},{"id":"tr_gambler_fate","name":"险中求富","polarity":"neutral","tier":"jing","mutexGroup":"fortune","rollable":true,"acquirable":false,"removable":false,"desc":"大起大落之命，暴击极痛且善功丰厚，但护体不稳。","effects":{"critChance":0.025,"critDmgPct":0.042,"meritMul":0.08,"maxGuardPct":-0.09},"acquireHint":"先天命格"},{"id":"tr_ill_starred","name":"霉星高照","polarity":"negative","tier":"liang","mutexGroup":"fortune","rollable":true,"acquirable":false,"removable":true,"desc":"流年不利，常遇波折，暴击与善功稍逊。","effects":{"critChance":-0.03,"meritMul":-0.06,"dodgePct":-0.04},"acquireHint":"少林祈福或高阶奇遇可转运"},{"id":"tr_hundred_poisons","name":"百毒不侵","polarity":"positive","tier":"zhen","mutexGroup":"alchemy","rollable":true,"acquirable":true,"removable":false,"desc":"五脏百脉对毒瘴封穴具天然抗性，战中续航极佳。","effects":{"gengu":1,"resistSealPct":0.049,"healMul":0.035},"acquireHint":"先天或试药奇遇获得"},{"id":"tr_healer_hand","name":"妙手回春","polarity":"positive","tier":"liang","mutexGroup":"alchemy","rollable":true,"acquirable":true,"removable":false,"desc":"通晓药理经络，服药与调息疗效俱增。","effects":{"wuxing":1,"healMul":0.063},"acquireHint":"先天或药王院历练获得"},{"id":"tr_medicine_reject","name":"药石难入","polarity":"negative","tier":"liang","mutexGroup":"alchemy","rollable":true,"acquirable":false,"removable":true,"desc":"体质偏怪，丹药与调息恢复效果打折扣。","effects":{"healMul":-0.15,"maxHp":-12},"acquireHint":"打通神阙穴后化解"},{"id":"tr_first_strike","name":"先手必争","polarity":"positive","tier":"jing","mutexGroup":"combat_tempo","rollable":true,"acquirable":true,"removable":false,"desc":"出手如电，抢占先机，暴击与身法速率俱佳。","effects":{"speedPct":0.032,"critChance":0.017},"acquireHint":"先天或速胜五场领悟"},{"id":"tr_counter_master","name":"后发制人","polarity":"positive","tier":"jing","mutexGroup":"combat_tempo","rollable":true,"acquirable":true,"removable":false,"desc":"沉稳观敌，待敌露破绽一击必中。","effects":{"dingli":1,"piercePct":0.028,"dmgReducePct":0.014},"acquireHint":"先天或切磋反杀领悟"},{"id":"tr_berserk_rhythm","name":"拼命三郎","polarity":"neutral","tier":"liang","mutexGroup":"combat_tempo","rollable":true,"acquirable":true,"removable":false,"desc":"舍生忘死，攻势猛烈却疏于防守。","effects":{"outerAtkPct":0.035,"innerAtkPct":0.028,"dmgReducePct":-0.07,"maxGuardPct":-0.06},"acquireHint":"先天或残血险胜领悟"},{"id":"tr_hesitant","name":"临阵迟疑","polarity":"negative","tier":"fan","mutexGroup":"combat_tempo","rollable":true,"acquirable":false,"removable":true,"desc":"初入江湖心有顾忌，出招起手略慢。","effects":{"speedPct":-0.06,"critChance":-0.02},"acquireHint":"实战胜利 3 场后褪去"},{"id":"tr_samsara_blessed","name":"六道眷顾","polarity":"positive","tier":"jue","mutexGroup":"samsara","rollable":true,"acquirable":true,"removable":false,"desc":"似与六道轮回之主隐有渊源，善功与悟性得暗中垂青。","effects":{"wuxing":2,"zhenqi":1,"meritMul":0.15,"practiceMul":0.1},"acquireHint":"先天或六道试炼奇遇"},{"id":"tr_past_life_wisdom","name":"轮回宿慧","polarity":"positive","tier":"shen","mutexGroup":"samsara","rollable":true,"acquirable":false,"removable":false,"desc":"前世残忆偶尔闪现，通晓诸界武理，内外兼修毫无滞碍。","effects":{"wuxing":2,"dingli":2,"skillPowerPct":0.032,"practiceMul":0.15},"acquireHint":"先天异数"},{"id":"tr_heaven_envy","name":"天道忌才","polarity":"neutral","tier":"zhen","mutexGroup":"samsara","rollable":true,"acquirable":false,"removable":false,"desc":"天资绝世却屡遭劫数，招式威力与悟性暴涨，气血偏薄。","effects":{"wuxing":3,"skillPowerPct":0.042,"practiceMul":0.16,"maxHpPct":-0.1,"dmgReducePct":-0.05},"acquireHint":"先天命格"},{"id":"tr_mortal_shackle","name":"凡胎未脱","polarity":"negative","tier":"jing","mutexGroup":"samsara","rollable":true,"acquirable":false,"removable":true,"desc":"尘缘束缚较重，内外功进境稍缓，须破境洗练方可脱胎。","effects":{"zhenqi":-3,"wuxing":-3,"qiRatePct":-0.06},"acquireHint":"突破开窍境后自动褪去"},{"id":"tr_battle_scarred","name":"百战余生","polarity":"positive","tier":"jing","mutexGroup":"veteran","rollable":false,"acquirable":true,"removable":false,"desc":"历经生死搏杀而不倒，气血与抗封穴自成铁律。","effects":{"gengu":1,"maxHpPct":0.025,"resistSealPct":0.028},"acquireHint":"累计赢得 8 场实战自动领悟"},{"id":"tr_frost_intent","name":"杀意凝霜","polarity":"positive","tier":"zhen","mutexGroup":"veteran","rollable":false,"acquirable":true,"removable":false,"desc":"久历厮杀凝就森寒杀意，起手即压敌胆。","effects":{"critChance":0.017,"piercePct":0.025,"outerAtkPct":0.017},"acquireHint":"累计赢得 15 场实战自动领悟"},{"id":"tr_shaolin_zen","name":"禅武合一","polarity":"positive","tier":"zhen","mutexGroup":"sect_mark","rollable":false,"acquirable":true,"removable":false,"desc":"少林禅理融入拳脚兵刃，护体、调息与定力俱得大成。","effects":{"dingli":2,"maxGuardPct":0.028,"healMul":0.042},"acquireHint":"晋升少林罗汉堂或达摩院领悟"},{"id":"tr_desert_hardened","name":"大漠风骨","polarity":"positive","tier":"jing","mutexGroup":"region_mark","rollable":false,"acquirable":true,"removable":false,"desc":"经瀚海风沙洗礼，行军省粮，内息绵长。","effects":{"gengu":1,"rationMulDelta":-0.25,"resistSealPct":0.025},"acquireHint":"完成瀚海主线历练获得"},{"id":"tr_qi_deviation_scar","name":"走火余悸","polarity":"negative","tier":"liang","mutexGroup":"injury_mark","rollable":false,"acquirable":true,"removable":true,"desc":"强行冲关留下的暗伤，提气稍滞，静养可复原。","effects":{"qiRatePct":-0.08,"zhenqi":-3},"acquireHint":"禅房歇息或突破成功后消散"},{"id":"tr_jianghu_notoriety","name":"江湖扬名","polarity":"positive","tier":"liang","mutexGroup":"repute_mark","rollable":false,"acquirable":true,"removable":false,"desc":"声名渐起于大晋武林，商贾礼遇，善功亦丰。","effects":{"shopDiscountDelta":-0.06,"meritMul":0.06,"dingli":1},"acquireHint":"完成 3 桩主支线任务后获得"}],"learnedTalents":[{"id":"lt_blade_1","name":"断势刀感","school":"blade","schoolName":"刀道","tier":"liang","unlockText":"累计实战胜 3 场，或任一刀法熟练度 ≥ 50%","unlockRule":{"type":"wins_or_art","wins":3,"artRegex":"刀","practice":50},"desc":"出刀顺势而下，中兵与刀法外攻小幅提升。","effects":{"weaponKinds":["blade"],"weaponAtkPct":0.021,"outerAtk":2}},{"id":"lt_blade_2","name":"破戒刀意","school":"blade","schoolName":"刀道","tier":"jing","unlockText":"任一刀法修炼至圆满（100%）","unlockRule":{"type":"art_master","artRegex":"刀"},"desc":"刀势如破戒狂澜，斩击无视部分护体。","effects":{"weaponKinds":["blade"],"weaponAtkPct":0.028,"guardIgnorePct":0.028,"pierce":2}},{"id":"lt_blade_3","name":"霸王绝意","school":"blade","schoolName":"刀道","tier":"jue","unlockText":"境界达开窍且刀法圆满，或累计实战胜 12 场","unlockRule":{"type":"realm_and_wins","minRealmIdx":1,"wins":12},"desc":"一刀既出有我无敌，暴击伤害与摧破威力俱增。","effects":{"critDmgPct":0.042,"skillPowerPct":0.028,"bili":2}},{"id":"lt_sword_1","name":"青锋剑感","school":"sword","schoolName":"剑道","tier":"liang","unlockText":"任一剑法熟练度 ≥ 50%，或实战胜 3 场","unlockRule":{"type":"wins_or_art","wins":3,"artRegex":"剑","practice":50},"desc":"手腕灵动，持剑刺撩精准更胜从前。","effects":{"weaponKinds":["sword","dagger"],"weaponAtkPct":0.021,"critChance":0.007}},{"id":"lt_sword_2","name":"流光剑势","school":"sword","schoolName":"剑道","tier":"jing","unlockText":"任一剑法修炼至圆满（100%）","unlockRule":{"type":"art_master","artRegex":"剑"},"desc":"剑光如电，身法速率与暴击率并进。","effects":{"weaponKinds":["sword","dagger"],"speedPct":0.021,"critChance":0.014}},{"id":"lt_sword_3","name":"太虚剑意","school":"sword","schoolName":"剑道","tier":"jue","unlockText":"境界达外景，或两门剑/短兵功法圆满","unlockRule":{"type":"realm_min","minRealmIdx":2},"desc":"无招胜有招，穿透敌防并强化摧破。","effects":{"piercePct":0.035,"skillPowerPct":0.028,"wuxing":2}},{"id":"lt_fist_1","name":"寸劲透骨","school":"fist","schoolName":"拳掌","tier":"liang","unlockText":"任一拳掌/指爪功法熟练度 ≥ 50%","unlockRule":{"type":"art_practice","artRegex":"拳|掌|指|爪|腿","practice":50},"desc":"近身寸劲爆发，破防与外攻小幅增强。","effects":{"pierce":2,"outerAtk":2,"bili":1}},{"id":"lt_fist_2","name":"罗汉伏虎","school":"fist","schoolName":"拳掌","tier":"jing","unlockText":"晋升少林外院弟子，或拳掌功法圆满","unlockRule":{"type":"sect_or_art","minSectRank":1,"artRegex":"拳|掌|指|爪|腿"},"desc":"伏虎降龙之势，近身暴击与气血兼增。","effects":{"critChance":0.014,"maxHp":10,"outerAtkPct":0.017}},{"id":"lt_fist_3","name":"无相神掌心印","school":"fist","schoolName":"拳掌","tier":"zhen","unlockText":"累计实战胜 10 场且境界达开窍","unlockRule":{"type":"realm_and_wins","minRealmIdx":1,"wins":10},"desc":"掌劲化外为内，兼顾内外双伤与招式威力。","effects":{"outerAtkPct":0.021,"innerAtkPct":0.021,"skillPowerPct":0.021}},{"id":"lt_staff_1","name":"长兵压阵","school":"staff","schoolName":"棍杖","tier":"liang","unlockText":"任一棍杖/长兵功法熟练度 ≥ 50%","unlockRule":{"type":"art_practice","artRegex":"棍|杖|枪|戟","practice":50},"desc":"长兵扫击稳重，提升护体与外攻。","effects":{"weaponKinds":["staff","spear","polearm"],"weaponAtkPct":0.021,"maxGuard":6}},{"id":"lt_staff_2","name":"伏魔禅杖诀","school":"staff","schoolName":"棍杖","tier":"jing","unlockText":"晋升少林罗汉堂弟子，或棍杖功法圆满","unlockRule":{"type":"sect_or_art","minSectRank":2,"artRegex":"棍|杖|枪|戟"},"desc":"杖影护身，反震与破防同步增强。","effects":{"reflectPct":0.014,"piercePct":0.021,"gengu":1}},{"id":"lt_staff_3","name":"定海神针势","school":"staff","schoolName":"棍杖","tier":"zhen","unlockText":"境界达外景且晋升罗汉堂或以上","unlockRule":{"type":"realm_min","minRealmIdx":2},"desc":"任尔风浪滔天，我自巍然不动。","effects":{"dmgReducePct":0.021,"maxGuardPct":0.028,"bili":1}},{"id":"lt_light_1","name":"踏雪无痕","school":"lightness","schoolName":"身法","tier":"liang","unlockText":"任一身法/轻灵功法熟练度 ≥ 50%","unlockRule":{"type":"art_practice","artRegex":"步|腿|身法|轻|影|行","practice":50},"desc":"步法轻快，提升闪避与身法速率。","effects":{"dodge":2,"speed":3,"shenfa":1}},{"id":"lt_light_2","name":"残影避锋","school":"lightness","schoolName":"身法","tier":"jing","unlockText":"任一身法/轻灵功法圆满（100%）","unlockRule":{"type":"art_master","artRegex":"步|腿|身法|轻|影|行"},"desc":"掠影生姿，大幅强化闪避与赶路省粮。","effects":{"dodgePct":0.028,"speedPct":0.021,"rationMulDelta":-0.15}},{"id":"lt_light_3","name":"缩地成寸意","school":"lightness","schoolName":"身法","tier":"zhen","unlockText":"境界达开窍且身法属性 ≥ 75","unlockRule":{"type":"realm_min","minRealmIdx":1},"desc":"咫尺天涯，身法速率与暴击率齐升。","effects":{"speedPct":0.028,"critChance":0.01,"shenfa":2}},{"id":"lt_body_1","name":"铜皮铁骨","school":"body","schoolName":"护体","tier":"liang","unlockText":"任一护体/金钟功法熟练度 ≥ 50%","unlockRule":{"type":"art_practice","artRegex":"钟|护体|金身|铁布|横练","practice":50},"desc":"筋膜坚韧，气血与护体上限提升。","effects":{"maxHp":9,"maxGuard":8,"gengu":1}},{"id":"lt_body_2","name":"金钟反震诀","school":"body","schoolName":"护体","tier":"jing","unlockText":"任一护体功法圆满（100%）","unlockRule":{"type":"art_master","artRegex":"钟|护体|金身|铁布|横练"},"desc":"金钟嗡鸣，受击反震并小幅减伤。","effects":{"maxGuardPct":0.028,"reflectPct":0.017,"dmgReducePct":0.014}},{"id":"lt_body_3","name":"金刚不坏真意","school":"body","schoolName":"护体","tier":"jue","unlockText":"晋升达摩院弟子或境界达外景","unlockRule":{"type":"sect_or_realm","minSectRank":3,"minRealmIdx":2},"desc":"身如金刚琉璃，减伤、护体与抗封穴全面跃升。","effects":{"dmgReducePct":0.025,"maxHpPct":0.028,"resistSealPct":0.035}},{"id":"lt_inner_1","name":"吐纳绵长","school":"inner","schoolName":"内功","tier":"liang","unlockText":"点亮 3 枚主窍，或任一内功熟练度 ≥ 50%","unlockRule":{"type":"acupoints_or_art","acupoints":3,"artRegex":"心法|内功|易筋|吐纳|调息|经","practice":50},"desc":"呼吸绵密深长，提气速率与真气增长。","effects":{"qiRate":2,"zhenqi":1}},{"id":"lt_inner_2","name":"百脉归元","school":"inner","schoolName":"内功","tier":"jing","unlockText":"点亮 5 枚主窍并突破至开窍境","unlockRule":{"type":"realm_min","minRealmIdx":1},"desc":"窍穴呼应，内攻与回气速率显著强化。","effects":{"innerAtkPct":0.028,"qiRatePct":0.032,"maxGuard":7}},{"id":"lt_inner_3","name":"天地交感心法","school":"inner","schoolName":"内功","tier":"jue","unlockText":"点亮全部 10 窍或境界达外景","unlockRule":{"type":"acupoints_or_realm","acupoints":10,"minRealmIdx":2},"desc":"内景外放，引动天地灵气灌体。","effects":{"innerAtkPct":0.035,"qiRatePct":0.035,"zhenqi":2}},{"id":"lt_life_1","name":"本草识药","school":"alchemy","schoolName":"医毒历练","tier":"liang","unlockText":"完成 2 桩任务，或晋升外院弟子","unlockRule":{"type":"quests_or_sect","quests":2,"minSectRank":1},"desc":"熟识药性，调息与丹药疗伤增益。","effects":{"healMul":0.042,"shopDiscountDelta":-0.05}},{"id":"lt_life_2","name":"清心辟毒","school":"alchemy","schoolName":"医毒历练","tier":"jing","unlockText":"点亮 5 枚主窍，或累计实战胜 6 场","unlockRule":{"type":"acupoints_or_wins","acupoints":5,"wins":6},"desc":"真元清冽，大幅提高抗封穴与定力。","effects":{"resistSealPct":0.042,"dingli":1}},{"id":"lt_life_3","name":"六道通识心得","school":"alchemy","schoolName":"医毒历练","tier":"zhen","unlockText":"完成 5 桩任务，或境界达开窍","unlockRule":{"type":"quests_or_realm","quests":5,"minRealmIdx":1},"desc":"洞悉诸天万界门道，善功获取与功法研习并进。","effects":{"meritMul":0.1,"practiceMul":0.12,"wuxing":1}}],"affixTemplates":[{"id":"af_outer_atk","name":"锋锐","stat":"outerAtk","kind":"flat","slots":["weaponShort","weaponMid","weaponLong"],"baseRange":[1.05,2.1],"budget":2},{"id":"af_inner_atk","name":"蕴灵","stat":"innerAtk","kind":"flat","slots":["weaponShort","weaponMid","weaponLong","treasure"],"baseRange":[1.05,2.1],"budget":2},{"id":"af_pierce","name":"透甲","stat":"pierce","kind":"flat","slots":["weaponShort","weaponMid","weaponLong"],"baseRange":[0.7,1.4],"budget":2},{"id":"af_bili","name":"雄浑","stat":"bili","kind":"flat","slots":["weaponShort","weaponMid","weaponLong","armor"],"baseRange":[0.35,1.05],"budget":3},{"id":"af_gengu","name":"固本","stat":"gengu","kind":"flat","slots":["armor","treasure"],"baseRange":[0.35,1.05],"budget":3},{"id":"af_shenfa","name":"流风","stat":"shenfa","kind":"flat","slots":["weaponShort","accessory","mask"],"baseRange":[0.35,1.05],"budget":3},{"id":"af_zhenqi","name":"聚元","stat":"zhenqi","kind":"flat","slots":["weaponMid","weaponLong","treasure","accessory"],"baseRange":[0.35,1.05],"budget":3},{"id":"af_wuxing","name":"明悟","stat":"wuxing","kind":"flat","slots":["treasure","accessory","mask"],"baseRange":[0.35,1.05],"budget":3},{"id":"af_dingli","name":"镇神","stat":"dingli","kind":"flat","slots":["armor","treasure","mask"],"baseRange":[0.35,1.05],"budget":3},{"id":"af_max_hp","name":"长生","stat":"maxHp","kind":"flat","slots":["armor","treasure"],"baseRange":[4.2,8.4],"budget":2},{"id":"af_max_guard","name":"磐石","stat":"maxGuard","kind":"flat","slots":["armor","treasure"],"baseRange":[4.2,8.4],"budget":2},{"id":"af_dodge","name":"凌波","stat":"dodge","kind":"flat","slots":["accessory","mask","armor"],"baseRange":[0.7,1.4],"budget":2},{"id":"af_speed","name":"疾影","stat":"speed","kind":"flat","slots":["weaponShort","weaponMid","accessory"],"baseRange":[1.05,2.1],"budget":2},{"id":"af_qi_rate","name":"生息","stat":"qiRate","kind":"flat","slots":["treasure","accessory"],"baseRange":[0.7,1.4],"budget":2},{"id":"af_resist_seal","name":"辟邪","stat":"resistSeal","kind":"flat","slots":["armor","treasure","mask"],"baseRange":[1.05,2.1],"budget":2},{"id":"af_crit_chance","name":"诛心","stat":"critChance","kind":"pct","slots":["weaponShort","weaponMid","weaponLong","accessory"],"baseRange":[0.0052,0.0087],"budget":4,"minTier":"liang"},{"id":"af_crit_dmg","name":"裂魂","stat":"critDmgPct","kind":"pct","slots":["weaponShort","weaponMid","weaponLong","mask"],"baseRange":[0.0105,0.0175],"budget":4,"minTier":"liang"},{"id":"af_guard_ign","name":"破罡","stat":"guardIgnorePct","kind":"pct","slots":["weaponMid","weaponLong"],"baseRange":[0.007,0.0123],"budget":5,"minTier":"jing"},{"id":"af_skill_pow","name":"绝伦","stat":"skillPowerPct","kind":"pct","slots":["weaponShort","weaponMid","weaponLong","treasure"],"baseRange":[0.007,0.0123],"budget":5,"minTier":"jing"},{"id":"af_reflect","name":"反震","stat":"reflectPct","kind":"pct","slots":["armor","mask"],"baseRange":[0.0052,0.0087],"budget":4,"minTier":"liang"},{"id":"af_dmg_reduce","name":"金刚","stat":"dmgReducePct","kind":"pct","slots":["armor","treasure"],"baseRange":[0.0052,0.0087],"budget":5,"minTier":"jing"},{"id":"af_merit_mul","name":"福泽","stat":"meritMul","kind":"pct","slots":["accessory","treasure"],"baseRange":[0.02,0.04],"budget":4,"minTier":"liang"}]};
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    var fs = require("fs");
    var path = require("path");
    var jsonPath = path.resolve(__dirname, "../../data/game_talents.json");
    var data = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
    module.exports = factory(data);
  } else {
    var api = factory(EMBEDDED_TALENTS_DATA);
    root.GameTalents = api;
    if (typeof fetch === "function") {
      fetch("../data/game_talents.json").then(function (r) {
        return r.ok ? r.json() : null;
      }).then(function (json) {
        if (json && Array.isArray(json.innateTraits)) api.setData(json);
      }).catch(function () {});
    }
  }
})(typeof window !== "undefined" ? window : globalThis, function (INITIAL_DATA) {
  "use strict";

  var DATA = INITIAL_DATA;
  var TIER_MAP = {};
  var TIER_ORDER = [];
  var TRAIT_MAP = {};
  var TALENT_MAP = {};
  var AFFIX_MAP = {};

  var STAT_LABELS = {
    bili: "臂力", gengu: "根骨", shenfa: "身法", zhenqi: "真气", wuxing: "悟性", dingli: "定力",
    maxHp: "气血上限", maxGuard: "护体真气", outerAtk: "外功攻击", innerAtk: "内功攻击",
    pierce: "破防", dodge: "闪避", speed: "身法速率", qiRate: "提气速率", resistSeal: "抗封穴",
    maxHpPct: "气血上限", maxGuardPct: "护体真气", outerAtkPct: "外功威力", innerAtkPct: "内功威力",
    piercePct: "破防", dodgePct: "闪避", speedPct: "身法速率", qiRatePct: "提气速率",
    resistSealPct: "抗封穴", weaponAtkPct: "兵刃外功",
    critChance: "暴击率", critDmgPct: "暴击伤害", skillPowerPct: "招式威力",
    guardIgnorePct: "无视护体", reflectPct: "护体反震", dmgReducePct: "受击减伤",
    healMul: "调息疗伤", meritMul: "善功获取", practiceMul: "功法研习",
    shopDiscountDelta: "商铺价格", rationMulDelta: "赶路耗粮", startSilver: "初始银两",
    guardBreakBonus: "破防加成", openingStanceOrbs: "开局架势", atkSpeedBonus: "出手速度",
    openingQiBonus: "开局真气", skillCdReducePct: "招式冷却缩减", skillSealBonus: "封穴加成",
    critExtraOrbChance: "暴击额外架势"
  };

  var ATTR_KEYS = ["bili", "gengu", "shenfa", "zhenqi", "wuxing", "dingli"];
  var FLAT_STAT_KEYS = ["maxHp", "maxGuard", "outerAtk", "innerAtk", "pierce", "dodge", "speed", "qiRate", "resistSeal"];
  var PCT_STAT_KEYS = ["maxHpPct", "maxGuardPct", "outerAtkPct", "innerAtkPct", "piercePct", "dodgePct", "speedPct", "qiRatePct", "resistSealPct", "weaponAtkPct"];
  var COMBAT_KEYS = ["critChance", "critDmgPct", "skillPowerPct", "guardIgnorePct", "reflectPct", "dmgReducePct", "healMul", "guardBreakBonus", "openingStanceOrbs", "atkSpeedBonus", "openingQiBonus", "skillCdReducePct", "skillSealBonus", "critExtraOrbChance"];
  var ECON_KEYS = ["meritMul", "practiceMul", "shopDiscountDelta", "rationMulDelta", "startSilver"];
  var SPECIAL_DIMINISH_KEYS = { critChance: true, critDmgPct: true, skillPowerPct: true, guardIgnorePct: true, reflectPct: true, dmgReducePct: true };

  function rebuildIndexes() {
    TIER_MAP = {};
    TIER_ORDER = [];
    TRAIT_MAP = {};
    TALENT_MAP = {};
    AFFIX_MAP = {};
    (DATA.tiers || []).forEach(function (t, idx) {
      TIER_MAP[t.id] = Object.assign({ index: idx }, t);
      TIER_ORDER.push(t.id);
    });
    (DATA.innateTraits || []).forEach(function (t) { TRAIT_MAP[t.id] = t; });
    (DATA.learnedTalents || []).forEach(function (t) { TALENT_MAP[t.id] = t; });
    (DATA.affixTemplates || []).forEach(function (a) { AFFIX_MAP[a.id] = a; });
  }
  rebuildIndexes();

  function setData(next) {
    if (!next || !Array.isArray(next.innateTraits)) return;
    DATA = next;
    rebuildIndexes();
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function getData() { return DATA; }
  function getTier(id) { return TIER_MAP[id] || TIER_MAP.fan; }
  function listTiers() { return (DATA.tiers || []).slice(); }
  function getTrait(id) { return TRAIT_MAP[id] || null; }
  function getTalent(id) { return TALENT_MAP[id] || null; }
  function getAffixTemplate(id) { return AFFIX_MAP[id] || null; }

  function listTraits(filter) {
    var list = (DATA.innateTraits || []).slice();
    if (!filter) return list;
    return list.filter(function (t) {
      if (filter.polarity && t.polarity !== filter.polarity) return false;
      if (filter.tier && t.tier !== filter.tier) return false;
      if (filter.rollable != null && Boolean(t.rollable) !== Boolean(filter.rollable)) return false;
      return true;
    });
  }

  function listTalents(filter) {
    var list = (DATA.learnedTalents || []).slice();
    if (!filter) return list;
    return list.filter(function (t) {
      if (filter.school && t.school !== filter.school) return false;
      if (filter.tier && t.tier !== filter.tier) return false;
      return true;
    });
  }

  function weightedPick(items, weightFn, rng) {
    var rand = rng || Math.random;
    var total = 0;
    for (var i = 0; i < items.length; i++) total += Math.max(0, Number(weightFn(items[i])) || 0);
    if (total <= 0) return items[0] || null;
    var r = rand() * total;
    for (var j = 0; j < items.length; j++) {
      r -= Math.max(0, Number(weightFn(items[j])) || 0);
      if (r <= 0) return items[j];
    }
    return items[items.length - 1] || null;
  }

  function migrateLegacyDestiny(destinyName) {
    if (!destinyName) return [];
    var mapped = (DATA.legacyMigration || {})[destinyName];
    if (mapped && TRAIT_MAP[mapped]) return [mapped];
    var byName = (DATA.innateTraits || []).find(function (t) { return t.name === destinyName || t.legacyName === destinyName; });
    return byName ? [byName.id] : [];
  }

  function normalizeTraits(traitIds, legacyDestiny) {
    var list = Array.isArray(traitIds) ? traitIds.slice() : [];
    if (!list.length && legacyDestiny) list = migrateLegacyDestiny(legacyDestiny);
    var seenId = {};
    var seenGroup = {};
    var out = [];
    list.forEach(function (id) {
      var t = TRAIT_MAP[id] || (DATA.innateTraits || []).find(function (x) { return x.name === id; });
      if (!t || seenId[t.id]) return;
      if (t.mutexGroup && seenGroup[t.mutexGroup]) return;
      seenId[t.id] = true;
      if (t.mutexGroup) seenGroup[t.mutexGroup] = true;
      out.push(t.id);
    });
    return out;
  }

  function rollCreationTraits(rng) {
    var rand = rng || Math.random;
    var rollable = (DATA.innateTraits || []).filter(function (t) { return t.rollable; });
    var slots = (DATA.creationRoll && DATA.creationRoll.slots) || ["positive", "positive", "positive_or_neutral", "negative_or_neutral"];
    var picked = [];
    var usedGroups = {};
    var usedIds = {};

    function matchesSlot(t, slot) {
      if (slot === "positive") return t.polarity === "positive";
      if (slot === "negative") return t.polarity === "negative";
      if (slot === "neutral") return t.polarity === "neutral";
      if (slot === "positive_or_neutral") return t.polarity === "positive" || t.polarity === "neutral";
      if (slot === "negative_or_neutral") return t.polarity === "negative" || t.polarity === "neutral";
      return true;
    }

    slots.forEach(function (slot) {
      var pool = rollable.filter(function (t) {
        return !usedIds[t.id] && (!t.mutexGroup || !usedGroups[t.mutexGroup]) && matchesSlot(t, slot);
      });
      if (!pool.length) {
        pool = rollable.filter(function (t) { return !usedIds[t.id] && (!t.mutexGroup || !usedGroups[t.mutexGroup]); });
      }
      var chosen = weightedPick(pool, function (t) {
        var tier = getTier(t.tier);
        return tier ? tier.weight : 10;
      }, rand);
      if (chosen) {
        picked.push(chosen);
        usedIds[chosen.id] = true;
        if (chosen.mutexGroup) usedGroups[chosen.mutexGroup] = true;
      }
    });

    var primary = picked.find(function (t) { return t.polarity === "positive"; }) || picked[0] || null;
    return {
      traitIds: picked.map(function (t) { return t.id; }),
      traits: picked,
      primaryName: primary ? primary.name : "江湖散修"
    };
  }

  function canGrantTrait(currentIds, traitId) {
    var t = TRAIT_MAP[traitId];
    if (!t) return false;
    var list = Array.isArray(currentIds) ? currentIds : [];
    if (list.indexOf(traitId) >= 0) return false;
    if (t.mutexGroup) {
      for (var i = 0; i < list.length; i++) {
        var cur = TRAIT_MAP[list[i]];
        if (cur && cur.mutexGroup === t.mutexGroup) return false;
      }
    }
    return true;
  }

  function grantTrait(currentIds, traitId, replaceMutex) {
    var t = TRAIT_MAP[traitId];
    if (!t) return { changed: false, traitIds: (currentIds || []).slice() };
    var next = (currentIds || []).slice();
    if (next.indexOf(traitId) >= 0) return { changed: false, traitIds: next };
    if (t.mutexGroup) {
      var conflictIdx = next.findIndex(function (id) {
        var cur = TRAIT_MAP[id];
        return cur && cur.mutexGroup === t.mutexGroup;
      });
      if (conflictIdx >= 0) {
        if (!replaceMutex) return { changed: false, traitIds: next, conflict: next[conflictIdx] };
        next.splice(conflictIdx, 1);
      }
    }
    next.push(traitId);
    return { changed: true, traitIds: next, granted: t };
  }

  function removeTrait(currentIds, traitId) {
    var next = (currentIds || []).slice();
    var idx = next.indexOf(traitId);
    if (idx < 0) return { changed: false, traitIds: next };
    var removed = TRAIT_MAP[traitId] || null;
    next.splice(idx, 1);
    return { changed: true, traitIds: next, removed: removed };
  }

  function checkRule(rule, ctx) {
    if (!rule) return false;
    var wins = Number(ctx.wins) || 0;
    var realmIdx = Number(ctx.realmIdx) || 0;
    var sectRank = Number(ctx.sectRank) || 0;
    var acupoints = Number(ctx.acupointCount) || 0;
    var quests = Number(ctx.questsCompleted) || 0;
    var practices = ctx.practices || []; // [{ name, value }]

    function hasArt(regexStr, minVal) {
      var re = new RegExp(regexStr);
      return practices.some(function (p) { return re.test(p.name || "") && p.value >= minVal; });
    }

    switch (rule.type) {
      case "wins_or_art":
        return wins >= (rule.wins || 999) || hasArt(rule.artRegex, rule.practice || 50);
      case "art_practice":
        return hasArt(rule.artRegex, rule.practice || 50);
      case "art_master":
        return hasArt(rule.artRegex, 100);
      case "realm_and_wins":
        return realmIdx >= (rule.minRealmIdx || 0) && wins >= (rule.wins || 0);
      case "realm_min":
        return realmIdx >= (rule.minRealmIdx || 0);
      case "sect_or_art":
        return sectRank >= (rule.minSectRank || 99) || hasArt(rule.artRegex, 100);
      case "sect_or_realm":
        return sectRank >= (rule.minSectRank || 99) || realmIdx >= (rule.minRealmIdx || 99);
      case "acupoints_or_art":
        return acupoints >= (rule.acupoints || 99) || hasArt(rule.artRegex, rule.practice || 50);
      case "acupoints_or_realm":
        return acupoints >= (rule.acupoints || 99) || realmIdx >= (rule.minRealmIdx || 99);
      case "quests_or_sect":
        return quests >= (rule.quests || 99) || sectRank >= (rule.minSectRank || 99);
      case "acupoints_or_wins":
        return acupoints >= (rule.acupoints || 99) || wins >= (rule.wins || 99);
      case "quests_or_realm":
        return quests >= (rule.quests || 99) || realmIdx >= (rule.minRealmIdx || 99);
      default:
        return false;
    }
  }

  function evaluateTalentUnlocks(ctx, unlockedIds, activeIds) {
    var unlocked = Array.isArray(unlockedIds) ? unlockedIds.slice() : [];
    var active = Array.isArray(activeIds) ? activeIds.slice() : [];
    var newlyUnlocked = [];
    var maxActive = DATA.maxActiveTalents || 6;

    (DATA.learnedTalents || []).forEach(function (tal) {
      if (unlocked.indexOf(tal.id) >= 0) return;
      if (checkRule(tal.unlockRule, ctx)) {
        unlocked.push(tal.id);
        newlyUnlocked.push(tal);
        if (active.length < maxActive) active.push(tal.id);
      }
    });
    return { unlockedIds: unlocked, activeIds: active, newlyUnlocked: newlyUnlocked };
  }

  function evolveTraits(ctx, currentIds) {
    var ids = (currentIds || []).slice();
    var added = [];
    var removed = [];

    function tryRemove(id) {
      if (ids.indexOf(id) >= 0) {
        var r = removeTrait(ids, id);
        if (r.changed) { ids = r.traitIds; if (r.removed) removed.push(r.removed); }
      }
    }
    function tryAdd(id) {
      if (canGrantTrait(ids, id)) {
        var r = grantTrait(ids, id, false);
        if (r.changed) { ids = r.traitIds; if (r.granted) added.push(r.granted); }
      }
    }

    var wins = Number(ctx.wins) || 0;
    var realmIdx = Number(ctx.realmIdx) || 0;
    var sectRank = Number(ctx.sectRank) || 0;
    var quests = Number(ctx.questsCompleted) || 0;
    var silver = Number(ctx.silver) || 0;

    if (wins >= 3) tryRemove("tr_hesitant");
    if (wins >= 5) { tryRemove("tr_blade_shy"); tryRemove("tr_ornate_sword"); }
    if (wins >= 8) tryAdd("tr_battle_scarred");
    if (wins >= 15) tryAdd("tr_frost_intent");
    if (realmIdx >= 1) {
      tryRemove("tr_mortal_shackle");
      tryRemove("tr_frail_limbs");
      tryRemove("tr_narrow_dantian");
      tryRemove("tr_clumsy_pole");
    }
    if (sectRank >= 2) tryAdd("tr_shaolin_zen");
    if (quests >= 3) { tryAdd("tr_jianghu_notoriety"); tryRemove("tr_karmic_debt"); }
    if (silver >= 300) tryRemove("tr_empty_purse");

    return { traitIds: ids, added: added, removed: removed };
  }

  function classifyEquipGrade(item) {
    if (!item) return "fan";
    var blob = String(item.tier || "") + " " + String(item.name || "");
    var merit = Number(item.meritPrice) || 0;
    if (/彼岸|造化|绝世至宝/.test(blob) || merit >= 12000) return "zaohua";
    if (/绝世神兵|神兵|天神/.test(blob) || merit >= 2500) return "shenbing";
    if (/宝兵|极品|上品|法宝/.test(blob) || merit >= 350) return "baobing";
    if (/利器|百炼|精铁|禅杖|宝刀|宝剑/.test(blob) || (Number(item.silverPrice) || 0) >= 80 || merit >= 80) return "liqi";
    return "fan";
  }

  function rollItemAffixes(item, opts) {
    opts = opts || {};
    var rand = opts.rng || Math.random;
    var slot = opts.slot || (item && item.slot) || "weaponMid";
    var grade = opts.grade || classifyEquipGrade(item);
    var spec = (DATA.equipBudgets || {})[grade] || DATA.equipBudgets.fan;
    var maxTierIdx = getTier(spec.maxTier).index;

    var count = spec.minAffixes;
    if (spec.maxAffixes > spec.minAffixes) {
      count = spec.minAffixes + Math.floor(rand() * (spec.maxAffixes - spec.minAffixes + 1));
    }
    if (opts.forceCount) count = clamp(opts.forceCount, 1, 4);

    var slotPool = (DATA.affixTemplates || []).filter(function (tpl) {
      return Array.isArray(tpl.slots) && tpl.slots.indexOf(slot) >= 0;
    });
    if (!slotPool.length) slotPool = (DATA.affixTemplates || []).slice(0, 6);

    var tierWeights = spec.tierWeights || {};
    var minTierIdx = opts.minTier ? getTier(opts.minTier).index : 0;
    var effectiveMaxTierIdx = Math.max(maxTierIdx, minTierIdx);
    var allowedTiers = (DATA.tiers || []).filter(function (t, idx) {
      return idx >= minTierIdx && idx <= effectiveMaxTierIdx && ((tierWeights[t.id] || 0) > 0 || idx === minTierIdx || idx === minTierIdx + 1);
    });
    if (!allowedTiers.length) allowedTiers = [getTier(opts.minTier || "fan")];
    var prefStats = Array.isArray(opts.preferredStats) && opts.preferredStats.length ? opts.preferredStats : null;

    var usedStats = {};
    var affixes = [];
    var totalBudget = 0;
    var highestIdx = 0;

    for (var i = 0; i < count; i++) {
      var chosenTier = opts.forceTier ? getTier(opts.forceTier) : weightedPick(allowedTiers, function (t) {
        return tierWeights[t.id] || t.weight;
      }, rand);
      if (!chosenTier) chosenTier = getTier("fan");
      var tierIdx = getTier(chosenTier.id).index;

      var candidates = slotPool.filter(function (tpl) {
        if (usedStats[tpl.stat]) return false;
        if (tpl.minTier && getTier(tpl.minTier).index > tierIdx) return false;
        return true;
      });
      if (prefStats) {
        var prefCandidates = candidates.filter(function (tpl) { return prefStats.indexOf(tpl.stat) >= 0; });
        if (!prefCandidates.length) {
          prefCandidates = (DATA.affixTemplates || []).filter(function (tpl) {
            return !usedStats[tpl.stat] && prefStats.indexOf(tpl.stat) >= 0 && (!tpl.minTier || getTier(tpl.minTier).index <= tierIdx);
          });
        }
        if (prefCandidates.length) candidates = prefCandidates;
      }
      if (!candidates.length) {
        candidates = slotPool.filter(function (tpl) { return !usedStats[tpl.stat]; });
      }
      if (!candidates.length) break;

      var tpl = candidates[Math.floor(rand() * candidates.length)];
      usedStats[tpl.stat] = true;

      var rawMin = tpl.baseRange[0] * chosenTier.powerMul;
      var rawMax = tpl.baseRange[1] * chosenTier.powerMul;
      var rawVal = rawMin + rand() * (rawMax - rawMin);
      var val = tpl.kind === "pct"
        ? Math.round(rawVal * 1000) / 1000
        : Math.max(1, Math.round(rawVal));

      var cost = Math.round((tpl.budget || 2) * chosenTier.powerMul);
      totalBudget += cost;
      if (tierIdx > highestIdx) highestIdx = tierIdx;

      affixes.push({
        id: tpl.id,
        name: tpl.name,
        stat: tpl.stat,
        kind: tpl.kind,
        tier: chosenTier.id,
        tierName: chosenTier.name,
        value: val,
        balanceVersion: 2,
        label: formatAffix({ name: tpl.name, stat: tpl.stat, kind: tpl.kind, tierName: chosenTier.name, value: val })
      });
    }

    var highestTier = TIER_ORDER[highestIdx] || "fan";
    return {
      grade: grade,
      gradeLabel: spec.label,
      highestTier: highestTier,
      budget: totalBudget,
      affixes: affixes
    };
  }

  function migrateItemAffixes(itemAffixes) {
    var out = {};
    Object.keys(itemAffixes || {}).forEach(function (id) {
      var entry = itemAffixes[id];
      if (!entry || !Array.isArray(entry.affixes)) { out[id] = entry; return; }
      out[id] = Object.assign({}, entry, {
        affixes: entry.affixes.map(function (af) {
          if (!af || af.balanceVersion >= 2) return af;
          var next = Object.assign({}, af, { balanceVersion: 2 });
          var v = Number(af.value) || 0;
          if (v > 0 && ECON_KEYS.indexOf(af.stat) < 0) {
            next.value = af.kind === "pct" ? Math.round(v * 0.35 * 1000) / 1000 : Math.max(1, Math.round(v * 0.35));
            if (af.label) next.label = formatAffix(next);
          }
          return next;
        })
      });
    });
    return out;
  }

  function formatValue(stat, value, kind) {
    var isPct = kind === "pct" || /Pct$|Mul$|Chance$|Delta$/.test(stat);
    if (isPct) {
      var pct = Math.round(value * 100);
      return (pct >= 0 ? "+" : "") + pct + "%";
    }
    var num = Math.round(value);
    return (num >= 0 ? "+" : "") + num;
  }

  function formatAffix(af) {
    if (!af) return "";
    var statLabel = STAT_LABELS[af.stat] || af.stat;
    return "[" + (af.tierName || getTier(af.tier).name) + "] " + af.name + " · " + statLabel + " " + formatValue(af.stat, af.value, af.kind);
  }

  function formatEffects(effects) {
    if (!effects) return [];
    var out = [];
    Object.keys(effects).forEach(function (k) {
      if (k === "weaponKinds") return;
      var v = effects[k];
      if (typeof v !== "number" || !v) return;
      var label = STAT_LABELS[k] || k;
      if (k === "weaponAtkPct" && Array.isArray(effects.weaponKinds)) {
        var wkMap = { blade: "刀", sword: "剑", dagger: "短兵", fist: "拳掌", staff: "棍杖", spear: "长枪", polearm: "长兵" };
        var wkStr = effects.weaponKinds.map(function (w) { return wkMap[w] || w; }).join("/");
        out.push(wkStr + "外功 " + formatValue(k, v, "pct"));
      } else {
        out.push(label + " " + formatValue(k, v));
      }
    });
    return out;
  }

  function aggregateModifiers(opts) {
    opts = opts || {};
    var traitIds = Array.isArray(opts.traitIds) ? opts.traitIds : [];
    var activeTalentIds = Array.isArray(opts.activeTalentIds) ? opts.activeTalentIds.slice(0, DATA.maxActiveTalents || 6) : [];
    var gearAffixSets = Array.isArray(opts.gearAffixSets) ? opts.gearAffixSets : [];
    var weaponKinds = Array.isArray(opts.weaponKinds) ? opts.weaponKinds : [];

    var flatAttrs = {};
    var flatStats = {};
    var pctStats = {};
    var combat = {};
    var economy = {};
    ATTR_KEYS.forEach(function (k) { flatAttrs[k] = 0; });
    FLAT_STAT_KEYS.forEach(function (k) { flatStats[k] = 0; });
    PCT_STAT_KEYS.forEach(function (k) { pctStats[k] = 0; });
    COMBAT_KEYS.forEach(function (k) { combat[k] = 0; });
    ECON_KEYS.forEach(function (k) { economy[k] = 0; });

    function weaponMatches(reqKinds) {
      if (!Array.isArray(reqKinds) || !reqKinds.length) return true;
      if (!weaponKinds.length) return false;
      return reqKinds.some(function (k) { return weaponKinds.indexOf(k) >= 0; });
    }

    function applyEffectObj(eff) {
      if (!eff) return;
      ATTR_KEYS.forEach(function (k) { if (eff[k]) flatAttrs[k] += Number(eff[k]) || 0; });
      FLAT_STAT_KEYS.forEach(function (k) { if (eff[k]) flatStats[k] += Number(eff[k]) || 0; });
      PCT_STAT_KEYS.forEach(function (k) {
        if (!eff[k]) return;
        if (k === "weaponAtkPct") {
          if (weaponMatches(eff.weaponKinds)) pctStats.weaponAtkPct += Number(eff[k]) || 0;
        } else {
          pctStats[k] += Number(eff[k]) || 0;
        }
      });
      COMBAT_KEYS.forEach(function (k) { if (eff[k]) combat[k] += Number(eff[k]) || 0; });
      ECON_KEYS.forEach(function (k) { if (eff[k]) economy[k] += Number(eff[k]) || 0; });
    }

    traitIds.forEach(function (id) {
      var t = TRAIT_MAP[id];
      if (t && t.effects) applyEffectObj(t.effects);
    });
    activeTalentIds.forEach(function (id) {
      var tal = TALENT_MAP[id];
      if (tal && tal.effects) applyEffectObj(tal.effects);
    });

    // Apply gear affixes with diminishing returns on special combat affixes after 2 instances
    var dimRule = DATA.diminishingRule || { specialAffixDiminishAfter: 2, specialAffixDiminishFactor: 0.5 };
    var specialCounts = {};
    gearAffixSets.forEach(function (affixList) {
      if (!Array.isArray(affixList)) return;
      affixList.forEach(function (af) {
        if (!af || !af.stat || !af.value) return;
        var val = Number(af.value) || 0;
        if (SPECIAL_DIMINISH_KEYS[af.stat]) {
          specialCounts[af.stat] = (specialCounts[af.stat] || 0) + 1;
          if (specialCounts[af.stat] > (dimRule.specialAffixDiminishAfter || 2)) {
            val = val * (dimRule.specialAffixDiminishFactor || 0.5);
          }
        }
        if (ATTR_KEYS.indexOf(af.stat) >= 0) flatAttrs[af.stat] += val;
        else if (FLAT_STAT_KEYS.indexOf(af.stat) >= 0) flatStats[af.stat] += val;
        else if (PCT_STAT_KEYS.indexOf(af.stat) >= 0) pctStats[af.stat] += val;
        else if (COMBAT_KEYS.indexOf(af.stat) >= 0) combat[af.stat] += val;
        else if (ECON_KEYS.indexOf(af.stat) >= 0) economy[af.stat] += val;
      });
    });

    // Apply global stack caps to prevent runaway builds
    var caps = DATA.stackCaps || {};
    PCT_STAT_KEYS.forEach(function (k) {
      if (caps[k]) pctStats[k] = clamp(pctStats[k], caps[k].min, caps[k].max);
    });
    var combMax = caps.combinedOuterAtkCap || 0.35;
    if ((pctStats.outerAtkPct || 0) + (pctStats.weaponAtkPct || 0) > combMax) {
      pctStats.weaponAtkPct = Math.max(0, combMax - (pctStats.outerAtkPct || 0));
    }
    COMBAT_KEYS.forEach(function (k) {
      if (caps[k]) combat[k] = clamp(combat[k], caps[k].min, caps[k].max);
    });
    ECON_KEYS.forEach(function (k) {
      if (caps[k]) economy[k] = clamp(economy[k], caps[k].min, caps[k].max);
    });

    return {
      flatAttrs: flatAttrs,
      flatStats: flatStats,
      pctStats: pctStats,
      combat: combat,
      economy: economy
    };
  }

  return {
    setData: setData,
    getData: getData,
    getTier: getTier,
    listTiers: listTiers,
    getTrait: getTrait,
    getTalent: getTalent,
    getAffixTemplate: getAffixTemplate,
    listTraits: listTraits,
    listTalents: listTalents,
    migrateLegacyDestiny: migrateLegacyDestiny,
    normalizeTraits: normalizeTraits,
    rollCreationTraits: rollCreationTraits,
    canGrantTrait: canGrantTrait,
    grantTrait: grantTrait,
    removeTrait: removeTrait,
    evaluateTalentUnlocks: evaluateTalentUnlocks,
    evolveTraits: evolveTraits,
    classifyEquipGrade: classifyEquipGrade,
    rollItemAffixes: rollItemAffixes,
    formatAffix: formatAffix,
    formatEffects: formatEffects,
    migrateItemAffixes: migrateItemAffixes,
    aggregateModifiers: aggregateModifiers,
    STAT_LABELS: STAT_LABELS
  };
});
