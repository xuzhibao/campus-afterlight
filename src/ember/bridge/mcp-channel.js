import {MCP_VERSION,PREFIX,createMcpEndpoint} from './mcp-rpc.js';

// One UTF-8 JSON-RPC document per private MessagePort frame. There is no
// window message handler, broadcast channel, network listener or global engine.
const encode=new TextEncoder(), decode=new TextDecoder();
export const MCP_TIMEOUT_MS=2000;

export function installMCP(sim,port,factionId) {
  const receive=createMcpEndpoint(sim,factionId);
  function route({data}) {
    const reply=receive(decode.decode(data));
    if (reply!==undefined) port.postMessage(encode.encode(reply));
  }
  port.addEventListener('message',route);
  port.start();
  return ()=>{
    port.removeEventListener('message',route);
    port.close();
  };
}

export function connectMCP(port,release) {
  const pending=new Map();
  let serial=0, closed=false, notify;
  const disconnected=new Promise(resolve=>{notify=resolve;});
  const failure=(code,message)=>Object.assign(new Error(message),{code});
  function stop(reason) {
    if (closed) return;
    closed=true;
    notify(reason.code);
    port.removeEventListener('message',accept);
    port.removeEventListener('close',close);
    port.close();
    release?.();
    for(const {reject,timer} of pending.values()) {
      clearTimeout(timer);
      reject(reason);
    }
    pending.clear();
  }
  const close=()=>stop(failure('CLOSED','副官线路已关闭'));
  const expire=()=>stop(failure('TIMEOUT','副官线路超时'));
  function accept({data}) {
    const {id,jsonrpc,error,result}=JSON.parse(decode.decode(data));
    const entry=pending.get(id);
    if (!entry) return;
    if (entry.expiresAt<=Date.now()) return expire();
    pending.delete(id);
    clearTimeout(entry.timer);
    if (error) entry.reject(Object.assign(new Error(error.message),error));
    else if (jsonrpc!=='2.0' || result?.resultType!=='complete') entry.reject(failure('PROTOCOL','副官回执格式不符'));
    else entry.resolve(result);
  }
  port.addEventListener('message',accept);
  port.addEventListener('close',close);
  port.start();
  function send(method,params) {
    if (closed) return Promise.reject(failure('CLOSED','副官线路已关闭'));
    const id=++serial, expiresAt=Date.now()+MCP_TIMEOUT_MS;
    const _meta={
      [PREFIX+'protocolVersion']:MCP_VERSION,
      [PREFIX+'clientCapabilities']:{},
      [PREFIX+'clientInfo']:{name:'campus-radio',version:'0.1.0'},
      'campus.afterlight/expiresAt':expiresAt
    };
    const frame=encode.encode(JSON.stringify({jsonrpc:'2.0',id,method,params:{...params,_meta}}));
    return new Promise((resolve,reject)=>{
      pending.set(id,{resolve,reject,timer:setTimeout(expire,MCP_TIMEOUT_MS),expiresAt});
      port.postMessage(frame);
    });
  }
  const ready=send('server/discover').then(info=>{
    if (!info.supportedVersions.includes(MCP_VERSION) || !info.capabilities.tools || !info.capabilities.resources) {
      close();
      throw failure('PROTOCOL','副官频道不兼容');
    }
    return info;
  });
  async function request(method,params={}) {
    await ready;
    return send(method,params);
  }
  return Object.freeze({ready,request,close,disconnected});
}
