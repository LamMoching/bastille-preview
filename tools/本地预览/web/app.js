// 地图预览的网页。数据由 PvOut 从读者自己的游戏和 mod 里抄出来，放在 数据 文件夹
// 网页里的坐标：x 和游戏一样，y 是高，z 和游戏相反（网页 z = -游戏 z）。原点是中心那一格的正中间
import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
THREE.Mesh.prototype.raycast = acceleratedRaycast;
const $ = id => document.getElementById(id), step = async t => { $('load').textContent = t; await new Promise(r => setTimeout(r, 20)); };
const get = async f => { const r = await fetch('data/' + f, { cache: 'no-store' }); if (!r.ok) { $('load').textContent = '还没有数据。先双击「1_导出地图.bat」，做完再打开预览'; throw new Error('no data ' + f); } return r; };

await step('正在读数据……');
const D = await (await get('scene.json')).json(); await step('正在读地形和模型……');
const G = await (await get('geo.bin')).arrayBuffer(); await step('正在读贴图……');
const X = await (await get('tex.bin')).arrayBuffer();
const F32 = a => new Float32Array(G, a[0], a[1]), U32 = a => new Uint32Array(G, a[0], a[1]), I8 = a => new Int8Array(G, a[0], a[1]);

const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight); document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9db2c6); scene.fog = new THREE.Fog(0x9db2c6, 400, 2500);
scene.add(new THREE.HemisphereLight(0xe4ecf8, 0x8a8578, 2.2)); const sun = new THREE.DirectionalLight(0xfff4e0, 2.4); sun.position.set(-400, 700, 300); scene.add(sun);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, .1, 6000); camera.rotation.order = 'YXZ';

// ---------- 贴图和材质
const gl = renderer.getContext(), bc7 = gl.getExtension('EXT_texture_compression_bptc'); gl.getExtension('WEBGL_compressed_texture_s3tc'); gl.getExtension('WEBGL_compressed_texture_s3tc_srgb');
const FMT = { bc1: THREE.RGBA_S3TC_DXT1_Format, bc2: THREE.RGBA_S3TC_DXT3_Format, bc3: THREE.RGBA_S3TC_DXT5_Format, bc7: THREE.RGBA_BPTC_Format }, texs = {}, mats = {};
function tex(name, su, sv, linear) {
  const key = name + '|' + su + '|' + sv; if (texs[key]) return texs[key]; const d = D.tex[name]; if (!d || d.f === 'bc7' && !bc7) return null;
  d.mips = d.mips || d.m.map(m => ({ width: m[0], height: m[1], data: new Uint8Array(X, m[2], m[3]) })); const l = d.mips[d.mips.length - 1], t = new THREE.CompressedTexture(d.mips, d.mips[0].width, d.mips[0].height, FMT[d.f]);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = l.width === 1 && l.height === 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.repeat.set(su, sv); t.needsUpdate = true; return texs[key] = t;
}
function mat(id) {
  if (mats[id]) return mats[id]; const d = D.mats[id], both = { side: THREE.DoubleSide }; let m;
  if (d.k === 'col') m = new THREE.MeshLambertMaterial({ color: d.c, ...both });
  else if (d.k === 'water') m = new THREE.MeshLambertMaterial({ color: 0x2f4a5c, transparent: true, opacity: .8, depthWrite: false, ...both });
  else if (d.k === 'ground' && d.t.every(t => tex(t, 1, 1)) && tex(d.m, 1, 1, true)) {
    // 地面：五张贴图用一张遮罩混起来
    m = new THREE.MeshLambertMaterial({ map: tex(d.t[1], 1, 1), ...both }); const u = { tm: { value: tex(d.m, 1, 1, true) } }; for (let i = 1; i < 5; i++) { u['t' + i] = { value: tex(d.t[i], 1, 1) }; u['s' + i] = { value: new THREE.Vector2(d.s[i * 2], d.s[i * 2 + 1]) }; }
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.fragmentShader = 'uniform sampler2D t1,t2,t3,t4,tm; uniform vec2 s1,s2,s3,s4;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'vec2 uu = vMapUv; vec3 mk = texture2D(tm, uu).rgb; vec3 cc = texture2D(t1, uu * s1).rgb; cc = mix(cc, texture2D(t2, uu * s2).rgb, mk.r); cc = mix(cc, texture2D(t3, uu * s3).rgb, mk.g); cc = mix(cc, texture2D(t4, uu * s4).rgb, mk.b); diffuseColor.rgb *= cc * 1.4;'); };
  } else {
    const t = d.k === 'tex' && d.t && tex(d.t, d.s[0], d.s[1]); m = new THREE.MeshLambertMaterial(t ? { map: t, ...both } : { color: 0x8a857a, ...both });
    // 树叶存在黑底上，把黑的部分挖掉
    if (t) m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if (' + (d.a ? 'sampledDiffuseColor.a < .3 || ' : '') + 'max(sampledDiffuseColor.r, max(sampledDiffuseColor.g, sampledDiffuseColor.b)) < ' + (d.a ? '.014' : '.002') + ') discard;' + (d.a ? ' diffuseColor.rgb *= 1.6;' : '')); }; if (t) m.customProgramCacheKey = () => d.a ? 'leaf' : 'plain';
  }
  return mats[id] = m;
}

// ---------- 模型：每种只存一份，用位置表摆出来。原版的和你的分开，方便单独看
const all = [], picks = [], mineAt = []; const white = new THREE.Color(1, 1, 1), orange = new THREE.Color(2.2, 1.1, .35);
for (let k = 0; k < D.models.length; k++) {
  if (k % 80 === 0) await step('正在摆地形和建筑…… ' + Math.round(k / D.models.length * 100) + '%');
  const d = D.models[k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(F32(d.p), 3)); g.setAttribute('uv', new THREE.BufferAttribute(F32(d.u), 2)); g.setAttribute('normal', new THREE.BufferAttribute(I8(d.q), 4, true)); g.setIndex(new THREE.BufferAttribute(U32(d.i), 1)); d.g.forEach((s, i) => g.addGroup(s[1], s[2], i));
  const x = F32(d.x), cells = {}, heavy = g.index.count / 3 * d.w.length > 20000;
  d.w.forEach((w, i) => { const mine = w[6] || d.own && !d.ground ? 1 : 0, key = mine + (heavy ? '_' + Math.floor(x[i * 16 + 12] / 128) + '_' + Math.floor(x[i * 16 + 14] / 128) : ''); (cells[key] = cells[key] || []).push(i); if (mine) { if (!g.boundingSphere) g.computeBoundingSphere(); mineAt.push(g.boundingSphere.center.clone().applyMatrix4(new THREE.Matrix4().fromArray(x, i * 16)).toArray()); } });
  for (const key in cells) { const l = cells[key], m = new THREE.InstancedMesh(g, d.g.map(s => mat(s[0])), l.length); l.forEach((i, j) => m.instanceMatrix.array.set(x.subarray(i * 16, i * 16 + 16), j * 16)); m.computeBoundingSphere(); m.userData = { d, l, mine: key[0] === '1' }; scene.add(m); all.push(m); picks.push(m); }
}

// ---------- 敌人：一根红柱子一个，模型不抄
const foeG = new THREE.Group(); scene.add(foeG); { const g = new THREE.CapsuleGeometry(.4, 1, 4, 10); g.translate(0, .9, 0);
  for (const mine of [0, 1]) { const l = D.foes.filter(f => f[6] === mine); if (!l.length) continue; const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: mine ? 0xf08020 : 0xc03030 }), l.length), q = new THREE.Matrix4(); l.forEach((f, i) => m.setMatrixAt(i, q.makeTranslation(f[8], f[3], -f[9]))); m.computeBoundingSphere(); m.userData = { foes: l }; foeG.add(m); picks.push(m); } }

// ---------- 碰撞：第一次要用的时候才整理，面多时要等几秒
let colMesh = null; const wire = new THREE.MeshBasicMaterial({ color: 0x2060ff, wireframe: true, transparent: true, opacity: .35 });
function collision() { if (colMesh || !D.col.i[1]) return colMesh; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(F32(D.col.p), 3)); g.setIndex(new THREE.BufferAttribute(U32(D.col.i), 1)); g.boundsTree = new MeshBVH(g, { maxLeafTris: 10 }); colMesh = new THREE.Mesh(g, wire); colMesh.visible = $('cCol').checked; scene.add(colMesh); return colMesh; }
const busy = (t, f) => { say(t); setTimeout(() => { f(); said = ''; }, 60); };

// ---------- 坐标：换成 Smithbox 里填的格子和格内位置
const pad = n => (n < 10 ? '0' : '') + n, [BX, BZ] = D.base;
function local(p) { const dx = Math.floor((p.x + 128) / 256), dz = Math.floor((-p.z + 128) / 256); const n = 'm60_' + pad(BX + dx) + '_' + pad(BZ + dz) + '_'; return { tile: D.tiles.find(t => t.startsWith(n)) || n + D.layer, x: p.x - dx * 256, y: p.y, z: -p.z - dz * 256 }; }
function world(tile, x, y, z) { const q = tile.split('_').map(Number); return new THREE.Vector3((+tile.split('_')[1] - BX) * 256 + x, y, -((+tile.split('_')[2] - BZ) * 256 + z)); }
const n2 = v => (+v).toFixed(2);

// ---------- 点一下看是什么
const ray = new THREE.Raycaster(); ray.firstHitOnly = true;
function hitAt(nx, ny) { ray.setFromCamera(new THREE.Vector2(nx, ny), camera); return ray.intersectObjects(picks.filter(m => m.visible && (m.parent === scene || m.parent.visible)), false)[0]; }
function info(h) { const u = h.object.userData, w = u.foes ? u.foes[h.instanceId] : u.d.w[u.l[h.instanceId]]; return { name: w[0], tile: w[1], x: w[2], y: w[3], z: w[4], ry: w[5], mine: w[6] || !u.foes && u.d.own, model: u.foes ? w[7] : u.d.n.split('#')[0], kind: u.foes ? '敌人' : u.d.ground ? '地形' : '物件' }; }
let boxed = null; const mark = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd040, depthTest: false })); mark.visible = false; mark.renderOrder = 9; scene.add(mark);
function show(h) {
  const b = $('pick'); b.replaceChildren(); if (!h) { b.style.display = 'none'; mark.visible = false; return; }
  const i = info(h), p = local(h.point), t = document.createElement('table'), name = document.createElement('b'); name.textContent = i.name; mark.position.copy(h.point); mark.visible = true;
  for (const [k, v] of [['是什么', i.kind + (i.mine ? '（你加的或改过的）' : '（原版）')], ['模型', i.model], ['在哪个文件', i.tile], ['它的位置', n2(i.x) + ', ' + n2(i.y) + ', ' + n2(i.z)], ['朝向', i.ry], ['点到的地方', p.tile], ['', n2(p.x) + ', ' + n2(p.y) + ', ' + n2(p.z)]]) { const r = t.insertRow(); r.insertCell().textContent = k; r.insertCell().textContent = v; }
  const c = document.createElement('button'); c.textContent = '复制名字'; c.onclick = () => { navigator.clipboard.writeText(i.name); c.textContent = '复制好了'; }; const f = document.createElement('button'); f.textContent = '在这里插旗'; f.onclick = () => addFlag(h.point, i.name); b.append(name, t, c, f); b.style.display = 'block';
}

// ---------- 旗子：存在浏览器里，换电脑要先导出
const KEY = 'map_flags_' + D.base.join('_'); let flags = []; try { flags = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { } const flagG = new THREE.Group(); scene.add(flagG);
function addFlag(p, on) { const q = local(p); flags.push({ n: flags.reduce((a, f) => Math.max(a, f.n), 0) + 1, name: '', on, tile: q.tile, x: +n2(q.x), y: +n2(q.y), z: +n2(q.z) }); drawFlags(); }
function label(t) { const c = document.createElement('canvas'); c.width = c.height = 128; const k = c.getContext('2d'); k.fillStyle = '#d8a010'; k.beginPath(); k.arc(64, 64, 60, 0, 7); k.fill(); k.fillStyle = '#000'; k.font = 'bold 72px sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(t, 64, 68); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; return x; }
function drawFlags() {
  try { localStorage.setItem(KEY, JSON.stringify(flags)); } catch (e) { } for (const o of flagG.children) if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } flagG.clear(); const box = $('flags'); box.replaceChildren(); if (!flags.length) box.textContent = '还没有旗子';
  for (const f of flags) { const p = world(f.tile, f.x, f.y, f.z), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: label(f.n), depthTest: false })), pole = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2), new THREE.MeshBasicMaterial({ color: 0xd8a010 })); s.position.copy(p).y += 2.3; s.scale.setScalar(.9); pole.position.copy(p).y += 1; flagG.add(s, pole);
    const e = document.createElement('div'); e.className = 'flag'; const i = document.createElement('input'); i.type = 'text'; i.placeholder = f.n + ' 号，写点备注'; i.value = f.name; i.onchange = () => { f.name = i.value; drawFlags(); }; const a = document.createElement('small'); a.textContent = f.n + ' 号　' + f.tile + '　' + [f.x, f.y, f.z].join(', '); const go = document.createElement('button'); go.textContent = '去'; go.onclick = () => lookAt(p, 12); const del = document.createElement('button'); del.textContent = '删'; del.onclick = () => { flags = flags.filter(q => q !== f); drawFlags(); }; e.append(a, i, go, del); box.append(e); }
}
$('bOut').onclick = () => { const t = '号\t备注\t格子\tX\tY\tZ\t插在什么上\r\n' + flags.map(f => [f.n, f.name, f.tile, f.x, f.y, f.z, f.on].join('\t')).join('\r\n'), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/plain' })); a.download = '旗子.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };

// ---------- 动：飞和走
const keys = {}, cv = renderer.domElement; let yaw = 0, pitch = -.5, speed = 30, drag = null, walking = false, vy = 0, ground = false, said = ''; const say = t => { said = t; $('state').textContent = t; };
const typing = e => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'checkbox';
addEventListener('keydown', e => { if (typing(e) || e.ctrlKey || e.altKey || e.metaKey) return; keys[e.code] = true; if (e.code === 'Space') e.preventDefault(); if (e.repeat) return; if (e.code === 'KeyF') toggleWalk(); if (e.code === 'KeyR') { const h = hitAt(0, 0); if (h) addFlag(h.point, info(h).name); } if (e.code === 'Space' && walking && ground) { vy = 6; ground = false; } });
addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; drag = null; });
cv.addEventListener('contextmenu', e => e.preventDefault()); cv.addEventListener('pointerdown', e => { if (document.activeElement) document.activeElement.blur(); drag = { x: e.clientX, y: e.clientY, far: 0, b: e.button }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.far += Math.abs(dx) + Math.abs(dy); if (drag.far < 4) return; yaw -= dx * .004; pitch = Math.max(-1.55, Math.min(1.55, pitch - dy * .004)); });
cv.addEventListener('pointerup', e => { const d = drag; drag = null; if (d && d.far < 4 && d.b === 0) show(hitAt(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2)); });
cv.addEventListener('wheel', e => { e.preventDefault(); speed = Math.max(2, Math.min(300, speed * (e.deltaY < 0 ? 1.2 : 1 / 1.2))); }, { passive: false });
function lookAt(p, far) { walking = false; camera.position.set(p.x, p.y + far * .6, p.z + far); yaw = 0; pitch = -Math.atan2(far * .6, far); }

const EYE = 1.65, R = .35, DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0), wr = new THREE.Raycaster(); wr.firstHitOnly = true; wire.side = THREE.DoubleSide;
function cast(o, d, far) { wr.set(o, d); wr.near = 0; wr.far = far; const t = colMesh.geometry.boundsTree.raycastFirst(wr.ray, THREE.DoubleSide); return t && t.distance <= far ? t : null; }
function toggleWalk() { if (walking) { walking = false; return; } busy('正在准备碰撞，等几秒……', () => { if (!collision()) { alert('这份数据里没有碰撞'); return; } const h = cast(camera.position, DOWN, 500); if (!h) { alert('脚下没有能站的地面，换个地方再按 F'); return; } walking = true; vy = 0; ground = false; if (h.distance > 30) camera.position.y = h.point.y + EYE + 1; }); }
function move(dt) {
  const f = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), r = new THREE.Vector3(-f.z, 0, f.x), m = new THREE.Vector3(), p = camera.position, fast = keys.ShiftLeft || keys.ShiftRight;
  if (!walking) { if (Math.abs(pitch) < 1.54) f.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)); }
  if (keys.KeyW) m.add(f); if (keys.KeyS) m.sub(f); if (keys.KeyD) m.add(r); if (keys.KeyA) m.sub(r);
  if (!walking) { if (keys.KeyE) m.y += 1; if (keys.KeyQ) m.y -= 1; if (m.lengthSq()) p.addScaledVector(m.normalize(), speed * (fast ? 4 : 1) * dt); return; }
  // 走路：膝盖、胸口两处碰墙就顺着墙滑，脚下 45 厘米以内的台阶能上
  const feet = p.y - EYE; if (m.lengthSq()) { m.normalize().multiplyScalar((fast ? 9 : 5) * dt); const o = new THREE.Vector3(), d = new THREE.Vector3();
    for (let pass = 0; pass < 3; pass++) { const len = m.length(); if (len < 1e-5) break; d.copy(m).divideScalar(len); let w = null; for (const h of [.55, 1.3]) { const c = cast(o.set(p.x, feet + h, p.z), d, len + R); if (c && Math.abs(c.face.normal.y) < .7 && (!w || c.distance < w.distance)) w = c; } if (!w) break; if (pass === 2) { m.set(0, 0, 0); break; } const n = w.face.normal.clone(); n.y = 0; if (n.lengthSq() < 1e-4) { m.set(0, 0, 0); break; } n.normalize(); if (n.dot(d) > 0) n.negate(); m.addScaledVector(n, -m.dot(n)); }
    p.add(m); }
  vy = Math.max(-40, vy - 18 * dt); let dy = vy * dt; if (dy > 0) { const c = cast(p, UP, dy + .2); if (c) { dy = 0; vy = 0; } } const g = vy <= 0 && cast(new THREE.Vector3(p.x, feet + .6, p.z), DOWN, .6 - dy + (ground ? .45 : .02));
  if (g) { p.y = g.point.y + EYE; vy = 0; ground = true; } else { p.y += dy; ground = false; } if (vy <= -39 && !cast(p, DOWN, 800)) { walking = false; vy = 0; p.y += 80; alert('掉出去了，下面没有碰撞。已经改回飞行'); }
}

// ---------- 按钮
for (const t of D.tiles) $('goTile').add(new Option(t)); $('goTile').value = D.tiles.find(t => t.startsWith('m60_' + pad(BX) + '_' + pad(BZ))) || D.tiles[0];
$('bGo').onclick = () => { const v = ['goX', 'goY', 'goZ'].map(i => parseFloat($(i).value)); if (v.some(isNaN)) { alert('X、Y、Z 三个都要填数字'); return; } const p = world($('goTile').value, ...v); lookAt(p, 12); mark.position.copy(p); mark.visible = true; };
$('bTop').onclick = () => { walking = false; camera.position.set(0, D.half * 1.9, 0); yaw = 0; pitch = -1.55; };
let mineI = 0; $('bMine').onclick = () => { if (!mineAt.length) { alert('没有找到你加的或改过的东西'); return; } const p = new THREE.Vector3(...mineAt[mineI++ % mineAt.length]); lookAt(p, 15); mark.position.copy(p); mark.visible = true; };
function apply() { const tint = $('cTint').checked; for (const m of all) { const u = m.userData; m.visible = u.d.ground || (u.mine ? $('cMine').checked : $('cAsset').checked); if (u.mine && (tint || m.instanceColor)) { for (let i = 0; i < m.count; i++) m.setColorAt(i, tint ? orange : white); m.instanceColor.needsUpdate = true; for (const q of m.material) q.needsUpdate = true; } } foeG.visible = $('cFoe').checked; if (colMesh) colMesh.visible = $('cCol').checked; }
for (const i of ['cAsset', 'cMine', 'cTint', 'cFoe']) $(i).onchange = apply; $('cCol').onchange = () => $('cCol').checked && !colMesh ? busy('正在准备碰撞，等几秒……', () => { collision(); apply(); }) : apply();
$('about').textContent = (D.mod ? '原版加上你的 mod' : '只有原版') + '，' + D.tiles.length + ' 格，' + D.time + ' 取的';
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

await step('快好了……'); drawFlags(); { ray.set(new THREE.Vector3(0, 2000, 0), DOWN); const h = ray.intersectObjects(all.filter(m => m.userData.d.ground), false)[0]; lookAt(new THREE.Vector3(0, h ? h.point.y : 100, 0), 90); }
$('load').remove(); let last = performance.now(), tick = 0;
renderer.setAnimationLoop(now => { const dt = Math.min(.05, (now - last) / 1000); last = now; move(dt); camera.rotation.set(pitch, yaw, 0); renderer.render(scene, camera); if (!said && tick++ % 10 === 0) { const p = camera.position.clone(); if (walking) p.y -= EYE; const q = local(p); $('state').textContent = (walking ? '走路' : '飞行，快慢 ' + speed.toFixed(0)) + '　' + q.tile + '　' + [q.x, q.y, q.z].map(v => v.toFixed(1)).join(', '); } });
window.pv = { THREE, scene, camera, renderer, D, all, world, local, hitAt, info, show, lookAt, cast, move, keys, get walking() { return walking; }, set look(v) { [yaw, pitch] = v; } };
