const unavailable=()=>({ok:false,code:'NO_CHANNEL',message:'战场电台未接通，请在同一浏览器重新入席。'});
const left=()=>({ok:false,code:'CLOSED',message:'席位已交还。'});

// The owner supplies either its initial faction or one opaque, one-use
// ticket. Subsequent orders have no seat selector, lease, tick or game seq.
export function connectRoom(port,auth,owner) {
  const pending=new Map(), subscribers=new Set();
  let id=0, closing, finished=false, current, report;
  const disconnected=new Promise(resolve=>{report=resolve;});
  function finish(reason) {
    if(finished) return;
    finished=true;
    subscribers.clear();
    for(const resolve of pending.values()) resolve(reason);
    pending.clear();
    report(reason);
    port?.close();
  }
  function submit(op,body={}) {
    if(finished || closing) return Promise.resolve(left());
    if(!port) return Promise.resolve(unavailable());
    return new Promise(resolve=>{
      pending.set(++id,resolve);
      port.postMessage({id,op,...body});
    });
  }
  if(port) {
    port.onmessage=({data})=>{
      if(data.disconnect) return finish(unavailable());
      if(data.ping) return port.postMessage({op:'pong'});
      if(data.frame) {
        current=data.frame;
        if(!closing) for(const project of subscribers) project(data);
      } else {
        pending.get(data.id)?.(data.body);
        pending.delete(data.id);
      }
    };
    port.addEventListener('close',()=>finish(closing ? left() : unavailable()),{once:true});
    owner?.addEventListener('error',()=>finish(unavailable()),{once:true});
    port.start();
  }
  const ready=submit('enter',{auth}).then(result=>{
    if (!result.ok) {
      finish(result);
      throw Object.assign(new Error(result.message),{code:result.code});
    }
    current=result.frame;
    return result;
  });
  function subscribe(project) {
    if(!finished && !closing) {
      subscribers.add(project);
      if(current) project({frame:current,results:[]});
    }
    return ()=>subscribers.delete(project);
  }
  function close() {
    if(!closing) closing=submit('leave').then(result=>{finish(result.ok ? left() : result);return result;});
    return closing;
  }
  return Object.freeze({ready,disconnected,subscribe,close,
    invite:()=>submit('invite'),send:command=>submit('send',{command})});
}

function dial(auth) {
  let worker;
  try {
    worker=new SharedWorker(new URL('./room-worker.js',import.meta.url),
      {name:'ember-campus-r277-v3',type:'module',extendedLifetime:true});
  } catch {return connectRoom(null,auth);}
  return connectRoom(worker.port,auth,worker);
}
export const openRoom=({factionId})=>dial({factionId});
export const joinRoom=ticket=>dial({ticket});
