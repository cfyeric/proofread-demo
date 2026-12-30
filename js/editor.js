// ── 校稿畫面（編輯與客戶預覽共用） ──
const dirty = new Set(),
  busy = new Map(),
  timers = {};
// 依截圖上的位置排：由上到下，同一排（上緣相差不到較矮那個的一半）由左到右。畫面上的編號就是這個順序，不是資料庫的 seq
const order = (l) => {
  const o = [];
  for (const m of [...l].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const w = o.at(-1);
    w && m.y - w[0].y < Math.min(w[0].h, m.h) / 2 ? w.push(m) : o.push([m]);
  }
  return o.flatMap((w) => w.sort((a, b) => a.x - b.x || a.y - b.y));
};
const page = () => E.pages.find((p) => p.id === E.pid),
  marks = (g = E.pid) => order([...E.M.values()].filter((m) => m.page_id === g && !m.gone)),
  numOf = (m) => marks(m.page_id).indexOf(m) + 1,
  url = (p) => (E.ro ? E.urls[p] : signed.get(p)?.u);
async function openEditor(id, pid, g) {
  R.innerHTML = `<div class="card"><p>${tt('載入中…')}</p></div>`;
  const d = await rpc('get_project', { p_id: id });
  if (!d.project) throw new Err(tt('找不到這個校稿。'));
  await sign([...d.pages.flatMap((p) => [p.path, p.orig?.path]), ...d.marks.map((m) => m.img_path)]);
  if (g !== gen) return;
  E = {
    id,
    ro: false,
    mode: 'after',
    sel: null,
    lst: false,
    tool: null,
    hist: [],
    one: innerWidth > 900,
    ...d,
    pages: d.pages.slice(0, 1),
    pid: d.pages[0]?.id,
    M: new Map(d.marks.map((m) => [m.id, m])),
  };
  shell();
  readAll();
  E.poll = setInterval(poll, 4000);
  if (!seen('e')) tourEdit();
}
async function openPreview(token, g, password) {
  if (!password) R.innerHTML = `<div class="card"><p>${tt('載入中…')}</p></div>`;
  let d;
  try {
    d = await fn({ action: 'preview', token, password });
  } catch (e) {
    d = { error: 0, t: e.message };
  }
  if (g !== gen) return;
  if (d.error === 'password' || d.error === 'wrong') {
    R.innerHTML = `<form class="card" id="f"><h1>${tt('校稿預覽')}</h1><p class="mut">${tt('請輸入對方提供的密碼')}</p><label for="pa">${tt('密碼')}</label><input id="pa" type="password" autocomplete="off" required autofocus><p class="warn" role="alert">${d.error === 'wrong' ? EM().wrong : ''}</p><button class="btn main">${tt('開啟預覽')}</button></form>`;
    $('pa').focus();
    $('f').onsubmit = (e) => {
      e.preventDefault();
      e.submitter.disabled = true;
      openPreview(token, g, $('pa').value);
    };
    return;
  }
  if ('error' in d) {
    R.innerHTML = `<div class="card"><h1>${tt('無法開啟預覽')}</h1><p>${h(d.t || EM()[d.error] || tt('請稍後再試一次。'))}</p></div>`;
    return;
  }
  E = {
    ro: true,
    mode: 'after',
    sel: null,
    lst: false,
    tool: null,
    hist: [],
    one: innerWidth > 900,
    project: { name: d.name },
    pages: d.pages.slice(0, 1),
    pid: d.pages[0]?.id,
    urls: Object.fromEntries(Object.entries(d.urls).map(([k, v]) => [k, v.startsWith('blob:') ? v : CFG.url + v])),
    M: new Map(d.pages.flatMap((p) => p.marks.map((m) => [m.id, { ...m, page_id: p.id }]))),
  };
  if (E.pages[0] && !E.pages[0].path) E.mode = 'orig';
  shell();
}
function shell() {
  document.documentElement.className = 'ed';
  const ro = E.ro;
  document.title = E.project.name + (ro ? tt('｜校稿預覽') : tt('｜線上校稿系統'));
  R.innerHTML = `<main id="main"></main><div class="dock" role="toolbar" aria-label="${tt('校稿工具')}">${ro ? '' : `<button id="bk" title="${tt('回校稿列表')}" aria-label="${tt('回校稿列表')}">${ic('back')}</button>`}<div class="seg" id="sg"><button id="vo">${tt('原文版')}</button><button id="vb">${tt('測試站')}</button><button id="va">${tt('修改後')}</button></div><button id="zo" title="${tt('切換原始大小')}">${ic('zoom')}<span></span></button><button id="ls" title="${tt('修改清單')}" aria-label="${tt('修改清單')}">${ic('list')}<span class="tx">${tt('修改清單')}</span><u></u></button>${ro ? langB() : `<i></i><button id="in" title="${tt('插入修改')}" aria-haspopup="true" aria-expanded="false" aria-controls="ins">${ic('plus')}${tt('插入修改')}</button><i></i><strong id="stat" role="status"></strong><button id="sh" class="main">${ic('link')}<span>${tt('預覽')}<span class="lk">${tt('連結')}</span></span></button><button id="hp" title="${tt('使用說明')}" aria-label="${tt('使用說明')}">${ic('help')}</button><button id="pm" title="${tt('設定')}" aria-label="${tt('設定')}">${ic('gear')}</button>`}</div>${ro ? '' : `<div id="ins" role="group" aria-label="${tt('插入修改')}" inert><button id="at">${ic('text')}${tt('文字')}</button><button id="ai">${ic('img')}${tt('圖片')}</button><button id="ix" tabindex="-1" aria-hidden="true">${ic('plus')}${tt('插入修改')}</button></div>`}<div id="sb" aria-hidden="true"><i></i></div><div id="hb" aria-hidden="true" hidden><i></i></div><div id="tb" role="toolbar" aria-label="${tt('編輯工具')}" hidden></div><aside id="panel" aria-label="${tt('修改內容')}"></aside>`;
  $('va').onclick = () => setMode('after');
  $('vb').onclick = () => setMode('before');
  $('vo').onclick = () => setMode('orig');
  $('ls').onclick = () => {
    if (detail()) {
      E.lst = true;
      pick(null);
    } else {
      E.lst = !E.lst;
      dock();
      panel();
    }
  };
  new ResizeObserver(barPad).observe(document.querySelector('.dock'));
  $('zo').onclick = () => zoom(!E.one);
  if (!ro) {
    $('bk').onclick = () => (loc.hash = '#/');
    $('ix').onclick = () => insert(false);
    $('at').onclick = () => {
      insert(false);
      setTool('text');
    };
    $('ai').onclick = () => {
      insert(false);
      setTool('image');
    };
    $('in').onclick = () => {
      if (E.tool) return setTool(null);
      insert();
    };
    $('sh').onclick = () => shareDlg();
    $('pm').onclick = pageDlg;
    $('hp').onclick = helpDlg;
  }
  bar();
  draw();
  window.DEMO?.shell(E, { say, run, dlg, rpc, poll, flush, B });
}
// 「插入修改」：往上滑出文字、圖片兩個選項
function insert(on) {
  const e = $('ins'),
    b = $('in');
  if (!e) return;
  on = on ?? !e.classList.contains('up');
  if (on) {
    const r = b.getBoundingClientRect();
    e.style.left = r.left + 'px';
    e.style.width = r.width + 'px';
    e.style.bottom = innerHeight - r.bottom + 'px';
    $('ix').style.height = r.height + 'px';
  }
  e.classList.toggle('up', on);
  e.inert = !on;
  b.setAttribute('aria-expanded', on);
  b.classList.toggle('on', on || !!E.tool);
}
// 原文版和測試站的長度不同，切換時依比例停在差不多的位置
function setMode(v) {
  if (v === E.mode) return;
  const at = () => $('shot')?.getBoundingClientRect(),
    a = at(),
    f = a && (innerHeight / 2 - a.top) / a.height,
    o = v === 'orig' || E.mode === 'orig';
  if (v === 'orig') {
    setTool(null);
    E.sel = null;
  }
  E.mode = v;
  draw();
  const b = o && f != null && at();
  if (b && scrollY + b.top < innerHeight) scrollTo(0, scrollY + b.top + f * b.height - innerHeight / 2);
}
async function setOrig(b, f) {
  const T = E,
    p = page();
  if (!f || !p) return;
  await run(b, async () => {
    say(tt('上傳中…'));
    const u = await upload(T.id, f);
    await rpc('set_orig', { p_id: p.id, p_path: u.path, p_w: u.w, p_h: u.h });
    await sign([u.path]);
    p.orig = u;
    if (E !== T) return;
    E.sel = null;
    E.mode = 'orig';
    draw();
    say(tt('原文版已上傳。'));
  });
}
function setTool(t) {
  if (E.ro) return;
  E.tool = t;
  if (t) {
    E.mode = 'after';
    E.lst = false;
    pick(null);
  }
  document.body.classList.toggle('adding', !!t);
  $('in').classList.toggle('on', !!t);
  if (t) {
    dock();
    $('shot').className = 'shot rw after';
    say(
      t === 'text'
        ? tt('在截圖上拖曳，框住要改的文字。按 Esc 取消。')
        : tt('在截圖上拖曳，框住要換掉的圖片，接著選新圖片。按 Esc 取消。'),
    );
  } else if (!$('say').className) say('');
}
// 右側欄打開時把截圖往左移，正在改的地方才不會被蓋住
function shift() {
  const e = document.querySelector('.scroll'),
    m = E.sel && E.M.get(E.sel),
    p = page(),
    s = $('shot');
  if (!e || !p || !s) return;
  let d = 0;
  e.style.transform = '';
  const L = !$('panel').hidden,
    need = (L ? 384 : 24) + (live() ? 252 : 0);
  if (m && !m.gone && (L || live()) && innerWidth > 900) {
    const r = s.getBoundingClientRect(),
      k = r.width / p.w;
    d = Math.max(0, Math.min(r.left + (+m.x + +m.w) * k - (innerWidth - need), r.left + m.x * k - 44));
  }
  e.style.transform = d ? `translateX(${-Math.round(d)}px)` : '';
}
// 截圖以 1:1 像素顯示才清楚；比視窗寬才縮小，寬度只差捲軸那一點時仍維持 1:1
const view = () => (E.mode === 'orig' && page()?.orig) || page();
function size() {
  const p = view(),
    s = $('shot');
  if (!p || !s) {
    if ($('hb')) $('hb').hidden = true;
    return;
  }
  const c = document.querySelector('.scroll').clientWidth,
    n = Math.max(p.w / (devicePixelRatio || 1), c < 900 ? p.w * 0.8 : 0),
    near = n / c < 1.03,
    fit = near ? n : c;
  s.style.width = (E.one ? n : fit) + 'px';
  $('zo').hidden = near;
  $('zo').lastElementChild.textContent = E.one ? tt('符合寬度') : c < 900 ? tt('放大') : tt('原始大小');
  $('zo').title = $('zo').lastElementChild.textContent;
  $('zo').setAttribute('aria-label', $('zo').title);
  $('zo').classList.toggle('on', E.one);
  const e = document.querySelector('.scroll');
  if (E.at0 !== E.pid) {
    E.at0 = E.pid;
    e.scrollLeft = (e.scrollWidth - e.clientWidth) / 2;
  }
  trims();
  hbar();
}
// 原始大小比視窗寬時，畫面底部的左右捲軸
function hbar(e) {
  const b = $('hb'),
    s = document.querySelector('.scroll');
  if (!b || !s) return;
  const w = s.clientWidth,
    W = s.scrollWidth,
    M = W - w,
    i = b.firstChild;
  b.hidden = M < 2;
  if (b.hidden) return;
  const B = b.clientWidth,
    L = Math.max(40, (B * w) / W);
  if (e) {
    const g = e.type === 'pointerdown' ? (b.g = e.target === i ? e.clientX - i.offsetLeft : L / 2) : b.g;
    s.scrollLeft = ((e.clientX - g) / (B - L)) * M;
  }
  i.style.width = L + 'px';
  i.style.left = (s.scrollLeft / M) * (B - L) + 'px';
}
// 放大或縮回時，維持原本看的位置
function zoom(on) {
  const e = document.querySelector('.scroll'),
    s = $('shot');
  if (!s) return;
  const a = s.getBoundingClientRect(),
    fy = (innerHeight / 2 - a.top) / a.height,
    fx = (e.clientWidth / 2 - a.left) / a.width;
  E.one = on;
  size();
  const b = s.getBoundingClientRect();
  scrollTo(0, scrollY + b.top + fy * b.height - innerHeight / 2);
  e.scrollLeft += b.left + fx * b.width - e.clientWidth / 2;
  shift();
}
// 文字可以分段設定格式：style.rt=[{t:文字,b:粗體,fs:字級,c:顏色,bg:底色,a:連結}]，接起來等於 after；沒有 rt 就是整段同一種格式
const runs = (m) => {
    const l = m.style.rt;
    return Array.isArray(l) && l.map((x) => x.t).join('') === m.after ? l : m.after ? [{ t: m.after }] : [];
  },
  attrs = ({ t, ...a }) => a,
  same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
const joinR = (l) =>
  l.reduce((o, x) => {
    const q = o.at(-1);
    if (!x.t) return o;
    if (q && same(attrs(q), attrs(x))) q.t += x.t;
    else o.push({ ...x });
    return o;
  }, []);
// 只接受完整的網址、信箱和電話，其他（例如 javascript:）一律不當連結
const href = (u) => {
  u = String(u || '').trim();
  if (!u || u[0] === '/') return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = (/^[^/@\s]+@[^/@\s]+$/.test(u) ? 'mailto:' : 'https://') + u;
  try {
    const x = new URL(u);
    return /^(mailto|tel):$/.test(x.protocol) || (/^https?:$/.test(x.protocol) && x.hostname.includes('.')) ? x.href : '';
  } catch (e) {
    return '';
  }
};
const rhtml = (x, p) => {
  const a = attrs(x),
    u = href(a.a),
    s =
      (a.fs ? `font-size:${(num(a.fs, 16, 6, 400) / p.w) * 100}cqw;` : '') +
      (a.b == null ? '' : `font-weight:${a.b ? 700 : 400};`) +
      (col(a.c) ? `color:${a.c};` : '') +
      (col(a.bg) ? `background:${a.bg};` : '');
  if (!Object.keys(a).length) return h(x.t);
  const q = `style="${s}" data-r="${h(JSON.stringify(a))}"`;
  return u && E.ro
    ? `<a class="ln" ${q} href="${h(u)}" target="_blank" rel="noopener noreferrer">${h(x.t)}</a>`
    : `<span ${q} ${u ? `class="ln" title="${h(u)}"` : ''}>${h(x.t)}</span>`;
};
const col = (c, d) => (/^#[0-9a-f]{6}$/i.test(c) ? c : d),
  num = (n, d, a, b) => (Number.isFinite(+n) && +n >= a && +n <= b ? +n : d);
// 修改後的文字一律深藍色，看得出是改過的。例外：使用者自己選過顏色（style.cu=1），或底色太深、深藍色看不清楚時用截圖原本的字色
// 舊標註沒有 cu，分不出是自己選的還是從截圖讀的；有明顯色彩的當作自己選的，不去動它
const NEW = '#123a7a',
  lum = (c) =>
    [1, 3, 5]
      .map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
      .reduce((n, v, i) => n + (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][i], 0),
  vivid = (c) => {
    const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    return Math.max(...v) - Math.min(...v) > 60;
  },
  ink = (s) => {
    const c = col(s.c);
    if (c && (s.cu || (s.cu == null && vivid(c)))) return c;
    return (lum(col(s.bg, '#ffffff')) + 0.05) / (lum(NEW) + 0.05) < 3 ? c || '#ffffff' : NEW;
  };
const inner = (m, p) =>
  m.style.del
    ? `<em>${h(m.before || m.after || tt('（刪除這一段）'))}</em>`
    : runs(m)
        .map((x) => rhtml(x, p))
        .join('');
const css = (m, p) => {
  const c = (n) => (n / p.w) * 100,
    s = m.style;
  return (
    `left:${c(m.x)}%;top:${(m.y / p.h) * 100}%;width:${c(m.w)}%;${m.kind === 'image' ? 'height' : 'min-height'}:${c(m.h)}cqw;` +
    (m.kind === 'image'
      ? ''
      : `font:${num(s.fw, 400, 100, 900)} ${c(num(s.fs, 16, 6, 400))}cqw/${num(s.lh, 1.5, 0.8, 4)} Inter,'Noto Sans TC','Microsoft JhengHei',sans-serif;color:${ink(s)};text-align:${['left', 'center', 'right'].includes(s.al) ? s.al : 'left'};--pb:${col(s.bg, '#ffffff')};--px:${c(num(s.fs, 16, 6, 400) * Math.max(0, Math.min(1, (num(s.lh, 1.5, 0.8, 4) - 1) / 2)))}cqw`)
  );
};
const cls = (m, p) =>
  `m ${m.kind} ${m.x < p.w * 0.03 ? 'in' : ''} ${m.after || m.style.del ? 'full' : ''} ${m.state === 'draft' ? 'draft' : ''} ${E.sel === m.id ? 'sel' : ''}`;
const mhtml = (m, p) =>
  `<div class="${cls(m, p)}" data-k="${h(m.id)}" style="${h(css(m, p))}"><b${E.ro || !m.by ? '' : ` title="${h(tt`最後修改：${m.by}，${when(m.updated_at)}`)}"`}>${numOf(m)}</b>${m.kind === 'image' ? (m.img_path ? `<img alt="${tt('修改後的圖片')}" draggable="false" src="${h(url(m.img_path) || '')}" style="object-fit:${['cover', 'contain', 'fill'].includes(m.style.fit) ? m.style.fit : 'cover'}">` : '') : `<span ${E.ro || E.mode !== 'after' || m.style.del ? '' : 'contenteditable="plaintext-only" role="textbox" aria-label="' + tt`修改文字 ${numOf(m)}` + '" spellcheck="false"'}>${inner(m, p)}</span>`}${E.ro ? '' : '<u class="nw"></u><u class="ne"></u><u class="sw"></u><u class="se"></u>'}</div>`;
const drafts = (all) => [...E.M.values()].filter((m) => !m.gone && m.state === 'draft' && (all || m.page_id === E.pid));
const node = (k) => document.querySelector(`.m[data-k="${CSS.escape(k || '')}"]`);
// 右側欄最下面的按鈕：控制列蓋到右側欄時停在控制列上方，沒蓋到就貼在最底
function barPad() {
  const d = document.querySelector('.dock');
  if (!d) return;
  const r = d.getBoundingClientRect(),
    s = document.documentElement.style;
  s.setProperty('--dh', r.height + 'px');
  s.setProperty('--db', (r.right > (innerWidth > 900 ? innerWidth - 360 : 0) ? innerHeight - r.top + 12 : 20) + 'px');
}
function dock() {
  $('va').classList.toggle('on', E.mode === 'after');
  $('vb').classList.toggle('on', E.mode === 'before');
  $('vo').classList.toggle('on', E.mode === 'orig');
  const L = marks(),
    n = L.length,
    ord = L.map((m) => m.id).join();
  L.forEach((m, i) => {
    const b = node(m.id)?.querySelector('b');
    if (b && b.textContent !== `${i + 1}`) b.textContent = i + 1;
  });
  /* 位置有變：編號馬上改，清單等放開滑鼠再重排 */ if (!E.drag && E.ord !== ord) {
    E.ord = ord;
    if (E.lst && !detail()) panel();
  }
  {
    const u = $('ls').querySelector('u');
    u.textContent = n || '';
    u.className = drafts().length ? 'r' : '';
  }
  $('ls').classList.toggle('on', E.lst && !detail());
  if (!E.ro) {
    $('in').disabled = !page()?.path;
  }
}
function draw(keep) {
  const p = page(),
    M = $('main'),
    O = E.mode === 'orig';
  if (!p) {
    M.innerHTML = `<div class="wrap" style="padding-top:14vh"><div class="empty"><h2>${E.ro ? tt('還沒有內容') : h(E.project.name) + (O ? tt('：還沒有原文版截圖') : tt('：還沒有測試站截圖'))}</h2>${E.ro ? '' : `<p class="mut">${tt('把網頁截圖拖到這裡，或選擇檔案。支援 PNG、JPG、WebP，20 MB 以內。')}</p><button class="btn main" id="up">${O ? tt('上傳原文版截圖') : tt('上傳測試站截圖')}</button>`}</div></div>`;
    if ($('up')) $('up').onclick = (e) => addShot(null, e.target);
    $('zo').hidden = true;
    dock();
    panel();
    return;
  }
  if (O && !p.orig) {
    M.innerHTML = `<div class="wrap" style="padding-top:14vh"><div class="empty"><h2>${E.ro ? tt('這張截圖沒有原文版') : tt('還沒有原文版截圖')}</h2>${E.ro ? '' : `<p class="mut">${tt('上傳這一頁的原文截圖，就能和測試站、修改後切換對照。')}</p><button class="btn main" id="uo">${tt('上傳原文版')}</button>`}</div></div>`;
    if ($('uo')) $('uo').onclick = (e) => addShot(null, e.target);
    $('zo').hidden = true;
    dock();
    panel();
    return;
  }
  if (!O && !p.path) {
    M.innerHTML = `<div class="wrap" style="padding-top:14vh"><div class="empty"><h2>${E.ro ? tt('這張截圖沒有測試站版') : tt('還沒有測試站截圖')}</h2>${E.ro ? '' : `<p class="mut">${tt('上傳這一頁的測試站截圖，就能和原文版對照，並框出要修改的地方。')}</p><button class="btn main" id="us">${tt('上傳測試站截圖')}</button>`}</div></div>`;
    if ($('us')) $('us').onclick = (e) => addShot(null, e.target);
    $('zo').hidden = true;
    dock();
    panel();
    return;
  }
  const v = view(),
    key = p.id + (O ? v.path : ''),
    src = url(v.path);
  if ($('shot')?.dataset.p !== key)
    M.innerHTML = `<div class="scroll"><div class="shot" id="shot" data-p="${h(key)}"><img crossorigin="anonymous" alt="${h(p.name)}${O ? tt('（原文版）') : ''}" draggable="false" style="aspect-ratio:${+v.w}/${+v.h}" src="${h(src || '')}"></div></div>`;
  const s = $('shot');
  s.className = 'shot ' + (E.ro ? '' : 'rw ') + E.mode;
  if (O) {
    s.querySelectorAll('.m').forEach((x) => x.remove());
    size();
    dock();
    panel();
    return;
  }
  /* keep：正在編輯的框不重畫，游標才不會跑掉 */ const kn = keep === 1 && node(E.sel);
  s.querySelectorAll('.m').forEach((x) => x !== kn && x.remove());
  s.insertAdjacentHTML(
    'beforeend',
    marks()
      .filter((m) => !kn || m.id !== E.sel)
      .map((m) => mhtml(m, p))
      .join(''),
  );
  size();
  dock();
  panel();
  if (!E.ro) loadB(p);
}
// 中文換行後，行尾會剩下不到一個字的空位，外框右邊就比左邊寬。顯示時把外框收到最長那一行，換行位置和存檔的寬度都不變
function trim(n) {
  const m = E.M.get(n.dataset.k),
    s = n.querySelector('span'),
    S = $('shot'),
    p = page();
  if (!m || !s || !S || !p) return;
  const full = (m.w / p.w) * 100;
  n.style.width = full + '%';
  s.style.width = '';
  if (E.mode !== 'after' || E.drag || !s.textContent.trim() || ['center', 'right'].includes(m.style.al)) return;
  const g = document.createRange();
  g.selectNodeContents(s);
  const W = S.getBoundingClientRect().width,
    b = s.getBoundingClientRect(),
    x = Math.max(...[...g.getClientRects()].map((c) => c.right)),
    left = b.right - x;
  if (left > 0.5 && left < (num(m.style.fs, 16, 6, 400) * 1.5 * W) / p.w) {
    s.style.width = full + 'cqw';
    n.style.width = ((x - b.left) / W) * 100 + '%';
  }
}
const trims = () => $('shot')?.querySelectorAll('.m.text').forEach(trim);
function paint(k, keep) {
  const m = E.M.get(k),
    n = node(k),
    p = page();
  if (!m || !n || m.gone) return draw();
  n.className = cls(m, p);
  n.style.cssText = css(m, p);
  if (!keep && m.kind === 'text') n.querySelector('span').innerHTML = inner(m, p);
  if (m.kind === 'text') trim(n);
  dock();
  fmt();
  posTb();
}
const what = (m) =>
  m.kind === 'image' ? tt('換圖片') : m.style.del ? tt('刪除文字') : m.after ? tt('修改文字') : tt('標示位置');
const detail = () => (E.ro && E.act && E.sel && E.M.get(E.sel)) || null; // 客戶點框時，右側欄顯示這一則的內容
function panel() {
  const m = detail(),
    P = $('panel'),
    op = !!m || E.lst;
  P.hidden = !op;
  if (!op) P.innerHTML = '';
  document.documentElement.classList.toggle('open', op);
  size();
  shift();
  tb();
  if (!op) return;
  if (!m) {
    const l = marks();
    P.innerHTML =
      `<div class="ph"><h2>${tt('修改清單')}</h2><button class="btn" data-a="close">${tt('關閉')}</button></div>` +
      (!E.ro && drafts().length
        ? `<div class="note"><p class="warn">${tt`AI 標了 ${drafts().length} 個草稿，等你確認`}</p><p class="sm mut">${tt('紅色虛線是草稿，客戶看不到。點開可以先改再採用。')}</p><button class="btn main" data-a="all">${tt('全部採用')}</button></div>`
        : '') +
      (l
        .map(
          (x, i) =>
            `<button class="it ${x.state === 'draft' ? 'draft' : ''}" data-g="${h(x.id)}"><b>${i + 1}</b><small>${what(x)}${x.state === 'draft' ? tt('，待確認') : ''}</small><span ${x.after && !x.style.del ? 'class="new"' : ''}>${h((x.style.del ? x.before : x.after) || x.note || (x.kind === 'image' ? tt('新圖片') : tt('還沒填內容')))}</span></button>`,
        )
        .join('') || `<p class="mut">${tt('這張截圖還沒有標註。')}</p>`);
    return;
  }
  const T = m.kind === 'text',
    s = m.style,
    ln = T && !s.del ? runs(m).filter((x) => href(x.a)) : [];
  P.innerHTML =
    `<div class="ph"><h2>${numOf(m)}　${what(m)}</h2><button class="btn" data-a="close">${E.lst ? tt('回清單') : tt('關閉')}</button></div>` +
    (T
      ? (m.before ? `<label>${tt('修改前')}</label><p class="src">${h(m.before)}</p>` : '') +
        (m.after && !s.del ? `<label>${tt('修改後')}</label><p class="src new">${h(m.after)}</p>` : '') +
        (ln.length
          ? `<label>${tt('連結網址')}</label><p class="src">${ln.map((x) => h(x.t) + '\n<a class="ln" href="' + h(href(x.a)) + '" target="_blank" rel="noopener noreferrer">' + h(href(x.a)) + '</a>').join('\n\n')}</p>`
          : '')
      : '') +
    (m.note ? `<label>${tt('說明')}</label><p class="src">${h(m.note)}</p>` : '') +
    `<div class="acts2"><button class="btn" data-a="prev">${tt('上一個')}</button><button class="btn" data-a="next">${tt('下一個')}</button></div>`;
}
