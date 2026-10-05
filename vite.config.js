import { defineConfig } from 'vite';
export default defineConfig({
  build:{rollupOptions:{input:{main:'index.html',dungeon:'dungeon.html'},output:{manualChunks(id){
    if(id.includes('node_modules/three/examples/'))return'loaders';
    if(id.includes('node_modules/three/'))return'three';
  }}}}
});
