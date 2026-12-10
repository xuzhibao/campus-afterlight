// Existing 08 folding evacuation plan. Both moving subjects and ink footprints
// are local to this living room; outdoor units or unseen loot never enter it.
export function drawDormFloorplan(canvas,scene,player,ink='#d4c8a1'){
 const w=canvas.width,h=canvas.height,g=canvas.getContext('2d');
 if(!g||!w||!h)return;
 const sx=scene.centerX,sz=scene.centerZ,s=Math.min((w-44)/16,(h-28)/13.5);
 const X=x=>w/2+(x-sx+1.5)*s,Z=z=>h/2+(z-sz)*s;
 g.fillStyle='#252a25';g.fillRect(0,0,w,h);
 const room=[[-9,-6],[6,-6],[6,6],[-3,6],[-3,4],[-9,4]];
 g.beginPath();room.forEach(([x,z],i)=>i?g.lineTo(X(sx+x),Z(sz+z)):g.moveTo(X(sx+x),Z(sz+z)));g.closePath();
 g.lineWidth=2;g.fillStyle='#555448';g.fill();g.strokeStyle=ink;g.stroke();
 for(const o of scene.obstacles){
  if(o.id==='study-outside')continue;
  const x=X(o.x-o.w/2),z=Z(o.z-o.d/2);
  g.fillStyle=o.id==='wardrobe'?'#856c49':'#363c34';g.fillRect(x,z,o.w*s,o.d*s);
  g.strokeStyle=o.id==='wardrobe'?'#e1bb79':'#888776';g.lineWidth=1;g.strokeRect(x+.5,z+.5,o.w*s-1,o.d*s-1);
 }
 const exit=scene.props.find(q=>q.kind==='exit'),closet=scene.props.find(q=>q.id==='study-wardrobe');
 const ex=X(exit.x),ez=Z(exit.z),wx=X(closet.x),wz=Z(closet.z);
 g.textBaseline='bottom';g.font='600 12px "Microsoft YaHei",sans-serif';
 g.fillStyle='#eee1b8';g.textAlign='center';g.fillText('书房',X(sx-6.5),Z(sz-.65));
 g.fillStyle='#e2c084';g.textAlign='right';g.fillText('木衣柜',wx-4,wz-4);
 g.fillStyle='#dbd7af';g.fillRect(ex-6,ez-2,12,3);g.textAlign='left';g.fillText('双扇门',ex+7,ez-3);
 g.fillStyle='#f5d68c';g.strokeStyle='#23271f';g.lineWidth=1.5;g.beginPath();g.arc(X(player.x),Z(player.z),4,0,Math.PI*2);g.fill();g.stroke();
}
