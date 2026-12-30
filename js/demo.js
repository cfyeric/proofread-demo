// 流程確認用的靜態版：把伺服器換成瀏覽器裡的 IndexedDB。只供試用，沒有真正的帳號安全。
window.DEMO = (() => {
  const DB = 'proof-demo-1',
    now = () => new Date().toISOString(),
    id = () => crypto.randomUUID(),
    h = (x) => String(x ?? '').replace(/[&<>"']/g, (m) => '&#' + m.charCodeAt(0) + ';');
  let dbp;
  const open = () =>
    (dbp ??= new Promise((ok, no) => {
      const q = indexedDB.open(DB, 1);
      q.onupgradeneeded = () => {
        q.result.createObjectStore('kv');
        q.result.createObjectStore('files');
      };
      q.onsuccess = () => {
        q.result.onversionchange = () => {
          q.result.close();
          dbp = null;
        };
        ok(q.result);
      };
      q.onerror = () => no(q.error);
    }));
  const seed = () => {
    const m = (i, name, email, role) => ({ id: i, name, email, role, active: true, pw: 'demo', created_at: now() });
    return {
      members: [
        m('00000000-0000-4000-8000-00000000000a', '管理員', 'admin@demo.local', 'admin'),
        m('00000000-0000-4000-8000-00000000000b', '其他使用者', 'member@demo.local', 'member'),
      ],
      projects: [],
      pm: [],
      pages: [],
      marks: [],
      shares: [],
    };
  };
  // 每次動作都在同一筆交易裡讀寫，兩個視窗同時操作也不會互蓋
  let mem = null;
  const mf = new Map(),
    fall = (p, g) =>
      mem
        ? g()
        : p().catch((e) => {
            if (
              e instanceof X ||
              (dbp && !(e?.name === 'SecurityError' || e?.name === 'InvalidStateError' || e?.name === 'UnknownError'))
            )
              throw e;
            mem = seed();
            return g();
          });
  const tx = (f) =>
      fall(
        () => tx0(f),
        () => f(mem),
      ),
    tx0 = (f) =>
      open().then(
        (d) =>
          new Promise((ok, no) => {
            const t = d.transaction('kv', 'readwrite'),
              s = t.objectStore('kv'),
              g = s.get('db');
            let r, er;
            g.onsuccess = () => {
              const D = g.result || seed();
              for (const m of D.members)
                m.name =
                  {
                    '同事（試用）': '其他使用者',
                    '其他使用者（試用）': '其他使用者',
                    '管理員（試用）': '管理員',
                    Admin: '管理員',
                    'Other user': '其他使用者',
                  }[m.name] || m.name;
              try {
                r = f(D);
                s.put(D, 'db');
              } catch (e) {
                er = e;
                t.abort();
              }
            };
            t.oncomplete = () => ok(r);
            t.onabort = t.onerror = () => no(er || t.error);
          }),
      );
  const file = (mode, f) =>
      fall(
        () => file0(mode, f),
        () =>
          f({
            get: (k) => ({ result: mf.get(k) }),
            put: (v, k) => {
              mf.set(k, v);
            },
            delete: (k) => {
              mf.delete(k);
            },
          })?.result,
      ),
    file0 = (mode, f) =>
      open().then(
        (d) =>
          new Promise((ok, no) => {
            const t = d.transaction('files', mode),
              g = f(t.objectStore('files'));
            t.oncomplete = () => ok(g?.result);
            t.onerror = t.onabort = () => no(t.error);
          }),
      );
  class X extends Error {
    constructor(s, d) {
      super();
      this.s = s;
      this.d = d;
    }
  }
  const deny = () => {
      throw new X(403, { code: '42501' });
    },
    need = (c) => c || deny();
  const urls = new Map(),
    blob = async (p) => {
      if (!urls.has(p)) {
        const b = await file('readonly', (s) => s.get(p));
        if (!b) return null;
        urls.set(p, URL.createObjectURL(b));
      }
      return urls.get(p);
    };
  const live = (s) => s.active;
  function rpc(D, u, n, a) {
    const me = D.members.find((m) => m.id === u && m.active),
      P = (i) => D.projects.find((p) => p.id === i),
      own = (i) => me && P(i)?.owner === u,
      can = (i) => own(i) || (me && P(i) && D.pm.some((x) => x.p === i && x.m === u)),
      G = (i) => D.pages.find((p) => p.id === i),
      name = (i) => nm(D.members.find((m) => m.id === i)),
      touch = (i) => (P(i).updated_at = now()),
      of = (i) => D.marks.filter((k) => k.page_id === i && !k.gone && k.kind !== 'sub'),
      seq = (i) => Math.max(0, ...D.marks.filter((k) => k.page_id === i).map((k) => k.seq)) + 1,
      bump = (k) => {
        k.rev++;
        k.updated_by = u;
        k.updated_at = now();
      },
      pp = (i) => {
        const g = G(i);
        need(g && can(g.project_id));
        return g;
      };
    const nm = (m) => m && (['管理員', '其他使用者'].includes(m.name) ? tt(m.name) : m.name);
    const pub = (m) => ({ id: m.id, name: nm(m), email: m.email, role: m.role, active: m.active });
    return (
      {
        me: () => (me ? pub(me) : null),
        directory: () => {
          need(me);
          return D.members.filter((m) => m.active || me.role === 'admin').map(pub);
        },
        update_member: () => {
          need(me?.role === 'admin' && a.p_id !== u);
          Object.assign(
            D.members.find((m) => m.id === a.p_id),
            { name: a.p_name, role: a.p_role, active: a.p_active },
          );
        },
        list_projects: () => {
          need(me);
          return D.projects
            .filter((p) => can(p.id))
            .sort((x, y) => y.updated_at.localeCompare(x.updated_at))
            .map((p) => {
              const g = D.pages.filter((x) => x.project_id === p.id && !x.parent),
                s = D.shares.find((x) => x.project_id === p.id);
              return {
                id: p.id,
                name: p.name,
                updated_at: p.updated_at,
                mine: p.owner === u,
                owner_name: name(p.owner),
                pages: g.length,
                marks: g.reduce((n, x) => n + of(x.id).length, 0),
                shared: !!s && live(s),
              };
            });
        },
        create_project: () => {
          need(me);
          const p = { id: id(), name: a.p_name.trim(), owner: u, created_at: now(), updated_at: now() };
          D.projects.push(p);
          return p.id;
        },
        rename_project: () => {
          need(can(a.p_id));
          P(a.p_id).name = a.p_name.trim();
          touch(a.p_id);
        },
        project_files: () => {
          need(own(a.p_id));
          return D.pages
            .filter((g) => g.project_id === a.p_id)
            .flatMap((g) => [g.path, g.orig?.path, ...D.marks.filter((k) => k.page_id === g.id).map((k) => k.img_path)])
            .filter(Boolean);
        },
        delete_project: () => {
          need(own(a.p_id));
          const g = new Set(D.pages.filter((x) => x.project_id === a.p_id).map((x) => x.id));
          D.marks = D.marks.filter((k) => !g.has(k.page_id));
          D.pages = D.pages.filter((x) => !g.has(x.id));
          D.projects = D.projects.filter((p) => p.id !== a.p_id);
          D.pm = D.pm.filter((x) => x.p !== a.p_id);
          D.shares = D.shares.filter((s) => s.project_id !== a.p_id);
        },
        get_project: () => {
          need(can(a.p_id));
          const p = P(a.p_id),
            g = D.pages.filter((x) => x.project_id === p.id && !x.parent),
            s = D.shares.find((x) => x.project_id === p.id);
          return {
            project: { id: p.id, name: p.name, mine: p.owner === u, owner: p.owner },
            members: D.pm.filter((x) => x.p === p.id).map((x) => x.m),
            pages: g.map((x) => ({
              id: x.id,
              name: x.name,
              path: x.path,
              w: x.w,
              h: x.h,
              orig: x.orig || null,
              blocks: x.blocks ? x.blocks.length : null,
            })),
            marks: g.flatMap((x) => of(x.id)).map((k) => ({ ...k, by: name(k.updated_by) })),
            share: s
              ? {
                  token: s.token,
                  locked: !!s.pw,
                  pw: s.pw,
                  active: s.active,
                  published_at: s.published_at,
                  stale: s.published_at < p.updated_at,
                }
              : null,
          };
        },
        set_project_members: () => {
          need(own(a.p_id));
          D.pm = D.pm.filter((x) => x.p !== a.p_id).concat(a.p_ids.map((m) => ({ p: a.p_id, m })));
        },
        add_page: () => {
          need(can(a.p_project));
          const g = { id: id(), project_id: a.p_project, name: a.p_name, path: null, w: null, h: null, orig: null, blocks: null };
          if (a.p_orig) g.orig = { path: a.p_path, w: a.p_w, h: a.p_h };
          else Object.assign(g, { path: a.p_path, w: a.p_w, h: a.p_h });
          D.pages.push(g);
          touch(a.p_project);
          return g.id;
        },
        rename_page: () => {
          const g = pp(a.p_id);
          g.name = a.p_name.trim();
          touch(g.project_id);
        },
        set_shot: () => {
          const g = pp(a.p_id);
          need(!g.path);
          Object.assign(g, { path: a.p_path, w: a.p_w, h: a.p_h });
          touch(g.project_id);
        },
        set_orig: () => {
          const g = pp(a.p_id);
          g.orig = a.p_path ? { path: a.p_path, w: a.p_w, h: a.p_h } : null;
          touch(g.project_id);
        },
        delete_page: () => {
          const g = pp(a.p_id);
          D.pages = D.pages.filter((x) => x !== g);
          D.marks = D.marks.filter((k) => k.page_id !== g.id);
          touch(g.project_id);
        },
        set_blocks: () => {
          pp(a.p_id).blocks = a.p_blocks;
        },
        get_blocks: () => pp(a.p_id).blocks,
        save_mark: () => {
          const o = D.marks.find((k) => k.id === a.p.id),
            g = pp(o ? o.page_id : a.p.page_id);
          if (a.p_rev === 0 && !o) {
            const k = { source: 'human', state: 'ok', gone: false, ...a.p, seq: seq(g.id), rev: 0 };
            bump(k);
            D.marks.push(k);
            touch(g.project_id);
            return { mark: k };
          }
          if (!o || o.rev !== a.p_rev) return { conflict: true, mark: o && { ...o, by: name(o.updated_by) } };
          const { x, y, w, h, before, after, note, style, img_path, state, gone } = a.p;
          Object.assign(o, { x, y, w, h, before, after, note, style, img_path, state: state || o.state, gone: !!gone });
          bump(o);
          touch(g.project_id);
          return { mark: o };
        },
        accept_drafts: () => {
          const g = pp(a.p_page);
          let c = 0;
          for (const k of of(g.id))
            if (k.state === 'draft' && a.p_ids[k.id] === k.rev) {
              k.state = 'ok';
              bump(k);
              c++;
            }
          if (c) touch(g.project_id);
          return c;
        },
        ai_add_marks: () => {
          const g = pp(a.p_page),
            o = [];
          for (const i of a.p_items) {
            const b = g.blocks?.find((b) => b.n === i.block),
              l = of(g.id).filter((k) => k.block === i.block),
              ok = l.find((k) => k.state === 'ok'),
              d = l[0];
            if (!b || ok) {
              o.push({ block: i.block, result: b ? 'already_confirmed' : 'not_found' });
              continue;
            }
            const f = { before: i.before || b.text, after: i.after || '', note: i.note || '' };
            if (d) {
              Object.assign(d, f);
              bump(d);
            } else {
              const k = {
                id: id(),
                page_id: g.id,
                kind: 'text',
                x: b.x,
                y: b.y,
                w: b.w,
                h: b.h,
                ...f,
                style: b.style,
                img_path: null,
                source: 'ai',
                state: 'draft',
                block: i.block,
                gone: false,
                seq: seq(g.id),
                rev: 0,
              };
              bump(k);
              D.marks.push(k);
            }
            o.push({ block: i.block, result: d ? 'updated' : 'added' });
          }
          touch(g.project_id);
          return o;
        },
        publish: () => {
          need(can(a.p_id));
          const p = P(a.p_id),
            snap = structuredClone({
              name: p.name,
              pages: D.pages
                .filter((g) => g.project_id === p.id && !g.parent)
                .map(({ blocks, project_id, ...g }) => ({ ...g, marks: of(g.id).filter((k) => k.state === 'ok') })),
            });
          let s = D.shares.find((s) => s.project_id === p.id);
          const t = id().replace(/-/g, '');
          if (!s) D.shares.push((s = { project_id: p.id, token: t, pw: null, active: true }));
          if (a.p_new_link) s.token = t;
          s.snap = snap;
          s.published_at = now();
        },
        set_share: () => {
          need(can(a.p_id));
          const s = D.shares.find((s) => s.project_id === a.p_id);
          if (s) Object.assign(s, { active: a.p_active }, a.p_password == null ? {} : { pw: a.p_password || null });
        },
      }[n] || deny
    )();
  }
  async function handle(path, o) {
    const u = new URL(path, 'http://x'),
      P = u.pathname,
      uid = (o.headers?.Authorization || '').replace('Bearer ', ''),
      J = () => JSON.parse(o.body || '{}');
    if (P === '/auth/v1/token') {
      const b = J();
      if (b.refresh_token) return { access_token: b.refresh_token, refresh_token: b.refresh_token, expires_in: 36000 };
      const m = await tx((D) => D.members.find((m) => m.email === b.email?.toLowerCase() && m.pw === b.password));
      if (!m) throw new X(400, {});
      return { access_token: m.id, refresh_token: m.id, expires_in: 36000 };
    }
    if (P === '/auth/v1/logout') return null;
    if (P === '/auth/v1/user') {
      await tx((D) => {
        D.members.find((m) => m.id === uid).pw = J().password;
      });
      return {};
    }
    if (P.startsWith('/rest/v1/rpc/')) return tx((D) => rpc(D, uid, P.split('/').pop(), J()));
    if (P === '/storage/v1/object/sign/shots')
      return Promise.all(J().paths.map(async (p) => ({ path: p, signedURL: await blob(p) })));
    if (P === '/storage/v1/object/shots') {
      for (const p of J().prefixes) await file('readwrite', (s) => s.delete(p));
      return [];
    }
    if (P.startsWith('/storage/v1/object/shots/')) {
      await file('readwrite', (s) => s.put(o.body, P.slice(25)));
      return {};
    }
    if (P === '/functions/v1/api') {
      const b = J();
      if (b.action === 'preview') {
        const s = await tx((D) => D.shares.find((s) => s.token === b.token));
        if (!s || !s.active) return { error: 'closed' };
        if (s.pw && !b.password) return { error: 'password' };
        if (s.pw && s.pw !== b.password) return { error: 'wrong' };
        s.snap.pages = s.snap.pages
          .filter((g) => !g.parent)
          .map((g) => ({ ...g, marks: g.marks.filter((k) => k.kind !== 'sub') }));
        const r = {};
        for (const p of new Set(s.snap.pages.flatMap((g) => [g.path, g.orig?.path, ...g.marks.map((k) => k.img_path)])))
          if (p) {
            const v = await blob(p);
            if (v) r[p] = v;
          }
        return { ...s.snap, published_at: s.published_at, urls: r };
      }
      return tx((D) => {
        if (D.members.find((m) => m.id === uid)?.role !== 'admin') throw new X(403, { error: 'no_access' });
        if (b.action === 'reset_password') {
          D.members.find((m) => m.id === b.id).pw = b.password;
          return { ok: true };
        }
        if (b.action === 'add_member') {
          const e = b.email.toLowerCase();
          if (D.members.some((m) => m.email === e)) throw new X(400, { error: 'exists' });
          D.members.push({
            id: id(),
            name: b.name.trim(),
            email: e,
            role: 'member',
            active: true,
            pw: b.password,
            created_at: now(),
          });
          return { ok: true };
        }
        throw new X(403, { error: 'code' });
      });
    }
    throw new X(404, {});
  }
  // 模擬 AI：只用字面相似度把文案對到段落，讓你看流程；正式版由 Claude 或 ChatGPT 比對
  const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''),
    gram = (s) => {
      const m = new Map();
      for (let i = 0; i < s.length - 1; i++) {
        const g = s.slice(i, i + 2);
        m.set(g, (m.get(g) || 0) + 1);
      }
      return m;
    },
    sim = (a, b) => {
      const A = gram(a),
        B = gram(b);
      let c = 0,
        n = 0;
      for (const [k, v] of A) {
        n += v;
        c += Math.min(v, B.get(k) || 0);
      }
      for (const v of B.values()) n += v;
      return n ? (2 * c) / n : 0;
    };
  const el = (i) => document.getElementById(i);
  const web = location.protocol !== 'file:',
    AI = false; // 改成 true 會恢復「模擬 AI」按鈕和說明
  return {
    web,
    ai: AI,
    lang() {
      const b = el('leave');
      if (b) b.textContent = tt('離開客戶畫面');
    },
    loc: (route) => {
      if (!web) return null;
      let cur = '#/',
        back = '#/';
      const go = (v) => {
        cur = v;
        let b = el('leave');
        if (v.startsWith('#/p/')) {
          if (!b) {
            b = document.createElement('button');
            b.id = 'leave';
            b.className = 'btn';
            b.textContent = tt('離開客戶畫面');
            b.style.cssText = 'position:fixed;z-index:20;top:12px;left:12px;box-shadow:0 4px 16px #0003';
            b.onclick = () => (L.hash = back);
            document.body.append(b);
          }
        } else b?.remove();
      };
      const L = {
        get hash() {
          return cur;
        },
        set hash(v) {
          if (v === cur) return;
          go(v);
          setTimeout(route);
        },
        swap: go,
        get base() {
          return tt('流程確認版');
        },
        view(l) {
          back = cur;
          L.hash = l.slice(l.indexOf('#'));
        },
      };
      return L;
    },
    fetch: async (p, o) => {
      try {
        const r = await handle(p, o);
        return new Response(r == null ? null : JSON.stringify(r), { status: r == null ? 204 : 200 });
      } catch (e) {
        if (!(e instanceof X)) {
          console.error(e);
          return new Response(JSON.stringify({ message: String(e) }), { status: 500 });
        }
        return new Response(JSON.stringify(e.d), { status: e.s });
      }
    },
    // 單一檔案版把辨識程式包在網頁裡；分開放的版本沒有這些標籤，改從 ocr/*.txt 下載（內容是 base64，因為流程確認版放的地方不收 .bin）
    b64(s) {
      s = atob(s.trim());
      const u = new Uint8Array(s.length);
      for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i);
      return new Blob([u]);
    },
    ocr: (n) => el('ocr-worker') && n.map((f) => DEMO.b64(el('ocr-' + f).textContent)),
    login() {
      const f = el('f');
      f.querySelector('p').textContent = tt('流程確認版，直接按「登入」就是管理員。資料只存在這個瀏覽器。');
      // 帳號密碼都空白就用管理員；有填就照填的登入，才能測試其他使用者
      el('em').required = el('pa').required = false;
      f.querySelector(':scope > .btn.main').onclick = () => {
        if (!el('em').value && !el('pa').value) {
          el('em').value = 'admin@demo.local';
          el('pa').value = 'demo';
        }
      };
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'btn red';
      c.style.marginTop = '8px';
      c.textContent = tt('清除全部試用資料');
      c.onclick = async () => {
        if (!c.classList.contains('sure')) {
          c.classList.add('sure');
          c.textContent = tt('再按一次，全部刪除');
          return;
        }
        try {
          for (const k of Object.keys(localStorage)) if (k.startsWith('proof-tour-')) localStorage.removeItem(k);
        } catch (e) {}
        try {
          (await open()).close();
          dbp = null;
          const q = indexedDB.deleteDatabase(DB);
          q.onsuccess = () => location.reload();
        } catch (e) {
          location.reload();
        }
      };
      f.append(c);
    },
    shell(E, U) {
      if (E.ro || !AI) return;
      const b = document.createElement('button');
      b.id = 'sai';
      b.textContent = tt('模擬 AI');
      b.title = tt('用模擬的比對示範 AI 標註流程');
      el('in').after(b);
      b.onclick = () => {
        const p = E.pages.find((x) => x.id === E.pid);
        if (!p) return U.say(tt('請先上傳截圖。'), 1);
        if (p.blocks == null)
          return U.say(
            p.fail ? tt('這張截圖的文字讀取失敗，不能模擬 AI。') : tt('還在讀取截圖上的文字，長截圖約需半分鐘，請稍後再按。'),
            1,
          );
        U.dlg(
          `<h2>${tt('模擬 AI 標註')}</h2><p class="mut" style="margin-top:4px">${tt('貼上修改後的文案，一段一行。這裡只用文字相似度配對，用來確認流程；正式版會由 Claude 或 ChatGPT 判斷。')}</p><label for="dt">${tt('文案')}</label><textarea id="dt" style="min-height:180px;max-height:46vh"></textarea><p class="warn" id="dr" style="margin-top:12px"></p><div class="acts"><button class="btn" data-x>${tt('取消')}</button><button class="btn main" id="dg">${tt('標成草稿')}</button></div>`,
          () => {
            el('dg').onclick = (e) =>
              U.run(
                e.target,
                async () => {
                  await U.flush();
                  const B = await U.rpc('get_blocks', { p_id: p.id }),
                    L = el('dt')
                      .value.split(/\n+/)
                      .map((s) => s.trim())
                      .filter(Boolean);
                  if (!L.length) {
                    el('dr').textContent = tt('請先貼上文案。');
                    return;
                  }
                  const pairs = L.flatMap((t, i) => B.map((b) => ({ t, i, b, s: sim(norm(t), norm(b.text)) })))
                      .filter((x) => x.s >= 0.3)
                      .sort((x, y) => y.s - x.s),
                    ui = new Set(),
                    ub = new Set(),
                    items = [];
                  let same = 0;
                  for (const x of pairs) {
                    if (ui.has(x.i) || ub.has(x.b.n)) continue;
                    ui.add(x.i);
                    ub.add(x.b.n);
                    x.t.replace(/\s/g, '') === x.b.text.replace(/\s|[》〉>›]+$/g, '')
                      ? same++
                      : items.push({ block: x.b.n, after: x.t });
                  }
                  items.sort((x, y) => x.block - y.block);
                  const miss = L.filter((_, i) => !ui.has(i)),
                    r = items.length ? await U.rpc('ai_add_marks', { p_page: p.id, p_items: items }) : [],
                    n = r.filter((x) => x.result !== 'already_confirmed').length;
                  await U.poll();
                  el('dlg').close();
                  if (E.sel || !E.lst) el('ls').click();
                  const msg =
                    tt`標了 ${n} 個草稿，${same} 段和原文相同。` +
                    (r.length > n ? tt`${r.length - n} 段已確認過，沒有更動。` : '');
                  if (miss.length)
                    U.dlg(
                      `<h2>${tt`有 ${miss.length} 段對不到`}</h2><p style="margin-top:8px">${tt`${msg}下面這些請手動標註：`}</p><p class="src" style="margin-top:12px">${miss.map(h).join('\n\n')}</p><div class="acts"><button class="btn main" data-x>${tt('知道了')}</button></div>`,
                    );
                  else U.say(msg);
                },
                el('dr'),
              );
          },
        );
      };
    },
  };
})();
