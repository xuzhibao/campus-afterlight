import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadCampusModel } from '../model-loader.js';

export function createScene(canvas, layout, status) {
  const renderer = new T.WebGLRenderer({canvas,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.setClearColor(0x1a2523);
  renderer.outputColorSpace=T.SRGBColorSpace;
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-240,240,155,-155,.5,2000);
  const center={x:35,z:428}; let span=520;
  const V = new T.Vector3(), N = new T.Vector2(), ray = new T.Raycaster();
  const groundPick = new T.Plane(new T.Vector3(0,1,0),-layout.groundY);
  const paint = (color,roughness=.89) => new T.MeshStandardMaterial({color,roughness});
  const floor = new T.Mesh(new T.PlaneGeometry(2000,2000),paint(0x525f47));
  floor.rotation.x=-Math.PI/2;floor.position.y=layout.groundY-.3;scene.add(floor);
  scene.add(new T.HemisphereLight(0xfeedd7,0x656d8a,2.2));
  const sun=new T.DirectionalLight(0xffdfaf,2.1);sun.position.set(-110,300,160);scene.add(sun);
  const fallback = new T.Group(), walls=paint(0x8b7668), white=paint(0xa59c83), edge=paint(0x43564e);
  for(const b of layout.buildings) {
    const o=new T.Mesh(new T.BoxGeometry(b.w,b.h,b.d),b.type==='dormitory'?walls:white);
    o.position.set(b.x,layout.groundY+b.h/2,b.z);fallback.add(o);
    const overhang=new T.Mesh(new T.BoxGeometry(b.w+.5,.3,b.d+.5),edge);
    overhang.position.set(b.x,layout.groundY+b.h+.45,b.z);fallback.add(overhang);
  }
  const plaza=new T.Mesh(new T.PlaneGeometry(395,145),paint(0x6e7565));plaza.rotation.x=-Math.PI/2;plaza.position.set(32,layout.groundY-.24,432);fallback.add(plaza);
  scene.add(fallback);
  const ringGeo = new T.RingGeometry(3.4,4.35,24), bodyGeo = new T.CapsuleGeometry(1.7,2.2,5,8), flagGeo = new T.BoxGeometry(6.5,3,6.5);
  const ringPlain = new T.MeshBasicMaterial({color:0x97bb9e,side:T.DoubleSide});
  const ringActive = new T.MeshBasicMaterial({color:0xfbe1a0,side:T.DoubleSide});
  const unitShades=[paint(0x8bb6d9),paint(0xffbf78),paint(0xa8d7a4)];
  const foePaint=paint(0xc77064), downPaint=paint(0x59605e);
  const placeShades=[paint(0xa7d9b2),paint(0xe8a96a)];
  const entities=new Map();
  function entity(key,index,isSite,isFoe=false) {
    if (entities.has(key))return entities.get(key);
    const root=new T.Group(), mesh=new T.Mesh(isSite?flagGeo:bodyGeo,isFoe?foePaint:(isSite?placeShades:unitShades)[index]);
    mesh.position.y=isSite?1.5:3.2;root.add(mesh);
    const ring=new T.Mesh(ringGeo,ringPlain);ring.rotation.x=-Math.PI/2;ring.position.y=.2;root.add(ring);
    scene.add(root);const value={root,ring,mesh};entities.set(key,value);return value;
  }
  function view() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (!w||!h) return;
    const adjusted=Math.max(span,span*.63*w/h);
    camera.left=-adjusted/2;camera.right=adjusted/2;camera.top=adjusted*h/w/2;camera.bottom=-camera.top;
    camera.position.set(center.x,layout.groundY+430,center.z+175);camera.lookAt(center.x,layout.groundY,center.z);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    const ratio=renderer.getPixelRatio();
    if (Math.abs(canvas.width-w*ratio)>=1||Math.abs(canvas.height-h*ratio)>=1)renderer.setSize(w,h,false);
  }
  function draw(observation,selection) {
    view();
    observation.units.forEach((u,i)=>{const o=entity(u.id,i,false);o.root.position.set(u.x,layout.groundY+.5,u.z);o.ring.material=selection.has(u.id)?ringActive:ringPlain;o.mesh.material=u.hp===0?downPaint:unitShades[i];o.mesh.rotation.z=u.hp===0?Math.PI/2:0;});
    observation.sites.forEach((s,i)=>{const o=entity(s.id,i,true);o.root.position.set(s.x,layout.groundY+.5,s.z);o.ring.material=s.seen?ringPlain:ringActive;});
    const visibleFoes=new Set();
    for(const f of observation.encounter?.foes??[]){
      const o=entity(f.id,0,false,true);o.root.position.set(f.x,layout.groundY+.5,f.z);o.root.visible=true;visibleFoes.add(f.id);
    }
    for(const [k,o] of entities)if(k==='practice-zombie'&&!visibleFoes.has(k))o.root.visible=false;
    renderer.render(scene,camera);
  }
  function screen(position) {
    view();
    V.set(position.x,layout.groundY+3,position.z).project(camera);
    return {x:(V.x+1)*canvas.clientWidth/2,y:(1-V.y)*canvas.clientHeight/2};
  }
  function world(x,y) {
    view();N.set(2*x/canvas.clientWidth-1,1-2*y/canvas.clientHeight);
    ray.setFromCamera(N,camera);return ray.ray.intersectPlane(groundPick,V)?{x:V.x,z:V.z}:null;
  }
  status('校园导航已就绪 · 正在载入原始建筑');
  loadCampusModel().then(bytes=>new GLTFLoader().parseAsync(bytes,'')).then(model=>{
    scene.add(model.scene);fallback.visible=false;status('原始校园模型已载入');
  }).catch(()=>status('原始模型未载入，当前使用原坐标建筑示意'));
  return {draw,screen,world,pan(dx,dz){center.x+=dx;center.z+=dz;},zoom(amount){span=Math.min(740,Math.max(85,span*amount));}};
}
