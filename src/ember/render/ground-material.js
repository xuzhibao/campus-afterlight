import * as THREE from 'three';
import {GROUND_HEIGHT_BAND, GROUND_UP} from '../ground-material.js';

// Keep the optional Three renderer bound to the same world sample and native
// depth/lighting, without placing a second surface above the source terrain.
export function bindThreeGroundMaterial(material,texture,terrain){
  material.onBeforeCompile=shader=>{
    shader.uniforms.uTerrain={value:texture};
    shader.uniforms.uTerrainBounds={value:new THREE.Vector4(...terrain.bounds)};
    shader.uniforms.uTerrainHeight={value:new THREE.Vector2(...GROUND_HEIGHT_BAND)};
    shader.uniforms.uTerrainUp={value:GROUND_UP};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 vTerrainPosition;\nvarying float vTerrainUp;')
      .replace('#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvTerrainPosition=(modelMatrix*vec4(transformed,1.0)).xyz;\nvTerrainUp=normalize(mat3(modelMatrix)*normal).y;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec3 vTerrainPosition;
        varying float vTerrainUp;
        uniform sampler2D uTerrain;
        uniform vec4 uTerrainBounds;
        uniform vec2 uTerrainHeight;
        uniform float uTerrainUp;`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        if(vTerrainUp>uTerrainUp&&vTerrainPosition.y>=uTerrainHeight.x&&vTerrainPosition.y<uTerrainHeight.y){
          vec2 terrainUV=(vTerrainPosition.xz-uTerrainBounds.xy)/(uTerrainBounds.zw-uTerrainBounds.xy);
          if(all(greaterThanEqual(terrainUV,vec2(0.)))&&all(lessThan(terrainUV,vec2(1.)))){
            vec4 terrainColor=texture2D(uTerrain,terrainUV);
            diffuseColor.rgb=mix(diffuseColor.rgb,pow(terrainColor.rgb,vec3(2.2)),terrainColor.a);
          }
        }`);
  };
  material.customProgramCacheKey=()=> 'ember-r277-ground-material';
  material.needsUpdate=true;
}
