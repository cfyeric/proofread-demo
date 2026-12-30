// 網址路由；靜態版放在 Claude 上時不能用 #/ 網址，改由 DEMO 提供
const loc = window.DEMO?.loc?.(() => route()) || {
  get hash() {
    return location.hash;
  },
  set hash(v) {
    location.hash = v;
  },
  swap(v) {
    history.replaceState(0, '', v);
  },
  base: location.href.split('#')[0],
};
const $ = (i) => document.getElementById(i),
  h = (x) => String(x ?? '').replace(/[&<>"']/g, (m) => '&#' + m.charCodeAt(0) + ';'),
  R = $('root');
const I = {
    note: '<path d="M5 5h14v10H11l-4 4v-4H5z"/>',
    trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',
    cut: '<path d="M4 12h16M16.5 8.5C16 6.500 14.300 5.500 12 5.500c-2.500 0-4.500 1.200-4.500 3.200 0 1.600 1.200 2.600 3 3.300M7.200 15.500c.5 2 2.300 3 4.800 3 2.600 0 4.700-1.200 4.700-3.300 0-1.100-.5-2-1.400-2.700"/>',
    minus: '<path d="M5 12h14"/>',
    bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" stroke-width="2.4"/>',
    color: '<path d="m5.5 18 6.5-15 6.5 15M8 13h8" stroke-width="2"/>',
    fill: '<path d="m9 3 9 9-6.3 6.3a1.5 1.5 0 0 1-2.1 0L4 12.7a1.5 1.5 0 0 1 0-2.1L10.3 4.3M3.8 12H18"/><path d="M20.5 15s1.5 1.9 1.5 3a1.5 1.5 0 0 1-3 0c0-1.1 1.5-3 1.5-3z" fill="currentColor" stroke="none"/>',
    all: '<path d="M4 6h16M4 10.7h10M4 15.3h16M4 20h10"/>',
    alc: '<path d="M4 6h16M7 10.7h10M4 15.3h16M7 20h10"/>',
    alr: '<path d="M4 6h16M10 10.7h10M4 15.3h16M10 20h10"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    text: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
    img: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 17 5-5 4 4 2-2 5 4M15.5 9.5h.1"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.1M4 12h.1M4 18h.1"/>',
    link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.4 9.3a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.2-2.6 3.8M12 17h.1"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    zoom: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 20 20"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff:
      '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/><path d="m4 4 16 16"/>',
  },
  ic = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
let sayT;
function say(t, bad, btn) {
  clearTimeout(sayT);
  const e = $('say');
  e.textContent = t;
  e.className = bad ? 'bad' : '';
  if (btn) {
    const b = document.createElement('button');
    b.textContent = btn[0];
    b.onclick = () => {
      say('');
      btn[1]();
    };
    e.append(b);
  }
  if (t) sayT = setTimeout(() => say(''), btn ? 25000 : 7000);
}

// ── 連線 ──
let S = null;
const SK = 'proof-session',
  LS = window.DEMO ? sessionStorage : localStorage,
  abs = (u) => (u.startsWith('blob:') ? u : CFG.url + '/storage/v1' + u);
const readS = () => {
  try {
    S = JSON.parse(LS.getItem(SK));
  } catch (e) {
    S = null;
  }
};
readS();
const putS = (d) => {
  S = d ? { a: d.access_token, r: d.refresh_token, x: Date.now() + d.expires_in * 1000 } : null;
  try {
    S ? LS.setItem(SK, JSON.stringify(S)) : LS.removeItem(SK);
  } catch (e) {}
};
class Err extends Error {}
async function req(path, o = {}, anon) {
  const hd = { apikey: CFG.key, ...o.headers };
  if (!anon) {
    await fresh();
    hd.Authorization = 'Bearer ' + S.a;
  }
  let r;
  try {
    r = await (window.DEMO?.fetch || fetch)(CFG.url + path, { ...o, headers: hd });
  } catch (e) {
    throw new Err(tt('連不上伺服器，請檢查網路後再試一次。'));
  }
  const t = await r.text();
  let d = null;
  try {
    d = t ? JSON.parse(t) : null;
  } catch (e) {}
  if (!r.ok) {
    if (r.status === 401 && !anon) {
      putS(null);
      loc.hash = '#/login';
      throw new Err(tt('登入已過期，請重新登入。'));
    }
    const e = new Err(
      d?.code === '42501' || d?.message === 'no_access'
        ? tt('你沒有這個項目的權限，或它已經被刪除。')
        : tt('沒有完成，請稍後再試一次。'),
    );
    e.d = d;
    e.status = r.status;
    throw e;
  }
  return d;
}
const js = (b) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
const lock = (f) => (navigator.locks ? navigator.locks.request('proof-auth', f) : f());
async function fresh() {
  if (!S) throw ((loc.hash = '#/login'), new Err(tt('請先登入。')));
  if (S.x - Date.now() > 60000) return;
  await lock(async () => {
    readS();
    if (!S) throw new Err(tt('請先登入。'));
    if (S.x - Date.now() > 60000) return;
    let d;
    try {
      d = await req('/auth/v1/token?grant_type=refresh_token', js({ refresh_token: S.r }), 1);
    } catch (e) {
      if (e.status >= 400 && e.status < 500) {
        putS(null);
        loc.hash = '#/login';
        throw new Err(tt('登入已過期，請重新登入。'));
      }
      throw e;
    }
    putS(d);
  });
}
const rpc = (n, a = {}) => req('/rest/v1/rpc/' + n, js(a));
const EM = () => ({
  code: tt('設定碼不正確，或管理員已經建立過了。'),
  exists: tt('這個帳號已經有人使用。'),
  weak: tt('密碼太簡單，請至少用 10 個字元。'),
  input: tt('請檢查姓名和帳號是否填對，帳號要用 Email 格式。'),
  no_access: tt('只有管理員可以做這件事。'),
  closed: tt('這個預覽連結已關閉或不存在，請向提供連結的人確認。'),
  locked: tt('密碼錯誤次數太多，請 15 分鐘後再試。'),
  wrong: tt('密碼不正確，請再試一次。'),
});
async function fn(b, anon = 1) {
  let d;
  try {
    d = await req('/functions/v1/api', js(b), anon);
  } catch (e) {
    if (e.d?.error) throw new Err(EM()[e.d.error] || tt('沒有完成，請稍後再試一次。'));
    throw e;
  }
  return d;
}
const signed = new Map();
async function sign(paths) {
  const need = [...new Set(paths)].filter((p) => p && !(signed.get(p)?.x > Date.now()));
  if (need.length) {
    const d = await req('/storage/v1/object/sign/shots', js({ expiresIn: 43200, paths: need }));
    for (const x of d) if (x.signedURL) signed.set(x.path, { u: abs(x.signedURL), x: Date.now() + 39600000 });
  }
}
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
async function upload(pid, f) {
  if (!EXT[f.type]) throw new Err(tt`「${f.name}」不是 PNG、JPG 或 WebP 圖片。`);
  if (f.size > 20971520) throw new Err(tt`「${f.name}」超過 20 MB，請先縮小或分段截圖。`);
  const u = URL.createObjectURL(f),
    im = new Image();
  im.src = u;
  try {
    await im.decode();
  } catch (e) {
    throw new Err(tt`「${f.name}」打不開，檔案可能損壞或尺寸太大。`);
  } finally {
    setTimeout(() => URL.revokeObjectURL(u), 0);
  }
  const path = pid + '/' + crypto.randomUUID() + '.' + EXT[f.type];
  await req('/storage/v1/object/shots/' + path, {
    method: 'POST',
    headers: { 'Content-Type': f.type, 'cache-control': 'max-age=31536000' },
    body: f,
  });
  return { path, w: im.naturalWidth, h: im.naturalHeight };
}
const pickFile = () =>
  new Promise((ok) => {
    const f = $('file');
    f.value = '';
    f.onchange = () => ok([...f.files]);
    f.oncancel = () => ok([]);
    f.click();
  });
// 一個動作執行時鎖住按鈕，失敗就顯示原因
async function run(b, f, err) {
  if (b) b.disabled = true;
  try {
    return await f();
  } catch (e) {
    if (!(e instanceof Err)) console.error(e);
    const t = e instanceof Err ? e.message : tt('發生錯誤，請重新整理後再試。');
    err ? (err.textContent = t) : say(t, 1);
  } finally {
    if (b) b.disabled = false;
  }
}
const sure = (b, f) => {
  if (b.classList.contains('sure')) return f();
  const t = b.textContent;
  b.classList.add('sure');
  b.textContent = tt('再按一次確認');
  setTimeout(() => {
    b.classList.remove('sure');
    b.textContent = t;
  }, 4000);
};
const when = (t) =>
  new Date(t).toLocaleString(lang === 'en' ? 'en-GB' : 'zh-TW', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
const dlg = (html, wire) => {
  const d = $('dlg');
  d.innerHTML = html;
  d.onclick = (e) => {
    if (e.target.closest('[data-x]')) d.close();
  };
  wire?.(d);
  if (!d.open) d.showModal();
};
const pw = () => {
  const c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789',
    a = crypto.getRandomValues(new Uint32Array(14));
  return [...a].map((n) => c[n % c.length]).join('');
};
