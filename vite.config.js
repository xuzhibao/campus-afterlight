import {defineConfig} from 'vite';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

// Never copy the entire historical public tree. Only map inputs, registered art
// and license credits are shipped. Sources and reference models stay intact.
function mapAssets() {
  let root;
  return {
    name: 'campus-map-assets',
    apply: 'build',
    configResolved(config) { root = config.publicDir; },
    generateBundle() {
      const read = file => readFileSync(join(root, file));
      const dir = 'ember-campus/data/maps/';
      const map = dir + 'r277_south.json';
      const config = JSON.parse(read(map));
      const mesh = dir + config.sceneGeometry;
      const scene = JSON.parse(read(mesh));
      const art = new Set(scene.groups.map(g => g.tiledAsset).filter(Boolean));
      art.add(scene.weather.image.file);
      for (const material of scene.details) art.add(material.image.file);
      const files = ['favicon.svg', 'THIRD_PARTY_NOTICES.md', 'licenses/three.txt',
        'ember-campus/LICENSE-THREE.txt', map, mesh, dir + scene.buffer,
        config.source.manifest, config.source.buildings,
        'ember-campus/data/factions.json', 'ember-campus/data/events.json',
        'ember-campus/data/blueprints.json',
        ...[...art].map(path => join(dir,scene.assetRoot,path).replaceAll('\\','/'))];
      for (const fileName of files) this.emitFile({type:'asset',fileName,source:read(fileName)});
    }
  };
}

export default defineConfig({
  appType: 'mpa',
  plugins: [mapAssets()],
  build: {
    outDir: 'output/stage2',
    emptyOutDir: false,
    copyPublicDir: false,
    rollupOptions: { output: {manualChunks(id) {
      if (id.endsWith('/three/build/three.core.js')) return 'three-core';
      if (id.includes('node_modules/three/')) return 'three';
    }} }
  }
});
