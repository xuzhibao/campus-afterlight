import {createMcpAdapter} from '../core/mcp-adapter.js';

export const MCP_VERSION='2026-07-28';
export const PREFIX='io.modelcontextprotocol/';
const legacy='2025-11-25';
const supportedVersions=[MCP_VERSION,legacy];
const capabilities={tools:{},resources:{}};
const serverInfo={name:'ember-campus',version:'0.1.0'};
const object=value=>value!==null && typeof value==='object' && !Array.isArray(value);
const identifies=info=>typeof info?.name==='string' && typeof info.version==='string';

// A bound game is the only authority. Neither clientInfo nor the URI, RPC id,
// tool arguments or custom metadata can choose another engine or seat.
export function createMcpEndpoint(sim,factionId) {
  const api=createMcpAdapter(sim,factionId);
  let handshaking=false, initialized=false;
  return function receive(line) {
    let id, request;
    const fail=(code,message,data)=>JSON.stringify({jsonrpc:'2.0',id,error:{code,message,data}});
    try { request=JSON.parse(line); }
    catch { return fail(-32700,'Parse error'); }
    if (typeof request?.id==='string' || Number.isSafeInteger(request?.id)) id=request.id;
    if (!object(request) || request.jsonrpc!=='2.0' || typeof request.method!=='string') {
      return fail(-32600,'Invalid Request');
    }
    const {method,params={}}=request;
    if (!Object.hasOwn(request,'id')) {
      if (handshaking && method==='notifications/initialized') {
        initialized=true;
        handshaking=false;
      }
      // Notifications never dispatch game orders or produce responses.
      return;
    }
    if (id===undefined) return fail(-32600,'Invalid Request');
    const invalid=()=>fail(-32602,'Invalid params');
    if (!object(params) || ['factionId','actorId','seq','tick'].some(key=>Object.hasOwn(params,key))) return invalid();
    const meta=params._meta;
    if (meta!==undefined && !object(meta)) return invalid();
    const version=meta?.[PREFIX+'protocolVersion'];
    const legacyRequest=version===undefined && initialized;
    const reply=result=>JSON.stringify({jsonrpc:'2.0',id,result});
    if (method==='initialize' && version===undefined) {
      if (handshaking || initialized || typeof params.protocolVersion!=='string' ||
        !object(params.capabilities) || !identifies(params.clientInfo)) return invalid();
      handshaking=true;
      return reply({protocolVersion:legacy,serverInfo,capabilities});
    }
    if (method==='ping' && version===undefined && (handshaking || initialized)) return reply({});
    if (!legacyRequest) {
      if (typeof version!=='string' || !object(meta[PREFIX+'clientCapabilities'])) return invalid();
      const info=meta[PREFIX+'clientInfo'];
      if (info!==undefined && !identifies(info)) return invalid();
      if (version!==MCP_VERSION) return fail(-32022,'Unsupported protocol version',{supported:supportedVersions,requested:version});
    }
    if (params.cursor!==undefined) return invalid(); // No catalogue returned a cursor.
    const complete=(body,cacheable=true)=>reply(legacyRequest ? body : {
      resultType:'complete',_meta:{[PREFIX+'serverInfo']:serverInfo},
      ...(cacheable ? {cacheScope:'private',ttlMs:0} : {}),...body
    });
    switch(method) {
      case 'server/discover':
        if (!legacyRequest) return complete({supportedVersions,capabilities});
        break;
      case 'resources/list': return complete({resources:api.resources});
      case 'resources/templates/list': return complete({resourceTemplates:[]});
      case 'tools/list': return complete({tools:api.tools});
      case 'resources/read': {
        const {uri}=params;
        if (typeof uri!=='string') return invalid();
        const result=api.readResource(uri);
        if (!result.ok) return fail(legacyRequest ? -32002 : -32602,'Resource not found');
        return complete({contents:[{uri,mimeType:'application/json',text:JSON.stringify(result.data)}]});
      }
      case 'tools/call': {
        const {name,arguments:args={}}=params;
        if (typeof name!=='string' || !object(args) || !api.tools.some(t=>t.name===name)) return invalid();
        // The local port may have waited in a suspended tab. Expiry can only
        // forbid a write; it cannot grant a capability or replay an order.
        if (meta?.['campus.afterlight/expiresAt']<=Date.now()) return fail(-32602,'Expired request');
        const result=api.callTool(name,args);
        return complete({content:[{type:'text',text:JSON.stringify(result)}],
          structuredContent:result,isError:!result.ok},false);
      }
    }
    return fail(-32601,'Method not found');
  };
}
