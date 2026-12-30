// 复古桌面：把各个面板装进窗口，底下一条任务栏。图标都是自己画的。
(() => {
  const $ = id => document.getElementById(id), store = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, BAR = 30;
  const R = (c, ...r) => r.map(q => '<rect fill="' + c + '" x="' + q[0] + '" y="' + q[1] + '" width="' + q[2] + '" height="' + q[3] + '"/>').join('');
  const ICO = {
    castle: R('#5b5f6b', [1, 5, 4, 10], [11, 5, 4, 10], [4, 8, 8, 7]) + R('#aab0bf', [2, 6, 2, 9], [12, 6, 2, 9], [5, 9, 6, 6]) + R('#5b5f6b', [1, 3, 1, 2], [4, 3, 1, 2], [11, 3, 1, 2], [14, 3, 1, 2], [5, 7, 1, 1], [8, 7, 1, 1], [10, 7, 1, 1]) + R('#4a2f16', [7, 11, 2, 4]) + R('#e0452c', [3, 0, 3, 2], [13, 0, 3, 2]) + R('#333', [2, 0, 1, 4], [12, 0, 1, 4]),
    pin: R('#fff', [1, 1, 14, 14]) + R('#8aa', [1, 1, 14, 1], [1, 14, 14, 1], [1, 1, 1, 14], [14, 1, 1, 14]) + R('#2a62d8', [7, 3, 2, 10], [3, 7, 10, 2], [6, 4, 4, 1], [6, 11, 4, 1], [4, 6, 1, 4], [11, 6, 1, 4]),
    help: R('#1c50c0', [3, 1, 10, 14], [1, 3, 14, 10], [2, 2, 12, 12]) + R('#fff', [5, 4, 6, 2], [9, 5, 2, 3], [7, 7, 3, 2], [7, 8, 2, 2], [7, 11, 2, 2], [5, 5, 2, 1]),
    room: R('#5a3a18', [1, 4, 14, 10]) + R('#c88a3c', [2, 5, 12, 3], [2, 9, 12, 4]) + R('#e8b868', [2, 5, 12, 1], [2, 9, 12, 1]) + R('#ffd84a', [7, 7, 2, 3]) + R('#333', [7, 9, 2, 1]),
    foe: R('#333', [3, 1, 10, 9], [2, 3, 12, 5], [5, 10, 6, 4]) + R('#f4f0e0', [4, 2, 8, 7], [3, 4, 10, 3], [6, 9, 4, 4]) + R('#c02020', [4, 5, 3, 2], [9, 5, 3, 2]) + R('#333', [7, 8, 2, 1], [7, 11, 1, 2], [9, 11, 1, 2]),
    layers: R('#205020', [1, 9, 11, 6]) + R('#5cc05c', [2, 10, 9, 4]) + R('#7a5a00', [3, 5, 11, 6]) + R('#ffd84a', [4, 6, 9, 4]) + R('#802020', [5, 1, 10, 6]) + R('#f07060', [6, 2, 8, 4]),
    move: R('#ffd84a', [7, 1, 2, 14], [1, 7, 14, 2], [6, 2, 4, 1], [5, 3, 6, 1], [6, 13, 4, 1], [5, 12, 6, 1], [2, 6, 1, 4], [3, 5, 1, 6], [13, 6, 1, 4], [12, 5, 1, 6])
  };
  const url = k => 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">' + ICO[k] + '</svg>') + '")';
  const paint = r => r.querySelectorAll('i[data-ico]').forEach(i => i.style.backgroundImage = url(i.dataset.ico)); paint(document);
  { const l = document.createElement('link'); l.rel = 'icon'; l.href = url('castle').slice(5, -2); document.head.append(l); }

  const wins = [], saved = store('cage_web_win', {}); let z = 30, drag = null;
  const keep = () => { const o = {}; for (const w of wins) if (w.id !== 'w-edit') o[w.id] = [w.px, w.py, w.open ? 1 : 0]; try { localStorage.setItem('cage_web_win', JSON.stringify(o)); } catch (e) { } };
  function place(w, x, y) { const W = w.el.offsetWidth || w.w; x = Math.max(60 - W, Math.min(innerWidth - 60, x)); y = Math.max(0, Math.min(innerHeight - BAR - 28, y)); w.px = x; w.py = y; w.el.style.left = x + 'px'; w.el.style.top = y + 'px'; w.body.style.maxHeight = Math.max(90, innerHeight - BAR - y - 36) + 'px'; }
  function front(w) { for (const q of wins) { const v = q === w; q.el.classList.toggle('on', v); if (q.task) q.task.classList.toggle('on', v && q.open); } if (w) w.el.style.zIndex = ++z; }
  function show(w, v) { w.open = v; w.el.classList.toggle('open', v); if (v) { if (w.head && w.head()) w.head().click(); place(w, w.px, w.py); front(w); } else front(wins.filter(q => q.open).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0]); keep(); }
  const home = w => { const x = +w.x, y = +w.y; place(w, x < 0 ? innerWidth + x - w.w : x, y < 0 ? innerHeight - BAR + y : y); };
  // 面板自己的“展开”按钮在窗口里用不上：窗口打开就展开，它自己收起时窗口跟着收
  function add(el, o) {
    const w = { id: el.id, el, body: el.querySelector('.wb'), w: +o.w, x: o.x, y: o.y, t: o.t, head: o.head, order: o.order || 0 }; el.style.width = o.w + 'px';
    const t = document.createElement('div'); t.className = 'wt'; t.innerHTML = '<i data-ico="' + o.ico + '"></i><b></b><button class="cap min" title="最小化"></button><button class="cap cls" title="关闭"></button>'; t.querySelector('b').textContent = o.t; el.prepend(t); paint(t);
    t.querySelector('.min').onclick = t.querySelector('.cls').onclick = e => { e.currentTarget.blur(); o.close ? o.close() : show(w, false); };
    t.onpointerdown = e => { if (e.target.closest('button')) return; front(w); drag = { w, x: e.clientX - el.offsetLeft, y: e.clientY - el.offsetTop }; t.setPointerCapture(e.pointerId); e.preventDefault(); };
    t.onpointermove = e => { if (drag && drag.w === w) place(w, e.clientX - drag.x, e.clientY - drag.y); }; t.onpointerup = t.onpointercancel = () => { if (drag) { drag = null; keep(); } };
    el.addEventListener('pointerdown', () => front(w), true); wins.push(w); wins.sort((a, b) => a.order - b.order);
    const b = w.task = document.createElement('button'); b.className = 'task'; b.innerHTML = '<i data-ico="' + o.ico + '"></i><span></span>'; b.querySelector('span').textContent = o.t; paint(b);
    b.onclick = () => { b.blur(); if (o.task) return o.task(); const hid = document.body.classList.contains('fold'); if (hid) $('bFold').click(); if (!w.open || hid) show(w, true); else if (w.el.classList.contains('on')) show(w, false); else front(w); };
    $('tasks').replaceChildren(...wins.map(q => q.task));
    const s = saved[w.id]; home(w); if (s) place(w, s[0], s[1]); if (s ? s[2] : o.open) show(w, true); return w;
  }
  function wrap(p, id, o) { const el = document.createElement('div'); el.className = 'win'; el.id = id; el.innerHTML = '<div class="wb"></div>'; el.firstChild.append(p); document.body.append(el); return add(el, o); }
  document.querySelectorAll('.win[data-t]').forEach((el, i) => add(el, { t: el.dataset.t, ico: el.dataset.ico, w: el.dataset.w, x: el.dataset.x, y: el.dataset.y, open: el.dataset.open, order: [0, 5, 6][i] }));

  const headOf = (p, q) => () => { const b = p.querySelector(q); return b && b.textContent[0] === '▶' ? b : null; };
  const follow = (p, q, w) => { const b = p.querySelector(q); b.style.display = 'none'; new MutationObserver(() => { if (w.open && b.textContent[0] === '▶') show(w, false); }).observe(b, { childList: true, characterData: true, subtree: true }); };
  const PANELS = {
    ver: p => { const q = ':scope > button', w = wrap(p, 'w-layers', { t: '标记与图层', ico: 'layers', w: 262, x: -12, y: 104, open: innerWidth > 1100, order: 3, head: headOf(p, q) }); follow(p, q, w); },
    dressP: p => { const q = ':scope > div:first-child > button', w = wrap(p, 'w-rooms', { t: '房间与宝箱', ico: 'room', w: 300, x: 256, y: 12, order: 1, head: headOf(p, q) }); follow(p, q, w); },
    foeP: p => { const q = ':scope > button', w = wrap(p, 'w-foes', { t: '敌人位置', ico: 'foe', w: 430, x: 304, y: 84, order: 2, head: headOf(p, q) }); follow(p, q, w); },
    shoreP: p => $('fShore').append(p),
    editBar: p => { const go = t => { const b = [...p.querySelectorAll('button')].find(b => b.textContent === t); if (b) b.click(); }, w = wrap(p, 'w-edit', { t: '移动物件', ico: 'move', w: 640, x: 0, y: 0, order: 4, close: () => go('完成'), task: () => go(document.body.classList.contains('editing') ? '完成' : '移动物件') });
      const sync = () => { const v = document.body.classList.contains('editing'); if (v === w.open) return; show(w, v); w.task.classList.toggle('on', v); if (v) { place(w, (innerWidth - 640) / 2, 0); place(w, (innerWidth - 640) / 2, innerHeight - BAR - w.el.offsetHeight - 8); } }; new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
      new ResizeObserver(() => requestAnimationFrame(() => { if (!w.open) return; w.body.style.maxHeight = 'none'; const y = innerHeight - BAR - w.el.offsetHeight - 8; place(w, w.px, Math.min(w.py, y)); })).observe(p); }
  };
  // 原来的浅色字是给深色底配的，放到米色底上要压深
  const dark = e => { const c = e.style.color; if (!c || e.dataset.ink === c || e.tagName === 'BUTTON') return; const m = c.match(/[\d.]+/g); if (!m || m.length < 3) return; let [r, g, b] = m.map(Number), l = (.3 * r + .59 * g + .11 * b); if (l > 85) { const lo = Math.min(r, g, b), hi = Math.max(r, g, b), k = hi - lo < 40 ? 0 : lo * .75; r -= k; g -= k; b -= k; const s = 80 / (.3 * r + .59 * g + .11 * b); if (s < 1) { r *= s; g *= s; b *= s; } } e.style.color = 'rgb(' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v)))).join(', ') + ')'; e.dataset.ink = e.style.color; };
  const inks = new MutationObserver(L => { for (const m of L) { if (m.type === 'attributes') dark(m.target); else for (const n of m.addedNodes) if (n.nodeType === 1) { dark(n); n.querySelectorAll('[style]').forEach(dark); } } });
  const take = () => { { const b = $('bRespawn'); if (b && b.parentNode !== $('bEye').parentNode) $('bEye').after(b); } for (const id in PANELS) { const p = $(id); if (!p || p.closest('.win') || !p.querySelector('button')) continue; /* 面板先挂上去，按钮随后才有 */ PANELS[id](p); p.querySelectorAll('[style]').forEach(dark); inks.observe(p, { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] }); delete PANELS[id]; } if (!Object.keys(PANELS).length && $('bRespawn')) mo.disconnect(); };
  const mo = new MutationObserver(take); mo.observe(document.body, { childList: true, subtree: true }); take();
  addEventListener('resize', () => { for (const w of wins) if (w.open) place(w, w.px, w.py); });

  // 开始菜单
  const menu = $('menu'), item = (box, t, ico, f) => { const b = document.createElement('button'); b.innerHTML = (ico ? '<i data-ico="' + ico + '"></i>' : '') + '<span></span>'; b.querySelector('span').textContent = t; b.onclick = () => { shut(); f(); }; box.append(b); };
  const shut = () => { menu.hidden = true; $('bStart').classList.remove('on'); };
  $('bStart').onclick = () => { $('bStart').blur(); if (!menu.hidden) return shut(); menu.innerHTML = '<div class="mh"><i data-ico="castle"></i><b>遗忘囚笼</b></div><div class="mb"><div class="ml"></div><div class="mr"></div></div>'; const L = menu.querySelector('.ml'), r = menu.querySelector('.mr');
    for (const id of ['bCreator', 'bOrbit', 'bTop', 'bFly', 'bEye', 'bRespawn']) if ($(id)) item(L, $(id).textContent, '', () => $(id).click()); for (const w of wins) item(r, w.t, '', () => w.id === 'w-edit' ? w.task.click() : (document.body.classList.contains('fold') && $('bFold').click(), show(w, true))); r.append(document.createElement('hr')); item(r, '恢复窗口位置', '', () => { for (const w of wins) if (w.id !== 'w-edit') home(w); keep(); });
    paint(menu); menu.hidden = false; $('bStart').classList.add('on'); };
  addEventListener('pointerdown', e => { if (!menu.hidden && !e.target.closest('#menu, #bStart')) shut(); }, true);
  const tick = () => { const d = new Date(); $('clock').textContent = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); }; tick(); setInterval(tick, 5000);
})();