// 让页面在普通电脑上也跑得动：同款模型一次画完，远处换简模，画面外和小到看不清的不画；画质可选自动、高、低。
// 行走碰撞和鼠标点选仍然用原来的模型，这里只管“画什么”。
(() => {
  const Q = window.QUALITY = { mode: 'auto', low: false, stat: {} }; try { Q.mode = localStorage.getItem('cage_web_q') || 'auto'; } catch (e) { } Q.low = Q.mode === 'low';
  let high; window.qualityHigh = new Promise(r => high = r); // 确定用高画质以后才去下载最清晰的贴图
  const ruler = f => 1 / (2 * Math.tan(f * Math.PI / 360));

  window.qualityStart = () => {
    const { THREE: T, scene, camera, renderer } = PV, D = window.LODD || {}, V = new T.Vector3(), S = new T.Vector3(), M = new T.Matrix4(), PM = new T.Matrix4(), F = new T.Frustum(), ball = new T.Sphere(), none = () => { };
    // 原来的模型留着给碰撞和点选用，但不再由显卡画
    const hide = o => { o.layers = { mask: 1, test: l => l !== camera.layers }; };
    const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    function remaps(name, nv) { const L = D[name]; if (!L || L.v !== nv) return []; const out = []; let prev = null; for (const [e, b] of L.r) { const z = new Uint32Array(b.buffer, b.byteOffset, nv), r = new Uint32Array(nv); for (let i = 0; i < nv; i++) r[i] = i - ((z[i] >>> 1) ^ -(z[i] & 1)); if (prev) for (let i = 0; i < nv; i++) if (prev[i] !== i) r[i] = r[prev[i]]; out.push([e, r]); prev = r; } return out; }
    const same = (P, a, b) => a === b || P[a * 3] === P[b * 3] && P[a * 3 + 1] === P[b * 3 + 1] && P[a * 3 + 2] === P[b * 3 + 2];
    const share = (g, idx) => { const n = new T.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setIndex(new T.BufferAttribute(idx, 1)); return n; };
    function simpler(g, r) { const A = g.index.array, P = g.attributes.position.array, out = new Uint32Array(A.length); let n = 0; const G = []; for (const s of g.groups) { const st = n; for (let i = s.start; i < s.start + s.count; i += 3) { const a = r[A[i]], b = r[A[i + 1]], c = r[A[i + 2]]; if (same(P, a, b) || same(P, b, c) || same(P, a, c)) continue; out[n++] = a; out[n++] = b; out[n++] = c; } if (n > st) G.push([st, n - st, s.materialIndex]); } const q = share(g, out.slice(0, n)); for (const s of G) q.addGroup(...s); return q; }

    // 位置抄自原模型；在编辑里挪动或隐藏过的会重新抄一次
    function place(b, q, g) { const o = q.o; o.updateWorldMatrix(true, false); q.v = o.isInstancedMesh ? o.instanceMatrix.version : 0; for (let i = 0, k = q.at; i < q.n; i++, k++) { if (o.isInstancedMesh) { o.getMatrixAt(i, M); M.premultiply(o.matrixWorld); } else M.copy(o.matrixWorld); M.toArray(b.m, k * 16); V.copy(g.boundingSphere.center).applyMatrix4(M); const s = M.getMaxScaleOnAxis(); b.c.set([V.x, V.y, V.z, g.boundingSphere.radius * s, s], k * 5); } b.stale = true; }
    const batches = [];
    function take(list) { // [模型, 名字]
      const add = new Map(); for (const [o, name] of list) { let e = add.get(o.geometry); if (!e) add.set(o.geometry, e = { name, src: [], mats: o.material }); e.src.push(o); }
      for (const [g, e] of add) { let n = 0; for (const o of e.src) n += o.isInstancedMesh ? o.count : 1; if (!g.boundingSphere) g.computeBoundingSphere(); const b = { n, m: new Float32Array(n * 16), c: new Float32Array(n * 5), own: [], lv: [], src: [] }; let k = 0;
        for (const o of e.src) { const q = { o, at: k, n: o.isInstancedMesh ? o.count : 1 }; b.src.push(q); place(b, q, g); for (let i = 0; i < q.n; i++, k++) b.own.push(o); hide(o); }
        const levels = [[0, share(g, g.index.array)]]; for (const s of g.groups) levels[0][1].addGroup(s.start, s.count, s.materialIndex); for (const [err, r] of remaps(e.name, g.attributes.position.count)) levels.push([err, simpler(g, r)]);
        for (const [err, q] of levels) { q.boundingSphere = g.boundingSphere; const d = new T.InstancedMesh(q, e.mats, n); d.instanceMatrix.setUsage(T.DynamicDrawUsage); d.frustumCulled = false; d.raycast = none; d.name = 'lod ' + e.name; d.count = 0; d.visible = false; scene.add(d); b.lv.push({ err, d, k: 0, sig: 0, was: -1 }); } batches.push(b); } }
    const env = () => take(scene.children.filter(o => o.isInstancedMesh && o.name && !/^water|^lod/.test(o.name) && o.geometry.index && o.geometry.groups.length && Array.isArray(o.material)).map(o => [o, o.name]));

    // 城堡：按 32 米见方分块，每块自己换档（分法要和 src\Lod.cs 里一致，块与块相接的点在简模里不动，才不会裂开）
    let castle = null; function takeCastle() { const o = pick('castle'); if (!o) return; const g = o.geometry, A = g.index.array, P = g.attributes.position.array, C = 32, id = new Map(), cells = []; const nt = A.length / 3, cell = new Uint16Array(nt);
      for (let t = 0; t < nt; t++) { const a = A[t * 3] * 3, k = Math.floor(P[a] / C) * 1024 + Math.floor(P[a + 2] / C); let c = id.get(k); if (c === undefined) { id.set(k, c = cells.length); cells.push({ b: new T.Box3(), k }); } cell[t] = c; if (same(P, A[t * 3], A[t * 3 + 1])) continue; for (let j = 0; j < 3; j++) cells[c].b.expandByPoint(V.fromArray(P, A[t * 3 + j] * 3)); }
      const order = cells.map((c, i) => i).sort((a, b) => cells[a].k - cells[b].k), rank = []; order.forEach((c, i) => rank[c] = i); for (const c of cells) { c.s = c.b.getBoundingSphere(new T.Sphere()); c.r = 0; }
      const lv = []; for (const [err, r] of [[0, null], ...remaps('castle', P.length / 3)]) { const out = new Uint32Array(A.length), runs = []; let n = 0; for (const s of g.groups) { const by = cells.map(() => []); for (let i = s.start; i < s.start + s.count; i += 3) by[rank[cell[i / 3]]].push(i); by.forEach((L, c) => { const st = n; for (const i of L) { const a = r ? r[A[i]] : A[i], b = r ? r[A[i + 1]] : A[i + 1], q = r ? r[A[i + 2]] : A[i + 2]; if (same(P, a, b) || same(P, b, q) || same(P, a, q)) continue; out[n++] = a; out[n++] = b; out[n++] = q; } if (n > st) runs.push([s.materialIndex, order[c], st, n - st]); }); } const d = new T.Mesh(share(g, out.slice(0, n)), o.material); d.frustumCulled = false; d.raycast = none; d.name = 'lod castle'; o.parent.add(d); lv.push({ err, d, runs }); }
      hide(o); castle = { o, cells, lv, sig: '' }; }
    const pick = n => { let r = null; scene.traverse(o => { if (!r && o.isMesh && o.name === n) r = o; }); return r; };

    // 其余零散小东西：小到几个像素就不画
    let small = [], smallAt = -1e9, ruins = null; function collect() { small = []; scene.traverse(o => { if (!o.isMesh || /^lod /.test(o.name) || typeof o.layers.set !== 'function' || o === window.seaM) return; const g = o.geometry; if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); } else if (!g.boundingSphere) g.computeBoundingSphere(); const b = o.isInstancedMesh ? o.boundingSphere : g.boundingSphere; if (b && b.radius > 0 && b.radius < 20) small.push(o); }); }

    const last = new Float32Array(20); let lastTick = 0;
    window.lodTick = force => { const now = performance.now(); camera.updateMatrixWorld(); const e = camera.matrixWorld.elements, h = renderer.domElement.height; let moved = force || h !== last[16] || camera.fov !== last[17] || now - lastTick > 250; for (let i = 0; i < 16 && !moved; i++) if (Math.abs(e[i] - last[i]) > 1e-5) moved = true; if (!moved) return; last.set(e); last[16] = h; last[17] = camera.fov; lastTick = now;
      if (window.shG2 && window.shG2 !== ruins && window.sea3W) { if (!ruins) env(); /* 等城堡和岸边的修补都做完再接手 */ ruins = window.shG2; take(ruins.children.filter(o => o.isMesh).map(o => [o, o.name.replace('shore2 ', '')])); if (window.sea3F) take([[window.sea3F, '558_515']]); if (!castle) takeCastle(); }
      if (now - smallAt > 2000) { smallAt = now; collect(); }
      F.setFromProjectionMatrix(PM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const px = h * ruler(camera.fov), tol = Q.low ? 3 : 1, tiny = Q.low ? 2 : .8, cx = e[12], cy = e[13], cz = e[14], seen = new Map(); let tri = 0;
      for (const b of batches) { for (const q of b.src) if (q.o.isInstancedMesh && q.o.instanceMatrix.version !== q.v) place(b, q, q.o.geometry); for (const l of b.lv) { l.k = 0; l.sig = 0; }
        for (let i = 0; i < b.n; i++) { const o = b.own[i]; let v = seen.get(o); if (v === undefined) seen.set(o, v = shown(o)); if (!v) continue; const j = i * 5, r = b.c[j + 3]; ball.center.set(b.c[j], b.c[j + 1], b.c[j + 2]); ball.radius = r; const dx = b.c[j] - cx, dy = b.c[j + 1] - cy, dz = b.c[j + 2] - cz, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (r * px < tiny * d || !F.intersectsSphere(ball)) continue;
          const reach = Math.max(.1, d - r) * tol / px / b.c[j + 4]; let l = b.lv[0]; for (let k = b.lv.length - 1; k > 0; k--) if (b.lv[k].err <= reach) { l = b.lv[k]; break; } const at = l.k++; l.d.instanceMatrix.array.set(b.m.subarray(i * 16, i * 16 + 16), at * 16); l.sig = (l.sig * 31 + i + 1) | 0; }
        for (const l of b.lv) { l.d.visible = l.k > 0; l.d.count = l.k; tri += l.k * l.d.geometry.index.count / 3; if (l.k && (b.stale || l.sig !== l.was || l.k !== l.wk)) { l.d.instanceMatrix.needsUpdate = true; l.was = l.sig; l.wk = l.k; } } b.stale = false; }
      if (castle) { const o = castle.o, on = shown(o); o.updateWorldMatrix(true, false); const s = o.matrixWorld.getMaxScaleOnAxis(); let sig = ''; for (const c of castle.cells) { c.r = -1; if (on && c.s.radius >= 0) { ball.copy(c.s).applyMatrix4(o.matrixWorld); if (F.intersectsSphere(ball)) { const reach = Math.max(.1, ball.center.distanceTo(V.set(cx, cy, cz)) - ball.radius) * tol / px / s; c.r = 0; for (let k = castle.lv.length - 1; k > 0; k--) if (castle.lv[k].err <= reach) { c.r = k; break; } } } sig += c.r + ','; }
        if (sig !== castle.sig) { castle.sig = sig; castle.tri = 0; castle.lv.forEach((l, k) => { const G = l.d.geometry.groups = []; let g = null; for (const [m, c, st, n] of l.runs) { if (castle.cells[c].r !== k) continue; castle.tri += n / 3; if (g && g.materialIndex === m && g.start + g.count === st) g.count += n; else G.push(g = { start: st, count: n, materialIndex: m }); } l.d.visible = G.length > 0; }); } tri += castle.tri; }
      const cut = Q.low ? 5 : 2.5; for (const o of small) { const b = o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere, w = o.matrixWorld; V.copy(b.center).applyMatrix4(w); S.set(cx, cy, cz); o.layers.mask = b.radius * w.getMaxScaleOnAxis() * px < cut * V.distanceTo(S) ? 0 : 1; }
      Q.stat.tri = tri; };

    // 画质：自动时量一段时间的帧数，太低就换到低画质
    const names = { auto: '自动', high: '高', low: '低' }, btn = document.getElementById('bQ');
    function apply() { renderer.setPixelRatio(Q.low ? Math.min(devicePixelRatio, 1) * .85 : Math.min(devicePixelRatio, 1.25)); btn.textContent = '画质：' + names[Q.mode] + (Q.mode === 'auto' ? Q.low ? '（低）' : '（高）' : ''); last[16] = 0; if (Q.mode === 'high') high(); }
    btn.onclick = () => { btn.blur(); Q.mode = { auto: 'high', high: 'low', low: 'auto' }[Q.mode]; Q.low = Q.mode === 'low'; bad = good = 0; T0 = []; try { localStorage.setItem('cage_web_q', Q.mode); } catch (e) { } apply(); };
    let T0 = [], prev = 0, bad = 0, good = 0; const watch = t => { const d = t - prev; prev = t; if (Q.mode === 'auto' && !Q.low && window.syncReady && document.visibilityState === 'visible' && d < 1000) { T0.push(d); if (T0.length >= 40) { const m = T0.sort((a, b) => a - b)[20]; T0 = []; Q.stat.ms = m; if (m > 34) { good = 0; if (++bad >= 2) { Q.low = true; apply(); } } else { bad = 0; if (++good === 3) high(); } } } requestAnimationFrame(watch); }; requestAnimationFrame(watch);
    apply();
  };
})();
