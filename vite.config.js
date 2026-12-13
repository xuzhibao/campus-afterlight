import {defineConfig} from 'vite';
import {campusPlayAssets} from './scripts/campus-play-assets.mjs';

export default defineConfig(({mode})=>{
  const play=mode==='campus-play';
  return {
    plugins: play ? [campusPlayAssets()] : [],
    build: {
      ...(play && {outDir:'output/campus-play', emptyOutDir:false, copyPublicDir:false}),
      rollupOptions:{
        input:play ? {main:'index.html'} : {main:'index.html',dungeon:'dungeon.html'},
        output:{manualChunks(id){
          if(id.includes('node_modules/three/examples/'))return 'loaders';
          if(id.includes('node_modules/three/'))return 'three';
        }}
      }
    }
  };
});
