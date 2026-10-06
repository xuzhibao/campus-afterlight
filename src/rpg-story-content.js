// Original campus fiction developed through the recorded DeepSeek discussion.
// Branches change persistent strategy; they never delete maps or invalidate gear.
export const STORY_CHAPTERS=[
  {id:1,name:'补给线之外',summary:'广播只剩杂音，宿舍里的库存还能维持几天。林澈希望先稳住生活，许青认为必须查明校外信号；阿禾在两者之间调配最后一批运输车。',dialogue:[{npc:'值班员林澈',text:'重建从下一顿饭开始。先决定我们把人手用在哪里。'},{npc:'后勤员阿禾',text:'拆一台机器就多一份材料，也多一阵响声。路线要算清楚。'}],branches:[
    {id:'supply-first',name:'补给优先',description:'离线效率提高 5 个百分点，但运输噪声增加 5%。',cost:{credits:20,scrap:8},effects:{offlineEfficiency:.05,noiseMultiplier:1.05}},
    {id:'field-survey',name:'外部调查',description:'装备掉落概率提高 2 个百分点，但作业噪声增加 12%。',cost:{credits:20,circuit:2},effects:{gearChance:.02,noiseMultiplier:1.12}},
    {id:'silent-recovery',name:'静默回收',description:'噪声降低 15%，材料收益提高 5%，直接伤害降低 5%。',cost:{credits:20,scrap:8},effects:{noiseMultiplier:.85,materialMultiplier:1.05,damageMultiplier:.95}}
  ]},
  {id:2,name:'灯亮之后',summary:'周衡找到了工坊电网的断点。陆遥的旧档案能提供三种接线方法，H-03提醒大家：恢复供电也会重新唤醒地下的设备。',dialogue:[{npc:'工程师周衡',text:'先把线路接上，再决定它为谁服务。工坊、医疗、前线，都在等电。'},{npc:'档案员陆遥',text:'旧方案可以改。我们需要的不是完美电网，是能修得起的电网。'}],branches:[
    {id:'workshop-grid',name:'工坊主干',description:'炮台伤害提高 10%，材料收益提高 5%，噪声增加 10%。',cost:{credits:45,scrap:12,circuit:3},effects:{turretMultiplier:1.1,materialMultiplier:1.05,noiseMultiplier:1.1}},
    {id:'island-grid',name:'分区微网',description:'污染抗性提高 8 个百分点，离线效率提高 4 个百分点，直接伤害降低 5%。',cost:{credits:45,circuit:5},effects:{pollutionResistance:.08,offlineEfficiency:.04,damageMultiplier:.95}},
    {id:'frontline-grid',name:'前线充能',description:'直接伤害提高 8%，噪声增加 10%。',cost:{credits:45,scrap:10,circuit:3},effects:{damageMultiplier:1.08,noiseMultiplier:1.1}}
  ]},
  {id:3,name:'回声的源头',summary:'地下控制台显示污染并非来自感染体，而是仍在重复事故前指令的实验系统。许青负责打开通道，H-03与陆遥争论要净化、取样，还是回收其中的能源。',dialogue:[{npc:'巡逻队长许青',text:'封门能挡住今天的危险。要解决明天的危险，我们得进去。'},{npc:'医护终端 H-03',text:'风险可以测量。请把撤退条件写在行动方案里。'}],branches:[
    {id:'contain-and-clean',name:'封堵净化',description:'污染抗性提高 12 个百分点，装备掉落概率降低 1 个百分点。地图继续开放。',cost:{credits:70,scrap:18,circuit:5},effects:{pollutionResistance:.12,gearChance:-.01}},
    {id:'energy-reclaim',name:'引流回收',description:'材料收益提高 10%，污染抗性降低 5 个百分点。',cost:{credits:70,circuit:7},effects:{materialMultiplier:1.1,pollutionResistance:-.05}},
    {id:'sample-research',name:'样本研究',description:'装备掉落概率提高 3 个百分点，噪声增加 15%。',cost:{credits:70,scrap:12,circuit:6},effects:{gearChance:.03,noiseMultiplier:1.15}}
  ]},
  {id:4,name:'校园再次回应',summary:'净化节点与供电网络已经连成一体。校园可以重新接纳幸存者，但开放程度仍需决定。修复不意味着战斗停止，而是每次远征都有了值得保护的归处。',dialogue:[{npc:'值班员林澈',text:'灯亮了，诊室开门了。接下来，决定我们向外面发出什么信号。'},{npc:'医护终端 H-03',text:'修复完成。长期维护建议：继续回收、轮换巡逻、保存异常样本。'}],branches:[
    {id:'open-network',name:'开放网络',description:'离线效率提高 8 个百分点，噪声增加 15%。结局：回声灯塔。',cost:{credits:100,scrap:20,circuit:8},effects:{offlineEfficiency:.08,noiseMultiplier:1.15}},
    {id:'closed-purification',name:'闭锁净化',description:'污染抗性提高 15 个百分点，直接伤害降低 5%。结局：静默黎明。',cost:{credits:100,scrap:20,circuit:8},effects:{pollutionResistance:.15,damageMultiplier:.95}},
    {id:'shared-watch',name:'社区共治',description:'委托奖励提高 10%，个人材料收益降低 5%。结局：共同守望。',cost:{credits:100,scrap:20,circuit:8},effects:{contractMultiplier:1.1,materialMultiplier:.95}}
  ]}
];

export const MAP_STORY_EVENTS=[
  {id:'vending-machine',zone:'outskirts',name:'倾倒的贩卖机',x:10,z:15,npc:'后勤员阿禾',text:'电池还有余电。拆掉它能拿到零件，压低声音则可以保住里面的口粮。',options:[
    {id:'dismantle',name:'拆解机壳',cost:{},reward:{scrap:4},noise:24,contamination:0,description:'废料 +4，噪声 +24。'},
    {id:'quiet',name:'安静取出补给',cost:{credits:2},reward:{ration:1},noise:3,contamination:0,description:'配给 -2，口粮 +1，噪声 +3。'}]},
  {id:'broken-broadcast',zone:'outskirts',name:'破损的广播塔',x:-21,z:14,npc:'值班员林澈',text:'信号里混着撤离路线。让它发声可能引来感染体；静默读取需要一枚元件。',options:[
    {id:'broadcast',name:'开启广播',cost:{},reward:{credits:5,circuit:1},noise:30,description:'配给 +5，元件 +1，噪声 +30。'},
    {id:'listen',name:'读取缓存',cost:{circuit:1},reward:{scrap:5},noise:-10,description:'元件 -1，废料 +5，噪声 -10。'}]},
  {id:'polluted-water',zone:'outskirts',name:'污染水洼',x:18,z:18,npc:'医护终端 H-03',text:'运输箱落进了水里。直接回收省材料，净化后再拿更安全。',options:[
    {id:'retrieve',name:'直接回收',cost:{},reward:{scrap:5,circuit:1},contamination:18,description:'废料 +5，元件 +1，污染 +18。'},
    {id:'filter',name:'过滤取水',cost:{scrap:3},reward:{ration:2},contamination:-15,description:'废料 -3，口粮 +2，污染 -15。'}]},
  {id:'collapsed-corridor',zone:'reactor',name:'塌方岔路',x:-16,z:7,npc:'巡逻队长许青',text:'封板后是维护通道。拆开封板能缩短路程，但会留下明显的作业声。',options:[
    {id:'shortcut',name:'拆出维护通道',cost:{scrap:4},reward:{circuit:2},noise:20,openRoute:true,description:'废料 -4，元件 +2，噪声 +20，打开维护捷径。'},
    {id:'reinforce',name:'加固外侧通道',cost:{scrap:2},reward:{credits:4},contamination:-10,description:'废料 -2，配给 +4，污染 -10。'}]},
  {id:'old-laboratory',zone:'reactor',name:'旧实验室',x:17,z:7,npc:'档案员陆遥',text:'记录仍然完整。带回档案能帮助工坊，封存实验台则能减少暴露。',options:[
    {id:'archive',name:'回收档案',cost:{},reward:{circuit:3},contamination:20,description:'元件 +3，污染 +20。'},
    {id:'seal',name:'封存实验台',cost:{circuit:1},reward:{scrap:3},contamination:-20,description:'元件 -1，废料 +3，污染 -20。'}]},
  {id:'underground-drain',zone:'reactor',name:'地下排水管',x:-2,z:-14,npc:'工程师周衡',text:'备用管道能把污染引走。接泵需要材料，拆阀则会让储液直接释放。',options:[
    {id:'pump',name:'接入净化泵',cost:{scrap:4,circuit:1},reward:{credits:8},contamination:-25,noise:8,description:'废料 -4，元件 -1，配给 +8，污染 -25，噪声 +8。'},
    {id:'salvage',name:'拆下控制阀',cost:{},reward:{scrap:7},contamination:22,description:'废料 +7，污染 +22。'}]}
];
