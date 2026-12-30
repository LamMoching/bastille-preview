window.RESPAWN = [
 { n:'湖西岸（原版）', x:196, y:64.8, z:75.6, from:'城门湖区' },
 { n:'湖东边（原版）', x:348.6, y:64.8, z:96.2, from:'城门湖区偏东' },
 { n:'雕像房西边的屋', x:177, y:66.88, z:-11, from:'雕像房' },
 { n:'茫然卫兵房北边走廊', x:257, y:66.88, z:-42, from:'茫然卫兵房、南边深渊' },
 { n:'露天房东南口外', x:330, y:65.58, z:-97, from:'露天房' },
 { n:'钟楼楼下', x:320, y:66.9, z:-110, from:'钟楼、狼院' },
 { n:'罪人塔里、桥头那层', x:72, y:101.44, z:-15, from:'罪人塔、长桥西半段' },
 { n:'审判厅楼下的牢房', x:168, y:89.92, z:-21, from:'审判厅、牢房、长桥东半段' },
 { n:'塔底', x:62, y:-47.99, z:-26, from:'塔底' },
 { n:'魔窟口', x:224, y:-47.93, z:-20, from:'魔窟、罪人地牢' },
 { n:'罪人塔西边（原版）', x:31.27, y:78.84, z:-24.51, from:'塔外野地' }
];

(() => { const { THREE, scene } = window.PV, G = new THREE.Group(); G.visible = false; scene.add(G); window.respawnG = G;
  const tag = p => { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 176; const c = cv.getContext('2d'); c.textAlign = 'center'; c.lineWidth = 9; c.strokeStyle = '#000';
    [['复活点：' + p.n, 66, '#7dffb0', 58], ['在' + p.from + '倒下后，从这里复活', 144, '#ffffff', 46]].forEach(([t, y, col, px]) => { c.font = 'bold ' + px + 'px Microsoft YaHei'; c.fillStyle = col; c.strokeText(t, 512, y, 1000); c.fillText(t, 512, y, 1000); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, sizeAttenuation: false })); s.scale.set(.27, .0464, 1); s.center.set(.5, -.15); s.renderOrder = 9; s.position.set(p.x, p.y + 3.6, -p.z); return s; };
  for (const p of window.RESPAWN) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 3.4, 16), new THREE.MeshBasicMaterial({ color: 0x35e07a, transparent: true, opacity: .75, depthTest: false })); m.position.set(p.x, p.y + 1.7, -p.z); G.add(m, tag(p)); }
  const b = document.createElement('button'), set = on => { G.visible = on; b.textContent = on ? '隐藏复活点' : '显示复活点'; }; b.id = 'bRespawn'; b.onclick = () => { set(!G.visible); b.blur(); }; set(false);
  document.getElementById('bCreator').after(b); })();