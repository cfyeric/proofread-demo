// ── 操作 ──
document.addEventListener('click', async (e) => {
  if (!E) return;
  const t = e.target,
    b = t.closest('#panel button,#tb button'),
    mm = t.closest('.m');
  if (mm) {
    if (t.closest('a')) return;
    if (E.sel !== mm.dataset.k || !E.act) pick(mm.dataset.k);
    return;
  }
  if (!b) return;
  const d = b.dataset;
  if (d.g) pick(d.g, 1, false);
  else if (d.a === 'note') sub($('nf').hidden ? 'note' : '');
  else if (d.a === 'unlink') {
    apply('a', null);
    sub('');
  } else if (d.a === 'close') {
    if (detail()) pick(null);
    else {
      E.lst = false;
      dock();
      panel();
    }
  } else if (d.a === 'prev' || d.a === 'next') {
    const l = marks(),
      i = l.findIndex((m) => m.id === E.sel) + (d.a === 'next' ? 1 : -1);
    if (l[i]) pick(l[i].id, 1);
  } else if (d.a === 'ok') {
    const k = E.sel,
      l = marks().filter((m) => m.state === 'draft'),
      i = l.findIndex((m) => m.id === k),
      n = l[i + 1] || l[0];
    E.last = '';
    change(k, { state: 'ok' });
    if (n && n.id !== k) pick(n.id, 1);
    else {
      E.lst = true;
      pick(null);
      say(tt('這張截圖的草稿都確認完了。'));
    }
    paint(k);
  } else if (d.a === 'all')
    sure(b, () =>
      run(b, async () => {
        await flush();
        const l = drafts(),
          n = await rpc('accept_drafts', { p_page: E.pid, p_ids: Object.fromEntries(l.map((m) => [m.id, m.rev])) });
        await poll();
        draw();
        say(n === l.length ? tt`已採用 ${n} 個草稿。` : tt`已採用 ${n} 個。其餘草稿剛才有變動，請再看一次。`, n !== l.length);
      }),
    );
  else if (d.q === 'a') sub($('lf').hidden ? 'a' : '');
  else if (d.q === 'cut') {
    const m = E.M.get(E.sel);
    E.last = '';
    change(E.sel, { style: { ...m.style, del: !m.style.del } });
    draw();
  } else if (d.q) {
    const m = E.M.get(E.sel),
      s = m.style,
      q = d.q,
      x = cur(),
      cl = (v, a, z) => Math.max(a, Math.min(z, v));
    b.parentElement.querySelector('input:focus')?.blur();
    if (q === 'fs') apply('fs', cl(Math.round(+x.fs || +s.fs || 16) + +d.v, 6, 400));
    else if (q === 'b') apply('b', (x.b == null ? s.fw >= 600 : x.b) ? 0 : 1);
    else {
      E.last = '';
      change(E.sel, {
        style: { ...s, [q]: q === 'lh' ? +cl(Math.round(((+s.lh || 1.5) + +d.v) * 20) / 20, 0.8, 4).toFixed(2) : d.v },
      });
      const on = document.activeElement === box(),
        g = E.rng;
      paint(E.sel);
      if (on && g) caret(g);
    }
  } else if (d.a === 'del') del();
  else if (d.a === 'img') {
    const k = E.sel,
      [f] = await pickFile();
    if (f)
      await run(b, async () => {
        say(tt('上傳中…'));
        const u = await upload(E.id, f);
        await sign([u.path]);
        change(k, { img_path: u.path });
        draw();
        say('');
      });
  }
});
const del = () => {
  const k = E.sel;
  change(k, { gone: true });
  E.sel = null;
  draw();
  matchMedia('(pointer:coarse)').matches
    ? say(tt('已刪除。'), 0, [tt('復原'), undo])
    : say(tt('已刪除。按 Ctrl + Z（Mac 用 ⌘ + Z）可以找回來。'));
};
document.addEventListener('keydown', (e) => {
  if (!E || E.ro || $('dlg').open || $('tour').open) return;
  const ty = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable;
  if ((e.ctrlKey || e.metaKey) && e.target.isContentEditable && live()) {
    const K = e.key.toLowerCase();
    if (K === 'b' || K === 'k') {
      e.preventDefault();
      $('fmt')
        ?.querySelector(`[data-q=${K === 'b' ? 'b' : 'a'}]`)
        ?.click();
      return;
    }
    if (K === 'z' && !e.shiftKey) {
      e.preventDefault();
      undo();
      return;
    }
  }
  if (e.key === 'Escape') {
    if (e.target.closest('#tb') && $('nf') && !($('nf').hidden && $('lf').hidden)) return sub('');
    if ($('ins').classList.contains('up')) {
      insert(false);
      $('in').focus();
    } else if (E.tool) setTool(null);
    else if (e.target.isContentEditable) e.target.blur();
    else if (E.sel) pick(null);
  }
  if (!ty && E.sel && (e.key === 'Delete' || e.key === 'Backspace')) {
    e.preventDefault();
    del();
  }
  if (!ty && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    undo();
  }
  const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!ty && E.sel && mv) {
    e.preventDefault();
    const m = E.M.get(E.sel),
      n = e.shiftKey ? 10 : 1;
    change(E.sel, { x: +m.x + mv[0] * n, y: +m.y + mv[1] * n }, 'key');
    paint(E.sel);
  }
});
document.addEventListener('input', (e) => {
  if (!E || E.ro || !E.sel) return;
  const t = e.target,
    d = t.dataset || {},
    m = E.M.get(E.sel);
  if (d.f) {
    change(E.sel, { [d.f]: t.value }, d.f);
    fmt();
  } else if (d.s) {
    let v = t.type === 'checkbox' ? t.checked : t.value;
    if (['fs', 'lh'].includes(d.s)) {
      v = +v;
      if (!(v >= +t.min && v <= +t.max)) return;
    }
    if (['fs', 'c', 'bg'].includes(d.s)) apply(d.s, v, d.s);
    else {
      change(E.sel, { style: { ...m.style, [d.s]: v } }, d.s);
      d.s === 'fit' ? draw() : paint(E.sel);
    }
  } else if (t.closest('.m')) {
    const k = t.closest('.m').dataset.k,
      w = E.M.get(k),
      l = readR(t);
    if (Date.now() - (E.tAt || 0) > 900) E.last = '';
    E.tAt = Date.now();
    const { rt, ...s } = w.style;
    if (l.some((x) => Object.keys(x).length > 1)) s.rt = l;
    change(k, { after: l.map((x) => x.t).join(''), style: s }, 'after');
    paint(k, 1);
  }
});
// 按工具列的按鈕時，不要讓文字失去選取範圍
document.addEventListener('mousedown', (e) => {
  if (e.target.closest('#tb button')) e.preventDefault();
});
document.addEventListener('focusout', (e) => {
  if (e.target.closest?.('#fmt') && E && !E.ro) setTimeout(fmt);
});
document.addEventListener('focusin', (e) => {
  const m = E && !E.ro && e.target.closest?.('.m');
  if (m && (E.sel !== m.dataset.k || !E.act)) pick(m.dataset.k);
});
document.addEventListener('focusout', (e) => {
  const m = E && !E.ro && e.target.closest?.('.m');
  if (m) {
    E.last = '';
    if (node(m.dataset.k) === m) paint(m.dataset.k);
  }
});
document.addEventListener('pointerdown', (e) => {
  if (!E || E.ro || e.button) return;
  if (!e.target.closest('#ins,#in')) insert(false);
  const s = e.target.closest('.shot');
  if (!s) return;
  const r = s.getBoundingClientRect(),
    p = page(),
    k = p.w / r.width;
  if (E.tool) {
    E.drag = { t: 'new', r, k, x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
    const d = document.createElement('div');
    d.id = 'rub';
    s.append(d);
    e.preventDefault();
    return;
  }
  const m = e.target.closest('.m');
  if (!m) {
    if (E.sel) pick(null);
    return;
  }
  const hd = e.target.tagName === 'U' ? e.target.className : '',
    img = m.classList.contains('image');
  if (!hd && e.target.tagName !== 'B' && !img) return;
  if (E.sel !== m.dataset.k || !E.act) pick(m.dataset.k);
  E.last = '';
  E.drag = { t: hd || 'move', key: m.dataset.k, k, cx: e.clientX, cy: e.clientY, o: { ...E.M.get(m.dataset.k) } };
  e.preventDefault();
});
document.addEventListener('pointermove', (e) => {
  const g = E?.drag;
  if (!g) return;
  const p = page();
  if (g.t === 'new') {
    const c = (v, m) => Math.max(0, Math.min(m, v)),
      x = c((e.clientX - g.r.left) * g.k, p.w),
      y = c((e.clientY - g.r.top) * g.k, p.h);
    g.b = {
      x: Math.round(Math.min(x, g.x)),
      y: Math.round(Math.min(y, g.y)),
      w: Math.round(Math.abs(x - g.x)),
      h: Math.round(Math.abs(y - g.y)),
    };
    $('rub').style.cssText =
      `left:${(g.b.x / p.w) * 100}%;top:${(g.b.y / p.h) * 100}%;width:${(g.b.w / p.w) * 100}%;height:${(g.b.h / p.h) * 100}%`;
    return;
  }
  let dx = (e.clientX - g.cx) * g.k,
    dy = (e.clientY - g.cy) * g.k;
  if (!g.n && Math.abs(dx) + Math.abs(dy) < 3) return;
  g.n = 1;
  const o = g.o;
  let f;
  if (g.t === 'move') f = { x: +o.x + dx, y: +o.y + dy };
  else {
    const l = g.t.includes('w'),
      u = g.t.includes('n');
    let w = Math.max(12, +o.w + (l ? -dx : dx)),
      H = Math.max(10, +o.h + (u ? -dy : dy));
    if (o.kind === 'image' && o.style.lock) {
      const q = Math.max(w / o.w, H / o.h);
      w = o.w * q;
      H = o.h * q;
    }
    f = { w, h: H, x: l ? +o.x + +o.w - w : +o.x, y: u ? +o.y + +o.h - H : +o.y };
  }
  for (const i in f) f[i] = Math.round(f[i]);
  change(g.key, f, 'drag');
  paint(g.key, 1);
});
document.addEventListener('pointerup', () => {
  const g = E?.drag;
  if (!g) return;
  E.drag = null;
  E.last = '';
  if (g.t !== 'new') {
    dock();
    return trims();
  }
  $('rub')?.remove();
  const b = g.b,
    t = E.tool;
  if (!b || b.w < 10 || b.h < 8) return say(tt('框太小了，請再拖曳一次。'), 1);
  setTool(null);
  if (t === 'text') {
    const { box, ...s } = look(b);
    const x = under(b),
      k = add('text', box || b, { before: x, after: x, style: { fs: 16, lh: 1.5, fw: 400, ...s } });
    caret([x.length, x.length]);
    if (!x) fetchT(k);
    return k;
  }
  const T = E;
  pickFile().then(
    ([f]) =>
      f &&
      run(null, async () => {
        say(tt('上傳中…'));
        const u = await upload(T.id, f);
        await sign([u.path]);
        if (E !== T) return;
        add('image', b, { img_path: u.path, style: { fit: 'cover' } });
        say(tt('可以拖曳移動，拉四個角調整大小。'));
      }),
  );
});
document.addEventListener('pointercancel', () => {
  if (E?.drag) {
    E.drag = null;
    $('rub')?.remove();
    trims();
  }
});
const files = (e) => E && !E.ro && e.dataTransfer?.types.includes('Files');
document.addEventListener('dragover', (e) => {
  if (files(e)) {
    e.preventDefault();
    document.body.classList.add('drop');
  }
});
document.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) document.body.classList.remove('drop');
});
document.addEventListener('drop', (e) => {
  if (files(e)) {
    e.preventDefault();
    document.body.classList.remove('drop');
    const l = [...e.dataTransfer.files];
    addShot(l);
  }
});
document.addEventListener(
  'scroll',
  (e) => {
    if (E) {
      if (e.target.className === 'scroll') hbar();
      posTb();
    }
  },
  true,
);
visualViewport?.addEventListener('resize', () => E && posTb());
addEventListener('resize', () => {
  barPad();
  if (E) {
    size();
    shift();
    insert(false);
    posTb();
  }
});
// 自己畫的捲軸：浮在畫面上，不佔寬度，截圖才能維持 1:1
document.fonts?.ready.then(() => E && trims());
let upd = () => {};
function bar() {
  const x = $('hb');
  x.onpointerdown = (e) => {
    e.preventDefault();
    x.setPointerCapture(e.pointerId);
    x.classList.add('on');
    hbar(e);
  };
  x.onpointermove = (e) => {
    if (x.classList.contains('on')) hbar(e);
  };
  x.onpointerup = x.onpointercancel = () => x.classList.remove('on');
  const b = $('sb'),
    t = b.firstChild,
    D = document.documentElement;
  let g = null;
  const H = () => Math.max(40, (innerHeight * innerHeight) / D.scrollHeight),
    M = () => D.scrollHeight - innerHeight;
  upd = () => {
    b.hidden = M() < 4;
    t.style.height = H() + 'px';
    t.style.top = (scrollY / M()) * (innerHeight - H()) + 'px';
  };
  const to = (e) => scrollTo(0, ((e.clientY - g) / (innerHeight - H())) * M());
  b.onpointerdown = (e) => {
    if (e.button) return;
    e.preventDefault();
    const r = t.getBoundingClientRect();
    g = e.target === t ? e.clientY - r.top : H() / 2;
    b.setPointerCapture(e.pointerId);
    b.classList.add('on');
    to(e);
  };
  b.onpointermove = (e) => {
    if (g !== null) to(e);
  };
  b.onpointerup = b.onpointercancel = () => {
    g = null;
    b.classList.remove('on');
  };
  upd();
}
addEventListener('scroll', () => upd(), { passive: true });
new ResizeObserver(() => $('sb') && upd()).observe(document.body);
route();
