// ── 儲存與同步 ──
const stat = (t, b) => {
  const e = $('stat');
  if (e) {
    e.textContent = t;
    e.className = b ? 'bad' : '';
  }
};
function change(k, f, tag) {
  const m = E.M.get(k),
    t = k + tag;
  if (!tag || t !== E.last) E.hist.push([k, { ...m, style: { ...m.style } }]);
  E.last = tag ? t : '';
  Object.assign(m, f);
  queue(k);
}
function queue(k) {
  dirty.add(k);
  stat(tt('儲存中…'));
  clearTimeout(timers[k]);
  timers[k] = setTimeout(() => push(k), 500);
  dock();
}
function push(k) {
  if (busy.has(k)) return busy.get(k).then(() => dirty.has(k) && push(k));
  clearTimeout(timers[k]);
  const T = E,
    m = T.M.get(k);
  if (!m || !dirty.has(k)) return Promise.resolve();
  dirty.delete(k);
  let re = 0;
  const go = (async () => {
    let d;
    try {
      const { rev, seq, by, updated_at, ...b } = m;
      d = await rpc('save_mark', { p: b, p_rev: rev || 0 });
    } catch (e) {
      dirty.add(k);
      re = 1;
      if (E === T) stat(tt('● 還沒存到，正在重試'), 'bad');
      if (e.status === 400 || e.status === 403) {
        re = 0;
        dirty.delete(k);
        if (E === T) {
          stat(tt('● 沒有存成功'), 'bad');
          say(tt('這個修改存不進去：') + e.message, 1);
        }
      }
      return;
    }
    if (
      d.conflict &&
      d.mark?.updated_by === me.id &&
      ['before', 'after', 'note', 'img_path', 'gone'].every(
        (f) => (d.mark[f] ?? null) === (m[f] ?? (f === 'gone' ? false : null)),
      ) &&
      ['x', 'y', 'w', 'h'].every((f) => +d.mark[f] === +m[f])
    )
      d.conflict = 0; // 上次其實存成功，只是沒收到回應
    if (d.conflict) {
      const mine = { ...m, style: { ...m.style } };
      dirty.delete(k);
      if (!d.mark) return;
      T.M.set(k, d.mark);
      T.hist = T.hist.filter((x) => x[0] !== k);
      if (E !== T) return;
      await sign([d.mark.img_path]).catch(() => {});
      draw();
      stat('');
      say(tt`${d.mark.by || tt('其他人')}剛才也改了第 ${numOf(T.M.get(k))} 個標註，目前顯示對方的版本。`, 1, [
        tt('改用我的版本'),
        () => {
          Object.assign(T.M.get(k), {
            x: mine.x,
            y: mine.y,
            w: mine.w,
            h: mine.h,
            before: mine.before,
            after: mine.after,
            note: mine.note,
            style: mine.style,
            img_path: mine.img_path,
            gone: mine.gone,
          });
          queue(k);
          draw();
        },
      ]);
      return;
    }
    m.rev = d.mark.rev;
    m.by = me.name;
    m.updated_at = d.mark.updated_at;
    if (!m.seq) {
      m.seq = d.mark.seq;
      if (E === T && E.lst) panel();
    }
    if (T.share) T.share.stale = true;
    if (E === T && !dirty.size) stat(tt('✓ 已儲存'));
  })().finally(() => {
    busy.delete(k);
    if (re) timers[k] = setTimeout(() => E === T && push(k), 3000);
  });
  busy.set(k, go);
  return go;
}
async function flush() {
  for (let i = 0; i < 3 && (dirty.size || busy.size); i++) {
    await Promise.all([...dirty].map(push));
    await Promise.all(busy.values());
  }
  if (dirty.size) throw new Err(tt('還有修改沒存成功，請確認網路後再試。'));
}
addEventListener('beforeunload', (e) => {
  if (dirty.size || busy.size) e.preventDefault();
});
async function poll() {
  const T = E;
  if (!T || document.hidden || T.pg) return;
  T.pg = 1;
  try {
    const d = await rpc('get_project', { p_id: T.id });
    if (E !== T || !d.project) return;
    d.pages = d.pages.slice(0, 1);
    await sign([...d.pages.flatMap((p) => [p.path, p.orig?.path]), ...d.marks.map((m) => m.img_path)]);
    if (E !== T) return;
    const n = new Map(d.marks.map((m) => [m.id, m]));
    for (const [k, m] of T.M) {
      const o = n.get(k);
      if (dirty.has(k) || busy.has(k) || (o ? o.rev < m.rev : Date.now() - (T.at?.[k] || 0) < 8000)) n.set(k, m);
    }
    const sig = (M, P) =>
        JSON.stringify([
          [...M.values()]
            .filter((m) => !m.gone)
            .map((m) => [m.id, m.rev, m.seq])
            .sort(),
          P.map((p) => [p.id, p.name, p.path, p.blocks, p.orig?.path]),
        ]),
      ch = sig(n, d.pages) !== sig(T.M, T.pages);
    T.project = d.project;
    T.members = d.members;
    T.share = d.share;
    if (!ch) return;
    const a = document.activeElement;
    if (T.drag) return;
    // 正在編輯：更新其他標註，但不動手上這一個
    const ty = a?.closest?.('.m,#tb') && T.sel && T.M.has(T.sel) && d.pages.some((p) => p.id === T.pid);
    if (ty) n.set(T.sel, T.M.get(T.sel));
    T.M = n;
    T.pages = d.pages;
    if (!page()) T.pid = d.pages[0]?.id;
    if (T.sel && (!n.get(T.sel) || n.get(T.sel).gone)) T.sel = null;
    draw(ty ? 1 : 0);
  } catch (e) {
    if (e.status === 403 && E === T) {
      clearInterval(T.poll);
      stat(tt('● 這個校稿已刪除，或你已不在成員名單中'), 'bad');
    }
  } finally {
    T.pg = 0;
  }
}
function undo() {
  const ed = document.activeElement?.closest('.m'),
    x = E.hist.pop();
  if (!x) return;
  const [k, o] = x,
    m = E.M.get(k);
  E.last = '';
  if (!m) return dock();
  if (!o) m.gone = true;
  else {
    const { rev, seq, by, updated_at, ...f } = o;
    Object.assign(m, f);
  }
  queue(k);
  if (m.page_id !== E.pid) E.pid = m.page_id;
  if (E.sel === k && m.gone) E.sel = null;
  draw();
  if (ed && E.sel === k) {
    E.rng = null;
    caret([m.after.length, m.after.length]);
  }
}
function add(kind, b, extra) {
  const k = crypto.randomUUID(),
    m = {
      id: k,
      page_id: E.pid,
      kind,
      x: b.x,
      y: b.y,
      w: b.w,
      h: b.h,
      before: '',
      after: '',
      note: '',
      img_path: null,
      gone: false,
      rev: 0,
      seq: 0,
      ...extra,
      style: { ...extra?.style },
    };
  E.M.set(k, m);
  E.hist.push([k, null]);
  (E.at ??= {})[k] = Date.now();
  E.sel = k;
  E.act = true;
  E.rng = null;
  queue(k);
  draw();
  return k;
}
// 從截圖讀出底色、字色、字級和行高，讓新文字蓋上去時接近原本的樣子
function look(b, im = $('shot').querySelector('img')) {
  try {
    const w = Math.min(1600, Math.round(b.w)),
      H = Math.min(1600, Math.round(b.h)),
      c = document.createElement('canvas');
    c.width = w;
    c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, b.x, b.y, w, H, 0, 0, w, H);
    const d = g.getImageData(0, 0, w, H).data,
      cnt = {},
      at = (i) => [d[i], d[i + 1], d[i + 2]],
      key = (i) => (d[i] >> 3) + ',' + (d[i + 1] >> 3) + ',' + (d[i + 2] >> 3);
    const vote = (m, i) => {
        const k = key(i);
        (m[k] ??= [0, i])[0]++;
      },
      best = (m) => at(Object.values(m).sort((a, b) => b[0] - a[0])[0][1]),
      hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
    for (let x = 0; x < w; x++) {
      vote(cnt, x * 4);
      vote(cnt, ((H - 1) * w + x) * 4);
    }
    for (let y = 0; y < H; y++) {
      vote(cnt, y * w * 4);
      vote(cnt, (y * w + w - 1) * 4);
    }
    const bg = best(cnt),
      ds = (i) => Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]);
    let mx = 0;
    for (let i = 0; i < d.length; i += 4) mx = Math.max(mx, ds(i));
    if (mx < 60) return { bg: hex(bg) };
    const f = {},
      rows = [];
    let L = w,
      Rr = 0;
    for (let y = 0; y < H; y++) {
      let n = 0;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4,
          v = ds(i);
        if (v > mx * 0.4) {
          n++;
          if (x < L) L = x;
          if (x > Rr) Rr = x;
        }
        if (v > mx * 0.8) vote(f, i);
      }
      rows.push(n > 0);
    }
    const rs = [];
    let s = -1;
    for (let y = 0; y <= H; y++) {
      if (rows[y] && s < 0) s = y;
      if (!rows[y] && s >= 0) {
        const l = rs.at(-1);
        if (l && s - l[1] <= 2) l[1] = y;
        else rs.push([s, y]);
        s = -1;
      }
    }
    const med = (a) => a.sort((x, y) => x - y)[a.length >> 1],
      big = rs.filter((r) => r[1] - r[0] >= 6);
    const st = { bg: hex(bg), c: hex(best(f)), cu: 0 }; // cu：0＝從截圖讀的字色，1＝使用者自己選的
    if (!big.length || big.length > 60) return st;
    const ih = med(big.map((r) => r[1] - r[0]));
    st.fs = Math.max(8, Math.min(200, Math.round(ih / 0.92)));
    const pit = big.length > 1 ? med(big.slice(1).map((r, i) => r[0] - big[i][0])) : 0;
    st.lh = pit && pit < st.fs * 3 ? Math.max(1, Math.round((pit / st.fs) * 100) / 100) : 1.5;
    const y = b.y + big[0][0] - (st.lh * st.fs - ih) / 2,
      x = b.x + Math.max(0, L - 1),
      last = b.y + big.at(-1)[1];
    return {
      ...st,
      box: { x: Math.round(x), y: Math.round(y), w: Math.round(b.x + b.w - x), h: Math.round(Math.max(last - y, st.lh * st.fs)) },
    };
  } catch (e) {
    return {};
  }
}
