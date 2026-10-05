export const PORTABLE_FORMAT='afterlight-portable-save';
const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
export function encodePortableSave(save,now=Date.now()){
  return JSON.stringify({format:PORTABLE_FORMAT,createdAt:now,game:save},null,2);
}
export function decodePortableSave(text){
  if(typeof text!=='string'||text.length>2*1024*1024)throw new Error('存档文件过大或格式无效。');
  let parsed;try{parsed=JSON.parse(text);}catch{throw new Error('无法读取 JSON 存档。');}
  if(parsed?.format&&parsed.format!==PORTABLE_FORMAT)throw new Error('这不是余烬校园存档。');
  const save=parsed?.format===PORTABLE_FORMAT?parsed.game:parsed;
  if(!object(save)||![1,2].includes(save.version)||typeof save.roomId!=='string'||!object(save.inventory)||!object(save.skills))throw new Error('存档版本或角色结构不受支持。');
  if(save.gearBag&&(!Array.isArray(save.gearBag)||save.gearBag.length>1000))throw new Error('装备数据异常。');
  // MudGame performs field validation and migration before this becomes live state.
  return save;
}
