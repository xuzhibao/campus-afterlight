// Campus Afterlight: Post-Apocalyptic Campus Survival World Data
export const ROOMS = [
  { id: 'shelter', name: '宿舍避难所', description: '窗外的广播塔在夜色里闪着幽蓝微光。几名学生用旧课桌顶死了一楼大门，蓄电池应急灯下摊开着染血的校园手绘地图。', exits: ['courtyard', 'clinic'], npcs: [{ name: '值班员林澈', role: '营地守夜协调员', dialogue: '外面的嘶吼声比昨天更近了……先去周边搜集五批救急物资把肚子填饱，受伤了随时去校医院找 H-03 包扎。' }], danger: 0, tasks: ['supplies'], activities: ['scavenge', 'recover'] },
  { id: 'courtyard', name: '宿舍中庭', description: '晾衣绳上还挂着灾变前没收的校服，坠毁的安防无人机卡在梧桐树杈间，满地都是慌乱逃生时遗弃的行李箱。', exits: ['shelter', 'canteen', 'library', 'gate'], npcs: [], danger: 1, tasks: [], activities: ['scavenge', 'patrol'] },
  { id: 'clinic', name: '校医院急诊室', description: '走廊里弥漫着刺鼻的来苏水与血腥味。紫外线消毒灯嗡嗡作响，隔离帘后的自动医护终端仍在不知疲倦地缝合伤口。', exits: ['shelter', 'lab'], npcs: [{ name: '医护终端 H-03', role: '外科急救与体能特训', dialogue: '检测到幸存者生命体征平稳。随身备好急救包可在危急关头救你一命；在急诊病床静养不消耗医药储备。' }], danger: 0, tasks: [], activities: ['recover', 'train'], trainingSkills: ['survival'] },
  { id: 'canteen', name: '南区第一食堂', description: '厚重的防盗卷帘门半掩着，地下冷库的柴油发电机仍在低鸣，后勤组的摊位上摆满了从各处搜罗来的罐头与电池。', exits: ['courtyard', 'workshop'], npcs: [{ name: '后勤员阿禾', role: '黑市军需官', dialogue: '配给券在这儿能换到救命的口粮和纱布。捡到的废铁别乱扔，拿去工坊敲敲打打就是件趁手家伙。' }], danger: 1, tasks: [], activities: ['scavenge', 'recover'] },
  { id: 'library', name: '综合图书馆', description: '电子检索屏只剩一片刺眼的白噪音，但工具书区的《民防应急手册》与机械图纸保存完好。楼上偶尔传来沉重的拖拽声。', exits: ['courtyard', 'teaching', 'lab'], npcs: [{ name: '档案员陆遥', role: '文献整理与技术研习', dialogue: '蛮干活不过三天。钻研《荒野求生》能让你在废墟里翻出更多口粮，读懂《机械制图》才能加固护甲。' }], danger: 1, tasks: [], activities: ['scavenge', 'train'], trainingSkills: ['survival', 'engineering'] },
  { id: 'teaching', name: '教学楼空中连廊', description: '红色消防应急灯将玻璃连廊映得如同血池。几具穿着实验服的游荡感染体正漫无目的地撞击着防火门。', exits: ['library', 'lab', 'stadium'], npcs: [], danger: 2, tasks: [], activities: ['scavenge', 'patrol'] },
  { id: 'lab', name: '联合实验中心', description: '生物培养舱的钢化玻璃碎了一地，实验日志最后一页潦草地写着“立即封锁运动场地下回声井”。废墟里还能拆出不少精密电路。', exits: ['clinic', 'library', 'teaching', 'workshop'], npcs: [], danger: 3, tasks: [], activities: ['scavenge', 'patrol'] },
  { id: 'workshop', name: '工程实训车间', description: '重型车床的冷却液早已干涸，但台钳、焊枪和铁砧依然趁手。黑板上用粉笔画着复合防刺背心与电击棍的改装草图。', exits: ['canteen', 'lab', 'stadium'], npcs: [{ name: '工程师周衡', role: '军械改装与战技教官', dialogue: '废钢板能铆成防咬护甲，旧电容能改成高压电击棍。先试着在工作台做三件家伙练练手，我分你几块好芯片。' }], danger: 0, tasks: ['maker'], activities: ['train', 'recover'], trainingSkills: ['engineering', 'combat'] },
  { id: 'stadium', name: '运动场防线集结区', description: '塑胶跑道上布满了弹壳与沙袋掩体，看台下方的重型防爆闸门紧锁着通往地下隔离区的通道。', exits: ['teaching', 'workshop', 'tower'], npcs: [{ name: '巡逻队长许青', role: '格斗教官与禁区守卫', dialogue: '想进地下隔离区？先在外面宰掉八批感染体证明你手不抖。记住，回声门禁卡刷一次就作废，撑不住就往撤离圈跑！' }], danger: 2, tasks: ['patrol'], activities: ['patrol', 'train', 'recover'], trainingSkills: ['combat'] },
  { id: 'tower', name: '校园广播塔基站', description: '刺耳的变频脉冲每隔几秒就从塔顶扫过夜空，受信号吸引的重甲变异体正成群结队地在铁塔下徘徊。', exits: ['stadium', 'gate'], npcs: [], danger: 4, tasks: [], activities: ['scavenge', 'patrol'] },
  { id: 'gate', name: '南门武装检查站', description: '侧翻的撤离大巴将校门堵得严严实实，焦黑的车厢旁散落着防暴盾牌。从防线缺口翻出去就是危机四伏的校外废墟。', exits: ['courtyard', 'tower'], npcs: [], danger: 2, tasks: [], activities: ['scavenge', 'patrol'] },
];

export const SKILLS = [
  { id: 'survival', name: '生存学', description: '提升废墟搜刮收获与精力上限；可在校医院或图书馆研习。' },
  { id: 'combat', name: '近战战术', description: '格挡撕咬降低受伤，提升近身搏杀威力；可在运动场或实训车间演练。' },
  { id: 'engineering', name: '工程学', description: '提升护甲防咬加固效率与精密电路拆解率；可在图书馆或实训车间研习。' },
];

export const ITEMS = {
  water:{name:'瓶装饮用水',type:'consumable',weight:.5,description:'密封完好的矿泉水，饮用后解渴并恢复 25 点水分。',price:0},
  food:{name:'豆类罐头',type:'consumable',weight:.35,energy:24,description:'高热量茄汁焗豆罐头，食用后恢复 24 点饱食度与精力。',price:0},
  bandage:{name:'洁净绷带',type:'consumable',weight:.08,heal:8,description:'经过环氧乙烷灭菌的医用纱布，包扎止血并恢复 8 点生命。',price:0},
  knife:{name:'折叠小刀',type:'equipment',slot:'weapon',weight:.35,attack:6,description:'高碳钢弹簧折刀，轻巧顺手，适合近身防卫与割开包装。',price:0},
  wrench:{name:'活动扳手',type:'equipment',slot:'weapon',weight:1.2,attack:8,description:'沉甸甸的铬钒钢重型扳手，既能拆解机械，也能敲碎感染者头骨。',price:0},
  coat:{name:'旧式工作外套',type:'equipment',slot:'armor',weight:1.1,defense:3,description:'实训车间配发的加厚帆布工装，能勉强挡住感染者的抓挠。',price:0},
  battery:{name:'通用电池',type:'material',weight:.18,description:'尚存余电的工业锂电池组，可用于改装电击武器与点亮照明。',price:0},
  book:{name:'校园生存手册',type:'consumable',weight:.4,description:'社团油印的末日自救指南，研读后获得 16 点实战历练。',price:0},
  bag:{name:'帆布背包',type:'equipment',weight:.7,description:'结实的双肩行军包。扩建改装工坊可进一步缝制扩容挂载带。',price:0},

  prybar:{name:'撬棍',type:'tool',price:0,description:'弯曲的合金钢撬棍，撬开上锁铁柜的利器（每次撬锁耗费 5 点精力）。'},
  repairkit: {name:'便携维修包',type:'consumable',price:0,repair:40,description:'装有铆钉、焊丝与强力胶的抢修包；使用后为身上穿戴的武器护甲各恢复 40 点耐久。'},
  scrap: { name: '金属废料', type: 'material', description: '从课桌铁架与报废车壳上拆下的钢片与螺栓，打造装备的基础耗材。', price: 5 },
  circuit: { name: '电子元件', type: 'material', description: '从机房与实验仪表中拆出的完好主板与电容芯片。', price: 14 },
  ration: { name: '应急口粮', type: 'consumable', energy: 32, description:'真空压缩高能军粮，啃下一块即可恢复 32 点行动精力。', price: 12 },
  medkit: { name: '急救包', type: 'consumable', heal: 45, description: '内含止血钳、肾上腺素与缝合针的军用急救盒，恢复 45 点生命。', price: 20 },
  baton: { name: '伸缩警棍', type: 'equipment', slot: 'weapon', attack: 7, description: '保卫处遗留的淬火钢甩棍，挥击迅猛。', price: 30 },
  shockbaton: { damageType:'energy', name: '脉冲电击棍', type: 'equipment', slot: 'weapon', attack: 18, description: '并联了高压电容的改装警棍，电弧能瞬间麻痹并击穿重甲感染体。', price: 90 },
  armor: { name: '复合防护背心', type: 'equipment', slot: 'armor', defense: 8, description: '内嵌冷轧钢板与防割尼龙的战术背心，提供可靠的防咬保护。', price: 60 },
  access: { name: '回声门禁卡', type: 'key', description: '印有生物危害标志的磁条授权卡，用于刷开运动场地下隔离禁区闸门。', price: 40 },
  coreShard: { name: '隔离碎片', type: 'material', description: '从高危变异体与禁区回收的晶化核心残片；集齐 6 片可在工坊熔铸完整核心。', price: 0 },
  core: { name: '隔离核心', type: 'material', description: '闪烁着高频脉冲的实验能量核心，用于逆向工程与顶级武装淬火。', price: 0 },
  steelblade: { name: '合金长刃', type: 'equipment', slot: 'weapon', attack: 16, description: '特勤小队遗落的单分子开刃砍刀，劈砍势大力沉。', price: 0 },
  scoutvest: { name: '侦察防护服', type: 'equipment', slot: 'armor', defense: 10, description: '涂有防辐射涂层的轻量化作战服，适合深入污染区长途奔袭。', price: 0 },
  arcblade: { damageType:'energy', name: '电弧切割刃', type: 'equipment', slot: 'weapon', armorPenetration: 0.12, attack: 24, description: '附带 12% 护甲穿透。工业级等离子切割刀，炽热电弧可轻易切开变异甲壳。', price: 0 },
  railrifle: { name: '磁轨投射器', type: 'equipment', slot: 'weapon', armorPenetration: 0.16, attack: 27, description: '附带 16% 护甲穿透。利用电磁导轨高速发射钢针的重型科研武装。', price: 0 },
  nanoweave: { energyResistance:.2, name: '纳米隔离装甲', type: 'equipment', slot: 'armor', defense: 17, description: '实验室封存的全身重型防护甲，大幅抵御撕咬与电弧冲击。', price: 0 },
  rescuehook: { name: '巡护救援钩', type: 'equipment', slot: 'weapon', attack: 17, description: '【巡护者原型】带倒刺与破窗锤的多功能救援镐。', price: 0 },
  filtercoat: { name: '循环滤尘衣', type: 'equipment', slot: 'armor', defense: 12, description: '【巡护者原型】内置正压呼吸滤芯的密封风衣，两件成套大幅提升战地续航。', price: 0 },
  pulsespear: { damageType:'energy', name: '脉冲突击矛', type: 'equipment', slot: 'weapon', armorPenetration: 0.12, attack: 22, description: '附带 12% 护甲穿透。【脉冲突击原型】长柄高压电矛，两件成套赋予致命近战暴击。', price: 0 },
  shockplate: { name: '跃迁缓冲甲', type: 'equipment', slot: 'armor', defense: 14, description: '【脉冲突击原型】搭载外骨骼助推器的胸甲，翻滚闪避后激发肾上腺素暴击窗口。', price: 0 },
  coilcarbine: { damageType:'energy', name: '中继线圈枪', type: 'equipment', slot: 'weapon', attack: 19, description: '【中继工兵原型】可为附近自动机枪塔无线谐振供能的电磁卡宾枪。', price: 0 },
  relayrig: { energyResistance:.12, name: '分布供能背架', type: 'equipment', slot: 'armor', defense: 13, description: '【中继工兵原型】背负式微型电容阵列，两件成套显著降低架设捕兽夹与炮台的废料消耗。', price: 0 },
};

export const RECIPES = [
  {id:'repairkit',name:'便携维修包',requires:{workshop:3},community:'machinists',cost:{scrap:10,circuit:2},yield:{id:'repairkit',count:1}},
  { id: 'medkit', name: '组装急救包', cost: { scrap: 3, ration: 1 }, yield: { id: 'medkit', count: 1 } },
  { id: 'armor', name: '制作复合防护背心', cost: { scrap: 12, circuit: 1 }, yield: { id: 'armor', count: 1 } },
  { id: 'shockbaton', name: '改装脉冲电击棍', cost: { scrap: 10, circuit: 4 }, yield: { id: 'shockbaton', count: 1 } },
  { id: 'access', name: '复制回声门禁卡', cost: { scrap: 4, circuit: 2 }, yield: { id: 'access', count: 1 } },
  { id: 'core', name: '凝聚隔离核心', requires: { workshop: 1 }, cost: { coreShard: 6, circuit: 3, scrap: 12 }, yield: { id: 'core', count: 1 } },
];

export { SPECIALIZATIONS, FACILITIES, EXPEDITION_MODES, DISPATCHES, CONTRACTS, ACHIEVEMENTS } from './rpg-systems.js';
export { QUALITIES, AFFIXES } from './rpg-loot.js';
export { STORY_OBJECTIVES, STORY_CHOICES } from './rpg-progression.js';

export const QUESTS = [
  { id: 'supplies', name: '避难所补给线', description: '在校园各处搜刮 5 次物资，帮林澈稳住避难所的第一批口粮储备。', goal: 'scavenges', target: 5, reward: { credits: 35, xp: 25, items: { medkit: 2, circuit: 2 } } },
  { id: 'patrol', name: '清理校园连廊', description: '出击猎杀 8 批游荡感染体，打通各个据点之间的求生通道。', goal: 'kills', target: 8, reward: { credits: 60, xp: 40, items: { access: 1, scrap: 6 } } },
  { id: 'maker', name: '重启实训车间', description: '在工坊亲手打造 3 件装备或补给，恢复营地的军工自给能力。', goal: 'crafted', target: 3, reward: { credits: 45, xp: 30, items: { circuit: 3, ration: 3 } } },
];

export const ACTIVITIES = [
  { id: 'scavenge', name: '搜刮物资', description: '每 12 秒翻找一次废墟储物柜，搜集废料、口粮与配给券（耗费 6 精力）。', duration: 12 },
  { id: 'train', name: '技能训练', description: '每 8 秒向据点教官请教演练，提升生存与战斗技艺（耗费 5 精力）。', duration: 8 },
  { id: 'patrol', name: '清剿感染体', description: '在危险战区巡逻猎杀感染体；危急时自动注射急救包，重伤自动退回校医院静养。', duration: 12 },
  { id: 'recover', name: '休整恢复', description: '在安全床位包扎喘息，每 6 秒恢复 18 点生命与 24 点精力。', duration: 6 },
];
