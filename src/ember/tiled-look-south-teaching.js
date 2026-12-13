// South Teaching • R277. Six original closed volumes; the two open courts,
// the geology fan and all walking feet remain on the original ground.
// Room depths and reverse elevations continue the visible façade in section.
import {structureKit,mat,chamfer} from './tiled-structure-kit.js';

export const SOUTH_TEACHING_IDS=['rear-1','front-1','front-2','front-3','atrium-1','east-glass-1']
  .map(k=>'r277-visual-teaching-south-'+k);
const {stone,glass,metal}=mat;
// Samples in the canonical drawing, registered at texel centres. R202 north
// membrane, R237/238 east gallery, R245 lantern, R276 mineral-coloured return.
const cuts={
  black:[1538,1417],back:[1529,1428],plum:[1538,1364],ink:[1518,1426],sash:[1524,1420],frost:[1477,1424],
  green:[1518,1415],sky:[1540,1138],sea:[1481,1138],mist:[1513,1138],foil:[1498,1138],
  aged:[1481,1205],board:[1555,1173],rail:[1574,1138],tin:[1574,1131],dust:[1481,1133],
  milk:[1455,1138],cap:[1481,1183],cold:[1513,1150],lead:[1552,1291],gilt:[1534,1417],
  brick:[1460,1340,1474,1356],calico:[1133,1154,1150,1175],seal:[1545,1333,1562,1356],
  basalt:[1475,1330,1500,1359],ledge:[1236,1104,1297,1125],grey:[1264,1150,1286,1155],
  west:[1109,1154,1179,1235],terrace:[1128,1116,1167,1125],stone:[1304,1051,1414,1067],
  brown:[1196,1078,1315,1107],weather:[1680,1023,1805,1105],patch:[1721,1049,1767,1071],
  slate:[1459,1114,1567,1124],zinc:[1510,1256,1527,1299],blue:[1815,1032,1945,1225],
  warm:[1199,1255,1462,1314],lime:[1577,1254,1850,1314],bricktop:[1190,1248,1304,1262],
  sheet:[1230,1017,1309,1030],rib:[1326,1033],shale:[1474,1247,1562,1250],oxide:[1498,1247],
  boardA:[1413,1376,1429,1402],boardB:[1562,1376,1579,1402],sign:[1480,1364,1509,1381],
  strata:[1855,1407,1893,1425],glassDoor:[1463,1414,1528,1429],hood:[1455,1399,1538,1411],
  seam:[1571,1236,1575,1240],cloth:[1495,1400,1515,1410],old:[1222,1374,1254,1378],
};
const rect=Object.fromEntries(Object.entries(cuts).map(([k,[x,z,r=x,s=z]])=>[k,[x+.5,z+.5,r+.5,s+.5]]));
const corners=(x,z,r,s)=>[[x,z],[x,s],[r,s],[r,z]];
export function makeSouthTeaching(world,art,buildings){
  const [rear,front,west,east,court,gallery]=SOUTH_TEACHING_IDS.map(id=>buildings.find(b=>b.id===id));
  const R=rear.h,F=front.h,A=court.h,G=gallery.h;
  const stats={members:0,windows:0,teeth:0,lights:0,plated:0,louvres:0};
  const {box,face,bar,slab,groups}=structureKit(world,art,rect,2816,3840,stats);
  const tin=(x,z,r,s,a,b,c,top=c)=>box(x,z,r,s,a,b,c,metal,top);
  // Opaque inset frames. Distance out of the wall is positive; the only
  // window geometry on a party wall lies above the lower neighbour.
  function wall(x,z,dx,dz,width,lo,hi,bays,levels,style='stone'){
    const p=(u,d,y)=>[x+dx*u-dz*d,z+dz*u+dx*d,y];
    const panel=(u,v,b,t,d,c,k=stone)=>face([p(u,d,t),p(u,d,b),p(v,d,b),p(v,d,t)],c,k);
    function rim(u,v,b,t,d,e,c,k=metal,top=c){
      const [l,n]=p(u,d),[r,s]=p(v,e);
      box(Math.min(l,r),Math.min(n,s),Math.max(l,r),Math.max(n,s),b,t,c,k,top);
    }
    const gallery=style==='gallery',cheek=style==='brick',street=style==='street';
    const step=width/bays,base=lo+(lo ? .28 : .75),rise=(hi-.45-base)/levels;
    panel(0,width,lo,base,0,'basalt');
    if(!lo)rim(.1,width-.1,.26,.72,-.1,1.14,'ink',stone,'tin');
    for(let i=0;i<bays;i++){
      const a=i*step,b=a+step,pier=i===0||i===bays-1?4.85:gallery?1.65:3.29;
      const l=a+pier,r=b-pier,m=(l+r)/2;
      const d=cheek?-3.5:gallery?-2.72:-2.52;
      for(let j=0;j<levels;j++){
        const y=base+j*rise,t=y+rise*(gallery ? .12 : cheek ? .38 : .245),u=y+rise*(gallery ? .91 : .805);
        const phase=(i*5+j*3+x+z)%13;
        const stonework=cheek?'brick':gallery?'stone':phase<3?'terrace':'grey';
        const pane=gallery?['frost','sash','green','sea'][phase%4]:['plum','plum','sash','ink','back','black','sash'][phase%7];
        panel(a,b,y,t,0,cheek?'seal':phase===2?'ledge':stonework);
        panel(a,l,t,u,0,stonework);panel(r,b,t,u,0,stonework);
        panel(a,b,u,y+rise,0,cheek?'brick':'basalt');
        face([p(l,0,u),p(l,0,t),p(l,d,t),p(l,d,u)],'sash');
        face([p(r,d,u),p(r,d,t),p(r,0,t),p(r,0,u)],'lead');
        face([p(l,0,u),p(l,d,u),p(r,d,u),p(r,0,u)],'black');
        face([p(l,d,t),p(l,1.17,t-.065),p(r,1.17,t-.065),p(r,d,t)],gallery?'dust':'tin',metal);
        panel(l,r,t,u-.54,d,pane,glass);
        panel(l,r,u-.54,u,d,phase<5?'green':'frost',glass);
        rim(m-.63,m+.63,t,u,d,d+.96,cheek?'oxide':'sash');
        panel(l,r,u-.63,u-.51,d+.08,'black',metal);
        if((phase===1||phase===10)&&!gallery){
          panel(l+.11,m-.77,t+.03,u-.68,d+.2,'old',metal);
          bar(p(l+.36,d+.88,u-.7),p(m-.84,d+.88,t+.14),.12,.16,'aged');
        }
        stats.windows++;
      }
      if(i&&i%3===1&&!gallery){
        rim(a-1.8,a+1.8,base,hi-.45,-.15,1.27,'seal',stone);
        if(street)bar(p(a-7,1.84,base),p(a+5.5,1.84,hi-.41),.42,.47,'brick');
      }
    }
    for(let j=1;j<levels;j++){
      const y=base+rise*j;
      rim(.12,width-.12,y-.22,y+.045,-.06,gallery?2.3:1.57,'rail',metal,street?'oxide':'cold');
    }
    if(width>115){
      const u=width-2.43;
      rim(u-.83,u+.83,lo+.42,hi-.45,.34,1.8,'lead');
      for(let j=0;j<levels;j++){
        const y=base+j*rise+.39;
        rim(u-1.05,u+1.05,y,y+.29,-.11,2.07,j%2?'tin':'foil');
      }
      if(!lo)bar(p(u,1.1,.51),p(u,2.88,.23),.235,.235,'lead');
    }
  }
  // High north block; #99 still grows at its original foot in the west court.
  wall(1824,1056,-1,0,704,0,R,18,4);
  wall(1120,1056,0,1,160,0,R,4,4,'brick');
  wall(1824,1216,0,-1,160,G,R,5,1);
  wall(1120,1216,1,0,320,0,R,8,4,'street');
  wall(1440,1216,1,0,160,A,R,4,2);
  wall(1600,1216,1,0,224,0,R,6,4,'street');
  wall(1440,1216,0,1,64,0,A,2,2,'gallery');
  wall(1600,1280,0,-1,64,0,A,2,2,'gallery');
  // East gallery is blue glazed over an opaque weathered deck.
  wall(1952,1056,-1,0,128,0,G,4,3,'gallery');
  wall(1952,1280,0,-1,224,0,G,7,3,'gallery');
  wall(1824,1216,0,1,64,0,G,2,3,'gallery');
  wall(1920,1280,1,0,32,0,G,1,3,'brick');
  // Two wings project one tile beyond the recessed entrance. Their built
  // returns stop exactly at the step, leaving the original walking recess.
  wall(1440,1280,-1,0,320,0,F,8,4);
  wall(1600,1280,-1,0,160,A,F,4,1);
  wall(1824,1280,-1,0,224,0,F,6,4);
  wall(1920,1280,-1,0,96,G,F,3,1);
  wall(1120,1280,0,1,160,0,F,4,4,'brick');
  wall(1920,1440,0,-1,160,0,F,4,4,'brick');
  wall(1120,1440,1,0,64,0,F,2,4,'brick');
  wall(1184,1440,1,0,256,0,F,7,4,'street');
  wall(1568,1440,1,0,288,0,F,8,4,'street');
  wall(1856,1440,1,0,64,0,F,2,4,'brick');
  wall(1440,1440,0,-1,32,0,F,1,4,'brick');
  wall(1568,1408,0,1,32,0,F,1,4,'brick');

  function deck(b,top){
    const [x,z,r,s]=b.footprintPx,h=b.h;
    box(x,z,r,s,h-.45,h-.035,'seal',stone,'rail');
    tin(x,z,r,s,h-.035,h,'lead',top);
  }
  deck(rear,'brown');deck(gallery,'blue');deck(court,'slate');
  deck(front,'slate');deck(west,'warm');deck(east,'lime');
  function coping(x,z,r,s,h,k='tin'){
    box(x,z,r,s,h,h+.46,'rail',stone,k);
  }
  for(const [x,z,r,s,h] of [
    [1120,1056,1824,1059,R],[1120,1213,1824,1216,R],[1120,1059,1123,1213,R],
    [1821,1059,1824,1213,R],[1120,1280,1920,1283,F],[1120,1283,1123,1440,F],
    [1917,1283,1920,1440,F],[1123,1437,1440,1440,F],[1568,1437,1917,1440,F],
    [1437,1408,1440,1437,F],[1568,1408,1571,1437,F],[1440,1405,1568,1408,F],
    [1440,1216,1443,1280,A],[1597,1216,1600,1280,A],
  ])coping(x,z,r,s,h);
  // R202. A stepping line of cold patchwork cuts the warm old membrane.
  for(const [x,z,r,s] of [[1715,1059,1821,1213],[1684,1080,1715,1202],[1123,1106,1189,1213]]){
    tin(x,z,r,s,R,R+.078,'lead','weather');
  }
  for(const x of [1190,1222,1254,1286,1318,1350,1382,1414,1446,1478,1510,1542,1574,1606,1638,1670]){
    tin(x,1059,x+1.06,1213,R,R+.076,'rail');
  }
  tin(1735,1104,1789,1136,R+.078,R+.28,'lead','patch');
  tin(1189,1106,1621,1126,R,R+.46,'lead','stone');
  for(const [x,r,h] of [[1210,1317,2.55],[1334,1459,3.14],[1474,1587,3.3]]){
    tin(x,1071,r,1104,R,R+.72,'seal','ink');
    const slope=(_,z)=>R+1.03+h*(z-1071)/33;
    slab(corners(x,1071,r,1104),R+.72,slope,'rail',metal,'sheet');
    face([[x+2,1104.1,R+h+.7],[x+2,1104.1,R+.99],[r-2,1104.1,R+.99],[r-2,1104.1,R+h+.7]],'frost',glass);
    for(let u=x+5;u<r-1;u+=12){
      bar([u,1071,R+1.1],[u,1104,R+h+1.1],.16,.17,'aged');
      tin(u-.62,1104,u+.62,1105,R+.87,R+h+.82,'sea');
    }
    tin(x-.48,1103,r+.48,1105,R+h+.87,R+h+1.19,'rail','dust');
  }
  // #1326–29, R245 layers 603–606: three narrow north-light ridges.
  // Front corners turn over the edge on brackets, not a fourth storey.
  tin(1456,1125,1589,1229,R,R+.67,'lead','slate');
  for(const x of [1461,1522,1584]){
    bar([x,1215,R-1.7],[x,1228,R+.24],.32,.35,'lead');
    bar([x,1215,R+.33],[x,1228,R+.33],.29,.28,'foil');
  }
  for(const x of [1456,1586])coping(x,1125,x+3,1229,R+.67,'milk');
  function lantern(x,z,r,n,patches,crack){
    const s=z+24,y=R+.67,step=(r-x)/n;
    const pitch=(_,v)=>y+4.1-(v-z)*.1375;
    slab(corners(x,z,r,s),y,pitch,'rail',metal,'lead');
    // The north face is a series of short sealed lights. The pitch is a
    // separate set of glass panes and old copper plates, each with a lip.
    for(let i=0;i<n;i++){
      const u=x+i*step,v=u+step;
      const ring=corners(u+.51,z+.86,v-.51,s-.87);
      const fix=patches.includes(i);
      if(fix){
        slab(ring,pitch,(a,b)=>pitch(a,b)+.117,'cap',metal,i%2?'foil':'board');
        bar([u+1.5,z+2,pitch(u,z+2)+.142],[u+1.5,s-2,pitch(u,s-2)+.142],.08,.08,'gilt');
        stats.plated++;
      }else{
        const c=['sea','green','sky','mist','sea','green','mist'][(i+stats.teeth*2)%7];
        face(ring.map(([a,b])=>[a,b,pitch(a,b)+.044]),c,glass);
        const stripe=(a,b,w,k)=>face([[a,z+2],[b,s-2],[b+w,s-2],[a+w,z+2]].map(([u,v])=>[u,v,pitch(u,v)+.068]),k,glass);
        if(i%3===0)stripe(u+7,u+3,1.5,'sky');
        if(i===crack)stripe(v-3,u+3,.81,'sash');
        stats.lights++;
      }
      face([[v-.62,z-.058,y+3.65],[v-.62,z-.058,y+.43],[u+.62,z-.058,y+.43],[u+.62,z-.058,y+3.65]],i%2?'sash':'green',glass);
      tin(u-.54,z-1.1,u+.54,z,y+.07,y+4.04,'lead');
      bar([u,z,y+4.17],[u,s,y+.87],.26,.19,'aged');
    }
    bar([r,z,y+4.17],[r,s,y+.87],.26,.19,'aged');
    tin(x-.64,z-1.1,r+.64,z+.68,y+4.01,y+4.32,'gilt','dust');
    tin(x-.77,s-.86,r+.77,s+.36,y+.68,y+.97,'cap','cold');
    tin(x,z-.42,r,z-.09,y+1.35,y+1.53,'lead');
    stats.teeth++;
  }
  lantern(1471,1133,1570,6,[1],4);
  lantern(1466,1165,1578,7,[4,5],0);
  lantern(1471,1198,1570,6,[0],3);
  // Blue-green east wing, old repair plates on the long standing seams.
  for(const [x,z,r,s] of [[1824,1056,1949,1060],[1949,1056,1952,1280],[1824,1276,1949,1280],[1824,1060,1828,1276]]){
    coping(x,z,r,s,G,'milk');
  }
  for(let x=1833;x<=1948;x+=11)tin(x,1060,x+.82,1276,G,G+.15,'tin');
  for(const [x,z,r,s] of [[1833,1140,1855,1177],[1877,1078,1899,1107],[1910,1213,1932,1249]]){
    tin(x,z,r,s,G,G+.26,'foil','board');
    for(const y of [z+2,s-2])tin(x,y,r,y+.68,G+.26,G+.35,'cap');
  }
  // Side-specific limestone and terracotta tiling in three runs. Punch
  // the central apron back to the doorway; do not bridge the walk below.
  for(const [l,r,col] of [[1123,1437,'warm'],[1571,1917,'lime']]){
    for(let j=0;j<3;j++){
      const z=1283+j*51;
      box(l,z,r,z+51,F,F+.09,'rail',stone,col);
      tin(l,z,r,z+.75,F+.09,F+.15,'lead');
    }
    const u=l===1123 ? 1152 : 1881;
    box(u-22,1317,u+22,1408,F+.09,F+.31,'shale',stone,l===1123?'west':'stone');
    for(let i=0;i<4;i++)tin(u-22,1330+20*i,u+22,1331+20*i,F+.31,F+.49,'aged');
  }
  // A narrow blue repair on the west half; two offset lengths of replacement
  // limestone on the east. Their courses stop short of the pocket entrance.
  for(const [x,z,r,s,top] of [[1268,1326,1332,1356,'terrace'],[1311,1356,1345,1373,'terrace'],
    [1657,1333,1717,1351,'stone'],[1697,1320,1761,1333,'stone']]){
    box(x,z,r,s,F+.09,F+.19,'rail',stone,top);
  }
  // #1330: paired closed banks are on the front lower deck. Five lifted
  // blades per bank terminate against side cheeks and an opaque plenum.
  tin(1474,1284,1568,1352,F,F+.32,'shale','zinc');
  for(const x of [1474,1565])coping(x,1284,x+3,1352,F+.32,'milk');
  for(const x of [1484,1526]){
    const z=1299,s=1333,r=x+31,y=F+.32;
    tin(x,z,r,s,y,y+.88,'sash','black');
    for(const a of [x,r-2])tin(a,z,a+2,s,y+.88,y+1.54,'lead','aged');
    for(let j=0;j<5;j++){
      const t=z+j*6.4;
      const blade=(_,v)=>y+1.04+(v-t)*.076;
      slab(corners(x+2,t,r-2,t+6.32),blade,(u,v)=>blade(u,v)+.14,'lead',metal,'aged');
    }
    stats.louvres++;
  }
  // R132 / R164 / R148. The glazed lobby, repaired red cloth, two hanging
  // boards and strata sign remain closed. No post extends into the walk.
  box(1440,1394,1568,1405.5,0,F-.45,'brick',stone);
  for(const x of [1440,1554])box(x,1405.5,x+14,1408,0,F-.45,'seal',stone);
  for(const y of [6.68,10.41,14.14,17.87]){
    tin(1454,1405.5,1554,1408,y,y+.32,'ledge','tin');
    for(const x of [1457,1476,1525,1544])tin(x,1405.5,x+5.3,1406.3,y-2.23,y-.63,'sash');
  }
  const plaque=(x,z,r,y,h,chip,k=metal)=>face([[x,z,h],[x,z,y],[r,z,y],[r,z,h]],chip,k);
  plaque(1465,1405.56,1530,.27,3.97,'glassDoor',glass);
  for(const x of [1465,1481,1497,1513,1529])tin(x,1405.5,x+1.6,1407,.17,4.07,'ink');
  for(const x of [1450,1543]){
    box(x,1407,x+4.5,1408,0,4.94,'gilt',metal);
    bar([x+2,1407.8,2.82],[x+2,1423,4.09],.31,.31,'cap');
  }
  const rain=(_,z)=>5.88-(z-1405.5)*.076;
  slab(chamfer(1443,1405.5,1552,1425,4.25),4.025,rain,'seal',metal,'hood');
  tin(1446,1424.43,1549,1425.42,4.01,4.46,'cap','gilt');
  for(const x of [1450,1469,1488,1507,1526,1545])bar([x,1406,rain(x,1406)+.06],[x,1424,rain(x,1424)+.06],.16,.095,'foil');
  slab(corners(1495,1408,1514,1421),rain,(x,z)=>rain(x,z)+.106,'gilt',metal,'cloth');
  tin(1477,1405.5,1512,1408.63,7.66,11.74,'ink','cap');
  plaque(1478,1408.77,1511,7.94,11.48,'sign');
  for(const [x,k] of [[1412,'boardA'],[1576,'boardB']]){
    tin(x,1440,x+17.45,1441.9,4.8,10.21,'brick','dust');
    plaque(x+.43,1442.1,x+17,4.88,10.08,k);
  }
  tin(1852,1440,1896,1442,.84,5.55,'sash','tin');
  plaque(1853,1442.13,1895,1.07,5.32,'strata');
  return {stats,groups:groups(k=>'r277-south-teaching-'+k)};
}
