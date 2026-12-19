'use strict';
/* =====================================================================
   GHOST BOY  -  core: utils, toon materials, outlines, post, input, audio
   ===================================================================== */
var V3 = THREE.Vector3, PI = Math.PI, TAU = Math.PI * 2;
var $ = function (id) { return document.getElementById(id); };
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function rand(a, b) { return a + Math.random() * (b - a); }
function randi(a, b) { return Math.floor(rand(a, b + 1)); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function dist2(ax, az, bx, bz) { var dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; }
function angLerp(a, b, t) { var d = ((b - a + PI) % TAU + TAU) % TAU - PI; return a + d * t; }
function smooth(t) { return t * t * (3 - 2 * t); }
// seeded RNG for repeatable city
var _seed = 4141414;
function srand() { _seed = (_seed * 16807) % 2147483647; return (_seed - 1) / 2147483646; }
function srange(a, b) { return a + srand() * (b - a); }
function spick(arr) { return arr[Math.floor(srand() * arr.length)]; }
function hash2(x, z) { var h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return h - Math.floor(h); }

var IS_TOUCH = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
var IS_MOBILE = IS_TOUCH && Math.min(screen.width, screen.height) < 900;

/* ---------------- renderer ---------------- */
var renderer, scene, camera, clock = new THREE.Clock();
var QUALITY = IS_MOBILE ? 0 : 1; // 0 low, 1 med, 2 high
function initRenderer() {
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  renderer.domElement.id = 'gl';
  document.body.insertBefore(renderer.domElement, document.body.firstChild);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY === 0 ? 1 : 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.LinearEncoding;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.2, 1500);
  scene.fog = new THREE.Fog(0x9fb8d0, 150, 700);
  initPost();
  window.addEventListener('resize', onResize);
}
function onResize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  var pr = renderer.getPixelRatio();
  POST.rt.setSize(Math.floor(window.innerWidth * pr), Math.floor(window.innerHeight * pr));
  POST.mat.uniforms.res.value.set(window.innerWidth * pr, window.innerHeight * pr);
}

/* ---------------- toon materials ---------------- */
var GRAD = (function () {
  var t = new THREE.DataTexture(new Uint8Array([70, 70, 70, 165, 165, 165, 255, 255, 255]), 3, 1, THREE.RGBFormat);
  t.minFilter = THREE.NearestFilter; t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
})();
var _matCache = {};
function toon(color, opt) {
  opt = opt || {};
  var key = color + '|' + (opt.em || 0) + '|' + (opt.ei || 0) + '|' + (opt.op || 1) + '|' + (opt.map ? opt.map.uuid : '') + '|' + (opt.vc ? 1 : 0) + '|' + (opt.side || 0) + '|' + (opt.uniq ? Math.random() : '');
  if (_matCache[key]) return _matCache[key];
  var m = new THREE.MeshToonMaterial({ color: color, gradientMap: GRAD });
  if (opt.em !== undefined) { m.emissive = new THREE.Color(opt.em); m.emissiveIntensity = opt.ei !== undefined ? opt.ei : 1; }
  if (opt.op !== undefined && opt.op < 1) { m.transparent = true; m.opacity = opt.op; m.depthWrite = opt.dw !== undefined ? opt.dw : true; }
  if (opt.map) m.map = opt.map;
  if (opt.vc) m.vertexColors = true;
  if (opt.side) m.side = opt.side;
  if (!opt.uniq) _matCache[key] = m;
  return m;
}
function uniqToon(color, opt) { opt = opt || {}; opt.uniq = true; return toon(color, opt); }
var BASIC = {};
function basic(color, opt) {
  opt = opt || {};
  var key = color + '|' + (opt.op || 1) + '|' + (opt.add ? 1 : 0) + '|' + (opt.dt === false ? 0 : 1);
  if (BASIC[key]) return BASIC[key];
  var m = new THREE.MeshBasicMaterial({ color: color, fog: opt.fog !== false });
  if (opt.op !== undefined && opt.op < 1) { m.transparent = true; m.opacity = opt.op; m.depthWrite = false; }
  if (opt.add) { m.blending = THREE.AdditiveBlending; m.transparent = true; m.depthWrite = false; }
  if (opt.dt === false) { m.depthTest = false; }
  BASIC[key] = m; return m;
}

/* ---------------- outlines (inverted hull) ---------------- */
var OUT_VS = [
  'uniform float thick;',
  '#include <fog_pars_vertex>',
  'void main(){',
  ' vec3 p = position + normal * thick;',
  ' vec4 mvPosition = vec4(p,1.0);',
  ' #ifdef USE_INSTANCING',
  ' mvPosition = instanceMatrix * mvPosition;',
  ' #endif',
  ' mvPosition = modelViewMatrix * mvPosition;',
  ' gl_Position = projectionMatrix * mvPosition;',
  ' #include <fog_vertex>',
  '}'].join('\n');
var OUT_FS = [
  'uniform vec3 color;',
  '#include <fog_pars_fragment>',
  'void main(){ gl_FragColor = vec4(color,1.0);',
  ' #include <fog_fragment>',
  '}'].join('\n');
var _outCache = {};
function outlineMat(t, col) {
  var k = t + '_' + (col || 0);
  if (_outCache[k]) return _outCache[k];
  var m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { thick: { value: t }, color: { value: new THREE.Color(col || 0x000000) } }]),
    vertexShader: OUT_VS, fragmentShader: OUT_FS, side: THREE.BackSide, fog: true
  });
  _outCache[k] = m; return m;
}
// smooth-normal geometry: push along normals
function outline(mesh, t) {
  var o = new THREE.Mesh(mesh.geometry, outlineMat(t || 0.025));
  o.userData.isOutline = true; o.raycast = function () {};
  mesh.add(o); return o;
}
// box-like geometry: scale hull about its bounding-box center
var _scaleOut = null;
function outlineScaled(mesh, t) {
  var g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
  var bb = g.boundingBox, s = new V3(), c = new V3(); bb.getSize(s); bb.getCenter(c);
  if (!_scaleOut) _scaleOut = outlineMat(0);
  var o = new THREE.Mesh(g, _scaleOut);
  o.scale.set(1 + 2 * t / Math.max(s.x, 0.01), 1 + 2 * t / Math.max(s.y, 0.01), 1 + 2 * t / Math.max(s.z, 0.01));
  o.position.set(-c.x * (o.scale.x - 1), -c.y * (o.scale.y - 1), -c.z * (o.scale.z - 1));
  o.userData.isOutline = true; mesh.add(o); return o;
}

/* ---------------- geometry cache & merging ---------------- */
var _geoCache = {};
function geo(key, fn) { if (!_geoCache[key]) _geoCache[key] = fn(); return _geoCache[key]; }
function gBox(w, h, d) { return geo('b' + w + '_' + h + '_' + d, function () { return new THREE.BoxGeometry(w, h, d); }); }
function gSph(r, ws, hs) { ws = ws || 12; hs = hs || 9; return geo('s' + r + '_' + ws + '_' + hs, function () { return new THREE.SphereGeometry(r, ws, hs); }); }
// limb: cylinder whose top sits at y=0 and extends downward
function gLimb(rt, rb, len, seg) { seg = seg || 8; return geo('l' + rt + '_' + rb + '_' + len + '_' + seg, function () { var g = new THREE.CylinderGeometry(rt, rb, len, seg, 1); g.translate(0, -len / 2, 0); return g; }); }
function gCyl(rt, rb, h, seg) { seg = seg || 10; return geo('c' + rt + '_' + rb + '_' + h + '_' + seg, function () { return new THREE.CylinderGeometry(rt, rb, h, seg); }); }
function gCone(r, h, seg) { seg = seg || 8; return geo('k' + r + '_' + h + '_' + seg, function () { return new THREE.ConeGeometry(r, h, seg); }); }
function gTorus(r, t, rs, ts, arc) { arc = arc || TAU; return geo('t' + r + '_' + t + '_' + arc, function () { return new THREE.TorusGeometry(r, t, rs || 6, ts || 16, arc); }); }

// merge a list of {g: geometry, m: Matrix4, c: Color} into one non-indexed BufferGeometry with vertex colors
function mergeParts(parts) {
  var total = 0, i, j;
  var prepared = parts.map(function (p) { var g = p.g.index ? p.g.toNonIndexed() : p.g; total += g.attributes.position.count; return { g: g, m: p.m, c: new THREE.Color(p.c) }; });
  var pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  var off = 0, v = new V3(), nm = new THREE.Matrix3();
  prepared.forEach(function (p) {
    var pa = p.g.attributes.position, na = p.g.attributes.normal;
    nm.getNormalMatrix(p.m);
    for (i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(p.m); pos[(off + i) * 3] = v.x; pos[(off + i) * 3 + 1] = v.y; pos[(off + i) * 3 + 2] = v.z;
      v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); nor[(off + i) * 3] = v.x; nor[(off + i) * 3 + 1] = v.y; nor[(off + i) * 3 + 2] = v.z;
      col[(off + i) * 3] = p.c.r; col[(off + i) * 3 + 1] = p.c.g; col[(off + i) * 3 + 2] = p.c.b;
    }
    off += pa.count;
  });
  var out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingBox(); out.computeBoundingSphere();
  return out;
}
function M4(x, y, z, rx, ry, rz, sx, sy, sz) {
  var m = new THREE.Matrix4(); var q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0));
  m.compose(new V3(x, y, z), q, new V3(sx || 1, sy || sx || 1, sz || sx || 1)); return m;
}

/* ---------------- canvas textures ---------------- */
function canvasTex(w, h, draw, rep) {
  var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d');
  draw(g, w, h);
  var t = new THREE.CanvasTexture(c);
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
function textSpriteTex(txt, opt) {
  opt = opt || {};
  return canvasTex(opt.w || 256, opt.h || 128, function (g, w, h) {
    if (opt.bg) { g.fillStyle = opt.bg; g.fillRect(0, 0, w, h); g.lineWidth = 8; g.strokeStyle = opt.border || '#000'; g.strokeRect(4, 4, w - 8, h - 8); }
    g.font = (opt.font || 'bold 64px Impact, Arial Black, sans-serif'); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = opt.lw || 10; g.strokeStyle = opt.stroke || '#000'; g.strokeText(txt, w / 2, h / 2);
    g.fillStyle = opt.fill || '#ffe14a'; g.fillText(txt, w / 2, h / 2);
  });
}

/* ---------------- post-processing: halftone, posterize, grain, ghost palette ---------------- */
var POST = {};
var POST_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.0,1.0); }';
var POST_FS = [
  'uniform sampler2D tDiffuse; uniform vec2 res; uniform float time, ghost, hollow, echo, inv, speed, glitch, noir, dmg, heal, hdot, night;',
  'varying vec2 vUv;',
  'float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }',
  'void main(){',
  ' vec2 uv = vUv;',
  ' if(glitch > 0.0){ float ln = floor(uv.y*38.0); float n = hash(vec2(ln, floor(time*18.0))); if(n < glitch*0.35) uv.x += (n-0.17)*0.08*glitch; }',
  ' vec3 c = texture2D(tDiffuse, uv).rgb;',
  ' if(glitch > 0.0){ c.r = texture2D(tDiffuse, uv + vec2(0.006*glitch,0.0)).r; c.b = texture2D(tDiffuse, uv - vec2(0.006*glitch,0.0)).b; }',
  ' vec3 pc = floor(c*7.0+0.5)/7.0; c = mix(c, pc, 0.55);',
  ' float lum = dot(c, vec3(0.299,0.587,0.114));',
  ' vec3 gb = vec3(lum*0.78, lum*0.93, lum*1.12) + vec3(0.0,0.02,0.05);',
  ' c = mix(c, gb, ghost*0.72);',
  ' vec3 hv = vec3(1.0) - c; float hl = dot(hv, vec3(0.333)); hv = mix(vec3(hl), hv, 0.25) * vec3(0.72,0.8,0.92);',
  ' c = mix(c, hv, hollow*0.85);',
  ' c = mix(c, vec3(lum*0.25, lum*0.55, lum*0.85), echo*0.65);',
  ' c = mix(c, vec3(lum), noir);',
  ' vec2 p = gl_FragCoord.xy; float a = 0.785; vec2 rp = vec2(cos(a)*p.x - sin(a)*p.y, sin(a)*p.x + cos(a)*p.y);',
  ' vec2 cell = fract(rp/hdot) - 0.5; float d = length(cell);',
  ' float r = sqrt(clamp(1.0-lum,0.0,1.0))*0.62;',
  ' float dm = 1.0 - smoothstep(r-0.08, r, d);',
  ' c = mix(c, c*0.55, dm*0.42);',
  ' float hi = 1.0 - smoothstep(0.08, 0.14, d); c += hi * max(lum-0.75,0.0) * 0.25;',
  ' float gr = hash(p*0.5 + fract(time*0.1)*100.0); c *= 0.94 + gr*0.09;',
  ' c = mix(c, c*vec3(1.03,1.0,0.93), 0.35);',
  ' vec2 q = vUv - 0.5; float len = length(q);',
  ' if(speed > 0.01){ float ang = atan(q.y,q.x); float s = hash(vec2(floor(ang*70.0), floor(time*14.0))); float m = step(0.82, s) * smoothstep(0.22,0.6,len) * speed; c = mix(c, vec3(1.0), m*0.65); }',
  ' c = mix(c, vec3(1.0)-c, inv);',
  ' c = mix(c, vec3(0.75,0.05,0.05), dmg*smoothstep(0.25,0.75,len));',
  ' c = mix(c, vec3(0.4,1.0,0.9), heal*smoothstep(0.3,0.8,len)*0.5);',
  ' c *= 1.0 - smoothstep(0.45, 0.85, len)*0.45;',
  ' gl_FragColor = vec4(c,1.0);',
  '}'].join('\n');
function initPost() {
  var pr = renderer.getPixelRatio();
  POST.rt = new THREE.WebGLRenderTarget(Math.floor(window.innerWidth * pr), Math.floor(window.innerHeight * pr), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat });
  POST.mat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(window.innerWidth * pr, window.innerHeight * pr) }, time: { value: 0 }, ghost: { value: 0 }, hollow: { value: 0 }, echo: { value: 0 }, inv: { value: 0 }, speed: { value: 0 }, glitch: { value: 0 }, noir: { value: 0 }, dmg: { value: 0 }, heal: { value: 0 }, hdot: { value: 5.0 * pr }, night: { value: 0 } },
    vertexShader: POST_VS, fragmentShader: POST_FS, depthTest: false, depthWrite: false
  });
  POST.scene = new THREE.Scene(); POST.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  var q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), POST.mat); q.frustumCulled = false; POST.scene.add(q);
}
function renderFrame(sc, cam) {
  renderer.setRenderTarget(POST.rt); renderer.render(sc, cam);
  POST.mat.uniforms.tDiffuse.value = POST.rt.texture;
  renderer.setRenderTarget(null); renderer.render(POST.scene, POST.cam);
}
// offscreen render (cutscene panels, suit preview, portraits) -> 2D canvas
var _offRT = {}, _offRT2 = {};
function renderToCanvas(sc, cam, cvs, usePost, postOpts) {
  var w = cvs.width, h = cvs.height, k = w + 'x' + h;
  if (!_offRT[k]) { _offRT[k] = new THREE.WebGLRenderTarget(w, h); _offRT2[k] = new THREE.WebGLRenderTarget(w, h); }
  cam.aspect = w / h; cam.updateProjectionMatrix();
  renderer.setRenderTarget(_offRT[k]); renderer.render(sc, cam);
  var src = _offRT[k];
  if (usePost) {
    var u = POST.mat.uniforms, save = {};
    ['ghost', 'hollow', 'echo', 'inv', 'speed', 'glitch', 'noir', 'dmg', 'heal'].forEach(function (n) { save[n] = u[n].value; u[n].value = (postOpts && postOpts[n]) || 0; });
    var sh = u.hdot.value; u.hdot.value = 4.0; var sr = u.res.value.clone(); u.res.value.set(w, h);
    u.tDiffuse.value = _offRT[k].texture; renderer.setRenderTarget(_offRT2[k]); renderer.render(POST.scene, POST.cam);
    for (var n in save) u[n].value = save[n]; u.hdot.value = sh; u.res.value.copy(sr);
    src = _offRT2[k];
  }
  var buf = new Uint8Array(w * h * 4);
  renderer.readRenderTargetPixels(src, 0, 0, w, h, buf);
  renderer.setRenderTarget(null);
  var g = cvs.getContext('2d'), img = g.createImageData(w, h), row = w * 4;
  for (var y = 0; y < h; y++) img.data.set(buf.subarray((h - 1 - y) * row, (h - y) * row), y * row);
  g.putImageData(img, 0, 0);
}

/* ---------------- input: keyboard, mouse, gamepad, touch ---------------- */
var I = { keys: {}, prev: {}, mdx: 0, mdy: 0, mouse: {}, locked: false, pad: null, touch: { mx: 0, my: 0, look: { x: 0, y: 0 }, btn: {} }, invertY: false, sens: 1, lastDevice: 'kb' };
var BIND = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  jump: ['Space'], sprint: ['ShiftLeft', 'ShiftRight'], light: ['KeyJ', 'M0'], heavy: ['KeyK', 'M2'], launcher: ['KeyL'],
  dodge: ['KeyQ'], slide: ['KeyC', 'ControlLeft'], ghost: ['KeyG'], interact: ['KeyE'], lift: ['KeyF'], usepower: ['KeyR'],
  p1: ['Digit1'], p2: ['Digit2'], p3: ['Digit3'], p4: ['Digit4'], p5: ['Digit5'], p6: ['Digit6'], p7: ['Digit7'],
  hollow: ['KeyH'], phone: ['Tab'], pause: ['Escape', 'KeyP'], map: ['KeyM'], suits: ['KeyU'], skills: ['KeyY'], next: ['Enter'],
  blink: ['KeyV', 'M1'], cyclep: ['KeyX'], cyclen: ['KeyZ']
};
// gamepad standard mapping -> actions
var PADBIND = { jump: 0, dodge: 1, light: 2, heavy: 3, ghost: 4, usepower: 5, sprint: 6, blink: 7, phone: 8, pause: 9, p5: 10, launcher: 11, cyclep: 14, cyclen: 15, interact: 12, lift: 13 };
function initInput() {
  window.addEventListener('keydown', function (e) {
    I.keys[e.code] = true; I.lastDevice = 'kb';
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].indexOf(e.code) >= 0 && document.activeElement === document.body) e.preventDefault();
    if (e.code === 'Tab') e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { I.keys[e.code] = false; });
  window.addEventListener('blur', function () { I.keys = {}; I.mouse = {}; });
  var cv = renderer.domElement;
  cv.addEventListener('mousedown', function (e) {
    if (IS_TOUCH && e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
    I.keys['M' + e.button] = true; I.lastDevice = 'kb';
    if (GAME.state === 'play' && !I.locked && !IS_TOUCH && cv.requestPointerLock) cv.requestPointerLock();
  });
  window.addEventListener('mouseup', function (e) { I.keys['M' + e.button] = false; });
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('pointerlockchange', function () { I.locked = document.pointerLockElement === cv; });
  window.addEventListener('mousemove', function (e) { if (I.locked) { I.mdx += e.movementX; I.mdy += e.movementY; } });
  window.addEventListener('wheel', function (e) { I.wheel = (I.wheel || 0) + Math.sign(e.deltaY); });
}
function padState() {
  var pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (var i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected) return pads[i];
  return null;
}
function inputFrame() {
  var p = padState(); I.pad = p;
  I.state = {};
  for (var a in BIND) { var d = false; for (var j = 0; j < BIND[a].length; j++) if (I.keys[BIND[a][j]]) d = true; I.state[a] = d; }
  if (p) {
    for (var b in PADBIND) { var bt = p.buttons[PADBIND[b]]; if (bt && (bt.pressed || bt.value > 0.5)) { I.state[b] = true; I.lastDevice = 'pad'; } }
  }
  for (var t in I.touch.btn) if (I.touch.btn[t]) I.state[t] = true;
}
function down(a) { return !!(I.state && I.state[a]); }
function pressed(a) { return !!(I.state && I.state[a] && !I.prev[a]); }
function inputEnd() { I.prev = {}; for (var a in I.state) I.prev[a] = I.state[a]; I.mdx = 0; I.mdy = 0; I.wheel = 0; }
function moveVec() {
  var x = 0, y = 0;
  if (down('left')) x -= 1; if (down('right')) x += 1; if (down('up')) y += 1; if (down('down')) y -= 1;
  if (I.pad) { var ax = I.pad.axes[0] || 0, ay = I.pad.axes[1] || 0; if (Math.abs(ax) > 0.18 || Math.abs(ay) > 0.18) { x = ax; y = -ay; } }
  if (I.touch.mx || I.touch.my) { x = I.touch.mx; y = I.touch.my; }
  var l = Math.sqrt(x * x + y * y); if (l > 1) { x /= l; y /= l; }
  return { x: x, y: y };
}
function lookDelta() {
  var x = I.mdx * 0.0025 * I.sens, y = I.mdy * 0.0025 * I.sens;
  if (I.pad) { var ax = I.pad.axes[2] || 0, ay = I.pad.axes[3] || 0; if (Math.abs(ax) > 0.15) x += ax * 0.05 * I.sens; if (Math.abs(ay) > 0.15) y += ay * 0.04 * I.sens; }
  x += I.touch.look.x * 0.006; y += I.touch.look.y * 0.006; I.touch.look.x = 0; I.touch.look.y = 0;
  if (I.invertY) y = -y;
  return { x: x, y: y };
}
function buildTouch() {
  var t = $('touch'); t.classList.remove('hide');
  t.innerHTML = '<div class="stick" id="tstick"><div class="knob" id="tknob"></div></div>';
  var btns = [
    ['jump', 'JUMP', 20, 24, 0], ['light', 'HIT', 92, 60, 0], ['heavy', 'HEAVY', 160, 20, 0], ['dodge', 'DODGE', 30, 100, 0],
    ['blink', 'STEP', 100, 136, 0], ['usepower', 'POWER', 168, 96, 0], ['ghost', 'GHOST', 20, 180, 1], ['cyclen', '&#9654;PWR', 76, 200, 1],
    ['sprint', 'RUN', 236, 30, 1], ['interact', 'USE', 236, 84, 1], ['lift', 'LIFT', 236, 138, 1], ['slide', 'DIVE', 130, 196, 1], ['phone', 'PHONE', 236, 192, 1], ['pause', 'II', 300, 30, 1]
  ];
  btns.forEach(function (b) {
    var e = document.createElement('div'); e.className = 'tb' + (b[4] ? ' small' : ''); e.innerHTML = b[1];
    e.style.right = b[2] + 'px'; e.style.bottom = b[3] + 'px';
    if (b[0] === 'pause') { e.style.right = 'auto'; e.style.left = '50%'; e.style.top = '8px'; e.style.bottom = 'auto'; }
    e.addEventListener('touchstart', function (ev) { ev.preventDefault(); I.touch.btn[b[0]] = true; e.classList.add('on'); AUDIO.resume(); }, { passive: false });
    var up = function (ev) { ev.preventDefault(); I.touch.btn[b[0]] = false; e.classList.remove('on'); };
    e.addEventListener('touchend', up, { passive: false }); e.addEventListener('touchcancel', up, { passive: false });
    t.appendChild(e);
  });
  var stick = $('tstick'), knob = $('tknob'), sid = null, sx = 0, sy = 0;
  stick.addEventListener('touchstart', function (e) { e.preventDefault(); var tt = e.changedTouches[0]; sid = tt.identifier; var r = stick.getBoundingClientRect(); sx = r.left + r.width / 2; sy = r.top + r.height / 2; }, { passive: false });
  stick.addEventListener('touchmove', function (e) {
    e.preventDefault();
    for (var i = 0; i < e.changedTouches.length; i++) { var tt = e.changedTouches[i]; if (tt.identifier !== sid) continue; var dx = tt.clientX - sx, dy = tt.clientY - sy, l = Math.sqrt(dx * dx + dy * dy), m = 55; if (l > m) { dx *= m / l; dy *= m / l; } knob.style.left = (40 + dx) + 'px'; knob.style.top = (40 + dy) + 'px'; I.touch.mx = dx / m; I.touch.my = -dy / m; I.touch.btn.sprint = l > 52 ? true : I.touch.btn.sprint; }
  }, { passive: false });
  var send = function (e) { e.preventDefault(); sid = null; knob.style.left = '40px'; knob.style.top = '40px'; I.touch.mx = 0; I.touch.my = 0; };
  stick.addEventListener('touchend', send, { passive: false }); stick.addEventListener('touchcancel', send, { passive: false });
  // camera look: drag anywhere on canvas
  var lid = null, lx = 0, ly = 0, cv = renderer.domElement;
  cv.addEventListener('touchstart', function (e) { var tt = e.changedTouches[0]; lid = tt.identifier; lx = tt.clientX; ly = tt.clientY; AUDIO.resume(); }, { passive: true });
  cv.addEventListener('touchmove', function (e) { for (var i = 0; i < e.changedTouches.length; i++) { var tt = e.changedTouches[i]; if (tt.identifier === lid) { I.touch.look.x += tt.clientX - lx; I.touch.look.y += tt.clientY - ly; lx = tt.clientX; ly = tt.clientY; } } }, { passive: true });
  cv.addEventListener('touchend', function () { lid = null; }, { passive: true });
}

/* ---------------- audio: procedural music + sfx ---------------- */
var AUDIO = {
  ctx: null, master: null, music: null, sfx: null, verb: null, on: false, mode: 'free', step: 0, nextT: 0, vol: { master: 0.8, music: 0.55, sfx: 0.9 },
  init: function () {
    if (this.ctx) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext; this.ctx = new AC();
    } catch (e) { return; }
    var c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.vol.master; this.master.connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = this.vol.music; this.music.connect(this.master);
    this.sfx = c.createGain(); this.sfx.gain.value = this.vol.sfx; this.sfx.connect(this.master);
    // reverb
    var len = c.sampleRate * 2.2, ir = c.createBuffer(2, len, c.sampleRate);
    for (var ch = 0; ch < 2; ch++) { var d = ir.getChannelData(ch); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    this.verb = c.createConvolver(); this.verb.buffer = ir; var vg = c.createGain(); vg.gain.value = 0.35; this.verb.connect(vg); vg.connect(this.master);
    // noise buffer
    var nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; this.noise = nb;
    // brown noise for ambience
    var bb = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), bd = bb.getChannelData(0), last = 0; for (i = 0; i < bd.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = last * 3.5; } this.brown = bb;
    this.amb = {};
    this.amb.traffic = this.loopNoise(this.brown, 'lowpass', 300, 0);
    this.amb.crowd = this.loopNoise(this.noise, 'bandpass', 900, 0);
    this.amb.rain = this.loopNoise(this.noise, 'highpass', 2500, 0);
    this.amb.wind = this.loopNoise(this.brown, 'bandpass', 500, 0);
    this.on = true; this.nextT = c.currentTime + 0.1;
  },
  resume: function () { if (!this.ctx) this.init(); if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  loopNoise: function (buf, type, f, g) {
    var c = this.ctx, s = c.createBufferSource(); s.buffer = buf; s.loop = true;
    var fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; var gn = c.createGain(); gn.gain.value = g;
    s.connect(fl); fl.connect(gn); gn.connect(this.sfx); s.start(); return { g: gn, f: fl };
  },
  setAmb: function (name, v) { if (!this.on) return; var a = this.amb[name]; if (a) a.g.gain.setTargetAtTime(v, this.ctx.currentTime, 0.3); },
  env: function (g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); },
  tone: function (type, f, t, dur, vol, dest, f2) {
    var c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    this.env(g, t, 0.005, vol, dur); o.connect(g); g.connect(dest || this.sfx); o.start(t); o.stop(t + dur + 0.05); return o;
  },
  nz: function (t, dur, vol, type, f, q, dest, f2) {
    var c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; var fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q || 1;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    var g = c.createGain(); this.env(g, t, 0.003, vol, dur); s.connect(fl); fl.connect(g); g.connect(dest || this.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  mtof: function (m) { return 440 * Math.pow(2, (m - 69) / 12); },
  // ---- music ----
  CHORDS: [[57, 60, 64, 67], [50, 53, 57, 60, 64], [53, 57, 60, 64], [52, 56, 59, 62]],
  BASS: [[45, 0, 0, 45, 0, 0, 48, 0, 45, 0, 0, 0, 43, 0, 44, 0], [38, 0, 0, 38, 0, 0, 41, 0, 38, 0, 0, 45, 0, 0, 43, 0], [41, 0, 0, 41, 0, 0, 45, 0, 41, 0, 48, 0, 0, 0, 40, 0], [40, 0, 0, 40, 0, 0, 44, 0, 40, 0, 47, 0, 0, 44, 0, 0]],
  musicTick: function () {
    if (!this.on || this.ctx.state !== 'running') return;
    var c = this.ctx, mode = this.mode;
    var bpm = mode === 'combat' ? 102 : mode === 'boss' ? 112 : mode === 'hollow' ? 64 : mode === 'title' ? 80 : 88;
    var sd = 60 / bpm / 4;
    if (this.nextT < c.currentTime - 0.5) this.nextT = c.currentTime + 0.05;
    while (this.nextT < c.currentTime + 0.18) {
      this.playStep(this.step, this.nextT, sd, mode);
      var swing = (this.step % 2 === 0) ? sd * 1.12 : sd * 0.88;
      this.nextT += mode === 'hollow' ? sd : swing; this.step = (this.step + 1) % 64;
    }
  },
  playStep: function (s, t, sd, mode) {
    var st = s % 16, bar = Math.floor(s / 16) % 4, m = this.music;
    if (mode === 'hollow') {
      if (st === 0) { var ch = this.CHORDS[bar]; for (var i = 0; i < ch.length; i++) this.pad(this.mtof(ch[i] - 12 + (i === 0 ? 0 : 0.1)), t, sd * 16, 0.05); }
      if (Math.random() < 0.18) this.bell(this.mtof(pick([69, 72, 76, 79, 81, 84])), t, 0.04);
      if (st === 0 && bar % 2 === 0) this.nz(t, sd * 12, 0.04, 'bandpass', 400, 4, this.verb, 1200);
      return;
    }
    var combat = mode === 'combat' || mode === 'boss';
    var kickPat = combat ? [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0] : [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0];
    if (kickPat[st]) this.kick(t, combat ? 0.9 : 0.8);
    if (st === 4 || st === 12) this.snare(t, 0.5);
    if (combat && st === 15 && bar === 3) this.snare(t, 0.3);
    var hatOn = combat ? true : (st % 2 === 0);
    if (hatOn) this.nz(t, 0.03, (st % 4 === 2 ? 0.12 : 0.07) * (combat ? 1 : 0.9), 'highpass', 8000, 1, m);
    if (!combat && st === 14 && bar % 2) this.nz(t, 0.12, 0.08, 'highpass', 6000, 1, m);
    var bn = this.BASS[bar][st]; if (bn) this.bass(this.mtof(bn - (combat ? 0 : 0)), t, sd * 2.5, 0.22);
    if (st === 0 || (st === 10 && !combat)) { var cc = this.CHORDS[bar]; for (var j = 0; j < cc.length; j++) this.keys(this.mtof(cc[j]), t + j * 0.012, sd * (st === 0 ? 7 : 4), 0.04); }
    if (combat && (st === 0 || st === 8) && bar % 2 === 1) this.tone('sawtooth', this.mtof(this.CHORDS[bar][0] + 12), t, 0.15, 0.05, m);
    if (mode === 'boss' && st % 4 === 0) this.tone('square', this.mtof(this.CHORDS[bar][1] - 12), t, 0.08, 0.04, m);
    if (Math.random() < 0.08) this.nz(t, 0.01, 0.03, 'highpass', 3000, 1, m); // vinyl crackle
  },
  kick: function (t, v) { var c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14); this.env(g, t, 0.003, v, 0.3); o.connect(g); g.connect(this.music); o.start(t); o.stop(t + 0.4); },
  snare: function (t, v) { this.nz(t, 0.16, v * 0.6, 'bandpass', 1900, 0.8, this.music); this.tone('triangle', 190, t, 0.08, v * 0.3, this.music, 140); this.nz(t, 0.2, v * 0.12, 'bandpass', 1900, 0.8, this.verb); },
  bass: function (f, t, d, v) { var c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain(); o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f / 2; fl.type = 'lowpass'; fl.frequency.value = 420; this.env(g, t, 0.01, v, d); o.connect(fl); o2.connect(fl); fl.connect(g); g.connect(this.music); o.start(t); o2.start(t); o.stop(t + d + 0.1); o2.stop(t + d + 0.1); },
  keys: function (f, t, d, v) { var c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain(); o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f * 2.001; fl.type = 'lowpass'; fl.frequency.value = 1600; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(fl); o2.connect(fl); fl.connect(g); g.connect(this.music); g.connect(this.verb); o.start(t); o2.start(t); o.stop(t + d + 0.1); o2.stop(t + d + 0.1); },
  pad: function (f, t, d, v) { var c = this.ctx, g = c.createGain(), fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(300, t); fl.frequency.linearRampToValueAtTime(900, t + d / 2); fl.frequency.linearRampToValueAtTime(300, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + d * 0.4); g.gain.linearRampToValueAtTime(0.0001, t + d); for (var i = 0; i < 3; i++) { var o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * (1 + (i - 1) * 0.006); o.connect(fl); o.start(t); o.stop(t + d + 0.1); } fl.connect(g); g.connect(this.music); g.connect(this.verb); },
  bell: function (f, t, v) { this.tone('sine', f, t, 1.6, v, this.verb); this.tone('sine', f * 2.76, t, 0.6, v * 0.4, this.verb); },
  // ---- sfx ----
  play: function (name, vol) {
    if (!this.on || this.ctx.state !== 'running') return;
    var t = this.ctx.currentTime, v = vol === undefined ? 1 : vol;
    switch (name) {
      case 'punch': this.nz(t, 0.08, 0.5 * v, 'lowpass', 1800, 1); this.tone('sine', 140, t, 0.1, 0.5 * v, null, 60); break;
      case 'heavy': this.nz(t, 0.18, 0.7 * v, 'lowpass', 1200, 1); this.tone('sine', 110, t, 0.25, 0.8 * v, null, 40); this.nz(t, 0.3, 0.2 * v, 'lowpass', 800, 1, this.verb); break;
      case 'whiff': this.nz(t, 0.12, 0.15 * v, 'bandpass', 1500, 2, null, 500); break;
      case 'freeze': this.nz(t, 0.5, 0.35 * v, 'highpass', 3000, 2, null, 9000); this.bell(1760, t, 0.08 * v); this.bell(2349, t + 0.05, 0.06 * v); break;
      case 'crack': for (var i = 0; i < 6; i++) this.nz(t + i * 0.03 + Math.random() * 0.02, 0.03, 0.35 * v, 'highpass', 2500 + Math.random() * 3000, 3); break;
      case 'shatter': for (i = 0; i < 10; i++) this.nz(t + i * 0.02, 0.06, 0.3 * v, 'highpass', 4000 + Math.random() * 4000, 4); this.bell(2637, t, 0.06); break;
      case 'phase': this.nz(t, 0.45, 0.3 * v, 'bandpass', 300, 3, null, 3000); this.nz(t, 0.5, 0.15 * v, 'bandpass', 600, 3, this.verb, 2400); break;
      case 'vwoop': this.tone('sine', 900, t, 0.25, 0.3 * v, null, 120); this.tone('triangle', 300, t + 0.05, 0.3, 0.2 * v, this.verb, 1400); break;
      case 'transform': this.nz(t, 0.7, 0.3 * v, 'highpass', 1000, 1, this.verb, 8000); this.tone('sine', 220, t, 0.7, 0.3 * v, this.verb, 880); this.play('crack', 0.5); break;
      case 'unform': this.tone('sine', 660, t, 0.4, 0.2 * v, this.verb, 220); break;
      case 'slam': this.tone('sine', 80, t, 0.6, 1 * v, null, 30); this.nz(t, 0.6, 0.6 * v, 'lowpass', 600, 1, null, 100); this.nz(t, 0.8, 0.3 * v, 'lowpass', 900, 1, this.verb); break;
      case 'cheer': for (i = 0; i < 4; i++) this.nz(t + i * 0.08, 1.2, 0.12 * v, 'bandpass', 900 + i * 300, 2); break;
      case 'scream': this.tone('sawtooth', 700, t, 0.6, 0.06 * v, null, 1100); break;
      case 'gun': this.nz(t, 0.12, 0.6 * v, 'lowpass', 3000, 1); this.tone('square', 200, t, 0.05, 0.2 * v, null, 50); break;
      case 'hurt': this.tone('square', 300, t, 0.15, 0.15 * v, null, 120); this.nz(t, 0.1, 0.3 * v, 'lowpass', 1200, 1); break;
      case 'coin': this.tone('square', 988, t, 0.08, 0.12 * v); this.tone('square', 1319, t + 0.08, 0.2, 0.12 * v); break;
      case 'level': [523, 659, 784, 1047].forEach(function (f, k) { AUDIO.tone('square', f, t + k * 0.1, 0.25, 0.1 * v); }); break;
      case 'ui': this.tone('square', 660, t, 0.05, 0.08 * v); break;
      case 'bell': this.bell(220, t, 0.5 * v); this.bell(330, t, 0.3 * v); this.tone('sine', 110, t, 1.5, 0.4 * v, this.verb); break;
      case 'zap': this.tone('sawtooth', 1200, t, 0.2, 0.15 * v, null, 200); this.nz(t, 0.2, 0.3 * v, 'highpass', 5000, 1); break;
      case 'splash': this.nz(t, 0.5, 0.4 * v, 'lowpass', 2000, 1, null, 300); break;
      case 'ring': for (i = 0; i < 4; i++) { this.tone('sine', 1320, t + i * 0.12, 0.08, 0.1 * v); this.tone('sine', 1760, t + i * 0.12 + 0.04, 0.06, 0.08 * v); } break;
      case 'car': this.tone('sawtooth', 60, t, 0.6, 0.1 * v, null, 90); break;
      case 'horn': this.tone('square', 392, t, 0.35, 0.08 * v); this.tone('square', 494, t, 0.35, 0.06 * v); break;
      case 'chain': for (i = 0; i < 5; i++) this.tone('square', 1800 + Math.random() * 800, t + i * 0.04, 0.03, 0.06 * v); break;
      case 'whistle': this.tone('sine', 1400, t, 0.5, 0.15 * v, null, 1500); this.tone('sine', 1180, t + 0.5, 0.6, 0.15 * v); break;
      case 'lift': this.tone('sawtooth', 70, t, 0.5, 0.2 * v, null, 140); this.nz(t, 0.4, 0.2 * v, 'lowpass', 400, 1); break;
      case 'click': this.nz(t, 0.02, 0.3 * v, 'highpass', 4000, 1); break;
      case 'shutter': this.nz(t, 0.05, 0.4 * v, 'highpass', 3000, 1); this.nz(t + 0.08, 0.05, 0.3 * v, 'highpass', 2000, 1); break;
    }
  },
  siren: function (on) {
    if (!this.on) return;
    if (on && !this.sirenNode) {
      var c = this.ctx, o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = 700; lfo.frequency.value = 0.6; lg.gain.value = 250; lfo.connect(lg); lg.connect(o.frequency);
      var fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 1500; g.gain.value = 0.0; o.connect(fl); fl.connect(g); g.connect(this.sfx); o.start(); lfo.start();
      this.sirenNode = { o: o, l: lfo, g: g };
    }
    if (this.sirenNode) this.sirenNode.g.gain.setTargetAtTime(on ? 0.025 : 0, this.ctx.currentTime, 0.5);
  },
  setVol: function () { if (!this.on) return; this.master.gain.value = this.vol.master; this.music.gain.value = this.vol.music; this.sfx.gain.value = this.vol.sfx; }
};

/* ---------------- particles (single Points cloud) ---------------- */
var PART = { N: IS_MOBILE ? 900 : 1800 };
function initParticles() {
  var N = PART.N;
  PART.pos = new Float32Array(N * 3); PART.col = new Float32Array(N * 3); PART.size = new Float32Array(N);
  PART.vel = new Float32Array(N * 3); PART.life = new Float32Array(N); PART.max = new Float32Array(N); PART.grav = new Float32Array(N); PART.s0 = new Float32Array(N);
  var g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(PART.pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(PART.col, 3));
  g.setAttribute('size', new THREE.BufferAttribute(PART.size, 1));
  var m = new THREE.ShaderMaterial({
    uniforms: { scale: { value: window.innerHeight / 2 } },
    vertexShader: 'attribute float size; attribute vec3 color; varying vec3 vC; uniform float scale; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / max(-mv.z, 0.1); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float l = length(d); if(l > 0.5) discard; float e = smoothstep(0.5, 0.38, l); gl_FragColor = vec4(mix(vec3(0.0), vC, smoothstep(0.5,0.42,l)), e); }',
    transparent: true, depthWrite: false
  });
  PART.mesh = new THREE.Points(g, m); PART.mesh.frustumCulled = false; scene.add(PART.mesh);
  for (var i = 0; i < N; i++) { PART.pos[i * 3 + 1] = -9999; }
  PART.idx = 0;
}
function emit(x, y, z, n, opt) {
  opt = opt || {};
  var col = new THREE.Color(opt.color !== undefined ? opt.color : 0xffffff), sp = opt.speed !== undefined ? opt.speed : 4, life = opt.life || 0.8, size = opt.size || 0.25;
  for (var k = 0; k < n; k++) {
    var i = PART.idx; PART.idx = (PART.idx + 1) % PART.N;
    PART.pos[i * 3] = x + (opt.spread ? rand(-opt.spread, opt.spread) : 0); PART.pos[i * 3 + 1] = y + (opt.spreadY ? rand(-opt.spreadY, opt.spreadY) : 0); PART.pos[i * 3 + 2] = z + (opt.spread ? rand(-opt.spread, opt.spread) : 0);
    var a = Math.random() * TAU, b = (opt.up !== undefined ? opt.up : 0.5) + Math.random() * 0.5;
    var vx = Math.cos(a) * sp * Math.random(), vz = Math.sin(a) * sp * Math.random(), vy = b * sp;
    if (opt.dir) { vx = opt.dir.x * sp + rand(-1, 1) * (opt.jit || 1); vy = opt.dir.y * sp + rand(-1, 1) * (opt.jit || 1); vz = opt.dir.z * sp + rand(-1, 1) * (opt.jit || 1); }
    PART.vel[i * 3] = vx; PART.vel[i * 3 + 1] = vy; PART.vel[i * 3 + 2] = vz;
    var c = opt.colors ? new THREE.Color(pick(opt.colors)) : col;
    PART.col[i * 3] = c.r; PART.col[i * 3 + 1] = c.g; PART.col[i * 3 + 2] = c.b;
    PART.life[i] = life * (0.6 + Math.random() * 0.6); PART.max[i] = PART.life[i]; PART.grav[i] = opt.grav !== undefined ? opt.grav : 9; PART.s0[i] = size * (0.6 + Math.random() * 0.8); PART.size[i] = PART.s0[i];
  }
}
function updateParticles(dt) {
  var N = PART.N, p = PART.pos, v = PART.vel;
  for (var i = 0; i < N; i++) {
    if (PART.life[i] <= 0) continue;
    PART.life[i] -= dt;
    if (PART.life[i] <= 0) { p[i * 3 + 1] = -9999; PART.size[i] = 0; continue; }
    v[i * 3 + 1] -= PART.grav[i] * dt;
    p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
    PART.size[i] = PART.s0[i] * Math.min(1, PART.life[i] / PART.max[i] * 2);
  }
  PART.mesh.geometry.attributes.position.needsUpdate = true; PART.mesh.geometry.attributes.size.needsUpdate = true; PART.mesh.geometry.attributes.color.needsUpdate = true;
  PART.mesh.material.uniforms.scale.value = window.innerHeight / 2 / Math.tan(camera.fov * PI / 360) * 0.5;
}

/* ---------------- comic SFX words in 3D ---------------- */
var SFXW = { list: [], tex: {} };
var SFX_COL = { 'KRAK!': ['#ffe14a', '#c0202a'], 'WHUMP!': ['#ff9a3a', '#000'], 'FSSSH!': ['#9ffff4', '#126'], 'SHHHK!': ['#e8ffff', '#2a8fd0'], 'VWOOP!': ['#b98cff', '#2a0a5a'], 'THOOM!': ['#ff5a3a', '#000'], 'POW!': ['#ffe14a', '#c0202a'], 'BAM!': ['#ff6ad5', '#000'], 'SMASH!': ['#ffe14a', '#000'], 'CRASH!': ['#ff9a3a', '#000'], 'BLAM!': ['#fff', '#c0202a'], 'ZZZAP!': ['#fffd8a', '#3a2aa0'], 'GONG!': ['#d9a54a', '#3a2000'], 'SPLOOSH!': ['#5ac8ff', '#003'], 'CRUNCH!': ['#c9874a', '#000'], 'K.O.!': ['#ffe14a', '#c0202a'], 'WHAM!': ['#5ff2e0', '#000'], 'COUNTER!': ['#5ff2e0', '#000'], 'CHOO!': ['#ffb03a', '#000'], 'RIIING!': ['#ffe14a', '#000'], 'SNAP!': ['#fff', '#000'], 'TSSST!': ['#eef', '#000'] };
function sfxTex(word) {
  if (SFXW.tex[word]) return SFXW.tex[word];
  var cols = SFX_COL[word] || ['#ffe14a', '#000'];
  var t = canvasTex(320, 160, function (g, w, h) {
    // burst
    g.save(); g.translate(w / 2, h / 2); g.beginPath();
    for (var i = 0; i < 28; i++) { var a = i / 28 * TAU, r = (i % 2 ? 0.62 : 1) ; g.lineTo(Math.cos(a) * r * w * 0.48, Math.sin(a) * r * h * 0.46); }
    g.closePath(); g.fillStyle = cols[1] === '#000' ? '#fff' : cols[1]; g.globalAlpha = 0.9; g.fill(); g.globalAlpha = 1; g.lineWidth = 5; g.strokeStyle = '#000'; g.stroke(); g.restore();
    g.font = 'bold 66px Impact, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(w / 2, h / 2); g.rotate(-0.12);
    g.lineWidth = 12; g.strokeStyle = '#000'; g.strokeText(word, 4, 5); g.fillStyle = '#000'; g.fillText(word, 4, 5);
    g.lineWidth = 9; g.strokeText(word, 0, 0); g.fillStyle = cols[0]; g.fillText(word, 0, 0); g.restore();
  });
  SFXW.tex[word] = t; return t;
}
function sfxWord(word, pos, scale) {
  var m = new THREE.SpriteMaterial({ map: sfxTex(word), transparent: true, depthTest: false, fog: false });
  var s = new THREE.Sprite(m); s.position.copy(pos); s.position.y += 1.2; s.renderOrder = 999;
  var sc = scale || 1; s.userData = { t: 0, sc: sc, vy: 1.5, rot: rand(-0.3, 0.3) }; m.rotation = s.userData.rot;
  scene.add(s); SFXW.list.push(s);
  if (SFXW.list.length > 14) { var o = SFXW.list.shift(); scene.remove(o); o.material.dispose(); }
}
function updateSfxWords(dt) {
  for (var i = SFXW.list.length - 1; i >= 0; i--) {
    var s = SFXW.list[i], u = s.userData; u.t += dt;
    var k = u.t < 0.12 ? u.t / 0.12 * 1.3 : u.t < 0.22 ? lerp(1.3, 1, (u.t - 0.12) / 0.1) : 1;
    var d = camera.position.distanceTo(s.position); var base = clamp(d * 0.12, 1.2, 5) * u.sc;
    s.scale.set(base * 2 * k, base * k, 1); s.position.y += u.vy * dt;
    if (u.t > 0.8) s.material.opacity = Math.max(0, 1 - (u.t - 0.8) / 0.4);
    if (u.t > 1.2) { scene.remove(s); s.material.dispose(); SFXW.list.splice(i, 1); }
  }
}

/* ---------------- floating speech bubbles in world (DOM) ---------------- */
var WBUB = [];
function worldBubble(obj, text, dur, kind) {
  var e = document.createElement('div'); e.className = 'bub bubbletxt' + (kind ? ' ' + kind : ''); e.style.position = 'fixed'; e.style.zIndex = 12; e.style.pointerEvents = 'none'; e.style.fontSize = '13px'; e.style.maxWidth = '220px'; e.style.padding = '6px 10px';
  e.textContent = text; document.body.appendChild(e);
  WBUB.push({ e: e, obj: obj, t: dur || 2.5, h: (obj.userData && obj.userData.bubH) || 2.2 });
  if (WBUB.length > 8) { var o = WBUB.shift(); o.e.remove(); }
}
var _bv = new V3();
function updateBubbles(dt) {
  for (var i = WBUB.length - 1; i >= 0; i--) {
    var b = WBUB[i]; b.t -= dt;
    if (b.t <= 0 || !b.obj.parent) { b.e.remove(); WBUB.splice(i, 1); continue; }
    b.obj.getWorldPosition(_bv); _bv.y += b.h; _bv.project(camera);
    var vis = _bv.z < 1 && Math.abs(_bv.x) < 1.2 && Math.abs(_bv.y) < 1.2 && camera.position.distanceTo(b.obj.getWorldPosition(new V3())) < 60;
    b.e.style.display = vis ? 'block' : 'none';
    b.e.style.left = ((_bv.x * 0.5 + 0.5) * window.innerWidth) + 'px'; b.e.style.top = ((-_bv.y * 0.5 + 0.5) * window.innerHeight) + 'px';
    b.e.style.transform = 'translate(-50%,-100%)';
  }
}
function clearBubbles() { WBUB.forEach(function (b) { b.e.remove(); }); WBUB.length = 0; }

/* ---------------- UI helpers ---------------- */
function toast(html, cls, dur) {
  var e = document.createElement('div'); e.className = 'toast' + (cls ? ' ' + cls : ''); e.innerHTML = html;
  $('toasts').appendChild(e);
  setTimeout(function () { e.style.transition = 'opacity .4s'; e.style.opacity = 0; setTimeout(function () { e.remove(); }, 450); }, dur || 3500);
  while ($('toasts').children.length > 5) $('toasts').firstChild.remove();
}
function flashScreen() { var f = $('flash'); f.style.transition = 'none'; f.style.opacity = 0.9; setTimeout(function () { f.style.transition = 'opacity .5s'; f.style.opacity = 0; }, 30); }
