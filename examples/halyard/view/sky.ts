/** Sun, moon, clouds, fog, rain and lightning, blended between named kinds of weather. */
import * as THREE from 'three';
import type { Weather } from '../content/types';
import { uniforms } from './city';

interface Look { cloud: number; rain: number; fog: number; gloom: number }
const LOOKS: Record<Weather, Look> = {
  clear: { cloud: 0.32, rain: 0, fog: 0.00075, gloom: 0 }, cloud: { cloud: 0.72, rain: 0, fog: 0.0013, gloom: 0.35 }, rain: { cloud: 0.9, rain: 0.65, fog: 0.0026, gloom: 0.6 }, fog: { cloud: 0.7, rain: 0, fog: 0.0085, gloom: 0.4 }, storm: { cloud: 1, rain: 1, fog: 0.0034, gloom: 0.85 },
};
const C = (h: number) => new THREE.Color(h);
const DAY = { top: C(0x3f86b8), low: C(0xc4dfe2), sun: C(0xfff0d8), amb: C(0xb9d3dc), gnd: C(0x9a8a70) };
const DUSK = { top: C(0x3d4f86), low: C(0xf6a56b), sun: C(0xffa35c), amb: C(0xc49a94), gnd: C(0x80604e) };
const NIGHT = { top: C(0x0a1626), low: C(0x24405a), sun: C(0x9fc0e8), amb: C(0x3f5f86), gnd: C(0x2c3038) };

export class Sky {
  readonly sun = new THREE.DirectionalLight(0xffffff, 3);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
  readonly fill = new THREE.PointLight(0xffc28a, 0, 26, 1.6);
  readonly dome: THREE.Mesh;
  readonly look: Look = { ...LOOKS.clear };
  weather: Weather = 'clear';
  night = 0;
  flash = 0;
  onThunder: (() => void) | null = null;
  private readonly rain: THREE.LineSegments;
  private readonly u = { top: { value: C(0) }, low: { value: C(0) }, sunC: { value: C(0) }, sunD: { value: new THREE.Vector3(0, 1, 0) }, cloud: { value: 0 }, gloom: { value: 0 }, night: { value: 0 }, flash: { value: 0 }, uTime: uniforms.uTime };
  private readonly fog = new THREE.FogExp2(0xffffff, 0.001);
  private envAge = 99;
  private envHour = -9;
  private strike = 6;
  private readonly pmrem: THREE.PMREMGenerator;
  private readonly envScene = new THREE.Scene();
  private env: THREE.WebGLRenderTarget | null = null;

  constructor(private readonly scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 d;uniform vec3 top,low,sunC,sunD;uniform float cloud,gloom,night,flash,uTime;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);
vec3 c=mix(low,top,pow(y,.48));float s=max(dot(v,sunD),0.);
c+=sunC*(pow(s,6.)*.22+pow(s,48.)*.4)*(1.-gloom);
c+=sunC*smoothstep(night>.5?.9993:.9990,.9996,s)*(1.-cloud*.6)*(night>.5?1.2:7.);
if(night>.02&&v.y>0.){vec2 q=v.xz/(v.y+.35)*95.;vec2 id=floor(q);float r=h(id);float st=step(.982,r)*smoothstep(.42,.0,length(fract(q)-.5));c+=st*night*(1.-cloud)*(.6+.4*sin(uTime*3.+r*90.))*vec3(.9,.95,1.);}
if(v.y>.01){vec2 p=v.xz/(v.y+.16)*1.25+uTime*.006;float f=fb(p),e=fb(p+sunD.xz*.16);float a=smoothstep(1.-cloud*.72,1.12-cloud*.5,f+.28);
vec3 lit=mix(low*.95+.07,sunC*(1.-night*.75)+low*.25,clamp((f-e)*3.2+.5,0.,1.));lit=mix(lit,mix(low,top,.5)*.55,gloom*.75+smoothstep(.55,.95,f)*.25);
c=mix(c,lit,a*smoothstep(.01,.16,v.y)*.94);}
c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.78,.88,.95)*(.85-.3*gloom),gloom*.65);c+=flash*vec3(.7,.8,1.);
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.35;
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -95;
    cam.right = cam.top = 95;
    cam.near = 1;
    cam.far = 520;
    scene.add(this.dome, this.sun, this.sun.target, this.hemi, this.fill);
    scene.fog = this.fog;
    const N = 2600;
    const pos = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) { const x = Math.random() * 50; const y = Math.random() * 34; const z = Math.random() * 50; pos.set([x, y, z, x, y + 0.75, z], i * 6); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: uniforms.uTime, uCam: { value: new THREE.Vector3() }, uA: { value: 0 } },
      vertexShader: 'uniform float uTime;uniform vec3 uCam;varying float f;void main(){vec3 p=position;p.y-=uTime*30.;p.x+=uTime*3.;p.xz=mod(p.xz-uCam.xz+25.,50.)-25.;float top=position.y;p.y=mod(p.y-uCam.y+17.,34.)-17.;p+=uCam;f=1.-length(p-uCam)/27.;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader: 'uniform float uA;varying float f;void main(){gl_FragColor=vec4(.78,.88,.93,uA*max(f,0.)*.42);}',
    }));
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    scene.add(this.rain);
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envScene.add(new THREE.Mesh(this.dome.geometry, mat));
  }

  set(w: Weather, now = false): void { this.weather = w; if (now) { Object.assign(this.look, LOOKS[w]); this.envAge = 99; } }

  update(dt: number, hour: number, focus: THREE.Vector3, cam: THREE.Vector3, inside: boolean): void {
    const L = LOOKS[this.weather];
    const k = 1 - Math.exp(-dt * 0.5);
    for (const key of Object.keys(L) as (keyof Look)[]) this.look[key] += (L[key] - this.look[key]) * k;
    const a = ((hour - 6) / 12) * Math.PI;
    const up = Math.sin(a);
    const day = THREE.MathUtils.smoothstep(up, -0.06, 0.32);
    const dusk = Math.max(0, 1 - Math.abs(up - 0.04) / 0.3);
    this.night = Math.max(1 - THREE.MathUtils.smoothstep(up, -0.12, 0.14), this.look.gloom > 0.6 ? 0.55 * this.look.gloom : 0);
    const mix = (key: keyof typeof DAY, out: THREE.Color) => out.copy(NIGHT[key]).lerp(DAY[key], day).lerp(DUSK[key], dusk * 0.85 * (1 - this.look.gloom * 0.7));
    mix('top', this.u.top.value);
    mix('low', this.u.low.value);
    mix('sun', this.u.sunC.value);
    const isNight = up < -0.05;
    const dir = this.u.sunD.value;
    if (isNight) dir.set(-0.45, 0.72, -0.5).normalize();
    else dir.set(Math.cos(a) * 0.92, Math.max(up, 0.03), -0.42).normalize();
    this.u.cloud.value = this.look.cloud;
    this.u.gloom.value = this.look.gloom;
    this.u.night.value = isNight ? 1 : Math.max(0, 1 - day * 3);
    // Lightning
    if (this.look.rain > 0.85) {
      this.strike -= dt;
      if (this.strike < 0) { this.strike = 5 + Math.random() * 11; this.flash = 1; this.onThunder?.(); }
    }
    this.flash = Math.max(0, this.flash - dt * 3.2);
    const fl = this.flash * (Math.sin(this.flash * 40) * 0.5 + 0.5);
    this.u.flash.value = fl * 0.6;

    this.sun.color.copy(this.u.sunC.value);
    const s = inside ? 0 : (isNight ? 0.75 : 0.5 + 3.1 * day) * (1 - this.look.gloom * 0.78);
    this.sun.intensity = s + (inside ? 0 : fl * 4);
    // Snap the shadow frustum to texels so that edges do not crawl.
    const step = 190 / this.sun.shadow.mapSize.x;
    const fx = Math.round(focus.x / step) * step;
    const fz = Math.round(focus.z / step) * step;
    const fy = Math.round(focus.y / 4) * 4;
    this.sun.target.position.set(fx, fy, fz);
    this.sun.position.set(fx + dir.x * 260, fy + dir.y * 260, fz + dir.z * 260);
    if (inside) { this.hemi.color.set(0xffe6c4); this.hemi.groundColor.set(0x8a6a50); this.hemi.intensity = 1.5; this.fill.intensity = 38; this.fill.position.set(focus.x, 2.7, focus.z - 0.5); }
    else { mix('amb', this.hemi.color); mix('gnd', this.hemi.groundColor); this.hemi.intensity = 0.95 + 0.7 * day + fl * 2; this.fill.intensity = this.night * 14; this.fill.position.set(focus.x + 1.5, focus.y + 4, focus.z + 2); }
    this.fog.color.copy(this.u.low.value).multiplyScalar(isNight ? 0.8 : 0.96);
    const grey = (this.fog.color.r + this.fog.color.g + this.fog.color.b) / 3;
    this.fog.color.lerp(new THREE.Color(grey * 0.74, grey * 0.84, grey * 0.9), this.look.gloom * 0.65);
    this.fog.density = inside ? 0 : this.look.fog;
    uniforms.uNight.value = inside ? 0.7 : this.night;
    uniforms.uWet.value += ((this.look.rain > 0.1 ? 1 : 0) - uniforms.uWet.value) * (1 - Math.exp(-dt * 0.25));
    this.rain.visible = !inside && this.look.rain > 0.02;
    const ru = (this.rain.material as THREE.ShaderMaterial).uniforms;
    ru.uCam!.value.copy(cam);
    ru.uA!.value = this.look.rain;
    this.dome.visible = !inside;
    this.scene.background = inside ? new THREE.Color(0x0d1416) : null;
    this.envAge += dt;
    if (this.envAge > 12 && Math.abs(hour - this.envHour) > 0.12 || this.envAge > 60) {
      this.envAge = 0;
      this.envHour = hour;
      const next = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 10);
      this.env?.dispose();
      this.env = next;
      this.scene.environment = next.texture;
    }
    this.scene.environmentIntensity = inside ? 0.25 : 0.45;
  }

  /** Forces the reflection map to refresh, after a jump in time or weather. */
  refresh(): void { this.envAge = 99; this.envHour = -9; }
}
