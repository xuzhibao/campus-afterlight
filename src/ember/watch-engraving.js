// First watch. An original 384×320 title print; no map, game state or network reads.
// Lines and fills are scanned in logical pixels. The western sky is printed in
// bands, with a broken tower, loose broadcast wire and a sentry on the near roof.
export function drawWatchEngraving(canvas){
 const g=canvas.getContext('2d'),W=canvas.width,H=canvas.height;
 let seed=42;
 const rnd=n=>Math.floor((seed=seed*16807%2147483647)/2147483647*n);
 const rect=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)};
 const line=(c,x,y,a,b,s=1)=>{
  const n=Math.ceil(Math.max(Math.abs(a-x),Math.abs(b-y),1));
  for(let i=0;i<=n;i++)rect(c,x+(a-x)*i/n,y+(b-y)*i/n,s,s);
 };
 const oval=(c,x,y,w,h)=>{for(let i=-h;i<=h;i++){
  const a=Math.round(w*Math.sqrt(1-(i/h)**2));rect(c,x-a,y+i,2*a+1,1);
 }};
 const cut=(c,...p)=>{
  for(let y=Math.min(...p.filter((_,i)=>i%2));y<=Math.max(...p.filter((_,i)=>i%2));y++){
   const edges=[];
   for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const a=p[j+1],b=p[i+1];if((a>y)!==(b>y))edges.push(Math.round(p[j]+(p[i]-p[j])*(y-a)/(b-a)));
   }
   edges.sort((a,b)=>a-b);
   for(let i=0;i<edges.length;i+=2)rect(c,edges[i],y,edges[i+1]-edges[i],1);
  }
 };
 const ink='#0c1b20',deep='#12262b',blue='#243d43',ash='#41575b',grey='#687575',peach='#eba466',light='#ffdf92',rust='#bc5735',warm='#cb7f4b';
 const sky=['#172c34','#1f3840','#2a444a','#3d5559','#526462','#766f61','#a07559','#be7d54','#d88652','#e99858','#efae6a','#f2bc76','#d19361'];
 sky.forEach((c,i)=>{const y=11+i*15;rect(c,0,i?y:0,W,26);for(let j=0;j<86;j++)rect(c,rnd(W),y-rnd(6),1+rnd(8),1);});
 rect('#aa7257',0,200,W,H);
 for(let i=0;i<70;i++)rect('#ebd7ac69',rnd(380),rnd(76),1,1);
 // Haze trails at different heights.
 function cloud(c,x,y,w,h){
  for(let i=0;i<12;i++){const dx=rnd(w),sz=h*(1-Math.abs(2*dx/w-1));rect(c,x+dx,y-rnd(sz+1),rnd(w/2)+3,1+rnd(3))}
 }
 for(let i=0;i<28;i++){const y=35+rnd(110);cloud(sky[Math.max(0,Math.floor(y/15)-2)],rnd(420)-60,y,28+rnd(66),6+rnd(13))}
 oval('#eba15c',244,139,57,57);oval('#fcb765',244,139,49,49);oval('#ffdb8c',244,139,45,45);oval('#ffe6a1',244,139,42,42);
 for(let i=0;i<16;i++)cloud(i<8?'#b06e51':'#dc8957',rnd(460)-120,103+rnd(75),35+rnd(54),3+rnd(5));
 for(let i=0;i<28;i++){const x=rnd(380),y=150+rnd(16);rect('#9b6956',x,y,16+rnd(10),35);rect('#9b6956',x+2,y-rnd(7),4,20);}
 for(let i=0;i<24;i++){const x=rnd(380),y=156+rnd(22);rect('#765a4f',x,y,26+rnd(11),40);line('#765a4f',x+1,y,x+1,y-rnd(16));}
 // Low western campus, repeating old ribbon windows interrupted by bricked bays.
 function wing(x,y,w,rows,c,sill,glass){
  rect(c,x,y,w,96);rect(blue,x-2,y-2,w+4,3);rect(sill,x-2,y-3,w+4,1);
  for(let f=0;f<rows;f++){
   const top=y+5+f*11;rect(sill,x,top+7,w,1);
   for(let a=4;a<w-5;a+=8){
    rect(glass,x+a,top,6,7);rect(sill,x+a,top+1,5,3);rect(c,x+a+3,top,1,7);
    if(rnd(9)===0)rect(rnd(3)?peach:light,x+a,top+1,3,4);
   }
  }
 }
 wing(-3,148,84,4,'#5f5650','#8a6651','#383f40');
 wing(84,169,85,4,ash,grey,blue);wing(324,148,64,4,ash,grey,blue);
 wing(138,186,186,5,blue,ash,deep);
 rect(blue,233,107,33,104);rect(deep,255,107,12,104);rect('#a2684c',233,109,2,75);
 rect(ink,230,112,40,3);rect(ash,230,109,41,3);rect(light,230,109,26,1);
 cut(blue,233,109,233,99,239,99,239,96,245,96,245,87,250,87,250,104,253,104,253,98,256,98,256,101,265,101,265,109);
 line(deep,246,101,246,63,2);line(deep,240,76,254,76);line(deep,242,79,251,79);line(deep,234,99,246,76);line(deep,262,102,247,81);
 rect(light,246,62,2,2);rect(rust,247,68,11,4);rect(rust,258,69,6,2);
 for(let i=0;i<5;i++){rect(ink,257,119+i*10,7,7);rect(ash,258,119+i*10,1,6)}
 for(let i=0;i<4;i++){rect(ink,238+i*4,141,3,25);rect(i===0?warm:ash,238+i*4,141,1,21);}
 oval(ink,245,126,10,10);oval(warm,245,126,9,9);oval('#f1ba60',245,126,8,8);
 line(deep,245,126,248,121);line(deep,241,125,245,126);rect(ink,244,125,2,2);
 rect(ink,231,136,39,3);rect(ash,231,136,24,1);
 for(let i=0;i<3;i++){rect(ink,238+i*6,171,4,17);rect(i===1?peach:ash,238+i*6,173,2,11);}
 rect(deep,228,183,43,32);rect('#996449',229,183,25,1);
 rect(ink,224,185,51,3);for(let i=0;i<3;i++)rect(warm,234+i*8,191,4,9);
 // Rusted signal mast, loose lines & crow silhouettes.
 const wire=(x,y,x2,y2,d,c)=>{for(let i=x;i<x2;i++){const t=(i-x)/(x2-x);rect(c,i,y+(y2-y)*t+4*d*t*(1-t),1,1)}};
 wire(247,77,377,35,27,blue);wire(247,77,377,38,33,blue);
 for(let j=0;j<11;j++){const x=134+rnd(72),y=99+rnd(40),n=2+rnd(4);line(blue,x-n,y-2,x,y);line(blue,x,y,x+n,y-3);}
 // Apparent depth comes from staggered bank silhouettes; no bitmap texture.
 const bank=(y,c,s)=>{
  for(let x=-8;x<400;x+=5){
   const t=y-rnd(s);rect(c,x,t+4,10,100);oval(c,x,t,8+rnd(4),7+rnd(7));
   for(let z=0;z<20;z++)rect(c,x+rnd(16)-8,t-rnd(16),2+rnd(4),2+rnd(4))
  }
 };
 bank(212,'#324444',16);
 wing(304,180,82,4,deep,blue,ink);wing(-2,181,57,4,deep,blue,ink);
 bank(234,'#1c353a',20);bank(249,deep,17);
 // West building roof guardrail, near post and lamps.
 for(let x=10;x<W;x+=26)rect(ink,x,232,2,32);
 for(const y of [234,245])rect(ink,0,y,W,2);
 rect('#75533b',0,233,W,1);rect(ink,0,256,W,70);
 rect(blue,0,258,W,3);rect(deep,0,261,W,7);
 for(let i=0;i<79;i++)rect(i%3?ash:warm,rnd(W),256+rnd(8),2+rnd(13),1);
 rect(ink,23,106,5,155);rect(blue,22,106,1,131);
 for(const y of [110,119]){rect(ink,6,y,44,2);for(const dx of [8,14,38,46])rect(ink,dx,y-3,2,4);}
 wire(-58,95,25,109,11,ink);wire(-56,80,25,113,15,ink);wire(25,112,158,160,15,ink);wire(25,119,158,164,23,ink);
 rect(ink,157,154,2,49);rect(ink,150,159,15,2);rect(ink,149,164,17,1);
 line(ink,158,165,159,160);
 // One sentry on the bridge, ochre strip of a torn school jacket in the wind.
 cut(ink,91,256,99,224,98,212,100,199,105,194,112,193,120,198,124,219,119,224,117,237,122,255,114,256,107,232,99,256);
 rect(ink,102,182,12,15);rect(ink,105,180,8,4);rect(ink,112,185,5,6);
 rect(blue,104,182,9,3);rect(ash,109,181,5,1);rect(warm,115,186,1,6);
 cut(rust,102,193,114,193,117,196,102,198,93,202,80,201,67,206,61,205,78,198,89,199);
 line(peach,102,193,114,193);line(peach,117,198,121,209);
 rect(blue,96,200,12,19);rect(ink,95,208,14,2);rect(ash,97,202,9,2);rect(ink,102,207,3,4);
 rect(ink,94,207,2,15);line(ink,99,202,95,183);
 rect(blue,114,201,3,16);rect(ash,115,202,1,9);rect(blue,103,221,13,3);
 line(blue,102,227,95,251,2);rect(ink,91,253,12,4);rect(ink,115,253,11,4);
 for(let i=0;i<74;i++){const x=rnd(W),y=188+rnd(100);rect(i%2?warm:peach,x,y,1+rnd(2),1)}
}
