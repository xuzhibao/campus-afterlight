import {get,write,visible,disable} from './primitives.js';

function caption(info,rosters) {
  if(!info) return '空';
  if(!info.ok) return '无法读取';
  return (rosters[info.hostFactionId]?.name??'外区')+' · 第 '+info.tick+' 步';
}

export async function chooseArchive(shelf,rosters) {
  const info=shelf.read();
  if(!info?.ok) return null;
  const cover=get('start-screen'), text=get('session-title');
  visible(get('world'),false);
  visible(get('loading'),false);
  visible(cover,true);
  write(text,caption(info,rosters));
  const picked=await new Promise(resolve=>{
    get('session-continue').onclick=()=>{
      const result=shelf.resume();
      if(result.ok) resolve(result);
      else write(text,result.message);
    };
    get('session-new').onclick=()=>resolve(null);
  });
  visible(cover,false);
  visible(get('loading'),true);
  visible(get('world'),true);
  return picked;
}

export function archivePanel(host,rosters,frame) {
  const dialog=get('archive-dialog'), status=get('session-status');
  const label=info=>caption(info,rosters);
  function show() {
    const {current,backup}=host.read();
    write(get('session-slot'),label(current));
    write(get('session-prev'),label(backup));
    disable(get('session-load'),current?.ok?'':'尚无档案，请先封存本局或导入文件。');
    disable(get('session-backup'),backup?.ok?'':'暂无备份，换卷时会保留上一份档案。');
    write(status,current?.ok===false ? current.message : '封存即停表，离开时续写本局。');
  }
  function perform(action,verb) {
    const outcome=action();
    show();
    write(status,outcome.ok ? verb+' · '+label(outcome) : outcome.message);
  }
  function confirm(message,action,verb) {
    write(get('archive-reason'),message);
    get('archive-confirm').onclick=()=>{
      dialog.close();
      perform(action,verb);
    };
    dialog.showModal();
  }
  get('archive-cancel').onclick=()=>dialog.close();
  get('session-save').onclick=()=>{
    const {current}=host.read();
    if(current?.ok) confirm('覆盖 '+label(current)+'？原档将移至备份。',host.save,'已封存');
    else perform(host.save,'已封存');
  };
  get('session-export').onclick=()=>perform(host.exportFile,'已导出');
  get('session-load').onclick=()=>confirm('读回封存时点？本局未封存的进度会丢失。',host.load,'正在接入');
  get('session-backup').onclick=()=>confirm('交换当前档案与上次备份？',host.restoreBackup,'正在接入');
  const input=get('session-import');
  input.onchange=async()=>{
    const [file]=input.files;
    if(!file) return;
    input.value='';
    const draft=await host.importFile(file);
    if(get('deployment-panel').hidden) return;
    if(!draft.ok) return write(status,draft.message);
    const backup=host.read().current ? '原档将移至备份。' : '将备份当前战局。';
    confirm('接入 '+label(draft.info)+'？'+backup,draft.apply,'正在接入');
  };
  function project() {
    if(!get('deployment-panel').hidden) {
      const {hostFactionId,tick}=frame().meta;
      write(get('session-live'),label({ok:true,hostFactionId,tick}));
    }
  }
  return {show,project,dialog};
}
