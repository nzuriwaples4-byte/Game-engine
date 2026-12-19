/* =====================================================================
   DEMO LAYER: player controller, powers, combat, enemies, crowds, HUD,
               origin comic, title screen, main loop
   ===================================================================== */
var GAME = { state: 'loading', time: 0, hollow: false, freeze: 0, shake: 0, heat: 0, rep: 15, tokens: 0, xp: 0, level: 1, souls: 0, crimes: 0, suitIdx: 0, timeFrozen: false, forceNight: false, weatherLock: false, objective: null };
GAME.addHeat = function (x, z, n) { GAME.heat += n; };
var PLAYER = null, ENEMIES = [], PEDS = [], SHOTS = [], SOULS = [];
var DEMO_SUITS = [0, 1, 3, 11, 12, 17, 20, 23, 31, 35, 40, 42, 50, 64, 66, 71, 73, 82, 90, 100];
function hasPerk(p) { return PLAYER && PLAYER.rig.suit && (PLAYER.rig.suit.perk === p || PLAYER.rig.suit.perk === 'ultimate'); }
function camShake(a) { GAME.shake = Math.max(GAME.shake, a); }
function impactFrame() { GAME.freeze = 2; POST.mat.uniforms.inv.value = 1; setTimeout(function () { POST.mat.uniforms.inv.value = 0; }, 70); }
function breakPropsNear(x, z, r) {
  propsNear(x, z, r).forEach(function (it) {
    killProp(it); emit(it.x, 0.8, it.z, 12, { colors: [0x888888, 0xd02a2a, 0x2a4ac0], speed: 6, size: 0.3 });
    if (it.type === 'hydrant') { SPRAYS.push({ x: it.x, z: it.z, t: 25 }); sfxWord('SPLOOSH!', new V3(it.x, 1, it.z)); AUDIO.play('splash'); }
    GAME.addHeat(x, z, 0.5);
  });
}
var SPRAYS = [];
function damageArea(x, z, r, dmg, o) {
  ENEMIES.forEach(function (e) { if (e.dead) return; var d = Math.hypot(e.pos.x - x, e.pos.z - z); if (d < r) hitEnemy(e, dmg * (1 - d / r * 0.5), { x: e.pos.x - x, z: e.pos.z - z, knock: o.knock || 8, up: o.up || 4 }); });
}

/* ---------------- player ---------------- */
function makePlayer() {
  var r = CAST.dee(); applySuit(r, SUITS[0]); scene.add(r.root);
  PLAYER = { rig: r, pos: new V3(), vel: new V3(), yaw: 0, camYaw: 0, camPitch: 0.25, onGround: true, ghost: false, hp: 100, fade: 100, phasing: 0, faded: 0, echo: false, jumps: 0, state: 'idle', atk: 0, atkState: null, combo: 0, comboT: 0, cdBlink: 0, cdChill: 0, cdSlam: 0, cdPoss: 0, dodge: 0, iframe: 0, hurtT: 0, slamming: false, lifted: null, salt: 0, wallT: 0, camDist: 6, hits: 0 };
  return PLAYER;
}
function setGhost(on) {
  var P = PLAYER, r = P.rig; if (P.ghost === on) return;
  if (on && P.fade < 8) { toast('<b>TOO FADED!</b> Switch back and breathe.', 'red'); return; }
  P.ghost = on; r.ghost = on;
  r.mats.skin.color.set(on ? SKIN.deeGhost : SKIN.dee); r.mats.skin.transparent = on; r.mats.skin.opacity = on ? 0.82 : 1;
  r.mats.gl.color.copy(r.mats.skin.color); r.mats.gr.color.copy(r.mats.skin.color);
  [r.mats.top, r.mats.bot, r.mats.low].forEach(function (m) { m.transparent = on || !!r.suit.op; m.opacity = r.suit.op || (on ? 0.9 : 1); });
  r.face.pupils.forEach(function (p) { p.material = on ? toon(0x5ff2e0, { em: 0x5ff2e0, ei: 2 }) : toon(p === r.face.pupils[0] ? 0x9a8a7a : 0x4a2a14); });
  emit(P.pos.x, P.pos.y + 1, P.pos.z, 50, { colors: on ? [0xcfffff, 0x5ff2e0, 0xffffff] : [0xffffff, 0xffe0c0], speed: 7, life: 0.9, size: 0.3, grav: 2 });
  AUDIO.play(on ? 'transform' : 'unform'); if (on) flashScreen();
  $('formtag').textContent = on ? 'GHOST FORM' : 'HUMAN'; $('formtag').className = on ? 'ghost' : '';
  $('watch').className = on ? 'frozen' : '';
  if (!on) { P.phasing = 0; P.faded = 0; P.echo = false; if (GAME.hollow) toggleHollow(); if (P.lifted) dropCar(); }
}
function useFade(n) { var P = PLAYER, mul = (ENV.rainAmt > 0.5 || nearWater()) ? 2 : 1; if (hasPerk('ultimate')) mul *= 0.7; if (P.fade < n * mul) { toast('Not enough humanity left. Go human (G) to recover.', 'red', 2000); return false; } P.fade -= n * mul; return true; }
function nearWater() { var p = PLAYER.pos; if (inRiver(p.x, p.z)) return true; for (var i = 0; i < SPRAYS.length; i++) if (dist2(SPRAYS[i].x, SPRAYS[i].z, p.x, p.z) < 25) return true; return false; }
function camFwd() { return { x: -Math.sin(PLAYER.camYaw), z: -Math.cos(PLAYER.camYaw) }; }

function updatePlayer(dt) {
  var P = PLAYER, r = P.rig, mv = moveVec(), f = camFwd(), rt = { x: Math.cos(P.camYaw), z: -Math.sin(P.camYaw) };
  var look = lookDelta(); P.camYaw -= look.x; P.camPitch = clamp(P.camPitch + look.y, -0.5, 1.2);
  var wish = { x: f.x * mv.y + rt.x * mv.x, z: f.z * mv.y + rt.z * mv.x }, wl = Math.hypot(wish.x, wish.z);
  ['cdBlink', 'cdChill', 'cdSlam', 'cdPoss', 'atk', 'dodge', 'iframe', 'hurtT', 'comboT', 'salt'].forEach(function (k) { if (P[k] > 0) P[k] -= dt; });
  if (P.comboT <= 0 && P.combo) { P.combo = 0; }
  // form / meters
  if (pressed('ghost')) setGhost(!P.ghost);
  if (P.ghost) { P.fade -= dt * (0.9 + (P.faded > 0 ? 2.5 : 0) + (GAME.hollow ? 1.5 : 0)) * ((ENV.rainAmt > 0.5 || nearWater()) ? 1.6 : 1); if (P.fade <= 0) { P.fade = 0; setGhost(false); P.hurtT = 1.5; toast('<b>FADED OUT!</b> Dee snaps back to human.', 'red'); } }
  else P.fade = Math.min(100, P.fade + dt * 6);
  if (P.phasing > 0) { P.phasing -= dt; if (P.phasing <= 0) endPhase(); }
  if (P.faded > 0) { P.faded -= dt; if (P.faded <= 0) setFaded(false); }
  if (P.hp < 100 && P.hurtT <= 0) P.hp = Math.min(100, P.hp + dt * 2);
  // powers
  if (P.ghost) {
    if (pressed('p1')) { if (P.phasing > 0) endPhase(); else if (useFade(4)) { P.phasing = 6; sfxWord('FSSSH!', P.pos); AUDIO.play('phase'); } }
    if (pressed('p2')) { if (P.faded > 0) setFaded(false); else if (useFade(5)) setFaded(true); }
    if (pressed('p3') || pressed('lift')) { if (P.lifted) throwCar(); else if (!P.onGround) startSlam(); else tryLift(); }
    if (pressed('p4') && P.cdChill <= 0 && useFade(4)) graveChill();
    if (pressed('p5')) { P.echo = !P.echo; AUDIO.play('vwoop', 0.4); }
    if ((pressed('p6') || pressed('blink')) && P.cdBlink <= 0 && useFade(3)) hollowStep(wl > 0.1 ? wish : f);
    if (pressed('p7') && P.cdPoss <= 0) possess();
    if (pressed('hollow')) toggleHollow();
    if (pressed('usepower')) { var pw = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'][GAME.selPower || 0]; I.state[pw] = true; I.prev[pw] = false; }
  } else if (['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'hollow', 'blink'].some(pressed)) toast('Powers need <b>GHOST FORM</b>, press G.', '', 1600);
  if (pressed('cyclen')) GAME.selPower = ((GAME.selPower || 0) + 1) % 7;
  if (pressed('cyclep')) GAME.selPower = ((GAME.selPower || 0) + 6) % 7;
  if (pressed('suits')) cycleSuit();
  // movement
  var sprint = down('sprint'), spd = P.ghost ? (sprint ? 17 : 10) : (sprint ? 12.5 : 7.5);
  if (P.salt > 0 && P.ghost) spd *= 0.5;
  if (P.lifted) spd *= 0.6;
  var acc = P.onGround ? 14 : (P.ghost ? 4 : 2.5);
  var gliding = P.ghost && !P.onGround && down('jump') && P.vel.y < 1 && !P.slamming;
  if (gliding) { spd = Math.max(spd, 24); acc = 3; }
  if (P.atk > 0.1 && P.onGround) { spd *= 0.15; }
  P.vel.x = lerp(P.vel.x, wish.x * spd, Math.min(1, acc * dt)); P.vel.z = lerp(P.vel.z, wish.z * spd, Math.min(1, acc * dt));
  if (gliding && wl < 0.1) { P.vel.x = lerp(P.vel.x, Math.sin(P.yaw) * 20, dt * 2); P.vel.z = lerp(P.vel.z, Math.cos(P.yaw) * 20, dt * 2); }
  // jump
  if (pressed('jump')) {
    if (P.onGround) { P.vel.y = P.ghost ? 12 : 10; P.onGround = false; P.jumps = 1; }
    else if (P.ghost && P.jumps < 2) { P.vel.y = 11; P.jumps = 2; emit(P.pos.x, P.pos.y, P.pos.z, 14, { color: 0xcfffff, speed: 4, size: 0.25 }); }
  }
  // dodge
  if (pressed('dodge') && P.dodge <= 0) {
    var dd = wl > 0.1 ? wish : { x: -f.x, z: -f.z }, dl = Math.hypot(dd.x, dd.z); P.vel.x = dd.x / dl * 22; P.vel.z = dd.z / dl * 22; P.dodge = 0.55; P.iframe = 0.35;
    if (P.ghost) { sfxWord('FSSSH!', P.pos, 0.7); AUDIO.play('phase', 0.5); } else AUDIO.play('whiff');
  }
  // gravity
  var grav = P.slamming ? -60 : (P.ghost ? -20 : -28);
  if (gliding) { P.vel.y = Math.max(P.vel.y + grav * dt, -2.5); } else P.vel.y += grav * dt;
  if (P.atk > 0 && !P.onGround && P.atkAir) P.vel.y = Math.max(P.vel.y, -1);
  if (P.phasing > 0 && down('jump') && insideSolid(P.pos.x, P.pos.y + 1, P.pos.z)) P.vel.y = 9; // rise through floors
  // integrate
  P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt; P.pos.y += P.vel.y * dt;
  P.pos.x = clamp(P.pos.x, WORLD.minX + 5, WORLD.maxX - 5); P.pos.z = clamp(P.pos.z, WORLD.minZ + 5, WORLD.maxZ - 5);
  // collisions
  P.wallrun = false;
  if (P.phasing <= 0) {
    var c = collideCyl(P.pos, 0.4, 1.7);
    if (c.hit && wl > 0.1 && (wish.x * c.nx + wish.z * c.nz) < -0.4 && c.box.y1 > P.pos.y + 1) {
      if (P.ghost) { P.vel.y = Math.max(P.vel.y, 12); P.wallrun = true; P.jumps = 1; if (Math.random() < 0.4) emit(P.pos.x - c.nx * 0.4, P.pos.y, P.pos.z - c.nz * 0.4, 1, { color: 0xcfffff, speed: 1, size: 0.3 }); }
      else if (down('jump') || c.box.y1 - P.pos.y < 2.2) { P.vel.y = c.box.y1 - P.pos.y < 2.2 ? 7 : 4.5; P.wallrun = true; P.climb = true; }
      P.wallBox = c.box; P.wallN = c;
    }
    if (!P.wallrun && P.wallBox && P.pos.y > P.wallBox.y1 - 1.2 && P.vel.y > 0) { P.vel.x -= P.wallN.nx * 6; P.vel.z -= P.wallN.nz * 6; P.wallBox = null; }
    collideCars(P.pos, 0.4, 1.7);
  } else if (Math.random() < 0.5) emit(P.pos.x, P.pos.y + 1, P.pos.z, 1, { color: 0x9ffff4, speed: 1, grav: 0, life: 0.5, size: 0.4 });
  // ground
  var dive = P.phasing > 0 && down('slide');
  var g = dive ? 0 : groundAt(P.pos.x, P.pos.z, P.pos.y);
  if (P.phasing > 0 && !dive && insideSolid(P.pos.x, P.pos.y + 0.5, P.pos.z)) g = Math.max(0, g);
  var cu = carUnder(P.pos.x, P.pos.z); if (cu && !dive) { var top = (cu.y || 0) + cu.T.H; if (top <= P.pos.y + 0.8) g = Math.max(g, top); }
  var tu = trainUnder(P.pos.x, P.pos.z, P.pos.y); P.onTrain = false;
  if (tu && !dive && tu.top <= P.pos.y + 0.8) { g = Math.max(g, tu.top); if (P.pos.y <= tu.top + 0.05) { P.pos.x += EL.vel.x * dt; P.pos.z += EL.vel.z * dt; P.onTrain = true; } }
  var wasAir = !P.onGround;
  if (P.pos.y <= g) {
    P.pos.y = g; if (P.vel.y < 0) { if (wasAir && P.vel.y < -18 && !P.slamming) camShake(0.3); P.vel.y = 0; }
    P.onGround = true; P.jumps = 0; if (P.slamming) landSlam();
  } else if (P.pos.y > g + 0.15) P.onGround = false;
  // facing
  var hs = Math.hypot(P.vel.x, P.vel.z);
  if (hs > 0.6 && P.atk <= 0) P.yaw = angLerp(P.yaw, Math.atan2(P.vel.x, P.vel.z), Math.min(1, dt * 12));
  // combat input
  if (pressed('light')) lightAttack(); if (pressed('heavy')) heavyAttack(); if (pressed('launcher')) heavyAttack(true);
  // lifted car follows
  if (P.lifted) { var L = P.lifted; L.x = P.pos.x; L.z = P.pos.z; L.y = P.pos.y + 2.6; L.mesh.position.set(L.x, L.y, L.z); L.mesh.rotation.y = P.yaw + PI / 2; }
  // anim state
  var st;
  if (P.atk > 0 && P.atkState) st = P.atkState;
  else if (P.lifted) st = 'lift';
  else if (P.dodge > 0.3) st = P.ghost ? 'dash' : 'slide';
  else if (P.wallrun) st = P.ghost ? 'wallrun' : 'climb';
  else if (!P.onGround) st = gliding ? 'glide' : P.slamming ? 'slam' : (P.vel.y > 2 ? 'jump' : (P.ghost ? 'float' : 'fall'));
  else if (hs > 13) st = 'sprint'; else if (hs > 6) st = 'run'; else if (hs > 0.8) st = 'walk'; else st = P.ghost ? 'float' : 'idle';
  if (P.onGround && P.ghost && st === 'float') st = 'idle';
  if (P.victory > 0) { P.victory -= dt; st = 'victory'; }
  P.state = st;
  r.root.position.copy(P.pos); if (P.ghost && !P.onGround) r.root.position.y += 0.15;
  r.root.rotation.y = P.yaw;
  animateHuman(r, st, dt, st === 'sprint' ? 15 : st === 'run' ? 11 : st === 'walk' ? 7 : st === 'wallrun' ? 16 : 8);
  if (st === 'glide' || st === 'dash') r.body.rotation.x = 0; // pose handles lean
  // ghost visuals
  var gt = P.ghost ? 1 : 0;
  (r.glowMats || []).forEach(function (m) { m.emissiveIntensity = m.userData.glowBase * (P.ghost ? 2.4 : 1); });
  if (r.hairBits) r.hairBits.forEach(function (b, i) { var bs = b.userData.base; if (!bs) return; b.rotation.x = bs.x * (1 - gt * 0.6) + (P.ghost ? Math.sin(GAME.time * 2 + i) * 0.15 : 0); b.rotation.z = bs.z * (1 - gt * 0.6); b.scale.y = 1 + gt * (0.5 + Math.sin(GAME.time * 3 + i) * 0.15); });
  if (P.ghost) {
    if (Math.random() < 0.5) emit(P.pos.x + rand(-0.3, 0.3), P.pos.y + 0.1, P.pos.z + rand(-0.3, 0.3), 1, { colors: [0xcfffff, 0x9ffff4, 0xffffff], speed: 0.6, grav: -0.5, life: 0.9, size: 0.18 });
    if (Math.random() < 0.03) { var hp2 = new V3(); r.parts.head.getWorldPosition(hp2); emit(hp2.x + Math.sin(P.yaw) * 0.15, hp2.y + 0.05, hp2.z + Math.cos(P.yaw) * 0.15, 4, { color: 0xeaffff, speed: 0.5, grav: -0.4, life: 1.2, size: 0.25 }); }
    r.body.scale.x = 0.92 * 0.98 * (1 + Math.sin(GAME.time * 6) * 0.01);
  }
  if (r.fx === 'trail' && hs > 8) emit(P.pos.x, P.pos.y + 1, P.pos.z, 1, { color: r.suit.g, speed: 0, grav: 0, life: 0.6, size: 0.5 });
  if (r.fx === 'frost' && Math.random() < 0.4) emit(P.pos.x, P.pos.y + 1.2, P.pos.z, 1, { color: 0xbfffff, speed: 1.5, grav: 0, life: 0.7, size: 0.2 });
  if (r.fx === 'sparks' && Math.random() < 0.3) emit(P.pos.x, P.pos.y + 1.2, P.pos.z, 1, { color: 0xffff6a, speed: 4, life: 0.3, size: 0.12 });
  if (r.fx === 'snow' && Math.random() < 0.3) emit(P.pos.x, P.pos.y + 2, P.pos.z, 1, { color: 0xffffff, speed: 1, grav: 1, life: 1, size: 0.15, spread: 0.8 });
  r.mount.world.children.forEach(function (c, i) { if (c.userData.shard !== undefined) { var a = GAME.time * 1.5 + c.userData.shard; c.position.set(Math.cos(a) * 0.7, 1.2 + Math.sin(a * 2) * 0.2, Math.sin(a) * 0.7); c.rotation.y = a * 2; } if (c.userData.drone) c.position.set(0.6, 2.0 + Math.sin(GAME.time * 3) * 0.1, -0.3); if (c.userData.floatHand) c.position.set(c.userData.floatHand * 0.6, 1.3 + Math.sin(GAME.time * 2 + c.userData.floatHand) * 0.1, 0.3); });
  // speed visuals
  var speed = Math.hypot(P.vel.x, P.vel.z, P.vel.y * 0.5);
  POST.mat.uniforms.speed.value = lerp(POST.mat.uniforms.speed.value, clamp((speed - 15) / 12, 0, 1), dt * 4);
  // steps victory pose
  if (LM.stepsTop && dist2(P.pos.x, P.pos.z, LM.stepsTop.x, LM.stepsTop.z) < 60 && P.pos.y > 10 && !P.stepsDone && P.stepsStart && GAME.time - P.stepsStart < 15) { P.stepsDone = true; P.victory = 2.5; toast('<b>ART MUSEUM STEPS!</b> Victory pose unlocked.', 'blue'); AUDIO.play('cheer'); }
  if (LM.stepsBottom && dist2(P.pos.x, P.pos.z, LM.stepsBottom.x, LM.stepsBottom.z) < 50) { P.stepsStart = GAME.time; P.stepsDone = false; }
}
function endPhase() { var P = PLAYER; P.phasing = 0; var b = insideSolid(P.pos.x, P.pos.y + 0.5, P.pos.z); if (b) { P.pos.y = b.y1; P.vel.y = 0; } }
function setFaded(on) {
  var P = PLAYER, r = P.rig; P.faded = on ? 8 : 0;
  [r.mats.skin, r.mats.top, r.mats.bot, r.mats.low, r.mats.shoe, r.mats.gl, r.mats.gr].forEach(function (m) { m.transparent = true; m.opacity = on ? 0.18 : (m === r.mats.skin && P.ghost ? 0.82 : (P.ghost ? 0.9 : 1)); });
  if (on) { sfxWord('FSSSH!', P.pos, 0.8); AUDIO.play('phase', 0.6); ENEMIES.forEach(function (e) { if (e.state === 'chase') { e.state = 'search'; e.t = 3; worldBubble(e.rig.root, pick(['Where\'d he go?!', 'He vanished!', 'Yo, where is he?']), 2); } }); }
}
function hollowStep(dir) {
  var P = PLAYER, l = Math.hypot(dir.x, dir.z) || 1, dx = dir.x / l, dz = dir.z / l, from = P.pos.clone();
  var dist = P.onGround ? 11 : 15, best = 0;
  for (var s = 1; s <= dist; s += 0.5) { var x = P.pos.x + dx * s, z = P.pos.z + dz * s; if (!insideSolid(x, P.pos.y + 0.5, z) || P.phasing > 0) best = s; }
  P.pos.x += dx * best; P.pos.z += dz * best;
  var b = insideSolid(P.pos.x, P.pos.y + 0.5, P.pos.z); if (b) P.pos.y = b.y1;
  P.vel.x = dx * 20; P.vel.z = dz * 20; P.vel.y = Math.max(P.vel.y, P.onGround ? 3 : 6); P.yaw = Math.atan2(dx, dz); P.cdBlink = 0.4; P.jumps = 1;
  emit(from.x, from.y + 1, from.z, 24, { colors: [0xb98cff, 0x5ff2e0, 0x222233], speed: 5, grav: 0, life: 0.5, size: 0.35 });
  emit(P.pos.x, P.pos.y + 1, P.pos.z, 24, { colors: [0xb98cff, 0x5ff2e0, 0x222233], speed: 5, grav: 0, life: 0.5, size: 0.35 });
  sfxWord('VWOOP!', P.pos, 0.8); AUDIO.play('vwoop');
  if (Math.random() < 0.06) { spawnEnemy('creature', P.pos.x + dx * 6, P.pos.z + dz * 6); toast('Something followed you out of the <b>HOLLOW</b>...', 'red'); }
}
function toggleHollow() {
  if (!PLAYER.ghost && !GAME.hollow) return;
  GAME.hollow = !GAME.hollow; HOLLOW.group.visible = GAME.hollow; AUDIO.play('vwoop'); flashScreen();
  PEDS.forEach(function (p) { p.rig.root.visible = !GAME.hollow; });
  if (GAME.hollow) toast('<b>THE HOLLOW.</b> A frozen gray mirror of the city. It drains you fast.', 'blue');
  else if (Math.random() < 0.35) { var p = PLAYER.pos; spawnEnemy('creature', p.x + 5, p.z + 3); spawnEnemy('creature', p.x - 4, p.z - 5); toast('Hollow creatures followed you out!', 'red'); }
}
function graveChill() {
  var P = PLAYER, fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), n = 0; P.cdChill = 1.2; P.atk = 0.4; P.atkState = 'blast';
  for (var i = 0; i < 40; i++) { var s = rand(1, 11); emit(P.pos.x + fx * s + rand(-1, 1) * s * 0.3, P.pos.y + 1.1, P.pos.z + fz * s + rand(-1, 1) * s * 0.3, 1, { colors: [0xffffff, 0xbfffff, 0x5ff2e0], dir: { x: fx, y: 0.1, z: fz }, speed: 8, jit: 2, grav: 0, life: 0.5, size: 0.4 }); }
  ENEMIES.forEach(function (e) { if (e.dead) return; var dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz); if (d < 11 && (dx * fx + dz * fz) / d > 0.55) { freezeEnemy(e); n++; } });
  TRAFFIC.cars.forEach(function (c) { var dx = c.x - P.pos.x, dz = c.z - P.pos.z, d = Math.hypot(dx, dz); if (d < 12 && (dx * fx + dz * fz) / d > 0.5) { c.frozenEngine = 10; } });
  SPRAYS.forEach(function (s) { if (dist2(s.x, s.z, P.pos.x, P.pos.z) < 150) s.t = 0; });
  sfxWord('SHHHK!', P.pos.clone().add(new V3(fx * 3, 0, fz * 3))); AUDIO.play('freeze');
}
function freezeEnemy(e) { e.frozen = hasPerk('chill') ? 7 : 4.5; e.state = 'frozen'; e.iceMesh.visible = true; GAME.stats.frozen++; if (e.type === 'possessed') freeEnemy(e); }
function tryLift() {
  var P = PLAYER, best = null, bd = 36;
  TRAFFIC.cars.forEach(function (c) { if (c.state === 'thrown' || c.type === 'bus') return; var d = dist2(c.x, c.z, P.pos.x, P.pos.z); if (d < bd) { bd = d; best = c; } });
  if (best && useFade(5)) { best.state = 'lifted'; best.keep = true; P.lifted = best; AUDIO.play('lift'); emit(best.x, 0.5, best.z, 20, { color: 0x888888, speed: 4 }); GAME.addHeat(best.x, best.z, 1); }
  else if (!best) heavyAttack(true);
}
function throwCar() { var P = PLAYER, c = P.lifted, f = camFwd(); P.lifted = null; c.state = 'thrown'; c.vx = Math.sin(P.yaw) * 38; c.vz = Math.cos(P.yaw) * 38; c.vy = 6; c.spin = rand(3, 6); P.atk = 0.4; P.atkState = 'throw'; AUDIO.play('whiff'); GAME.stats.cars++; }
function dropCar() { var c = PLAYER.lifted; PLAYER.lifted = null; c.state = 'thrown'; c.vx = c.vz = 0; c.vy = 0; c.spin = 0; }
function startSlam() { var P = PLAYER; if (P.cdSlam > 0 || !useFade(4)) return; P.slamming = true; P.vel.y = -40; P.vel.x *= 0.3; P.vel.z *= 0.3; }
function landSlam() {
  var P = PLAYER; P.slamming = false; P.cdSlam = 1; impactFrame(); camShake(1.0);
  emit(P.pos.x, P.pos.y + 0.3, P.pos.z, 60, { colors: [0xcfffff, 0x5ff2e0, 0x888888, 0xffffff], speed: 12, up: 0.2, life: 0.8, size: 0.45 });
  sfxWord('THOOM!', P.pos, 1.5); AUDIO.play('slam');
  damageArea(P.pos.x, P.pos.z, 7, 45, { knock: 16, up: 10 }); breakPropsNear(P.pos.x, P.pos.z, 6);
  TRAFFIC.cars.forEach(function (c) { if (c.state === 'drive' && dist2(c.x, c.z, P.pos.x, P.pos.z) < 49) { c.state = 'thrown'; c.vx = (c.x - P.pos.x) * 2; c.vz = (c.z - P.pos.z) * 2; c.vy = 10; c.spin = 3; c.y = c.y || 0; } });
}
function possess() {
  var P = PLAYER, best = null, bd = 196;
  ENEMIES.forEach(function (e) { if (e.dead || e.ally || e.type === 'creature') return; var d = dist2(e.pos.x, e.pos.z, P.pos.x, P.pos.z); if (d < bd) { bd = d; best = e; } });
  if (!best) { toast('No one close enough to possess.', '', 1500); return; }
  if (!useFade(8)) return;
  best.ally = 9; best.state = 'chase'; P.cdPoss = 6; GAME.stats.possess++;
  best.rig.face.pupils.forEach(function (p) { p.material = toon(0x5ff2e0, { em: 0x5ff2e0, ei: 2 }); });
  emit(best.pos.x, best.pos.y + 1.6, best.pos.z, 30, { colors: [0x5ff2e0, 0xffffff], speed: 4, grav: 0 });
  worldBubble(best.rig.root, 'Wh-what? My body... turning on my own crew!', 2.5); AUDIO.play('phase');
}

/* ---------------- melee ---------------- */
var LIGHT_ANIMS = ['punchL', 'punchR', 'kick', 'spin'];
function nearestEnemy(range, cone) {
  var P = PLAYER, best = null, bd = range * range, fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), f = camFwd();
  ENEMIES.forEach(function (e) { if (e.dead || e.ally) return; var dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = dx * dx + dz * dz; if (d > bd || Math.abs(e.pos.y - P.pos.y) > 4) return; var dl = Math.sqrt(d) || 1, dot = Math.max((dx * fx + dz * fz), (dx * f.x + dz * f.z)) / dl; if (dot < cone && d > 6) return; bd = d; best = e; });
  return best;
}
function lunge(e) { var P = PLAYER; if (!e) return; var dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz); P.yaw = Math.atan2(dx, dz); if (d > 1.6) { var m = Math.min(d - 1.4, 7); P.pos.x += dx / d * m; P.pos.z += dz / d * m; } if (!P.onGround) { P.atkAir = true; P.vel.y = Math.max(P.vel.y, 0.5); } }
function lightAttack() {
  var P = PLAYER; if (P.atk > 0.12 || P.lifted) return;
  if (P.phasing > 0) endPhase();
  var e = nearestEnemy(9, 0.2); lunge(e); P.atkAir = !P.onGround;
  var idx = P.combo % 4; P.atkState = LIGHT_ANIMS[idx]; P.atk = 0.3;
  var hit = false, fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
  ENEMIES.forEach(function (o) { if (o.dead || o.ally) return; var dx = o.pos.x - P.pos.x, dz = o.pos.z - P.pos.z, d = Math.hypot(dx, dz); if (d < (idx === 3 ? 2.8 : 2.4) && (idx === 3 || (dx * fx + dz * fz) / d > 0.3) && Math.abs(o.pos.y - P.pos.y) < 2.5) { hitEnemy(o, (P.ghost ? 13 : 8) * (hasPerk('ultimate') ? 1.3 : 1), { x: dx, z: dz, knock: idx === 3 ? 6 : 2.5, up: P.onGround ? 0 : 3 }); hit = true; } });
  if (hit) { P.combo++; P.comboT = 2.2; AUDIO.play('punch'); if (P.combo % 4 === 0) sfxWord(pick(['POW!', 'BAM!', 'WHAM!', 'KRAK!']), e ? e.pos : P.pos, 0.9); camShake(0.12); }
  else AUDIO.play('whiff', 0.6);
}
function heavyAttack(launch) {
  var P = PLAYER; if (P.atk > 0.12 || P.lifted) return;
  if (P.phasing > 0) endPhase();
  var e = nearestEnemy(8, 0.2); lunge(e);
  P.atkState = launch ? 'uppercut' : 'heavy'; P.atk = 0.5;
  var fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), hit = false, finisher = e && e.hp < e.maxHp * 0.3 && P.combo >= 5;
  ENEMIES.forEach(function (o) {
    if (o.dead || o.ally) return; var dx = o.pos.x - P.pos.x, dz = o.pos.z - P.pos.z, d = Math.hypot(dx, dz);
    if (d < 2.8 && (dx * fx + dz * fz) / (d || 1) > 0.2 && Math.abs(o.pos.y - P.pos.y) < 2.5) {
      var dmg = (P.ghost ? 30 : 16) * (hasPerk('ultimate') ? 1.3 : 1);
      if (o.frozen > 0) { dmg *= 2.5; o.frozen = 0; o.iceMesh.visible = false; sfxWord('SHHHK!', o.pos, 1.1); AUDIO.play('shatter'); emit(o.pos.x, o.pos.y + 1, o.pos.z, 30, { colors: [0xffffff, 0xbfffff], speed: 8, size: 0.3 }); }
      if (finisher && o === e) dmg = 999;
      hitEnemy(o, dmg, { x: dx, z: dz, knock: launch ? 2 : 14, up: launch ? 14 : 5 }); hit = true;
    }
  });
  if (hit) {
    P.combo++; P.comboT = 2.2; AUDIO.play('heavy'); impactFrame(); camShake(0.5);
    if (finisher) { GAME.slowmo = 0.7; sfxWord('K.O.!', e.pos, 1.6); } else sfxWord(launch ? 'KRAK!' : 'WHUMP!', e ? e.pos : P.pos, 1.1);
    if (launch && e) { P.vel.y = 13; P.onGround = false; }
  } else { AUDIO.play('whiff'); var pr = propsNear(P.pos.x + fx * 1.5, P.pos.z + fz * 1.5, 1.6); if (pr.length) breakPropsNear(P.pos.x + fx * 1.5, P.pos.z + fz * 1.5, 1.6);
    TRAFFIC.cars.forEach(function (c) { if (c.state !== 'lifted' && dist2(c.x, c.z, P.pos.x + fx * 2, P.pos.z + fz * 2) < 9 && P.ghost) { c.hp -= 25; c.speed = 0; sfxWord('CRUNCH!', new V3(c.x, 1, c.z)); AUDIO.play('heavy'); if (c.chase) c.hp -= 25; if (c.hp <= 0 && c.state === 'drive') { c.state = 'wreck'; c.wreckT = 20; c.keep = false; carImpact(c); if (c.chase) chaseCarStopped(c); } } }); }
}

/* ---------------- enemies ---------------- */
var ENEMY_DEF = {
  thug: { hp: 40, spd: 6, dmg: 8, range: 1.9, make: function () { return makeThug('thug'); }, name: 'Rowhouse Boy' },
  gunner: { hp: 35, spd: 5, dmg: 6, range: 18, ranged: true, make: function () { return makeThug('gunner'); }, name: 'Rowhouse Boy' },
  hunter: { hp: 55, spd: 5.5, dmg: 7, range: 16, ranged: true, salt: true, make: makeHunter, name: 'Collector Hunter' },
  creature: { hp: 45, spd: 8, dmg: 10, range: 2.6, make: function () { return CAST.creature(); }, name: 'Hollow Creature' },
  possessed: { hp: 30, spd: 3.5, dmg: 4, range: 1.8, make: function () { var r = randomCitizen(false); r.face.pupils.forEach(function (p) { p.material = toon(0x5ff2e0, { em: 0x5ff2e0, ei: 2 }); }); return r; }, name: 'Possessed Civilian' }
};
function spawnEnemy(type, x, z) {
  var D = ENEMY_DEF[type], r = D.make(); scene.add(r.root);
  var ice = new THREE.Mesh(gCyl(0.6, 0.7, 2.1, 8), toon(0xcfefff, { op: 0.55, dw: false })); ice.position.y = 1.05; ice.visible = false; r.root.add(ice); outline(ice, 0.04);
  var tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: textSpriteTex('!', { w: 64, h: 64, font: 'bold 56px Impact', fill: '#ff4a4a' }), depthTest: false, transparent: true })); tag.position.y = 2.7; tag.scale.set(0.9, 0.9, 1); tag.visible = false; tag.renderOrder = 998; r.root.add(tag);
  var e = { type: type, D: D, rig: r, pos: new V3(x, groundAt(x, z, 100), z), vel: new V3(), hp: D.hp, maxHp: D.hp, state: 'idle', t: rand(0, 1), yaw: rand(0, TAU), frozen: 0, iceMesh: ice, tag: tag, cd: rand(0.5, 2), dead: false, ally: 0 };
  ENEMIES.push(e); return e;
}
function hitEnemy(e, dmg, o) {
  if (e.dead) return;
  if (e.type === 'possessed') { e.free = (e.free || 0) + dmg; e.state = 'stun'; e.t = 0.6; emit(e.pos.x, e.pos.y + 1.6, e.pos.z, 6, { color: 0x5ff2e0, speed: 2 }); if (e.free > 40) freeEnemy(e); return; }
  e.hp -= dmg; var l = Math.hypot(o.x, o.z) || 1;
  e.vel.x = o.x / l * o.knock; e.vel.z = o.z / l * o.knock; e.vel.y = o.up || 0;
  if (e.frozen <= 0) { e.state = (o.up > 6 || o.knock > 10) ? 'launched' : 'hurt'; e.t = 0.45; }
  emit(e.pos.x, e.pos.y + 1.3, e.pos.z, 8, { colors: [0xffffff, 0xffe14a], speed: 5, size: 0.2, life: 0.3 });
  GAME.hits++; PLAYER.hits++;
  if (e.hp <= 0) koEnemy(e);
}
function koEnemy(e) {
  e.dead = true; e.state = 'ko'; e.t = 3; e.tag.visible = false; e.iceMesh.visible = false;
  var xp = e.type === 'creature' ? 30 : 20; addXP(xp); addTokens(e.type === 'hunter' ? 8 : 4);
  if (e.type === 'creature') emit(e.pos.x, e.pos.y + 1, e.pos.z, 40, { colors: [0x6a6e76, 0x222222, 0x5ff2e0], speed: 6, grav: -1, life: 1.2, size: 0.5 });
  GAME.stats.ko++;
}
function freeEnemy(e) { e.dead = true; e.state = 'freed'; e.t = 4; e.tag.visible = false; emit(e.pos.x, e.pos.y + 1.6, e.pos.z, 30, { colors: [0x5ff2e0, 0xffffff], speed: 4, grav: -3, life: 1.5 }); worldBubble(e.rig.root, 'Huh? Where am I? ...Thank you, Ghost Boy!', 3); e.rig.face.pupils.forEach(function (p) { p.material = toon(0x2a1408); }); addXP(25); GAME.rep = Math.min(100, GAME.rep + 2); GAME.stats.freed++; }
function enemyTarget(e) {
  if (e.ally > 0 || (e.type === 'possessed' && false)) { var best = null, bd = 900; ENEMIES.forEach(function (o) { if (o === e || o.dead || o.ally) return; var d = dist2(o.pos.x, o.pos.z, e.pos.x, e.pos.z); if (d < bd) { bd = d; best = o; } }); return best ? best.pos : null; }
  return PLAYER.pos;
}
function updateEnemies(dt) {
  var P = PLAYER, engaged = 0;
  for (var i = ENEMIES.length - 1; i >= 0; i--) {
    var e = ENEMIES[i], r = e.rig, st = 'idle', spd = 0;
    if (dist2(e.pos.x, e.pos.z, P.pos.x, P.pos.z) > 300 * 300) { scene.remove(r.root); ENEMIES.splice(i, 1); continue; }
    e.t -= dt; e.cd -= dt;
    if (e.ally > 0) { e.ally -= dt; if (e.ally <= 0) { e.state = 'stun'; e.t = 2; r.face.pupils.forEach(function (p) { p.material = toon(0x2a1408); }); } }
    if (e.dead) {
      st = e.state === 'freed' ? 'run' : 'ko';
      if (e.state === 'freed') { e.pos.x += Math.sin(e.yaw) * 5 * dt; e.pos.z += Math.cos(e.yaw) * 5 * dt; }
      if (e.t < 1) r.root.scale.setScalar(Math.max(0.01, e.t));
      if (e.t <= 0) { scene.remove(r.root); ENEMIES.splice(i, 1); continue; }
    } else if (e.frozen > 0) {
      e.frozen -= dt; st = 'frozen'; if (e.frozen <= 0) { e.iceMesh.visible = false; e.state = 'chase'; emit(e.pos.x, e.pos.y + 1, e.pos.z, 12, { color: 0xffffff, speed: 4 }); AUDIO.play('crack', 0.4); }
    } else if (e.state === 'hurt' || e.state === 'launched' || e.state === 'stun') {
      st = e.state === 'launched' ? 'down' : e.state === 'stun' ? 'stun' : 'hurt'; if (e.t <= 0 && e.pos.y <= groundAt(e.pos.x, e.pos.z, e.pos.y) + 0.05) e.state = 'chase';
    } else {
      var tp = enemyTarget(e), see = tp && (e.ally > 0 || (P.faded <= 0 && !GAME.hollow));
      if (!tp) { st = 'idle'; }
      else {
        var dx = tp.x - e.pos.x, dz = tp.z - e.pos.z, d = Math.hypot(dx, dz);
        if (e.state === 'idle' && see && d < 28) { e.state = 'chase'; if (Math.random() < 0.5) worldBubble(r.root, pick(['It\'s that ghost kid!', 'Get him!', 'Yo, the ghost!', 'Run up, then!']), 2); }
        if (e.state === 'search') { st = 'walk'; e.yaw += dt; spd = 2; if (e.t <= 0) e.state = 'idle'; if (see && d < 6) e.state = 'chase'; }
        if (e.state === 'chase') {
          engaged++;
          if (!see && e.ally <= 0) { e.state = 'search'; e.t = 4; }
          e.yaw = angLerp(e.yaw, Math.atan2(dx, dz), dt * 8);
          if (e.D.ranged) {
            if (d > e.D.range) { spd = e.D.spd; st = 'run'; } else if (d < 6) { spd = -e.D.spd * 0.6; st = 'walk'; } else st = 'aim';
            if (e.cd <= 0 && d < e.D.range + 4) { e.cd = rand(1.6, 2.6); fireShot(e, tp); }
          } else {
            if (d > e.D.range) { spd = e.D.spd; st = d > 6 ? 'run' : 'walk'; }
            else if (e.cd <= 0) { e.state = 'windup'; e.t = 0.55; e.tag.visible = true; }
            else st = 'idle';
          }
        }
        if (e.state === 'windup') { st = 'heavy'; if (e.t <= 0) { e.state = 'chase'; e.cd = rand(1.2, 2.2); e.tag.visible = false; meleeStrike(e); } }
      }
    }
    if (e.state === 'windup' && e.ally <= 0 && dist2(e.pos.x, e.pos.z, P.pos.x, P.pos.z) < 16) $('sense').style.opacity = 1;
    // physics
    e.vel.x = lerp(e.vel.x, Math.sin(e.yaw) * spd, Math.min(1, dt * 8)); e.vel.z = lerp(e.vel.z, Math.cos(e.yaw) * spd, Math.min(1, dt * 8));
    if (e.frozen > 0) { e.vel.x *= 0.9; e.vel.z *= 0.9; }
    e.vel.y -= 25 * dt; e.pos.addScaledVector(e.vel, dt);
    collideCyl(e.pos, 0.4, 1.7); collideCars(e.pos, 0.4, 1.7);
    var g = groundAt(e.pos.x, e.pos.z, e.pos.y); if (e.pos.y <= g) { e.pos.y = g; e.vel.y = 0; }
    r.root.position.copy(e.pos); r.root.rotation.y = e.yaw;
    animateRig(r, st, dt, st === 'run' ? 11 : 7);
    e.tag.visible = (e.state === 'windup') || (P.echo && !e.dead);
    if (P.echo && !e.dead && e.state !== 'windup') { e.tag.material.map = ECHO_TAG; } else e.tag.material.map = WARN_TAG;
  }
  GAME.engaged = engaged;
}
var WARN_TAG, ECHO_TAG;
function meleeStrike(e) {
  var tp = enemyTarget(e); if (!tp) return;
  var d = Math.hypot(tp.x - e.pos.x, tp.z - e.pos.z); if (d > e.D.range + 0.9) return;
  if (e.ally > 0) { var t = ENEMIES.filter(function (o) { return o.pos === tp; })[0]; if (t) { hitEnemy(t, 25, { x: tp.x - e.pos.x, z: tp.z - e.pos.z, knock: 10, up: 4 }); sfxWord('BAM!', t.pos, 0.8); AUDIO.play('punch'); } return; }
  hurtPlayer(e.D.dmg, e);
}
function hurtPlayer(dmg, src, salt) {
  var P = PLAYER;
  if (P.iframe > 0 || P.phasing > 0) { if (P.iframe > 0 && src && src.pos) { P.counter = 0.8; sfxWord('COUNTER!', P.pos, 0.8); hitEnemy(src, 20, { x: src.pos.x - P.pos.x, z: src.pos.z - P.pos.z, knock: 10, up: 5 }); } return; }
  P.hp -= dmg; P.hurtT = 3; POST.mat.uniforms.dmg.value = 0.8; AUDIO.play('hurt'); camShake(0.3);
  if (salt && P.ghost) { P.salt = hasPerk('salt') ? 1 : 2.5; P.fade -= 6; emit(P.pos.x, P.pos.y + 1, P.pos.z, 15, { color: 0xffffff, speed: 3 }); toast('<b>SALT!</b> Slowed and drained.', 'red', 1500); }
  if (P.hp <= 0) playerDown();
}
function playerDown() {
  var P = PLAYER; toast('<b>DEE WENT DOWN!</b> Back at Nana\'s. -10 tokens', 'red', 4000);
  P.hp = 100; P.fade = 100; setGhost(false); GAME.tokens = Math.max(0, GAME.tokens - 10);
  P.pos.set(LM.nana.x, 0, LM.nana.z - 5); P.vel.set(0, 0, 0);
}
function fireShot(e, tp) {
  var m = new THREE.Mesh(gSph(0.12, 6, 4), basic(e.D.salt ? 0xffffff : 0xffe14a)); var o = e.pos.clone(); o.y += 1.4; m.position.copy(o); scene.add(m);
  var dir = new V3(tp.x - o.x, tp.y + 1 - o.y, tp.z - o.z).normalize();
  SHOTS.push({ m: m, v: dir.multiplyScalar(45), t: 1.2, salt: e.D.salt, ally: e.ally > 0, src: e });
  AUDIO.play('gun', 0.5); emit(o.x + dir.x * 0.02, o.y, o.z, 4, { color: 0xffe14a, speed: 3, life: 0.15 });
}
function updateShots(dt) {
  for (var i = SHOTS.length - 1; i >= 0; i--) {
    var s = SHOTS[i]; s.t -= dt; s.m.position.addScaledVector(s.v, dt);
    var p = s.m.position, done = s.t <= 0 || insideSolid(p.x, p.y, p.z);
    if (!s.ally && !done && p.distanceTo(new V3(PLAYER.pos.x, PLAYER.pos.y + 1, PLAYER.pos.z)) < 0.9) { if (PLAYER.phasing > 0) { if (!s.passed) { s.passed = true; emit(p.x, p.y, p.z, 5, { color: 0x9ffff4, speed: 2 }); } } else { hurtPlayer(s.src.D.dmg, null, s.salt); done = true; } }
    if (s.ally && !done) ENEMIES.forEach(function (o) { if (!o.dead && !o.ally && p.distanceTo(new V3(o.pos.x, o.pos.y + 1, o.pos.z)) < 1) { hitEnemy(o, 15, { x: s.v.x, z: s.v.z, knock: 6, up: 2 }); done = true; } });
    if (done) { scene.remove(s.m); SHOTS.splice(i, 1); }
  }
}

/* ---------------- street crimes & rifts ---------------- */
var CRIME = null;
function startCrime(kind) {
  var P = PLAYER, sp = sidewalkPoint(P.pos, 60, 140); if (!sp) return;
  kind = kind || pick(['mugging', 'robbery', 'rift', 'chase', 'hunters']);
  var n = 0, d = DISTRICTS[districtAt(sp.x, sp.z)].name;
  CRIME = { kind: kind, x: sp.x, z: sp.z, list: [], t: 120 };
  if (kind === 'mugging') { for (n = 0; n < 2; n++) CRIME.list.push(spawnEnemy('thug', sp.x + rand(-3, 3), sp.z + rand(-3, 3))); var v = spawnPed(sp.x + 1, sp.z + 1); if (v) { v.victim = true; worldBubble(v.rig.root, 'HELP! They took my bag!', 4); } }
  if (kind === 'robbery') { var st = STORES.slice().sort(function (a, b) { return dist2(a.x, a.z, P.pos.x, P.pos.z) - dist2(b.x, b.z, P.pos.x, P.pos.z); })[0]; if (st) { CRIME.x = st.x; CRIME.z = st.z; } for (n = 0; n < 3; n++) CRIME.list.push(spawnEnemy(n ? 'thug' : 'gunner', CRIME.x + rand(-4, 4), CRIME.z + rand(-4, 0))); }
  if (kind === 'rift') { CRIME.rift = makeRift(sp.x, sp.z); for (n = 0; n < 3; n++) CRIME.list.push(spawnEnemy('creature', sp.x + rand(-4, 4), sp.z + rand(-4, 4))); CRIME.list.push(spawnEnemy('possessed', sp.x + 3, sp.z - 3)); }
  if (kind === 'hunters') { for (n = 0; n < 3; n++) CRIME.list.push(spawnEnemy('hunter', sp.x + rand(-5, 5), sp.z + rand(-5, 5))); }
  if (kind === 'chase') { var c = spawnCar(P.pos, { chase: true, type: 'sedan', col: 0x1a1a1a, r: 80 }); if (!c) { CRIME = null; return; } c.keep = true; CRIME.car = c; CRIME.list = []; }
  var label = { mugging: 'MUGGING in progress', robbery: 'STORE ROBBERY', rift: 'HOLLOW RIFT opened', chase: 'CAR CHASE: getaway car', hunters: 'COLLECTOR HUNTERS spotted' }[kind];
  toast('<b>CRIME:</b> ' + label + '<br><small>' + d + '</small>', 'red', 5000); AUDIO.siren(true);
  setObjective(label.toUpperCase(), kind === 'chase' ? 'Stop the getaway car: freeze its engine (4) or smash it (heavy, ghost form).' : kind === 'rift' ? 'Defeat the creatures and free the possessed civilian.' : 'Stop them. Marked on your minimap.');
}
function chaseCarStopped(c) { if (!CRIME || CRIME.car !== c) return; c.chase = false; for (var n = 0; n < 2; n++) CRIME.list.push(spawnEnemy('thug', c.x + rand(-3, 3), c.z + rand(-3, 3))); toast('Getaway car stopped! The crew bails out.', 'blue'); CRIME.car = null; }
function makeRift(x, z) {
  var g = new THREE.Group(); g.position.set(x, 2.2, z);
  var ring = new THREE.Mesh(gTorus(1.6, 0.25, 8, 24), basic(0x5ff2e0)); g.add(ring);
  var disc = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), basic(0x1a1a2a, { op: 0.85 })); g.add(disc); disc.material.side = THREE.DoubleSide;
  scene.add(g); g.userData.ring = ring; return g;
}
function updateCrime(dt) {
  if (!CRIME) { GAME.crimeT = (GAME.crimeT || 45) - dt; if (GAME.crimeT <= 0 && !GAME.cut) { GAME.crimeT = rand(55, 85); startCrime(); } return; }
  if (CRIME.rift) { CRIME.rift.rotation.y += dt; CRIME.rift.userData.ring.scale.setScalar(1 + Math.sin(GAME.time * 4) * 0.08); if (Math.random() < 0.2) emit(CRIME.x, 2.2, CRIME.z, 1, { color: 0x5ff2e0, speed: 2, grav: 0 }); }
  if (CRIME.car) { CRIME.x = CRIME.car.x; CRIME.z = CRIME.car.z; if (CRIME.car.frozenEngine > 0 && CRIME.car.speed < 1) chaseCarStopped(CRIME.car); }
  var alive = CRIME.list.filter(function (e) { return !e.dead; }).length;
  if (!CRIME.car && alive === 0) {
    if (CRIME.rift) { scene.remove(CRIME.rift); sfxWord('SHHHK!', new V3(CRIME.x, 2, CRIME.z)); GAME.stats.rifts++; }
    GAME.crimes++; GAME.rep = Math.min(100, GAME.rep + 6); addXP(60); addTokens(15);
    toast('<b>CRIME STOPPED!</b> +60 XP +15 tokens, reputation up', 'blue'); AUDIO.play('cheer'); AUDIO.siren(false);
    PEDS.forEach(function (p) { if (dist2(p.pos.x, p.pos.z, PLAYER.pos.x, PLAYER.pos.z) < 900) { p.react = 'cheer'; p.rt = 3; } });
    CRIME = null; setObjective(null);
  }
}

/* ---------------- pedestrians ---------------- */
function spawnPed(x, z) {
  var r = randomCitizen(true); scene.add(r.root);
  var p = { rig: r, pos: new V3(x, 0, z), axis: Math.random() < 0.5 ? 0 : 1, dir: Math.random() < 0.5 ? 1 : -1, spd: r.kid ? 2.2 : r.elder ? 1.1 : rand(1.3, 1.9), react: null, rt: 0, sit: Math.random() < 0.15 };
  PEDS.push(p); return p;
}
function updatePeds(dt) {
  var P = PLAYER, max = IS_MOBILE ? 10 : 18;
  if (PEDS.length < max && !GAME.hollow) { var sp = sidewalkPoint(P.pos, 25, 90); if (sp) { var p0 = spawnPed(sp.x, sp.z); p0.axis = sp.axis; } }
  for (var i = PEDS.length - 1; i >= 0; i--) {
    var p = PEDS[i], r = p.rig, st = 'walk', spd = p.spd;
    var d2 = dist2(p.pos.x, p.pos.z, P.pos.x, P.pos.z);
    if (d2 > 130 * 130) { scene.remove(r.root); PEDS.splice(i, 1); continue; }
    if (GAME.hollow) continue;
    p.rt -= dt; if (p.rt <= 0) p.react = null;
    if (!p.react && d2 < 144 && P.faded <= 0 && (P.ghost || GAME.engaged)) {
      if (GAME.engaged || GAME.rep < 30) { p.react = 'flee'; p.rt = 5; if (Math.random() < 0.3) { worldBubble(r.root, pick(['AAAH! A GHOST!', 'Run!!', 'Not today!', 'Lord have mercy!']), 2); AUDIO.play('scream', 0.4); } }
      else if (GAME.rep < 60) { p.react = 'photo'; p.rt = 4; }
      else { p.react = 'cheer'; p.rt = 4; if (Math.random() < 0.3) worldBubble(r.root, pick(['GHOST BOY!!', 'That\'s our guy!', 'Can I get a selfie?!', 'South Philly\'s own!']), 2); }
    }
    if (p.victim) { st = 'scared'; spd = 0; if (!CRIME) { p.victim = false; worldBubble(r.root, 'Thank you, Ghost Boy!', 2.5); } }
    else if (p.react === 'flee') { var a = Math.atan2(p.pos.x - P.pos.x, p.pos.z - P.pos.z); p.yaw = a; spd = 6; st = 'run'; }
    else if (p.react === 'photo') { p.yaw = Math.atan2(P.pos.x - p.pos.x, P.pos.z - p.pos.z); spd = 0; st = 'photo'; if (Math.random() < 0.01) { emit(p.pos.x, 1.6, p.pos.z, 3, { color: 0xffffff, speed: 0.5, grav: 0, life: 0.15, size: 0.6 }); AUDIO.play('shutter', 0.2); } }
    else if (p.react === 'cheer') { p.yaw = Math.atan2(P.pos.x - p.pos.x, P.pos.z - p.pos.z); spd = 0; st = 'cheer'; }
    else if (p.sit) { st = 'sit'; spd = 0; }
    else { p.yaw = p.axis === 0 ? (p.dir > 0 ? PI / 2 : -PI / 2) : (p.dir > 0 ? 0 : PI); if (Math.random() < 0.002) p.dir *= -1; }
    if (spd) { var nx = p.pos.x + Math.sin(p.yaw) * spd * dt, nz = p.pos.z + Math.cos(p.yaw) * spd * dt; if (!insideSolid(nx, 0.5, nz) && !inRiver(nx, nz)) { p.pos.x = nx; p.pos.z = nz; } else { p.dir *= -1; if (p.react === 'flee') p.yaw += PI / 2; } }
    r.root.position.copy(p.pos); r.root.rotation.y = p.yaw;
    if (d2 < 70 * 70) animateHuman(r, st, dt, st === 'run' ? 10 : 6);
  }
}

/* ---------------- lost souls (collectibles) ---------------- */
function placeSouls() {
  _seed = 777;
  for (var i = 0; i < 50; i++) {
    var x, z, y, tries = 0;
    do { x = srange(-560, 600); z = srange(-780, 780); tries++; } while (inRiver(x, z) && tries < 20);
    y = roofAt(x, z) + 1.6;
    var m = new THREE.Mesh(gSph(0.4, 10, 8), basic(0xbfffff, { add: true })); var core = new THREE.Mesh(gSph(0.22, 8, 6), basic(0xffffff)); m.add(core);
    m.position.set(x, y, z); scene.add(m); SOULS.push({ m: m, x: x, y: y, z: z, got: false });
  }
}
function updateSouls(dt) {
  var P = PLAYER;
  SOULS.forEach(function (s, i) {
    if (s.got) return; s.m.position.y = s.y + Math.sin(GAME.time * 2 + i) * 0.3; s.m.scale.setScalar(GAME.hollow ? 1.6 : 1);
    if (dist2(s.x, s.z, P.pos.x, P.pos.z) < 4 && Math.abs(s.m.position.y - P.pos.y - 1) < 2.5) {
      s.got = true; scene.remove(s.m); GAME.souls++; addTokens(10); addXP(25); AUDIO.play('coin');
      emit(s.x, s.m.position.y, s.z, 30, { colors: [0xbfffff, 0xffffff], speed: 4, grav: -4, life: 1.2 });
      toast('<b>LOST SOUL FREED</b> ' + GAME.souls + ' / 50', 'blue');
    }
  });
}

/* ---------------- progression ---------------- */
function addXP(n) { GAME.xp += n; var need = 100 + GAME.level * 60; while (GAME.xp >= need) { GAME.xp -= need; GAME.level++; need = 100 + GAME.level * 60; toast('<b>LEVEL UP!</b> Level ' + GAME.level, '', 3000); AUDIO.play('level'); } }
function addTokens(n) { GAME.tokens += n; }
function cycleSuit() {
  GAME.suitIdx = (GAME.suitIdx + 1) % DEMO_SUITS.length; var s = SUITS[DEMO_SUITS[GAME.suitIdx]];
  var gh = PLAYER.ghost; if (gh) setGhost(false); applySuit(PLAYER.rig, s); if (gh) setGhost(true);
  emit(PLAYER.pos.x, PLAYER.pos.y + 1, PLAYER.pos.z, 30, { color: s.g, speed: 5, size: 0.3 });
  toast('<b>SUIT #' + s.id + ': ' + s.n.toUpperCase() + '</b><br><small>' + s.d + '</small>', 'pink', 3500); AUDIO.play('ui');
  save();
}
function save() { try { localStorage.setItem('ghostboy_demo_v1', JSON.stringify({ tokens: GAME.tokens, xp: GAME.xp, level: GAME.level, suit: GAME.suitIdx, rep: GAME.rep, crimes: GAME.crimes })); } catch (e) { } }
function load() { try { var d = JSON.parse(localStorage.getItem('ghostboy_demo_v1') || 'null'); if (d) { GAME.tokens = d.tokens || 0; GAME.xp = d.xp || 0; GAME.level = d.level || 1; GAME.suitIdx = d.suit || 0; GAME.rep = d.rep || 15; GAME.crimes = d.crimes || 0; return true; } } catch (e) { } return false; }

/* ---------------- HUD ---------------- */
var POWER_ICONS = [['1', 'PHASE', '&#9775;'], ['2', 'FADE', '&#9681;'], ['3', 'STRENGTH', '&#9994;'], ['4', 'CHILL', '&#10052;'], ['5', 'ECHO', '&#9673;'], ['6', 'STEP', '&#10148;'], ['7', 'POSSESS', '&#9883;']];
function buildHUD() { $('powers').innerHTML = POWER_ICONS.map(function (p, i) { return '<div class="pw" id="pw' + i + '" title="' + p[1] + '"><span class="k">' + p[0] + '</span>' + p[2] + '<div class="cd" id="pwc' + i + '"></div></div>'; }).join(''); }
function setObjective(t, d) { $('objective').innerHTML = t ? '<div class="ot">' + t + '</div>' + (d || '') : ''; GAME.objective = t; }
function updateHUD(dt) {
  var P = PLAYER;
  $('hpfill').style.width = Math.max(0, P.hp) + '%'; $('fadefill').style.width = P.fade + '%';
  $('xpfill').style.width = (GAME.xp / (100 + GAME.level * 60) * 100) + '%'; $('lvl').textContent = GAME.level; $('tokens').textContent = GAME.tokens;
  $('repfill').style.width = GAME.rep + '%';
  var low = P.fade < 25; $('hud').classList.toggle('glitch', low && Math.random() < 0.3); POST.mat.uniforms.glitch.value = low ? (25 - P.fade) / 25 * 0.8 : 0;
  $('fadelbl').textContent = low ? 'H_M#N!TY' : 'HUMANITY';
  $('district').textContent = low && Math.random() < 0.5 ? '??????' : DISTRICTS[districtAt(P.pos.x, P.pos.z)].name;
  var h = Math.floor(ENV.time), m = Math.floor((ENV.time % 1) * 60); var ts = ((h + 11) % 12 + 1) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' AM' : ' PM');
  $('clock').textContent = ts + '  \u2022  ' + ENV.weather.toUpperCase(); $('watch').textContent = P.ghost ? '4:14' : ts.split(' ')[0];
  var cds = [P.phasing > 0 ? -1 : 0, P.faded > 0 ? -1 : 0, P.cdSlam / 1, P.cdChill / 1.2, P.echo ? -1 : 0, P.cdBlink / 0.4, P.cdPoss / 6];
  for (var i = 0; i < 7; i++) { var el = $('pw' + i); el.className = 'pw' + (P.ghost ? '' : ' locked') + (cds[i] < 0 ? ' on' : '') + ((GAME.selPower || 0) === i ? ' sel' : ''); $('pwc' + i).style.height = (cds[i] > 0 ? cds[i] * 100 : 0) + '%'; }
  var hits = $('hits'); if (P.combo > 1) { hits.style.opacity = 1; hits.firstChild.textContent = P.combo; } else hits.style.opacity = 0;
  $('sense').style.opacity = Math.max(0, parseFloat($('sense').style.opacity || 0) - dt * 3);
  POST.mat.uniforms.dmg.value = Math.max(0, POST.mat.uniforms.dmg.value - dt * 2);
  // prompts
  var pr = '';
  if (P.ghost && !P.lifted && P.onGround && TRAFFIC.cars.some(function (c) { return c.type !== 'bus' && c.state !== 'thrown' && dist2(c.x, c.z, P.pos.x, P.pos.z) < 30; })) pr = '[F] Lift car';
  else if (P.lifted) pr = '[F] Throw car';
  else if (dist2(P.pos.x, P.pos.z, LM.nana.x, LM.nana.z) < 16) pr = 'Nana\'s house. Home base.';
  $('prompt').textContent = pr;
  drawMinimap();
}
function drawMinimap() {
  var c = $('minimap'), g = c.getContext('2d'), P = PLAYER, W = c.width, S = MAPC.small;
  var sc = 0.6 / (512 / (WORLD.maxX - WORLD.minX)); // px per small-map px
  g.save(); g.fillStyle = '#334'; g.fillRect(0, 0, W, W);
  g.beginPath(); g.arc(W / 2, W / 2, W / 2, 0, TAU); g.clip();
  g.translate(W / 2, W / 2); g.rotate(P.camYaw);
  var mx = (P.pos.x - WORLD.minX) / (WORLD.maxX - WORLD.minX) * 512, mz = (P.pos.z - WORLD.minZ) / (WORLD.maxZ - WORLD.minZ) * 512;
  var sx = 0.6 * (WORLD.maxX - WORLD.minX) / 512, sz = 0.6 * (WORLD.maxZ - WORLD.minZ) / 512;
  g.drawImage(S, -mx * sx, -mz * sz, 512 * sx, 512 * sz);
  if (GAME.hollow) { g.fillStyle = 'rgba(180,200,220,0.5)'; g.fillRect(-W, -W, W * 2, W * 2); }
  function dot(x, z, col, r) { g.fillStyle = col; g.beginPath(); g.arc((x - P.pos.x) * 0.6, (z - P.pos.z) * 0.6, r || 3, 0, TAU); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1; g.stroke(); }
  ENEMIES.forEach(function (e) { if (!e.dead) dot(e.pos.x, e.pos.z, e.ally ? '#5ff2e0' : '#ff3a3a', 3); });
  if (CRIME) dot(CRIME.x, CRIME.z, '#ffe14a', 6);
  dot(LM.nana.x, LM.nana.z, '#ff8ad0', 5);
  SOULS.forEach(function (s) { if (!s.got && dist2(s.x, s.z, P.pos.x, P.pos.z) < 22500) dot(s.x, s.z, '#bfffff', 2.5); });
  g.restore();
  // player arrow
  g.save(); g.translate(W / 2, W / 2); g.rotate(P.camYaw - P.yaw + PI); g.fillStyle = P.ghost ? '#5ff2e0' : '#fff'; g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 6); g.lineTo(-6, 6); g.closePath(); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 2; g.stroke(); g.restore();
  // edge marker for crime
  if (CRIME) { var a = Math.atan2(CRIME.x - P.pos.x, CRIME.z - P.pos.z), d = Math.hypot(CRIME.x - P.pos.x, CRIME.z - P.pos.z); if (d * 0.6 > W / 2) { var ang = -a + P.camYaw + PI; g.fillStyle = '#ffe14a'; g.beginPath(); g.arc(W / 2 + Math.sin(-ang) * (W / 2 - 8), W / 2 - Math.cos(-ang) * (W / 2 - 8), 6, 0, TAU); g.fill(); g.stroke(); } }
}

/* ---------------- camera ---------------- */
var _camT = new V3();
function updateCamera(dt) {
  var P = PLAYER, sp = Math.hypot(P.vel.x, P.vel.z);
  var want = clamp(6 + Math.max(0, sp - 10) * 0.28, 6, 12); P.camDist = lerp(P.camDist, want, dt * 2);
  var cp = Math.cos(P.camPitch), d = P.camDist;
  _camT.set(P.pos.x, P.pos.y + 1.6, P.pos.z);
  var cx = _camT.x + Math.sin(P.camYaw) * cp * d, cy = _camT.y + Math.sin(P.camPitch) * d + 0.6, cz = _camT.z + Math.cos(P.camYaw) * cp * d;
  // pull in if blocked
  if (P.phasing <= 0) for (var s = 1; s >= 0.2; s -= 0.1) { var x = _camT.x + (cx - _camT.x) * s, y = _camT.y + (cy - _camT.y) * s, z = _camT.z + (cz - _camT.z) * s; if (!insideSolid(x, y, z)) { cx = x; cy = y; cz = z; break; } }
  cy = Math.max(cy, groundAt(cx, cz, cy) + 0.4);
  camera.position.lerp(new V3(cx, cy, cz), Math.min(1, dt * 12));
  if (GAME.shake > 0) { camera.position.x += rand(-1, 1) * GAME.shake * 0.4; camera.position.y += rand(-1, 1) * GAME.shake * 0.4; GAME.shake = Math.max(0, GAME.shake - dt * 2.5); }
  camera.lookAt(_camT);
  camera.fov = lerp(camera.fov, 70 + clamp((sp - 12) * 1.2, 0, 16), dt * 3); camera.updateProjectionMatrix();
}

/* ---------------- origin comic (panel cutscene) ---------------- */
var STAGE = null;
function buildStage() {
  var s = new THREE.Scene(); s.add(new THREE.HemisphereLight(0xffffff, 0x445566, 0.8)); var dl = new THREE.DirectionalLight(0xffffff, 0.8); dl.position.set(3, 6, 4); s.add(dl);
  var ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), uniqToon(0xcccccc)); ground.rotation.x = -PI / 2; s.add(ground);
  var props = new THREE.Group(); s.add(props);
  var cast = { dee: CAST.dee(), deesuit: CAST.dee(), lil: CAST.lilman(), keys: CAST.keys() };
  applyCivvies(cast.dee); applySuit(cast.deesuit, SUITS[0]);
  for (var k in cast) { s.add(cast[k].root); cast[k].root.visible = false; }
  STAGE = { scene: s, ground: ground, props: props, cast: cast, cam: new THREE.PerspectiveCamera(40, 1.6, 0.1, 200) };
}
var ORIGIN = [
  { bg: 0x9ab8d8, gr: 0xe8f4ff, set: 'river', chars: [['lil', 'grin', 'wave', 0.6, 0, -0.4]], cam: [0, 1.4, 5, 0, 0.9, 0], cap: 'Last winter. The Schuylkill froze over.', bub: [['Dee! Look! I\'m skating!', 'speech', '55%', '12%']] },
  { bg: 0x8aa8c8, gr: 0xe8f4ff, set: 'river', chars: [['dee', 'scared', 'crouch', 0, 0, 0.3], ['lil', 'scared', 'scared', 2.4, 0, -0.6]], cam: [-2.5, 1.8, 5.5, 0.8, 0.6, 0], cap: 'Dee crawled out across the ice. He pushed his little cousin back toward shore.', bub: [['Tyrese, don\'t move. I got you.', 'thought', '8%', '18%']] },
  { bg: 0x2a3a5a, gr: 0x9ab8d0, set: 'crack', chars: [['dee', 'shock', 'scared', 0, -0.9, 0]], cam: [0, 1.2, 4, 0, 0.4, 0], cap: 'Then the ice cracked.', sfx: 'KRAK!', ghost: 0 },
  { bg: 0x1a1a24, gr: 0x2a2a34, set: 'hollow', chars: [['dee', 'sad', 'float', 0, 0.6, 0]], cam: [0, 1.6, 5, 0, 1.4, 0], cap: 'Clinically dead: 4 minutes, 14 seconds. Paramedics brought him back. But only half of him came home. The other half is still stuck in THE HOLLOW.', hollow: 1 },
  { bg: 0x5a4a6a, gr: 0x6a5a4a, set: 'bedroom', chars: [['dee', 'shock', 'point', 0, 0, 0.6]], cam: [2.4, 1.5, 3.4, 0, 1.2, 0], cap: 'Weeks later...', bub: [['Nah. NAH. My hand just went THROUGH the door!', 'shout', '6%', '10%']], ghost: 0.6 },
  { bg: 0x6a5a7a, gr: 0x6a5a4a, set: 'bedroom', chars: [['deesuit', 'smile', 'pose', -0.6, 0, 0.2], ['keys', 'smile', 'talk', 0.9, 0, -0.5], ['lil', 'grin', 'cheer', 2.0, 0, -0.9]], cam: [0.4, 1.4, 5.5, 0.6, 1.0, 0], cap: 'He practiced in secret. Keys helped him build a suit out of duct tape, swim goggles and cardboard.', bub: [['Technically it\'s "upcycled."', 'speech', '58%', '6%']] },
  { bg: 0x0e1430, gr: 0x2a2a34, set: 'roof', chars: [['deesuit', 'determined', 'pose', 0, 0, 0]], cam: [0, 0.9, 4.2, 0, 1.3, 0], cap: '', splash: true, ghost: 0.5 }
];
function stageSet(p) {
  var S = STAGE; S.scene.background = new THREE.Color(p.bg); S.ground.material.color.set(p.gr); clearGroup(S.props);
  if (p.set === 'river' || p.set === 'crack') { for (var i = 0; i < 6; i++) { var b = new THREE.Mesh(gBox(4, rand(4, 14), 4), toon(0x5a6a8a)); b.position.set(-12 + i * 5, 2, -18); S.props.add(b); } if (p.set === 'crack') for (i = 0; i < 8; i++) { var c = new THREE.Mesh(gBox(0.08, 0.02, rand(1, 3)), basic(0x111111)); c.position.set(rand(-1.5, 1.5), 0.02, rand(-1, 1)); c.rotation.y = rand(0, PI); S.props.add(c); } var w = new THREE.Mesh(new THREE.CircleGeometry(1.2, 16), basic(0x0a1a2a)); w.rotation.x = -PI / 2; w.position.y = 0.01; if (p.set === 'crack') S.props.add(w); }
  if (p.set === 'bedroom') { var wall = new THREE.Mesh(gBox(12, 6, 0.2), toon(0x6a5a8a)); wall.position.set(0, 3, -2); S.props.add(wall); var door = new THREE.Mesh(gBox(1.1, 2.2, 0.1), toon(0x8a5a3a)); door.position.set(1.2, 1.1, -1.85); outlineScaled(door, 0.03); S.props.add(door); var bed = new THREE.Mesh(gBox(2, 0.6, 1.2), toon(0x3a6ac0)); bed.position.set(-2.5, 0.3, -1); S.props.add(bed); var poster = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.4), new THREE.MeshBasicMaterial({ map: muralTexture(1, 'ghost') })); poster.position.set(-1.2, 2.4, -1.88); S.props.add(poster); }
  if (p.set === 'roof') { for (i = 0; i < 9; i++) { var t = new THREE.Mesh(gBox(3, rand(6, 22), 3), toon(0x2a3050, { em: 0x0a0a20, ei: 1 })); t.position.set(-16 + i * 4, -4, -16); S.props.add(t); } var moon = new THREE.Mesh(gSph(1.5, 12, 8), basic(0xf0f0e0)); moon.position.set(5, 8, -20); S.props.add(moon); }
  if (p.set === 'hollow') { for (i = 0; i < 10; i++) { var h = new THREE.Mesh(gBox(2, rand(3, 9), 2), toon(0x5a5e66, { op: 0.6 })); h.position.set(rand(-10, 10), 10, rand(-14, -6)); h.rotation.x = PI; S.props.add(h); } }
  for (var k in S.cast) S.cast[k].root.visible = false;
  p.chars.forEach(function (c) { var r = S.cast[c[0]]; r.root.visible = true; r.root.position.set(c[3], c[4], c[5] || 0); r.root.rotation.y = c[0] === 'keys' ? -0.5 : c[0] === 'lil' && p.set === 'bedroom' ? -0.4 : 0.1; setExpr(r, c[1]); r.cur = {}; r.t = 1; for (var n = 0; n < 6; n++) animateHuman(r, c[2], 0.2, 4);
    var gh = p.hollow || (p.ghost && c[0].indexOf('dee') === 0); r.mats.skin.color.set(gh ? SKIN.deeGhost : (c[0] === 'lil' ? SKIN.lil : c[0] === 'keys' ? SKIN.keys : SKIN.dee)); });
  S.cam.position.set(p.cam[0], p.cam[1], p.cam[2]); S.cam.lookAt(p.cam[3], p.cam[4], p.cam[5]);
}
function playComic(pages, done) {
  GAME.cut = true; var cut = $('cut'), pg = $('cutpage'); cut.classList.remove('hide'); $('hud').classList.add('hide');
  var i = 0;
  // render all panels first
  var imgs = pages.map(function (p) { stageSet(p); var cv = document.createElement('canvas'); cv.width = p.splash ? 960 : 640; cv.height = p.splash ? 540 : 400; renderToCanvas(STAGE.scene, STAGE.cam, cv, true, { ghost: p.ghost || 0, hollow: p.hollow || 0 }); return cv.toDataURL(); });
  var layout = [[0, 1], [2, 3], [4, 5], [6]];
  var li = 0;
  function show() {
    if (li >= layout.length) { cut.classList.add('hide'); $('hud').classList.remove('hide'); GAME.cut = false; done(); return; }
    var L = layout[li]; pg.innerHTML = ''; pg.style.gridTemplateColumns = L.length > 1 ? '1fr 1fr' : '1fr';
    L.forEach(function (k, j) {
      var p = pages[k], d = document.createElement('div'); d.className = 'panel'; d.innerHTML = '<img src="' + imgs[k] + '">';
      if (p.cap) d.innerHTML += '<div class="cap tl">' + p.cap + '</div>';
      (p.bub || []).forEach(function (b) { d.innerHTML += '<div class="bub ' + b[1] + '" style="left:' + b[2] + ';top:' + b[3] + '">' + b[0] + '</div>'; });
      if (p.sfx) d.innerHTML += '<div class="psfx" style="left:30%;top:35%">' + p.sfx + '</div>';
      if (p.splash) d.innerHTML += '<div class="splashtitle">GHOST BOY</div><div class="cap br bubbletxt" style="font-size:20px">"Can\'t hit what\'s already gone."</div>';
      pg.appendChild(d);
      setTimeout(function () { d.classList.add('in', ['l', 'r', 'd', ''][j % 4]); if (p.sfx) AUDIO.play('crack'); if (p.splash) AUDIO.play('transform'); }, 250 + j * 650);
    });
    $('cutpg').textContent = 'PAGE ' + (li + 1) + ' / ' + layout.length; li++;
  }
  $('cutnext').onclick = function () { AUDIO.play('ui'); show(); };
  $('cutskip').onclick = function () { li = layout.length; show(); };
  GAME.cutNext = function () { show(); };
  show();
}

/* ---------------- title / start ---------------- */
function setupTitle() {
  GAME.state = 'title'; $('title').classList.remove('hide'); ENV.time = 19.2;
  var rp = { x: LM.cityhall.x + 20, y: 26, z: LM.cityhall.z + 20 };
  PLAYER.pos.set(rp.x, rp.y, rp.z); PLAYER.yaw = PI * 0.25; applySuit(PLAYER.rig, SUITS[0]);
  $('btnCont').style.display = load() ? '' : 'none';
  $('btnNew').onclick = function () { AUDIO.resume(); try { localStorage.removeItem('ghostboy_demo_v1'); } catch (e) { } GAME.tokens = 0; GAME.xp = 0; GAME.level = 1; GAME.suitIdx = 0; startGame(true); };
  $('btnCont').onclick = function () { AUDIO.resume(); load(); startGame(false); };
  $('btnCtl').onclick = function () { AUDIO.resume(); showPause(true); };
}
function startGame(intro) {
  $('title').classList.add('hide'); AUDIO.mode = 'free';
  var begin = function () {
    GAME.state = 'play'; $('hud').classList.remove('hide'); if (IS_TOUCH) buildTouch();
    applySuit(PLAYER.rig, SUITS[DEMO_SUITS[GAME.suitIdx]]);
    var st = STORES.slice().sort(function (a, b) { return dist2(a.x, a.z, LM.nana.x, LM.nana.z) - dist2(b.x, b.z, LM.nana.x, LM.nana.z); })[0];
    PLAYER.pos.set(LM.nana.x, 0, LM.nana.z - 5); PLAYER.yaw = 0; PLAYER.camYaw = PI; PLAYER.camPitch = 0.3; ENV.time = 18.2;
    toast('<b>PROLOGUE:</b> First night out in the Trash Suit.', '', 5000);
    if (st) {
      GAME.crimeT = 999; CRIME = { kind: 'robbery', x: st.x, z: st.z, list: [], t: 999 };
      for (var n = 0; n < 4; n++) CRIME.list.push(spawnEnemy(n === 3 ? 'gunner' : 'thug', st.x + rand(-4, 4), st.z + rand(-5, -1)));
      setObjective('STOP THE CORNER STORE ROBBERY', st.name + ' is getting robbed. Follow the yellow marker. <br><small>G: ghost form &bull; J/Click: punch &bull; K: heavy &bull; 4: freeze</small>');
      worldBubble(CRIME.list[0].rig.root, 'Empty the register! Move!', 4);
    }
    setTimeout(function () { phoneCall('KEYS', 'Dee, it\'s Keys. Ghost meter app is live. Press G to go ghost, U to swap suits. And please don\'t die. I just finished your goggles.'); }, 2500);
  };
  if (intro) playComic(ORIGIN, begin); else begin();
}
function phoneCall(who, text) {
  AUDIO.play('ring'); var d = $('dialog'); d.classList.remove('hide'); d.classList.add('phone');
  $('dlgname').textContent = who + ' (PHONE)'; $('dlgtext').textContent = text;
  var g = $('dlgpor').getContext('2d'); g.fillStyle = who === 'NANA PEARL' ? '#1f2f5a' : who === 'MIMI' ? '#ff8ab0' : '#2a8a5a'; g.fillRect(0, 0, 86, 86); g.fillStyle = '#fff'; g.font = 'bold 40px Impact'; g.textAlign = 'center'; g.fillText(who[0], 43, 58);
  clearTimeout(phoneCall.t); phoneCall.t = setTimeout(function () { d.classList.add('hide'); }, 6500);
  if (PLAYER) PLAYER.fade = Math.min(100, PLAYER.fade + 25);
}
function showPause(fromTitle) {
  if (GAME.state === 'play') GAME.state = 'pause';
  var p = $('pause'); p.classList.remove('hide'); if (I.locked && document.exitPointerLock) document.exitPointerLock();
  var rows = [['WASD / stick', 'Move'], ['Mouse / right stick', 'Camera'], ['Space', 'Jump, double jump, hold to glide (ghost)'], ['Shift', 'Sprint'], ['G', 'Toggle ghost form'], ['J / Left click', 'Light combo'], ['K / Right... ', 'Heavy (finisher when enemy is low)'], ['L', 'Launcher uppercut'], ['Q', 'Dodge / phase-dodge (counter if timed)'], ['V / Right click', 'Hollow Step blink'], ['1 Phase', '2 Fade, 3 Strength (slam in air), 4 Chill, 5 Echo Sight, 6 Hollow Step, 7 Possess'], ['F', 'Lift / throw car (ghost)'], ['C (while phasing)', 'Phase-dive through roofs'], ['H', 'Enter / exit the Hollow'], ['U', 'Cycle suits (20 of the 101 shown)'], ['Esc / P', 'Pause']];
  $('pausestats').innerHTML = fromTitle ? '' : 'Level ' + GAME.level + ' &bull; ' + GAME.tokens + ' tokens &bull; Lost souls ' + GAME.souls + '/50 &bull; Crimes stopped ' + GAME.crimes + ' &bull; Rep ' + Math.round(GAME.rep);
  $('pausebtns').innerHTML = '<button class="cb" id="pResume">' + (fromTitle ? 'BACK' : 'RESUME') + '</button>' + (fromTitle ? '' : '<button class="cb" id="pSave">SAVE</button>');
  $('pauseextra').innerHTML = '<table class="ctl">' + rows.map(function (r) { return '<tr><td><span class="kbd">' + r[0] + '</span></td><td>' + r[1] + '</td></tr>'; }).join('') + '</table>';
  $('pResume').onclick = function () { p.classList.add('hide'); if (GAME.state === 'pause') GAME.state = 'play'; };
  if ($('pSave')) $('pSave').onclick = function () { save(); toast('Game saved.', 'blue'); };
  var pf = $('pauseface'); if (PLAYER && !fromTitle) { var cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); var hp = new V3(); PLAYER.rig.parts.head.getWorldPosition(hp); cam.position.set(hp.x + Math.sin(PLAYER.yaw) * 1.2, hp.y + 0.1, hp.z + Math.cos(PLAYER.yaw) * 1.2); cam.lookAt(hp); renderToCanvas(scene, cam, pf, true); pf.className = 'pauseface' + (PLAYER.fade < 25 ? ' blur' : ''); } else pf.style.display = fromTitle ? 'none' : '';
}

/* ---------------- main loop ---------------- */
function frame() {
  requestAnimationFrame(frame);
  var dt = Math.min(clock.getDelta(), 0.05);
  inputFrame();
  if (GAME.state === 'play' && pressed('pause')) showPause(false);
  else if (GAME.state === 'pause' && pressed('pause')) { $('pause').classList.add('hide'); GAME.state = 'play'; }
  if (GAME.cut && (pressed('next') || pressed('jump'))) GAME.cutNext();
  AUDIO.musicTick();
  if (GAME.state === 'title') {
    GAME.time += dt; updateEnv(dt); updateEl(dt); updateTraffic(dt, PLAYER.pos);
    animateHuman(PLAYER.rig, 'pose', dt); PLAYER.rig.root.position.copy(PLAYER.pos); PLAYER.rig.root.rotation.y = PLAYER.yaw;
    var a = Math.sin(GAME.time * 0.15) * 0.35, cy = PLAYER.yaw + PI + 0.55 + a; camera.position.set(PLAYER.pos.x + Math.sin(cy) * 4.2, PLAYER.pos.y + 1.2, PLAYER.pos.z + Math.cos(cy) * 4.2);
    camera.lookAt(PLAYER.pos.x + Math.sin(PLAYER.yaw) * 30, PLAYER.pos.y + 4, PLAYER.pos.z + Math.cos(PLAYER.yaw) * 30); POST.mat.uniforms.ghost.value = 0.25;
    if (Math.random() < 0.3) emit(PLAYER.pos.x, PLAYER.pos.y + 0.1, PLAYER.pos.z, 1, { color: 0xcfffff, speed: 0.5, grav: -0.5, life: 1 });
    updateParticles(dt); POST.mat.uniforms.time.value = GAME.time; renderFrame(scene, camera); inputEnd(); return;
  }
  if (GAME.state !== 'play' || GAME.cut) { inputEnd(); if (GAME.state === 'pause') renderFrame(scene, camera); return; }
  if (GAME.freeze > 0) { GAME.freeze--; renderFrame(scene, camera); inputEnd(); return; }
  if (GAME.slowmo > 0) { GAME.slowmo -= dt; dt *= 0.25; }
  GAME.time += dt;
  updatePlayer(dt); updateEnemies(dt); updateShots(dt); updatePeds(dt); updateCrime(dt); updateSouls(dt);
  updateTraffic(dt, PLAYER.pos); updateEl(dt); updateEnv(dt); updateHollow(dt);
  SPRAYS.forEach(function (s) { s.t -= dt; if (s.t > 0) emit(s.x, 0.9, s.z, 2, { color: 0x9ad8ff, speed: 6, up: 1.2, size: 0.25, life: 0.8 }); });
  for (var si = SPRAYS.length - 1; si >= 0; si--) if (SPRAYS[si].t <= 0) SPRAYS.splice(si, 1);
  LM.ferry.position.z = Math.sin(GAME.time * 0.02) * 300; LM.ferry.rotation.y = Math.cos(GAME.time * 0.02) > 0 ? 0 : PI;
  var hh = ENV.time % 12; LM.clockHands.forEach(function (h) { h[0].rotation.z = -hh / 12 * TAU; h[1].rotation.z = -(ENV.time % 1) * TAU; });
  NEON.forEach(function (n, i) { if (n.material.opacity !== undefined && n.material.blending === THREE.AdditiveBlending) n.material.opacity = 0.15 + ENV.night * 0.35 * (Math.sin(GAME.time * 8 + i) > -0.9 ? 1 : 0.2); });
  updateCamera(dt); updateParticles(dt); updateSfxWords(dt); updateBubbles(dt); updateHUD(dt);
  // post uniforms
  var u = POST.mat.uniforms; u.time.value = GAME.time;
  u.ghost.value = lerp(u.ghost.value, PLAYER.ghost ? 1 : 0, dt * 4); u.hollow.value = lerp(u.hollow.value, GAME.hollow ? 1 : 0, dt * 3); u.echo.value = lerp(u.echo.value, PLAYER.echo ? 1 : 0, dt * 5);
  u.noir.value = hasPerk('noir') ? 0.9 : 0; SKY.mat.uniforms.hollow.value = u.hollow.value;
  AUDIO.mode = GAME.hollow ? 'hollow' : GAME.engaged ? 'combat' : 'free';
  AUDIO.setAmb('traffic', clamp(TRAFFIC.cars.length / 40, 0, 1) * 0.12 * (GAME.hollow ? 0 : 1)); AUDIO.setAmb('crowd', Math.min(PEDS.length / 20, 1) * 0.03);
  GAME.saveT = (GAME.saveT || 0) + dt; if (GAME.saveT > 30) { GAME.saveT = 0; save(); }
  renderFrame(scene, camera);
  inputEnd();
}
GAME.stats = { frozen: 0, cars: 0, possess: 0, ko: 0, freed: 0, rifts: 0 };

function boot() {
  if (typeof THREE === 'undefined') { $('loadmsg').textContent = 'Could not load Three.js from the CDN. Check your connection.'; return; }
  initRenderer(); initInput(); initParticles();
  WARN_TAG = textSpriteTex('!', { w: 64, h: 64, font: 'bold 56px Impact', fill: '#ff4a4a' }); ECHO_TAG = textSpriteTex('\u25C9', { w: 64, h: 64, font: 'bold 52px Arial', fill: '#5ff2e0' });
  generateWorld(function (p, msg) { $('loadfill').style.width = (p * 100) + '%'; $('loadmsg').textContent = msg; }, function () {
    $('loadfill').style.width = '100%'; $('loadmsg').textContent = 'Ready.';
    makePlayer(); buildHUD(); placeSouls(); buildStage();
    for (var i = 0; i < 20; i++) spawnCar({ x: LM.cityhall.x, z: LM.cityhall.z });
    setTimeout(function () { $('loading').classList.add('hide'); setupTitle(); }, 300);
    window.addEventListener('pointerdown', function () { AUDIO.resume(); }, { once: true });
    window.addEventListener('keydown', function () { AUDIO.resume(); }, { once: true });
    requestAnimationFrame(frame);
  });
}
