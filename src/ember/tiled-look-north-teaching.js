// R277 北教学楼. Plan pixels follow the five occupied footprints; ornaments
// use the north sheet, NOT the two roof samples formerly wrapped on all sides.
// R196 records the public elevation. Returns and blind elevations continue
// that frame in depth; there is no new entrance, light or collision record.
import {structureKit,mat,chamfer} from './tiled-structure-kit.js';

const parts=['rear-1','front-1','west-link-1','west-link-2','east-link-1'];
export const NORTH_TEACHING_IDS=parts.map(k=>'r277-visual-teaching-north-'+k);
const {stone,glass,metal}=mat;

// R196 #1130–33: glazed shingles, membrane, concrete and closed rooflights.
// Small palette cuts are texel centres. Large cuts keep the irregular joints,
// patch boundaries and inscription; no oblique drawing serves as an elevation.
const chips={
  ink:[1463,531],iron:[1485,503],rail:[1453,516],sea:[1487,484],edge:[1462,521],
  frost:[1356,396],rain:[1416,407],sky:[1536,443],brass:[1509,170,1515,176],
  zinc:[1471,230,1543,246],grey:[1489,237],brim:[1864,157],lead:[1492,191],
  brick:[1474,176,1476,185],base:[1212,328,1332,342],frame:[1434,549],
  grout:[1202,237,1230,246],concrete:[1320,462,1344,469],sand:[1438,234,1445,242],
  ochre:[1724,487],soot:[1414,488],smoke:[1210,231],plum:[1242,252],
  back:[1480,526],old:[1354,472],rag:[1418,394],tile:[1132,365,1180,436],
  slate:[1144,361,1798,384],glaze:[1160,429,1685,445],blue:[1325,450],lime:[1330,456],
  membrane:[1823,224,1947,434],umber:[1192,151,1468,211],moss:[1576,151,1849,211],
  patch:[1716,394,1774,437],rivet:[1496,257,1534,268],
  sign:[1481,484,1508,499],door:[1466,525,1525,538],tag:[1400,503,1412,522],lightHousing:[1449,527,1459,539],flint:[1356,396,1359,404],
  print:[1526,306,1556,313],cap:[1870,140,1892,178],
};
const rect=Object.fromEntries(Object.entries(chips).map(([key,[x,y,r=x,b=y]])=>[key,[x+.5,y+.5,r+.5,b+.5]]));

export function makeNorthTeaching(world,art,buildings){
  const wings=NORTH_TEACHING_IDS.map(id=>buildings.find(b=>b.id===id));
  const stats={members:0,bays:0,rooflights:0},watchBays=[];
  const {box,bar,face,slab,groups}=structureKit(world,art,rect,2816,3840,stats);
  const tin=(x,z,r,s,lo,hi,c,top=c)=>box(x,z,r,s,lo,hi,c,metal,top);
  const [rear,front,,west,east]=wings;
  const {h:R}=rear,{h:F}=front,{h:W}=west,{h:E}=east;

  // Follow a face left to right looking in from outside. Depth is in plan
  // pixels; all jambs point into their openings. The backs are opaque glass.
  function elevation(x,z,dx,dz,length,height,floors,count,style='hall',wing=null){
    const p=(u,d,h)=>[x+dx*u-dz*d,z+dz*u+dx*d,h];
    function sheet(a,b,lo,hi,d,tone,kind=stone){
      face([p(a,d,hi),p(a,d,lo),p(b,d,lo),p(b,d,hi)],tone,kind);
    }
    function strip(a,b,lo,hi,d,e,tone,kind=metal,top=tone){
      const [x0,z0]=p(a,d),[x1,z1]=p(b,e);
      box(Math.min(x0,x1),Math.min(z0,z1),Math.max(x0,x1),Math.max(z0,z1),lo,hi,tone,kind,top);
    }
    const stair=style==='stair',door=style==='lobby',end=style==='end';
    const step=length/count,rise=(height-1.13)/floors;
    function bay(a,b,lo,hi,i,j){
      const d=stair?-3.65:-2.55;
      const phase=(i*11+j*7+x+z)%17,top=hi-(stair?.55:.44);
      const pane=stair?['rail','sea','rain','back'][phase%4]:['back','plum','smoke','iron','iron'][phase%5];
      // Register the lower glass, not the transom or any of the steel.
      // The optional watch circuit consumes these exact three bays per wing.
      if(wing&&j===2&&(wing==='west'?i>=count-3:i<3)){
        watchBays.push({id:wing+'-3-'+(i+1),left:p(a,d,lo),right:p(b,d,top-.07)});
      }
      sheet(a,b,lo,top,d,pane,glass);
      sheet(a,b,top,hi,d,stair?'sky':phase<5?'rain':'frame',glass);
      // Solid reveals, under-lintel, and a sloping outside nose. None of
      // the old flat, pale connector walls are left across the openings.
      face([p(a,0,hi),p(a,0,lo),p(a,d,lo),p(a,d,hi)],'soot');
      face([p(b,d,hi),p(b,d,lo),p(b,0,lo),p(b,0,hi)],'old');
      face([p(a,0,hi),p(a,d,hi),p(b,d,hi),p(b,0,hi)],'iron');
      face([p(a,d,lo),p(a,1.17,lo-.04),p(b,1.17,lo-.04),p(b,d,lo)],stair?'frost':'grey',metal);
      sheet(a,b,lo-.18,lo-.04,1.17,'frame',metal);
      face([p(a,1.17,lo-.18),p(a,0,lo-.18),p(b,0,lo-.18),p(b,1.17,lo-.18)],'soot');
      // A steel centre section and a raised transom preserve the cross
      // even when viewing from the opposite end of the covered gallery.
      const mid=(a+b)/2;
      strip(mid-.54,mid+.54,lo,hi,d,d+1,stair?'edge':'frame');
      sheet(a,b,top-.07,top+.06,d+.65,'ink',metal);
      if(stair||b-a>29)for(const u of [a+(b-a)*.25,b-(b-a)*.25])sheet(u-.34,u+.34,lo,hi,d+.29,'lead',metal);
      if(stair&&phase%4!==1){
        const t=a+(b-a)*.31;
        face([p(t,d+.15,top-.16),p(t-1.13,d+.15,top-.45),p(t-.55,d+.15,top-.45),p(t+.58,d+.15,top-.16)],'edge',glass);
      }
      if(phase===3||phase===14)sheet(a+.36,mid-.58,lo+.1,top-.1,d+.19,stair?'grey':'soot',glass);
      stats.bays++;
    }
    for(let i=0;i<count;i++){
      const u=i*step,v=u+step,a=u+(stair?3.1:end?7:2.65),b=v-(stair?3.1:end?7:2.65);
      const accent=stair||i%4===1;
      sheet(u,v,0,.86,door?-3.2:0,'base');
      for(let j=0;j<floors;j++){
        const y=.86+rise*j,lo=y+(stair?.34:.82),hi=y+rise-(stair?.56:.68);
        const panel=(i+2*j)%7===1?'sand':j===0?'grout':'concrete';
        if(door&&j<2){sheet(u,v,y,y+rise,-3.2,'frame');continue;}
        sheet(u,v,y,lo,0,panel);
        sheet(u,v,hi,y+rise,0,'grout');
        sheet(u,a,lo,hi,0,accent?'sand':'concrete');
        sheet(b,v,lo,hi,0,'concrete');
        bay(a,b,lo,hi,i,j);
      }
      if(i&&accent)strip(u-1.75,u+1.75,.36,height-.23,-.12,1.56,stair?'concrete':'sand',stone);
    }
    if(door){
      const h=.86+2*rise;
      face([p(0,0,h),p(0,0,0),p(0,-3.2,0),p(0,-3.2,h)],'frame');
      face([p(length,-3.2,h),p(length,-3.2,0),p(length,0,0),p(length,0,h)],'frame');
      face([p(0,0,h),p(0,-3.2,h),p(length,-3.2,h),p(length,0,h)],'iron');
    }
    for(let j=1;j<floors;j++){
      const y=.86+rise*j;
      strip(.1,length-.1,y-.12,y+.12,-.05,stair?2.1:.85,stair?'rail':'soot',metal,stair?'frost':'old');
      if(stair){
        strip(1,length-1,y+.12,y+.18,.28,2.26,'grey',metal,'frost');
        for(let i=1;i<count;i++)bar(p(i*step,1.52,y-.64),p(i*step,2.1,y-.13),.21,.18,'lead');
      }
    }
    sheet(0,length,height-.27,height,0,'frame');
    if(!door)strip(.28,length-.28,.06,.37,-.07,.37,'frame',stone,'grey');
    if(length>=90){
      const at=stair?length-1.4:1.25;
      strip(at-.66,at+.66,.47,height-.13,.1,1.37,'rail');
      for(let j=0;j<floors;j++){
        const y=1+rise*j;
        strip(at-1,at+1,y,y+.17,-.07,1.54,j===1?'ochre':'grey');
      }
      bar(p(at,.77,.56),p(at,2.19,.26),.23,.22,'rail');
    }
  }

  // The link returns stop at the two broad halls. Only the exposed 64px
  // east cheeks and the 32px west shoulder receive end windows.
  elevation(1888,192,-1,0,768,R,5,17);
  elevation(1120,320,1,0,768,R,5,17);
  elevation(1888,320,0,-1,128,R,5,4,'end');
  elevation(1120,192,0,1,128,R,5,4,'end');
  elevation(1888,416,-1,0,768,F,4,17);
  elevation(1120,544,1,0,308,F,4,7,'hall','west');
  elevation(1428,544,1,0,132,F,4,3,'lobby');
  elevation(1560,544,1,0,328,F,4,7,'hall','east');
  elevation(1888,544,0,-1,128,F,4,4,'end');
  elevation(1120,416,0,1,128,F,4,4,'end');
  elevation(1952,416,0,-1,96,E,4,4,'stair');
  elevation(1824,320,0,1,96,E,4,3);
  elevation(1888,416,1,0,64,E,4,2,'end');
  elevation(1952,320,-1,0,64,E,4,2,'end');
  elevation(1088,288,0,1,128,W,4,4,'end');
  elevation(1184,416,0,-1,96,W,4,3,'stair');
  elevation(1088,416,1,0,32,W,4,1,'end');
  elevation(1120,288,-1,0,32,W,4,1,'end');

  // Native heights are the deck datums. Keep the old L on the west and
  // turn the cap over it; the courtyard remains open to the ground.
  function deck(b,tone,trim){
    const [x,z,r,s]=b.footprintPx,h=b.h;
    box(x-1.65,z-1.65,r+1.65,s+1.65,h-.56,h-.29,'iron',metal,'grey');
    box(x-2.23,z-2.23,r+2.23,s+2.23,h-.29,h,trim,stone,tone);
    // Run long courses of native shingles parallel to the long
    // axis. Four courses take the lap across the unrolled top, not down
    // the face of the eave or through the wall corners.
    if(b===front){
      for(const [a,b,tile] of [[418,449,'slate'],[449,479,'glaze'],[479,510,'slate'],[510,542,'glaze']]){
        box(x+2,a,r-2,b,h,h+.054,'lead',metal,tile);
      }
    }
    for(const u of [x,r-2])tin(u,z,u+2,s,h,h+.36,'lead','brim');
    for(const y of [z,s-2])tin(x+2,y,r-2,y+2,h,h+.36,'lead','brim');
  }
  deck(rear,'zinc','lime');deck(front,'tile','blue');
  deck(east,'membrane','lime');deck(west,'tile','blue');deck(wings[2],'tile','blue');

  // R24 #617–625: two old waterproof fields, patched concrete, grates
  // and one spare roll. The original stain and repair seams stay registered.
  for(const [x,r,tone,grid] of [[1122,1454,'umber',1272],[1591,1886,'moss',1825]]){
    box(x,194,r,318,R,R+.09,'soot',stone,tone);
    for(const z of [209,302])tin(x,z,r,z+.74,R+.09,R+.14,'lead');
    const y=tone==='umber'?239:243;
    tin(grid-14,y-8,grid+14,y+8,R+.09,R+.17,'lead','ink');
    for(let u=-13;u<=12;u+=3)tin(grid+u,y-8,grid+u+1.45,y+8,R+.17,R+.24,'lead','grey');
  }
  // Two skids keep the membrane clear of the drain pan.
  for(const x of [1365,1390])box(x,225,x+4,240,R+.09,R+.49,'rail',metal,'grey');
  const roll=(i,end)=>[end,232+6*Math.cos(i*Math.PI/5),R+1.27+1.16*Math.sin(i*Math.PI/5)];
  for(let i=0;i<10;i++){
    face([roll(i,1357),roll(i,1400),roll(i+1,1400),roll(i+1,1357)],'rag',metal);
    for(const u of [1357,1400]){
      const v=[[u,232,R+1.27],roll(i,u),roll(i+1,u)];
      face(u===1357?v:v.reverse(),'rail',metal);
    }
  }
  for(const x of [1368,1392])for(let i=0;i<10;i++){
    const band=(j,u)=>{const [a,b,c]=roll(j,u);return [a,232+(b-232)*1.06,R+1.27+(c-R-1.27)*1.06];};
    face([band(i,x),band(i,x+1.45),band(i+1,x+1.45),band(i+1,x)],'brass',metal);
  }
  for(const [x,z] of [[1359,239],[1389,239],[1407,230]])box(x,z,x+9,z+4,R+.09,R+.65,'brick',stone,'sand');

  // R249 #1347–1350. Two slopes, individual standing seams, local copper
  // repairs and a ridge cap. Both slopes of each lantern are sealed.
  function cowl(x,z,r,s,base,rise,n,tone,repairs){
    const mid=(z+s)/2;
    const roof=(_,v)=>base+.42+rise*(1-Math.abs(v-mid)/(mid-z));
    for(const [a,b] of [[z,mid],[mid,s]]){
      const lantern=tone==='frost';
      slab([[x,a],[x,b],[r,b],[r,a]],base,roof,'rail',metal,lantern?'lead':tone);
      const width=(r-x)/n;
      for(let i=0;i<n;i++){
        const u=x+i*width;
        const repair=repairs.includes(i+(a===mid?n:0));
        if(lantern&&!repair){
          const corners=[[u,a],[u,b],[u+width,b],[u+width,a]];
          face(corners.map(([x,z])=>[x,z,roof(x,z)+.043]),['frost','sky','frost','flint'][(i+n)%4],glass);
        }
        if(repair){
          slab([[u+.2,a+1],[u+.2,b-1],[u+width-.2,b-1],[u+width-.2,a+1]],roof,(u,v)=>roof(u,v)+.075,'ochre',metal,'brass');
        }
        if(lantern&&a===mid&&i%3===0){
          const stripe=[[u+1,b-4],[u+1,b-2],[u+width-1,b-2],[u+width-1,b-4]];
          face(stripe.map(([x,z])=>[x,z,roof(x,z)+.09]),'grey',metal);
        }
        bar([u,a,roof(u,a)+.08],[u,b,roof(u,b)+.08],.16,.15,'lead');
      }
      bar([r,a,roof(r,a)+.08],[r,b,roof(r,b)+.08],.16,.15,'lead');
    }
    tin(x-.36,mid-1.1,r+.36,mid+1.1,base+rise+.36,base+rise+.62,'rail','grey');
  }
  for(const [x,z,r,s,h] of [[1851,330,1907,382,E],[1104,334,1154,379,W]]){
    box(x-3,z-3,r+3,s+3,h,h+.94,'brick',stone,'brim');
    cowl(x,z,r,s,h+.94,1.68,5,'cap',[x>1800?8:1]);
    for(let i=0;i<3;i++)tin(x+4,s+3,r-4,s+3.52,h+.18+i*.23,h+.3+i*.23,'rail','grey');
    const mid=(z+s)/2;
    for(const u of [x,r])for(let j=0;j<3;j++){
      const w=12-j*3;
      tin(u-.42,mid-w,u+.42,mid+w,h+1.49+j*.36,h+1.68+j*.36,'lead','frost');
    }
  }
  for(const [x,z,r] of [[1827,396,1949],[1091,396,1181]]){
    const h=x<1200?W:E;
    tin(x,z,r,z+3,h,h+.18,'lead','grey');
    for(const a of [x+12,r-12])tin(a,z-.25,a+2.5,z+3.25,h+.18,h+.25,'ochre','brass');
  }
  box(1454,194,1591,318,R,R+.53,'brick',stone,'zinc');
  box(1473,198,1570,244,R+.53,R+1.56,'brick',stone,'brim');
  cowl(1476,200,1567,242,R+1.56,2.22,6,'sea',[1,10]);
  for(const x of [1458,1575])cowl(x,247,x+11,311,R+.53,.58,1,'cap',[x===1458?0:1]);
  // R36 #692 closed hatch and #693 box; R178 #1081/82 strap and clip.
  slab(chamfer(1476,252,1566,293,9),R+.53,R+.94,'iron',metal,'grey');
  slab(chamfer(1479,255,1563,290,8),R+.94,R+1.48,'rail',metal,'sea');
  tin(1489,259,1533,273,R+1.48,R+1.63,'lead','rivet');
  for(const x of [1491,1505,1540])tin(x,289,x+5,291,R+.92,R+1.59,'lead','brass');
  tin(1524,298,1559,312,R+.53,R+1.28,'rail','print');
  tin(1540,297.8,1543,312.2,R+1.28,R+1.4,'ochre','brass');

  // R196 #1133: three nine-pane strips and a short three-pane strip.
  // Each pane spans a double pitch. Occluded replacements are sheet metal.
  for(const z of [425,448,511])tin(1124,z,1884,z+.91,F,F+.11,'lead','grey');
  box(1188,454,1622,504,F,F+.47,'frame',stone,'lime');
  for(const [x,r,count,boards] of [[1204,1317,9,[3,4]],[1325,1440,9,[1,7,8]],[1448,1561,9,[4,5]],[1569,1612,3,[1,2]]]){
    const step=(r-x)/count;
    box(x,458,r,500,F+.47,F+1.65,'rail',metal,'lead');
    cowl(x,458,r,500,F+1.65,1.94,count,'frost',boards);
    for(const z of [457.9,500.1]){
      for(let i=0;i<count;i++){
        const u=x+i*step;
        box(u+.76,z-.16,u+step-.76,z+.16,F+.61,F+1.61,'rain',glass);
      }
    }
    stats.rooflights++;
  }
  slab(chamfer(1730,455,1786,500,11),F,F+.085,'frame',metal,'patch');

  // Original closed N portico and four R70 panes, below the classroom band.
  // #723/724 keep their own feet; the canopy posts stay behind the apron.
  box(1440,541,1549,542.95,0,5.47,'iron',metal,'grey');
  for(const x of [1444,1538])box(x,542,x+5,543.85,0,5.3,'rail',metal,'grey');
  face([[1466,543.05,3.68],[1466,543.05,.38],[1526,543.05,.38],[1526,543.05,3.68]],'door',glass);
  for(const x of [1465,1480,1496,1512,1526])tin(x,542.95,x+1.24,543.67,.22,3.85,'rail','edge');
  tin(1439,542.6,1550,558,4.36,4.73,'iron','edge');
  slab(chamfer(1440,543,1549,557,3.5),4.73,(_,z)=>4.88+(557-z)*.086,'rail',metal,'sea');
  for(const x of [1447,1462,1478,1494,1510,1526,1542]){
    bar([x,544,6.08],[x,557,4.97],.17,.15,'edge');
    if(x===1447||x===1542)bar([x,543.65,2.88],[x,555,4.4],.25,.25,'rail');
  }
  for(const x of [1450,1528])face([[x,543.09,3.72],[x,543.09,.76],[x+10,543.09,.76],[x+10,543.09,3.72]],'lightHousing',metal);
  for(const x of [1399,1564]){
    tin(x-1,544,x+16,546.57,2.62,8.3,'ink','edge');
    face([[x,546.63,8.06],[x,546.63,2.82],[x+14,546.63,2.82],[x+14,546.63,8.06]],'tag',metal);
  }
  tin(1478,544,1512,546.42,6.57,10.46,'ink','grey');
  face([[1480,546.55,10.05],[1480,546.55,6.92],[1510,546.55,6.92],[1510,546.55,10.05]],'sign',metal);
  return {stats,watchBays,groups:groups(k=>'r277-north-teaching-'+k)};
}
