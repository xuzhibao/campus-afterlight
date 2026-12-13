// R277 西观测楼. Native plan coordinates, metres over the existing footings.
// Only the upper works and the south light band appear in the drawing. The
// reverse elevations continue their structure; no door, lamp or usable roof.
import {structureKit,mat,chamfer} from './tiled-structure-kit.js';

export const OBSERVATORY_IDS=['main-1','east-deck-1','south-wing-1'].map(side=>'r277-visual-west-observatory-'+side);
const {stone,glass,metal}=mat;
// Local materials cut from the original sheet, at texel centres. Keep the
// two repairs on the front, and the actual broken outer photovoltaic cell.
const cuts={
  void:[280,971],navy:[264,973],lead:[258,970],rail:[265,531],frame:[267,531],
  grey:[555,946],cream:[561,906],copper:[559,922],tin:[564,905],pea:[540,660],
  bronze:[294,623],moss:[541,704],sage:[575,669],blue:[329,534],slate:[299,534],
  sea:[392,537],fog:[591,931],white:[555,896],
  zinc:[390,630,434,650],old:[415,695,440,710],brass:[351,631,369,721],
  leaf:[238,865,270,879],ash:[356,867,397,879],chip:[413,637,427,654],
  patio:[232,696,261,800],grid:[231,640,261,708],repair:[335,735,437,752],
  dirt:[377,815,425,845],steel:[421,504,488,526],flint:[306,513,365,523],
  rain:[278,588,299,597],apron:[551,908,594,915],wall:[228,997,248,1014],
  seam:[237,966,246,983],base:[467,1005,544,1016],pier:[561,989,590,1008],
  panel:[279,997,320,1007],dark:[272,980,280,986],
  spare:[405,772,441,789],
  patch:[394,759,423,762],clip:[511,918,527,925],tag:[436,810,453,820],
  cellar:[243,901,268,918],oxide:[363,888,395,903],green:[280,861,309,874],
  deck:[498,900,531,913],stamp:[272,620,301,632],
};
const rect=Object.fromEntries(Object.entries(cuts).map(([key,[x,z,r=x,s=z]])=>[key,[x+.5,z+.5,r+.5,s+.5]]));
const corners=(x,z,r,s)=>[[x,z],[x,s],[r,s],[r,z]];
const oval=(x,z,r,n=8)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),z-r*Math.sin(i*2*Math.PI/n)]);

export function makeObservatory(world,art,buildings){
  const [H,E,S]=OBSERVATORY_IDS.map(id=>buildings.find(b=>b.id===id).h);
  const stats={members:0,windows:0,panels:0,feet:0,folds:0};
  const {face,slab,bar,box,groups}=structureKit(world,art,rect,2816,3840,stats);
  const tin=(x,z,r,s,a,b,k,top=k)=>box(x,z,r,s,a,b,k,metal,top);
  const pole=(x,z,r,a,b,k,top=k)=>slab(oval(x,z,r),a,b,k,metal,top);
  const polygon=(ring,y,k,material=metal)=>face(ring.map(([x,z])=>[x,z,typeof y==='function'?y(x,z):y]),k,material);
  const raised=(y,h)=>typeof y==='function'?(x,z)=>y(x,z)+h:y+h;
  function trim(x,z,r,s,h,material='flint'){
    box(x+.9,z+.9,r-.9,s-.9,h-.71,h-.34,'rail',metal,'grey');
    box(x,z,r,s,h-.34,h,'grey',stone,material);
  }

  // Build wall sections clockwise as seen from outside; keep joints opaque
  // through to the back of each reveal. East cornices shelter the two old
  // crowns (#82 and #94), so neither trunk goes through a window.
  function elevation(x,z,dx,dz,length,lo,hi,n,rows,service=false){
    const p=(u,d,y)=>[x+dx*u-dz*d,z+dz*u+dx*d,y];
    const sheet=(a,b,t,u,d,k,m=stone,uv)=>face([p(a,d,u),p(a,d,t),p(b,d,t),p(b,d,u)],k,m,uv);
    function strip(a,b,t,u,d,f,k,m=metal,top=k){
      const [l,v]=p(a,d),[r,w]=p(b,f);
      box(Math.min(l,r),Math.min(v,w),Math.max(l,r),Math.max(v,w),t,u,k,m,top);
    }
    const step=length/n,rise=(hi-lo-1.05)/rows;
    sheet(0,length,lo,lo+.78,0,'base');
    strip(.1,length-.1,lo+.46,lo+.77,-.12,1.3,'lead',stone,'tin');
    for(let i=0;i<n;i++){
      const a=i*step,b=a+step,odd=i%4===2;
      const end=i===0||i===n-1;
      const jamb=service?6:end?6.8:odd?3.5:4.1;
      const l=a+jamb,r=b-jamb,m=(l+r)/2;
      for(let j=0;j<rows;j++){
        const y=lo+.78+j*rise,t=y+(service?1.46:.91),u=y+rise-.59;
        const color=(i+j*3)%7===2?'panel':service?'pier':'wall';
        const d=service?-2.2:odd?-4.25:-3.25;
        sheet(a,b,y,t,0,j?'pier':color);
        sheet(a,l,t,u,0,color);sheet(r,b,t,u,0,color);
        sheet(a,b,u,y+rise,0,'seam');
        face([p(l,0,u),p(l,0,t),p(l,d,t),p(l,d,u)],'lead');
        face([p(r,d,u),p(r,d,t),p(r,0,t),p(r,0,u)],'grey');
        face([p(l,0,u),p(l,d,u),p(r,d,u),p(r,0,u)],'frame');
        face([p(l,d,t),p(l,1.1,t-.06),p(r,1.1,t-.06),p(r,d,t)],'tin',metal);
        strip(l,r,t-.24,t-.06,-.17,1.1,'rail');
        if(service&&i%3===1){
          sheet(l,r,t,u,d,'void');
          for(let q=0;q<5;q++)strip(l,r,t+(u-t)*q/5,t+(u-t)*(q+.5)/5,d,-.81,'rail',metal,'sage');
        }else{
          const shade=['navy','dark','frame','slate','moss','dark','sea'][(3*i+2*j)%7];
          sheet(l,r,t,u-.54,d,shade,glass);
          sheet(l,r,u-.54,u,d,(i+j)%3?'sea':'blue',glass);
          strip(m-.66,m+.66,t,u,d,d+1.6,odd?'tin':'grey');
          strip(l,r,u-.65,u-.5,d,d+.78,'rail');
          if(!end&&j===rows-1&&i%3===0){
            strip(l+.15,m-.61,t+.07,u-.68,d+.02,d+.85,'lead',metal,'ash');
            for(let y=t+.52;y<u-.85;y+=.68)sheet(l+.24,m-.69,y,y+.14,d+.9,'old',metal);
          }
          stats.windows++;
        }
      }
      if(i&&i%3===1){
        strip(a-2.15,a+2.15,lo+.78,hi-.27,-.1,2.1,'seam',stone,'pea');
        strip(a-1.5,a+1.5,hi-2,hi-1.51,2.08,2.25,'copper');
      }
    }
    sheet(0,length,hi-.27,hi,0,'lead');
    for(let j=1;j<rows;j++){
      const y=lo+.78+rise*j;
      strip(.25,length-.25,y-.28,y+.07,-.08,service?1.18:2.29,'rail',metal,'pea');
    }
    if(lo===0&&length>120){
      const at=length-2.11;
      strip(at-.85,at+.85,.62,hi-.26,.5,1.94,'fog');
      for(const y of [1.24,hi-1.18])strip(at-1.18,at+1.18,y,y+.26,-.1,2.19,'lead');
      bar(p(at,1.19,.71),p(at,2.78,.44),.23,.21,'grey');
    }
  }

  // The three wings share blind abutments below the lower roof lines.
  elevation(498,548,-1,0,270,0,H,8,3);
  elevation(228,548,0,1,380,0,H,12,3);
  elevation(498,640,0,-1,92,0,H,3,3);
  elevation(498,736,0,-1,96,E,H,3,1,true);
  elevation(498,928,0,-1,192,0,H,6,3);
  elevation(228,928,1,0,270,S,H,8,1,true);
  elevation(627,644,-1,0,129,0,E,4,2,true);
  elevation(627,732,0,-1,88,0,E,3,2,true);
  elevation(498,732,1,0,129,0,E,4,2,true);
  elevation(627,932,-1,0,129,0,S,4,2,true);
  elevation(627,1019,0,-1,87,0,S,3,2,true);
  elevation(228,928,0,1,91,0,S,3,2,true);
  // Closed ends of the two short abutments, under the deck overhangs.
  for(const [z,s,h] of [[640,644,E],[732,736,E],[928,932,S]]){
    face([[498,s,h],[498,s,0],[498,z,0],[498,z,h]],'wall');
  }
  trim(224,544,512,928,H,'flint');
  trim(498,640,640,736,E,'apron');
  trim(224,928,640,1024,S,'deck');
  for(const [z,s,h] of [[550,638,H],[738,926,H],[647,729,E],[935,1016,S]]){
    const x=h===H?498:627;
    for(let v=z+8;v<s;v+=26)bar([x,v,h-2.44],[x+10.7,v,h-.44],.37,.39,'grey');
  }

  // R266 lower grey/ochre fascia and #715–721. A broken pane is still
  // sealed; the two tin repairs sit in front of the glass on physical clips.
  function southBand(){
    const port=(x,r,t,u,z,k,m=stone,uv)=>face([[x,z,u],[x,z,t],[r,z,t],[r,z,u]],k,m,uv);
    box(228,1013,627,1019,0,.82,'base',stone,'grey');
    port(228,627,.82,4.91,1019,'base');
    for(let i=0;i<12;i++){
      const x=232+i*32.7;
      box(x,1017,x+28.8,1020,.82,4.78,i%4?'wall':'pier',stone,'tin');
      for(let j=0;j<3;j++)tin(x+4,1020,x+24,1020.32,2.1+j*.54,2.39+j*.54,j===2?'sage':'rail');
    }
    let left=228;
    for(const [a,b,count] of [[252,341,6],[347,383,3],[388,469,6]]){
      port(left,a,4.91,8.93,1019,'seam');
      const step=(b-a)/count;
      face([[a,1019,8.93],[a,1019,4.91],[a,1015,4.91],[a,1015,8.93]],'lead');
      face([[b,1015,8.93],[b,1015,4.91],[b,1019,4.91],[b,1019,8.93]],'grey');
      face([[a,1019,8.93],[a,1015,8.93],[b,1015,8.93],[b,1019,8.93]],'rail');
      for(let i=0;i<count;i++){
        const x=a+i*step,r=x+step;
        port(x,r,4.91,8.93,1015,null,glass,[[x+5,973],[x,994],[r,994],[r+5,973]].map(([u,v])=>[u/2816,v/3840]));
        tin(x-.61,1015,x+.61,1016.9,4.91,8.93,'grey');
      }
      tin(a,1015,b,1016.2,6.92,7.15,'lead');
      tin(a-.52,1014.8,b+.52,1021.82,4.65,4.91,'rail','tin');
      left=b;
    }
    port(left,627,4.91,8.93,1019,'base');
    port(228,627,8.93,S,1019,'panel');
    for(const [x,r,t] of [[283,304,6.51],[418,439,5.68]]){
      tin(x,1015,r,1017.48,t,t+1.67,'zinc','tin');
      for(const u of [x+.6,r-1.6])tin(u,1017.4,u+1,1017.77,t+.14,t+1.49,'bronze');
    }
    for(const [x,r] of [[228,251],[342,346],[384,387],[471,486],[546,551],[618,627]]){
      box(x,1018,r,1021.5,.72,S-.62,'seam',stone,'tin');
    }
    for(const [x,r,k] of [[230,271,'seam'],[272,347,'wall'],[348,385,'old'],[386,470,'oxide'],[471,624,'wall']]){
      box(x,1019,r,1021.62,9.52,12.31,k,stone,'pea');
    }
    for(const y of [4.13,9.04,S-.89])tin(227,1018,628,1023,y,y+.35,'grey','tin');
    for(const x of [508,565]){
      box(x,1019,x+34,1019.52,5.3,8.6,'rail',stone);
      for(let i=0;i<6;i++)tin(x+1,1019.52,x+33,1021.24,5.4+i*.51,5.78+i*.51,'sage','pea');
    }
  }
  southBand();

  // Main apron: source sheets #1351–54 and original inspection channels.
  // The projected roof in the drawing starts 54px above its physical seat.
  function course(x,z,r,s,base,k,m=stone){
    box(x,z,r,s,base,base+.13,'grey',m,k);
  }
  for(let row=0;row<4;row++){
    const z=545+row*34;
    for(let j=0;j<4;j++){
      const x=225+j*71.5;
      course(x,z,x+71.3,z+33.78,H,['steel','flint','steel','repair','flint'][(row*2+j)%5],metal);
    }
  }
  for(let i=0;i<4;i++)for(let j=0;j<5;j++){
    const x=225+71.5*i,z=681+49.2*j;
    course(x,z,x+71.3,z+48.98,H,i===0||i===1&&j<2?'patio':['grid','dirt','repair','rain','patio'][(i+j)%5]);
  }
  const A=H+.13;
  for(const [x,z,r,s] of [[224,544,512,546],[224,546,226,926],[510,546,512,926],[224,926,512,928]]){
    tin(x,z,r,s,H,H+.53,'lead','cream');
  }
  for(const [x,z] of [[270,725],[303,875]]){
    tin(x,z,x+21,z+16,A,A+.16,'frame','void');
    for(let i=0;i<6;i++)tin(x+.81+i*3.42,z+.8,x+2.45+i*3.42,z+15.21,A+.16,A+.25,'rail','tin');
  }

  // North array #498 and damaged twin #499. From the reverse side one
  // can see all twelve pads, trusses, backs, and daylight through the gap.
  function bank(x,z,broken){
    const h=(_,v)=>A+4.04-(v-z)*.078;
    for(const u of [x+5,x+48,x+91]){
      for(const v of [z+4,z+34]){
        box(u-5,v-3.8,u+5,v+3.8,A,A+.37,'grey',stone,'flint');
        tin(u-1.32,v-1.27,u+1.32,v+1.27,A+.37,h(u,v)-.13,'rail');
        stats.feet++;
      }
      bar([u,z+34,A+.5],[u,z+4,h(u,z+4)-.22],.26,.32,'sage');
      bar([u,z,h(u,z)-.14],[u,z+38,h(u,z+38)-.14],.39,.23,'grey');
    }
    for(const v of [z+2,z+36])bar([x,v,h(x,v)],[x+96,v,h(x,v)],.32,.39,'rail');
    for(let i=0;i<3;i++){
      const l=x+32*i,r=l+32;
      if(broken&&i===1)continue;
      const board=corners(l+.26,z,r-.26,z+38);
      slab(board,h,raised(h,.31),'frame',metal,'lead');
      const uv=corners(0,0,1,1).map(([a,b])=>{
        const tex=broken?[392+30*i,537]:[269+30*i,534];
        return [(tex[0]+26*a-10*b+.5)/2816,(tex[1]+27*b+.5)/3840];
      });
      face(corners(l+1.32,z+1.36,r-1.32,z+36.64).map(([u,v])=>[u,v,h(u,v)+.344]),null,glass,uv);
      for(const u of [l+.63,r-.63])bar([u,z,h(u,z)+.326],[u,z+38,h(u,z+38)+.326],.15,.13,'tin');
      for(const v of [z+.48,z+37.52])bar([l+.19,v,h(l,v)+.31],[r-.19,v,h(l,v)+.31],.16,.19,'tin');
      stats.panels++;
    }
    if(broken){
      const line=[[x+32,z+6],[x+36,z+13],[x+45,z+16],[x+48,z+9]];
      for(let i=1;i<line.length;i++){
        const p=([u,v])=>[u,v,h(u,v)-.19];
        bar(p(line[i-1]),p(line[i]),.16,.11,'copper');
      }
    }
  }
  bank(251,579,false);bank(374,582,true);
  for(const [x,z,r,s] of [[297,650,301,679],[297,647,393,651],[390,628,394,650],[343,626,394,630],[342,613,346,630],[391,647,436,651],[433,615,437,649]]){
    tin(x,z,r,s,A,A+.4,'grey','fog');
  }
  for(const [x,z] of [[299,651],[344,628],[392,649],[435,649]])tin(x-4,z-3,x+4,z+3,A,A+.69,'rail','tin');
  for(const [x,z] of [[344,615],[435,618]])bar([x,z,A+.36],[x,z,A+1.25],.29,.3,'rail');
  function cabinet(x,z){
    slab(chamfer(x,z,x+42,z+23,3.4),A,A+.29,'lead',stone,'grey');
    slab(chamfer(x+.9,z+.6,x+41.1,z+22.4,2.6),A+.29,A+3.1,'rail',metal,'fog');
    slab(chamfer(x,z,x+42,z+23,3.2),A+3.1,A+3.34,'grey',metal,'pea');
    face([[x+4,z+22.5,A+2.94],[x+4,z+22.5,A+.54],[x+37,z+22.5,A+.54],[x+37,z+22.5,A+2.94]],'stamp',metal);
    for(let i=0;i<4;i++)tin(x+6,z+22.45,x+22,z+23.45,A+.8+.44*i,A+1+.44*i,'sage','tin');
    tin(x+29,z+22.44,x+34,z+23.16,A+1.27,A+2.21,'bronze');
  }
  cabinet(263,662);cabinet(330,829);
  // Spare panes #504, including the slant crack and aged paper on the rear.
  for(let j=0;j<3;j++){
    const x=387+j*6,z=812+j*6,h=A+j*.31;
    slab(chamfer(x,z,x+45,z+24,2),h,h+.31,'lead',metal,'tin');
    polygon(corners(x+2,z+2,x+43,z+22),h+.334,j===2?'spare':'slate',glass);
    if(!j)polygon(corners(x+9,z+.7,x+23,z+4.7),h+.373,'patch');
  }
  slab(chamfer(430,864,460,881,3),A,A+.36,'rail',metal,'tag');
  for(let j=0;j<4;j++){
    const z=777+17*j;
    box(261,z,286,z+16.63,A,A+.77,'grey',stone,'flint');
    tin(270,z+2,277,z+11,A+.77,A+1.13,'rail','tin');
  }

  // R275 #1477–82. Six diminishing light scoops. A folded copper seam
  // rises beside each north-light; the east end steps back over the court.
  const ox=348,oz=686;
  box(ox,oz,498,800,A,A+.47,'lead',stone,'old');
  for(let i=0;i<6;i++){
    const x=ox+25*i,r=x+25,s=oz+111-i*11;
    const peak=A+5.64-i*.26,foot=A+1.58;
    const slope=u=>peak-(u-x-5)*(peak-foot)/20;
    // Cast upstand, recessed west glass and a sealed sloping counterflashing.
    box(x+.23,oz+1,r-.18,s,A+.47,foot,'seam',stone,'grey');
    slab(corners(x+5,oz+1,r-.18,s),foot-.06,slope,'grey',metal,i%3===1?'old':'zinc');
    for(const v of [oz+1,s-2]){
      slab(corners(x+.24,v,x+5,v+2),foot-.04,peak,'brass',metal,'cream');
    }
    const panes=4-i%2,step=(s-oz-5)/panes;
    for(let j=0;j<panes;j++){
      const z=oz+3+step*j;
      face([[x+4.8,z,peak-.12],[x+4.8,z,foot],[x+4.8,z+step,foot],[x+4.8,z+step,peak-.12]],
        ['sea','slate','blue','sea'][(i+j)%4],glass);
      tin(x+3.24,z-.57,x+5.11,z+.57,foot,peak-.09,'lead','tin');
    }
    tin(x+.61,oz+1,x+5.82,s,peak-.26,peak+.14,'grey',i%2?'tin':'brass');
    tin(x+.68,oz+3,x+4.83,s-2,foot-.08,foot+.11,'rail','copper');
    for(const u of [x+6,x+14,x+22])bar([u,oz+1,slope(u)+.03],[u,s,slope(u)+.03],.19,.19,'tin');
    for(const z of [oz+2,s-1]){
      bar([x+5,z,peak],[r-.1,z,foot],.29,.21,'grey');
    }
    if(i===1||i===4){
      slab(corners(x+7,oz+14,x+13.4,oz+29),slope,raised(slope,.104),'grey',metal,i===1?'brass':'chip');
    }
    if(i>0){
      // Old copper gutters lead the high side of each step down to
      // the common collection trough, not an open ladder or roof path.
      tin(x+1,s,r-.8,798,A+.47,A+.74,'grey',i%2?'brass':'leaf');
      for(const u of [x+1.8,x+8,x+20])tin(u,s,u+1.42,798,A+.74,A+.88,'bronze');
    }
    stats.folds++;
  }
  for(const x of [344,497])tin(x,684,x+3,801,A,A+.74,'lead','brass');

  // The lower, east equipment island. Drainage blocks obey the original
  // lit faces of the old stone steps; no ground is generated in the gap.
  for(let i=0;i<6;i++)for(let j=0;j<4;j++){
    const x=513+i*20.6,z=642+j*23;
    course(x,z,x+20.28,z+22.68,E,(i+j)%4===0?'grid':'apron');
  }
  const U=E+.13;
  slab(chamfer(525,654,613,719,9),U,U+.65,'lead',stone,'sage');
  slab(chamfer(528,656,610,717,10),U+.65,U+3.69,'moss',metal,'pea');
  slab(chamfer(526,655,612,718,10),U+3.69,U+4,'sage',metal,'pea');
  for(const x of [537,574]){
    slab(chamfer(x,665,x+27,703,4),U+4,U+4.42,'rail',metal,'void');
    for(let j=0;j<6;j++){
      const z=667+j*5.4;
      slab(corners(x+3,z,x+24,z+4.53),U+4.42,(_,v)=>U+4.89-.086*(v-z),'sage',metal,x===537?'tin':'pea');
    }
    for(const z of [656,717])for(let j=0;j<3;j++)tin(x,z-1.1,x+26,z+1.1,U+1.36+j*.6,U+1.72+j*.6,'rail','fog');
  }
  for(const [a,b] of [[521,635],[649,727]]){
    const isEast=a===649,y=U+1.28;
    const p=(u,h)=>isEast?[634,u,h]:[u,730,h];
    bar(p(a,y),p(b,y),.14,.16,'cream');
    bar(p(a,y-.51),p(b,y-.51),.12,.12,'grey');
    for(let j=0;j<=5;j++)bar(p(a+j*(b-a)/5,U),p(a+j*(b-a)/5,y),.19,.17,'rail');
  }

  // South solar hall: five closed courses of soot-green and ochre glazing
  // (#927/928 repairs). Neither side uses a view of the complete building.
  const span=267;
  const roof=(_,z)=>S+.48+(1020-z)*.046;
  slab(corners(229,930,229+span,1020),S,roof,'seam',metal,'lead');
  for(let j=0;j<5;j++){
    const z=930+18*j;
    for(let i=0;i<6;i++){
      const x=229+span*i/6,r=x+span/6;
      const k=['leaf','green','cellar','ash','oxide','ash'][(i+(j===1&&i===1?3:0))%6];
      const plate=j===1&&i===1||j===3&&i===3;
      slab(corners(x+.86,z+.83,r-.86,z+17.17),roof,raised(roof,.14),'grey',plate?metal:glass,plate?(i===1?'brass':'old'):k);
      bar([x+.52,z,roof(x,z)+.07],[x+.52,z+18,roof(x,z+18)+.07],.18,.23,'grey');
      if(j===0||j===4)bar([(x+r)/2,z,roof(x,z)+.08],[(x+r)/2,z+18,roof(x,z+18)+.08],.14,.19,'grey');
    }
  }
  for(const z of [930,948,966,984,1002,1020]){
    bar([228,z,roof(228,z)+.07],[497,z,roof(497,z)+.07],.33,.31,'tin');
  }
  tin(228,929,497,931,roof(0,930)-.28,roof(0,930)+.27,'grey','cream');

  // R266 weather corner. Original three objects remain separate silhouettes:
  // louvred recorder with log clip, vaned anemometer, graduated rain gauge.
  const W=S+.16;
  for(let j=0;j<4;j++)for(let i=0;i<5;i++){
    const x=499+27.6*i,z=930+22.92*j;
    box(x,z,x+27.44,z+22.74,S,W,'base',stone,(i+j)%3?'deck':'apron');
  }
  function fence(x,z,r,s,n){
    const p=(i,h)=>[x+i*(r-x)/n,z+i*(s-z)/n,h];
    for(let j=0;j<=n;j++){
      const [a,b]=p(j);
      tin(a-1.3,b-1.3,a+1.3,b+1.3,W,W+.23,'lead','grey');
      bar(p(j,W+.21),p(j,W+1.39),.2,.19,'grey');
    }
    for(const y of [W+.69,W+1.37])bar(p(0,y),p(n,y),.16,.18,y===W+.69?'sage':'cream');
  }
  fence(501,934,632,934,6);fence(632,934,632,1018,4);fence(632,1018,501,1018,6);
  for(const x of [511,538])for(const z of [957,976]){
    box(x-1.9,z-1.9,x+1.9,z+1.9,W,W+.35,'grey',stone,'tin');
    tin(x-.91,z-.91,x+.91,z+.91,W+.32,W+1.23,'rail');
  }
  box(507,954,542,979,W+1.22,W+3.87,'sage',metal,'grey');
  for(const z of [954,979])for(let i=0;i<5;i++){
    const y=W+1.51+.43*i;
    tin(509,z-1.46,530,z+1.46,y,y+.21,'lead','cream');
  }
  for(const x of [507,542])for(let i=0;i<5;i++){
    const y=W+1.51+.43*i;
    tin(x-1.26,956,x+1.26,977,y,y+.21,'grey','cream');
  }
  tin(532,979,540,979.58,W+1.57,W+3.31,'rail');
  tin(534,979.55,538,979.93,W+2.78,W+2.98,'bronze');
  tin(505,952,544,981,W+3.87,W+4.23,'pea','white');
  tin(513,960,533,974,W+4.23,W+4.39,'bronze','clip');
  tin(518,959,528,961,W+4.39,W+4.62,'bronze');

  const X=568,Z=987;
  pole(X,Z,12,W,W+.56,'lead','tin');pole(X,Z,8.8,W+.56,W+.82,'sage','grey');
  pole(X,Z,1.78,W+.82,W+9.65,'rail','tin');
  for(const y of [W+2.3,W+6.77,W+9.33])pole(X,Z,2.46,y,y+.64,'copper');
  for(let j=0;j<3;j++){
    const a=j*2*Math.PI/3+.41,x=X+Math.cos(a)*15.6,z=Z+Math.sin(a)*15.6;
    bar([X,Z,W+9.74],[x,z,W+9.74],.21,.19,'cream');
    pole(x,z,3.12,W+9.08,W+10.2,j?'sage':'tin','cream');
    pole(x,z,2.61,W+10.2,W+10.27,'frame');
    bar([X,Z,W+3.16],[X+Math.cos(a)*7.91,Z+Math.sin(a)*7.91,W+.74],.21,.23,'sage');
  }
  bar([X-17,Z,W+6.16],[X+19,Z,W+6.16],.22,.21,'cream');
  slab([[X+13,Z-5.19],[X+13,Z+5.19],[X+23,Z]],W+5.92,W+6.37,'bronze',metal,'copper');
  tin(X-18,Z-.76,X-11,Z+.76,W+5.31,W+7.2,'copper','cream');
  pole(608,973,7.4,W,W+.52,'lead','grey');
  pole(608,973,1.6,W+.52,W+3.09,'rail');
  pole(608,973,5.83,W+3.09,W+5.48,'sage','tin');
  for(let i=0;i<4;i++)pole(608,973,6.01,W+3.2+.51*i,W+3.35+.51*i,'tin');
  pole(608,973,6.68,W+5.48,W+5.86,'pea','cream');
  pole(608,973,5.55,W+5.86,W+5.92,'frame');
  return {groups:groups(k=>'r277-observatory-'+k),stats};
}
