/** Draws the city: instanced facades with a procedural window shader, streets, sea and props. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BRIDGE_ROADS, CANAL_COL, COLS, DEPTH, PITCH, PLAN, ROAD, ROWS, SEA_Y, TRAMS, TRAM_Y, WALL, WATER_Y, WIDTH, type Box, type City, type Prop } from '../sim/city';

export const uniforms = { uTime: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uPlayer: { value: new THREE.Vector3() } };

const NOISE = /* glsl */ `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
`;

/** Paints a geometry one colour so that parts can be merged into a single draw call. */
export function tint(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const n = g.attributes.position!.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = parts.map((p) => { const g = p.index ? p.toNonIndexed() : p; g.deleteAttribute('uv'); return g; });
  return mergeGeometries(flat)!;
}
export const boxG = (w: number, h: number, d: number, x = 0, y = 0, z = 0, c = 0xffffff) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
export const cylG = (r0: number, r1: number, h: number, x = 0, y = 0, z = 0, c = 0xffffff, seg = 8) => tint(new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y, z), c);

function facadeMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 iSize;attribute vec3 iInfo;varying vec3 vL;varying vec3 vS;varying vec3 vI;varying vec3 vNo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=(position+.5)*iSize;vS=iSize;vI=iInfo;vNo=normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uNight,uWet;varying vec3 vL;varying vec3 vS;varying vec3 vI;varying vec3 vNo;
${NOISE}
float fRough,fMetal;vec3 fGlow;
float bandAA(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
fRough=.88;fMetal=0.;fGlow=vec3(0.);
{
 float st=floor(vI.x+.5),seed=floor(vI.y*50.+.5)/50.;vec3 base=diffuseColor.rgb;
 if(abs(vNo.y)>.5){
  float edge=min(min(vL.x,vS.x-vL.x),min(vL.z,vS.z-vL.z));
  float g=vn(vL.xz*1.7+seed);
  if(st<4.5){base=mix(base,vec3(.42,.43,.41),.72)*(.75+.3*g);base=mix(base,diffuseColor.rgb*1.12,1.-smoothstep(.45,.55,edge));base*=mix(.72,1.,smoothstep(.5,1.6,edge)+(1.-step(.5,edge)));}
  else base*=.86+.2*g;
 } else {
  float hx=abs(vNo.x)>.5?vL.z:vL.x,sx=abs(vNo.x)>.5?vS.z:vS.x;float face=dot(vNo,vec3(1.,0.,2.));
  float y=vL.y;
  if(st>4.5){base*=.8+.25*fbm(vec2(hx,y)*.35+seed);base*=mix(.72,1.,smoothstep(0.,1.5,mod(y,8.)));}
  else{
   float fh=st<.5?3.8:st<1.5?3.4:st<2.5?6.:st<3.5?3.6:4.2;
   float cw=st<.5?2.4:st<1.5?3.2:st<2.5?5.:st<3.5?2.8:3.4;
   vec2 win=st<.5?vec2(.43,.40):st<1.5?vec2(.2,.27):st<2.5?vec2(.34,.17):st<3.5?vec2(.24,.29):vec2(.21,.32);
   float n=max(1.,floor(sx/cw));cw=sx/n;float ny=max(1.,floor(vS.y/fh));fh=vS.y/ny;
   vec2 c=vec2(hx/cw,y/fh),id=floor(c),f=fract(c)-.5;f.y+=st<1.5||st>2.5?.02:-.12;
   vec2 fw=fwidth(c)+1e-4;float far=smoothstep(.35,1.1,max(fw.x,fw.y));
   float ground=vI.z>.5&&id.y<.5?1.:0.;
   if(ground>.5){win=vec2(.42,.36);f.y+=.08;}
   float w=bandAA(f.x,-win.x,win.x,fw.x)*bandAA(f.y,-win.y,win.y,fw.y);
   vec2 fr=win+vec2(.035*3.2/cw,.03*3.4/fh)*1.6;float frame=bandAA(f.x,-fr.x,fr.x,fw.x)*bandAA(f.y,-fr.y,fr.y,fw.y);
   float r=h21(id+seed*7.+face*13.);
   // Wall texture
   float grime=fbm(vec2(hx*.22,y*.07)+seed);base*=.82+.3*grime;
   if(st>2.5&&st<3.5){vec2 b=vec2(hx/.5,y/.16);b.x+=.5*mod(floor(b.y),2.);vec2 bf=fract(b);float mortar=1.-step(.06,bf.x)*step(.16,bf.y);float k=1.-smoothstep(.2,.7,fwidth(b.y));base*=mix(1.,mix(.86+.24*h21(floor(b)),1.25,mortar),k);}
   if(st>1.5&&st<2.5)base*=.93+.1*step(.5,fract(hx*2.2))*(1.-smoothstep(.2,.6,fwidth(hx*2.2)));
   base*=1.-.16*bandAA(f.y,.44,.5,fw.y)*step(st,4.5);
   if(st<.5)base*=.8;
   vec3 trim=st<.5?base*.75:mix(base,vec3(.95,.92,.85),.7);
   vec3 col=mix(base,trim,frame*(1.-w));
   // Glass: darker at the top as if set back in the wall, with blinds and mullions.
   vec3 glass=mix(vec3(.09,.15,.18),vec3(.2,.3,.33),smoothstep(-win.y,win.y,-f.y)*.6+r*.3);
   glass*=1.-.55*smoothstep(win.y*.55,win.y,f.y);
   float blind=step(.62,h21(id*1.7+seed))*step(f.y,win.y)*step(win.y*(1.-1.6*h21(id+3.)),f.y);
   glass=mix(glass,vec3(.72,.68,.58),blind*.7*(1.-ground));
   float mull=st<.5?0.:1.-smoothstep(.012,.012+fw.x*1.5,abs(f.x));
   glass=mix(glass,trim*.8,mull*(st>1.5&&st<2.5?.5:.85));
   if(st>.5&&st<1.5&&ground<.5){float sh=bandAA(abs(f.x),win.x+.03,win.x+.13,fw.x)*bandAA(f.y,-win.y,win.y,fw.y);vec3 shc=mix(vec3(.16,.36,.38),vec3(.55,.25,.18),step(.5,fract(seed*3.7)));col=mix(col,shc*(.75+.25*step(.5,fract(f.y*14.))),sh);}
   if(ground>.5){float band=bandAA(f.y,win.y+.03,.56,fw.y);vec3 sg=.55+.45*cos(6.28*(fract(seed*2.3+floor(id.x/3.)*.37)+vec3(0.,.33,.67)));col=mix(col,mix(sg*.55,base,.25),band);}
   float on=step(1.-(ground>.5?.75:st<.5?.34:.42)*smoothstep(.05,.6,uNight),r);
   vec3 warm=mix(vec3(1.,.62,.27),vec3(.85,.9,1.),step(.86,h21(id+9.+seed)));
   w*=1.-far*.35;
   col=mix(col,glass,w);
   fGlow=warm*on*w*(1.-.6*blind)*(.75+.5*h21(id+5.))*(.55+.45*smoothstep(-.5,.4,-f.y))*uNight*1.15;
   fRough=mix(.9,st<.5?.12:.22,w);fMetal=mix(0.,.55,w*(st<.5?1.:.5));
   base=col;
   if(vI.z>.5)base*=mix(.62,1.,smoothstep(0.,2.2,y));
  }
 }
 base*=1.-.22*uWet;fRough=mix(fRough,fRough*.55,uWet);
 diffuseColor.rgb=base;
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=fRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=fMetal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=fGlow;');
  };
  return m;
}

function groundMaterial(): THREE.MeshStandardMaterial {
  const data = new Uint8Array(COLS * ROWS * 4);
  PLAN.forEach((row, j) => [...row].forEach((c, i) => {
    data[(j * COLS + i) * 4] = c === 'P' ? 255 : 'myfegbahuwpc'.includes(c) ? 128 : 0;
    data[(j * COLS + i) * 4 + 1] = c === 'G' || c === 'g' || c === 'b' ? 255 : 0;
  }));
  const tex = new THREE.DataTexture(data, COLS, ROWS);
  tex.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { uPlan: { value: tex } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uNight,uWet,uTime;uniform sampler2D uPlan;varying vec3 vW;${NOISE}\nfloat gR;vec3 gG;`)
      .replace('#include <color_fragment>', `gR=.93;gG=vec3(0.);{
 vec2 p=vW.xz,c=floor(p/84.),f=p-c*84.;vec2 d=min(f,84.-f);float fw=fwidth(p.x)+fwidth(p.y);
 float n=fbm(p*.6),fine=vn(p*6.);vec3 col;
 float car=min(d.x,d.y);vec4 plan=texture2D(uPlan,(c+.5)/vec2(${COLS}.,${ROWS}.));
 if(car<6.){
  col=vec3(.155,.165,.17)*(.8+.35*n+.1*fine);
  bool vert=d.x<d.y;float a=vert?d.x:d.y,b=vert?d.y:d.x,along=vert?p.y:p.x,across=vert?p.x:p.y;
  float k=1.-smoothstep(.2,1.4,fw);
  if(b>11.){col=mix(col,vec3(.82,.72,.42),(1.-smoothstep(.08,.14,abs(a-.0)))*step(.5,fract(along/6.))*k);col=mix(col,vec3(.62),(1.-smoothstep(.06,.12,abs(a-5.5)))*.6*k);}
  if(b>6.6&&b<9.6)col=mix(col,vec3(.75,.74,.7)*(.8+.3*n),step(.5,fract(across/1.3))*k*.85);
  float crack=smoothstep(.48,.5,vn(p*1.3+3.))*(1.-smoothstep(.5,.52,vn(p*1.3+3.)));col*=1.-.3*crack*k;
 }else if(car<10.){
  vec2 t=fract(p/1.4);float j=step(.04,t.x)*step(.04,t.y);
  col=vec3(.47,.45,.41)*(.82+.25*n)*mix(1.,mix(.75,.94+.12*h21(floor(p/1.4)),j),1.-smoothstep(.1,.6,fw));
  col=mix(col,vec3(.68,.66,.6),1.-smoothstep(6.25,6.35,car));
 }else if(plan.r>.75){
  vec2 q=f-42.;float path=min(min(abs(q.x),abs(q.y)),abs(length(q)-20.));
  col=mix(vec3(.19,.3,.12),vec3(.33,.4,.16),fbm(p*.25))*(.75+.4*fine);
  col=mix(vec3(.6,.52,.4)*(.85+.25*n),col,smoothstep(1.7,2.1,path+.4*n));
 }else if(plan.r>.3){
  vec2 q=f-42.;vec2 t=fract(p/2.);float ring=step(.5,fract(length(q)/6.));
  col=mix(vec3(.55,.47,.38),vec3(.36,.38,.37),ring)*(.85+.25*n)*mix(1.,mix(.8,1.,step(.03,t.x)*step(.03,t.y)),1.-smoothstep(.1,.6,fw));
 }else col=vec3(.3,.3,.29)*(.75+.4*n);
 if(p.x<0.||p.y<0.||p.x>${WIDTH}.||p.y>${DEPTH}.)col=vec3(.42,.4,.36)*(.8+.3*n);
 float puddle=smoothstep(.52-.12*uWet,.6,fbm(p*.11+4.))*uWet;puddle=max(puddle,plan.g*smoothstep(.42,.5,fbm(p*.07)));
 col*=1.-.32*uWet;gR=mix(gR,.5,uWet*.6);col=mix(col,col*.45,puddle);gR=mix(gR,.06,puddle);
 // Pools of lamplight, computed from the regular lamp spacing.
 vec2 g=mod(p+42.,84.)-42.;
 vec2 L1=g-vec2(8.,30.),L2=g-vec2(-8.,-26.),L3=g-vec2(30.,8.),L4=g-vec2(-26.,-8.);
 float pool=exp(-dot(L1,L1)*.03)+exp(-dot(L2,L2)*.03)+exp(-dot(L3,L3)*.03)+exp(-dot(L4,L4)*.03);
 gG=col*vec3(1.,.68,.36)*pool*uNight*1.7;
 diffuseColor.rgb=col;}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gG;');
  };
  return m;
}

export function seaMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x1f5a5e, roughness: 0.12, metalness: 0.15 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uTime,uNight,uWet;varying vec3 vW;${NOISE}\nfloat wv(vec2 p){float t=uTime;return fbm(p*.09+vec2(t*.12,t*.07))*1.4+fbm(p*.31-vec2(t*.2,-t*.11))*.5+vn(p*1.3+t*.8)*.07;}`)
      .replace('#include <color_fragment>', `float hh=wv(vW.xz);diffuseColor.rgb=mix(vec3(.02,.13,.15),vec3(.10,.36,.36),smoothstep(.55,1.3,hh));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.88,.85),smoothstep(1.24-.12*uWet,1.4,hh)*.7);`)
      .replace('#include <normal_fragment_maps>', `{float e=.35;float fd=1./(1.+length(vViewPosition)*.006);vec3 nn=normalize(vec3((hh-wv(vW.xz+vec2(e,0.)))*1.5*fd,1.,(hh-wv(vW.xz+vec2(0.,e)))*1.5*fd));normal=normalize((viewMatrix*vec4(nn,0.)).xyz);}`);
  };
  return m;
}

const UNIT = new THREE.BoxGeometry(1, 1, 1);
function instanced(boxes: Box[], mat: THREE.Material): THREE.InstancedMesh {
  const g = UNIT.clone();
  const size = new Float32Array(boxes.length * 3);
  const info = new Float32Array(boxes.length * 3);
  const mesh = new THREE.InstancedMesh(g, mat, boxes.length);
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  boxes.forEach((b, i) => {
    const sx = b.x1 - b.x0;
    const sy = b.y1 - b.y0;
    const sz = b.z1 - b.z0;
    m4.makeScale(sx, sy, sz).setPosition((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
    mesh.setMatrixAt(i, m4);
    mesh.setColorAt(i, col.setHex(b.color));
    size.set([sx, sy, sz], i * 3);
    info.set([b.style, ((b.x0 * 7.13 + b.z0 * 3.71) % 97) / 9.7, b.y0 === 0 ? 1 : 0], i * 3);
  });
  g.setAttribute('iSize', new THREE.InstancedBufferAttribute(size, 3));
  g.setAttribute('iInfo', new THREE.InstancedBufferAttribute(info, 3));
  mesh.computeBoundingSphere();
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export const SIGNS = ['NOODLES', 'KITES', 'TEA', 'MAPS', 'BREAD', 'EELS', 'LYRA', 'TANSY'];
function signTexture(word: string, i: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const g = c.getContext('2d')!;
  const [bg, fg] = [['#c4402c', '#fff3d6'], ['#1f6f73', '#ffd36b'], ['#e9b93a', '#23363a'], ['#24475a', '#f3efe2'], ['#8a3b52', '#ffe0b8'], ['#2b5b3f', '#f5e6b8'], ['#2b1f33', '#ff8fb0'], ['#f0e4c8', '#a03a28']][i]!;
  g.fillStyle = bg!;
  g.fillRect(0, 0, 256, 96);
  g.strokeStyle = fg!;
  g.lineWidth = 5;
  g.strokeRect(8, 8, 240, 80);
  g.fillStyle = fg!;
  g.font = '800 52px Archivo, "Arial Narrow", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(word, 128, 51, 216);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class CityView {
  readonly group = new THREE.Group();
  readonly interior = new THREE.Group();
  readonly lampGlow: THREE.Points;
  private readonly signMats: THREE.MeshStandardMaterial[] = [];
  private readonly propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  private readonly foliage = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });

  constructor(private readonly city: City) {
    const mat = facadeMaterial();
    const chunks = new Map<string, Box[]>();
    const inside: Box[] = [];
    city.boxes.forEach((b, i) => {
      if (i < 2 || b.style === 9) return; // land is drawn by the street shader
      if (b.x0 > 2000) return void inside.push(b);
      const k = `${Math.floor((b.x0 + b.x1) / 2 / (PITCH * 3))},${Math.floor((b.z0 + b.z1) / 2 / (PITCH * 3))}`;
      if (!chunks.has(k)) chunks.set(k, []);
      chunks.get(k)!.push(b);
    });
    for (const list of chunks.values()) this.group.add(instanced(list, mat));
    this.interior.add(instanced(inside, mat));
    this.interior.visible = false;

    const gm = groundMaterial();
    for (const b of city.boxes.slice(0, 2)) {
      const g = new THREE.PlaneGeometry(b.x1 - b.x0, b.z1 - b.z0, 12, 12).rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, gm);
      m.position.set((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2);
      m.receiveShadow = true;
      this.group.add(m);
      const side = new THREE.Mesh(new THREE.BoxGeometry(b.x1 - b.x0 - 0.02, 12, b.z1 - b.z0 - 0.02), new THREE.MeshStandardMaterial({ color: 0x5d5b52, roughness: 0.95 }));
      side.position.set(m.position.x, -6.03, m.position.z);
      this.group.add(side);
    }
    // Continue the road surface across the bridges.
    for (const j of BRIDGE_ROADS) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(PITCH - ROAD, 16).rotateX(-Math.PI / 2), gm);
      m.position.set(CANAL_COL * PITCH + PITCH / 2, 0.02, j * PITCH);
      m.receiveShadow = true;
      this.group.add(m);
      const rail = merge([-8, 8].flatMap((z) => [boxG(PITCH - ROAD, 0.14, 0.18, 0, 1.1, z, 0x2f6470), ...Array.from({ length: 17 }, (_, k) => boxG(0.14, 1.1, 0.14, -32 + k * 4, 0.55, z, 0x2f6470))]));
      const rm = new THREE.Mesh(rail, this.propMat);
      rm.position.copy(m.position);
      this.group.add(rm);
    }
    const sea = seaMaterial();
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), sea);
    inner.position.set(WIDTH / 2, WATER_Y + 0.75, WALL.z1 - 3000);
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(6000, 3000).rotateX(-Math.PI / 2), sea);
    outer.position.set(WIDTH / 2, SEA_Y, WALL.z1 + 1500);
    this.group.add(inner, outer);
    // The wall runs out to the headlands on both sides.
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(2400, WALL.y + 14, 30), new THREE.MeshStandardMaterial({ color: 0x9b988b, roughness: 0.95 }));
      w.position.set(s < 0 ? -60 - 1200 : WIDTH + 60 + 1200, (WALL.y - 14) / 2 - 3, (WALL.z0 + WALL.z1) / 2);
      this.group.add(w);
    }
    this.hills();
    this.lampGlow = this.props(city.props);
    this.cables();
    this.dressRooms();
  }

  private hills(): void {
    const g = new THREE.PlaneGeometry(1, 1, 90, 5);
    const p = g.attributes.position!;
    const rnd = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5; return s - Math.floor(s); };
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5;
      const v = p.getY(i) + 0.5;
      const a = Math.PI * (0.98 + u * 1.04);
      const r = 1500 + v * 700;
      const k = Math.floor(u * 90);
      const h = v * (110 + 150 * rnd(k) + 90 * Math.sin(u * 19)) - 12;
      p.setXYZ(i, WIDTH / 2 + Math.cos(a) * r, h, DEPTH / 2 + Math.sin(a) * r);
    }
    g.computeVertexNormals();
    this.group.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x5e7a63, roughness: 1, flatShading: true, side: THREE.DoubleSide })));
  }

  private put(list: Prop[], g: THREE.BufferGeometry, mat: THREE.Material, scale: (p: Prop) => [number, number, number], color?: (p: Prop) => number): void {
    // Chunked like the buildings, so that off-screen streets cost nothing.
    const parts = new Map<string, Prop[]>();
    for (const p of list) { const k = `${Math.floor(p.x / 340)},${Math.floor(p.z / 340)}`; (parts.get(k) ?? parts.set(k, []).get(k)!).push(p); }
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    for (const part of parts.values()) {
      const m = new THREE.InstancedMesh(g, mat, part.length);
      part.forEach((p, i) => {
        o.position.set(p.x, p.y, p.z);
        o.rotation.set(0, p.r, 0);
        o.scale.set(...scale(p));
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        if (color) m.setColorAt(i, c.setHex(color(p)));
      });
      m.computeBoundingSphere();
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
    }
  }

  private props(all: Prop[]): THREE.Points {
    const by = (k: Prop['kind']) => all.filter((p) => p.kind === k);
    const blob = (r: number, x: number, y: number, z: number, c: number) => {
      const g = new THREE.IcosahedronGeometry(r, 1);
      const a = g.attributes.position!;
      for (let i = 0; i < a.count; i++) { const n = 1 + 0.16 * Math.sin(a.getX(i) * 7 + a.getY(i) * 5 + a.getZ(i) * 9); a.setXYZ(i, a.getX(i) * n, a.getY(i) * n * 0.85, a.getZ(i) * n); }
      g.computeVertexNormals();
      return tint(g.translate(x, y, z), c);
    };
    const tree = merge([cylG(0.2, 0.12, 2.6, 0, 1.3, 0, 0x5c4632, 6), blob(1.35, 0, 3.5, 0, 0xd8e8b0), blob(1.05, 0.85, 3, 0.35, 0xbcd08c), blob(0.95, -0.75, 3.2, -0.4, 0xc8dc9c), blob(0.8, 0.1, 4.4, -0.15, 0xe6f2c0)]);
    this.put(by('tree'), tree, this.foliage, (p) => [p.s, p.s, p.s], (p) => [0x5f8a3e, 0x7a9440, 0xb5803a, 0x4d7d4a][p.c]!);
    const lamp = merge([cylG(0.14, 0.07, 5.4, 0, 2.7, 0, 0x24474d), cylG(0.22, 0.16, 0.5, 0, 0.25, 0, 0x1c383d), boxG(0.08, 0.08, 1.7, 0, 5.4, 0.8, 0x24474d), cylG(0.26, 0.12, 0.25, 0, 5.35, 1.6, 0x1c383d)]);
    this.put(by('lamp'), lamp, this.propMat, () => [1, 1, 1]);
    this.put(by('tank'), merge([cylG(1.5, 1.4, 2.6, 0, 3, 0, 0xa06a42, 12), cylG(1.7, 0.1, 1, 0, 4.8, 0, 0x5f4632, 12), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => boxG(0.16, 1.8, 0.16, a, 0.9, b, 0x3f4a4a))]), this.propMat, (p) => [p.s, p.s, p.s]);
    this.put(by('vent'), merge([boxG(2.4, 1.3, 1.8, 0, 0.65, 0, 0x8e9896), cylG(0.6, 0.6, 0.3, -0.5, 1.4, 0, 0x4e5a5a, 10), boxG(0.7, 0.9, 0.7, 1.7, 0.45, 0.3, 0x747d7a)]), this.propMat, (p) => [p.s, p.s, p.s]);
    this.put(by('mast'), merge([cylG(0.14, 0.03, 1, 0, 0.5, 0, 0xd9d4c4, 5), boxG(1.4, 0.012, 0.06, 0, 0.62, 0, 0xe5533d), boxG(0.9, 0.012, 0.06, 0, 0.8, 0, 0xd9d4c4)]), this.propMat, (p) => [1, p.s, 1]);
    this.put(by('chimney'), merge([boxG(0.9, 2, 1.5, 0, 1, 0, 0xa2674c), boxG(1.1, 0.2, 1.7, 0, 2, 0, 0xcfc4ae), cylG(0.18, 0.14, 0.6, 0, 2.3, 0.4, 0xc77a50), cylG(0.18, 0.14, 0.6, 0, 2.3, -0.4, 0xc77a50)]), this.propMat, () => [1, 1, 1]);
    this.put(by('planter'), merge([boxG(2.2, 0.6, 0.9, 0, 0.3, 0, 0x8a5a3a), blob(0.5, -0.6, 0.9, 0, 0x6a9a48), blob(0.55, 0.1, 0.95, 0, 0x7fae4e), blob(0.42, 0.75, 0.85, 0, 0xe0705a)]), this.propMat, () => [1, 1, 1]);
    this.put(by('bench'), merge([boxG(2, 0.08, 0.5, 0, 0.45, 0, 0x9a6a42), boxG(2, 0.45, 0.07, 0, 0.78, -0.25, 0x9a6a42), boxG(0.1, 0.45, 0.45, -0.8, 0.22, 0, 0x24474d), boxG(0.1, 0.45, 0.45, 0.8, 0.22, 0, 0x24474d)]), this.propMat, () => [1, 1, 1]);
    const aw: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 8; k++) { const s = new THREE.PlaneGeometry(1 / 8, 1).rotateX(-Math.PI / 2 + 0.45).translate(-0.4375 + k / 8, 0, 0.5); aw.push(tint(s, k % 2 ? 0xffffff : 0x9a9a9a)); }
    this.put(by('awning'), merge(aw), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), (p) => [p.s, 1.6, 1.8], (p) => [0xd95540, 0x2f8a86, 0xe9b93a, 0xb05a7a, 0x4a7ab0][p.c]!);
    SIGNS.forEach((w, i) => {
      const map = signTexture(w, i);
      const m = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6 });
      this.signMats.push(m);
      this.put(by('sign').filter((p) => p.c === i), new THREE.BoxGeometry(2.6, 1, 0.2), m, (p) => [p.s, p.s, 1]);
    });
    const lamps = by('lamp');
    const pos = new Float32Array(lamps.length * 3);
    lamps.forEach((p, i) => pos.set([p.x + Math.sin(p.r) * 1.6, 5.15, p.z + Math.cos(p.r) * 1.6], i * 3));
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTexture(), color: 0xffb867, size: 3.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    this.group.add(pts);
    return pts;
  }

  private cables(): void {
    const pts: number[] = [];
    for (const t of TRAMS) for (const off of [-3, 3]) {
      for (let s = t.from; s < t.to; s += PITCH * 2) {
        const a = Math.max(t.from, s + 50 - PITCH * 2 + PITCH * 0);
        void a;
        const segs = 14;
        for (let k = 0; k < segs; k++) for (const e of [k, k + 1]) {
          const u = e / segs;
          const along = s + PITCH - 34 - PITCH * 2 + u * PITCH * 2;
          const y = TRAM_Y + 1.2 - Math.sin(u * Math.PI) * 1.6;
          if (t.axis === 'z') pts.push(t.at + off, y, along); else pts.push(along, y, t.at + off);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.group.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x1b2b30 })));
  }

  private dressRooms(): void {
    const add = (id: string, parts: THREE.BufferGeometry[]) => {
      const r = this.city.rooms[id]!;
      const m = new THREE.Mesh(merge(parts), this.propMat);
      m.position.set(r.x, r.y, r.z);
      m.castShadow = m.receiveShadow = true;
      this.interior.add(m);
    };
    const book = (x: number, z: number, h: number, n: number, axis: 'x' | 'z') => {
      const out: THREE.BufferGeometry[] = [];
      for (let s = 0; s < h; s++) for (let k = 0; k < n; k++) { const c = [0xb4532f, 0x2f6a6c, 0xe0c27a, 0x6a3a4a, 0xd8cdb6][(k * 7 + s * 3) % 5]!; const o = (k - n / 2) * 0.16; const hh = 0.32 + ((k * 13 + s) % 5) * 0.04; out.push(axis === 'z' ? boxG(0.3, hh, 0.12, x, s * 0.7 + 0.45, z + o, c) : boxG(0.12, hh, 0.3, x + o, s * 0.7 + 0.45, z, c)); }
      return out;
    };
    const lampB = (x: number, y: number, z: number) => [cylG(0.02, 0.02, 0.9, x, y + 0.5, z, 0x222222, 5), cylG(0.34, 0.1, 0.26, x, y, z, 0xffc25a, 12)];
    const frame = (x: number, y: number, z: number, c: number) => [boxG(1.1, 0.8, 0.06, x, y, z, 0x5a4030), boxG(0.94, 0.64, 0.08, x, y, z, c)];
    add('loft', [boxG(1.9, 0.18, 2.5, -4.4, 0.62, -2.6, 0xb4532f), boxG(0.8, 0.2, 0.5, -4.4, 0.66, -3.9, 0xf3efe2), boxG(3.6, 0.02, 2.6, 1, 0.01, -0.4, 0x2f6a6c), ...frame(-1.4, 2, -4.45, 0x8fb0b8), ...frame(0.2, 1.8, -4.45, 0xe0a35a), boxG(3, 1.9, 0.05, 3.3, 1.9, -4.46, 0x9fc4cf), boxG(0.08, 1.9, 0.09, 3.3, 1.9, -4.45, 0xf3efe2), boxG(3.1, 0.09, 0.1, 3.3, 1.9, -4.45, 0xf3efe2), ...lampB(1, 2.6, -0.6), ...book(-5.55, 2.4, 3, 9, 'z'), cylG(0.12, 0.1, 0.2, 0.6, 0.85, -0.5, 0xe5533d), boxG(0.5, 0.04, 0.35, 1.4, 0.78, -0.7, 0xf3efe2)]);
    add('maproom', [boxG(4.4, 0.03, 1.8, 0, 0.92, -0.6, 0xe9ddc2), boxG(1.6, 0.035, 0.9, -0.6, 0.94, -0.5, 0x6fa8a4), boxG(0.7, 0.036, 1.2, 1.2, 0.94, -0.7, 0xd98a5c), boxG(5, 2.4, 0.06, 0, 2.3, -4.95, 0xe9ddc2), boxG(2.4, 1.5, 0.08, -0.7, 2.3, -4.93, 0x7fb3ae), boxG(0.6, 2, 0.09, 1.4, 2.3, -4.93, 0x5a9a96), ...lampB(-1, 2.9, -0.6), ...lampB(1.4, 2.9, -0.6), ...book(-5.4, -1, 4, 34, 'z'), ...book(5.4, -1, 3, 28, 'z')]);
    add('noodles', [boxG(8.3, 0.1, 1.1, 0, 1.08, -2.6, 0xc99258), ...[-3, -1, 1, 3].flatMap((x) => [cylG(0.2, 0.2, 0.6, x, 0.3, -1.6, 0x2a2422, 10), cylG(0.18, 0.12, 0.12, x, 1.18, -2.45, 0xf3efe2, 12)]), ...[-4, -2, 0, 2, 4].flatMap((x) => [cylG(0.26, 0.26, 0.6, x, 2.6, -2.2, 0xe5533d, 12), cylG(0.12, 0.12, 0.7, x, 2.6, -2.2, 0xffc25a, 12)]), boxG(8, 0.08, 0.4, 0, 1.9, -4.3, 0x7a4a30), ...[-3, -2, -1, 0, 1, 2, 3].map((x) => cylG(0.13, 0.1, 0.5, x, 2.2, -4.3, [0x2f6a6c, 0xe0c27a, 0xb4532f][(x + 3) % 3]!)), boxG(2, 1.1, 0.06, -3.3, 1.9, 4.42, 0xffe2a8), boxG(2, 1.1, 0.06, 3.3, 1.9, 4.42, 0xffe2a8)]);
    add('shop', [...[-2, -1, 0, 1, 2].flatMap((z) => [boxG(0.5, 1.3, 0.5, -4.3, 1.2, z, [0xf2b21b, 0x2f6f73, 0x6f7f86, 0xd1495b, 0x1f3b5c][z + 2]!), boxG(0.5, 1.3, 0.5, 4.3, 1.2, z, [0xe9ddc2, 0xa9824a, 0x7a4bb0, 0xf3efe2, 0x3f6d6e][z + 2]!)]), boxG(2, 2.6, 0.06, 0, 1.6, -4.45, 0xa9c7c4), ...lampB(0, 2.7, -2.2), boxG(4, 0.02, 3, 0, 0.01, 1, 0x8a3b52)]);
    const pipe = (x: number, y: number, z: number, l: number, c: number) => tint(new THREE.CylinderGeometry(0.45, 0.45, l, 12).rotateZ(Math.PI / 2).translate(x, y, z), c);
    add('pumps', [pipe(0, 6.6, -6, 34, 0xa8623a), pipe(0, 7.6, 5, 34, 0xa8623a), pipe(0, 1, -12.4, 30, 0x4a6a66), ...[-10, 10].flatMap((x) => [-6, 5].flatMap((z) => [cylG(2.3, 2.3, 0.5, x, 5.2, z, 0xd8a23a, 18), cylG(0.6, 0.6, 1.4, x, 5.9, z, 0xa8623a, 12)])), ...[-8, 0, 8].flatMap((x) => lampB(x, 6.2, 0)), boxG(34, 0.02, 1, 0, 0.01, 0, 0xd8a23a)]);
    add('archive', [...[-2, -1, 0, 1, 2].flatMap((k) => [...book(k * 4.2 - 0.62, -2, 4, 50, 'z'), ...book(k * 4.2 + 0.62, -2, 4, 50, 'z')]), ...[-6, 0, 6].flatMap((x) => lampB(x, 4, 5)), boxG(2.4, 0.9, 1.2, 3, 0.45, 5.5, 0x7a5236), boxG(1, 0.05, 0.7, 3, 0.93, 5.5, 0xe9ddc2)]);
    add('dray', [boxG(16, 3, 0.05, 0, 2.2, -5.95, 0x9fc4cf), ...[-6, -3, 0, 3, 6].map((x) => boxG(0.12, 3, 0.1, x, 2.2, -5.93, 0x3a2f2a)), boxG(1.1, 1.4, 0.2, 0, 0.9, -4.6, 0x22282a), boxG(0.6, 0.03, 0.4, -1, 0.88, -3, 0xf3efe2), boxG(8, 0.02, 5, 0, 0.01, 1, 0x5a2a30), ...lampB(0, 3.4, 0), cylG(0.5, 0.4, 0.9, 7.6, 0.45, -4.6, 0xa9824a), cylG(0.1, 0.9, 1.6, 7.6, 1.7, -4.6, 0x4d7d4a)]);
    add('cinema', [boxG(9.4, 4, 0.06, 0, 3.2, -6.9, 0xf3efe2), boxG(1.1, 5.4, 0.3, -5.4, 2.7, -6.7, 0x8a2436), boxG(1.1, 5.4, 0.3, 5.4, 2.7, -6.7, 0x8a2436), boxG(12, 0.7, 0.35, 0, 5.5, -6.7, 0xd8a23a), ...[0, 1, 2, 3].map((k) => boxG(9, 0.7, 0.2, 0, 1.1, k * 1.9 - 1.25, 0x7a2030))]);
    add('station', [boxG(26, 0.6, 0.1, 0, 3.2, -5.94, 0x2aa7a0), boxG(7, 0.9, 0.12, 0, 2.3, -5.92, 0xf3efe2), boxG(26, 0.04, 1.6, 0, 0.02, -3.6, 0xf2b21b), ...[-8, 0, 8].flatMap((x) => [...lampB(x, 3.9, 0), boxG(2.4, 0.45, 0.6, x, 0.23, 4.6, 0x8a5a3a)])]);
  }

  update(night: number): void {
    (this.lampGlow.material as THREE.PointsMaterial).opacity = night;
    for (const m of this.signMats) m.emissiveIntensity = night * 0.9;
  }
}

let glow: THREE.CanvasTexture | null = null;
export function glowTexture(): THREE.CanvasTexture {
  if (glow) return glow;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,.5)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return (glow = new THREE.CanvasTexture(c));
}
