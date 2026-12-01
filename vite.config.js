import { defineConfig } from 'vite';
export default defineConfig({
  build:{emptyOutDir:false,rollupOptions:{input:{main:'index.html',dungeon:'dungeon.html',campusRts:'campus-rts.html'},output:{manualChunks(id){
    if(id.includes('node_modules/three/examples/'))return'loaders';
    if(id.includes('node_modules/three/'))return'three';
  }}}}
});
