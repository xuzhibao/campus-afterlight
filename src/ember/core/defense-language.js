// A bounded radio vocabulary. Only registered points and standard plans can
// become operands. Other text is never copied into an executable field.
const equipment={
  turret:['守路电网塔','守路炮塔','防御炮塔','防御塔','电网塔','炮塔','塔'],
  relay:['声波中继桩','中继节点桩','中继节点','中继桩','中继器','中继'],
  cover:['折叠移动掩体','折叠掩体','移动掩体','掩体']
};

function vocabulary(map,standards) {
  const words=[];
  function add(token,target,aliases) {
    for(const name of new Set(aliases)) if(name) words.push({name,token,target});
  }
  for(const zone of Object.values(map.zones)) {
    const {name,node}=zone;
    add('@',zone,[name,name.replace(/广场$|枢纽$/u,''),name.replace('楼走廊','走廊'),
      node?.name,node?.name.replace('接入','')]);
  }
  add('@',null,['我方主站','本队主站','后方主站','主站','我方基地','基地','本营']);
  for(const spec of Object.values(standards)) add('#',spec,[spec.name,...(equipment[spec.chassis]??[])]);
  add('%','vanguard',['护卫小队','护卫班组','护卫队','护卫']);
  return words.sort((a,b)=>b.name.length-a.name.length);
}

function scan(text,words) {
  const tokens={'@':[],'#':[],'%':[]};
  let phrase='';
  for(let i=0;i<text.length;){
    const hit=words.find(w=>text.startsWith(w.name,i));
    if(!hit) {phrase+=text[i++]; continue;}
    phrase+=hit.token;
    tokens[hit.token].push(hit.target);
    i+=hit.name.length;
  }
  return {phrase,places:tokens['@'],equipment:tokens['#'],guards:tokens['%']};
}

const place='(?:在|到|给|替|为|沿|往|去)?@(?:的)?(?:旁边|附近|旁|周围|周边|一带|那边|边上|这里|这边)?';
const threat='(?:告急|有敌人|有敌情|遭到攻击|受到威胁|遭到袭击|有敌军|敌袭|需要增援)?';
const urgent='(?:立即|立刻|马上|赶紧|尽快|现在|快)?';
const polite='(?:麻烦你|请你|请|麻烦)?'+urgent+'(?:帮我们|帮我|给我|替我)?'+urgent;
const action='(?:再)?(?:建造|修建|搭建|架设|部署|布置|布设|放置|铺设|搭设|设立|安装|补建|建|造|修(?=[一1座个处道台根面])|立|补|搭|放|设|架)';
const item='(?:一|1)?(?:座|个|处|道|台|根|面)?#';
const protect='(?:守住|守卫|驻守|防守|守|保卫|保护|增援|支援|占领|接管)';
const squad='(?:派出|派遣|调派|派|调|让|命令)?(?:一队|一支)?%(?:前往|赶往|去|到)?';
const whole=pattern=>new RegExp('^'+polite+'(?:'+pattern+')(?:一下|吧|谢谢|谢谢你|辛苦了)?$','u');
const placeFirst=place+threat+polite;
const structure=whole(placeFirst+action+item+'|'+action+item+'(?:来|去)?(?:在|放在|部署在|用于|'+protect+')?'+place+
  '|(?:把|将)'+item+action+'(?:在|到)'+place);
const guard=whole(squad+protect+place+'|'+squad+place+protect+'|'+placeFirst+squad+protect);
const refused=(code,text)=>({ok:false,code,text});

export function interpretDefense(text,map,standards) {
  const clean=text.normalize('NFKC').replace(/[\s,。.!、:]/gu,'').replace(/^(?:战术|AI)?副官/u,'');
  if(/不要|禁止|别|不|无须|无需|取消|暂缓|停下|停止|撤销|勿|免建/u.test(clean))
    return refused('NEGATED','已按住行动。需要布防时，请发一条明确的新命令。');
  if(/[?吗么]|是否|能否|如果|假如|要是|如有|等到|可以|多少|查看|查询|建议/u.test(clean))
    return refused('QUESTION','询问不派工。请明确下达布防地点和工事。');
  if(/[@#%]/u.test(clean)) return refused('UNSUPPORTED','请使用本队地点和工事名称下令。');
  const {phrase,places,equipment,guards}=scan(clean,vocabulary(map,standards));
  if(places.length>1 || equipment.length+guards.length>1 ||
     /[2-9零两二三四五六七八九十几多]|然后|接着|同时|再去|并且|或者|分别|先.+再/u.test(phrase))
    return refused('MULTIPLE','一次只接一处、一项行动。请拆开发报。');
  if(!places.length)
    return refused('NO_LOCATION','没有对应的行动点。请点明本队主站或地图上的争夺点。');
  if(equipment.length && structure.test(phrase)) return {ok:true,zone:places[0],spec:equipment[0]};
  if(guards.length && guard.test(phrase)) return {ok:true,zone:places[0],guard:true};
  return refused('AMBIGUOUS','请明确行动，例如“在主站建一座炮塔”或“派护卫去守南门”。');
}
