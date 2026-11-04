// Original campus fiction. These are gameplay locations, not a surveyed campus plan.
export const ROOMS = [
  { id: 'shelter', name: '宿舍避难所', description: '窗外的广播塔闪着蓝光。幸存者把课桌拼成工作台，电池灯照亮一张校园路线图。', exits: ['courtyard', 'clinic'], npcs: [{ name: '值班员林澈', role: '避难所协调员', dialogue: '先去搜集五批物资，再考虑深处的异常。别忘了在校医院休整。' }], danger: 0, tasks: ['supplies'], activities: ['scavenge', 'recover'] },
  { id: 'courtyard', name: '宿舍中庭', description: '晾衣绳之间悬着失灵的巡检无人机，树下散落着撤离时留下的行李。', exits: ['shelter', 'canteen', 'library', 'gate'], npcs: [], danger: 1, tasks: [], activities: ['scavenge', 'patrol'] },
  { id: 'clinic', name: '校医院', description: '应急净水器仍在运转。隔离帘后的医护终端正在等待下一个需要帮助的人。', exits: ['shelter', 'lab'], npcs: [{ name: '医护终端 H-03', role: '医疗与生存训练', dialogue: '生命信号稳定。急救包能在危险中自动使用；在这里恢复不消耗物资。' }], danger: 0, tasks: [], activities: ['recover', 'train'], trainingSkills: ['survival'] },
  { id: 'canteen', name: '第一食堂', description: '封闭的冷库仍有备用电源，配送机器人在餐桌间重复着最后一条指令。', exits: ['courtyard', 'workshop'], npcs: [{ name: '后勤员阿禾', role: '物资交易员', dialogue: '信用点可以换应急物资。保留一些废料，工作台上的配方迟早会派上用场。' }], danger: 1, tasks: [], activities: ['scavenge', 'recover'] },
  { id: 'library', name: '图书馆', description: '电子阅览区的屏幕只剩雪花，纸质生存手册却保存完好。书架间传来金属碰撞声。', exits: ['courtyard', 'teaching', 'lab'], npcs: [{ name: '档案员陆遥', role: '知识训练', dialogue: '训练生存学能增加搜刮收获，工程学能提高装备防护。知识比盲目出击更可靠。' }], danger: 1, tasks: [], activities: ['scavenge', 'train'], trainingSkills: ['survival', 'engineering'] },
  { id: 'teaching', name: '教学楼连廊', description: '紧急照明把走廊切成红色片段。被感染的维护机守着通往实验中心的门禁。', exits: ['library', 'lab', 'stadium'], npcs: [], danger: 2, tasks: [], activities: ['scavenge', 'patrol'] },
  { id: 'lab', name: '联合实验中心', description: '晶体培养舱已破裂，实验记录指向运动场地下的“回声”设施。还能拆出有用的电路。', exits: ['clinic', 'library', 'teaching', 'workshop'], npcs: [], danger: 3, tasks: [], activities: ['scavenge', 'patrol'] },
  { id: 'workshop', name: '工程实训车间', description: '车间的机床停了，手动工具还在。墙上标着简易护甲、电击棍和急救包的制作配方。', exits: ['canteen', 'lab', 'stadium'], npcs: [{ name: '工程师周衡', role: '制造与工程训练', dialogue: '废料可以做防护，电子元件可以做武器。完成三次制作后，我会给你一批备用元件。' }], danger: 0, tasks: ['maker'], activities: ['train', 'recover'], trainingSkills: ['engineering', 'combat'] },
  { id: 'stadium', name: '运动场集结区', description: '跑道围着地下入口，地面标识仍能辨认。这里是进入三维回声副本的集结点。', exits: ['teaching', 'workshop', 'tower'], npcs: [{ name: '巡逻队长许青', role: '战斗训练与副本入口', dialogue: '先清除八批感染体。门禁卡只用一次；副本失败也能撤离，但不会获得通关奖励。' }], danger: 2, tasks: ['patrol'], activities: ['patrol', 'train', 'recover'], trainingSkills: ['combat'] },
  { id: 'tower', name: '广播塔基站', description: '异常信号每隔几秒扫过校园，破损的天线旁聚集着装甲感染体。', exits: ['stadium', 'gate'], npcs: [], danger: 4, tasks: [], activities: ['scavenge', 'patrol'] },
  { id: 'gate', name: '南门检查站', description: '撤离大巴只剩锈蚀的外壳。岗亭记录着事故当天最后一辆进入校园的运输车。', exits: ['courtyard', 'tower'], npcs: [], danger: 2, tasks: [], activities: ['scavenge', 'patrol'] },
];

export const SKILLS = [
  { id: 'survival', name: '生存学', description: '提高物资搜刮数量与最大体力；训练地点：校医院、图书馆。' },
  { id: 'combat', name: '近战战术', description: '降低清剿受到的伤害，提高战斗经验；训练地点：运动场、实训车间。' },
  { id: 'engineering', name: '工程学', description: '提高护甲效率与搜刮电子元件的概率；训练地点：图书馆、实训车间。' },
];

export const ITEMS = {
  water:{name:'瓶装饮用水',type:'consumable',weight:.5,description:'补充水分25点。',price:0},
  food:{name:'豆类罐头',type:'consumable',weight:.35,energy:24,description:'补充饱食度24点，并恢复24体力。',price:0},
  bandage:{name:'洁净绷带',type:'consumable',weight:.08,heal:8,description:'处理轻伤，恢复8点生命。',price:0},
  knife:{name:'折叠小刀',type:'equipment',slot:'weapon',weight:.35,attack:6,description:'轻便的随身工具。',price:0},
  wrench:{name:'活动扳手',type:'equipment',slot:'weapon',weight:1.2,attack:8,description:'沉重的维修工具，可装备到主手。',price:0},
  coat:{name:'旧式工作外套',type:'equipment',slot:'armor',weight:1.1,defense:3,description:'耐磨工作外套，提供基础防护。',price:0},
  battery:{name:'通用电池',type:'material',weight:.18,description:'便携电源，保留于校园物品账本。',price:0},
  book:{name:'校园生存手册',type:'consumable',weight:.4,description:'一次性阅读资料，提供16经验。',price:0},
  bag:{name:'帆布背包',type:'equipment',weight:.7,description:'随身背包。携行上限随工坊设施提高。',price:0},

  prybar:{name:'撬棍',type:'tool',price:0,description:'用于撬开封闭储物柜；撬锁需要5行动体力。'},
  repairkit: {name:'便携维修包',type:'consumable',price:0,repair:40,description:'工程协助组解锁制作；恢复已装备实例装备各40耐久，耐久全满时不消耗。'},
  scrap: { name: '金属废料', type: 'material', description: '从损坏设施中拆出的通用材料。', price: 5 },
  circuit: { name: '电子元件', type: 'material', description: '仍可使用的电路板与控制芯片。', price: 14 },
  ration: { name: '应急口粮', type: 'consumable', energy: 32, description: '恢复 32 点体力。', price: 12 },
  medkit: { name: '急救包', type: 'consumable', heal: 45, description: '恢复 45 点生命；清剿时低生命会自动使用。', price: 20 },
  baton: { name: '伸缩警棍', type: 'equipment', slot: 'weapon', attack: 7, description: '避难所配发的基础近战武器。', price: 30 },
  shockbaton: { damageType:'energy', name: '脉冲电击棍', type: 'equipment', slot: 'weapon', attack: 18, description: '用备用电容改装的武器，显著降低清剿风险。', price: 90 },
  armor: { name: '复合防护背心', type: 'equipment', slot: 'armor', defense: 8, description: '废料板和织物拼成的防护装备。', price: 60 },
  access: { name: '回声门禁卡', type: 'key', description: '运动场地下副本的一次性准入卡。', price: 40 },
  coreShard: { name: '隔离碎片', type: 'material', description: '精英回收物与副本通关材料；六片配合元件、废料可在一级工坊凝聚核心。', price: 0 },
  core: { name: '隔离核心', type: 'material', description: '首领掉落或工坊凝聚的稀有强化材料；剧情与周常也可获得。', price: 0 },
  steelblade: { name: '合金长刃', type: 'equipment', slot: 'weapon', attack: 16, description: '废墟守卫遗留的重型近战武器，仅通过掉落获得。', price: 0 },
  scoutvest: { name: '侦察防护服', type: 'equipment', slot: 'armor', defense: 10, description: '适合长时间污染区回收的轻型护甲，仅通过掉落获得。', price: 0 },
  arcblade: { damageType:'energy', name: '电弧切割刃', type: 'equipment', slot: 'weapon', armorPenetration: 0.12, attack: 24, description: '固有防护穿透12%。地下设施的维护武器，有更高的改造潜力。', price: 0 },
  railrifle: { name: '磁轨投射器', type: 'equipment', slot: 'weapon', armorPenetration: 0.16, attack: 27, description: '固有防护穿透16%。从地下安防单元回收的高能武器。', price: 0 },
  nanoweave: { energyResistance:.2, name: '纳米隔离装甲', type: 'equipment', slot: 'armor', defense: 17, description: '地下区域的高级隔离装备。', price: 0 },
  rescuehook: { name: '巡护救援钩', type: 'equipment', slot: 'weapon', attack: 17, description: '巡护者原型部件；深层精英或定向研究取得。', price: 0 },
  filtercoat: { name: '循环滤尘衣', type: 'equipment', slot: 'armor', defense: 12, description: '巡护者原型部件；两件组合改善长时间恢复与污染应对。', price: 0 },
  pulsespear: { damageType:'energy', name: '脉冲突击矛', type: 'equipment', slot: 'weapon', armorPenetration: 0.12, attack: 22, description: '固有防护穿透12%。脉冲突击原型部件；两件组合支持近战暴击。', price: 0 },
  shockplate: { name: '跃迁缓冲甲', type: 'equipment', slot: 'armor', defense: 14, description: '脉冲突击原型部件；闪避后创造短暂进攻窗口。', price: 0 },
  coilcarbine: { damageType:'energy', name: '中继线圈枪', type: 'equipment', slot: 'weapon', attack: 19, description: '中继工兵原型部件；配合战地工程改变布置节奏。', price: 0 },
  relayrig: { energyResistance:.12, name: '分布供能背架', type: 'equipment', slot: 'armor', defense: 13, description: '中继工兵原型部件；两件组合降低陷阱与炮台材料消耗。', price: 0 },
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
  { id: 'supplies', name: '避难所补给线', description: '完成 5 次搜刮，建立第一批储备。', goal: 'scavenges', target: 5, reward: { credits: 35, xp: 25, items: { medkit: 2, circuit: 2 } } },
  { id: 'patrol', name: '清理校园连廊', description: '清除 8 批感染体，让幸存者能够通过。', goal: 'kills', target: 8, reward: { credits: 60, xp: 40, items: { access: 1, scrap: 6 } } },
  { id: 'maker', name: '重启实训车间', description: '完成 3 次制作，恢复物资循环。', goal: 'crafted', target: 3, reward: { credits: 45, xp: 30, items: { circuit: 3, ration: 3 } } },
];

export const ACTIVITIES = [
  { id: 'scavenge', name: '搜刮物资', description: '每 12 秒搜集废料、补给和信用点，消耗 6 体力。', duration: 12 },
  { id: 'train', name: '技能训练', description: '每 8 秒提升所选技能，消耗 5 体力。', duration: 8 },
  { id: 'patrol', name: '清剿感染体', description: '按远征模式每 12 至 30 秒结算；低生命自动治疗，消耗 8 体力。离线生命不足时安全回收，恢复后自动继续。', duration: 12 },
  { id: 'recover', name: '休整恢复', description: '每 6 秒恢复 18 生命与 24 体力，可以持续挂机。', duration: 6 },
];
