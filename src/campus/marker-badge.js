// A camera-facing navigation badge, not light cast on the environment.
import * as THREE from 'three';

export function makeMarkerBadge(label, color, width, height=1.42) {
  const canvas=document.createElement('canvas');
  const numeric=label.startsWith('#');
  canvas.width=numeric?128:256; canvas.height=64;
  const ink=canvas.getContext('2d');
  ink.strokeStyle=color;
  ink.fillStyle='rgba(9,17,22,.96)';
  ink.lineWidth=4;
  ink.beginPath();ink.roundRect(6,6,canvas.width-12,52,11);ink.fill();ink.stroke();
  ink.fillStyle=color;
  ink.font=numeric?'800 42px sans-serif':'700 29px "Noto Sans SC", "Microsoft YaHei", sans-serif';
  ink.textAlign='center';
  ink.textBaseline='middle';
  ink.fillText(label,canvas.width/2,33,canvas.width-24);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,toneMapped:false,fog:false});
  const marker=new THREE.Sprite(material);
  marker.scale.set(width,height,1);
  return marker;
}
