import * as THREE from 'three';
import {attribute} from './scene-data.js';

const vertexShader = `
  attribute float footOffset;
  attribute vec3 pigment;
  attribute vec4 wear;
  uniform vec2 rightXZ;
  uniform mat4 sunProject;
  varying vec3 P, N, C;
  varying vec2 ink;
  varying vec4 stain, S;
  void main() {
    // Billboards yaw about their surveyed footpoint, never about the quad centre.
    P = position + vec3(rightXZ.x,0.,rightXZ.y) * footOffset;
    N = normal;
    C = pigment;
    ink = uv;
    stain = wear;
    S = sunProject * vec4(P,1.);
    gl_Position = projectionMatrix * viewMatrix * vec4(P,1.);
  }
`;

const fragmentShader = `
  varying vec3 P, N, C;
  varying vec2 ink;
  varying vec4 stain, S;
  uniform vec3 sun;
  uniform int surface, mode;
  uniform vec4 campus, patchA, patchB;
  uniform vec2 relief;
  uniform float swatch;
  uniform sampler2D printMap, feet, fogCells, patina, grainA, grainB, shade;

  // Relief is sampled in local metres; relief at a transparent edge falls
  // to zero instead of picking up the pigment from the next material.
  vec4 reliefAt(sampler2D tex,vec4 box,float height) {
    vec2 extent = box.zw-box.xy;
    vec2 uv = (P.xz-box.xy)/extent;
    if (any(lessThan(uv,vec2(0.))) || any(greaterThanEqual(uv,vec2(1.)))) return vec4(0.);
    vec4 s = texture2D(tex,uv);
    if (s.a<=0.) return vec4(0.);
    vec2 d = 1./vec2(textureSize(tex,0));
    vec4 e = texture2D(tex,uv+vec2(d.x,0.)), w = texture2D(tex,uv-vec2(d.x,0.));
    vec4 a = texture2D(tex,uv+vec2(0.,d.y)), b = texture2D(tex,uv-vec2(0.,d.y));
    vec2 slope = vec2(mix(s.r,e.r,e.a)-mix(s.r,w.r,w.a),mix(s.r,a.r,a.a)-mix(s.r,b.r,b.a));
    slope *= height/(extent*d)*.5;
    return vec4(clamp(slope,vec2(-.32),vec2(.32))*s.a,s.g*s.a,(1.-s.b)*s.a);
  }

  vec3 weather(vec3 base, vec3 n, inout float rough) {
    if (stain.x < .5) return base;
    int code = int(stain.x+.5)-1;
    int profile = 1+code%4;
    int column = profile==2 ? 1 : profile==3 ? 2 : 0;
    int row = (code/4)%4;
    vec3 axis = abs(n);
    vec2 coords = axis.y>.65 ? P.xz : axis.x>axis.z ? P.zy : P.xy;
    bool localX = axis.y<.65 && (code>=16 || column==1);
    bool localY = axis.y<.65 && (profile==4 || column==1);
    vec2 uv = vec2(localX ? (axis.x>axis.z ? stain.w : stain.z) : coords.x*.185,
                   localY ? stain.y : coords.y*(axis.y>.65 ? .165 : .22));
    vec2 rate = fwidth(uv)*swatch;
    uv.x = localX ? clamp(uv.x,0.,.99999) : fract(uv.x);
    uv.y = localY ? clamp(uv.y,0.,.99999) : fract(uv.y);
    vec4 marks = texelFetch(patina,ivec2((vec2(column,row)+uv)*swatch),0);
    float fading = 1.-smoothstep(.85,2.5,max(rate.x,rate.y));
    float dirt = (1.-smoothstep(3.16,4.6,P.y))*(1.-axis.y);
    float strength = (profile==4 ? .50 : column==1 ? .49 : .42)*marks.a*fading;
    if (column==1) rough = mix(rough,.63,marks.a*fading*.55);
    else if (column==2) rough = mix(rough,.73,marks.a*fading*.31);
    return base*mix(vec3(1.),marks.rgb*(255./128.),strength)
      *mix(vec3(1.),vec3(.92,.94,.90),dirt*.61);
  }

  float receiving(float nd) {
    vec3 q = S.xyz/S.w*.5+.5;
    float bias = max(.0007*(1.-nd),.00025);
    vec2 px = 1./vec2(textureSize(shade,0));
    float shadow = 0.;
    for(int x=0; x<=1; x++) for(int y=0; y<=1; y++) {
      float z = texture2D(shade,q.xy+(vec2(x,y)-.5)*px).r;
      if (q.z-bias > z) shadow += .25;
    }
    return 1.-shadow*.87;
  }

  vec3 daylight(vec3 base,vec2 groundUV) {
    vec3 n = normalize(N);
    vec4 detail = vec4(0.);
    float contact = 0.;
    if (surface==1 && n.y>.9) {
      contact = texture2D(feet,groundUV).r;
      detail = reliefAt(grainA,patchA,relief.x);
      if (dot(detail,detail)<.00001) detail = reliefAt(grainB,patchB,relief.y);
    }
    vec3 slope = normalize(n+vec3(-detail.x,0.,-detail.y)*.63);
    float nd = max(dot(slope,sun),0.);
    float light = receiving(nd);
    vec3 fill = vec3(.68,.73,.77)+max(n.y,0.)*vec3(.13,.13,.12);
    vec3 direct = vec3(1.,.91,.79)*nd*.58*light;
    float rough = surface==3 ? .24 : surface==4 ? .43 : surface==5 ? .73 : .86;
    rough = mix(rough,.48,detail.w*.38);
    base = weather(base,n,rough);
    vec3 halfLight = normalize(sun+normalize(cameraPosition-P));
    float shine = pow(max(dot(slope,halfLight),0.),mix(42.,12.,rough))*(1.-rough)*nd*light;
    float socket = (1.-contact*.32)*(1.-detail.z*.13);
    vec3 lit = base*(fill+direct)*socket + vec3(.15,.14,.11)*shine;
    return pow(max(lit,vec3(0.)),vec3(1./2.2));
  }

  void main() {
    vec4 printColor = mode>0 ? texture2D(printMap,ink) : vec4(1.);
    if (printColor.a<.5) discard;
    vec2 groundUV = (P.xz-campus.xy)/(campus.zw-campus.xy);
    vec3 base = pow(printColor.rgb,vec3(2.2));
    if (mode==0 || mode==3) base *= C;
    vec3 rgb = mode==1 ? printColor.rgb : daylight(base,groundUV);
    // This is a projection of the faction snapshot, not another visibility model.
    float sight = texture2D(fogCells,groundUV).r*255.;
    float luma = dot(rgb,vec3(.299,.587,.114));
    float edge = clamp(fwidth(luma)*1.75+length(fwidth(N))*.15,0.,1.);
    if (sight<.5) {
      rgb = vec3(.036,.065,.08)+vec3(.17,.26,.29)*luma+vec3(.06,.08,.08)*edge;
    } else if (sight<1.5) {
      rgb = mix(vec3(luma),rgb,.34)*vec3(.51,.56,.57);
    }
    gl_FragColor = vec4(rgb,1.);
  }
`;

const value = value => ({value});

export function makeMapMaterials(scene,buffer,textures,nav,shade,sunProject) {
  const {contact, details:[a,b], weather} = scene;
  const feet = new THREE.DataTexture(attribute(buffer,contact.rgba),contact.width,contact.height);
  feet.minFilter = feet.magFilter = THREE.LinearFilter;
  feet.needsUpdate = true;
  const cells = new Uint8Array(nav.width*nav.height);
  const fog = new THREE.DataTexture(cells,nav.width,nav.height,THREE.RedFormat);
  fog.needsUpdate = true;
  const rightXZ = new THREE.Vector2();
  const uniforms = {
    campus:value(new THREE.Vector4(...contact.bounds)),
    feet:value(feet), fogCells:value(fog), sun:value(new THREE.Vector3(...scene.sun)),
    rightXZ:value(rightXZ), shade:value(shade), sunProject:value(sunProject),
    patchA:value(new THREE.Vector4(...a.bounds)), patchB:value(new THREE.Vector4(...b.bounds)),
    grainA:value(textures.get(a.image.file)), grainB:value(textures.get(b.image.file)),
    relief:value(new THREE.Vector2(a.height,b.height)),
    patina:value(textures.get(weather.image.file)), swatch:value(weather.tileSize)
  };
  function create(group) {
    const material = new THREE.ShaderMaterial({
      vertexShader,fragmentShader,side:THREE.DoubleSide,
      uniforms:{...uniforms, surface:value(group.tiledMaterial),
        mode:value(group.tiledTextureMode ?? 0),printMap:value(textures.get(group.tiledAsset) ?? null)}
    });
    Object.assign(material.defaultAttributeValues, {
      footOffset:[0], pigment:Array.isArray(group.color) ? group.color : [1,1,1], wear:[0,0,0,0]
    });
    return material;
  }
  function sync(grid) {
    for (let i=0;i<cells.length;i++) if (cells[i]!==grid[i]) {
      cells.set(grid);
      fog.needsUpdate = true;
      return true;
    }
    return false;
  }
  return {create,sync,rightXZ};
}
