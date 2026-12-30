// 下载并解开模型和贴图。data/*.bin 是压缩过的数据，data/*.js 是它们的目录。
(() => {
  const V = '12302225', SIZES = {"castle3":28281159,"data":4604840,"elites":24221983,"env3":44235773,"kinds":43074762,"lod":4263941,"room6_models":26871759,"shore2_models":4633557,"tex3":26512772,"tex3_hi":64388205}, got = {}, jobs = {}, $ = id => document.getElementById(id);
  let cur = null, queue = Promise.resolve();
  window._B = (o, n, planes) => { const a = cur.slice(o, o + n); if (!planes) return a; const r = new Uint8Array(n), q = n / 4; for (let i = 0; i < q; i++) { r[i * 4] = a[i]; r[i * 4 + 1] = a[q + i]; r[i * 4 + 2] = a[2 * q + i]; r[i * 4 + 3] = a[3 * q + i]; } return r; };
  window._H = (o, n) => ({ later: [o, n] });
  async function bin(name) {
    const r = await fetch('data/' + name + '.bin?v=' + V); if (!r.ok) throw new Error('下载失败：' + name + '（' + r.status + '）');
    got[name] = 0; const count = new TransformStream({ transform(c, out) { got[name] += c.byteLength; out.enqueue(c); } });
    return new Uint8Array(await new Response(r.body.pipeThrough(count).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('下载失败：' + src)); document.head.append(s); });
  window.loadPack = name => jobs[name] = jobs[name] || (async () => { const b = await bin(name); const run = queue.then(async () => { cur = b; await script('data/' + name + '.js?v=' + V); cur = null; }); queue = run.catch(() => { cur = null; }); return run; })();
  window.loadSharp = () => bin('tex3_hi');

  function support() { const gl = document.createElement('canvas').getContext('webgl2'); if (!gl || !window.DecompressionStream) return 'old'; if (!gl.getExtension('EXT_texture_compression_bptc') || !gl.getExtension('WEBGL_compressed_texture_s3tc') || !gl.getExtension('WEBGL_compressed_texture_s3tc_srgb')) return 'tex'; const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); return ''; }
  const phone = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
  // 手机和不支持的浏览器：只看图片，不下载模型
  function stillPage(why) { document.body.classList.add('still'); $('still').hidden = false; $('stillwhy').textContent = why; $('loading').remove(); return new Promise(() => { }); }
  window.webReady = async () => {
    if (location.protocol === 'file:') return stillPage('这个页面要通过网址打开，直接双击文件看不到模型。');
    const s = support(); if (phone) return stillPage('三维模型需要用电脑打开：手机的显卡和内存带不动，也没有键盘可以行走。'); if (s) return stillPage(s === 'old' ? '这个浏览器版本太旧，请换用新版 Chrome 或 Edge。' : '这台设备的显卡不支持本页面的贴图格式，请换一台电脑打开。');
    const first = ['data', 'castle3', 'env3', 'tex3', 'lod'], total = first.reduce((a, n) => a + SIZES[n], 0), tick = setInterval(() => { const n = first.reduce((a, k) => a + (got[k] || 0), 0); $('loadbar').style.width = Math.min(100, n / total * 100) + '%'; $('loadmsg').textContent = n < total ? '正在下载模型　' + (n / 1048576).toFixed(0) + ' / ' + (total / 1048576).toFixed(0) + ' MB' : '正在解压……'; }, 200);
    try { await Promise.all(first.map(loadPack)); } catch (e) { clearInterval(tick); $('loadmsg').textContent = '下载中断，请刷新页面重试。（' + e.message + '）'; throw e; }
    clearInterval(tick); $('loadbar').style.width = '100%';
  };
  // 标记里只有制作时才用得到的点不显示，名称换成看得懂的说法
  const MOOD = { 'fog cave': '魔窟', 'fog church': '地牢教堂', 'fog hall': '塔底大厅', 'fog near': '魔窟近处', 'fog shaft': '塔井', 'mood main': '城堡主体', 'mood south': '城堡南侧', 'mood bridge': '长桥', 'mood tower': '罪人塔', 'mood outer': '城堡外围' };
  window.webMarks = M => { M.list = M.list.filter(m => m.k !== 'test' && !/^boss 房用的点|挪过|提前准备|^不弹/.test(m.n)); for (const m of M.list) { m.n = m.n.replace(/^复活点：原版 \d+_\d+ 0*(\d+)$/, (a, b) => '复活点：西南野外 ' + (+b + 1) + '（原版）').replace(/^光线和雾的范围：(.*)$/, (a, b) => '光线与雾：' + (MOOD[b] || b)).replace('开打范围', '触发范围').replace('不许进的范围', '禁入范围').replace('气流接力点', '气流中段').replace('复活接人的小范围', '复活点判定范围').replace('复活后送到这里', '复活后的落点').replace('祈祷妇人那间', '祈祷妇人的房间').replace(/（\d+ 号旗）/, '').replace('只接人：', '复活中转：').replace(/^复活中转：(.*)的屋$/, '复活中转：$1的房间'); m.d = m.d.replace(/^死在(.*)先到这里，马上送到(.*)$/, '在$1倒下后先到这里，随即送往$2').replace('一开始站在这里', '初始位置').replace('玩家走进来就开打', '玩家进入后开始战斗').replace('出了这个范围会被拉回中间', '活动范围，超出后会返回中央').replace(/^反过来.*$/, '首领不会进入城门内的这片区域').replace('人进了这个范围她才动手；她不出教堂', '玩家进入后开始战斗，首领不会离开教堂').replace('走进来就现身', '玩家进入后现身').replace('一开局就亮', '开局即可使用').replace(/^打完(.*)出现$/, '击败$1后出现').replace('打完石像鬼才能用', '击败石像鬼后可用').replace(/^死在(.*)来这里$/, '在$1倒下后，从这里复活').replace('掉下去就摔死', '坠落即死亡').replace('原版就有的点', '原版复活点').replace(/^往上送/, '向上托升').replace('祈祷妇人那间', '祈祷妇人的房间'); m.note = ''; } return M; };
})();
