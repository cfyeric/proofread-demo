// ── 讀出截圖上的文字：在瀏覽器裡辨識，不把截圖傳給別人。AI 靠這些段落比對文案和定位 ──
// 用 PaddleOCR（PP-OCRv6 small），在背景執行，畫面才不會卡住；檔案在 ocr/，由 ocr-src/ 產生
let ocrOn = false,
  ocrP = null,
  ocrGz = null; // ocrGz：下載過的檔案留著，再上傳截圖時不用重新下載
const ocrFiles = async (p) => {
  const n = ['worker', 'ort', 'det', 'rec', 'dict'],
    unzip = (b) => new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
    d = window.DEMO?.ocr?.(n);
  if (d) return Promise.all(d.map(unzip));
  let g = 0;
  ocrGz ??= Promise.all(
    n.map(async (f) => {
      const r = await fetch(window.DEMO ? `ocr/${f}.txt` : new URL(`ocr/${f}.bin`, loc.base));
      if (!r.ok) throw new Error('ocr ' + f);
      const R = r.body.getReader(),
        c = [];
      for (let x; !(x = await R.read()).done; ) {
        c.push(x.value);
        g += x.value.length * (window.DEMO ? 0.75 : 1);
        p.dl = Math.min(99, Math.round(g / 338248));
        tellO(p);
      }
      const b = new Blob(c);
      return window.DEMO ? DEMO.b64(await b.text()) : b;
    }),
  );
  try {
    return await Promise.all((await ocrGz).map(unzip));
  } catch (e) {
    ocrGz = null;
    throw e;
  }
};
const tellO = (p) => {
  if (E?.pid === p.id && $('ocs')) $('ocs').textContent = ocs(p);
};
// 電腦有兩段以上時開兩個背景程式一起讀，手機只開一個，避免記憶體不夠
async function ocrStart(p, two) {
  clearTimeout(ocrT);
  ocrP ??= ocrFiles(p).then((F) => ({ F, W: [], u: URL.createObjectURL(new Blob([F[0]], { type: 'text/javascript' })) }));
  const P = await ocrP;
  p.dl = null;
  tellO(p);
  const add = async () => {
    const w = new Worker(P.u),
      q = new Map();
    let i = 0;
    const die = (e) => {
      for (const [, no] of q.values()) no(new Error(e));
      q.clear();
    };
    w.onmessage = ({ data: d }) => {
      const [ok, no] = q.get(d.id) || [];
      q.delete(d.id);
      d.e ? no?.(new Error(d.e)) : ok?.(d.r);
    };
    w.onerror = (e) => {
      e.preventDefault?.();
      die(e.message || 'worker');
    };
    const ask = (m, t) =>
      new Promise((ok, no) => {
        m.id = ++i;
        q.set(m.id, [ok, no]);
        w.postMessage(m, t);
      });
    P.W.push({ w, ask });
    const [, wasm, det, rec, dict] = P.F;
    await ask({ init: 1, wasm, det, rec, dict });
  };
  const n = (two && navigator.hardwareConcurrency >= 4 && matchMedia('(pointer:fine)').matches ? 2 : 1) - P.W.length;
  await Promise.all(Array.from({ length: Math.max(0, n) }, add));
  return P.W;
}
// 讀完就關掉，把記憶體還給瀏覽器；框選補讀時多留一分鐘，連續框選不用重新啟動
let ocrT;
const ocrStop = () => {
  clearTimeout(ocrT);
  const p = ocrP;
  ocrP = null;
  p?.then(
    (P) => {
      P.W.forEach((x) => x.w.terminate());
      URL.revokeObjectURL(P.u);
    },
    () => {},
  );
};
const CJ = '\\u3000-\\u303f\\u3400-\\u9fff\\uf900-\\ufaff\\uff00-\\uffef‧',
  tidy = (s) =>
    s
      .replace(new RegExp(`(?<=[${CJ}])\\s+(?=[${CJ},:;!?()])|(?<=[,:;!?(])\\s+(?=[${CJ}])`, 'g'), '')
      .replace(
        new RegExp(`(?<=[${CJ}])[,:;!?]|[,:;!?](?=[${CJ}])`, 'g'),
        (c) => ({ ',': '，', ':': '：', ';': '；', '!': '！', '?': '？' })[c],
      )
      .trim();
// 把同一段的好幾行合在一起
function paras(L) {
  L.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
  const G = [];
  for (const l of L) {
    const H = l.y1 - l.y0,
      g = G.findLast((g) => {
        const e = g.at(-1),
          h = e.y1 - e.y0;
        return (
          Math.abs(g.x - l.x0) < H * 1.3 &&
          H / h > 0.65 &&
          H / h < 1.55 &&
          l.y0 - e.y1 < Math.min(H, h) * 0.95 &&
          l.y0 > e.y0 + h * 0.5
        );
      });
    if (g) {
      g.push(l);
      g.x = Math.min(g.x, l.x0);
    } else {
      const n = [l];
      n.x = l.x0;
      G.push(n);
    }
  }
  return G;
}
const lineT = (g) => g.map((l) => l.t).reduce((a, t) => a + (/[A-Za-z0-9,.]$/.test(a) && /^[A-Za-z0-9]/.test(t) ? ' ' : '') + t),
  okL = (o) => o.c >= 50 && o.y1 - o.y0 >= 6 && /[\p{L}\p{N}]/u.test(o.t);
async function readText(p) {
  const im = new Image();
  im.crossOrigin = 'anonymous';
  im.src = signed.get(p.path).u;
  await im.decode();
  const step = 1400,
    pad = 140,
    L = [],
    Q = [];
  for (let y = 0; y < p.h; y += step) Q.push(y);
  p.all = Q.length;
  p.done = 0;
  const W = await ocrStart(p, Q.length > 1);
  await Promise.all(
    W.map(async ({ ask }) => {
      while (Q.length) {
        const y = Q.shift(),
          a = Math.max(0, y - pad),
          b = Math.min(p.h, y + step + pad),
          c = document.createElement('canvas');
        c.width = p.w;
        c.height = b - a;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.fillStyle = '#fff';
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(im, 0, a, p.w, b - a, 0, 0, p.w, b - a);
        const img = g.getImageData(0, 0, c.width, c.height);
        for (const s of await ask({ img }, [img.data.buffer])) {
          const o = { x0: s.x0, x1: s.x1, y0: s.y0 + a, y1: s.y1 + a, t: tidy(s.t), c: s.c },
            m = (o.y0 + o.y1) / 2;
          if (m >= y && m < y + step && o.c >= 50 && o.y1 - o.y0 >= 6 && (o.t.match(/[\p{L}\p{N}]/gu) || []).length >= 2)
            L.push(o);
        }
        p.done++;
        tellO(p);
      }
    }),
  );
  const G = paras(L);
  const blocks = G.map((g, i) => {
    const x = Math.max(0, Math.min(...g.map((l) => l.x0)) - 3),
      y = Math.max(0, g[0].y0 - 4),
      b = {
        x: Math.round(x),
        y: Math.round(y),
        w: Math.round(Math.min(p.w, Math.max(...g.map((l) => l.x1)) + 4) - x),
        h: Math.round(Math.min(p.h, g.at(-1).y1 + 4) - y),
      },
      { box, ...s } = look(b, im);
    const text = lineT(g);
    return {
      n: i + 1,
      ...(box || b),
      text,
      ...(Math.min(...g.map((l) => l.c)) < 80 ? { low: 1 } : {}),
      style: { fs: 16, lh: 1.5, fw: 400, al: 'left', ...s },
    };
  });
  await rpc('set_blocks', { p_id: p.id, p_blocks: blocks });
  return blocks;
}
// 只框到段落的一部分時，單獨讀框裡的文字
async function readBox(p, b) {
  while (ocrOn) await new Promise((r) => setTimeout(r, 300));
  ocrOn = true;
  try {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.src = signed.get(p.path).u;
    await im.decode();
    const M = 24,
      c = document.createElement('canvas');
    c.width = Math.round(b.w) + M * 2;
    c.height = Math.round(b.h) + M * 2;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, b.x, b.y, 1, 1, 0, 0, c.width, c.height);
    g.drawImage(im, b.x, b.y, b.w, b.h, M, M, b.w, b.h);
    const img = g.getImageData(0, 0, c.width, c.height),
      [{ ask }] = await ocrStart(p);
    return paras((await ask({ img }, [img.data.buffer])).map((s) => ({ ...s, t: tidy(s.t) })).filter(okL))
      .map(lineT)
      .join('\n');
  } finally {
    ocrOn = false;
    clearTimeout(ocrT);
    ocrT = setTimeout(() => ocrOn || ocrStop(), matchMedia('(pointer:fine)').matches ? 60000 : 0);
    readAll();
  }
}
// 帶入截圖上的原文。已經打了字就只記原文，不蓋掉
function fill(k, x, T = E) {
  const m = T.M.get(k);
  if (!x || !m || m.gone || m.before || E !== T) return;
  m.before = x;
  const now = !m.after && !m.style.del;
  if (now) m.after = x;
  queue(k);
  if (!now || m.page_id !== E.pid) return;
  const n = node(k),
    on = n?.contains(document.activeElement);
  paint(k);
  if (E.lst) panel();
  if (on) {
    E.rng = [x.length, x.length];
    caret();
  }
}
async function fetchT(k) {
  const T = E,
    m = T.M.get(k),
    p = T.pages.find((x) => x.id === m.page_id);
  if (!p || p.fail) return;
  if (p.blocks == null) return say(tt('還在讀取截圖上的文字，讀完會自動帶入。'));
  try {
    const x = await readBox(p, m);
    if (E === T && !m.gone) {
      if (x) fill(k, x, T);
      else if (!m.after) say(tt('框裡沒有讀到文字，請直接輸入。'));
    }
  } catch (e) {
    console.error('ocr', e);
    if (E === T) say(tt('框裡的文字讀取失敗，請直接輸入。'), 1);
  }
}
// 文字還沒讀完就先框選的標註，讀完後補上原文
function late(g) {
  for (const m of marks(g))
    if (m.kind === 'text' && !m.before && m.state !== 'draft') {
      const x = under(m, g);
      x ? fill(m.id, x) : m.after || m.style.del || fetchT(m.id);
    }
}
const B = new Map(),
  tried = new Set();
async function readAll() {
  if (ocrOn || !E || E.ro) return;
  ocrOn = true;
  try {
    for (let p; E && !E.ro && (p = E.pages.find((p) => p.path && p.blocks == null && !tried.has(p.id))); ) {
      tried.add(p.id);
      const T = E;
      p.reading = 1;
      try {
        const b = await readText(p);
        B.set(p.id, b);
        p.blocks = b.length;
        const q = T.pages.find((x) => x.id === p.id);
        if (q) q.blocks = b.length;
        if (E === T && $('ocs')) $('ocs').textContent = ocs(p);
        if (E === T) late(p.id);
      } catch (e) {
        console.error('ocr', e);
        p.fail = 1;
        const q = T.pages.find((x) => x.id === p.id);
        if (q) q.fail = 1;
        if (E === T && $('ocs')) $('ocs').textContent = ocs(p);
        if (E === T && q)
          say(
            NOAI
              ? tt`「${p.name}」的文字讀取失敗，框選後請自己輸入文字。`
              : tt`「${p.name}」的文字讀取失敗，AI 暫時不能標註這張。手動標註不受影響。`,
            1,
          );
      } finally {
        p.reading = 0;
      }
    }
  } finally {
    ocrOn = false;
    ocrStop();
  }
}
const ocs = (p) =>
  p.blocks != null
    ? NOAI
      ? tt`已讀出 ${p.blocks} 段文字`
      : tt`已讀出 ${p.blocks} 段文字，AI 可以比對`
    : p.fail
      ? tt('讀取失敗')
      : p.dl
        ? tt`正在下載辨識程式 ${p.dl}%（第一次會比較久）`
        : tt`正在讀取文字${p.all ? tt`（${p.done}/${p.all}）` : ''}，請先不要關閉這一頁`;
const loadB = async (p) => {
  if (p && p.blocks != null && !B.has(p.id)) {
    B.set(p.id, []);
    try {
      B.set(p.id, (await rpc('get_blocks', { p_id: p.id })) || []);
    } catch (e) {
      B.delete(p.id);
    }
  }
};
const under = (b, g = E.pid) =>
  (B.get(g) || [])
    .filter((k) => {
      const w = Math.min(b.x + b.w, k.x + k.w) - Math.max(b.x, k.x),
        H = Math.min(b.y + b.h, k.y + k.h) - Math.max(b.y, k.y);
      return w > 0 && H > 0 && w * H > k.w * k.h * 0.7;
    })
    .map((k) => k.text)
    .join('\n');
