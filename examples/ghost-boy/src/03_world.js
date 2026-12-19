/* =====================================================================
   WORLD: stylized Philadelphia generator, collision, traffic, El train,
          props, day/night, weather, the Hollow
   ===================================================================== */
var WORLD = { minX: -750, maxX: 750, minZ: -850, maxZ: 850, B: 60, R: 14 };
var XROADS = [], ZROADS = [];
for (var _x = -540; _x <= 600; _x += 60) XROADS.push(_x);
for (var _z = -780; _z <= 780; _z += 60) ZROADS.push(_z);
var BLOCKED = []; // rects with no roads/traffic
var LM = {}; // landmark positions
var DISTRICTS = {
  south: { name: 'POINT BREEZE / SOUTH PHILLY', col: '#c0503a' }, north: { name: 'NORTH PHILLY', col: '#d0a020' }, center: { name: 'CENTER CITY', col: '#3a8ad0' },
  oldcity: { name: 'OLD CITY', col: '#a0603a' }, museum: { name: 'ART MUSEUM & RIVERSIDE', col: '#5aa050' }, prison: { name: 'OLD PRISON DISTRICT', col: '#6a6a5a' },
  stadium: { name: 'STADIUM DISTRICT', col: '#2a8a6a' }, schuylkill: { name: 'SCHUYLKILL RIVERFRONT', col: '#2a6a9a' }, delaware: { name: 'DELAWARE RIVERFRONT', col: '#2a5a8a' }
};
function districtAt(x, z) {
  if (x < -600) return 'schuylkill'; if (x > 615) return 'delaware';
  if (z < -420) { if (x < -360) return 'museum'; if (x > 300) return 'prison'; return 'north'; }
  if (z < 60) { if (x > 240) return 'oldcity'; return 'center'; }
  if (x > 120) return 'stadium'; return 'south';
}
function inRiver(x, z) { return (x > -690 && x < -605) || (x > 625 && x < 760); }
function blocked(x, z) { for (var i = 0; i < BLOCKED.length; i++) { var b = BLOCKED[i]; if (x > b[0] && x < b[1] && z > b[2] && z < b[3]) return true; } return false; }

/* ---------------- collision ---------------- */
var COL = { boxes: [], grid: {}, cell: 32, stage: [] };
function colKey(ix, iz) { return (ix + 200) * 1000 + (iz + 200); }
function addCol(x0, x1, z0, z1, y0, y1, kind, ref) {
  var b = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0: y0, y1: y1, kind: kind || 'bldg', ref: ref, id: COL.boxes.length };
  COL.boxes.push(b);
  var c = COL.cell;
  for (var ix = Math.floor(b.x0 / c); ix <= Math.floor(b.x1 / c); ix++) for (var iz = Math.floor(b.z0 / c); iz <= Math.floor(b.z1 / c); iz++) { var k = colKey(ix, iz); (COL.grid[k] || (COL.grid[k] = [])).push(b); }
  return b;
}
function addStageCol(x0, x1, z0, z1, y0, y1, kind) { var b = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0: y0, y1: y1, kind: kind || 'stage' }; COL.stage.push(b); return b; }
var _qr = [];
function queryCols(x, z, r) {
  _qr.length = 0; var c = COL.cell, seen = queryCols.seen || (queryCols.seen = {}); queryCols.stamp = (queryCols.stamp || 0) + 1; var st = queryCols.stamp;
  for (var ix = Math.floor((x - r) / c); ix <= Math.floor((x + r) / c); ix++) for (var iz = Math.floor((z - r) / c); iz <= Math.floor((z + r) / c); iz++) {
    var l = COL.grid[colKey(ix, iz)]; if (!l) continue;
    for (var i = 0; i < l.length; i++) { var b = l[i]; if (b.dead || seen[b.id] === st) continue; seen[b.id] = st; if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) _qr.push(b); }
  }
  for (i = 0; i < COL.stage.length; i++) { b = COL.stage[i]; if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) _qr.push(b); }
  return _qr;
}
// highest walkable surface at (x,z) not above y+step
function groundAt(x, z, y, step) {
  var g = 0, s = step === undefined ? 0.8 : step, l = queryCols(x, z, 0.01);
  for (var i = 0; i < l.length; i++) { var b = l[i]; if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 <= y + s && b.y1 > g) g = b.y1; }
  if (WATER.ice && inRiver(x, z)) g = Math.max(g, 0.25);
  return g;
}
function roofAt(x, z) { var g = 0, l = queryCols(x, z, 0.01); for (var i = 0; i < l.length; i++) { var b = l[i]; if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 > g) g = b.y1; } return g; }
// push a vertical cylinder out of boxes; returns {hit, nx, nz, box}
function collideCyl(p, r, h, ignoreKinds) {
  var res = { hit: false, nx: 0, nz: 0, box: null }, l = queryCols(p.x, p.z, r);
  for (var i = 0; i < l.length; i++) {
    var b = l[i]; if (ignoreKinds && ignoreKinds[b.kind]) continue;
    if (p.y >= b.y1 - 0.05 || p.y + h <= b.y0) continue;
    var cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-6) { var d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; res.nx = dx / d; res.nz = dz / d; }
    else { // inside: push along min axis
      var px0 = p.x - b.x0, px1 = b.x1 - p.x, pz0 = p.z - b.z0, pz1 = b.z1 - p.z, m = Math.min(px0, px1, pz0, pz1);
      if (m === px0) { p.x = b.x0 - r; res.nx = -1; res.nz = 0; } else if (m === px1) { p.x = b.x1 + r; res.nx = 1; res.nz = 0; } else if (m === pz0) { p.z = b.z0 - r; res.nx = 0; res.nz = -1; } else { p.z = b.z1 + r; res.nx = 0; res.nz = 1; }
    }
    res.hit = true; res.box = b;
  }
  return res;
}
function insideSolid(x, y, z) { var l = queryCols(x, z, 0.01); for (var i = 0; i < l.length; i++) { var b = l[i]; if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y > b.y0 && y < b.y1 - 0.1) return b; } return null; }
// line of sight test (coarse), used for AI and camera
function losBlocked(ax, ay, az, bx, by, bz) {
  var dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.sqrt(dx * dx + dy * dy + dz * dz), n = Math.ceil(len / 2);
  for (var i = 1; i < n; i++) { var t = i / n; if (insideSolid(ax + dx * t, ay + dy * t, az + dz * t)) return true; }
  return false;
}

/* ---------------- building instancing ---------------- */
var BLD = { list: [] }; // {x,z,w,d,h,col,style}
function addBldg(x, z, w, d, h, col, style, noCol, y0) {
  BLD.list.push({ x: x, z: z, w: w, d: d, h: h, col: col, style: style || 0, y0: y0 || 0 });
  if (!noCol) return addCol(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y0 || 0, (y0 || 0) + h, 'bldg');
  return null;
}
var BUILD_UNIFORMS = { night: { value: 0 }, hollowT: { value: 0 } };
function buildingMaterial() {
  var m = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: GRAD });
  m.onBeforeCompile = function (sh) {
    sh.uniforms.night = BUILD_UNIFORMS.night;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float bstyle;\nvarying float vStyle;\nvarying vec3 vWPos;\nvarying vec3 vWN;')
      .replace('#include <project_vertex>', ['#include <project_vertex>', 'vStyle = bstyle;', 'vec4 gbw = vec4(transformed,1.0);', '#ifdef USE_INSTANCING', 'gbw = instanceMatrix * gbw;', '#endif', 'gbw = modelMatrix * gbw; vWPos = gbw.xyz;', 'vec3 gbn = objectNormal;', '#ifdef USE_INSTANCING', 'gbn = mat3(instanceMatrix) * gbn;', '#endif', 'vWN = normalize(mat3(modelMatrix) * gbn);'].join('\n'));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float night;\nvarying float vStyle;\nvarying vec3 vWPos;\nvarying vec3 vWN;\nfloat bh(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*45758.5); }')
      .replace('#include <emissivemap_fragment>', [
        '#include <emissivemap_fragment>',
        'float side = step(abs(vWN.y), 0.5);',
        'float u = abs(vWN.x) > 0.5 ? vWPos.z : vWPos.x;',
        'float v = vWPos.y;',
        'vec2 cs = vec2(3.0,3.6); vec4 wr = vec4(0.14,0.86,0.18,0.86); float st = floor(vStyle+0.5);',
        'if(st == 1.0){ cs = vec2(2.7,3.3); wr = vec4(0.25,0.75,0.25,0.78); }',
        'if(st == 3.0){ cs = vec2(7.0,5.0); wr = vec4(0.2,0.8,0.35,0.7); }',
        'if(st == 4.0){ cs = vec2(4.0,6.0); wr = vec4(0.42,0.58,0.3,0.75); }',
        'vec2 cell = vec2(u, v) / cs; vec2 f = fract(cell); vec2 id = floor(cell);',
        'float win = step(wr.x,f.x)*step(f.x,wr.y)*step(wr.z,f.y)*step(f.y,wr.w) * side * step(1.2, v);',
        'if(st == 2.0) win = 0.0;',
        'float lit = step(0.45, bh(id + floor(vWPos.xz/97.0)));',
        'vec3 wc = st == 0.0 ? mix(vec3(0.35,0.55,0.75), vec3(0.75,0.9,1.0), f.y*0.6) : vec3(0.12,0.14,0.2);',
        'diffuseColor.rgb = mix(diffuseColor.rgb, wc, win*(1.0 - night*0.6));',
        'totalEmissiveRadiance += win * lit * night * vec3(1.0,0.82,0.45) * 0.95;',
        'totalEmissiveRadiance += (1.0-side) * 0.0;',
        'float edge = step(0.5, vWN.y) * 0.0;'
      ].join('\n'));
  };
  return m;
}
function buildBuildings() {
  var N = BLD.list.length, g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0);
  var style = new Float32Array(N);
  var mat = buildingMaterial();
  var im = new THREE.InstancedMesh(g, mat, N), om = new THREE.InstancedMesh(g, outlineMat(0), N);
  var m = new THREE.Matrix4(), c = new THREE.Color();
  for (var i = 0; i < N; i++) {
    var b = BLD.list[i];
    m.makeScale(b.w, b.h, b.d); m.setPosition(b.x, b.y0, b.z); im.setMatrixAt(i, m);
    var t = Math.min(0.35, 0.02 * Math.max(b.w, b.h) + 0.12);
    m.makeScale(b.w + t * 2, b.h + t * 1.2, b.d + t * 2); m.setPosition(b.x, b.y0 - t * 0.2, b.z); om.setMatrixAt(i, m);
    c.set(b.col); im.setColorAt(i, c); style[i] = b.style;
  }
  g.setAttribute('bstyle', new THREE.InstancedBufferAttribute(style, 1));
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  scene.add(im); scene.add(om); BLD.mesh = im; BLD.outline = om;
  im.frustumCulled = false; om.frustumCulled = false;
}

/* ---------------- generic instanced props ---------------- */
var PROPS = { types: {} };
function propType(name, parts, outlineT) {
  // parts: array of {g, m: Matrix4, c} merged into one geometry
  PROPS.types[name] = { geo: mergeParts(parts), items: [], ot: outlineT };
}
function addProp(name, x, y, z, ry, s, data) { var t = PROPS.types[name]; var it = { x: x, y: y || 0, z: z, ry: ry || 0, s: s || 1, alive: true, type: name, data: data || null, idx: t.items.length }; t.items.push(it); return it; }
function buildProps() {
  var m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (var n in PROPS.types) {
    var t = PROPS.types[n], N = t.items.length; if (!N) continue;
    var im = new THREE.InstancedMesh(t.geo, toon(0xffffff, { vc: true }), N);
    var om = t.ot ? new THREE.InstancedMesh(t.geo, outlineMat(t.ot), N) : null;
    t.mesh = im; t.omesh = om;
    for (var i = 0; i < N; i++) setPropMatrix(t, i);
    scene.add(im); if (om) scene.add(om);
    im.frustumCulled = false; if (om) om.frustumCulled = false;
  }
}
var _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pe = new THREE.Euler(), _ps = new V3(), _pp = new V3();
function setPropMatrix(t, i) {
  var it = t.items[i]; _pe.set(it.rx || 0, it.ry, it.rz || 0); _pq.setFromEuler(_pe); var s = it.alive ? it.s : 0.0001; _ps.set(s, s, s); _pp.set(it.x, it.y, it.z);
  _pm.compose(_pp, _pq, _ps); t.mesh.setMatrixAt(i, _pm); t.mesh.instanceMatrix.needsUpdate = true;
  if (t.omesh) { t.omesh.setMatrixAt(i, _pm); t.omesh.instanceMatrix.needsUpdate = true; }
}
function killProp(it) { var t = PROPS.types[it.type]; it.alive = false; setPropMatrix(t, it.idx); }
function propsNear(x, z, r, type) {
  var out = [], types = type ? [type] : ['hydrant', 'mailbox', 'fence', 'bench', 'trashcan', 'newsbox'];
  types.forEach(function (n) { var t = PROPS.types[n]; if (!t) return; for (var i = 0; i < t.items.length; i++) { var it = t.items[i]; if (it.alive && dist2(it.x, it.z, x, z) < r * r) out.push(it); } });
  return out;
}
function definePropTypes() {
  var C = function (g, x, y, z, c, rx, ry, rz, sx, sy, sz) { return { g: g, m: M4(x, y, z, rx, ry, rz, sx, sy, sz), c: c }; };
  propType('hydrant', [C(gCyl(0.22, 0.26, 0.7, 8), 0, 0.35, 0, 0xd02a2a), C(gSph(0.24, 8, 6), 0, 0.72, 0, 0xd02a2a), C(gCyl(0.08, 0.08, 0.5, 6), 0, 0.5, 0, 0xc0c0c0, 0, 0, PI / 2), C(gCyl(0.3, 0.3, 0.08, 8), 0, 0.04, 0, 0xa02020)], 0.04);
  propType('mailbox', [C(gBox(0.6, 0.9, 0.55), 0, 0.75, 0, 0x2a4ac0), C(gCyl(0.3, 0.3, 0.6, 10, 1), 0, 1.2, 0, 0x2a4ac0, 0, 0, PI / 2, 1, 1, 0.9), C(gBox(0.1, 0.3, 0.1), 0.2, 0.15, 0.18, 0x222222), C(gBox(0.1, 0.3, 0.1), -0.2, 0.15, -0.18, 0x222222)], 0.04);
  propType('lamp', [C(gCyl(0.08, 0.12, 7, 6), 0, 3.5, 0, 0x2a2a30), C(gBox(0.1, 0.1, 1.6), 0, 7, 0.7, 0x2a2a30), C(gBox(0.5, 0.2, 0.7), 0, 6.9, 1.4, 0x3a3a40)], 0.05);
  propType('tree', [C(gCyl(0.2, 0.3, 3, 6), 0, 1.5, 0, 0x5a3a20), C(geo('ico', function () { return new THREE.IcosahedronGeometry(1.8, 0); }), 0, 4, 0, 0x3a8a3a), C(geo('ico', function () { return new THREE.IcosahedronGeometry(1.8, 0); }), 0.8, 5, 0.3, 0x4a9a3a, 0, 0, 0, 0.7, 0.7, 0.7)], 0.06);
  propType('bench', [C(gBox(2, 0.1, 0.6), 0, 0.5, 0, 0x7a5a3a), C(gBox(2, 0.5, 0.1), 0, 0.85, -0.28, 0x7a5a3a), C(gBox(0.1, 0.5, 0.5), -0.9, 0.25, 0, 0x222222), C(gBox(0.1, 0.5, 0.5), 0.9, 0.25, 0, 0x222222)], 0.03);
  propType('fence', [C(gBox(4, 1.6, 0.06), 0, 0.8, 0, 0x9a9aa0), C(gCyl(0.05, 0.05, 1.8, 5), -2, 0.9, 0, 0x6a6a70), C(gCyl(0.05, 0.05, 1.8, 5), 2, 0.9, 0, 0x6a6a70)], 0.02);
  propType('trashcan', [C(gCyl(0.3, 0.26, 0.9, 8), 0, 0.45, 0, 0x3a5a3a), C(gCyl(0.33, 0.33, 0.08, 8), 0, 0.92, 0, 0x2a4a2a)], 0.03);
  propType('newsbox', [C(gBox(0.5, 1.0, 0.45), 0, 0.5, 0, 0xd0a020), C(gBox(0.4, 0.3, 0.02), 0, 0.75, 0.23, 0x9ad0ff)], 0.03);
  propType('busstop', [C(gBox(3.5, 0.1, 1.4), 0, 2.6, 0, 0x3a3a40), C(gBox(3.5, 2.4, 0.06), 0, 1.3, -0.65, 0xa0d0e0), C(gBox(0.08, 2.6, 0.08), -1.7, 1.3, 0.6, 0x3a3a40), C(gBox(0.08, 2.6, 0.08), 1.7, 1.3, 0.6, 0x3a3a40), C(gBox(3, 0.1, 0.4), 0, 0.5, -0.4, 0x7a5a3a)], 0.03);
  propType('pillar', [C(gBox(1.4, 12, 1.4), 0, 6, 0, 0x5a4a3a), C(gBox(2.2, 0.6, 2.2), 0, 11.7, 0, 0x4a3a2a)], 0.06);
  propType('stoop', [C(gBox(2.2, 0.35, 0.6), 0, 0.17, 0.9, 0xd8d0c0), C(gBox(2.2, 0.35, 0.6), 0, 0.52, 0.45, 0xd8d0c0), C(gBox(2.2, 0.35, 0.6), 0, 0.87, 0.0, 0xd8d0c0), C(gBox(0.06, 1.0, 1.4), -1.05, 1.2, 0.45, 0x111111), C(gBox(0.06, 1.0, 1.4), 1.05, 1.2, 0.45, 0x111111)], 0.02);
  propType('door', [C(gBox(1.2, 2.3, 0.12), 0, 1.15, 0, 0x5a2a1a), C(gBox(1.5, 0.15, 0.2), 0, 2.4, 0.04, 0xeeeeee), C(gSph(0.05, 5, 4), 0.42, 1.1, 0.08, 0xd0a040)], 0.02);
  propType('cornice', [C(gBox(5.6, 0.5, 0.6), 0, 0, 0, 0xe8e0d0), C(gBox(5.6, 0.15, 0.8), 0, 0.3, 0.1, 0xd0c8b8)], 0.03);
  propType('awning', [C(gBox(6, 0.12, 2), 0, 3.2, 1, 0xd02a2a, 0.25), C(gBox(6, 0.6, 0.06), 0, 2.9, 2, 0xffffff)], 0.03);
  propType('acunit', [C(gBox(1.2, 0.8, 1.0), 0, 0.4, 0, 0xbbbbbb), C(gCyl(0.35, 0.35, 0.05, 10), 0, 0.82, 0, 0x555555)], 0.03);
  propType('watertower', [C(gCyl(1.6, 1.6, 3, 10), 0, 4.5, 0, 0x7a5a3a), C(gCone(1.8, 1.2, 10), 0, 6.6, 0, 0x5a4a3a), C(gBox(0.15, 3, 0.15), -1, 1.5, -1, 0x333333), C(gBox(0.15, 3, 0.15), 1, 1.5, 1, 0x333333), C(gBox(0.15, 3, 0.15), -1, 1.5, 1, 0x333333), C(gBox(0.15, 3, 0.15), 1, 1.5, -1, 0x333333)], 0.06);
  propType('crenel', [C(gBox(2, 1.4, 4.2), 0, 0.7, 0, 0x6a6a60)], 0.04);
  propType('car_wreck', [C(gBox(4, 1, 2), 0, 0.5, 0, 0x5a5a5a)], 0.04);
  propType('vendor', [C(gBox(1.8, 1.0, 1.0), 0, 0.8, 0, 0xd0d0d0), C(gCyl(0.3, 0.3, 0.1, 8), -0.6, 0.3, 0.55, 0x222222, PI / 2), C(gCyl(0.3, 0.3, 0.1, 8), 0.6, 0.3, 0.55, 0x222222, PI / 2), C(gCyl(0.04, 0.04, 2, 5), 0, 2.2, 0, 0x888888), C(gCone(1.4, 0.6, 8), 0, 3.0, 0, 0xffe14a)], 0.03);
  propType('hoop', [C(gCyl(0.1, 0.1, 3.4, 6), 0, 1.7, 0, 0x555555), C(gBox(1.8, 1.1, 0.08), 0, 3.6, 0.3, 0xffffff), C(gTorus(0.3, 0.03, 4, 12), 0, 3.15, 0.7, 0xff6a20, PI / 2)], 0.03);
  propType('rail', [C(gBox(0.2, 0.2, 10), -1.6, 13.2, 0, 0x6a6a6a), C(gBox(0.2, 0.2, 10), 1.6, 13.2, 0, 0x6a6a6a)], 0);
  propType('pylon', [C(gBox(1.2, 30, 1.2), 0, 15, 0, 0x8a8a8a, 0, 0, 0, 1, 1, 1), C(gBox(8, 0.5, 0.5), 0, 26, 0, 0x8a8a8a), C(gBox(6, 0.5, 0.5), 0, 21, 0, 0x8a8a8a), C(gBox(2.5, 0.5, 2.5), 0, 0.25, 0, 0x5a5a5a)], 0.05);
  propType('transformer', [C(gBox(4, 4, 3), 0, 2, 0, 0x6a7a6a), C(gCyl(0.3, 0.3, 1.5, 6), -1, 4.7, 0, 0xc0c0c0), C(gCyl(0.3, 0.3, 1.5, 6), 1, 4.7, 0, 0xc0c0c0), C(gBox(4.4, 0.4, 0.2), 0, 2.5, 1.6, 0x4a5a4a)], 0.05);
  propType('boat', [C(gBox(8, 1.2, 2.2), 0, 0.6, 0, 0xffffff), C(gBox(3, 1, 1.8), -1, 1.6, 0, 0x2a4ac0)], 0.04);
}

/* ---------------- ground map canvas (also minimap) ---------------- */
var MAPC = null; // canvas
function w2m(x, z) { return [(x - WORLD.minX) / (WORLD.maxX - WORLD.minX) * MAPC.width, (z - WORLD.minZ) / (WORLD.maxZ - WORLD.minZ) * MAPC.height]; }
function drawGroundMap() {
  var S = QUALITY === 0 ? 1536 : 2048;
  MAPC = document.createElement('canvas'); MAPC.width = S; MAPC.height = S; var g = MAPC.getContext('2d');
  var sx = S / (WORLD.maxX - WORLD.minX), sz = S / (WORLD.maxZ - WORLD.minZ);
  function R(x0, z0, x1, z1, col) { var a = w2m(x0, z0), b = w2m(x1, z1); g.fillStyle = col; g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
  g.fillStyle = '#8f8d88'; g.fillRect(0, 0, S, S);
  // block interiors by district
  var dcol = { south: '#77685c', north: '#7a6a5e', center: '#8a8a90', oldcity: '#8a6a58', museum: '#5a8a48', prison: '#5a5a52', stadium: '#4a4a50', schuylkill: '#4a7a3a', delaware: '#6a6a6a' };
  for (var i = 0; i < XROADS.length; i++) for (var j = 0; j < ZROADS.length; j++) {
    var cx = XROADS[i] + 30, cz = ZROADS[j] + 30; var d = districtAt(cx, cz);
    R(cx - 23, cz - 23, cx + 23, cz + 23, dcol[d] || '#777');
    if (d === 'oldcity') { g.fillStyle = 'rgba(60,30,20,0.35)'; for (var k = 0; k < 60; k++) { var p = w2m(cx + rand(-23, 23), cz + rand(-23, 23)); g.fillRect(p[0], p[1], 2, 2); } }
    if (d === 'stadium') { g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1; for (k = -20; k < 20; k += 4) { var a = w2m(cx + k, cz - 20), b = w2m(cx + k, cz - 10); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); a = w2m(cx + k, cz + 10); b = w2m(cx + k, cz + 20); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }
  }
  // west riverside park strip + east pier strip
  R(-605, WORLD.minZ, -547, WORLD.maxZ, '#5a8a48'); R(607, WORLD.minZ, 625, WORLD.maxZ, '#7a7a72');
  // roads
  g.fillStyle = '#38383d';
  XROADS.forEach(function (x) { var a = w2m(x - 7, WORLD.minZ + 70), b = w2m(x + 7, WORLD.maxZ - 70); g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); });
  ZROADS.forEach(function (z) { var a = w2m(-547, z - 7), b = w2m(607, z + 7); g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); });
  // lane dashes & crosswalks
  g.strokeStyle = '#d0b030'; g.lineWidth = 1.2; g.setLineDash([6, 6]);
  XROADS.forEach(function (x) { var a = w2m(x, WORLD.minZ + 70), b = w2m(x, WORLD.maxZ - 70); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); });
  ZROADS.forEach(function (z) { var a = w2m(-547, z), b = w2m(607, z); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); });
  g.setLineDash([]); g.fillStyle = 'rgba(240,240,240,0.8)';
  XROADS.forEach(function (x) { ZROADS.forEach(function (z) { for (var k = -6; k <= 6; k += 2) { var a = w2m(x + k, z - 10); g.fillRect(a[0], a[1], 1.4 * sx, 2.5 * sz); a = w2m(x + k, z + 7.5); g.fillRect(a[0], a[1], 1.4 * sx, 2.5 * sz); a = w2m(x - 10, z + k); g.fillRect(a[0], a[1], 2.5 * sx, 1.4 * sz); a = w2m(x + 7.5, z + k); g.fillRect(a[0], a[1], 2.5 * sx, 1.4 * sz); } }); });
  // blocked areas repaint (landmarks)
  BLOCKED.forEach(function (b) { R(b[0], b[2], b[1], b[3], b[4] || '#7a7a72'); });
  // rivers
  R(-690, WORLD.minZ, -605, WORLD.maxZ, '#2a5a7a'); R(625, WORLD.minZ, 760, WORLD.maxZ, '#24506e');
  R(-760, WORLD.minZ, -690, WORLD.maxZ, '#4a7a3a');
  // court
  if (LM.court) { R(LM.court.x - 14, LM.court.z - 9, LM.court.x + 14, LM.court.z + 9, '#c0603a'); g.strokeStyle = '#fff'; g.lineWidth = 1.5; var a = w2m(LM.court.x - 14, LM.court.z - 9), b = w2m(LM.court.x + 14, LM.court.z + 9); g.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
  var t = new THREE.CanvasTexture(MAPC); t.anisotropy = 4;
  var mat = new THREE.MeshToonMaterial({ map: t, gradientMap: GRAD });
  var pl = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.maxX - WORLD.minX, WORLD.maxZ - WORLD.minZ), mat);
  pl.rotation.x = -PI / 2; pl.position.set((WORLD.minX + WORLD.maxX) / 2, 0, (WORLD.minZ + WORLD.maxZ) / 2); scene.add(pl);
  // outer land beyond map
  var outer = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), toon(0x5a6a50)); outer.rotation.x = -PI / 2; outer.position.y = -0.05; scene.add(outer);
  // minimap base (small)
  MAPC.small = document.createElement('canvas'); MAPC.small.width = 512; MAPC.small.height = 512; MAPC.small.getContext('2d').drawImage(MAPC, 0, 0, 512, 512);
}

/* ---------------- water ---------------- */
var WATER = { ice: false, meshes: [] };
function buildWater() {
  var mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 }, ice: { value: 0 }, night: { value: 0 } }]),
    vertexShader: 'varying vec3 vW;\n#include <fog_pars_vertex>\n' + 'void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: 'uniform float time, ice, night; varying vec3 vW;\n#include <fog_pars_fragment>\nvoid main(){ float w = sin(vW.x*0.15 + time*1.2) + sin(vW.z*0.11 - time*0.9) + sin((vW.x+vW.z)*0.07 + time*0.6); float band = step(1.6, w); vec3 c = mix(vec3(0.12,0.32,0.45), vec3(0.2,0.45,0.58), step(0.0,w)); c = mix(c, vec3(0.85,0.95,1.0), band*0.8); c *= 1.0 - night*0.55; vec3 ic = vec3(0.82,0.92,0.98) - step(0.97, fract(sin(floor(vW.x*0.3)*13.1+floor(vW.z*0.3)*7.7)*4375.5))*0.25; c = mix(c, ic*(1.0-night*0.4), ice); gl_FragColor = vec4(c,1.0);\n#include <fog_fragment>\n}',
    fog: true
  });
  WATER.mat = mat;
  [[-647.5, 85, 1800], [692.5, 135, 1800]].forEach(function (w) { var m = new THREE.Mesh(new THREE.PlaneGeometry(w[1], w[2]), mat); m.rotation.x = -PI / 2; m.position.set(w[0], 0.15, 0); scene.add(m); WATER.meshes.push(m); });
}

/* ---------------- sky ---------------- */
var SKY = {};
function buildSky() {
  var m = new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color(0x4a8ad0) }, bot: { value: new THREE.Color(0xcfe4f0) }, sunDir: { value: new V3(0, 1, 0) }, sunCol: { value: new THREE.Color(0xfff0c0) }, night: { value: 0 }, hollow: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top, bot, sunCol, sunDir; uniform float night, hollow; varying vec3 vD; void main(){ float h = clamp(vD.y*1.6, 0.0, 1.0); vec3 c = mix(bot, top, pow(h,0.7)); float s = dot(normalize(vD), normalize(sunDir)); c += sunCol * smoothstep(0.996, 0.999, s); c += sunCol * pow(max(s,0.0), 24.0) * 0.25; float md = dot(normalize(vD), -normalize(sunDir)); c += vec3(0.9,0.95,1.0) * smoothstep(0.9985, 0.9992, md) * night; c = floor(c*12.0+0.5)/12.0; c = mix(c, vec3(dot(c,vec3(0.33)))*vec3(0.8,0.85,0.95), hollow); gl_FragColor = vec4(c,1.0); }',
    side: THREE.BackSide, depthWrite: false, fog: false
  });
  SKY.mat = m; SKY.mesh = new THREE.Mesh(new THREE.SphereGeometry(1300, 24, 12), m); SKY.mesh.renderOrder = -10; scene.add(SKY.mesh);
  var sg = new THREE.BufferGeometry(), sp = new Float32Array(900 * 3);
  for (var i = 0; i < 900; i++) { var v = new V3(rand(-1, 1), rand(0.05, 1), rand(-1, 1)).normalize().multiplyScalar(1200); sp[i * 3] = v.x; sp[i * 3 + 1] = v.y; sp[i * 3 + 2] = v.z; }
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  SKY.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); scene.add(SKY.stars);
  SKY.hemi = new THREE.HemisphereLight(0xcfe8ff, 0x5a4a3a, 0.7); scene.add(SKY.hemi);
  SKY.sun = new THREE.DirectionalLight(0xfff2d0, 0.9); SKY.sun.position.set(100, 200, 50); scene.add(SKY.sun); scene.add(SKY.sun.target);
  SKY.amb = new THREE.AmbientLight(0x404050, 0.25); scene.add(SKY.amb);
}

/* ---------------- city generation ---------------- */
var STORES = [], MURAL_SITES = [], ROOFPTS = [], ALLEYS = [];
var BRICK = [0x9a3a2a, 0x8a3226, 0xa8482e, 0x7a2e22, 0xb05a3a, 0x9a5a4a, 0x8a4a3a, 0xc0806a, 0x6a3a2a];
var GLASS = [0x7aa0c0, 0x5a8ab0, 0x8ab0c8, 0x6a90a8, 0x9ab8d0, 0x4a7aa0, 0xa0c0d8, 0x8098b0];
var STONE = [0xb8b0a0, 0xa8a090, 0xc8c0b0, 0x989080];
var MURALTEX = [];
function muralTexture(seed, kind) {
  return canvasTex(256, 160, function (g, w, h) {
    var pal = [['#ff4a6a', '#ffd040', '#3ac0b0', '#2a3a8a', '#ffffff'], ['#5ff2e0', '#1a1a3a', '#ff6ad5', '#ffe14a', '#ffffff'], ['#ff8a20', '#2a8a4a', '#ffd040', '#6a2a8a', '#f0e8d0'], ['#3a8ad0', '#ffe14a', '#d02a2a', '#1a1a1a', '#ffffff']][seed % 4];
    var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, pal[0]); gr.addColorStop(1, pal[2]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 6; i++) { g.fillStyle = pal[(i + seed) % 5]; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 20 + Math.random() * 50, 0, TAU); g.fill(); }
    if (kind === 'face') { g.fillStyle = '#5a3820'; g.beginPath(); g.ellipse(w / 2, h / 2 + 10, 40, 50, 0, 0, TAU); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.ellipse(w / 2, h / 2 - 30, 45, 25, 0, PI, TAU); g.fill(); g.fillStyle = '#fff'; g.fillRect(w / 2 - 22, h / 2, 12, 8); g.fillRect(w / 2 + 10, h / 2, 12, 8); }
    if (kind === 'ghost') { g.fillStyle = '#5ff2e0'; g.beginPath(); g.ellipse(w / 2, h / 2, 34, 46, 0, 0, TAU); g.fill(); g.fillStyle = '#000'; g.fillRect(w / 2 - 16, h / 2 - 10, 9, 14); g.fillRect(w / 2 + 7, h / 2 - 10, 9, 14); g.font = 'bold 28px Impact'; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#000'; g.strokeText('GHOST BOY', w / 2, h - 16); g.fillStyle = '#fff'; g.fillText('GHOST BOY', w / 2, h - 16); }
    else { g.strokeStyle = pal[4]; g.lineWidth = 6; g.beginPath(); for (var x = 0; x < w; x += 8) g.lineTo(x, h * 0.8 + Math.sin(x * 0.05 + seed) * 12); g.stroke(); g.font = 'bold 30px Impact'; g.fillStyle = pal[3]; g.textAlign = 'center'; g.fillText(['PHILLY LOVES YOU', 'BLOCK STRONG', 'KEEP DREAMING', 'NORTH SIDE', 'ONE LOVE', 'WE STILL HERE'][seed % 6], w / 2, 40); }
  });
}
function addMural(x, y, z, ry, w, h, kind, seed) {
  var t = muralTexture(seed === undefined ? MURAL_SITES.length : seed, kind);
  var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshToonMaterial({ map: t, gradientMap: GRAD }));
  m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m;
}
function rowhouseRow(x0, x1, zc, faceDir, d, pal) {
  // faceDir: -1 faces north (front at zc - d/2), +1 faces south
  var n = Math.floor((x1 - x0) / 5.6), w = (x1 - x0) / n, hs = [];
  var base = srange(7.5, 9.5);
  for (var i = 0; i < n; i++) {
    var x = x0 + w * (i + 0.5), h = base + (srand() < 0.25 ? srange(-1, 2.5) : 0);
    var col = spick(pal);
    addBldg(x, zc, w - 0.05, d, h, col, 1);
    var fz = zc + faceDir * d / 2;
    addProp('stoop', x + w * 0.2, 0, fz + faceDir * 0.05, faceDir > 0 ? 0 : PI);
    addProp('door', x + w * 0.2, 1.05, fz + faceDir * 0.05, faceDir > 0 ? 0 : PI);
    addProp('cornice', x, h - 0.2, fz + faceDir * 0.2, faceDir > 0 ? 0 : PI);
    if (srand() < 0.15) addProp('acunit', x + srange(-1, 1), h, zc + srange(-3, 3), 0);
    hs.push({ x: x, h: h, fz: fz, w: w, door: { x: x + w * 0.2, z: fz + faceDir * 1.6 } });
  }
  return hs;
}
function genBlock(cx, cz) {
  var d = districtAt(cx, cz), i, x, z, h, w;
  if (blocked(cx, cz)) return;
  if (d === 'south' || (d === 'north' && srand() < 0.6)) {
    var pal = d === 'south' ? BRICK : BRICK.concat([0x8a6a4a, 0x6a5a5a]);
    var rowA = rowhouseRow(cx - 23, cx + 23, cz - 16, -1, 13, pal), rowB = rowhouseRow(cx - 23, cx + 23, cz + 16, 1, 13, pal);
    ALLEYS.push({ x: cx, z: cz });
    // corner store chance
    if (srand() < 0.22) { var hh = rowA[0]; addProp('awning', hh.x, 0, hh.fz - 0.1, PI); STORES.push({ x: hh.x, z: hh.fz - 3, d: d, name: spick(['QUICK MART', 'CORNER DELI', 'SUNNY FOODS', 'BIG LOU\'S', 'GOOD MARKET', 'FRESH & GO']) }); }
    if (d === 'north' && srand() < 0.5) { var hb = rowB[rowB.length - 1]; MURAL_SITES.push({ x: hb.x + hb.w / 2 + 0.06, y: 4, z: cz + 16, ry: PI / 2 }); addMural(hb.x + hb.w / 2 + 0.06, hb.h / 2, cz + 16, PI / 2, 12, Math.min(hb.h - 1, 7)); }
    // street trees & trash cans
    if (srand() < 0.5) addProp('tree', cx + srange(-20, 20), 0, cz - 25.5, 0, 0.8);
    addProp('trashcan', cx + srange(-20, 20), 0, cz + 25, 0);
    return { kind: 'row', a: rowA, b: rowB };
  }
  if (d === 'north') {
    var n2 = 1 + Math.floor(srand() * 3);
    for (i = 0; i < n2; i++) { w = 46 / n2; x = cx - 23 + w * (i + 0.5); h = srange(10, 22); addBldg(x, cz, w - 1, 40, h, spick(BRICK), srand() < 0.5 ? 1 : 3); if (srand() < 0.6) { MURAL_SITES.push({ x: x, y: h / 2, z: cz + 20.06, ry: 0 }); addMural(x, h / 2, cz + 20.06, 0, w - 3, h * 0.7); } if (srand() < 0.3) addProp('watertower', x, h, cz, 0); }
    return;
  }
  if (d === 'center') {
    var r = srand();
    if (r < 0.25) { addBldg(cx, cz, srange(30, 44), srange(30, 44), srange(60, 150), spick(GLASS), 0); }
    else if (r < 0.75) { for (i = 0; i < 4; i++) { x = cx + (i % 2 ? 11 : -11); z = cz + (i < 2 ? -11 : 11); h = srange(20, 90); addBldg(x, z, 20, 20, h, srand() < 0.6 ? spick(GLASS) : spick(STONE), srand() < 0.6 ? 0 : 1); } }
    else { addBldg(cx - 11, cz, 21, 44, srange(30, 100), spick(GLASS), 0); addBldg(cx + 11, cz, 21, 44, srange(20, 60), spick(STONE), 1); }
    if (srand() < 0.3) { var tt = BLD.list[BLD.list.length - 1]; ROOFPTS.push({ x: tt.x, z: tt.z, y: tt.h }); }
    return;
  }
  if (d === 'oldcity') {
    for (i = 0; i < 4; i++) { x = cx + (i % 2 ? 11.5 : -11.5); z = cz + (i < 2 ? -11.5 : 11.5); h = srange(9, 22); addBldg(x, z, 21, 21, h, spick(BRICK), 1); addProp('cornice', x, h - 0.2, z + 10.7, 0, 3.6); }
    if (srand() < 0.4) addProp('lamp', cx + 24, 0, cz + 24, 0);
    return;
  }
  if (d === 'museum') { for (i = 0; i < 5; i++) addProp('tree', cx + srange(-20, 20), 0, cz + srange(-20, 20), 0, srange(0.9, 1.4)); return; }
  if (d === 'prison') { if (srand() < 0.6) { addBldg(cx, cz, 40, 30, srange(8, 14), spick([0x6a6a60, 0x5a5a52, 0x7a6a5a]), 3); } for (i = 0; i < 2; i++) addProp('tree', cx + srange(-22, 22), 0, cz + srange(-22, 22), 0, 0.7); return; }
  if (d === 'stadium') { if (srand() < 0.4) addBldg(cx, cz, 36, 30, srange(6, 12), spick([0x5a5a6a, 0x6a6a72]), 3); else for (i = 0; i < 6; i++) addProp('car_wreck', cx + srange(-18, 18), 0, cz + srange(-18, 18), srand() < 0.5 ? 0 : PI / 2, 1, { col: 1 }); return; }
}

function genLandmarks() {
  // ---- Art Museum: classical building on a raised plinth with long steps ----
  BLOCKED.push([-545, -355, -795, -605, '#b8b0a0']);
  var mx = -450, mz = -715;
  addBldg(mx, mz, 150, 70, 12, 0xd8d0b8, 2); // plinth
  addBldg(mx, mz - 8, 110, 46, 22, 0xe8dcc0, 2, false, 12); // main hall
  addBldg(mx - 62, mz - 8, 26, 46, 18, 0xe0d4b8, 2, false, 12); addBldg(mx + 62, mz - 8, 26, 46, 18, 0xe0d4b8, 2, false, 12);
  for (i = 0; i < 12; i++) addBldg(mx - 44 + i * 8, mz + 17, 2.4, 2.4, 16, 0xf0e8d0, 2, true, 12); // columns
  addBldg(mx, mz + 16, 110, 10, 3, 0xe0d8c0, 2, true, 28); // pediment beam
  var steps = 20; for (var i = 0; i < steps; i++) addBldg(mx, mz + 35 + 30 - i * 1.5 - 0.75 - 30 + 30, 50, 1.5 + (steps - i) * 0, 0.6 * (i + 1), i % 2 ? 0xd0c8b0 : 0xc8c0a8, 2);
  LM.stepsBottom = { x: mx, z: mz + 66 }; LM.stepsTop = { x: mx, z: mz + 37, y: 12 };
  ROOFPTS.push({ x: mx, z: mz - 8, y: 34 });
  // fountains / plaza trees
  for (i = 0; i < 10; i++) addProp('tree', mx + srange(-90, 90), 0, mz + srange(80, 100), 0, 1.2);
  // ---- Boathouses along the Schuylkill (east bank) ----
  LM.boathouses = [];
  for (i = 0; i < 7; i++) { var bz = -580 + i * 22; addBldg(-578, bz, 16, 14, 7, spick([0x8a5a3a, 0xa07a5a, 0x7a4a3a]), 3); addBldg(-578, bz, 14, 12, 4, 0x3a3a3a, 2, true, 7); LM.boathouses.push({ x: -578, z: bz }); }
  // ---- City Hall with clock tower ----
  var ch = { x: -150, z: -150 }; LM.cityhall = ch; BLOCKED.push([-176, -124, -176, -124, '#b0a890']);
  addBldg(ch.x, ch.z, 44, 44, 26, 0xd8ceb0, 1); addBldg(ch.x, ch.z, 14, 14, 70, 0xd0c4a4, 1); addBldg(ch.x, ch.z, 10, 10, 18, 0xe0d8c0, 2, false, 70);
  addBldg(ch.x, ch.z, 6, 6, 10, 0x6a6a50, 2, false, 88);
  LM.clock = { x: ch.x, y: 78, z: ch.z };
  ROOFPTS.push({ x: ch.x + 15, z: ch.z + 15, y: 26 });
  // ---- Collector Tower (tallest) ----
  var ct = { x: 30, z: -270 }; LM.tower = ct; BLOCKED.push([4, 56, -296, -244, '#9aa8b0']);
  addBldg(ct.x, ct.z, 38, 38, 180, 0xdfeef0, 0); addBldg(ct.x, ct.z, 30, 30, 60, 0xc8e8ec, 0, false, 180); addBldg(ct.x, ct.z, 40, 40, 2, 0x2a2a30, 2, false, 240);
  LM.towerTop = { x: ct.x, y: 242, z: ct.z };
  ROOFPTS.push({ x: ct.x, z: ct.z, y: 242 });
  // ---- Old City: bell pavilion, Founders Hall ----
  var bp = { x: 390, z: -210 }; LM.bell = bp; BLOCKED.push([362, 418, -238, -182, '#a89a88']);
  addBldg(bp.x, bp.z - 8, 30, 12, 6, 0x8ab0c0, 0); addBldg(bp.x, bp.z - 8, 32, 14, 0.6, 0x3a3a40, 2, false, 6);
  var fh = { x: 450, z: -330 }; LM.founders = fh; BLOCKED.push([424, 476, -356, -304, '#a89a88']);
  addBldg(fh.x, fh.z, 44, 20, 14, 0xa8482e, 1); addBldg(fh.x, fh.z, 9, 9, 16, 0xa8482e, 1, false, 14); addBldg(fh.x, fh.z, 6, 6, 8, 0xf0ece0, 2, false, 30);
  ROOFPTS.push({ x: fh.x - 15, z: fh.z, y: 14 });
  // ---- Old prison: castle walls, towers, radiating cell blocks ----
  var pc = { x: 450, z: -610 }; LM.prison = pc; BLOCKED.push([355, 545, -705, -515, '#4a4a44']);
  var S = 80, T = 4, H = 13, wc = 0x6a6a60;
  addBldg(pc.x, pc.z - S, S * 2, T, H, wc, 4); addBldg(pc.x - S, pc.z, T, S * 2, H, wc, 4); addBldg(pc.x + S, pc.z, T, S * 2, H, wc, 4);
  addBldg(pc.x - 50, pc.z + S, 60, T, H, wc, 4); addBldg(pc.x + 50, pc.z + S, 60, T, H, wc, 4);
  addBldg(pc.x, pc.z + S, 40, 12, 24, 0x5a5a52, 4); // gate tower (phase through or climb)
  for (i = -S; i < S; i += 6) { addProp('crenel', pc.x + i + 3, H, pc.z - S, PI / 2); addProp('crenel', pc.x - S, H, pc.z + i + 3, 0); addProp('crenel', pc.x + S, H, pc.z + i + 3, 0); }
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { addBldg(pc.x + c[0] * S, pc.z + c[1] * S, 12, 12, 22, 0x5a5a52, 4); });
  addBldg(pc.x, pc.z, 22, 22, 14, 0x707066, 4); // hub rotunda
  LM.cells = [];
  for (i = 0; i < 6; i++) { var a = i / 6 * TAU + 0.26, ln = 50; var ex = pc.x + Math.cos(a) * 38, ez = pc.z + Math.sin(a) * 38; var ax = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)); if (ax) addBldg(ex, ez, ln, 9, 9, 0x6a6a5e, 4); else addBldg(ex, ez, 9, ln, 9, 0x6a6a5e, 4); LM.cells.push({ x: ex, z: ez }); }
  LM.prisonYard = { x: pc.x + 20, z: pc.z + 50 };
  ROOFPTS.push({ x: pc.x, z: pc.z, y: 14 });
  // ---- Stadiums ----
  LM.stadiums = [{ x: 330, z: 630 }, { x: 510, z: 630 }];
  BLOCKED.push([255, 590, 545, 715, '#4a4a50']);
  LM.stadiums.forEach(function (st, k) {
    var R = 70 - k * 10;
    for (var s = 0; s < 28; s++) { var a = s / 28 * TAU, x = st.x + Math.cos(a) * R * (k ? 0.8 : 1), z = st.z + Math.sin(a) * R * 0.75; addBldg(x, z, 16, 16, 22 - (s % 2) * 2, k ? 0x8a8a92 : 0x6a7a8a, 3); }
    var f = new THREE.Mesh(new THREE.PlaneGeometry(R * 1.2, R * 0.7), toon(0x3a9a3a)); f.rotation.x = -PI / 2; f.position.set(st.x, 0.05, st.z); scene.add(f);
    ROOFPTS.push({ x: st.x + R * (k ? 0.8 : 1), z: st.z, y: 22 });
  });
  // ---- Power station ----
  var ps = { x: 480, z: 180 }; LM.power = ps; BLOCKED.push([425, 535, 125, 235, '#6a6a62']);
  for (i = 0; i < 8; i++) addProp('transformer', ps.x - 30 + (i % 4) * 20, 0, ps.z - 15 + Math.floor(i / 4) * 30, 0);
  LM.pylons = [];
  [[-40, -40], [40, -40], [40, 40], [-40, 40]].forEach(function (p) { addProp('pylon', ps.x + p[0], 0, ps.z + p[1], 0); addCol(ps.x + p[0] - 0.6, ps.x + p[0] + 0.6, ps.z + p[1] - 0.6, ps.z + p[1] + 0.6, 0, 30, 'pylon'); LM.pylons.push({ x: ps.x + p[0], z: ps.z + p[1] }); });
  addBldg(ps.x, ps.z, 20, 16, 12, 0x7a7a70, 3);
  // ---- Delaware piers, ferry ----
  LM.piers = [];
  [-60, 120, 300].forEach(function (z) { addBldg(670, z, 90, 30, 1.2, 0x7a6a5a, 2); LM.piers.push({ x: 670, z: z }); for (var k = 0; k < 5; k++) addProp('lamp', 630 + k * 18, 1.2, z + 14, PI); });
  LM.riverArena = { x: 670, z: 120 };
  // ---- Basketball court & cheesesteak corner in Point Breeze ----
  LM.court = { x: -150, z: 450 }; BLOCKED.push([-176, -124, 424, 476]);
  addProp('hoop', LM.court.x - 13, 0, LM.court.z, PI / 2); addProp('hoop', LM.court.x + 13, 0, LM.court.z, -PI / 2);
  for (i = 0; i < 6; i++) addProp('fence', LM.court.x - 10 + (i % 3) * 10, 0, LM.court.z + (i < 3 ? -20 : 20), 0);
  BLOCKED.push([-116, -64, 484, 536, '#8a7a6a'], [-56, -4, 544, 596, '#8a7a6a']);
  LM.steaks = [{ x: -71, z: 529, name: 'BIG SAL\'S', col: '#ff3a3a' }, { x: -49, z: 551, name: 'MAMA RITA\'S', col: '#ffd040' }];
  // ---- Rec center (North Philly) ----
  LM.rec = { x: -90, z: -570 }; BLOCKED.push([-116, -64, -596, -544]);
  addBldg(LM.rec.x, LM.rec.z - 8, 44, 26, 9, 0xb08a5a, 3); addMural(LM.rec.x, 4.5, LM.rec.z + 5.06, 0, 40, 8, 'face', 7);
  ROOFPTS.push({ x: LM.rec.x, z: LM.rec.z - 8, y: 9 });
  // ---- Collapsing block (Brickface arena) ----
  LM.brickBlock = { x: -390, z: 570 };
  // ---- Parade avenue (Broad St-like) ----
  LM.parade = { x: -120, z: -60 };
  // ---- Nana's house: chosen during block generation below ----
}

/* ---------------- streets furniture ---------------- */
function genStreetProps() {
  XROADS.forEach(function (x) {
    ZROADS.forEach(function (z) {
      if (blocked(x, z) || blocked(x + 10, z + 10)) return;
      var d = districtAt(x + 10, z + 10);
      addProp('lamp', x + 9, 0, z + 9, -PI / 2 + PI);
      if (srand() < 0.35) addProp('hydrant', x - 9, 0, z + 12, 0, 1, { district: d });
      if (srand() < 0.2) addProp('mailbox', x + 9, 0, z - 12, 0);
      if (srand() < 0.12) addProp('newsbox', x - 9, 0, z - 13, 0);
      if (srand() < 0.08 && d !== 'prison') addProp('busstop', x + 18, 0, z + 9.5, PI, 1, { stop: true });
      if (srand() < 0.15 && (d === 'center' || d === 'museum' || d === 'oldcity')) addProp('bench', x + 20, 0, z - 9.4, 0);
      if (d === 'center' && srand() < 0.3) addProp('tree', x + 15, 0, z + 9.5, 0, 0.9);
    });
  });
}

/* ---------------- elevated train ---------------- */
var EL = { path: [[-300, -790], [-300, -120], [580, -120]], y: 12.6 };
function buildEl() {
  var P = EL.path, len = 0; EL.segs = [];
  for (var i = 0; i < P.length - 1; i++) { var a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); EL.segs.push({ a: a, b: b, l: l, s0: len }); len += l;
    var dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, ang = Math.atan2(dx, dz);
    for (var s = 0; s < l; s += 22) { addProp('pillar', a[0] + dx * s, 0, a[1] + dz * s, ang); addCol(a[0] + dx * s - 0.7, a[0] + dx * s + 0.7, a[1] + dz * s - 0.7, a[1] + dz * s + 0.7, 0, 12, 'pillar'); }
    for (s = 5; s < l; s += 10) addProp('rail', a[0] + dx * s, -0.4, a[1] + dz * s, ang);
    // deck
    var cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, w = Math.abs(dx) > 0.5 ? l + 4 : 8, d = Math.abs(dx) > 0.5 ? 8 : l + 4;
    addBldg(cx, cz, w, d, 0.8, 0x4a3a30, 2, false, 12);
  }
  EL.len = len;
  // stations
  EL.stations = [{ s: 120, name: 'NORTH ST' }, { s: 560, name: 'SPRING ST' }, { s: 900, name: 'MARKET ST' }, { s: 1350, name: 'OLD CITY' }];
  EL.stations.forEach(function (st) { var p = elPos(st.s); addBldg(p.x + (Math.abs(p.dx) > 0.5 ? 0 : 7), p.z + (Math.abs(p.dx) > 0.5 ? 7 : 0), Math.abs(p.dx) > 0.5 ? 30 : 5, Math.abs(p.dx) > 0.5 ? 5 : 30, 0.6, 0x7a7a7a, 2, false, 12.4); st.p = p; });
  // train: 3 cars of merged geometry
  EL.cars = [];
  for (i = 0; i < 3; i++) {
    var parts = [];
    parts.push({ g: gBox(3.2, 3.4, 14), m: M4(0, 1.9, 0), c: 0xc0c4c8 }, { g: gBox(3.25, 0.5, 14.05), m: M4(0, 2.0, 0), c: 0x2a5ac0 }, { g: gBox(3.3, 0.3, 14.1), m: M4(0, 3.6, 0), c: 0x8a8a90 });
    for (var k = -5; k <= 5; k += 2.5) { parts.push({ g: gBox(3.28, 1.0, 1.6), m: M4(0, 2.8, k), c: 0x222a3a }); }
    parts.push({ g: gBox(2.6, 0.5, 13), m: M4(0, 0.2, 0), c: 0x333333 });
    if (i === 0) parts.push({ g: gBox(1.8, 0.8, 0.1), m: M4(0, 2.9, 7.03), c: 0x9ad0ff }, { g: gBox(0.4, 0.3, 0.1), m: M4(-1, 1.2, 7.03), c: 0xfff0a0 }, { g: gBox(0.4, 0.3, 0.1), m: M4(1, 1.2, 7.03), c: 0xfff0a0 });
    var gm = mergeParts(parts), me = new THREE.Mesh(gm, toon(0xffffff, { vc: true })); outlineScaled(me, 0.12);
    var win = new THREE.Mesh(gBox(3.3, 0.7, 12), toon(0x000000, { em: 0xffe8a0, ei: 0 })); win.position.y = 2.8; me.add(win); EL.winMat = win.material;
    scene.add(me); EL.cars.push({ mesh: me, s: 0 });
  }
  EL.s = 100; EL.dir = 1; EL.speed = 0; EL.wait = 0; EL.target = 1;
}
function elPos(s) {
  s = clamp(s, 0, EL.len);
  for (var i = 0; i < EL.segs.length; i++) { var g = EL.segs[i]; if (s <= g.s0 + g.l || i === EL.segs.length - 1) { var t = (s - g.s0) / g.l, dx = (g.b[0] - g.a[0]) / g.l, dz = (g.b[1] - g.a[1]) / g.l; return { x: g.a[0] + (g.b[0] - g.a[0]) * t, z: g.a[1] + (g.b[1] - g.a[1]) * t, dx: dx, dz: dz }; } }
}
function updateEl(dt) {
  if (EL.wait > 0) { EL.wait -= dt; EL.speed = 0; }
  else {
    var st = EL.stations[EL.target], dist = (st.s - EL.s) * EL.dir;
    var vmax = 22; EL.speed = Math.min(vmax, Math.max(2, dist * 0.5));
    EL.s += EL.speed * EL.dir * dt;
    if (dist < 0.5) { EL.s = st.s; EL.wait = 6; EL.target += EL.dir; if (EL.target >= EL.stations.length || EL.target < 0) { EL.dir *= -1; EL.target += EL.dir * 2; } }
  }
  EL.vel = { x: 0, z: 0 };
  for (var i = 0; i < 3; i++) {
    var c = EL.cars[i], s = EL.s - i * 15 * EL.dir; s = clamp(s, 0, EL.len); var p = elPos(s); c.s = s;
    c.mesh.position.set(p.x, EL.y + 0.2, p.z); c.mesh.rotation.y = Math.atan2(p.dx * EL.dir, p.dz * EL.dir);
    c.p = p;
    if (i === 0) { EL.vel.x = p.dx * EL.speed * EL.dir; EL.vel.z = p.dz * EL.speed * EL.dir; }
  }
  EL.winMat.emissiveIntensity = BUILD_UNIFORMS.night.value * 1.2;
}
// returns train car under point if standing on roof
function trainUnder(x, z, y) {
  for (var i = 0; i < EL.cars.length; i++) {
    var c = EL.cars[i], m = c.mesh.position, p = c.p; if (!p) continue;
    var dx = x - m.x, dz = z - m.z, along = dx * p.dx + dz * p.dz, side = -dx * p.dz + dz * p.dx;
    if (Math.abs(along) < 7.2 && Math.abs(side) < 1.8) return { car: c, top: EL.y + 0.2 + 3.75, inside: y < EL.y + 3.9 && y > EL.y - 0.5 };
  }
  return null;
}

/* ---------------- traffic ---------------- */
var TRAFFIC = { cars: [], max: IS_MOBILE ? 22 : 36 };
var CAR_TYPES = {
  sedan: { L: 4.4, W: 1.9, H: 1.45, cols: [0xd02a2a, 0x2a5ad0, 0xe0e0e0, 0x222222, 0x8a8a90, 0x2a8a4a, 0xe0a020, 0x6a2a8a] },
  hatch: { L: 3.8, W: 1.8, H: 1.5, cols: [0xff6a20, 0x5ac0e0, 0xf0f0f0, 0xc02a5a] },
  taxi: { L: 4.6, W: 1.9, H: 1.5, cols: [0xf0c020] },
  bus: { L: 11, W: 2.6, H: 3.2, cols: [0xf0f0f0] },
  truck: { L: 7, W: 2.4, H: 3.0, cols: [0xe0e0e0, 0x8a2a2a, 0x2a4a8a] },
  police: { L: 4.8, W: 1.95, H: 1.5, cols: [0x15151a] },
  icecream: { L: 5.5, W: 2.2, H: 2.8, cols: [0xffb0d0] }
};
var _carGeoCache = {};
function carGeometry(type, col) {
  var k = type + '_' + col; if (_carGeoCache[k]) return _carGeoCache[k];
  var T = CAR_TYPES[type], L = T.L, W = T.W, H = T.H, p = [];
  function B(w, h, d, x, y, z, c) { p.push({ g: gBox(w, h, d), m: M4(x, y, z), c: c }); }
  var wheel = gCyl(0.38, 0.38, 0.28, 10);
  if (type === 'bus' || type === 'truck' || type === 'icecream') {
    B(W, H - 0.5, L, 0, 0.55 + (H - 0.5) / 2, 0, col);
    if (type === 'bus') { B(W + 0.02, 0.8, L - 1.6, 0, H - 0.6, -0.3, 0x223344); B(W + 0.03, 0.3, L, 0, 1.2, 0, 0x1f2f5a); B(W - 0.4, 0.9, 0.05, 0, H - 0.6, L / 2 + 0.01, 0x334455); B(1.4, 0.35, 0.06, 0, H - 0.05, L / 2 + 0.02, 0x111111); }
    if (type === 'truck') { B(W, 1.2, 1.8, 0, 2.6 - 1.0, L / 2 - 0.9, 0x3a3a3a); B(W - 0.2, 0.7, 0.05, 0, 2.3, L / 2 + 0.01, 0x334455); }
    if (type === 'icecream') { B(W + 0.02, 0.9, 2.4, 0, 1.9, 0, 0x332233); B(0.6, 0.6, 0.6, 0, H + 0.2, 0, 0xffe0f0); }
  } else {
    B(W, H * 0.48, L, 0, 0.35 + H * 0.24, 0, col);
    B(W * 0.86, H * 0.42, L * 0.5, 0, 0.35 + H * 0.48 + H * 0.21, -L * 0.05, col);
    B(W * 0.87, H * 0.32, L * 0.46, 0, 0.35 + H * 0.48 + H * 0.2, -L * 0.05, 0x1e2a38);
    if (type === 'taxi') B(0.6, 0.25, 0.3, 0, 0.35 + H * 0.9 + 0.12, -L * 0.05, 0xffffff);
    if (type === 'police') { B(W + 0.01, H * 0.2, L * 0.5, 0, 0.35 + H * 0.3, 0, 0xffffff); B(1.1, 0.18, 0.3, 0, 0.35 + H * 0.9 + 0.1, -L * 0.05, 0x333333); }
  }
  B(0.35, 0.18, 0.05, -W / 2 + 0.3, 0.75, L / 2 + 0.01, 0xfff0b0); B(0.35, 0.18, 0.05, W / 2 - 0.3, 0.75, L / 2 + 0.01, 0xfff0b0);
  B(0.35, 0.18, 0.05, -W / 2 + 0.3, 0.75, -L / 2 - 0.01, 0xff2020); B(0.35, 0.18, 0.05, W / 2 - 0.3, 0.75, -L / 2 - 0.01, 0xff2020);
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (q) { p.push({ g: wheel, m: M4(q[0] * (W / 2 - 0.05), 0.38, q[1] * (L / 2 - 0.9), 0, 0, PI / 2), c: 0x151515 }); });
  _carGeoCache[k] = mergeParts(p); return _carGeoCache[k];
}
function makeCarMesh(type, col) {
  var g = carGeometry(type, col), me = new THREE.Mesh(g, toon(0xffffff, { vc: true })); outlineScaled(me, 0.08);
  var grp = new THREE.Group(); grp.add(me); grp.userData.body = me;
  if (type === 'police') { var lb = new THREE.Mesh(gBox(0.45, 0.16, 0.25), basic(0xff2020)); lb.position.set(-0.28, 0.35 + 1.5 * 0.9 + 0.2, -0.24); var lb2 = new THREE.Mesh(gBox(0.45, 0.16, 0.25), basic(0x2040ff)); lb2.position.set(0.28, lb.position.y, -0.24); grp.add(lb); grp.add(lb2); grp.userData.lights = [lb, lb2]; }
  return grp;
}
function spawnCar(near, opts) {
  opts = opts || {};
  var type = opts.type || (Math.random() < 0.08 ? 'bus' : Math.random() < 0.1 ? 'truck' : Math.random() < 0.12 ? 'taxi' : Math.random() < 0.06 ? 'icecream' : Math.random() < 0.3 ? 'hatch' : 'sedan');
  var T = CAR_TYPES[type], col = opts.col || pick(T.cols);
  var axis = Math.random() < 0.5 ? 0 : 1, dir = Math.random() < 0.5 ? 1 : -1, x, z, tries = 0;
  do {
    var ang = Math.random() * TAU, r = opts.r || rand(90, 220);
    var px = near.x + Math.cos(ang) * r, pz = near.z + Math.sin(ang) * r;
    if (axis === 0) { z = nearestOf(ZROADS, pz); x = clamp(px, -540, 600); } else { x = nearestOf(XROADS, px); z = clamp(pz, -780, 780); }
    tries++;
  } while ((blocked(x, z) || inRiver(x, z)) && tries < 10);
  if (tries >= 10) return null;
  var car = { type: type, T: T, axis: axis, dir: dir, road: axis === 0 ? z : x, along: axis === 0 ? x : z, speed: rand(8, 13), vmax: type === 'bus' ? 9 : rand(10, 15), state: 'drive', mesh: makeCarMesh(type, col), hp: type === 'bus' ? 120 : 60, col: col, id: Math.random() };
  if (opts.chase) { car.vmax = 22; car.chase = true; }
  car.lane = 3.6;
  placeCar(car); scene.add(car.mesh); TRAFFIC.cars.push(car); return car;
}
function nearestOf(arr, v) { var b = arr[0]; for (var i = 1; i < arr.length; i++) if (Math.abs(arr[i] - v) < Math.abs(b - v)) b = arr[i]; return b; }
function placeCar(c) {
  var lane = c.dir * c.lane;
  if (c.axis === 0) { c.x = c.along; c.z = c.road + lane; c.yaw = c.dir > 0 ? PI / 2 : -PI / 2; }
  else { c.z = c.along; c.x = c.road - lane; c.yaw = c.dir > 0 ? 0 : PI; }
  c.mesh.position.set(c.x, c.y || 0, c.z); c.mesh.rotation.set(0, c.yaw, 0);
}
function updateTraffic(dt, center) {
  var cars = TRAFFIC.cars;
  // spawn/despawn
  if (!GAME.hollow && cars.filter(function (c) { return c.state === 'drive'; }).length < TRAFFIC.max && Math.random() < 0.3) spawnCar(center);
  for (var i = cars.length - 1; i >= 0; i--) {
    var c = cars[i];
    var far = dist2(c.x, c.z, center.x, center.z) > 300 * 300;
    if ((far && !c.keep) || c.remove) { scene.remove(c.mesh); cars.splice(i, 1); continue; }
    if (GAME.hollow && c.state === 'drive') continue; // frozen moment
    if (c.state === 'drive') {
      // slow for car ahead / player
      var target = c.frozenEngine > 0 ? 0 : c.vmax;
      if (c.frozenEngine > 0) { c.frozenEngine -= dt; if (Math.random() < 0.3) emit(c.x, 1.2, c.z, 1, { color: 0xcfffff, speed: 1, grav: -1, life: 0.6 }); }
      for (var j = 0; j < cars.length; j++) { if (i === j) continue; var o = cars[j]; if (o.state !== 'drive' && o.state !== 'stopped' && o.state !== 'wreck') continue;
        var dx = o.x - c.x, dz = o.z - c.z, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), ahead = dx * fx + dz * fz, lat = Math.abs(-dx * fz + dz * fx);
        if (ahead > 0 && ahead < 12 && lat < 2.2) target = Math.min(target, Math.max(0, (ahead - 6) * 1.5)); }
      if (PLAYER && !PLAYER.phasing && PLAYER.pos.y < 2.5) { var pdx = PLAYER.pos.x - c.x, pdz = PLAYER.pos.z - c.z, fx2 = Math.sin(c.yaw), fz2 = Math.cos(c.yaw), pa = pdx * fx2 + pdz * fz2, pl = Math.abs(-pdx * fz2 + pdz * fx2); if (pa > 0 && pa < 9 && pl < 2) { target = Math.min(target, 0); if (!c.honk || c.honk < 0) { AUDIO.play('horn', 0.6); c.honk = 4; } } }
      if (c.honk) c.honk -= dt;
      if (c.chase) target = c.vmax;
      c.speed = lerp(c.speed, target, dt * 2);
      var prev = c.along; c.along += c.speed * c.dir * dt;
      // intersection crossing
      var roads = c.axis === 0 ? XROADS : ZROADS;
      for (var r = 0; r < roads.length; r++) {
        var rv = roads[r] + (c.axis === 0 ? 0 : 0);
        if ((prev - rv) * (c.along - rv) <= 0 && prev !== rv) {
          var lim = c.axis === 0 ? [-540, 600] : [-780, 780];
          var atEnd = (c.along + c.dir * 60 > lim[1] + 1) || (c.along + c.dir * 60 < lim[0] - 1);
          var nx = c.axis === 0 ? rv : c.road, nz = c.axis === 0 ? c.road : rv;
          var aheadBlocked = c.axis === 0 ? blocked(rv + c.dir * 30, c.road) || inRiver(rv + c.dir * 30, c.road) : blocked(c.road, rv + c.dir * 30);
          if (atEnd || aheadBlocked || Math.random() < 0.28) {
            var ndir = Math.random() < 0.5 ? 1 : -1;
            var nb = c.axis === 0 ? blocked(nx, nz + ndir * 30) || nz + ndir * 60 > 781 || nz + ndir * 60 < -781 : blocked(nx + ndir * 30, nz) || nx + ndir * 60 > 601 || nx + ndir * 60 < -541;
            if (nb) ndir = -ndir;
            c.axis = 1 - c.axis; c.road = c.axis === 0 ? nz : nx; c.along = c.axis === 0 ? nx : nz; c.dir = ndir;
          }
          break;
        }
      }
      placeCar(c);
    } else if (c.state === 'lifted') {
      // positioned by player
    } else if (c.state === 'thrown' || c.state === 'tumble') {
      c.vy -= 25 * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt;
      c.mesh.rotation.x += c.spin * dt; c.mesh.rotation.z += c.spin * 0.6 * dt;
      var hitWall = insideSolid(c.x, c.y + 0.8, c.z);
      if (c.y <= 0 || hitWall) {
        if (c.y <= 0) c.y = 0;
        carImpact(c);
        c.state = 'wreck'; c.wreckT = 25; c.vx = c.vz = 0; c.mesh.rotation.x = Math.round(c.mesh.rotation.x / PI) * PI; c.mesh.rotation.z = 0;
        if (Math.abs(c.mesh.rotation.x % TAU) > 1) c.y = c.T.H * 0.9;
      }
      c.mesh.position.set(c.x, c.y, c.z);
    } else if (c.state === 'wreck') {
      c.wreckT -= dt; if (Math.random() < 0.08) emit(c.x, c.y + 1.2, c.z, 1, { color: 0x555555, speed: 1, grav: -2, life: 1.5, size: 0.6 });
      if (c.wreckT < 0 && far) c.remove = true;
    }
    if (c.mesh.userData.lights) { var on = Math.sin(GAME.time * 12) > 0; c.mesh.userData.lights[0].visible = on; c.mesh.userData.lights[1].visible = !on; }
  }
}
function carImpact(c) {
  var p = new V3(c.x, c.y + 0.5, c.z);
  emit(c.x, c.y + 0.5, c.z, 26, { colors: [0xffe14a, 0xff7a20, 0x555555, 0xffffff], speed: 9, life: 0.8, size: 0.4 });
  sfxWord('CRASH!', p, 1.4); AUDIO.play('slam', 0.8); camShake(0.6);
  damageArea(c.x, c.z, 5, 60 * (hasPerk('titan') ? 1.6 : 1), { knock: 14, src: 'car', up: 8 });
  breakPropsNear(c.x, c.z, 5);
  GAME.addHeat(c.x, c.z, 1);
}
function carUnder(x, z, y) { for (var i = 0; i < TRAFFIC.cars.length; i++) { var c = TRAFFIC.cars[i]; if (c.state === 'lifted' || c.state === 'thrown') continue; var dx = x - c.x, dz = z - c.z, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), a = dx * fx + dz * fz, l = -dx * fz + dz * fx; if (Math.abs(a) < c.T.L / 2 && Math.abs(l) < c.T.W / 2) return c; } return null; }
function collideCars(p, r, h) {
  var res = null;
  for (var i = 0; i < TRAFFIC.cars.length; i++) {
    var c = TRAFFIC.cars[i]; if (c.state === 'lifted' || c.state === 'thrown') continue;
    var top = (c.y || 0) + c.T.H; if (p.y >= top - 0.2 || p.y + h < (c.y || 0)) continue;
    var dx = p.x - c.x, dz = p.z - c.z, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), a = dx * fx + dz * fz, l = -dx * fz + dz * fx;
    var ha = c.T.L / 2 + r, hl = c.T.W / 2 + r;
    if (Math.abs(a) < ha && Math.abs(l) < hl) {
      var pa = ha - Math.abs(a), pl = hl - Math.abs(l);
      if (pa < pl) a = Math.sign(a) * ha; else l = Math.sign(l) * hl;
      p.x = c.x + a * fx - l * fz; p.z = c.z + a * fz + l * fx; res = c;
    }
  }
  return res;
}

/* ---------------- pedestrians spawning points ---------------- */
function sidewalkPoint(near, rmin, rmax) {
  for (var t = 0; t < 12; t++) {
    var ang = Math.random() * TAU, r = rand(rmin, rmax), px = near.x + Math.cos(ang) * r, pz = near.z + Math.sin(ang) * r;
    var x, z, axis = Math.random() < 0.5 ? 0 : 1;
    if (axis === 0) { z = nearestOf(ZROADS, pz) + (Math.random() < 0.5 ? 9.5 : -9.5); x = clamp(px, -545, 605); }
    else { x = nearestOf(XROADS, px) + (Math.random() < 0.5 ? 9.5 : -9.5); z = clamp(pz, -785, 785); }
    if (blocked(x, z) || inRiver(x, z) || insideSolid(x, 1, z)) continue;
    return { x: x, z: z, axis: axis };
  }
  return null;
}

/* ---------------- day / night & weather ---------------- */
var ENV = { time: 17.5, rate: 1 / 40, weather: 'clear', wT: 240, rainAmt: 0, snowAmt: 0, fogAmt: 0, season: 'winter', lantern: null };
function buildWeather() {
  var N = IS_MOBILE ? 500 : 1100, g = new THREE.BufferGeometry(), p = new Float32Array(N * 6);
  for (var i = 0; i < N; i++) { var x = rand(-40, 40), y = rand(0, 40), z = rand(-40, 40); p[i * 6] = x; p[i * 6 + 1] = y; p[i * 6 + 2] = z; p[i * 6 + 3] = x + 0.1; p[i * 6 + 4] = y - 1.2; p[i * 6 + 5] = z; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  ENV.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xaaccff, transparent: true, opacity: 0.5, fog: false })); ENV.rain.frustumCulled = false; scene.add(ENV.rain); ENV.rainN = N;
  var sg = new THREE.BufferGeometry(), sp = new Float32Array(N * 3); for (i = 0; i < N; i++) { sp[i * 3] = rand(-40, 40); sp[i * 3 + 1] = rand(0, 40); sp[i * 3 + 2] = rand(-40, 40); }
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  ENV.snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.25, transparent: true, opacity: 0.9, fog: false })); ENV.snow.frustumCulled = false; scene.add(ENV.snow);
}
function setWeather(w) { ENV.weather = w; ENV.wT = rand(180, 320); if (GAME.state === 'play') toast('<b>WEATHER:</b> ' + { clear: 'Clear skies', rain: 'Rain. Running water weakens your powers!', snow: 'Snow is falling', fog: 'Thick fog rolling in' }[w], w === 'rain' ? 'blue' : ''); }
var _c1 = new THREE.Color(), _c2 = new THREE.Color();
function updateEnv(dt) {
  if (!GAME.timeFrozen) ENV.time = (ENV.time + dt * ENV.rate) % 24;
  var t = ENV.time, sunA = (t - 6) / 12 * PI; // 6am rise, 6pm set
  var sy = Math.sin(sunA), night = clamp(1 - (sy + 0.15) * 3, 0, 1);
  if (GAME.forceNight) night = 1;
  ENV.night = night; BUILD_UNIFORMS.night.value = night; POST.mat.uniforms.night.value = night;
  var sd = new V3(Math.cos(sunA) * 0.8, Math.max(sy, -0.3), 0.45).normalize();
  SKY.mat.uniforms.sunDir.value.copy(sd);
  var dusk = clamp(1 - Math.abs(sy) * 4, 0, 1) * (1 - night * 0.5);
  _c1.set(0x4a8ad0).lerp(_c2.set(0x1c2a66), night); _c1.lerp(_c2.set(0x6a4a8a), dusk * 0.6);
  SKY.mat.uniforms.top.value.copy(_c1);
  _c1.set(0xcfe4f0).lerp(_c2.set(0x3a3a78), night); _c1.lerp(_c2.set(0xff9a5a), dusk * 0.8);
  if (ENV.weather === 'rain' || ENV.weather === 'fog') _c1.lerp(_c2.set(0x8a9098), 0.5 * (1 - night));
  SKY.mat.uniforms.bot.value.copy(_c1); SKY.mat.uniforms.night.value = night;
  scene.fog.color.copy(_c1);
  SKY.sun.position.copy(sd).multiplyScalar(300).add(PLAYER ? PLAYER.pos : new V3()); SKY.sun.target.position.copy(PLAYER ? PLAYER.pos : new V3());
  SKY.sun.intensity = night > 0.5 ? 0.25 : 0.95 * (1 - night) * (ENV.weather === 'clear' ? 1 : 0.6);
  SKY.sun.color.set(night > 0.5 ? 0x8aa0ff : dusk > 0.3 ? 0xffb07a : 0xfff2d0);
  SKY.hemi.intensity = lerp(0.75, 0.5, night); SKY.hemi.color.set(night > 0.5 ? 0x6a7aaa : 0xcfe8ff);
  SKY.stars.material.opacity = night * (ENV.weather === 'clear' ? 1 : 0.2);
  SKY.mesh.position.copy(camera.position); SKY.stars.position.copy(camera.position);
  // weather
  if (!GAME.weatherLock) { ENV.wT -= dt; if (ENV.wT < 0) setWeather(pick(['clear', 'clear', 'rain', 'snow', 'fog'])); }
  ENV.rainAmt = lerp(ENV.rainAmt, ENV.weather === 'rain' ? 1 : 0, dt * 0.5);
  ENV.snowAmt = lerp(ENV.snowAmt, ENV.weather === 'snow' ? 1 : 0, dt * 0.5);
  ENV.fogAmt = lerp(ENV.fogAmt, ENV.weather === 'fog' ? 1 : (PLAYER && districtAt(PLAYER.pos.x, PLAYER.pos.z) === 'prison' ? 0.7 : 0), dt * 0.5);
  var far = lerp(QUALITY === 0 ? 420 : 650, 160, ENV.fogAmt) * (GAME.hollow ? 0.7 : 1);
  scene.fog.far = lerp(scene.fog.far, far - ENV.rainAmt * 150, dt * 2); scene.fog.near = scene.fog.far * 0.2;
  ENV.rain.visible = ENV.rainAmt > 0.02; ENV.rain.material.opacity = ENV.rainAmt * 0.5;
  ENV.snow.visible = ENV.snowAmt > 0.02; ENV.snow.material.opacity = ENV.snowAmt;
  if (ENV.rain.visible) { var rp = ENV.rain.geometry.attributes.position.array; for (var i = 0; i < ENV.rainN; i++) { var k = i * 6; rp[k + 1] -= 45 * dt; rp[k + 4] -= 45 * dt; if (rp[k + 1] < 0) { rp[k + 1] = 40; rp[k + 4] = 38.8; } } ENV.rain.geometry.attributes.position.needsUpdate = true; ENV.rain.position.set(camera.position.x, camera.position.y - 20, camera.position.z); }
  if (ENV.snow.visible) { var sp = ENV.snow.geometry.attributes.position.array; for (i = 0; i < ENV.rainN; i++) { sp[i * 3 + 1] -= 3 * dt; sp[i * 3] += Math.sin(GAME.time + i) * dt * 0.5; if (sp[i * 3 + 1] < 0) sp[i * 3 + 1] = 40; } ENV.snow.geometry.attributes.position.needsUpdate = true; ENV.snow.position.set(camera.position.x, camera.position.y - 20, camera.position.z); }
  AUDIO.setAmb('rain', ENV.rainAmt * 0.12);
  WATER.mat.uniforms.time.value = GAME.time; WATER.mat.uniforms.night.value = night;
  WATER.mat.uniforms.ice.value = lerp(WATER.mat.uniforms.ice.value, WATER.ice ? 1 : 0, dt * 2);
  if (PROPS.types.lamp && PROPS.types.lamp.mesh) { /* lamps glow via emissive points */ }
  LAMPGLOW.forEach(function (m) { m.material.opacity = night * 0.9; });
}
var LAMPGLOW = [];
function buildLampGlow() {
  // additive sprites at lamp heads (instanced as Points for perf)
  var it = PROPS.types.lamp.items, g = new THREE.BufferGeometry(), p = new Float32Array(it.length * 3);
  it.forEach(function (l, i) { var dx = Math.sin(l.ry) * 1.4, dz = Math.cos(l.ry) * 1.4; p[i * 3] = l.x + dx; p[i * 3 + 1] = l.y + 6.7; p[i * 3 + 2] = l.z + dz; });
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  var tex = canvasTex(64, 64, function (c) { var gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,240,190,1)'); gr.addColorStop(0.3, 'rgba(255,220,150,0.6)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); });
  var pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 5, map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  scene.add(pts); LAMPGLOW.push(pts);
}

/* ---------------- neon signs & landmark dressing ---------------- */
var NEON = [];
function neonSign(txt, col, x, y, z, ry, w) {
  var tex = textSpriteTex(txt, { w: 512, h: 128, font: 'bold 72px Impact, Arial Black', fill: col, stroke: '#111', lw: 6 });
  var m = new THREE.Mesh(new THREE.PlaneGeometry(w || 8, (w || 8) / 4), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  m.position.set(x, y, z); m.rotation.y = ry || 0; scene.add(m); NEON.push(m);
  var glow = new THREE.Mesh(new THREE.PlaneGeometry((w || 8) * 1.15, (w || 8) / 3.2), basic(new THREE.Color(col).getHex(), { add: true, op: 0.3 })); glow.position.copy(m.position); glow.position.add(new V3(Math.sin(ry || 0) * -0.05, 0, Math.cos(ry || 0) * -0.05)); glow.rotation.y = ry || 0; scene.add(glow); NEON.push(glow);
  return m;
}
function dressLandmarks() {
  // cheesesteak shops on opposite corners
  LM.steaks.forEach(function (s, i) {
    addBldg(s.x + (i ? 12 : -12), s.z + (i ? 12 : -12), 18, 18, 7, i ? 0xf0e0a0 : 0xe0e0e0, 3);
    neonSign(s.name, s.col, s.x + (i ? 12 : -12), 8.6, s.z + (i ? 2.9 : -2.9), i ? 0 : PI, 12);
  });
  // corner store signs
  STORES.forEach(function (st) { neonSign(st.name, pick(['#ff4a4a', '#5ff2e0', '#ffe14a', '#7aff6a']), st.x, 4.2, st.z + 1.0, PI, 5); });
  // City Hall clock faces
  var ct = textSpriteTex('XII', { w: 128, h: 128, font: 'bold 30px serif', fill: '#222', stroke: '#fff', lw: 1 });
  var cm = new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, function (g) { g.fillStyle = '#f8f0d8'; g.beginPath(); g.arc(64, 64, 60, 0, TAU); g.fill(); g.lineWidth = 6; g.strokeStyle = '#3a2a1a'; g.stroke(); for (var i = 0; i < 12; i++) { g.save(); g.translate(64, 64); g.rotate(i / 12 * TAU); g.fillStyle = '#222'; g.fillRect(-2, -56, 4, 10); g.restore(); } }) });
  LM.clockHands = [];
  [[0, 5.05, 0], [PI, -5.05, 0], [PI / 2, 0, 5.05], [-PI / 2, 0, -5.05]].forEach(function (f) {
    var face = new THREE.Mesh(new THREE.CircleGeometry(3.6, 20), cm); face.rotation.y = f[0]; face.position.set(LM.clock.x + f[2], LM.clock.y, LM.clock.z + f[1]); scene.add(face);
    var hh = new THREE.Mesh(gBox(0.3, 2.2, 0.1), basic(0x111111)); hh.geometry = geo('hand1', function () { var g = new THREE.BoxGeometry(0.3, 2.2, 0.1); g.translate(0, 1.1, 0); return g; }); var mh = new THREE.Mesh(geo('hand2', function () { var g = new THREE.BoxGeometry(0.2, 3.2, 0.1); g.translate(0, 1.6, 0); return g; }), basic(0x111111));
    [hh, mh].forEach(function (h) { h.position.copy(face.position); h.rotation.y = f[0]; h.translateZ(0.08); scene.add(h); });
    LM.clockHands.push([hh, mh]);
  });
  // statue atop city hall
  var stat = makeHuman({ detail: 'lite', skin: 0x7a6a4a, top: 0x7a6a4a, bottom: 0x7a6a4a, shoes: 0x7a6a4a, hair: 'short', hairCol: 0x7a6a4a, h: 3 });
  stat.root.position.set(LM.cityhall.x, 98, LM.cityhall.z); scene.add(stat.root); animateHuman(stat, 'point', 1, 0); animateHuman(stat, 'point', 1, 0);
  // the bell
  var bell = new THREE.Mesh(gCyl(0.9, 1.5, 2.0, 14, 1), toon(0xa07030)); bell.position.set(LM.bell.x, 3.2, LM.bell.z - 8); outline(bell, 0.06); scene.add(bell);
  var crk = new THREE.Mesh(gBox(0.08, 1.6, 0.08), basic(0x1a1008)); crk.position.set(LM.bell.x + 0.3, 3.2, LM.bell.z - 6.6); crk.rotation.z = 0.2; scene.add(crk);
  addBldg(LM.bell.x, LM.bell.z - 8, 1.2, 1.2, 1.4, 0x3a2a1a, 2, true, 0.2);
  // boathouse light outlines
  LM.boathouses.forEach(function (b) {
    var lg = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(16.2, 11.2, 14.2)), new THREE.LineBasicMaterial({ color: 0xfff0a0 }));
    lg.position.set(b.x, 5.6, b.z); scene.add(lg); NEON.push(lg); b.lines = lg;
  });
  // ferry
  var fer = new THREE.Group(); var hull = new THREE.Mesh(mergeParts([{ g: gBox(8, 2, 18), m: M4(0, 1, 0), c: 0xffffff }, { g: gBox(7, 2.4, 9), m: M4(0, 3.2, -1), c: 0x2a4a8a }, { g: gBox(7.1, 0.8, 9.1), m: M4(0, 3.5, -1), c: 0x9ad0ff }, { g: gCyl(0.5, 0.5, 2, 8), m: M4(0, 5.4, -3), c: 0xd02a2a }]), toon(0xffffff, { vc: true })); outlineScaled(hull, 0.15); fer.add(hull);
  fer.position.set(690, 0, 0); scene.add(fer); LM.ferry = fer;
  // power lines between pylons
  var pts = []; LM.pylons.forEach(function (p, i) { var q = LM.pylons[(i + 1) % 4]; for (var k = -1; k <= 1; k++) { pts.push(new V3(p.x + k * 3.5, 26, p.z), new V3(q.x + k * 3.5, 26, q.z)); } });
  var pl = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x222222 })); scene.add(pl); LM.powerLines = pl;
  // Mimi's legal walls (mural sites with ghost boy art appear later)
  LM.mimiWalls = [];
  var picks = [[-90, -545], [-210, -490], [30, -630], [150, -510], [-330, -630], [-270, 120], [-30, 240], [210, -690]];
  picks.forEach(function (p, i) { LM.mimiWalls.push({ x: p[0], z: p[1], i: i }); });
  // prison gate fog lights
  var gl = new THREE.Mesh(gSph(0.6, 8, 6), basic(0x88ffee)); gl.position.set(LM.prison.x, 22, LM.prison.z + 80); scene.add(gl);
  // Hollow Step beacons
  ROOFPTS.forEach(function (r, i) {
    var b = new THREE.Mesh(gCyl(0.6, 0.6, 30, 8, 1), basic(0x5ff2e0, { add: true, op: 0.35 })); b.position.set(r.x, r.y + 15, r.z); scene.add(b); r.beacon = b; r.id = i;
    r.name = DISTRICTS[districtAt(r.x, r.z)].name.split(' /')[0] + ' ROOF ' + (i + 1);
  });
}

/* ---------------- the Hollow (mirror world) ---------------- */
var HOLLOW = {};
function buildHollow() {
  var grp = new THREE.Group(); grp.visible = false; scene.add(grp); HOLLOW.group = grp;
  // upside-down buildings in the sky
  var talls = BLD.list.filter(function (b) { return b.h > 25; }); var N = Math.min(talls.length, 160);
  var g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, -0.5, 0);
  var im = new THREE.InstancedMesh(g, toon(0x8a90a0, { op: 0.7 }), N), m = new THREE.Matrix4();
  for (var i = 0; i < N; i++) { var b = talls[Math.floor(i * talls.length / N)]; m.makeScale(b.w, b.h * 0.8, b.d); m.setPosition(b.x, 520, b.z); im.setMatrixAt(i, m); }
  grp.add(im); im.frustumCulled = false;
  // floating debris
  var dg = new THREE.InstancedMesh(geo('dodec', function () { return new THREE.DodecahedronGeometry(1, 0); }), toon(0x6a6a74), 120);
  HOLLOW.debris = []; for (i = 0; i < 120; i++) HOLLOW.debris.push({ x: rand(-120, 120), y: rand(8, 80), z: rand(-120, 120), s: rand(0.5, 3.5), r: rand(0, TAU), v: rand(0.1, 0.6) });
  grp.add(dg); HOLLOW.dmesh = dg; dg.frustumCulled = false;
  // frozen ghosts (frozen moments)
  HOLLOW.ghosts = [];
  for (i = 0; i < (IS_MOBILE ? 8 : 16); i++) {
    var r = randomCitizen(true); [r.mats.skin, r.mats.top, r.mats.bot, r.mats.shoe].forEach(function (mm) { mm.color.set(0xbfd8e8); mm.transparent = true; mm.opacity = 0.45; mm.emissive = new THREE.Color(0x2a4a5a); });
    animateHuman(r, pick(['walk', 'wave', 'scared', 'talk', 'photo', 'run']), 0.5, 4); animateHuman(r, 'idle', 0.0, 0);
    grp.add(r.root); HOLLOW.ghosts.push(r);
  }
}
function updateHollow(dt) {
  if (!HOLLOW.group.visible) return;
  var m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = PLAYER.pos;
  HOLLOW.debris.forEach(function (d, i) { d.r += d.v * dt; d.y += Math.sin(GAME.time * 0.5 + i) * dt * 0.5; e.set(d.r, d.r * 0.7, 0); q.setFromEuler(e); m.compose(new V3(p.x + d.x, d.y, p.z + d.z), q, new V3(d.s, d.s, d.s)); HOLLOW.dmesh.setMatrixAt(i, m); });
  HOLLOW.dmesh.instanceMatrix.needsUpdate = true;
  HOLLOW.ghosts.forEach(function (g, i) { var a = i / HOLLOW.ghosts.length * TAU + 0.3, r = 18 + (i % 4) * 9; var gx = Math.floor((p.x + Math.cos(a) * r) / 30) * 30 + 9, gz = Math.floor((p.z + Math.sin(a) * r) / 30) * 30 + 9; g.root.position.set(gx, groundAt(gx, gz, 200), gz); g.root.rotation.y = a * 3; });
}

/* ---------------- main generate (async, with progress) ---------------- */
function generateWorld(progress, done) {
  var steps = [
    ['Laying out the streets...', function () { definePropTypes(); genLandmarks(); }],
    ['Raising rowhouses in Point Breeze...', function () {
      for (var i = 0; i < XROADS.length; i++) for (var j = 0; j < ZROADS.length; j++) {
        var cx = XROADS[i] + 30, cz = ZROADS[j] + 30; if (cx > 600 || cz > 790) continue;
        var res = genBlock(cx, cz);
        if (cx === -270 && cz === 330 && res && res.a) { var h = res.a[3]; LM.nana = { x: h.door.x, z: h.door.z, house: h }; }
      }
      if (!LM.nana) LM.nana = { x: -270, z: 312 };
    }],
    ['Painting murals in North Philly...', function () { genStreetProps(); buildEl(); }],
    ['Building the skyline...', function () { drawGroundMap(); buildBuildings(); }],
    ['Filling the rivers...', function () { buildWater(); buildSky(); buildWeather(); }],
    ['Placing hydrants, lamps and stoops...', function () { dressLandmarks(); buildProps(); buildLampGlow(); }],
    ['Opening the Hollow...', function () { buildHollow(); }],
  ];
  var k = 0;
  function next() {
    if (k >= steps.length) { done(); return; }
    progress(k / steps.length, steps[k][0]);
    setTimeout(function () { try { steps[k][1](); } catch (e) { console.error(e); progress(k / steps.length, 'Error: ' + e.message); throw e; } k++; next(); }, 30);
  }
  next();
}
