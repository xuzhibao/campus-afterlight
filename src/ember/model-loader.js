// The archive model remains an external, byte-identical asset; no CDN is needed.
export async function loadCampusModel(progress = () => {}) {
 const response = await fetch((import.meta.env?.BASE_URL || "/") + 'ember-campus/ember-campus-rebuilt.glb');
 if (!response.ok) throw new Error('校园模型加载失败（HTTP ' + response.status + '）');
 const total = Number(response.headers.get('content-length')) || 0;
 if (!response.body || !total) {const bytes = await response.arrayBuffer();progress(1);return bytes;}
 const reader = response.body.getReader(), chunks = [];let loaded = 0;
 while (true) {const {done,value} = await reader.read();if(done)break;chunks.push(value);loaded += value.byteLength;progress(Math.min(.99,loaded / total));}
 const result = new Uint8Array(loaded);let offset = 0;
 for (const chunk of chunks) {result.set(chunk,offset);offset += chunk.byteLength;}
 progress(1);return result.buffer;
}
