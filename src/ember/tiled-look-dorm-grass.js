// Shade grass in the two source-surveyed dorm crosscourts. Each leaf forks around a
// planted low crown; folded faces, dull roots and seed tips do not rotate with the camera.
import {DORM_VERGE_ROOTS} from './tiled-dorm-verge-registration.js';
import {GRASS_CLUMPS} from './tiled-dorm-grass-registration.js';
import {R277_MATERIAL,linearColor} from './tiled-light.js';

export function makeDormGrass(worldFromPixel,includeVerges=true){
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
  if(includeVerges)for(const [row,tufts] of DORM_VERGE_ROOTS.entries())for(const [px,pz,k,cm,r,g,b] of tufts){
    const [x,z]=worldFromPixel(px,pz),floor=3.006,H=cm/100,base=k*Math.PI/128;
    const root=[r*.78,g*.78,b*.72],shade=[r*.88,g*.91,b*.81];
    const leaf=[r*.99+3,g*1.01+5,b*.93],light=[r+10,g+10,b+1],straw=[r*.92+23,g*.88+8,b*.72];
    const broad=row<2,N=broad?4+k%3:4+k%2;
    for(let j=0;j<N;j++){
      const a=base+j*2.4+.11*Math.cos(k+j),dx=Math.cos(a),dz=Math.sin(a);
      const size=H*(.72+((k+17*j)%37)/100),length=size*(broad?1.45:.92);
      const width=size*(broad?.27:.13);
      const P=(s,t,h)=>[x+dx*s-dz*t,floor+h,z+dz*s+dx*t];
      const stem=P(0,0,.004),joint=P(length*.46,0,size*(broad?.54:.71));
      const left=P(length*.42,-width,size*(broad?.4:.58)),right=P(length*.55,width*.79,size*(broad?.37:.61));
      const l2=P(length*.74,-width*.69,size*.50),r2=P(length*.77,width*.61,size*.49);
      const tip=P(length,Math.sin(k+j)*width*.18,size*(broad?.35:.98));
      face(stem,joint,left,root);face(stem,right,joint,shade);
      if(broad){
        // Squat plantain rosettes. A folded hexagonal leaf breaks the edge
        // skyward from both directions; it never stands up to face the lens.
        face(left,joint,l2,leaf); face(l2,joint,tip,light);face(joint,right,r2,leaf);face(joint,r2,tip,shade);
      }else{
        face(left,joint,tip,leaf); face(joint,right,tip,light);
        if(j===0&&k%3===0){
          const stalk=P(length*.33,0,size*1.03),ear=P(length*.36,0,size*1.18);
          const w=P(length*.32,-.018,size*.98),v=P(length*.37,.018,size*.99);
          face(joint,stalk,w,shade);face(stalk,ear,v,straw);face(w,ear,stalk,straw);
        }
      }
    }
  }
  return {name:'r277-east-court-rooted-grass',pos:new Float32Array(pos),normal:new Float32Array(normal),
    color:new Float32Array(colors),idx:new Uint32Array(idx),tiledMaterial:R277_MATERIAL.leaf,tiledView:'angled',tiledCastShadow:true};
}
