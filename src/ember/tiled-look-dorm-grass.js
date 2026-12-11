// Shade grass in the two source-surveyed dorm crosscourts. Each leaf forks around a
// planted low crown; folded faces, dull roots and seed tips do not rotate with the camera.
import {GRASS_CLUMPS} from './tiled-dorm-grass-registration.js';
import {R277_MATERIAL,linearColor} from './tiled-light.js';

export function makeDormGrass(worldFromPixel){
  const pos=[],normal=[],colors=[],idx=[];
  function face(a,b,c,ink){
    const ab=b.map((v,i)=>v-a[i]), ac=c.map((v,i)=>v-a[i]);
    const n=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
    const len=Math.hypot(...n), at=pos.length/3, rgb=linearColor(ink);
    for(const v of [a,b,c]){
      pos.push(...v);normal.push(n[0]/len,n[1]/len,n[2]/len);colors.push(...rgb);
    }
    idx.push(at,at+1,at+2);
  }
  for(const [side,roots] of GRASS_CLUMPS.entries())for(const [px,pz,seed,cm,r,g,b] of roots){
    const [x,z]=worldFromPixel(px,pz),floor=3.008,height=cm*.01,heading=2*Math.PI*seed/256;
    const tone=(m,dr,dg,db)=>[r*m+dr,g*m+dg,b*m+db];
    const root=tone(.79,-2,-6,-7),blade=tone(.96,2,3,-2),rib=tone(1.0,7,7,-1),hay=tone(.89,23,12,0);
    const count=4+seed%3;
    for(let j=0;j<count;j++){
      const a=heading+j*2.39996+Math.sin(seed+3*j)*.24,dx=Math.cos(a),dz=Math.sin(a);
      const h=height*(.55+.45*((seed+29*j)%73)/72), len=h*(.68+((seed+11*j)%31)/50);
      const broad=side===0?.054:.064, width=broad+.018*((seed+7*j)%13)/12;
      const P=(t,w,y)=>[x+dx*t-dz*w,floor+y,z+dz*t+dx*w];
      const heel=P(.008,-width*.12,0), L=P(len*.37,-width,h*.61), R=P(len*.39,width*.67,h*.63);
      const fold=P(len*.40,0,h*.78), tip=P(len, Math.sin(j+seed)*.029,h*(j%2?.86:.97));
      face(heel,fold,L,root); face(heel,R,fold,blade); face(L,fold,tip,blade); face(fold,R,tip,rib);
      // The warmer bank has a few lodged seed heads, at unequal heights and world bearings.
      if(side===1&&j===(seed%count)&&seed%3===0){
        const joint=P(len*.72,0,h*.91), ear=P(len*1.21,-.009,h*1.14);
        const r1=P(len*.94,-.029,h*1.05),r2=P(len*.94,.022,h*1.00);
        face(joint,ear,r1,hay);face(joint,r2,ear,rib);
      }
    }
  }
  return {name:'r277-east-court-rooted-grass',pos:new Float32Array(pos),normal:new Float32Array(normal),
    color:new Float32Array(colors),idx:new Uint32Array(idx),tiledMaterial:R277_MATERIAL.leaf,tiledView:'angled',tiledCastShadow:true};
}
