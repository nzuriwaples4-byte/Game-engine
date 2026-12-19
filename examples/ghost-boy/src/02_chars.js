/* =====================================================================
   CHARACTERS: humanoid rig builder, faces, hair, cast presets, suits
   ===================================================================== */
var SKIN = { dee: 0x5a3820, deeGhost: 0x6f7f8c, nana: 0x4e3020, keys: 0xd9b48c, lil: 0x5e3a22, mimi: 0xb07a52 };
var SKIN_TONES = [0x3b2416, 0x4e3020, 0x5e3a22, 0x7a4a2c, 0x8d5a36, 0xa56e45, 0xb07a52, 0xc58c62, 0xd9a77a, 0xe8c09a, 0xf1d0b0, 0xd2b48c];
var HAIR_COLS = [0x111111, 0x1d140e, 0x2e1d12, 0x4a2f1b, 0x7a5532, 0xb08850, 0xd6c49a, 0x999999, 0xdddddd, 0x6a1e14];

// Build a jointed humanoid from cylinders + spheres. spec fields documented inline.
function makeHuman(spec) {
  spec = spec || {};
  var full = spec.detail !== 'lite';
  var H = spec.h || 1;            // height scale
  var Wd = spec.w || 1;           // girth
  var skinM = uniqToon(spec.skin || 0x8d5a36);
  var topM = uniqToon(spec.top || 0x777777), botM = uniqToon(spec.bottom || 0x222233), shoeM = uniqToon(spec.shoes || 0xeeeeee);
  var gloveL = spec.gloveL !== undefined ? uniqToon(spec.gloveL) : skinM, gloveR = spec.gloveR !== undefined ? uniqToon(spec.gloveR) : skinM;
  var sleeveLow = spec.shortSleeve ? skinM : topM;
  var OT = 0.018; // outline thickness
  var root = new THREE.Group();
  var body = new THREE.Group(); root.add(body); body.scale.set(H * Wd, H, H * Wd);
  var r = { root: root, body: body, spec: spec, mats: { skin: skinM, top: topM, bot: botM, shoe: shoeM, gl: gloveL, gr: gloveR, low: sleeveLow }, parts: {}, face: {}, meshes: [], cur: {}, phase: 0, t: 0, expr: 'neutral', talk: 0 };
  function M(g, m, parent, x, y, z, ol) { var me = new THREE.Mesh(g, m); me.position.set(x || 0, y || 0, z || 0); parent.add(me); if (ol && full !== false) outline(me, ol === true ? OT : ol); else if (ol && !full && ol !== 'f') outline(me, OT); r.meshes.push(me); return me; }
  var hips = new THREE.Group(); hips.position.y = 0.9; body.add(hips); r.parts.hips = hips;
  M(gSph(0.17, 10, 8), botM, hips, 0, 0, 0, true).scale.set(1, 0.6, 0.75);
  var spine = new THREE.Group(); hips.add(spine); r.parts.spine = spine;
  var torso = M(gLimb(0.15, 0.2, 0.52, full ? 10 : 7), topM, spine, 0, 0, 0, true); torso.rotation.x = PI; torso.scale.z = 0.72; r.parts.torsoMesh = torso;
  if (spec.belly) { M(gSph(0.19, 10, 8), topM, spine, 0, 0.2, 0.04, true).scale.set(1, 0.9, 0.85); }
  if (spec.chest) { M(gSph(0.08, 8, 6), topM, spine, -0.07, 0.36, 0.09).scale.set(1, 0.8, 0.7); M(gSph(0.08, 8, 6), topM, spine, 0.07, 0.36, 0.09).scale.set(1, 0.8, 0.7); }
  var chest = new THREE.Group(); chest.position.y = 0.42; spine.add(chest); r.parts.chest = chest;
  M(gSph(0.205, 10, 7), topM, spine, 0, 0.47, 0, true).scale.set(1, 0.42, 0.72);
  var neck = new THREE.Group(); neck.position.y = 0.53; spine.add(neck); r.parts.neck = neck;
  M(gCyl(0.05, 0.055, 0.1, 7), skinM, neck, 0, 0.04, 0);
  var head = new THREE.Group(); head.position.y = 0.1; neck.add(head); r.parts.head = head;
  var hs = spec.headScale || 1; head.scale.setScalar(hs);
  var skull = M(gSph(0.13, full ? 16 : 10, full ? 12 : 8), skinM, head, 0, 0.1, 0, true); skull.scale.set(spec.roundFace ? 1.08 : 1, 1.12, 1.02); r.parts.skull = skull;
  // jaw
  M(gSph(0.1, 10, 7), skinM, head, 0, 0.03, 0.03).scale.set(1, 0.7, 0.9);
  // ears
  M(gSph(0.028, 6, 5), skinM, head, -0.128, 0.09, 0); M(gSph(0.028, 6, 5), skinM, head, 0.128, 0.09, 0);
  // face
  var face = new THREE.Group(); head.add(face); r.face.g = face;
  var eyeW = toon(0xffffff), iris = spec.eyes || 0x3a2210, irisL = spec.eyeL !== undefined ? spec.eyeL : iris;
  var eL = M(gSph(0.027, 8, 6), eyeW, face, -0.047, 0.115, 0.108); var eR = M(gSph(0.027, 8, 6), eyeW, face, 0.047, 0.115, 0.108);
  eL.scale.set(1, spec.eyeH || 1.15, 0.6); eR.scale.set(1, spec.eyeH || 1.15, 0.6);
  // note: character's LEFT is +x when facing +z? we face +z, so character's left = +x
  var pL = M(gSph(0.015, 6, 5), toon(irisL), face, 0.047, 0.114, 0.124); var pR = M(gSph(0.015, 6, 5), toon(iris), face, -0.047, 0.114, 0.124);
  r.face.eyes = [eL, eR]; r.face.pupils = [pL, pR];
  if (full) {
    var browM = toon(spec.brow || 0x111111);
    var bL = M(gBox(0.055, 0.013, 0.014), browM, face, 0.05, 0.158, 0.118); var bR = M(gBox(0.055, 0.013, 0.014), browM, face, -0.05, 0.158, 0.118);
    r.face.brows = [bL, bR];
    if (spec.scar) { M(gBox(0.006, 0.03, 0.016), skinM, face, -0.05, 0.158, 0.121); }
    M(gSph(0.02, 6, 5), skinM, face, 0, 0.075, 0.128).scale.set(1.2, 0.9, 1); // nose
    var mouth = new THREE.Group(); mouth.position.set(0, 0.03, 0.118); face.add(mouth); r.face.mouth = mouth;
    var mM = toon(0x2a0a0a);
    var mc = M(gBox(0.05, 0.01, 0.012), mM, mouth, 0, 0, 0); var ml = M(gBox(0.018, 0.008, 0.012), mM, mouth, 0.03, 0, -0.002); var mr = M(gBox(0.018, 0.008, 0.012), mM, mouth, -0.03, 0, -0.002);
    r.face.mc = mc; r.face.ml = ml; r.face.mr = mr;
    var teeth = M(gBox(0.04, 0.008, 0.008), toon(0xffffff), mouth, 0, 0.004, 0.004); teeth.visible = false; r.face.teeth = teeth;
    if (spec.missingTooth) { M(gBox(0.008, 0.009, 0.009), mM, mouth, 0.004, 0.004, 0.006); }
    if (spec.freckles) { var fm = toon(0x6a3a20); for (var fi = 0; fi < 6; fi++) M(gSph(0.004, 4, 3), fm, face, (fi % 3 - 1) * 0.015 + (fi < 3 ? -0.05 : 0.05), 0.085 + (fi % 2) * 0.008, 0.115); }
    if (spec.lips) { M(gBox(0.045, 0.008, 0.01), toon(spec.lips), mouth, 0, -0.008, 0.002); }
  }
  // hair
  buildHair(r, spec.hair || 'short', spec.hairCol !== undefined ? spec.hairCol : 0x111111, head, full);
  // arms
  function arm(side) {
    var s = side; // +1 = left (x+), -1 = right
    var sh = new THREE.Group(); sh.position.set(0.215 * s, 0.46, 0); spine.add(sh);
    var ur = spec.armR || 0.05;
    M(gSph(ur * 1.35, 8, 6), topM, sh, 0, 0, 0, true);
    M(gLimb(ur * 1.15, ur, 0.28, full ? 8 : 6), topM, sh, 0, 0, 0, true);
    var el = new THREE.Group(); el.position.y = -0.28; sh.add(el);
    if (full) M(gSph(ur, 7, 5), sleeveLow, el, 0, 0, 0);
    M(gLimb(ur, ur * 0.8, 0.26, full ? 8 : 6), sleeveLow, el, 0, 0, 0, true);
    var hand = M(gSph(ur * 0.95, 8, 6), s > 0 ? gloveL : gloveR, el, 0, -0.29, 0, true); hand.scale.set(0.9, 1.15, 0.7);
    return { sh: sh, el: el, hand: hand };
  }
  var aL = arm(1), aR = arm(-1); r.parts.armL = aL; r.parts.armR = aR;
  function leg(side) {
    var s = side;
    var hp = new THREE.Group(); hp.position.set(0.095 * s, -0.02, 0); hips.add(hp);
    var lr = spec.legR || 0.075;
    M(gLimb(lr * (spec.wideLeg ? 1.25 : 1.1), lr * (spec.wideLeg ? 1.2 : 0.85), 0.42, full ? 8 : 6), botM, hp, 0, 0, 0, true);
    var kn = new THREE.Group(); kn.position.y = -0.42; hp.add(kn);
    if (full) M(gSph(lr * 0.85, 7, 5), botM, kn, 0, 0, 0);
    M(gLimb(lr * (spec.wideLeg ? 1.25 : 0.85), lr * (spec.wideLeg ? 1.35 : 0.65), 0.41, full ? 8 : 6), botM, kn, 0, 0, 0, true);
    var ft = M(gBox(0.1, 0.075, 0.24), shoeM, kn, 0, -0.43, 0.045, false); outlineScaled(ft, 0.015);
    if (spec.lightShoes) { var sole = M(gBox(0.102, 0.02, 0.242), toon(0xff40a0, { em: 0xff40a0, ei: 1 }), kn, 0, -0.46, 0.045); r.lightSoles = r.lightSoles || []; r.lightSoles.push(sole); }
    else M(gBox(0.104, 0.022, 0.244), toon(spec.sole || 0xffffff), kn, 0, -0.462, 0.045);
    return { hp: hp, kn: kn, foot: ft };
  }
  r.parts.legL = leg(1); r.parts.legR = leg(-1);
  // accessory mount groups (rebuilt by suits / outfits)
  r.acc = new THREE.Group(); root.add(r.acc);
  r.mount = { head: new THREE.Group(), chest: new THREE.Group(), back: new THREE.Group(), hips: new THREE.Group(), handL: new THREE.Group(), handR: new THREE.Group(), elL: new THREE.Group(), elR: new THREE.Group(), shL: new THREE.Group(), shR: new THREE.Group(), knL: new THREE.Group(), knR: new THREE.Group(), face: new THREE.Group(), world: new THREE.Group() };
  head.add(r.mount.head); head.add(r.mount.face); chest.add(r.mount.chest); chest.add(r.mount.back); hips.add(r.mount.hips);
  aL.hand.add(r.mount.handL); aR.hand.add(r.mount.handR); aL.el.add(r.mount.elL); aR.el.add(r.mount.elR); aL.sh.add(r.mount.shL); aR.sh.add(r.mount.shR);
  r.parts.legL.kn.add(r.mount.knL); r.parts.legR.kn.add(r.mount.knR); root.add(r.mount.world);
  r.outfit = new THREE.Group(); root.add(r.outfit);
  if (spec.extras) spec.extras(r);
  // shadow blob
  var sh = new THREE.Mesh(geo('shadowblob', function () { var g = new THREE.CircleGeometry(0.45, 14); g.rotateX(-PI / 2); return g; }), basic(0x000000, { op: 0.3 }));
  sh.position.y = 0.03; sh.scale.setScalar(H * Wd * (spec.shadow || 1)); root.add(sh); r.shadow = sh;
  root.userData.bubH = 2.0 * H;
  root.userData.rig = r;
  return r;
}

function buildHair(r, style, col, head, full) {
  var hm = toon(col), g = new THREE.Group(); head.add(g); r.hair = g; r.hairBits = [];
  function cap(sc, y) { var m = new THREE.Mesh(gSph(0.138, 12, 8, 0), hm); m.position.y = y || 0.12; m.scale.set(sc[0], sc[1], sc[2]); g.add(m); if (full) outline(m, 0.012); return m; }
  switch (style) {
    case 'twists':
      cap([1.0, 0.95, 1.0], 0.115).scale.set(1, 0.9, 1);
      for (var i = 0; i < 14; i++) {
        var a = i / 14 * TAU, rr = (i % 2) ? 0.06 : 0.035;
        var tw = new THREE.Mesh(gCyl(0.016, 0.022, 0.08, 5), hm); tw.position.set(Math.cos(a) * rr, 0.24, Math.sin(a) * rr - 0.005);
        tw.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); g.add(tw); r.hairBits.push(tw); tw.userData.base = tw.rotation.clone();
      }
      var ctr = new THREE.Mesh(gCyl(0.018, 0.022, 0.09, 5), hm); ctr.position.set(0, 0.25, 0); g.add(ctr); r.hairBits.push(ctr); ctr.userData.base = ctr.rotation.clone();
      break;
    case 'silver': cap([1.03, 0.85, 1.05], 0.13); break;
    case 'messy': cap([1.04, 1, 1.06], 0.13); for (i = 0; i < 9; i++) { var s = new THREE.Mesh(gCone(0.03, 0.09, 5), hm); s.position.set(rand(-0.08, 0.08), 0.23, rand(-0.08, 0.06)); s.rotation.set(rand(-0.6, 0.6), 0, rand(-0.6, 0.6)); g.add(s); } var fr = new THREE.Mesh(gBox(0.2, 0.04, 0.05), hm); fr.position.set(0, 0.2, 0.1); fr.rotation.x = 0.4; g.add(fr); break;
    case 'hightop': cap([1.02, 0.9, 1.02], 0.12); var ht = new THREE.Mesh(gCyl(0.12, 0.13, 0.1, 10), hm); ht.position.y = 0.24; g.add(ht); if (full) outline(ht, 0.01); break;
    case 'puff': cap([1.05, 0.95, 1.05], 0.13); var pf = new THREE.Mesh(gSph(0.13, 10, 8), hm); pf.position.set(0, 0.29, -0.05); pf.scale.set(1.1, 0.95, 1); g.add(pf); if (full) outline(pf, 0.014);
      for (i = 0; i < 10; i++) { var cu = new THREE.Mesh(gSph(0.045, 6, 5), hm); var aa = i / 10 * TAU; cu.position.set(Math.cos(aa) * 0.12, 0.29 + Math.sin(aa * 2) * 0.05, -0.05 + Math.sin(aa) * 0.11); g.add(cu); }
      var sc2 = new THREE.Mesh(gTorus(0.08, 0.018), toon(0xff5a9a)); sc2.position.set(0, 0.19, -0.03); sc2.rotation.x = PI / 2 - 0.3; g.add(sc2); break;
    case 'slick': cap([1.02, 0.8, 1.05], 0.14); var sl = new THREE.Mesh(gSph(0.12, 10, 6), hm); sl.position.set(0, 0.22, -0.02); sl.scale.set(0.9, 0.45, 1.25); g.add(sl); break;
    case 'spikes': for (i = 0; i < 16; i++) { var sp = new THREE.Mesh(gCone(0.035, 0.3, 5), toon(0xffffff, { em: 0xddeeff, ei: 0.6 })); var b = i / 16 * TAU; sp.position.set(Math.cos(b) * 0.07, 0.3, Math.sin(b) * 0.07); sp.rotation.set(Math.sin(b) * 0.35, 0, -Math.cos(b) * 0.35); g.add(sp); r.hairBits.push(sp); } cap([1.02, 0.9, 1.02], 0.12); break;
    case 'bun': cap([1.02, 0.9, 1.04], 0.12); var bn = new THREE.Mesh(gSph(0.07, 8, 6), hm); bn.position.set(0, 0.24, -0.08); g.add(bn); break;
    case 'long': cap([1.05, 0.95, 1.08], 0.12); var lg = new THREE.Mesh(gLimb(0.12, 0.14, 0.3, 10), hm); lg.position.set(0, 0.15, -0.05); lg.scale.z = 0.6; g.add(lg); break;
    case 'braids': cap([1.03, 0.92, 1.04], 0.12); for (i = 0; i < 6; i++) { var br = new THREE.Mesh(gLimb(0.018, 0.015, 0.28, 5), hm); br.position.set(-0.08 + i * 0.032, 0.12, -0.11); g.add(br); } break;
    case 'bald': break;
    case 'buzz': cap([1.0, 0.85, 1.0], 0.11); break;
    default: cap([1.02, 0.88, 1.03], 0.12);
  }
}

/* ---------------- expressions & procedural animation ---------------- */
var EXPR = {
  neutral: { b: 0, by: 0, m: 0, mw: 1 }, smile: { b: 0.1, by: 0.004, m: 1, mw: 1.1 }, angry: { b: -0.5, by: -0.008, m: -0.6, mw: 0.9 },
  scared: { b: 0.5, by: 0.012, m: -0.4, mw: 0.7, open: 0.6 }, sad: { b: 0.45, by: 0.002, m: -0.8, mw: 0.9 }, smirk: { b: 0.15, by: 0, m: 0.5, mw: 1, side: 1 },
  shock: { b: 0.4, by: 0.014, m: 0, mw: 0.6, open: 1 }, grin: { b: -0.2, by: 0, m: 1.2, mw: 1.3, teeth: 1 }, determined: { b: -0.3, by: -0.004, m: 0, mw: 1 }
};
function setExpr(r, name) { r.expr = EXPR[name] ? name : 'neutral'; }
function applyFace(r, dt) {
  if (!r.face.brows) return;
  var e = EXPR[r.expr] || EXPR.neutral;
  r.face.brows[0].rotation.z = lerp(r.face.brows[0].rotation.z, -e.b, dt * 10);
  r.face.brows[1].rotation.z = lerp(r.face.brows[1].rotation.z, e.b, dt * 10);
  r.face.brows[0].position.y = r.face.brows[1].position.y = lerp(r.face.brows[0].position.y, 0.158 + e.by, dt * 10);
  var tk = r.talk > 0 ? Math.abs(Math.sin(r.t * 18)) * 0.9 : 0;
  var open = Math.max(e.open || 0, tk);
  r.face.mc.scale.y = 1 + open * 2.5; r.face.mc.scale.x = e.mw;
  r.face.ml.rotation.z = e.m * 0.6 + (e.side || 0) * 0.3; r.face.mr.rotation.z = -e.m * 0.6 + (e.side ? 0.1 : 0);
  r.face.ml.position.y = e.m * 0.006; r.face.mr.position.y = e.m * 0.006 * (e.side ? 0.2 : 1);
  if (r.face.teeth) r.face.teeth.visible = !!e.teeth;
  // blink
  var bl = (Math.sin(r.t * 0.9 + r.spec.seed || 0) > 0.985) ? 0.1 : 1;
  r.face.eyes[0].scale.y = r.face.eyes[1].scale.y = (r.spec.eyeH || 1.15) * bl;
}

// pose targets: [spineX, spineY, headX, shLX, shLZ, elL, shRX, shRZ, elR, hpLX, knL, hpRX, knR, hipsY]
function poseTargets(state, ph, t, r) {
  var s = Math.sin(ph), c = Math.cos(ph), P = { sx: 0, sy: 0, sz: 0, hx: 0, hy: 0, lsx: 0, lsz: 0.12, le: -0.15, rsx: 0, rsz: -0.12, re: -0.15, lhx: 0, lk: 0, rhx: 0, rk: 0, hy: 0, lean: 0 };
  switch (state) {
    case 'idle': P.hy = Math.sin(t * 2) * 0.008; P.lsx = Math.sin(t * 2) * 0.03; P.rsx = -P.lsx; P.sx = 0.03; break;
    case 'walk': P.lhx = s * 0.5; P.rhx = -s * 0.5; P.lk = Math.max(0, -c) * 0.6; P.rk = Math.max(0, c) * 0.6; P.lsx = -s * 0.4; P.rsx = s * 0.4; P.hy = Math.abs(c) * 0.03; P.sx = 0.05; break;
    case 'run': P.lhx = s * 0.9; P.rhx = -s * 0.9; P.lk = Math.max(0, -c) * 1.3 + 0.2; P.rk = Math.max(0, c) * 1.3 + 0.2; P.lsx = -s * 0.9; P.rsx = s * 0.9; P.le = -1.3; P.re = -1.3; P.hy = Math.abs(c) * 0.06; P.sx = 0.22; break;
    case 'sprint': P.lhx = s * 1.2; P.rhx = -s * 1.2; P.lk = Math.max(0, -c) * 1.7 + 0.3; P.rk = Math.max(0, c) * 1.7 + 0.3; P.lsx = -s * 1.2; P.rsx = s * 1.2; P.le = -1.5; P.re = -1.5; P.hy = Math.abs(c) * 0.08; P.sx = 0.4; break;
    case 'jump': P.lhx = -0.9; P.lk = 1.4; P.rhx = 0.3; P.rk = 0.4; P.lsx = -2.6; P.rsx = 0.6; P.lsz = 0.4; P.sx = 0.1; break;
    case 'fall': P.lhx = -0.3; P.lk = 0.5; P.rhx = 0.2; P.rk = 0.3; P.lsx = -0.5; P.rsx = -0.5; P.lsz = 1.0; P.rsz = -1.0; break;
    case 'glide': P.sx = 1.25; P.hx = -1.0; P.lsz = 1.4; P.rsz = -1.4; P.lsx = 0.2; P.rsx = 0.2; P.le = -0.1; P.re = -0.1; P.lhx = 0.15 + Math.sin(t * 3) * 0.1; P.rhx = 0.15 - Math.sin(t * 3) * 0.1; P.lk = 0.3; P.rk = 0.3; break;
    case 'dash': P.sx = 1.4; P.hx = -1.1; P.lsx = 0.9; P.rsx = 0.9; P.lsz = 0.2; P.rsz = -0.2; P.lhx = 0.3; P.rhx = 0.3; break;
    case 'float': P.hy = Math.sin(t * 2.4) * 0.05; P.lhx = 0.2; P.rhx = 0.1; P.lk = 0.5; P.rk = 0.6; P.lsz = 0.5 + Math.sin(t * 2) * 0.1; P.rsz = -0.5 - Math.sin(t * 2) * 0.1; break;
    case 'wallrun': P.lhx = s * 1.2 - 0.8; P.rhx = -s * 1.2 - 0.8; P.lk = 1.2; P.rk = 1.2; P.lsx = -2.5 - s * 0.4; P.rsx = -2.5 + s * 0.4; P.sx = -0.3; P.hx = -0.5; break;
    case 'climb': P.lhx = -0.8 + s * 0.5; P.rhx = -0.8 - s * 0.5; P.lk = 1.2; P.rk = 1.2; P.lsx = -2.6 + s * 0.4; P.rsx = -2.6 - s * 0.4; P.hx = -0.4; break;
    case 'slide': P.sx = -0.7; P.lhx = -1.4; P.lk = 0.1; P.rhx = -1.0; P.rk = 1.3; P.lsx = -0.5; P.lsz = 0.8; P.rsz = -0.4; P.hy = -0.55; break;
    case 'vault': P.sx = 0.6; P.lhx = -1.2; P.lk = 1.5; P.rhx = -1.2; P.rk = 1.5; P.lsx = -1.0; P.rsx = -1.0; break;
    case 'punchL': P.sy = -0.6; P.lsx = -1.55; P.le = 0; P.rsx = -0.8; P.re = -1.8; P.lhx = -0.3; P.rhx = 0.3; P.rk = 0.2; break;
    case 'punchR': P.sy = 0.6; P.rsx = -1.55; P.re = 0; P.lsx = -0.8; P.le = -1.8; P.lhx = 0.3; P.rhx = -0.3; P.lk = 0.2; break;
    case 'kick': P.sx = -0.3; P.rhx = -1.6; P.rk = 0.1; P.lsz = 0.8; P.rsz = -0.8; P.lk = 0.2; break;
    case 'spin': P.sy = TAU * ((t * 3) % 1); P.lsz = 1.4; P.rsz = -1.4; P.le = 0; P.re = 0; break;
    case 'heavy': P.sy = 0.9; P.sx = 0.3; P.rsx = -1.4; P.rsz = -0.3; P.re = -0.2; P.lsx = -0.4; P.le = -1.6; P.lhx = -0.6; P.lk = 0.5; P.rhx = 0.4; break;
    case 'uppercut': P.sx = -0.35; P.rsx = -3.0; P.re = -0.5; P.lsx = 0.3; P.le = -1.2; P.lhx = -0.4; P.lk = 0.6; P.rhx = 0.2; break;
    case 'slam': P.sx = 0.8; P.lsx = -3.0; P.rsx = -3.0; P.le = -0.3; P.re = -0.3; P.lhx = -1.0; P.rhx = -1.0; P.lk = 1.5; P.rk = 1.5; break;
    case 'blast': P.lsx = -1.5; P.rsx = -1.5; P.lsz = -0.2; P.rsz = 0.2; P.le = 0; P.re = 0; P.lhx = -0.3; P.rk = 0.3; break;
    case 'lift': P.lsx = -2.9; P.rsx = -2.9; P.lsz = 0.3; P.rsz = -0.3; P.le = -0.4; P.re = -0.4; P.lk = 0.3; P.rk = 0.3; break;
    case 'throw': P.sy = -0.7; P.rsx = -2.0; P.lsx = -1.0; P.re = 0; P.le = 0; P.lhx = -0.5; P.rk = 0.4; break;
    case 'hurt': P.sx = -0.35; P.hx = -0.4; P.lsx = 0.4; P.rsx = 0.4; P.lsz = 0.6; P.rsz = -0.6; P.lk = 0.3; break;
    case 'stun': P.sx = 0.2 + Math.sin(t * 5) * 0.1; P.sy = Math.sin(t * 3) * 0.3; P.hx = 0.4; P.lsz = 0.2; P.rsz = -0.2; P.lk = 0.3; P.rk = 0.3; P.hy = -0.05; break;
    case 'down': P.sx = -1.5; P.hy = -0.75; P.lsz = 1.4; P.rsz = -1.4; P.lhx = -1.5; P.rhx = -1.5; break;
    case 'ko': P.sx = -1.55; P.hy = -0.8; P.lsz = 1.6; P.rsz = -1.2; P.lhx = -1.6; P.rhx = -1.4; P.lk = 0.2; break;
    case 'frozen': break;
    case 'sit': P.lhx = -1.55; P.rhx = -1.55; P.lk = 1.55; P.rk = 1.55; P.hy = -0.42; P.lsx = -0.4; P.rsx = -0.4; P.le = -1.0; P.re = -1.0; P.sx = 0.15; break;
    case 'cheer': P.lsx = -3.0 + Math.sin(t * 8) * 0.2; P.rsx = -3.0 - Math.sin(t * 8) * 0.2; P.lsz = 0.3; P.rsz = -0.3; P.le = -0.2; P.re = -0.2; P.hy = Math.abs(Math.sin(t * 8)) * 0.06; break;
    case 'wave': P.rsx = -2.8; P.rsz = -0.4 + Math.sin(t * 9) * 0.35; P.re = -0.6; break;
    case 'photo': P.lsx = -1.4; P.rsx = -1.4; P.le = -1.4; P.re = -1.4; P.lsz = -0.4; P.rsz = 0.4; P.hx = 0.1; break;
    case 'paint': P.rsx = -1.9 + Math.sin(t * 4) * 0.4; P.rsz = -0.3 + Math.cos(t * 4) * 0.3; P.re = -0.3; P.lsx = -0.3; P.le = -1.2; break;
    case 'talk': P.rsx = -0.4 + Math.sin(t * 3) * 0.2; P.re = -1.2; P.lsx = -0.1; P.hy = Math.sin(t * 2) * 0.006; P.sy = Math.sin(t * 1.3) * 0.1; break;
    case 'pose': P.lsx = -0.1; P.lsz = 0.9; P.le = -2.2; P.rsx = -0.1; P.rsz = -0.9; P.re = -2.2; P.lhx = 0.1; P.rhx = -0.15; P.sx = -0.05; P.hx = -0.15; break;
    case 'victory': P.rsx = -3.1; P.re = 0; P.lsx = -0.2; P.lsz = 0.9; P.le = -2.0; P.lhx = -0.1; P.rhx = 0.2; P.hx = -0.3; break;
    case 'crouch': P.lhx = -1.2; P.rhx = -0.6; P.lk = 1.8; P.rk = 1.9; P.hy = -0.35; P.sx = 0.5; P.lsx = -0.6; P.rsx = -0.3; P.le = -1.0; break;
    case 'dance': P.sy = Math.sin(t * 6) * 0.5; P.lsx = -1.5 + Math.sin(t * 6) * 1.0; P.rsx = -1.5 - Math.sin(t * 6) * 1.0; P.lsz = 0.8; P.rsz = -0.8; P.lk = Math.max(0, Math.sin(t * 6)) * 0.8; P.rk = Math.max(0, -Math.sin(t * 6)) * 0.8; P.hy = Math.abs(Math.sin(t * 6)) * 0.08; break;
    case 'scared': P.lsx = -2.2; P.rsx = -2.2; P.le = -2.2; P.re = -2.2; P.lsz = -0.3; P.rsz = 0.3; P.sx = 0.2; P.hx = 0.3; P.lk = 0.3; P.rk = 0.3; break;
    case 'think': P.rsx = -1.0; P.re = -2.4; P.rsz = 0.3; P.lsx = -0.5; P.le = -1.6; P.lsz = -0.4; P.hx = 0.15; break;
    case 'point': P.rsx = -1.6; P.re = 0; P.rsz = 0.1; break;
    case 'carry': P.lsx = -1.2; P.rsx = -1.2; P.le = -1.2; P.re = -1.2; P.lsz = -0.3; P.rsz = 0.3; break;
    case 'grab': P.lsx = -1.5; P.rsx = -1.5; P.le = -0.4; P.re = -0.4; P.sx = 0.3; break;
    case 'swing': P.sy = Math.sin(t * 6) * 1.2; P.rsx = -1.7; P.lsx = -1.7; P.le = -0.6; P.re = -0.6; break;
    case 'aim': P.rsx = -1.55; P.re = -0.05; P.lsx = -1.5; P.lsz = -0.5; P.le = -0.9; P.sy = 0.25; break;
  }
  return P;
}
function animateHuman(r, state, dt, speed) {
  r.t += dt; r.phase += dt * (speed || 6);
  if (r.talk > 0) r.talk -= dt;
  if (state === 'frozen') { applyFace(r, 0); return; }
  var P = poseTargets(state, r.phase, r.t, r), c = r.cur, k = Math.min(1, dt * (state === 'punchL' || state === 'punchR' || state === 'heavy' || state === 'uppercut' || state === 'kick' ? 26 : 12));
  function L(n, v) { c[n] = c[n] === undefined ? v : lerp(c[n], v, k); return c[n]; }
  var p = r.parts;
  p.spine.rotation.x = L('sx', P.sx); p.spine.rotation.y = L('sy', P.sy); p.spine.rotation.z = L('sz', P.sz);
  p.head.rotation.x = L('hx', P.hx); p.head.rotation.y = L('hhy', r.lookY || 0);
  p.armL.sh.rotation.x = L('lsx', P.lsx); p.armL.sh.rotation.z = L('lsz', P.lsz); p.armL.el.rotation.x = L('le', P.le);
  p.armR.sh.rotation.x = L('rsx', P.rsx); p.armR.sh.rotation.z = L('rsz', P.rsz); p.armR.el.rotation.x = L('re', P.re);
  p.legL.hp.rotation.x = L('lhx', P.lhx); p.legL.kn.rotation.x = L('lk', P.lk); p.legR.hp.rotation.x = L('rhx', P.rhx); p.legR.kn.rotation.x = L('rk', P.rk);
  p.hips.position.y = 0.9 + L('hy', P.hy);
  applyFace(r, dt);
  if (r.lightSoles) { var on = (Math.sin(r.t * 12) > 0) && (state === 'walk' || state === 'run' || state === 'sprint'); r.lightSoles.forEach(function (s) { s.material.emissiveIntensity = on ? 1.5 : 0.2; }); }
  if (r.cape) animateCape(r, dt, state);
}

/* ---------------- quadruped (Sludge Pup, Fuse, dogs) ---------------- */
function makeQuad(spec) {
  var root = new THREE.Group(), body = new THREE.Group(); root.add(body); var s = spec.s || 1; body.scale.setScalar(s);
  var m = spec.mat || toon(spec.col || 0x553322);
  var r = { root: root, body: body, legs: [], t: 0, phase: 0, quad: true, spec: spec };
  var torso = new THREE.Mesh(gSph(0.3, 10, 8), m); torso.scale.set(0.8, 0.75, 1.5); torso.position.y = 0.55; body.add(torso); outline(torso, 0.025);
  var head = new THREE.Group(); head.position.set(0, 0.78, 0.48); body.add(head); r.head = head;
  var hm = new THREE.Mesh(gSph(0.2, 10, 8), m); head.add(hm); outline(hm, 0.02);
  var sn = new THREE.Mesh(gSph(0.1, 8, 6), m); sn.position.set(0, -0.05, 0.17); sn.scale.set(1, 0.8, 1.2); head.add(sn);
  var em = toon(spec.eye || 0x7dff6a, { em: spec.eye || 0x7dff6a, ei: 1.5 });
  [-1, 1].forEach(function (k) { var e = new THREE.Mesh(gSph(0.04, 6, 5), em); e.position.set(k * 0.08, 0.05, 0.15); head.add(e);
    var ear = new THREE.Mesh(gCone(0.06, spec.cat ? 0.16 : 0.12, 4), m); ear.position.set(k * 0.11, 0.17, -0.02); ear.rotation.z = -k * 0.3; head.add(ear); });
  for (var i = 0; i < 4; i++) { var lg = new THREE.Group(); lg.position.set((i % 2 ? 1 : -1) * 0.17, 0.45, i < 2 ? 0.3 : -0.3); body.add(lg); var lm = new THREE.Mesh(gLimb(0.06, 0.045, 0.45, 6), m); lg.add(lm); outline(lm, 0.015); r.legs.push(lg); }
  var tail = new THREE.Group(); tail.position.set(0, 0.65, -0.45); body.add(tail); var tm = new THREE.Mesh(gLimb(0.04, 0.02, 0.4, 5), m); tm.rotation.x = -2.3; tail.add(tm); r.tail = tail;
  var sh = new THREE.Mesh(geo('shadowblob', function () { var g = new THREE.CircleGeometry(0.45, 14); g.rotateX(-PI / 2); return g; }), basic(0x000000, { op: 0.3 })); sh.position.y = 0.03; sh.scale.setScalar(s * 1.3); root.add(sh);
  root.userData.rig = r; root.userData.bubH = 1.4 * s;
  return r;
}
function animateQuad(r, state, dt, speed) {
  r.t += dt; r.phase += dt * (speed || 8);
  var run = state === 'walk' || state === 'run' || state === 'sprint';
  r.legs.forEach(function (l, i) { l.rotation.x = run ? Math.sin(r.phase + (i === 0 || i === 3 ? 0 : PI)) * 0.8 : 0; });
  r.tail.rotation.y = Math.sin(r.t * 8) * 0.5;
  r.body.position.y = run ? Math.abs(Math.sin(r.phase)) * 0.08 : (state === 'attack' ? 0.2 : 0);
}
function animateRig(r, state, dt, speed) { if (r.quad) animateQuad(r, state, dt, speed); else if (r.blob) animateBlob(r, state, dt); else animateHuman(r, state, dt, speed); }

/* ---------------- accessory helpers ---------------- */
function addMesh(parent, g, m, x, y, z, ol, rx, ry, rz) { var me = new THREE.Mesh(g, m); me.position.set(x || 0, y || 0, z || 0); if (rx || ry || rz) me.rotation.set(rx || 0, ry || 0, rz || 0); parent.add(me); if (ol) outline(me, ol === true ? 0.015 : ol); return me; }
function addBox(parent, w, h, d, m, x, y, z, ol, rx, ry, rz) { var me = addMesh(parent, gBox(w, h, d), m, x, y, z, false, rx, ry, rz); if (ol) outlineScaled(me, 0.012); return me; }
function clearGroup(g) { while (g.children.length) g.remove(g.children[0]); }
function beanie(r, cols) {
  var h = r.mount.head;
  var b = addMesh(h, gSph(0.145, 12, 8), toon(cols[0]), 0, 0.15, -0.005, 0.012); b.scale.set(1, 0.85, 1.03);
  var band1 = addMesh(h, gCyl(0.148, 0.15, 0.03, 14), toon(cols[1]), 0, 0.17, 0); var band2 = addMesh(h, gCyl(0.15, 0.152, 0.035, 14), toon(cols[2]), 0, 0.135, 0);
  addMesh(h, gCyl(0.153, 0.153, 0.04, 14), toon(cols[0]), 0, 0.1, 0, 0.01);
  addMesh(h, gSph(0.035, 6, 5), toon(cols[1]), 0, 0.29, 0);
}
function glasses(r, col, round) {
  var f = r.mount.face, m = toon(col || 0x111111);
  [-1, 1].forEach(function (k) { var g = addMesh(f, gTorus(0.032, 0.006, 4, 12), m, k * 0.048, 0.115, 0.125); });
  addBox(f, 0.03, 0.006, 0.006, m, 0, 0.12, 0.128);
  [-1, 1].forEach(function (k) { addBox(f, 0.006, 0.006, 0.12, m, k * 0.082, 0.12, 0.07); });
}
function hood(r, col) { var hd = addMesh(r.mount.chest, gTorus(0.13, 0.05, 6, 12), toon(col), 0, 0.12, -0.08, 0.012); hd.rotation.x = PI / 2 + 0.4; hd.scale.set(1, 1, 0.8); }
function makeCape(r, col, len, wid, pattern) {
  var g = new THREE.PlaneGeometry(wid || 0.5, len || 1.0, 4, 8); g.translate(0, -(len || 1.0) / 2, 0);
  var mat = uniqToon(col, { side: THREE.DoubleSide, map: pattern || null });
  var c = new THREE.Mesh(g, mat); c.position.set(0, 0.05, -0.15); r.mount.back.add(c);
  var o = new THREE.Mesh(g, outlineMat(0.012)); o.material = o.material.clone(); o.material.side = THREE.FrontSide; // thin edge
  r.cape = c; c.userData.base = g.attributes.position.array.slice(0);
  return c;
}
function animateCape(r, dt, state) {
  var c = r.cape, a = c.geometry.attributes.position, b = c.userData.base, t = r.t;
  var fast = state === 'run' || state === 'sprint' || state === 'glide' || state === 'dash' || state === 'fall';
  for (var i = 0; i < a.count; i++) {
    var y = b[i * 3 + 1], x = b[i * 3], d = -y;
    var wave = Math.sin(t * (fast ? 14 : 3) + d * 4 + x * 3) * 0.06 * d;
    a.array[i * 3 + 2] = b[i * 3 + 2] - d * (fast ? 0.8 : 0.15) + wave;
    a.array[i * 3 + 1] = y + (fast ? d * 0.35 : 0);
  }
  a.needsUpdate = true; c.geometry.computeVertexNormals();
}

/* ---------------- cast presets ---------------- */
var CAST = {};
CAST.dee = function () {
  var r = makeHuman({ skin: SKIN.dee, top: 0x8a8d94, bottom: 0x1c1c22, shoes: 0xeeeeee, hair: 'twists', hairCol: 0x120c08, eyes: 0x4a2a14, eyeL: 0x9a8a7a, scar: true, h: 0.98, w: 0.92, seed: 1, armR: 0.046, legR: 0.07 });
  r.isDee = true; return r;
};
CAST.nana = function () {
  var r = makeHuman({ skin: SKIN.nana, top: 0x1f2f5a, bottom: 0x5a4a6a, shoes: 0xb08aa0, hair: 'silver', hairCol: 0xd8d8de, eyes: 0x3a2010, h: 0.93, w: 1.12, belly: true, seed: 2, brow: 0xbbbbbb, lips: 0x6a3030 });
  glasses(r, 0x7a4a2a); var ch = r.mount.face; for (var i = 0; i < 9; i++) addMesh(ch, gSph(0.008, 4, 3), toon(pick([0xff4a4a, 0x4a8aff, 0xffe14a])), (i - 4) * 0.022, -0.02 - Math.abs(i - 4) * 0.01, 0.06 + Math.abs(i - 4) * 0.005);
  // cardigan front panels + jacket collar
  addBox(r.mount.chest, 0.1, 0.4, 0.02, toon(0xb04a5a), -0.07, -0.16, 0.14); addBox(r.mount.chest, 0.1, 0.4, 0.02, toon(0xb04a5a), 0.07, -0.16, 0.14);
  addBox(r.mount.chest, 0.3, 0.05, 0.2, toon(0x1f2f5a), 0, 0.06, 0, true);
  return r;
};
CAST.keys = function () {
  var r = makeHuman({ skin: SKIN.keys, top: 0x2a8a5a, bottom: 0x6a6a4a, shoes: 0x333344, hair: 'messy', hairCol: 0x0a0a0a, eyes: 0x1a1008, h: 0.95, w: 0.8, seed: 3, wideLeg: true, armR: 0.042, legR: 0.065 });
  glasses(r, 0x222222, true);
  var hp = addMesh(r.mount.chest, gTorus(0.12, 0.022, 6, 14, PI * 1.2), toon(0xe04a4a), 0, 0.12, 0.03, 0.01); hp.rotation.set(-1.2, 0, PI * 1.1);
  [-1, 1].forEach(function (k) { addMesh(r.mount.chest, gCyl(0.05, 0.05, 0.04, 10), toon(0x222222), k * 0.12, 0.1, 0.1, 0.01, 0, 0, PI / 2); });
  addBox(r.mount.back, 0.3, 0.36, 0.14, toon(0x3a3a6a), 0, -0.2, -0.2, true); // backpack
  addBox(r.mount.back, 0.02, 0.2, 0.02, toon(0xffe14a), 0.1, 0.0, -0.28); addBox(r.mount.back, 0.02, 0.2, 0.02, toon(0xff4a4a), -0.06, 0.0, -0.28);
  // cargo pockets
  addBox(r.parts.legL.hp, 0.06, 0.1, 0.1, toon(0x5a5a3a), 0.09, -0.25, 0); addBox(r.parts.legR.hp, 0.06, 0.1, 0.1, toon(0x5a5a3a), -0.09, -0.25, 0);
  return r;
};
CAST.lilman = function () {
  var r = makeHuman({ skin: SKIN.lil, top: 0x1f8a3a, bottom: 0x22222a, shoes: 0xffffff, hair: 'hightop', hairCol: 0x0e0a06, eyes: 0x3a2010, h: 0.66, w: 0.95, headScale: 1.25, roundFace: true, missingTooth: true, lightShoes: true, seed: 4, shortSleeve: true });
  setExpr(r, 'grin');
  // jersey number (no logos)
  var tx = textSpriteTex('8', { w: 64, h: 64, font: 'bold 50px Impact', fill: '#fff', stroke: '#000', lw: 4 });
  addMesh(r.mount.chest, new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshBasicMaterial({ map: tx, transparent: true }), 0, -0.14, 0.152);
  return r;
};
CAST.mimi = function () {
  var r = makeHuman({ skin: SKIN.mimi, top: 0x5a7ab0, bottom: 0x7a9ac8, shoes: 0xe04a7a, hair: 'puff', hairCol: 0x1a0e08, eyes: 0x2a1408, h: 0.95, w: 0.86, freckles: true, wideLeg: true, seed: 5, lips: 0x9a4a4a, chest: false, armR: 0.044, legR: 0.068 });
  var gold = toon(0xf0c040, { em: 0x705010, ei: 0.4 });
  [-1, 1].forEach(function (k) { addMesh(r.parts.head, gTorus(0.025, 0.005, 4, 12), gold, k * 0.13, 0.05, 0.01, false, 0, PI / 2, 0); });
  // cropped hoodie (pink) under denim jacket: front strip
  addBox(r.mount.chest, 0.14, 0.24, 0.02, toon(0xff8ab0), 0, -0.2, 0.145);
  // pins on jacket
  var pc = [0xff4a4a, 0xffe14a, 0x5ff2e0, 0xffffff, 0x9a5aff];
  for (var i = 0; i < 6; i++) addMesh(r.mount.chest, gCyl(0.018, 0.018, 0.01, 8), toon(pc[i % 5]), (i % 2 ? 0.1 : -0.1) + rand(-0.02, 0.02), -0.06 - Math.floor(i / 2) * 0.07, 0.14, false, PI / 2);
  // paint splatter dots on jacket & fingers
  for (i = 0; i < 8; i++) addMesh(r.mount.chest, gSph(0.012, 4, 3), toon(pick(pc)), rand(-0.17, 0.17), rand(-0.4, 0.0), 0.135);
  addMesh(r.mount.handR, gSph(0.02, 4, 3), toon(0x5ff2e0), 0, -0.03, 0.02); addMesh(r.mount.handL, gSph(0.02, 4, 3), toon(0xff4aa0), 0, -0.03, 0.02);
  return r;
};
CAST.tyrese = CAST.lilman;
// ---- villains ----
CAST.warden = function () {
  var r = makeHuman({ skin: 0xc8c0a8, top: 0x4a4a3a, bottom: 0x3a3a2e, shoes: 0x1a1a1a, hair: 'bald', eyes: 0x88ffee, h: 1.25, w: 0.78, seed: 6, brow: 0x555544, armR: 0.04 });
  var cap = addMesh(r.mount.head, gCyl(0.15, 0.15, 0.08, 12), toon(0x2e2e24), 0, 0.22, 0, 0.012); addBox(r.mount.head, 0.2, 0.015, 0.12, toon(0x1e1e18), 0, 0.185, 0.12);
  addMesh(r.mount.head, gCyl(0.02, 0.02, 0.01, 8), toon(0xb08a3a), 0, 0.22, 0.15, false, PI / 2);
  // cracks
  for (var i = 0; i < 5; i++) addBox(r.mount.face, 0.004, rand(0.04, 0.08), 0.004, toon(0x333333), rand(-0.08, 0.08), rand(0.02, 0.15), 0.13, false, 0, 0, rand(-0.6, 0.6));
  // chains
  var chm = toon(0x7a5a3a);
  for (i = 0; i < 10; i++) { addMesh(r.mount.hips, gTorus(0.03, 0.008, 4, 8), chm, -0.15 + Math.sin(i) * 0.02, -0.05 - i * 0.045, 0.05, false, 0, i % 2 ? PI / 2 : 0, 0); }
  for (i = 0; i < 8; i++) { addMesh(r.mount.handR, gTorus(0.03, 0.008, 4, 8), chm, 0, -0.05 - i * 0.045, 0, false, 0, i % 2 ? PI / 2 : 0, 0); }
  // keys ring
  var ring = addMesh(r.mount.hips, gTorus(0.06, 0.008, 4, 12), toon(0x9a8a4a), 0.17, -0.05, 0.05); for (i = 0; i < 5; i++) addBox(ring, 0.012, 0.07, 0.004, toon(0xa89a5a), Math.cos(i) * 0.05, -0.06, Math.sin(i) * 0.02, false, 0, 0, i * 0.3);
  r.face.pupils.forEach(function (p) { p.material = toon(0x88ffee, { em: 0x88ffee, ei: 1.5 }); });
  return r;
};
CAST.turnkey = function () {
  var r = makeHuman({ skin: 0xaaa898, top: 0x3a3a30, bottom: 0x2e2e26, shoes: 0x111111, hair: 'bald', eyes: 0x88ffee, h: 1.1, w: 1.35, belly: true, seed: 7 });
  var ring = addMesh(r.mount.handR, gTorus(0.4, 0.035, 6, 20), toon(0x8a7a3a), 0, -0.4, 0, 0.012); ring.rotation.y = PI / 2;
  for (var i = 0; i < 6; i++) { var a = i / 6 * TAU; addBox(ring, 0.05, 0.25, 0.02, toon(0xa89a5a), Math.cos(a) * 0.4, Math.sin(a) * 0.4 - 0.12, 0, true); }
  addMesh(r.mount.head, gCyl(0.15, 0.15, 0.08, 12), toon(0x2e2e24), 0, 0.22, 0, 0.012);
  return r;
};
CAST.wooder = function () {
  var root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  var wm = new THREE.MeshToonMaterial({ color: 0x3a6a5a, gradientMap: GRAD, transparent: true, opacity: 0.72, emissive: new THREE.Color(0x0a2a20) });
  var r = { root: root, body: body, blob: true, t: 0, phase: 0, parts: {}, spec: {}, blobs: [] };
  var tor = new THREE.Mesh(gSph(0.7, 14, 10), wm); tor.position.y = 1.3; tor.scale.set(1, 1.3, 0.9); body.add(tor); outline(tor, 0.03); r.blobs.push(tor);
  var hd = new THREE.Mesh(gSph(0.42, 12, 9), wm); hd.position.y = 2.5; body.add(hd); outline(hd, 0.03); r.blobs.push(hd); r.parts.head = hd;
  var ge = toon(0x7dff6a, { em: 0x7dff6a, ei: 2 });
  [-1, 1].forEach(function (k) { addMesh(hd, gSph(0.07, 6, 5), ge, k * 0.15, 0.05, 0.36); });
  r.arms = [];
  [-1, 1].forEach(function (k) { var a = new THREE.Group(); a.position.set(k * 0.75, 1.8, 0); body.add(a); var am = new THREE.Mesh(gLimb(0.2, 0.28, 1.2, 9), wm); a.add(am); outline(am, 0.025); a.rotation.z = k * 0.4; r.arms.push(a); });
  var base = new THREE.Mesh(gCyl(0.6, 1.0, 0.7, 12), wm); base.position.y = 0.35; body.add(base); outline(base, 0.03);
  // junk inside
  var cart = addBox(tor, 0.35, 0.25, 0.45, toon(0x9a9aa0), 0.1, -0.1, 0); cart.rotation.set(0.4, 0.6, 0.2);
  addMesh(tor, gTorus(0.2, 0.07, 6, 12), toon(0x1a1a1a), -0.2, 0.25, 0.1, false, 0.5, 0.3, 0);
  for (var i = 0; i < 4; i++) { var f = addMesh(tor, gSph(0.07, 6, 4), toon(0xc0b070), rand(-0.4, 0.4), rand(-0.5, 0.5), rand(-0.3, 0.3)); f.scale.set(2, 0.7, 0.6); f.userData.fish = i; r.blobs.push(f); }
  var sh = new THREE.Mesh(geo('shadowblob', function () { var g = new THREE.CircleGeometry(0.45, 14); g.rotateX(-PI / 2); return g; }), basic(0x000000, { op: 0.3 })); sh.position.y = 0.03; sh.scale.setScalar(3); root.add(sh);
  r.mat = wm; root.userData.rig = r; root.userData.bubH = 3.2;
  return r;
};
function animateBlob(r, state, dt) {
  r.t += dt; var t = r.t;
  r.blobs.forEach(function (b, i) { if (b.userData.fish !== undefined) { b.position.x = Math.sin(t + i) * 0.35; b.position.y = Math.cos(t * 0.7 + i) * 0.4; b.rotation.y = t + i; } else { b.scale.x = (i === 0 ? 1 : 1) * (1 + Math.sin(t * 3 + i) * 0.04); } });
  r.arms.forEach(function (a, i) { a.rotation.x = state === 'attack' ? -1.5 + Math.sin(t * 10) * 0.3 : Math.sin(t * 2 + i * 2) * 0.3; });
  r.body.position.y = Math.sin(t * 2) * 0.05;
}
CAST.sally = function () {
  var r = makeHuman({ skin: 0xe8f0ff, top: 0x6aaad0, bottom: 0xe8f0ff, shoes: 0xffffff, hair: 'spikes', eyes: 0xffffaa, h: 0.95, w: 0.82, seed: 8, lips: 0x88aaff });
  var skirt = addMesh(r.parts.hips, gCyl(0.16, 0.42, 0.55, 14), toon(0x6aaad0), 0, -0.25, 0, 0.015);
  for (var i = 0; i < 12; i++) addMesh(skirt, gSph(0.03, 5, 4), toon(0xffffff), Math.cos(i) * 0.3, rand(-0.2, 0.2), Math.sin(i) * 0.3);
  r.face.pupils.forEach(function (p) { p.material = toon(0xffffaa, { em: 0xffff66, ei: 2 }); p.scale.setScalar(1.4); });
  addBox(r.mount.chest, 0.3, 0.03, 0.22, toon(0xffffff), 0, 0.03, 0);
  return r;
};
CAST.collector = function (suit) {
  var r = makeHuman({ skin: 0xe0c0a0, top: 0xf2f2f2, bottom: 0xf2f2f2, shoes: 0x111111, hair: 'slick', hairCol: 0xc8c8d0, eyes: 0x4a6a8a, eyeL: 0xff3040, gloveL: 0x111111, gloveR: 0x111111, h: 1.05, w: 1.0, seed: 9, brow: 0x999999 });
  addBox(r.mount.chest, 0.06, 0.32, 0.02, toon(0x222222), 0, -0.18, 0.15); // tie
  addMesh(r.mount.face, gTorus(0.032, 0.008, 4, 12), toon(0x444444, { em: 0xff2030, ei: 0.8 }), 0.047, 0.115, 0.125);
  r.face.pupils[0].material = toon(0xff2030, { em: 0xff2030, ei: 2 });
  if (suit) { // containment suit
    var am = toon(0xe8e8ee), tm = toon(0x20d0c0, { em: 0x20d0c0, ei: 1 });
    addBox(r.mount.chest, 0.55, 0.45, 0.4, am, 0, -0.15, 0, true); addBox(r.mount.chest, 0.3, 0.06, 0.02, tm, 0, -0.1, 0.21);
    addMesh(r.mount.shL, gSph(0.14, 8, 6), am, 0, 0, 0, true); addMesh(r.mount.shR, gSph(0.14, 8, 6), am, 0, 0, 0, true);
    addBox(r.mount.elL, 0.16, 0.3, 0.16, am, 0, -0.15, 0, true); addBox(r.mount.elR, 0.16, 0.3, 0.16, am, 0, -0.15, 0, true);
    addBox(r.mount.knL, 0.16, 0.35, 0.18, am, 0, -0.2, 0, true); addBox(r.mount.knR, 0.16, 0.35, 0.18, am, 0, -0.2, 0, true);
    addBox(r.mount.back, 0.36, 0.4, 0.18, am, 0, -0.15, -0.25, true); addMesh(r.mount.back, gCyl(0.05, 0.05, 0.36, 8), tm, 0.1, -0.15, -0.35); addMesh(r.mount.back, gCyl(0.05, 0.05, 0.36, 8), tm, -0.1, -0.15, -0.35);
    r.body.scale.multiplyScalar(1.15);
  }
  return r;
};
CAST.conductor = function () {
  var r = makeHuman({ skin: 0x0a0a12, top: 0x1a2448, bottom: 0x1a2448, shoes: 0x111111, hair: 'bald', eyes: 0xffc040, h: 1.2, w: 0.9, seed: 10 });
  var coat = addMesh(r.parts.hips, gCyl(0.2, 0.34, 0.75, 12), toon(0x1a2448), 0, -0.3, 0, 0.015);
  var brass = toon(0xd0a040, { em: 0x604010, ei: 0.5 });
  for (var i = 0; i < 5; i++) { addMesh(r.mount.chest, gSph(0.015, 5, 4), brass, -0.05, -0.04 - i * 0.07, 0.15); addMesh(r.mount.chest, gSph(0.015, 5, 4), brass, 0.05, -0.04 - i * 0.07, 0.15); }
  var watch = addMesh(r.mount.chest, gCyl(0.05, 0.05, 0.02, 14), toon(0xffe080, { em: 0xffc040, ei: 1.5 }), 0.07, -0.08, 0.15, 0.008, PI / 2); r.watch = watch;
  addMesh(r.mount.head, gCyl(0.15, 0.14, 0.12, 12), toon(0x1a2448), 0, 0.22, 0, 0.012); addBox(r.mount.head, 0.24, 0.015, 0.14, toon(0x0a0a1a), 0, 0.17, 0.12);
  r.face.pupils.forEach(function (p) { p.material = toon(0xffc040, { em: 0xffc040, ei: 2.5 }); p.scale.setScalar(1.6); });
  r.face.eyes.forEach(function (e) { e.visible = false; });
  return r;
};
CAST.tickettaker = function () {
  var r = makeHuman({ skin: 0xe8e0c8, top: 0x2a2a4a, bottom: 0x2a2a4a, shoes: 0x111111, hair: 'bald', eyes: 0x000000, h: 1.0, w: 0.6, seed: 11, armR: 0.03, legR: 0.045 });
  r.face.eyes.forEach(function (e) { e.material = toon(0x000000); }); r.face.pupils.forEach(function (p) { p.material = toon(0xffc040, { em: 0xffc040, ei: 2 }); });
  addMesh(r.mount.head, gCyl(0.13, 0.13, 0.08, 10), toon(0x2a2a4a), 0, 0.22, 0, 0.01);
  addBox(r.mount.handR, 0.06, 0.1, 0.03, toon(0x8a8a8a), 0, -0.06, 0.03, true);
  for (var i = 0; i < 4; i++) addBox(r.mount.chest, 0.24, 0.012, 0.02, toon(0xe8e0c8), 0, -0.1 - i * 0.05, 0.14);
  return r;
};
CAST.mummer = function () {
  var r = makeHuman({ skin: 0xf0ece0, top: 0xc02a6a, bottom: 0xc02a6a, shoes: 0xd0a040, hair: 'bald', eyes: 0x111111, h: 1.6, w: 1.0, seed: 12 });
  var seq = canvasTex(64, 64, function (g) { g.fillStyle = '#c02a6a'; g.fillRect(0, 0, 64, 64); for (var i = 0; i < 90; i++) { g.fillStyle = pick(['#ffd040', '#ff80c0', '#ffffff', '#40e0ff']); g.beginPath(); g.arc(Math.random() * 64, Math.random() * 64, 2.5, 0, TAU); g.fill(); } }, true);
  r.mats.top.map = seq; r.mats.top.color.set(0xffffff); r.mats.top.needsUpdate = true; r.mats.bot.map = seq; r.mats.bot.color.set(0xffffff); r.mats.bot.needsUpdate = true;
  var fan = new THREE.Group(); fan.position.set(0, -0.1, -0.2); r.mount.back.add(fan); r.fan = fan;
  for (var i = 0; i < 15; i++) { var a = -1.3 + i / 14 * 2.6; var f = new THREE.Group(); f.rotation.z = a; fan.add(f); var fe = addMesh(f, gCone(0.09, 1.3, 5), toon(pick([0xff4aa0, 0xffd040, 0x40e0ff, 0xffffff])), 0, 0.75, 0, 0.012); fe.scale.z = 0.3; }
  var mask = addMesh(r.mount.face, gSph(0.135, 12, 9), toon(0xfaf6ee), 0, 0.1, 0.02, 0.01); mask.scale.set(1, 1.12, 1);
  for (i = 0; i < 4; i++) addBox(r.mount.face, 0.004, 0.07, 0.004, toon(0x555555), rand(-0.07, 0.07), rand(0.05, 0.15), 0.155, false, 0, 0, rand(-0.7, 0.7));
  var sm = addMesh(r.mount.face, gTorus(0.05, 0.008, 4, 10, PI), toon(0xc02020), 0, 0.06, 0.15); sm.rotation.z = PI;
  [-1, 1].forEach(function (k) { addMesh(r.mount.face, gSph(0.022, 6, 5), toon(0x000000), k * 0.045, 0.13, 0.145); });
  r.face.g.visible = false;
  return r;
};
CAST.brickface = function () {
  var brick = canvasTex(128, 128, function (g) { g.fillStyle = '#8a8070'; g.fillRect(0, 0, 128, 128); for (var y = 0; y < 8; y++) for (var x = 0; x < 5; x++) { g.fillStyle = pick(['#a0402a', '#8a3020', '#b0503a', '#7a2a1a']); g.fillRect(x * 28 + (y % 2) * 14 - 12, y * 16 + 2, 25, 13); } }, true);
  var r = makeHuman({ skin: 0xffffff, top: 0x2a2a6a, bottom: 0x2a2a6a, shoes: 0xffffff, hair: 'bald', eyes: 0xffc080, h: 1.0, w: 1.6, belly: true, seed: 13, armR: 0.08, legR: 0.1, brow: 0x5a2010 });
  r.mats.skin.map = brick; r.mats.skin.needsUpdate = true;
  r.root.scale.setScalar(2.0);
  // torn tracksuit stripes
  addBox(r.mount.shL, 0.02, 0.3, 0.02, toon(0xffffff), 0.07, -0.15, 0); addBox(r.mount.shR, 0.02, 0.3, 0.02, toon(0xffffff), -0.07, -0.15, 0);
  r.bricks = [];
  for (var i = 0; i < 10; i++) { var b = addBox(r.mount.chest, 0.09, 0.05, 0.05, toon(0xa0402a), rand(-0.2, 0.2), rand(-0.4, 0.05), 0.15, true); r.bricks.push(b); }
  return r;
};
CAST.tony = function () {
  var r = makeHuman({ skin: 0xc8946a, top: 0x1a1a1a, bottom: 0x3a3a3a, shoes: 0xffffff, hair: 'buzz', hairCol: 0x1a1008, eyes: 0x2a1a08, h: 1.02, w: 1.35, belly: true, seed: 14 });
  addMesh(r.mount.chest, gTorus(0.12, 0.018, 5, 16), toon(0xf0c040, { em: 0x806010, ei: 0.5 }), 0, -0.02, 0.06, false, PI / 2 - 0.3);
  addBox(r.mount.chest, 0.5, 0.18, 0.36, toon(0x1a1a1a), 0, -0.05, 0, true); addBox(r.mount.chest, 0.5, 0.18, 0.36, toon(0x2a2a2a), 0, -0.28, 0, true);
  addMesh(r.mount.handR, gCyl(0.03, 0.05, 0.85, 8), toon(0x8a6a3a), 0, -0.1, 0.35, 0.012, PI / 2);
  return r;
};
CAST.bell = function () {
  var r = makeHuman({ skin: 0xd8c8a8, top: 0x4a5a3a, bottom: 0x4a5a3a, shoes: 0x2a1a0a, hair: 'bald', h: 1.1, w: 0.95, seed: 15 });
  var skirt = addMesh(r.parts.hips, gCyl(0.18, 0.5, 0.85, 14), toon(0x4a5a3a), 0, -0.42, 0, 0.015);
  addBox(r.mount.chest, 0.34, 0.06, 0.24, toon(0xf0ece0), 0, 0.02, 0);
  addMesh(r.mount.chest, gTorus(0.1, 0.03, 5, 12), toon(0xf0ece0), 0, 0.06, 0, false, PI / 2);
  r.parts.skull.visible = false; r.face.g.visible = false;
  var bell = addMesh(r.mount.head, gCyl(0.1, 0.24, 0.34, 14, 1), toon(0xb08030, { em: 0x3a2008, ei: 0.4 }), 0, 0.12, 0, 0.018); r.bellHead = bell;
  addMesh(r.mount.head, gSph(0.11, 10, 6), toon(0xb08030), 0, 0.28, 0, 0.015).scale.y = 0.6;
  addBox(r.mount.head, 0.01, 0.2, 0.01, toon(0x1a1008), 0.06, 0.1, 0.19, false, 0, 0, 0.3);
  addMesh(r.mount.head, gSph(0.05, 6, 5), toon(0x5a4018), 0, -0.07, 0);
  return r;
};
CAST.mira = function () { return twin(true); };
CAST.moss = function () { return twin(false); };
function twin(girl) {
  var r = makeHuman({ skin: 0x4e3020, top: 0x106a6a, bottom: 0x0e4a4a, shoes: 0x111111, hair: girl ? 'braids' : 'buzz', hairCol: 0x0a0806, eyes: 0x2a1408, h: 1.02, w: 0.92, seed: girl ? 16 : 17, gloveL: 0x0a2a2a, gloveR: 0x0a2a2a });
  var ar = toon(0x18a0a0), gl = toon(0x5ff2e0, { em: 0x5ff2e0, ei: 1 });
  addBox(r.mount.chest, 0.42, 0.36, 0.32, ar, 0, -0.15, 0, true); addBox(r.mount.chest, 0.2, 0.03, 0.02, gl, 0, -0.08, 0.17);
  addMesh(r.mount.shL, gSph(0.09, 8, 6), ar, 0, 0, 0, true); addMesh(r.mount.shR, gSph(0.09, 8, 6), ar, 0, 0, 0, true);
  addBox(r.mount.face, 0.2, 0.04, 0.03, gl, 0, 0.115, 0.13);
  if (girl) { addBox(r.mount.handR, 0.06, 0.08, 0.7, toon(0x222222), 0, -0.03, 0.3, true); addMesh(r.mount.handR, gCyl(0.03, 0.03, 0.2, 8), gl, 0, 0.03, 0.4, false, PI / 2); }
  else { addBox(r.mount.elL, 0.14, 0.2, 0.14, ar, 0, -0.18, 0, true); addBox(r.mount.elR, 0.14, 0.2, 0.14, ar, 0, -0.18, 0, true); addMesh(r.mount.handL, gTorus(0.06, 0.012, 4, 10), gl, 0, 0, 0); addMesh(r.mount.handR, gTorus(0.06, 0.012, 4, 10), gl, 0, 0, 0); }
  return r;
}
CAST.gray = function () {
  var r = makeHuman({ skin: 0x8a8e94, top: 0x6a6e74, bottom: 0x3a3c40, shoes: 0x9a9a9a, hair: 'twists', hairCol: 0x3a3c40, eyes: 0x000000, eyeL: 0x000000, scar: true, h: 0.98, w: 0.92, seed: 18 });
  r.face.eyes.forEach(function (e) { e.material = toon(0x050505); });
  beanie(r, [0x7a7a7a, 0x9a9a9a, 0x5a5a5a]); hood(r, 0x6a6e74);
  setExpr(r, 'smirk');
  return r;
};
CAST.hunterprime = function () {
  var r = makeHuman({ skin: 0x222222, top: 0x1a1a1a, bottom: 0x1a1a1a, shoes: 0x111111, hair: 'bald', h: 1.35, w: 1.5, seed: 19, armR: 0.08, legR: 0.1 });
  var am = toon(0x2a2a30), gl = toon(0x5ff2e0, { em: 0x5ff2e0, ei: 1.2 });
  addBox(r.mount.chest, 0.65, 0.55, 0.5, am, 0, -0.18, 0, true); addMesh(r.mount.chest, gCyl(0.08, 0.08, 0.04, 12), gl, 0, -0.12, 0.26, false, PI / 2);
  addMesh(r.mount.head, gSph(0.17, 10, 8), am, 0, 0.1, 0, true); addBox(r.mount.head, 0.24, 0.05, 0.05, gl, 0, 0.11, 0.15);
  addMesh(r.mount.shL, gSph(0.15, 8, 6), am, 0, 0, 0, true); addMesh(r.mount.shR, gSph(0.15, 8, 6), am, 0, 0, 0, true);
  addBox(r.mount.elR, 0.2, 0.35, 0.2, am, 0, -0.2, 0, true); addBox(r.mount.elL, 0.2, 0.35, 0.2, am, 0, -0.2, 0, true);
  addBox(r.mount.back, 0.4, 0.3, 0.2, am, 0, 0, -0.3, true); addMesh(r.mount.back, gCyl(0.06, 0.06, 0.3, 8), toon(0xffffff), 0.12, 0.1, -0.4, false, 0.3);
  r.face.g.visible = false;
  return r;
};
CAST.creature = function () {
  var r = makeHuman({ skin: 0x5a5e66, top: 0x4a4e56, bottom: 0x3a3e46, shoes: 0x3a3e46, hair: 'bald', h: 1.15, w: 0.7, seed: 20, detail: 'lite', armR: 0.035, legR: 0.05 });
  r.face.g.visible = false;
  r.parts.armL.sh.scale.y = 1.7; r.parts.armR.sh.scale.y = 1.7;
  [r.mats.skin, r.mats.top, r.mats.bot].forEach(function (m) { m.transparent = true; m.opacity = 0.85; m.emissive = new THREE.Color(0x101820); });
  return r;
};
// ghost dog / cat minions
CAST.sludgepup = function () { var r = makeQuad({ col: 0x3a3a22, s: 1.6, eye: 0x7dff6a }); return r; };
CAST.fuse = function () { var r = makeQuad({ mat: toon(0xeeeeff, { em: 0x6a8aff, ei: 0.8, op: 0.85 }), s: 1.3, eye: 0xffff66, cat: true }); return r; };
CAST.dog = function () { return makeQuad({ col: 0x2a2a2a, s: 1.0, eye: 0x5ff2e0 }); };

/* ---------------- random pedestrians & enemies ---------------- */
var OUTFITS = [
  { n: 'puffer', top: [0x1a1a2a, 0x8a2a2a, 0x2a4a8a, 0xd0a020, 0x2a6a3a, 0xe0e0e0], bot: [0x1a1a22, 0x2a3a5a, 0x4a4a4a], puff: true },
  { n: 'work', top: [0x3a5a8a, 0x5a5a5a, 0x8a6a3a], bot: [0x2a2a3a, 0x3a3a2a] },
  { n: 'church', top: [0x1a1a1a, 0x5a1a3a, 0xf0e0c0, 0x2a2a6a, 0xa02a5a], bot: [0x1a1a1a, 0x2a2a2a], dress: true },
  { n: 'school', top: [0xf0f0f0, 0x2a3a6a], bot: [0x2a2a4a, 0x6a6a6a] },
  { n: 'vest', top: [0xff7a20, 0xd0ff30], bot: [0x3a4a6a, 0x4a3a2a], vest: true },
  { n: 'joggers', top: [0x6a6a6a, 0x2a2a2a, 0x8a3a8a, 0x3a8a8a, 0xc04040], bot: [0x2a2a2a, 0x5a5a5a], },
  { n: 'casual', top: [0xe04040, 0x40a0e0, 0xf0d040, 0x40c070, 0xffffff, 0x9a5ae0, 0xff8ab0], bot: [0x3a5a9a, 0x2a2a3a, 0xc0b090] }
];
function randomCitizen(lite, kind) {
  var o = kind ? OUTFITS.filter(function (x) { return x.n === kind; })[0] : pick(OUTFITS);
  var age = Math.random(), kid = age < 0.15, elder = age > 0.85;
  var spec = {
    detail: lite ? 'lite' : 'full', skin: pick(SKIN_TONES), top: pick(o.top), bottom: pick(o.bot), shoes: pick([0xffffff, 0x111111, 0x6a4a2a, 0xe04040, 0x3a3a8a]),
    hair: pick(['short', 'buzz', 'bun', 'long', 'braids', 'messy', 'puff', 'bald', 'hightop']), hairCol: elder ? pick([0xbbbbbb, 0xdddddd, 0x888888]) : pick(HAIR_COLS),
    h: kid ? rand(0.62, 0.75) : rand(0.9, 1.08), w: kid ? 0.95 : rand(0.85, 1.35), headScale: kid ? 1.2 : 1, belly: !kid && Math.random() < 0.25, seed: Math.random() * 100,
    shortSleeve: o.n === 'casual' && Math.random() < 0.5, eyes: pick([0x2a1408, 0x3a2a10, 0x1a3a5a, 0x3a5a2a])
  };
  var r = makeHuman(spec); r.kid = kid; r.elder = elder;
  if (o.puff) { addBox(r.mount.chest, 0.46, 0.17, 0.34, toon(spec.top), 0, -0.06, 0, true); addBox(r.mount.chest, 0.44, 0.17, 0.33, toon(spec.top), 0, -0.25, 0, true); }
  if (o.dress && Math.random() < 0.6) { addMesh(r.parts.hips, gCyl(0.16, 0.32, 0.6, 10), toon(spec.top), 0, -0.28, 0, lite ? 0 : 0.012); if (Math.random() < 0.5) { addMesh(r.mount.head, gCyl(0.22, 0.22, 0.015, 12), toon(spec.top), 0, 0.2, 0); addMesh(r.mount.head, gCyl(0.12, 0.13, 0.08, 10), toon(spec.top), 0, 0.24, 0); } }
  if (o.vest) { addBox(r.mount.chest, 0.42, 0.42, 0.3, toon(spec.top, { em: spec.top, ei: 0.2 }), 0, -0.18, 0); addBox(r.mount.chest, 0.43, 0.03, 0.31, toon(0xeeeeee, { em: 0xffffff, ei: 0.5 }), 0, -0.2, 0); if (Math.random() < 0.6) addMesh(r.mount.head, gSph(0.15, 8, 6), toon(0xffe020), 0, 0.15, 0).scale.y = 0.7; }
  if (o.n === 'school') { addBox(r.mount.chest, 0.06, 0.25, 0.02, toon(0x8a1a1a), 0, -0.15, 0.15); }
  if (elder) r.parts.spine.rotation.x = 0.2;
  return r;
}
function makeThug(kind) {
  var r = makeHuman({ detail: 'full', skin: pick(SKIN_TONES), top: pick([0x2a2a2a, 0x5a1a1a, 0x3a3a5a, 0x1a3a2a, 0x6a6a6a]), bottom: pick([0x1a1a22, 0x2a2a3a]), shoes: pick([0xffffff, 0x111111, 0xd04040]), hair: pick(['buzz', 'short', 'braids', 'hightop', 'bald']), hairCol: 0x111111, h: rand(0.98, 1.06), w: rand(1.0, 1.3), seed: Math.random() * 100 });
  hood(r, r.spec.top);
  if (Math.random() < 0.5) { addBox(r.mount.chest, 0.46, 0.17, 0.34, toon(pick([0x1a1a1a, 0x8a2a2a, 0x2a2a6a])), 0, -0.06, 0, true); addBox(r.mount.chest, 0.44, 0.17, 0.33, toon(0x1a1a1a), 0, -0.25, 0, true); }
  if (Math.random() < 0.4) beanie(r, [0x1a1a1a, 0x3a3a3a, 0x1a1a1a]);
  if (kind === 'thug') addMesh(r.mount.handR, gCyl(0.025, 0.04, 0.8, 7), toon(0x8a6a3a), 0, -0.1, 0.3, 0.012, PI / 2);
  if (kind === 'gunner') addBox(r.mount.handR, 0.04, 0.08, 0.18, toon(0x222222), 0, -0.04, 0.08, true);
  setExpr(r, 'angry'); return r;
}
function makeHunter() {
  var r = makeHuman({ detail: 'full', skin: pick(SKIN_TONES), top: 0x15151a, bottom: 0x15151a, shoes: 0x0a0a0a, hair: 'bald', gloveL: 0x0a0a0a, gloveR: 0x0a0a0a, h: rand(1.0, 1.06), w: 1.12, seed: Math.random() * 100 });
  var am = toon(0x25252c), vis = toon(0x20e0d0, { em: 0x20e0d0, ei: 1.3 });
  addMesh(r.mount.head, gSph(0.155, 10, 8), am, 0, 0.12, 0, true); addBox(r.mount.head, 0.2, 0.06, 0.06, vis, 0, 0.11, 0.13);
  addBox(r.mount.chest, 0.45, 0.4, 0.32, am, 0, -0.15, 0, true); addBox(r.mount.chest, 0.1, 0.1, 0.02, vis, 0.1, -0.05, 0.17);
  addBox(r.mount.handR, 0.06, 0.1, 0.55, toon(0x333338), 0, -0.04, 0.22, true); addMesh(r.mount.handR, gCyl(0.04, 0.04, 0.15, 8), toon(0xffffff), 0, 0.04, 0.1, false, PI / 2);
  r.face.g.visible = false; return r;
}

/* =====================================================================
   SUITS: starter + 100 unlockables
   pattern keys -> procedural canvas textures; acc keys -> 3D accessories
   ===================================================================== */
// unlock: [type, value, key]  types: start story level stat tokens collect rel mural keys boss event special
var SUITS = [
  { id: 0, n: 'The Trash Suit', set: 0, d: 'Thrift-store hoodie, duct tape, swim goggles and a hand-drawn ghost grin. Built in a bedroom with Keys while Lil\' Man watched.', u: ['start'], top: 0x8a8d94, bot: 0x2a2a2a, sh: 0xc0c0c0, g: 0x5ff2e0, acc: ['trash'] },
  // SET 1 STREET ORIGINS
  { n: 'Trash Suit Mk II', set: 1, d: 'Cleaner tape, real gloves, a better mask.', u: ['story', 1], top: 0x7a7d84, bot: 0x1a1a1a, sh: 0xdddddd, g: 0x5ff2e0, acc: ['tapeX', 'goggles', 'bandana', 'gloves'] },
  { n: 'Corner Store Hero', set: 1, d: 'A store apron worn like a cape and a hairnet mask.', u: ['level', 2], top: 0xf0f0f0, bot: 0x3a3a5a, sh: 0xffffff, g: 0x5ff2e0, cape: 0xd04040, acc: ['hairnet', 'cape'] },
  { n: 'Hoodie Phantom', set: 1, d: 'All-black hoodie, teal drawstrings, painted mask.', u: ['level', 3], top: 0x151518, bot: 0x151518, sh: 0x222222, g: 0x5ff2e0, acc: ['hood', 'paintmask', 'strings'] },
  { n: 'Rowhouse Guardian', set: 1, d: 'Brick-red tracksuit with a stoop-step pattern.', u: ['stat', 1, 'ch1side'], top: 0xa03a2a, bot: 0xa03a2a, sh: 0xffffff, g: 0xffe14a, pat: 'steps', acc: ['bandana'] },
  { n: 'Thrift King', set: 1, d: 'A mismatched vintage windbreaker suit.', u: ['tokens', 50], top: 0x6a3a9a, bot: 0x2a8a8a, sh: 0xe0a020, g: 0xff6ad5, pat: 'blocks', acc: ['goggles'] },
  { n: 'Night Shift', set: 1, d: 'Reflective-tape construction vest suit.', u: ['level', 5], top: 0xff7a20, bot: 0x2a2a3a, sh: 0x6a4a2a, g: 0xdfff40, acc: ['vest', 'mask'] },
  { n: 'Block Party', set: 1, d: 'A colorful tracksuit with a DJ headphone mask.', u: ['stat', 5, 'crimes'], top: 0x2ad0a0, bot: 0xff4aa0, sh: 0xffe14a, g: 0xffe14a, pat: 'stripes', acc: ['headphones', 'mask'] },
  { n: 'Cardboard Knight', set: 1, d: 'Full cardboard armor with a bucket helmet. A joke suit. Mostly.', u: ['collect', 1, 'hidden'], top: 0xb08a5a, bot: 0xb08a5a, sh: 0x8a6a3a, g: 0x5ff2e0, acc: ['cardboard', 'bucket'] },
  { n: 'Court Ready', set: 1, d: 'Shorts, sleeveless jersey and a headband mask.', u: ['stat', 1, 'court'], top: 0x2a4ac0, bot: 0x2a4ac0, sh: 0xffffff, g: 0x5ff2e0, short: 1, acc: ['headband', 'mask'] },
  { n: 'Water Ice Drip', set: 1, d: 'A pastel rainbow-swirl suit.', u: ['stat', 10, 'waterice'], top: 0xffb0d0, bot: 0xb0e0ff, sh: 0xffffff, g: 0xff80c0, pat: 'swirl', acc: ['mask'] },
  // SET 2 GHOST CLASSICS
  { n: 'Pure Phantom', set: 2, d: 'Sleek white-and-teal bodysuit. No face.', u: ['story', 2], top: 0xf4f8f8, bot: 0xf4f8f8, sh: 0xf4f8f8, g: 0x5ff2e0, acc: ['faceless', 'trim'] },
  { n: 'Spectre Black', set: 2, d: 'Matte black with a glowing teal ribcage.', u: ['level', 8], top: 0x0e0e12, bot: 0x0e0e12, sh: 0x0e0e12, g: 0x5ff2e0, pat: 'ribs', acc: ['faceless'] },
  { n: 'Poltergeist', set: 2, d: 'A ragged sheet-ghost cape over armor.', u: ['collect', 10, 'soul'], top: 0x5a5a66, bot: 0x3a3a44, sh: 0x2a2a2a, g: 0x5ff2e0, cape: 0xf0f0f0, acc: ['sheet', 'armor'] },
  { n: 'Wraith', set: 2, d: 'A long hooded tattered cloak with floating hands.', u: ['level', 10], top: 0x1a1a22, bot: 0x1a1a22, sh: 0x1a1a22, g: 0x9ffff4, acc: ['cloak', 'hood', 'floathands', 'faceless'] },
  { n: 'Banshee Blue', set: 2, d: 'Deep blue suit with sonic-wave lines.', u: ['tokens', 200], top: 0x1a2a8a, bot: 0x1a2a8a, sh: 0x0a0a3a, g: 0x6ab0ff, pat: 'waves', acc: ['mask'] },
  { n: 'Ectoplasm', set: 2, d: 'Slimy green, translucent.', u: ['stat', 10, 'rifts'], top: 0x6aff6a, bot: 0x3ad03a, sh: 0x2a8a2a, g: 0x9aff6a, op: 0.75, acc: ['faceless', 'drips'] },
  { n: 'Grave Chill', set: 2, d: 'Ice-crystal armor. PERK: freezes last longer.', u: ['level', 12], top: 0xbfefff, bot: 0x8ac8e8, sh: 0xe8ffff, g: 0x9ffff4, pat: 'ice', acc: ['shards', 'armor', 'mask'], perk: 'chill' },
  { n: 'Lantern Ghost', set: 2, d: 'Carries a glowing lantern. PERK: soft light radius.', u: ['collect', 25, 'backpack'], top: 0x3a2a1a, bot: 0x2a1a10, sh: 0x1a1008, g: 0xffc040, acc: ['lantern', 'hood', 'mask'], perk: 'lantern' },
  { n: 'Hollow Walker', set: 2, d: 'An inverted-color suit from the other side.', u: ['story', 4], top: 0x75725a, bot: 0xd8d8c8, sh: 0x1a1a1a, g: 0xa01a1a, pat: 'invert', acc: ['faceless'] },
  { n: '4:14', set: 2, d: 'Black suit with "4:14" glowing on the chest. The time he was gone.', u: ['story', 10], top: 0x0a0a0e, bot: 0x0a0a0e, sh: 0x0a0a0e, g: 0x5ff2e0, acc: ['chest414', 'mask'] },
  // SET 3 PHILLY PRIDE
  { n: 'Liberty Bell', set: 3, d: 'Bronze suit with a crack down the chest.', u: ['collect', 5, 'bellrelic'], top: 0xb08030, bot: 0x8a6020, sh: 0x5a3a10, g: 0xffd080, acc: ['crack', 'mask'] },
  { n: 'Cheesesteak Champion', set: 3, d: 'Steak-and-onion colors with a wrapper cape. Joke suit.', u: ['stat', 1, 'cheesesteak'], top: 0x9a5a2a, bot: 0xe8d8a0, sh: 0xffd040, g: 0xffd040, cape: 0xe8e8e8, pat: 'onion', acc: ['cape', 'mask'] },
  { n: 'Mummer Strut', set: 3, d: 'Sequins, feathers, and a fan backpiece.', u: ['story', 5], top: 0xd02a8a, bot: 0xd02a8a, sh: 0xf0c040, g: 0xffd040, pat: 'sequin', acc: ['fan', 'mask'] },
  { n: 'Schuylkill Rower', set: 3, d: 'A crew suit in boathouse lights.', u: ['stat', 1, 'riverrace'], top: 0x1a3a6a, bot: 0x1a3a6a, sh: 0xffffff, g: 0xfff0a0, pat: 'lights', acc: ['headband', 'mask'] },
  { n: 'Art Museum Steps', set: 3, d: 'Gray sweatsuit. PERK: victory pose at the top of stairs.', u: ['stat', 10, 'steps'], top: 0x8a8a8a, bot: 0x8a8a8a, sh: 0x2a2a2a, g: 0x5ff2e0, acc: ['hood', 'mask'], perk: 'steps' },
  { n: 'Midnight Green', set: 3, d: 'Dark green and silver football-style armor.', u: ['stat', 3, 'stadium'], top: 0x0a4a4a, bot: 0x0a4a4a, sh: 0xc0c0c0, g: 0xc0c0c0, acc: ['pads', 'helmet'] },
  { n: 'Broad Street', set: 3, d: 'Orange and black with subway map lines.', u: ['stat', 20, 'train'], top: 0x1a1a1a, bot: 0x1a1a1a, sh: 0xff7a20, g: 0xff7a20, pat: 'subway', acc: ['mask'] },
  { n: 'Water Ice Wizard', set: 3, d: 'Cherry-red robe and a cup-shaped hat.', u: ['stat', 3, 'errands'], top: 0xd01a2a, bot: 0xd01a2a, sh: 0xffffff, g: 0xff6a6a, acc: ['robe', 'cuphat'] },
  { n: 'Soft Pretzel', set: 3, d: 'Gold with a twisted-pretzel chest emblem.', u: ['stat', 3, 'storecrime'], top: 0xc08a3a, bot: 0x8a5a2a, sh: 0x5a3a1a, g: 0xffe0a0, acc: ['pretzel', 'mask'] },
  { n: 'Philly Phantom', set: 3, d: 'Blue-and-gold with a skyline silhouette cape.', u: ['stat', 1, 'maxrep'], top: 0x1a3a8a, bot: 0x1a3a8a, sh: 0xf0c040, g: 0xf0c040, cape: 0x1a3a8a, capePat: 'skyline', acc: ['cape', 'mask'] },
  // SET 4 MIMI ORIGINALS
  { n: 'Spray Can', set: 4, d: 'Graffiti tags with drip paint effects.', u: ['rel', 1], top: 0x2a2a2a, bot: 0x2a2a2a, sh: 0xffffff, g: 0xff4aa0, pat: 'tags', acc: ['mask', 'drips'] },
  { n: 'Mural Hero', set: 4, d: 'Painted like one of her murals.', u: ['rel', 2], top: 0xffffff, bot: 0x3a6ac0, sh: 0xffe14a, g: 0xffe14a, pat: 'mural', acc: ['mask'] },
  { n: 'Paint Splatter', set: 4, d: 'White suit, colorful splatter.', u: ['rel', 3], top: 0xffffff, bot: 0xffffff, sh: 0xffffff, g: 0xff4aa0, pat: 'splatter', acc: ['mask'] },
  { n: 'Sketchbook', set: 4, d: 'Pencil-sketch with crosshatch shading.', u: ['rel', 4], top: 0xffffff, bot: 0xffffff, sh: 0xffffff, g: 0x222222, pat: 'sketch', acc: ['mask'] },
  { n: 'Neon Tag', set: 4, d: 'Glowing neon tag lines. PERK: light trails.', u: ['rel', 5], top: 0x101018, bot: 0x101018, sh: 0x101018, g: 0xff3af0, pat: 'neon', acc: ['mask'], fx: 'trail', perk: 'trail' },
  { n: 'Stencil', set: 4, d: 'Sharp two-tone stencil art.', u: ['mural', 5], top: 0xf0e020, bot: 0x111111, sh: 0x111111, g: 0xf0e020, pat: 'stencil', acc: ['mask'] },
  { n: 'Denim Jacket', set: 4, d: 'Pin-covered denim, just like Mimi\'s.', u: ['mural', 8], top: 0x5a7ab0, bot: 0x2a3a5a, sh: 0xe04a7a, g: 0xffe14a, acc: ['pins', 'mask'] },
  { n: 'Block Colors', set: 4, d: 'Bold primary color blocks.', u: ['rel', 6], top: 0xe02a2a, bot: 0x2a4ae0, sh: 0xf0e020, g: 0xf0e020, pat: 'blocks', acc: ['mask'] },
  { n: 'Night Mural', set: 4, d: 'Glow-in-the-dark mural suit.', u: ['rel', 7], top: 0x1a1a3a, bot: 0x1a1a3a, sh: 0x1a1a3a, g: 0x7aff9a, pat: 'glowmural', acc: ['mask'] },
  { n: 'Mimi\'s Masterpiece', set: 4, d: 'Her final design: hand-painted teal and gold, flowing cape.', u: ['rel', 10], top: 0x0a8a8a, bot: 0x0a5a5a, sh: 0xf0c040, g: 0xf0c040, cape: 0x0a8a8a, capePat: 'gold', acc: ['cape', 'trim', 'mask'] },
  // SET 5 TECH
  { n: 'Ghost Meter', set: 5, d: 'Glowing chest meter display.', u: ['keys', 1], top: 0x2a2a3a, bot: 0x1a1a2a, sh: 0x5ff2e0, g: 0x5ff2e0, acc: ['meter', 'goggles'] },
  { n: 'Circuit Board', set: 5, d: 'Green circuit traces that glow.', u: ['keys', 2], top: 0x0a3a1a, bot: 0x0a3a1a, sh: 0x0a2a0a, g: 0x5aff7a, pat: 'circuit', acc: ['mask'] },
  { n: 'Drone Pilot', set: 5, d: 'Comes with a shoulder drone companion.', u: ['keys', 3], top: 0x3a3a4a, bot: 0x2a2a3a, sh: 0xff7a20, g: 0xff7a20, acc: ['drone', 'goggles'] },
  { n: 'Headphone Hero', set: 5, d: 'A soundwave-reactive suit.', u: ['keys', 4], top: 0x2a1a4a, bot: 0x1a1a2a, sh: 0xffffff, g: 0xff4aa0, pat: 'waves', acc: ['headphones', 'mask'] },
  { n: 'Retro Pixel', set: 5, d: 'Blocky 8-bit textures.', u: ['collect', 1, 'arcade'], top: 0x3a6aff, bot: 0x2a2a8a, sh: 0xff3a3a, g: 0xffe14a, pat: 'pixel', acc: ['mask'] },
  { n: 'Wi-Fi Wraith', set: 5, d: 'Signal-bar pattern.', u: ['keys', 5], top: 0x1a1a1a, bot: 0x1a1a1a, sh: 0x5ff2e0, g: 0x5ff2e0, pat: 'bars', acc: ['mask'] },
  { n: 'Static Shield', set: 5, d: 'Insulated armor. PERK: resists Sally\'s electricity.', u: ['boss', 1, 'sally'], top: 0xe0c020, bot: 0x2a2a2a, sh: 0x2a2a2a, g: 0xffff6a, acc: ['armor', 'helmet'], perk: 'shock' },
  { n: 'Salt-Proof', set: 5, d: 'Sealed armor. PERK: shorter salt slowdown.', u: ['stat', 20, 'hunters'], top: 0x5a6a7a, bot: 0x3a4a5a, sh: 0x1a1a1a, g: 0xffffff, acc: ['armor', 'helmet'], perk: 'salt' },
  { n: 'Glitch', set: 5, d: 'A constantly glitching, color-split suit.', u: ['keys', 8], top: 0xff2a6a, bot: 0x2affe0, sh: 0x111111, g: 0xffffff, pat: 'glitch', acc: ['mask'], fx: 'glitch' },
  { n: 'Keys\'s Prototype', set: 5, d: 'Full mech-plated ghost armor.', u: ['keys', 8, 'all'], top: 0x4a4a5a, bot: 0x3a3a4a, sh: 0x2a2a2a, g: 0x5ff2e0, acc: ['mech', 'helmet', 'trim'] },
  // SET 6 VILLAIN-INSPIRED
  { n: 'Warden\'s Chains', set: 6, d: 'Prison-gray with rattling chains.', u: ['boss', 1, 'warden'], top: 0x6a6a5a, bot: 0x4a4a3a, sh: 0x2a2a2a, g: 0x88ffee, acc: ['chains', 'mask'] },
  { n: 'Cell Block', set: 6, d: 'Striped prisoner-style armor.', u: ['collect', 5, 'prisonrelic'], top: 0xeeeeee, bot: 0xeeeeee, sh: 0x1a1a1a, g: 0xff7a20, pat: 'prison', acc: ['armor', 'mask'] },
  { n: 'Wooder Wave', set: 6, d: 'Translucent water-blue.', u: ['boss', 1, 'wooder'], top: 0x4a9ad0, bot: 0x2a6aa0, sh: 0x1a4a7a, g: 0x7dff6a, op: 0.78, acc: ['faceless'] },
  { n: 'Riverbed', set: 6, d: 'Muddy brown with junk armor.', u: ['collect', 5, 'riverrelic'], top: 0x5a4a2a, bot: 0x4a3a1a, sh: 0x2a2a1a, g: 0x7dff6a, acc: ['junk', 'mask'] },
  { n: 'Blackout', set: 6, d: 'Pitch black with sparking edges.', u: ['boss', 1, 'sally'], top: 0x050508, bot: 0x050508, sh: 0x050508, g: 0xffff6a, acc: ['faceless'], fx: 'sparks' },
  { n: 'Power Line', set: 6, d: 'Electric-wire trim.', u: ['collect', 5, 'powerrelic'], top: 0x2a2a3a, bot: 0x2a2a3a, sh: 0xe0c020, g: 0xffff6a, acc: ['wires', 'mask'] },
  { n: 'White Suit', set: 6, d: 'The Collector\'s white suit, with ghost tech.', u: ['boss', 1, 'collector'], top: 0xf2f2f2, bot: 0xf2f2f2, sh: 0x111111, g: 0xff2030, acc: ['tie', 'gloves', 'mask'] },
  { n: 'Containment', set: 6, d: 'Collector hunter tactical gear, in teal.', u: ['stat', 50, 'hunters'], top: 0x0a5a5a, bot: 0x0a3a3a, sh: 0x0a0a0a, g: 0x5ff2e0, acc: ['armor', 'helmet'] },
  { n: 'Shadow Creature', set: 6, d: 'A faceless Hollow creature suit.', u: ['stat', 30, 'rifts'], top: 0x4a4e56, bot: 0x3a3e46, sh: 0x3a3e46, g: 0x9a9aa0, op: 0.85, acc: ['faceless', 'longarms'] },
  { n: 'Possessed', set: 6, d: 'Teal glowing veins.', u: ['stat', 25, 'freed'], top: 0x2a2a2e, bot: 0x2a2a2e, sh: 0x1a1a1a, g: 0x5ff2e0, pat: 'veins', acc: ['mask'] },
  // SET 7 SEASONAL
  { n: 'Winter Ghost', set: 7, d: 'Puffer jacket rimed with frost.', u: ['stat', 1, 'snowmission'], top: 0xe0f0ff, bot: 0x3a4a6a, sh: 0xffffff, g: 0x9ffff4, acc: ['puffer', 'beanie', 'mask'] },
  { n: 'Snowstorm', set: 7, d: 'All-white blizzard suit with snow particles.', u: ['stat', 1800, 'snowtime'], top: 0xffffff, bot: 0xffffff, sh: 0xffffff, g: 0xcfefff, acc: ['faceless'], fx: 'snow' },
  { n: 'Summer Hydrant', set: 7, d: 'Tank-top suit with a water-spray effect.', u: ['event', 'summer'], top: 0xff4a4a, bot: 0x3a6ac0, sh: 0xffffff, g: 0x5ac8ff, short: 1, acc: ['mask'], fx: 'water' },
  { n: 'Halloween Classic', set: 7, d: 'Pumpkin orange, jack-o\'-lantern mask.', u: ['event', 'halloween'], top: 0xff7a10, bot: 0x1a1a1a, sh: 0x1a1a1a, g: 0xffc040, acc: ['pumpkin'] },
  { n: 'Day of the Dead', set: 7, d: 'Marigold suit with a sugar-skull mask.', u: ['event', 'halloween'], top: 0xffa020, bot: 0x1a1a1a, sh: 0xffa020, g: 0xff4aa0, pat: 'marigold', acc: ['sugarskull'] },
  { n: 'Holiday Lights', set: 7, d: 'Wrapped in glowing string lights.', u: ['event', 'december'], top: 0x1a4a2a, bot: 0x8a1a1a, sh: 0xffffff, g: 0xffe14a, acc: ['stringlights', 'beanie', 'mask'] },
  { n: 'New Year\'s', set: 7, d: 'Gold-and-black with fireworks.', u: ['story', 5], top: 0x1a1a1a, bot: 0x1a1a1a, sh: 0xf0c040, g: 0xf0c040, pat: 'confetti', acc: ['mask'], fx: 'fireworks' },
  { n: 'Valentine\'s Phantom', set: 7, d: 'Red and pink with heart trails.', u: ['event', 'valentine'], top: 0xe02a4a, bot: 0xff8ab0, sh: 0xffffff, g: 0xff4aa0, pat: 'hearts', acc: ['mask'], fx: 'hearts' },
  { n: 'Spring Bloom', set: 7, d: 'Flower-vine patterns.', u: ['event', 'spring'], top: 0x8ad07a, bot: 0x4a8a3a, sh: 0xffffff, g: 0xff8ad0, pat: 'flowers', acc: ['mask'] },
  { n: 'Fourth of July', set: 7, d: 'Red, white and blue with sparkler trails.', u: ['event', 'july'], top: 0x2a3a9a, bot: 0xd02a2a, sh: 0xffffff, g: 0xffffff, pat: 'stars', acc: ['mask'], fx: 'sparks' },
  // SET 8 ALT UNIVERSE
  { n: 'Noir', set: 8, d: 'Trench-coat detective. The world goes grayscale.', u: ['stat', 3, 'cases'], top: 0x6a5a4a, bot: 0x2a2a2a, sh: 0x1a1a1a, g: 0xffffff, acc: ['trench', 'fedora'], perk: 'noir' },
  { n: '1920s Ghost', set: 8, d: 'Vintage newsboy suit and flat cap.', u: ['collect', 1, 'prisonsecret'], top: 0x6a5a4a, bot: 0x4a3a2a, sh: 0x2a1a0a, g: 0xd0c0a0, acc: ['flatcap', 'suspenders'] },
  { n: 'Samurai Spirit', set: 8, d: 'Ghost samurai armor.', u: ['level', 30], top: 0x8a1a1a, bot: 0x1a1a1a, sh: 0x1a1a1a, g: 0x5ff2e0, acc: ['samurai', 'mask'] },
  { n: 'Knight of the Hollow', set: 8, d: 'Medieval ghost plate armor.', u: ['level', 35], top: 0x9aa0aa, bot: 0x7a808a, sh: 0x5a606a, g: 0x5ff2e0, acc: ['armor', 'pads', 'knighthelm'] },
  { n: 'Space Phantom', set: 8, d: 'Astronaut suit with a cracked helmet.', u: ['collect', 1, 'spacesecret'], top: 0xf0f0f0, bot: 0xf0f0f0, sh: 0xdddddd, g: 0xff7a20, acc: ['spacehelm', 'pack'] },
  { n: 'Pirate Ghost', set: 8, d: 'Ghost-ship captain\'s coat.', u: ['stat', 1, 'pirate'], top: 0x3a1a1a, bot: 0x1a1a1a, sh: 0x2a1a0a, g: 0x7dff6a, acc: ['trench', 'tricorn'] },
  { n: 'Cyber Phantom', set: 8, d: 'Futuristic neon cyber suit.', u: ['level', 40], top: 0x101020, bot: 0x101020, sh: 0xff3af0, g: 0x3af0ff, pat: 'neon', acc: ['visor', 'trim'] },
  { n: 'Steampunk', set: 8, d: 'Brass, gears and goggles.', u: ['stat', 1, 'keysbonus'], top: 0x6a4a2a, bot: 0x3a2a1a, sh: 0x2a1a0a, g: 0xd0a040, acc: ['brassgoggles', 'gears'] },
  { n: 'Cartoon', set: 8, d: 'Rubber-hose 1930s cartoon style.', u: ['collect', 10, 'poster'], top: 0x111111, bot: 0xd02a2a, sh: 0xf0d040, g: 0xffffff, acc: ['cartoon'] },
  { n: 'Comic Ink', set: 8, d: 'Drawn in pure ink lines with no color.', u: ['special', 'collect100'], top: 0xffffff, bot: 0xffffff, sh: 0xffffff, g: 0x000000, pat: 'ink', acc: ['mask'] },
  // SET 9 ELITE
  { n: 'Phantom Elite', set: 9, d: 'Sleek black-and-gold armor.', u: ['level', 45], top: 0x0e0e0e, bot: 0x0e0e0e, sh: 0xf0c040, g: 0xf0c040, acc: ['armor', 'trim', 'faceless'] },
  { n: 'Frost King', set: 9, d: 'Crystal ice crown and armor.', u: ['stat', 500, 'frozen'], top: 0xbfefff, bot: 0x6aa8d8, sh: 0xe8ffff, g: 0x9ffff4, acc: ['crown', 'armor', 'shards', 'mask'] },
  { n: 'Titan Grip', set: 9, d: 'Giant gauntlets. PERK: heavier throws.', u: ['stat', 200, 'carsthrown'], top: 0x4a4a4a, bot: 0x2a2a2a, sh: 0x1a1a1a, g: 0xff7a20, acc: ['gauntlets', 'armor', 'mask'], perk: 'titan' },
  { n: 'Silent Step', set: 9, d: 'A stealth suit with no glow at all.', u: ['stat', 20, 'stealth'], top: 0x141418, bot: 0x141418, sh: 0x141418, g: 0x141418, acc: ['faceless', 'hood'] },
  { n: 'Echo Master', set: 9, d: 'Eye symbols that glow.', u: ['stat', 6, 'cases'], top: 0x2a1a4a, bot: 0x1a1a2a, sh: 0x1a1a2a, g: 0xb98cff, pat: 'eyes', acc: ['mask'] },
  { n: 'Speed Wraith', set: 9, d: 'Streamlined, with long trails.', u: ['stat', 4, 'races'], top: 0x1a1a1a, bot: 0x1a1a1a, sh: 0x5ff2e0, g: 0x5ff2e0, pat: 'speed', acc: ['faceless'], fx: 'trail' },
  { n: 'Possessor', set: 9, d: 'Puppet-string motifs.', u: ['stat', 100, 'possess'], top: 0x3a1a3a, bot: 0x2a0a2a, sh: 0x1a0a1a, g: 0xff6ad5, acc: ['puppet', 'mask'] },
  { n: 'Untouchable', set: 9, d: 'Mirror chrome.', u: ['stat', 1, 'nohitboss'], top: 0xd8e0e8, bot: 0xb8c0c8, sh: 0xe8f0f8, g: 0xffffff, chrome: 1, acc: ['faceless'] },
  { n: 'Combo King', set: 9, d: 'A hit counter on the back.', u: ['stat', 100, 'maxcombo'], top: 0xc02a2a, bot: 0x1a1a1a, sh: 0xffe14a, g: 0xffe14a, acc: ['hitcounter', 'mask'] },
  { n: 'Hollow Lord', set: 9, d: 'Armored, with a floating crown and gray cape.', u: ['level', 50], top: 0x3a3a40, bot: 0x2a2a30, sh: 0x1a1a1a, g: 0x5ff2e0, cape: 0x7a7a80, acc: ['armor', 'floatcrown', 'cape', 'faceless'] },
  // SET 10 LEGENDARY
  { n: 'Nana\'s Bus', set: 10, d: 'Navy bus-driver uniform with a route sign on the back.', u: ['stat', 6, 'errands'], top: 0x1f2f5a, bot: 0x1f2f5a, sh: 0x111111, g: 0xffe14a, acc: ['routesign', 'drivercap', 'mask'] },
  { n: 'Lil\' Man\'s Drawing', set: 10, d: 'Crayon scribbles from Tyrese\'s comics.', u: ['collect', 10, 'drawing'], top: 0xffffff, bot: 0xffffff, sh: 0xffffff, g: 0xff4a4a, pat: 'crayon', acc: ['mask'] },
  { n: 'Founding Ghost', set: 10, d: 'Colonial ghost suit with a tricorn hat.', u: ['stat', 1, 'oldcitylegend'], top: 0x2a3a6a, bot: 0xf0ece0, sh: 0x1a1a1a, g: 0xf0ece0, acc: ['tricorn', 'trench', 'mask'] },
  { n: 'Golden Phantom', set: 10, d: 'Full gold.', u: ['stat', 100000, 'tokensEarned'], top: 0xf0c040, bot: 0xd0a020, sh: 0xf0c040, g: 0xfff0a0, chrome: 1, acc: ['faceless'] },
  { n: 'Shattered Soul', set: 10, d: 'Cracked like ice with light leaking through.', u: ['stat', 60, 'zerofade'], top: 0x1a2a3a, bot: 0x1a2a3a, sh: 0x1a2a3a, g: 0x9ffff4, pat: 'shatter', acc: ['faceless'] },
  { n: 'Two Worlds', set: 10, d: 'Half hoodie, half ghost suit, split down the middle.', u: ['story', 10], top: 0x8a8d94, bot: 0x1c1c22, sh: 0xeeeeee, g: 0x5ff2e0, pat: 'split', acc: ['halfmask'] },
  { n: 'The Original', set: 10, d: 'The first Trash Suit, glowing and upgraded.', u: ['special', 'suits98'], top: 0x9a9da4, bot: 0x2a2a2a, sh: 0xe0e0e0, g: 0x5ff2e0, acc: ['trash', 'trim'], fx: 'frost' },
  { n: 'City Saint', set: 10, d: 'White and gold, with a halo of light.', u: ['special', 'allrep'], top: 0xffffff, bot: 0xf0e8d0, sh: 0xf0c040, g: 0xfff0a0, acc: ['halo', 'trim', 'mask'] },
  { n: 'Mimi and Dee', set: 10, d: 'A matching paint-and-ghost suit.', u: ['special', 'mimistory'], top: 0x5a7ab0, bot: 0x0a5a5a, sh: 0xe04a7a, g: 0x5ff2e0, pat: 'splatter', acc: ['pins', 'mask'] },
  { n: 'GHOST BOY ULTIMATE', set: 10, d: 'Teal cape, black armor, glowing 4:14, floating frost shards. PERK: every power upgraded.', u: ['special', 'all99'], top: 0x0a0a0e, bot: 0x0a0a0e, sh: 0x0a0a0e, g: 0x5ff2e0, cape: 0x0aa8a0, acc: ['armor', 'chest414', 'shards', 'cape', 'mask', 'trim'], fx: 'frost', perk: 'ultimate' }
];
SUITS.forEach(function (s, i) { s.id = i; });
var SET_NAMES = ['STARTER', 'STREET ORIGINS', 'GHOST CLASSICS', 'PHILLY PRIDE', 'MIMI ORIGINALS', 'TECH (BY KEYS)', 'VILLAIN-INSPIRED', 'SEASONAL & HOLIDAY', 'ALTERNATE UNIVERSE', 'ELITE', 'LEGENDARY'];

/* -------- procedural suit patterns -------- */
var _patCache = {};
function suitPattern(s) {
  if (!s.pat) return null;
  if (_patCache[s.id]) return _patCache[s.id];
  var base = '#' + new THREE.Color(s.top).getHexString(), gl = '#' + new THREE.Color(s.g).getHexString(), b2 = '#' + new THREE.Color(s.bot).getHexString();
  var t = canvasTex(128, 128, function (g, w, h) {
    g.fillStyle = base; g.fillRect(0, 0, w, h); var i, x, y;
    var R = function () { return Math.random(); };
    var palette = ['#ff4a4a', '#ffe14a', '#5ff2e0', '#4a8aff', '#ff4aa0', '#7aff6a', '#ffffff'];
    switch (s.pat) {
      case 'steps': g.fillStyle = '#d8d0c0'; for (i = 0; i < 6; i++) g.fillRect(0, 100 - i * 8, 30 + i * 16, 6); break;
      case 'stripes': for (i = 0; i < 8; i++) { g.fillStyle = palette[i % 5]; g.fillRect(i * 16, 0, 6, h); } break;
      case 'blocks': for (i = 0; i < 6; i++) { g.fillStyle = pick(['#e02a2a', '#2a4ae0', '#f0e020', '#ffffff', '#111111']); g.fillRect(R() * w, R() * h, 30 + R() * 40, 30 + R() * 40); } break;
      case 'swirl': for (i = 0; i < 40; i++) { g.strokeStyle = pick(['#ffb0d0', '#b0e0ff', '#fff0a0', '#c0ffc0', '#e0c0ff']); g.lineWidth = 6; g.beginPath(); g.arc(64, 64, i * 3, i, i + 2); g.stroke(); } break;
      case 'ribs': g.strokeStyle = gl; g.lineWidth = 4; g.beginPath(); g.moveTo(64, 10); g.lineTo(64, 90); g.stroke(); for (i = 0; i < 5; i++) { g.beginPath(); g.ellipse(64, 30 + i * 12, 30 - i * 2, 6, 0, PI * 0.1, PI * 0.9, true); g.stroke(); } break;
      case 'waves': g.strokeStyle = gl; g.lineWidth = 3; for (i = 0; i < 6; i++) { g.beginPath(); for (x = 0; x <= w; x += 4) g.lineTo(x, 12 + i * 20 + Math.sin(x * 0.12 + i) * 6); g.stroke(); } break;
      case 'ice': for (i = 0; i < 25; i++) { g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1.5; g.beginPath(); x = R() * w; y = R() * h; g.moveTo(x, y); g.lineTo(x + R() * 30 - 15, y + R() * 30 - 15); g.lineTo(x + R() * 30 - 15, y + R() * 30); g.stroke(); } break;
      case 'invert': g.fillStyle = b2; g.fillRect(0, 0, w / 2, h); break;
      case 'onion': for (i = 0; i < 30; i++) { g.fillStyle = pick(['#e8d8a0', '#6a3a1a', '#ffd040']); g.fillRect(R() * w, R() * h, 14, 5); } break;
      case 'sequin': for (i = 0; i < 160; i++) { g.fillStyle = pick(['#ffd040', '#ff80c0', '#ffffff', '#40e0ff']); g.beginPath(); g.arc(R() * w, R() * h, 3, 0, TAU); g.fill(); } break;
      case 'lights': for (i = 0; i < 4; i++) { g.strokeStyle = gl; g.lineWidth = 2; g.strokeRect(10 + i * 28, 30, 20, 30); g.beginPath(); g.moveTo(10 + i * 28, 30); g.lineTo(20 + i * 28, 18); g.lineTo(30 + i * 28, 30); g.stroke(); } break;
      case 'subway': g.lineWidth = 5; [['#ff7a20', 30], ['#3a8aff', 60], ['#3ad04a', 90]].forEach(function (l) { g.strokeStyle = l[0]; g.beginPath(); g.moveTo(0, l[1]); g.lineTo(50, l[1]); g.lineTo(80, l[1] - 20); g.lineTo(w, l[1] - 20); g.stroke(); }); for (i = 0; i < 8; i++) { g.fillStyle = '#fff'; g.beginPath(); g.arc(R() * w, R() * h, 3, 0, TAU); g.fill(); } break;
      case 'tags': for (i = 0; i < 10; i++) { g.strokeStyle = pick(palette); g.lineWidth = 4; g.beginPath(); x = R() * w; y = R() * h; g.moveTo(x, y); for (var k = 0; k < 5; k++) g.quadraticCurveTo(x + R() * 30 - 15, y + R() * 30 - 15, x + R() * 40 - 20, y + R() * 20 - 10); g.stroke(); g.fillStyle = g.strokeStyle; g.fillRect(x, y, 3, 10 + R() * 20); } break;
      case 'mural': for (i = 0; i < 8; i++) { g.fillStyle = pick(palette); g.beginPath(); g.arc(R() * w, R() * h, 10 + R() * 25, 0, TAU); g.fill(); } g.fillStyle = '#111'; g.font = 'bold 30px Impact'; g.fillText('GB', 40, 76); break;
      case 'splatter': for (i = 0; i < 30; i++) { g.fillStyle = pick(palette.slice(0, 6)); g.beginPath(); g.arc(R() * w, R() * h, 2 + R() * 9, 0, TAU); g.fill(); } break;
      case 'sketch': g.strokeStyle = '#333'; g.lineWidth = 1; for (i = 0; i < 60; i++) { x = R() * w; y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10, y + 10); g.stroke(); } for (i = 0; i < 30; i++) { x = R() * w; y = R() * h; g.beginPath(); g.moveTo(x + 10, y); g.lineTo(x, y + 10); g.stroke(); } break;
      case 'neon': g.lineWidth = 3; for (i = 0; i < 6; i++) { g.strokeStyle = pick(['#ff3af0', '#3af0ff', '#f0ff3a']); g.beginPath(); g.moveTo(R() * w, R() * h); g.bezierCurveTo(R() * w, R() * h, R() * w, R() * h, R() * w, R() * h); g.stroke(); } break;
      case 'stencil': g.fillStyle = '#111'; g.beginPath(); g.arc(64, 50, 26, 0, TAU); g.fill(); g.fillStyle = base; g.fillRect(52, 40, 8, 8); g.fillRect(68, 40, 8, 8); g.fillRect(50, 62, 28, 5); break;
      case 'glowmural': for (i = 0; i < 10; i++) { g.strokeStyle = pick(['#7aff9a', '#ff7af0', '#7af0ff']); g.lineWidth = 3; g.beginPath(); g.arc(R() * w, R() * h, 8 + R() * 18, 0, TAU); g.stroke(); } break;
      case 'circuit': g.strokeStyle = gl; g.lineWidth = 2; for (i = 0; i < 14; i++) { x = Math.floor(R() * 8) * 16; y = Math.floor(R() * 8) * 16; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16 * Math.floor(R() * 3), y); g.lineTo(x + 16 * Math.floor(R() * 3), y + 16 * Math.floor(R() * 3)); g.stroke(); g.fillStyle = gl; g.fillRect(x - 2, y - 2, 5, 5); } break;
      case 'pixel': for (x = 0; x < 8; x++) for (y = 0; y < 8; y++) { g.fillStyle = pick([base, b2, gl, '#ffffff']); g.fillRect(x * 16, y * 16, 16, 16); } break;
      case 'bars': g.fillStyle = gl; for (i = 0; i < 4; i++) for (var j = 0; j < 4; j++) g.fillRect(i * 32 + j * 6 + 4, 26 - j * 6, 4, 6 + j * 6); break;
      case 'glitch': for (i = 0; i < 14; i++) { g.fillStyle = pick(['#ff2a6a', '#2affe0', '#ffffff', '#111111']); g.fillRect(0, R() * h, w, 3 + R() * 8); } break;
      case 'prison': g.fillStyle = '#111'; for (i = 0; i < 8; i++) g.fillRect(0, i * 16, w, 8); break;
      case 'veins': g.strokeStyle = gl; g.lineWidth = 2; for (i = 0; i < 10; i++) { x = R() * w; y = 0; g.beginPath(); g.moveTo(x, y); while (y < h) { x += R() * 16 - 8; y += 8; g.lineTo(x, y); } g.stroke(); } break;
      case 'marigold': for (i = 0; i < 18; i++) { g.fillStyle = pick(['#ff7a10', '#ffd040', '#ff4aa0']); x = R() * w; y = R() * h; for (var p = 0; p < 6; p++) { g.beginPath(); g.arc(x + Math.cos(p) * 5, y + Math.sin(p) * 5, 4, 0, TAU); g.fill(); } } break;
      case 'confetti': for (i = 0; i < 60; i++) { g.fillStyle = pick(['#f0c040', '#ffffff', '#ff4aa0', '#5ff2e0']); g.fillRect(R() * w, R() * h, 4, 8); } break;
      case 'hearts': g.fillStyle = '#fff'; for (i = 0; i < 12; i++) { x = R() * w; y = R() * h; g.beginPath(); g.arc(x - 4, y, 5, 0, TAU); g.arc(x + 4, y, 5, 0, TAU); g.moveTo(x - 9, y + 2); g.lineTo(x, y + 12); g.lineTo(x + 9, y + 2); g.fill(); } break;
      case 'flowers': g.strokeStyle = '#2a6a1a'; g.lineWidth = 3; g.beginPath(); for (y = 0; y < h; y += 4) g.lineTo(64 + Math.sin(y * 0.1) * 30, y); g.stroke(); for (i = 0; i < 12; i++) { g.fillStyle = pick(['#ff8ad0', '#ffe14a', '#ffffff']); g.beginPath(); g.arc(R() * w, R() * h, 6, 0, TAU); g.fill(); } break;
      case 'stars': g.fillStyle = '#fff'; for (i = 0; i < 14; i++) { x = R() * 64; y = R() * 64; g.beginPath(); for (p = 0; p < 10; p++) { var rr = p % 2 ? 2.5 : 6; g.lineTo(x + Math.cos(p / 10 * TAU) * rr, y + Math.sin(p / 10 * TAU) * rr); } g.fill(); } g.fillStyle = '#d02a2a'; for (i = 0; i < 4; i++) g.fillRect(64, i * 32, 64, 16); break;
      case 'ink': g.strokeStyle = '#000'; g.lineWidth = 3; for (i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, i * 24); g.lineTo(w, i * 24 + 10); g.stroke(); } g.strokeRect(4, 4, w - 8, h - 8); break;
      case 'eyes': for (i = 0; i < 6; i++) { x = 20 + (i % 3) * 44; y = 30 + Math.floor(i / 3) * 60; g.strokeStyle = gl; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, 14, 7, 0, 0, TAU); g.stroke(); g.fillStyle = gl; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill(); } break;
      case 'speed': g.strokeStyle = gl; g.lineWidth = 2; for (i = 0; i < 14; i++) { y = R() * h; g.beginPath(); g.moveTo(R() * 40, y); g.lineTo(w, y); g.stroke(); } break;
      case 'crayon': g.lineWidth = 5; g.lineCap = 'round'; for (i = 0; i < 14; i++) { g.strokeStyle = pick(['#ff4a4a', '#4a8aff', '#ffe14a', '#3ad04a', '#ff8a20', '#9a4aff']); g.beginPath(); g.moveTo(R() * w, R() * h); for (var q = 0; q < 6; q++) g.lineTo(R() * w, R() * h); g.stroke(); } break;
      case 'shatter': for (i = 0; i < 20; i++) { g.strokeStyle = gl; g.lineWidth = 2; g.beginPath(); g.moveTo(64, 64); g.lineTo(R() * w, R() * h); g.stroke(); } break;
      case 'split': g.fillStyle = '#0a0a0e'; g.fillRect(w / 2, 0, w / 2, h); g.strokeStyle = gl; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke(); break;
      case 'skyline': g.fillStyle = '#f0c040'; for (i = 0; i < 12; i++) { var hh = 20 + R() * 60; g.fillRect(i * 11, h - hh, 9, hh); } break;
      case 'gold': g.strokeStyle = '#f0c040'; g.lineWidth = 4; for (i = 0; i < 5; i++) { g.beginPath(); for (x = 0; x <= w; x += 4) g.lineTo(x, 20 + i * 24 + Math.sin(x * 0.08 + i) * 8); g.stroke(); } break;
    }
  }, true);
  _patCache[s.id] = t; return t;
}

/* -------- apply a suit to Dee's rig -------- */
var _glowTarget = []; // materials that intensify in ghost form (per rig)
function glowMat(col, ei) { var m = uniqToon(col, { em: col, ei: ei || 0.6 }); m.userData.glowBase = ei || 0.6; _glowTarget.push(m); return m; }
function applySuit(r, s) {
  r.glowMats = []; _glowTarget = r.glowMats;
  var M = r.mats, pat = suitPattern(s);
  M.top.color.set(pat ? 0xffffff : s.top); M.top.map = pat; M.top.needsUpdate = true;
  M.bot.color.set(pat && s.pat !== 'invert' && s.pat !== 'split' && s.pat !== 'stars' ? 0xffffff : s.bot); M.bot.map = (s.pat === 'invert' || s.pat === 'stars') ? null : pat; M.bot.needsUpdate = true;
  M.shoe.color.set(s.sh);
  M.low.color.set(s.short ? (r.ghost ? SKIN.deeGhost : SKIN.dee) : (pat ? 0xffffff : s.top)); M.low.map = s.short ? null : pat; M.low.needsUpdate = true;
  [M.top, M.bot, M.low].forEach(function (m) { m.transparent = !!s.op || !!r.ghost; m.opacity = s.op || (r.ghost ? 0.92 : 1); });
  if (s.chrome) { M.top.emissive.set(0x303438); M.bot.emissive.set(0x303438); } else { M.top.emissive.set(0); M.bot.emissive.set(0); }
  M.gl.color.set(r.ghost ? SKIN.deeGhost : SKIN.dee); M.gr.color.set(r.ghost ? SKIN.deeGhost : SKIN.dee);
  r.cape = null;
  for (var k in r.mount) clearGroup(r.mount[k]);
  r.face.g.visible = true; r.parts.skull.visible = true; if (r.hair) r.hair.visible = true;
  r.fx = s.fx || null; r.suit = s;
  var acc = s.acc || [];
  var gm = glowMat(s.g, 0.5);
  var has = function (a) { return acc.indexOf(a) >= 0; };
  // default civilian look if no mask: beanie + hood
  acc.forEach(function (a) { buildAcc(r, a, s, gm); });
  if (s.id === -1) { beanie(r, [0xc02a2a, 0xf0f0f0, 0x2a3ac0]); hood(r, 0x8a8d94); }
}
// Dee's everyday clothes (no suit)
function applyCivvies(r) {
  applySuit(r, { id: -1, top: 0x8a8d94, bot: 0x1c1c22, sh: 0xeeeeee, g: 0x5ff2e0, acc: ['watch'] });
}
function buildAcc(r, a, s, gm) {
  var Mt = r.mount, i, tape = toon(0xc8c8cc), blk = toon(0x111111), cap = s.cape || s.top;
  switch (a) {
    case 'trash':
      // duct tape X on chest
      addBox(Mt.chest, 0.05, 0.42, 0.02, tape, 0, -0.18, 0.152, false, 0, 0, 0.6); addBox(Mt.chest, 0.05, 0.42, 0.02, tape, 0, -0.18, 0.153, false, 0, 0, -0.6);
      buildAcc(r, 'goggles', s, gm); buildAcc(r, 'bandana', s, gm);
      // mismatched gloves
      addMesh(Mt.handL, gSph(0.05, 8, 6), toon(0xd0a050), 0, 0, 0, 0.01).scale.set(1, 1.2, 0.8); addMesh(Mt.handR, gSph(0.052, 8, 6), toon(0x3a6ac0), 0, 0, 0, 0.01).scale.set(1, 1.2, 0.85);
      addMesh(Mt.elR, gCyl(0.055, 0.05, 0.06, 8), toon(0xff4a4a), 0, -0.24, 0); // knit cuff
      // cardboard guards
      var cb = toon(0xb08a5a);
      addBox(Mt.elL, 0.11, 0.18, 0.11, cb, 0, -0.13, 0, true); addBox(Mt.elR, 0.11, 0.18, 0.11, cb, 0, -0.13, 0, true);
      addBox(Mt.knL, 0.13, 0.26, 0.05, cb, 0, -0.2, 0.065, true); addBox(Mt.knR, 0.13, 0.26, 0.05, cb, 0, -0.2, 0.065, true);
      for (i = 0; i < 2; i++) { addBox(Mt.knL, 0.14, 0.015, 0.07, blk, 0, -0.12 - i * 0.14, 0.06); addBox(Mt.knR, 0.14, 0.015, 0.07, blk, 0, -0.12 - i * 0.14, 0.06); }
      // knee pads, one cracked
      addMesh(Mt.knL, gSph(0.07, 8, 6), toon(0x2a2a2a), 0, 0, 0.04, 0.01).scale.z = 0.6; var kp = addMesh(Mt.knR, gSph(0.07, 8, 6), toon(0x2a2a2a), 0, 0, 0.04, 0.01); kp.scale.z = 0.6; addBox(Mt.knR, 0.004, 0.08, 0.01, toon(0xdddddd), 0.01, 0, 0.085, false, 0, 0, 0.5);
      // can-tab chainmail shoulder patch
      for (i = 0; i < 9; i++) addMesh(Mt.shL, gTorus(0.014, 0.004, 3, 6), toon(0xd8d8e0, { em: 0x333333, ei: 0.5 }), (i % 3 - 1) * 0.03, 0.02 + Math.floor(i / 3) * -0.03, 0.05 + (i % 3) * 0.01, false, 0, 0.5, 0);
      // backpack-strap belt + fanny pack
      addMesh(Mt.hips, gCyl(0.175, 0.175, 0.04, 14), toon(0x2a4a2a), 0, 0.06, 0); addBox(Mt.hips, 0.14, 0.09, 0.07, toon(0x8a2a6a), 0.15, 0.03, 0.08, true, 0, 0.8, 0);
      // taped sneakers
      addBox(r.parts.legL.kn, 0.106, 0.03, 0.2, tape, 0, -0.41, 0.05); addBox(r.parts.legR.kn, 0.106, 0.03, 0.2, tape, 0, -0.41, 0.05);
      hood(r, s.top);
      break;
    case 'tapeX': addBox(Mt.chest, 0.05, 0.42, 0.02, tape, 0, -0.18, 0.152, false, 0, 0, 0.6); addBox(Mt.chest, 0.05, 0.42, 0.02, tape, 0, -0.18, 0.153, false, 0, 0, -0.6); break;
    case 'goggles':
      var st = addMesh(Mt.head, gCyl(0.142, 0.142, 0.03, 16), blk, 0, 0.12, 0);
      [-1, 1].forEach(function (k) { addMesh(Mt.face, gCyl(0.036, 0.036, 0.03, 12), toon(0x222222), k * 0.048, 0.118, 0.12, 0.006, PI / 2); addMesh(Mt.face, gCyl(0.03, 0.03, 0.032, 12), glowMat(0x5ff2e0, 0.7), k * 0.048, 0.118, 0.124, false, PI / 2); });
      break;
    case 'brassgoggles': [-1, 1].forEach(function (k) { addMesh(Mt.face, gCyl(0.038, 0.038, 0.04, 12), toon(0xd0a040), k * 0.048, 0.12, 0.12, 0.006, PI / 2); addMesh(Mt.face, gCyl(0.03, 0.03, 0.042, 12), glowMat(0xffa040, 0.6), k * 0.048, 0.12, 0.124, false, PI / 2); }); addMesh(Mt.head, gCyl(0.142, 0.142, 0.03, 16), toon(0x6a4a2a), 0, 0.12, 0); break;
    case 'bandana': case 'mask':
      var bm = a === 'bandana' ? toon(0x111111) : toon(s.top === 0xffffff ? 0x111111 : s.bot);
      var bd = addMesh(Mt.face, gSph(0.133, 12, 8, 0), bm, 0, 0.06, 0.01, 0.008); bd.scale.set(1.02, 0.55, 1.02);
      if (a === 'bandana') { // glow-in-the-dark ghost grin
        var gr = addMesh(Mt.face, gTorus(0.045, 0.006, 4, 10, PI), glowMat(0xd0ffd0, 0.8), 0, 0.055, 0.137); gr.rotation.z = PI;
        for (i = 0; i < 5; i++) addBox(Mt.face, 0.004, 0.018, 0.004, glowMat(0xd0ffd0, 0.8), -0.03 + i * 0.015, 0.035, 0.138);
      } else { [-1, 1].forEach(function (k) { var e = addMesh(Mt.face, gSph(0.028, 8, 6), gm, k * 0.048, 0.118, 0.115); e.scale.set(1.2, 0.8, 0.5); }); var mk2 = addMesh(Mt.face, gSph(0.137, 12, 8), bm, 0, 0.13, 0.0); mk2.scale.set(1.0, 0.55, 1.0); }
      break;
    case 'paintmask': var pm = addMesh(Mt.face, gSph(0.137, 12, 8), toon(0xf0f0f0), 0, 0.1, 0.005, 0.008); pm.scale.set(1, 1.1, 1); [-1, 1].forEach(function (k) { addMesh(Mt.face, gSph(0.03, 8, 6), toon(0x000000), k * 0.048, 0.12, 0.125).scale.set(1, 1.4, 0.4); }); addMesh(Mt.face, gTorus(0.04, 0.006, 4, 10, PI), toon(0x000000), 0, 0.05, 0.13, false, 0, 0, PI); r.face.g.visible = false; break;
    case 'faceless': var fl = addMesh(Mt.head, gSph(0.142, 16, 12), uniqToon(s.top, { op: s.op || 1 }), 0, 0.1, 0, 0.012); fl.scale.set(1.0, 1.12, 1.03); r.face.g.visible = false; if (r.hair) r.hair.visible = false; [-1, 1].forEach(function (k) { var e = addMesh(Mt.head, gSph(0.03, 8, 6), gm, k * 0.05, 0.12, 0.13); e.scale.set(1.3, 0.6, 0.4); }); break;
    case 'halfmask': var hmk = addMesh(Mt.head, geo('hemiL', function () { return new THREE.SphereGeometry(0.143, 12, 10, 0, PI); }), toon(0x0a0a0e), 0.002, 0.1, 0, 0.01); hmk.scale.set(1, 1.12, 1.03); addMesh(Mt.head, gSph(0.03, 8, 6), gm, 0.05, 0.12, 0.13).scale.set(1.3, 0.6, 0.4); break;
    case 'gloves': addMesh(Mt.handL, gSph(0.05, 8, 6), toon(0x111111), 0, 0, 0, 0.01).scale.set(1, 1.2, 0.8); addMesh(Mt.handR, gSph(0.05, 8, 6), toon(0x111111), 0, 0, 0, 0.01).scale.set(1, 1.2, 0.8); break;
    case 'hood': hood(r, s.top); var hh = addMesh(Mt.head, gSph(0.17, 12, 8), toon(s.top), 0, 0.12, -0.03, 0.012); hh.scale.set(1, 1.05, 1.05); if (r.hair) r.hair.visible = false; break;
    case 'strings': addBox(Mt.chest, 0.008, 0.18, 0.008, gm, -0.04, -0.05, 0.15); addBox(Mt.chest, 0.008, 0.18, 0.008, gm, 0.04, -0.05, 0.15); break;
    case 'cape': makeCape(r, cap, 1.0, 0.55, s.capePat ? suitPattern({ id: 'cape' + s.id, pat: s.capePat, top: cap, bot: cap, g: s.g }) : null); break;
    case 'sheet': makeCape(r, 0xf0f0f0, 1.1, 0.7); var sm2 = addMesh(Mt.head, gSph(0.18, 12, 8), toon(0xf0f0f0), 0, 0.12, -0.02, 0.012); r.face.g.visible = false; if (r.hair) r.hair.visible = false; [-1, 1].forEach(function (k) { addMesh(Mt.head, gSph(0.03, 6, 5), toon(0x000000), k * 0.055, 0.13, 0.165).scale.set(1, 1.4, 0.4); }); break;
    case 'cloak': var ck = addMesh(Mt.hips, gCyl(0.25, 0.45, 1.0, 12, 1), toon(s.top), 0, -0.3, 0, 0.015); makeCape(r, s.top, 1.2, 0.6); break;
    case 'robe': addMesh(Mt.hips, gCyl(0.22, 0.4, 0.85, 12), toon(s.top), 0, -0.35, 0, 0.015); break;
    case 'trench': addMesh(Mt.hips, gCyl(0.2, 0.32, 0.6, 12), toon(s.top), 0, -0.25, 0, 0.015); addBox(Mt.chest, 0.3, 0.05, 0.22, toon(s.top), 0, 0.04, 0.02, true); break;
    case 'floathands': [-1, 1].forEach(function (k) { var fh = addMesh(Mt.world, gSph(0.08, 8, 6), gm, k * 0.6, 1.4, 0.3); fh.userData.floatHand = k; }); break;
    case 'drips': for (i = 0; i < 8; i++) addMesh(Mt.chest, gCyl(0.01, 0.015, rand(0.05, 0.12), 5), gm, rand(-0.16, 0.16), rand(-0.45, -0.3), 0.14); break;
    case 'shards': for (i = 0; i < 6; i++) { var sd = addMesh(Mt.world, geo('oct', function () { return new THREE.OctahedronGeometry(0.08); }), glowMat(0xbfffff, 0.8), 0, 1.2, 0); sd.userData.shard = i; } break;
    case 'armor': var am = toon(s.top === 0xffffff ? 0xdddddd : new THREE.Color(s.top).multiplyScalar(0.8).getHex());
      addBox(Mt.chest, 0.44, 0.3, 0.3, am, 0, -0.1, 0.01, true); addMesh(Mt.shL, gSph(0.085, 8, 6), am, 0, 0.02, 0, true).scale.y = 0.7; addMesh(Mt.shR, gSph(0.085, 8, 6), am, 0, 0.02, 0, true).scale.y = 0.7;
      addBox(Mt.elL, 0.1, 0.16, 0.1, am, 0, -0.14, 0, true); addBox(Mt.elR, 0.1, 0.16, 0.1, am, 0, -0.14, 0, true); break;
    case 'pads': addMesh(Mt.shL, gSph(0.12, 8, 6), toon(s.top), 0, 0.03, 0, true).scale.set(1, 0.6, 1); addMesh(Mt.shR, gSph(0.12, 8, 6), toon(s.top), 0, 0.03, 0, true).scale.set(1, 0.6, 1); break;
    case 'helmet': var hl = addMesh(Mt.head, gSph(0.165, 14, 10), toon(s.top), 0, 0.12, 0, 0.014); addBox(Mt.face, 0.2, 0.05, 0.03, gm, 0, 0.12, 0.155); r.face.g.visible = false; if (r.hair) r.hair.visible = false; break;
    case 'knighthelm': addMesh(Mt.head, gCyl(0.16, 0.16, 0.3, 12), toon(0x9aa0aa), 0, 0.12, 0, 0.014); addBox(Mt.face, 0.18, 0.02, 0.02, gm, 0, 0.13, 0.165); addMesh(Mt.head, gCone(0.03, 0.2, 5), toon(0xd02a2a), 0, 0.35, -0.04); r.face.g.visible = false; if (r.hair) r.hair.visible = false; break;
    case 'spacehelm': var sp = addMesh(Mt.head, gSph(0.22, 14, 10), toon(0xccddff, { op: 0.45, dw: false }), 0, 0.1, 0); addMesh(Mt.head, gTorus(0.2, 0.025, 6, 16), toon(0xdddddd), 0, -0.05, 0, false, PI / 2); addBox(Mt.head, 0.005, 0.14, 0.01, toon(0xffffff), 0.05, 0.14, 0.215, false, 0, 0, 0.5); break;
    case 'pack': addBox(Mt.back, 0.32, 0.4, 0.18, toon(0xdddddd), 0, -0.15, -0.2, true); break;
    case 'visor': addBox(Mt.face, 0.24, 0.05, 0.05, gm, 0, 0.12, 0.12, true); break;
    case 'lantern': var lt = new THREE.Group(); lt.position.set(0, -0.15, 0.05); Mt.handL.add(lt); addBox(lt, 0.1, 0.14, 0.1, toon(0x3a2a1a), 0, 0, 0, true); addMesh(lt, gSph(0.045, 8, 6), glowMat(0xffc040, 1.5), 0, 0, 0); addMesh(lt, gTorus(0.04, 0.006, 4, 8, PI), toon(0x3a2a1a), 0, 0.09, 0); r.lantern = lt; break;
    case 'drone': var dr = new THREE.Group(); Mt.world.add(dr); dr.userData.drone = true; addBox(dr, 0.25, 0.06, 0.25, toon(0x3a3a4a), 0, 0, 0, true); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) { addMesh(dr, gCyl(0.07, 0.07, 0.01, 10), toon(0x888888, { op: 0.5 }), p[0] * 0.14, 0.04, p[1] * 0.14); }); addMesh(dr, gSph(0.03, 6, 5), glowMat(0xff7a20, 1), 0, -0.02, 0.13); break;
    case 'chest414': var ct = textSpriteTex('4:14', { w: 128, h: 64, font: 'bold 48px Courier New, monospace', fill: '#' + new THREE.Color(s.g).getHexString(), stroke: '#000', lw: 4 }); var cm = new THREE.MeshBasicMaterial({ map: ct, transparent: true }); addMesh(Mt.chest, new THREE.PlaneGeometry(0.26, 0.13), cm, 0, -0.08, 0.155); break;
    case 'meter': var mt = textSpriteTex('|||||', { w: 128, h: 64, font: 'bold 48px monospace', fill: '#5ff2e0', bg: '#111', lw: 2 }); addMesh(Mt.chest, new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshBasicMaterial({ map: mt }), 0, -0.1, 0.155); break;
    case 'hitcounter': var hc = textSpriteTex('x99 HITS', { w: 256, h: 64, font: 'bold 40px Impact', fill: '#ffe14a' }); addMesh(Mt.back, new THREE.PlaneGeometry(0.3, 0.08), new THREE.MeshBasicMaterial({ map: hc, transparent: true }), 0, -0.15, -0.153, false, 0, PI, 0); break;
    case 'routesign': var rs = textSpriteTex('ROUTE 4', { w: 256, h: 96, font: 'bold 52px Arial Black', fill: '#ffe14a', bg: '#111', border: '#ffe14a', lw: 3 }); addMesh(Mt.back, new THREE.PlaneGeometry(0.32, 0.12), new THREE.MeshBasicMaterial({ map: rs }), 0, -0.12, -0.155, false, 0, PI, 0); break;
    case 'drivercap': addMesh(Mt.head, gCyl(0.15, 0.15, 0.07, 12), toon(0x1f2f5a), 0, 0.22, 0, 0.01); addBox(Mt.head, 0.2, 0.015, 0.12, blk, 0, 0.19, 0.12); break;
    case 'crack': addBox(Mt.chest, 0.02, 0.35, 0.02, toon(0x1a1008), 0.02, -0.15, 0.153, false, 0, 0, 0.15); break;
    case 'fan': var fn = new THREE.Group(); fn.position.set(0, -0.05, -0.22); Mt.back.add(fn); for (i = 0; i < 11; i++) { var f = new THREE.Group(); f.rotation.z = -1.1 + i / 10 * 2.2; fn.add(f); var fe = addMesh(f, gCone(0.06, 0.8, 5), toon(pick([0xff4aa0, 0xffd040, 0x40e0ff, 0xffffff])), 0, 0.45, 0, 0.01); fe.scale.z = 0.3; } break;
    case 'headphones': var hp = addMesh(Mt.head, gTorus(0.15, 0.015, 5, 14, PI), toon(0x222222), 0, 0.12, 0, false, 0, 0, 0); hp.rotation.y = PI / 2; [-1, 1].forEach(function (k) { addMesh(Mt.head, gCyl(0.05, 0.05, 0.04, 10), gm, k * 0.145, 0.08, 0, 0.008, 0, 0, PI / 2); }); break;
    case 'headband': addMesh(Mt.head, gCyl(0.142, 0.142, 0.035, 16), gm, 0, 0.17, 0); break;
    case 'hairnet': var hn = addMesh(Mt.head, gSph(0.15, 10, 8), toon(0xffffff, { op: 0.5, dw: false }), 0, 0.15, 0); hn.scale.y = 0.85; break;
    case 'vest': addBox(Mt.chest, 0.44, 0.42, 0.32, toon(0xff7a20), 0, -0.18, 0); addBox(Mt.chest, 0.45, 0.035, 0.33, glowMat(0xdfff40, 0.6), 0, -0.12, 0); addBox(Mt.chest, 0.45, 0.035, 0.33, glowMat(0xdfff40, 0.6), 0, -0.28, 0); break;
    case 'puffer': addBox(Mt.chest, 0.47, 0.17, 0.35, toon(s.top), 0, -0.06, 0, true); addBox(Mt.chest, 0.45, 0.17, 0.34, toon(s.top), 0, -0.25, 0, true); break;
    case 'beanie': beanie(r, [0xc02a2a, 0xf0f0f0, 0x2a3ac0]); break;
    case 'cardboard': var cbm = toon(0xb08a5a); addBox(Mt.chest, 0.46, 0.44, 0.34, cbm, 0, -0.17, 0, true); addBox(Mt.shL, 0.16, 0.1, 0.16, cbm, 0, 0.02, 0, true); addBox(Mt.shR, 0.16, 0.1, 0.16, cbm, 0, 0.02, 0, true); addBox(Mt.knL, 0.14, 0.3, 0.14, cbm, 0, -0.2, 0, true); addBox(Mt.knR, 0.14, 0.3, 0.14, cbm, 0, -0.2, 0, true); addBox(Mt.elL, 0.11, 0.2, 0.11, cbm, 0, -0.14, 0, true); addBox(Mt.elR, 0.11, 0.2, 0.11, cbm, 0, -0.14, 0, true); break;
    case 'bucket': addMesh(Mt.head, gCyl(0.16, 0.13, 0.3, 12), toon(0x8a8a9a), 0, 0.14, 0, 0.012); addBox(Mt.face, 0.16, 0.025, 0.02, toon(0x000000), 0, 0.13, 0.155); r.face.g.visible = false; if (r.hair) r.hair.visible = false; break;
    case 'cuphat': addMesh(Mt.head, gCyl(0.16, 0.11, 0.24, 12), toon(0xffffff), 0, 0.3, 0, 0.012); addMesh(Mt.head, gSph(0.15, 10, 6), toon(0xd01a2a), 0, 0.42, 0).scale.y = 0.5; break;
    case 'pretzel': var pz = toon(0x8a5a2a, { em: 0x3a2008, ei: 0.3 }); addMesh(Mt.chest, gTorus(0.05, 0.015, 5, 12), pz, -0.035, -0.1, 0.155); addMesh(Mt.chest, gTorus(0.05, 0.015, 5, 12), pz, 0.035, -0.1, 0.155); addMesh(Mt.chest, gTorus(0.07, 0.015, 5, 12, PI), pz, 0, -0.08, 0.155); break;
    case 'pins': var pc = [0xff4a4a, 0xffe14a, 0x5ff2e0, 0xffffff, 0x9a5aff]; for (i = 0; i < 8; i++) addMesh(Mt.chest, gCyl(0.018, 0.018, 0.01, 8), toon(pc[i % 5]), (i % 2 ? 0.1 : -0.1), -0.04 - Math.floor(i / 2) * 0.07, 0.15, false, PI / 2); break;
    case 'trim': addMesh(Mt.chest, gTorus(0.2, 0.008, 4, 20), gm, 0, -0.38, 0, false, PI / 2); addBox(Mt.chest, 0.012, 0.42, 0.012, gm, 0, -0.18, 0.152); addBox(r.parts.legL.hp, 0.012, 0.4, 0.012, gm, 0.075, -0.2, 0); addBox(r.parts.legR.hp, 0.012, 0.4, 0.012, gm, -0.075, -0.2, 0); break;
    case 'chains': for (i = 0; i < 9; i++) addMesh(Mt.chest, gTorus(0.025, 0.007, 4, 8), toon(0x8a8a8a), -0.18 + i * 0.045, -0.05 - i * 0.035, 0.14, false, 0, i % 2 ? PI / 2 : 0, 0); break;
    case 'junk': addMesh(Mt.chest, gTorus(0.1, 0.035, 6, 12), toon(0x1a1a1a), 0, -0.15, 0.16); addBox(Mt.shL, 0.14, 0.08, 0.14, toon(0x9a9aa0), 0, 0.04, 0, true); break;
    case 'wires': for (i = 0; i < 3; i++) addMesh(Mt.chest, gTorus(0.2 - i * 0.01, 0.006, 4, 20), gm, 0, -0.05 - i * 0.14, 0, false, PI / 2 + 0.2); break;
    case 'tie': addBox(Mt.chest, 0.05, 0.3, 0.02, blk, 0, -0.18, 0.152); break;
    case 'longarms': r.parts.armL.sh.scale.y = 1.25; r.parts.armR.sh.scale.y = 1.25; break;
    case 'pumpkin': var pk = addMesh(Mt.head, gSph(0.19, 12, 8), toon(0xff7a10), 0, 0.12, 0, 0.014); pk.scale.set(1.1, 0.9, 1); [-1, 1].forEach(function (k) { addMesh(Mt.head, gCone(0.035, 0.05, 3), glowMat(0xffc040, 1.2), k * 0.06, 0.15, 0.17, false, -PI / 2); }); addBox(Mt.head, 0.12, 0.025, 0.02, glowMat(0xffc040, 1.2), 0, 0.05, 0.175); addMesh(Mt.head, gCyl(0.02, 0.02, 0.06, 5), toon(0x2a6a1a), 0, 0.3, 0); r.face.g.visible = false; if (r.hair) r.hair.visible = false; break;
    case 'sugarskull': var sk = addMesh(Mt.face, gSph(0.137, 12, 9), toon(0xfaf6ee), 0, 0.1, 0.005, 0.008); sk.scale.set(1, 1.12, 1); [-1, 1].forEach(function (k) { addMesh(Mt.face, gSph(0.032, 8, 6), toon(0x111111), k * 0.048, 0.12, 0.115); addMesh(Mt.face, gTorus(0.035, 0.006, 4, 10), toon(0xff4aa0), k * 0.048, 0.12, 0.125); }); for (i = 0; i < 5; i++) addMesh(Mt.face, gSph(0.008, 4, 3), toon(pick([0xff4aa0, 0x5ff2e0, 0xffd040])), (i - 2) * 0.02, 0.18, 0.12); r.face.g.visible = false; break;
    case 'stringlights': for (i = 0; i < 18; i++) { var aa = i / 18 * TAU * 2.5; addMesh(Mt.chest, gSph(0.014, 5, 4), glowMat(pick([0xff3a3a, 0x3aff5a, 0xffe14a, 0x3a8aff]), 1.2), Math.cos(aa) * 0.2, -0.42 + i * 0.025, Math.sin(aa) * 0.15); } break;
    case 'fedora': addMesh(Mt.head, gCyl(0.24, 0.24, 0.015, 14), toon(0x3a2a1a), 0, 0.2, 0, 0.008); addMesh(Mt.head, gCyl(0.12, 0.14, 0.12, 12), toon(0x3a2a1a), 0, 0.26, 0, 0.01); break;
    case 'flatcap': var fc = addMesh(Mt.head, gSph(0.15, 10, 6), toon(0x5a4a3a), 0, 0.18, 0.02, 0.01); fc.scale.set(1.05, 0.45, 1.15); addBox(Mt.head, 0.18, 0.015, 0.08, toon(0x5a4a3a), 0, 0.17, 0.15); break;
    case 'suspenders': addBox(Mt.chest, 0.025, 0.45, 0.02, toon(0x2a1a0a), -0.08, -0.2, 0.15); addBox(Mt.chest, 0.025, 0.45, 0.02, toon(0x2a1a0a), 0.08, -0.2, 0.15); break;
    case 'samurai': var sa = toon(0x8a1a1a); addBox(Mt.chest, 0.46, 0.4, 0.32, sa, 0, -0.15, 0, true); for (i = 0; i < 4; i++) addBox(Mt.chest, 0.47, 0.012, 0.33, toon(0xf0c040), 0, -0.02 - i * 0.09, 0); addBox(Mt.shL, 0.18, 0.04, 0.16, sa, 0.04, 0.02, 0, true, 0, 0, -0.4); addBox(Mt.shR, 0.18, 0.04, 0.16, sa, -0.04, 0.02, 0, true, 0, 0, 0.4); addMesh(Mt.head, gSph(0.16, 12, 8), toon(0x1a1a1a), 0, 0.14, 0, 0.012).scale.y = 0.8; addMesh(Mt.head, gCone(0.03, 0.22, 4), toon(0xf0c040), -0.06, 0.32, 0.08, false, 0, 0, 0.5); addMesh(Mt.head, gCone(0.03, 0.22, 4), toon(0xf0c040), 0.06, 0.32, 0.08, false, 0, 0, -0.5); if (r.hair) r.hair.visible = false; break;
    case 'mech': var me = toon(0x5a5a6a); addBox(Mt.chest, 0.52, 0.44, 0.38, me, 0, -0.15, 0, true); addMesh(Mt.chest, gCyl(0.06, 0.06, 0.03, 12), gm, 0, -0.1, 0.2, false, PI / 2); addMesh(Mt.shL, gSph(0.12, 8, 6), me, 0, 0, 0, true); addMesh(Mt.shR, gSph(0.12, 8, 6), me, 0, 0, 0, true); addBox(Mt.elL, 0.13, 0.22, 0.13, me, 0, -0.14, 0, true); addBox(Mt.elR, 0.13, 0.22, 0.13, me, 0, -0.14, 0, true); addBox(Mt.knL, 0.14, 0.3, 0.16, me, 0, -0.2, 0, true); addBox(Mt.knR, 0.14, 0.3, 0.16, me, 0, -0.2, 0, true); break;
    case 'gauntlets': addBox(Mt.elL, 0.16, 0.2, 0.16, toon(0x3a3a3a), 0, -0.2, 0, true); addBox(Mt.elR, 0.16, 0.2, 0.16, toon(0x3a3a3a), 0, -0.2, 0, true); addMesh(Mt.handL, gSph(0.09, 8, 6), toon(0x4a4a4a), 0, 0, 0, true); addMesh(Mt.handR, gSph(0.09, 8, 6), toon(0x4a4a4a), 0, 0, 0, true); break;
    case 'gears': for (i = 0; i < 4; i++) addMesh(Mt.chest, gTorus(0.04, 0.012, 4, 8), toon(0xd0a040), rand(-0.12, 0.12), rand(-0.35, -0.05), 0.155); break;
    case 'puppet': [Mt.handL, Mt.handR].forEach(function (h) { addMesh(h, gCyl(0.003, 0.003, 1.2, 3), toon(0xffffff, { em: 0xff6ad5, ei: 0.6 }), 0, 0.6, 0); }); break;
    case 'crown': for (i = 0; i < 7; i++) { var ca = i / 7 * TAU; addMesh(Mt.head, gCone(0.025, 0.1, 4), glowMat(0xbfffff, 0.8), Math.cos(ca) * 0.12, 0.26, Math.sin(ca) * 0.12); } break;
    case 'floatcrown': var fcr = new THREE.Group(); fcr.position.y = 0.42; Mt.head.add(fcr); fcr.userData.spin = true; for (i = 0; i < 6; i++) { var fa = i / 6 * TAU; addMesh(fcr, gCone(0.025, 0.1, 4), gm, Math.cos(fa) * 0.12, 0, Math.sin(fa) * 0.12); } addMesh(fcr, gTorus(0.12, 0.01, 4, 16), gm, 0, -0.04, 0, false, PI / 2); break;
    case 'halo': var hal = addMesh(Mt.head, gTorus(0.13, 0.012, 4, 20), glowMat(0xfff0a0, 1.5), 0, 0.36, 0, false, PI / 2); break;
    case 'tricorn': for (i = 0; i < 3; i++) { var tc = addMesh(Mt.head, gCyl(0.2, 0.2, 0.06, 3), toon(0x111111), 0, 0.22, 0, 0.008); tc.rotation.y = PI / 6; } addMesh(Mt.head, gCyl(0.12, 0.14, 0.1, 10), toon(0x111111), 0, 0.26, 0); break;
    case 'cartoon': addMesh(Mt.handL, gSph(0.07, 8, 6), toon(0xffffff), 0, 0, 0, true); addMesh(Mt.handR, gSph(0.07, 8, 6), toon(0xffffff), 0, 0, 0, true); [-1, 1].forEach(function (k) { addMesh(Mt.face, gSph(0.035, 8, 6), toon(0xffffff), k * 0.04, 0.13, 0.11, 0.006).scale.set(0.8, 1.4, 0.5); addMesh(Mt.face, gSph(0.015, 6, 4), toon(0x000000), k * 0.04, 0.125, 0.13).scale.set(0.8, 1.6, 0.5); }); break;
    case 'watch': var wt = addBox(r.parts.armL.el, 0.06, 0.03, 0.07, toon(0x222222), 0, -0.24, 0); addBox(wt, 0.04, 0.032, 0.05, toon(0x9fb59a), 0, 0, 0.012); r.watchMesh = wt; break;
  }
}
