// ── 編輯工具：點框裡面才出現，跟在框的右側；放不下時放到下方或上方 ──
const live = () =>
  (E && !E.ro && E.act && E.mode === 'after' && !E.tool && E.sel && ((m) => m && !m.gone && m)(E.M.get(E.sel))) || null;
function tb() {
  const e = $('tb'),
    m = live();
  if (!e) return;
  if (!m) {
    e.hidden = true;
    e.dataset.k = '';
    CSS.highlights?.delete('pick');
    return;
  }
  const T = m.kind === 'text',
    s = m.style,
    key = [m.id, m.state, !!s.del, lang].join();
  if (e.dataset.k !== key) {
    e.dataset.k = key;
    const st = (k, n, a, b, d) =>
        `<div class="st" role="group" aria-label="${n}"><button data-q="${k}" data-v="${-d}" title="${tt`${n}減小`}" aria-label="${tt`${n}減小`}">${ic('minus')}</button><input data-s="${k}" type="number" min="${a}" max="${b}" step="${d}" title="${n}" aria-label="${n}"><button data-q="${k}" data-v="${d}" title="${tt`${n}加大`}" aria-label="${tt`${n}加大`}">${ic('plus')}</button></div>`,
      bt = (q, n, i = q, v = '') =>
        `<button data-q="${q}" ${v && `data-v="${v}"`} title="${n}" aria-label="${n}">${ic(i)}</button>`,
      co = (k, n, i) =>
        `<label class="co" title="${n}">${ic(i)}<i></i><input type="color" data-s="${k}" aria-label="${n}"></label>`,
      cut = bt('cut', tt('這段文字要刪除')),
      op = (v, n) => `<option value="${v}" ${(s.fit || 'cover') === v ? 'selected' : ''}>${n}</option>`;
    e.innerHTML =
      (m.state === 'draft'
        ? `<p class="warn">${tt('AI 草稿，採用後才會給客戶看')}</p><div class="acts2" style="margin:0"><button class="btn main" data-a="ok">${tt('採用')}</button><button class="btn red" data-a="del">${tt('不採用')}</button></div>`
        : '') +
      (T
        ? `<div class="fmt" id="fmt">${s.del ? cut : st('fs', tt('字級'), 6, 400, 1) + '<div class="br"></div>' + co('c', tt('文字顏色'), 'color') + co('bg', tt('底色'), 'fill') + bt('b', tt('粗體'), 'bold') + cut + bt('a', tt('連結網址'), 'link') + '<div class="br"></div>' + bt('al', tt('靠左'), 'all', 'left') + bt('al', tt('置中'), 'alc', 'center') + bt('al', tt('靠右'), 'alr', 'right')}</div>`
        : `<button class="btn" data-a="img">${tt('換另一張圖片')}</button><select data-s="fit" aria-label="${tt('圖片放進框的方式')}" title="${tt('圖片放進框的方式')}">${op('cover', tt('填滿框，超出的裁掉')) + op('contain', tt('完整顯示，不裁切')) + op('fill', tt('拉伸成框的大小'))}</select><label class="ck sm"><input type="checkbox" data-s="lock" ${s.lock ? 'checked' : ''}>${tt('縮放時維持比例')}</label>`) +
      `<form class="fd" id="lf" hidden><label for="lu">${tt('連結網址')}</label><input id="lu" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://"><p class="warn" id="le" role="alert"></p><div><button class="btn main">${tt('套用')}</button><button type="button" class="btn" data-a="unlink">${tt('移除連結')}</button></div></form><div class="fd" id="nf" hidden><label for="f-n">${tt('說明')}</label><textarea id="f-n" data-f="note"></textarea></div><div class="bt"><button data-a="note" aria-expanded="false" aria-controls="nf">${ic('note')}${tt('說明')}<u></u></button><button data-a="del" title="${tt('刪除這個標註')}" aria-label="${tt('刪除這個標註')}">${ic('trash')}</button></div>`;
    $('f-n').value = m.note || '';
    $('lf').onsubmit = (x) => {
      x.preventDefault();
      const u = href($('lu').value);
      $('le').textContent = u ? '' : tt('請填完整的網址，例如 https://www.example.com');
      if (u) {
        apply('a', u);
        sub('');
      } else posTb();
    };
  }
  e.hidden = false;
  fmt();
  posTb();
}
// 展開連結或說明的欄位
function sub(v) {
  const l = $('lf'),
    n = $('nf');
  if (!l) return;
  l.hidden = v !== 'a';
  n.hidden = v !== 'note';
  $('tb')
    .querySelector('[data-a=note]')
    .setAttribute('aria-expanded', v === 'note');
  if (v === 'a') {
    const u = cur().a || '';
    $('lu').value = u;
    $('le').textContent = '';
    $('tb').querySelector('[data-a=unlink]').hidden = !u;
    $('lu').focus();
  }
  if (v === 'note') $('f-n').focus();
  if (!v) caret();
  posTb();
}
function posTb() {
  const e = $('tb'),
    n = E && node(E.sel);
  if (!e || e.hidden || !n) return;
  const r = n.getBoundingClientRect(),
    W = e.offsetWidth,
    H = e.offsetHeight,
    v = visualViewport,
    R = innerWidth - (E.lst && innerWidth > 900 ? 360 : 0) - 16,
    d = document.querySelector('.dock').getBoundingClientRect(),
    PT = innerWidth <= 900 && !$('panel').hidden ? $('panel').getBoundingClientRect().top : 1e9,
    V = Math.min(PT, v ? v.offsetTop + v.height : innerHeight);
  let x = r.right + 16,
    y,
    fit = x + W <= R;
  if (!fit) x = Math.max(8, Math.min(R - W, r.right - W));
  const hit = x < d.right && x + W > d.left && d.height,
    B = Math.min(V, hit ? d.top : V) - 8;
  if (fit) y = Math.max(8, Math.min(r.top - 8, B - H));
  else {
    y = r.bottom + 16;
    if (y + H > B) y = r.top - 16 - H;
    if (y < 8) y = Math.max(8, B - H);
  }
  e.style.left = x + 'px';
  e.style.top = y + 'px';
  e.style.visibility = r.bottom < 0 || r.top > innerHeight ? 'hidden' : '';
}
// 選取範圍：記住文字位置，按工具列時才知道要改哪幾個字
const box = () => node(E.sel)?.querySelector(':scope>span');
function span() {
  const e = box(),
    s = getSelection();
  if (!e || !s.rangeCount) return null;
  const g = s.getRangeAt(0);
  if (!e.contains(g.startContainer) || !e.contains(g.endContainer)) return null;
  const q = g.cloneRange();
  q.selectNodeContents(e);
  q.setEnd(g.startContainer, g.startOffset);
  const a = q.toString().length;
  return [a, a + g.toString().length];
}
function range([a, b]) {
  const e = box(),
    g = document.createRange(),
    w = document.createTreeWalker(e, 4);
  g.selectNodeContents(e);
  g.collapse(false);
  let n = 0,
    on = 0;
  for (let x; (x = w.nextNode()); n += x.length) {
    if (!on && a <= n + x.length) {
      g.setStart(x, a - n);
      on = 1;
    }
    if (on && b <= n + x.length) {
      g.setEnd(x, b - n);
      break;
    }
  }
  return g;
}
function caret(q = E.rng) {
  const e = box();
  if (!e?.isContentEditable) return;
  e.focus({ preventScroll: true });
  if (q) {
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(range(q));
  }
}
// 焦點在工具列的欄位時，瀏覽器不顯示選取範圍，改由這裡標出來
function glow() {
  if (!window.Highlight || !CSS.highlights) return;
  const q = E?.rng;
  CSS.highlights.delete('pick');
  if (q && q[0] < q[1] && live() && document.activeElement?.closest('#tb') && box())
    CSS.highlights.set('pick', new Highlight(range(q)));
}
document.addEventListener('selectionchange', () => {
  if (!live() || !document.activeElement?.closest('.m')) return;
  const q = span();
  if (q) {
    E.rng = q;
    fmt();
  }
});
document.addEventListener('focusin', () => E && !E.ro && glow());
// 目前選取的字（沒有選取時是游標所在的字）的格式
function cur() {
  const m = E.M.get(E.sel),
    q = E.rng || [0, 0],
    p = q[0] < q[1] ? q[0] + 1 : Math.max(1, q[0]);
  let n = 0;
  for (const x of runs(m)) {
    n += x.t.length;
    if (p <= n) return attrs(x);
  }
  return {};
}
// 有選取文字就只改那幾個字，沒有選取就改整段；對齊一定是整段
const BK = { b: 'fw', fs: 'fs', c: 'c', bg: 'bg' };
function apply(k, v, tag) {
  const id = E.sel,
    m = E.M.get(id),
    L = m.after.length;
  let [a, b] = E.rng || [0, 0],
    l = runs(m);
  b = Math.min(b, L);
  if (k === 'a' && a >= b) {
    let n = 0;
    const p = Math.max(1, a);
    for (const x of l) {
      if (p > n && p <= n + x.t.length && x.a) {
        a = n;
        b = n + x.t.length;
      }
      n += x.t.length;
    }
    if (a >= b) {
      a = 0;
      b = L;
    }
  }
  const st = { ...m.style },
    all = k !== 'a' && (a >= b || (a === 0 && b === L && k !== 'bg'));
  if (all) {
    l = l.map((x) => {
      const { [k]: _, ...y } = x;
      return y;
    });
    st[BK[k]] = k === 'b' ? (v ? 700 : 400) : v;
    if (k === 'c') st.cu = 1; // 使用者自己選的顏色
  } else {
    let n = 0;
    l = l.flatMap((x) => {
      const s = n,
        e = (n += x.t.length),
        i = Math.max(a, s),
        j = Math.min(b, e);
      if (i >= j) return [x];
      const y = { ...x, t: x.t.slice(i - s, j - s), [k]: v };
      if (v == null) delete y[k];
      return [{ ...x, t: x.t.slice(0, i - s) }, y, { ...x, t: x.t.slice(j - s) }];
    });
  }
  l = joinR(l);
  if (l.some((x) => Object.keys(x).length > 1)) st.rt = l;
  else delete st.rt;
  if (!tag) E.last = '';
  change(id, { style: st }, tag);
  const on = document.activeElement === box(),
    q = E.rng;
  paint(id);
  if (on && q) caret(q);
  glow();
}
function fmt() {
  const f = $('fmt'),
    m = live();
  if (!m || $('tb').hidden) return;
  $('tb').querySelector('.bt u').hidden = !m.note;
  if ($('f-n') !== document.activeElement) $('f-n').value = m.note || '';
  if (!f) return;
  const s = m.style,
    x = cur(),
    set = (k, v) => {
      const i = f.querySelector(`input[data-s=${k}]`);
      if (i && i !== document.activeElement) i.value = v;
    },
    on = (k, v) => f.querySelector(`[data-q=${k}]`)?.setAttribute('aria-pressed', !!v);
  set('fs', +x.fs || +s.fs || 16);
  set('lh', +s.lh || 1.5);
  for (const [k, d] of [
    ['c', ink(s)],
    ['bg', col(s.bg, '#ffffff')],
  ]) {
    set(k, col(x[k], d));
    const i = f.querySelector(`input[data-s=${k}]`);
    if (i) i.previousElementSibling.style.background = i.value;
  }
  on('b', x.b == null ? s.fw >= 600 : x.b);
  on('a', href(x.a));
  on('cut', s.del);
  f.querySelectorAll('[data-q=al]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === (s.al || 'left')));
}
// 讀回框裡的文字和每一段的格式
function readR(e) {
  const o = [],
    go = (n, a) => {
      for (const c of n.childNodes)
        if (c.nodeType === 3) o.push({ t: c.data, ...a });
        else if (c.tagName === 'BR') o.push({ t: '\n', ...a });
        else {
          let q = a;
          try {
            if (c.dataset?.r) q = JSON.parse(c.dataset.r);
          } catch (x) {}
          go(c, q);
        }
    };
  go(e, {});
  const l = joinR(o),
    z = l.at(-1);
  if (z?.t.endsWith('\n')) {
    z.t = z.t.slice(0, -1);
    if (!z.t) l.pop();
  }
  return l;
}
// act：直接點框才是 true，會出現編輯工具（客戶看到說明欄）；從清單點只移到那個位置
function pick(k, go, act = true) {
  if (k && E.mode === 'orig') {
    E.mode = 'after';
    draw();
  }
  const o = E.sel;
  if (o !== k) E.rng = null;
  E.sel = k;
  E.act = !!k && act;
  E.last = '';
  if (o) node(o)?.classList.remove('sel');
  const n = node(k);
  n?.classList.add('sel');
  dock();
  panel();
  if (go && n) {
    const sm = innerWidth <= 900;
    if (sm && !E.one && !$('zo').hidden) zoom(true);
    const e = document.querySelector('.scroll'),
      r = n.getBoundingClientRect();
    if (E.one) e.scrollLeft += r.left - Math.max(36, (e.clientWidth - r.width) / 2);
    scrollTo({ top: scrollY + r.top - innerHeight * (sm ? 0.12 : 0.3) });
  }
}
