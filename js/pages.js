// ── 路由 ──
let me = null,
  E = null,
  gen = 0;
async function route() {
  const g = ++gen;
  langInit(/^#?\/?p\//.test(loc.hash.replace(/^#\//, '')));
  if (E) {
    clearInterval(E.poll);
    await flush().catch(() => {});
    E = null;
  }
  document.documentElement.className = '';
  document.title = tt('線上校稿系統');
  if ($('dlg').open) $('dlg').close();
  if ($('tour').open) $('tour').close();
  const [, v, a, b] = (loc.hash || '#/').split('/');
  if (g !== gen) return;
  if (v === 'p') return openPreview(a, g);
  if (v === 'setup') return viewSetup();
  if (v === 'login' || !S) return viewLogin();
  try {
    me = me || (await rpc('me'));
  } catch (e) {
    if (g !== gen) return;
    if (!S) return viewLogin(e.message);
    R.innerHTML = `<div class="card"><h1>${tt('連線失敗')}</h1><p>${h(e.message)}</p><button class="btn main" id="re">${tt('再試一次')}</button></div>`;
    $('re').onclick = route;
    return;
  }
  if (g !== gen) return;
  if (!me) {
    putS(null);
    return viewLogin(tt('這個帳號已停用，請聯絡管理員。'));
  }
  try {
    if (v === 'e') await openEditor(a, b, g);
    else if (v === 'members' && me.role === 'admin') await viewMembers(g);
    else await viewProjects(g);
  } catch (e) {
    if (g !== gen) return;
    if (!(e instanceof Err)) console.error(e);
    R.innerHTML = `<div class="card"><h1>${tt('打不開這一頁')}</h1><p>${h(e.message)}</p><button class="btn main" id="re">${tt('回校稿列表')}</button></div>`;
    $('re').onclick = () => {
      loc.hash = '#/';
      route();
    };
  }
}
addEventListener('hashchange', route);

// 客戶預覽的中英文切換：只換介面文字，使用者輸入的內容不翻譯
const langB = () => {
  const n = lang === 'en' ? '切換成中文' : 'Switch to English';
  return `<button type="button" data-lang title="${n}" aria-label="${n}">${lang === 'en' ? '中文' : 'EN'}</button>`;
};
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-lang]')) return;
  langPick = lang === 'en' ? 'zh' : 'en';
  try {
    localStorage.setItem('proof-view-lang', langPick);
  } catch (x) {}
  if (!E) return route();
  setLang(langPick, 1);
  const s = () => document.querySelector('.scroll'),
    x = s()?.scrollLeft,
    y = scrollY,
    q = $('panel').scrollTop;
  shell();
  if (s()) s().scrollLeft = x;
  scrollTo(0, y);
  $('panel').scrollTop = q;
});
function viewLogin(msg) {
  R.innerHTML = `<form class="card" id="f"><h1>${tt('線上校稿系統')}</h1><p class="mut">${tt('請用管理員給你的帳號登入')}</p><label for="em">${tt('帳號')}</label><input id="em" type="email" autocomplete="username" required><label for="pa">${tt('密碼')}</label><input id="pa" type="password" autocomplete="current-password" required><p class="warn" id="er" role="alert">${h(msg || '')}</p><button class="btn main">${tt('登入')}</button></form>`;
  $('f').onsubmit = (e) => {
    e.preventDefault();
    const er = $('er');
    er.textContent = '';
    run(
      e.submitter,
      async () => {
        let d;
        try {
          d = await req('/auth/v1/token?grant_type=password', js({ email: $('em').value.trim(), password: $('pa').value }), 1);
        } catch (x) {
          throw x.status === 400
            ? new Err(tt('帳號或密碼不正確。'))
            : x.status === 429
              ? new Err(tt('嘗試太多次，請稍後再試。'))
              : x;
        }
        putS(d);
        me = null;
        if (/^#?\/?(login|setup)?$/.test(loc.hash.replace('#/', ''))) loc.swap('#/');
        await route();
      },
      er,
    );
  };
  window.DEMO?.login();
}
function viewSetup() {
  R.innerHTML = `<form class="card" id="f"><h1>${tt('建立管理員帳號')}</h1><p class="mut">${tt('只有第一次使用需要。之後由管理員在系統裡新增其他使用者。')}</p><label for="co">${tt('設定碼')}</label><input id="co" autocomplete="off" required><label for="nm">${tt('姓名')}</label><input id="nm" maxlength="60" autocomplete="name" required><label for="em">${tt('帳號')}</label><input id="em" type="email" autocomplete="username" required><label for="pa">${tt('密碼（至少 10 個字元）')}</label><input id="pa" type="password" minlength="10" autocomplete="new-password" required><p class="warn" id="er" role="alert"></p><button class="btn main">${tt('建立帳號')}</button></form>`;
  $('f').onsubmit = (e) => {
    e.preventDefault();
    $('er').textContent = '';
    run(
      e.submitter,
      async () => {
        const c = { email: $('em').value.trim(), password: $('pa').value };
        await fn({ action: 'setup', code: $('co').value, name: $('nm').value, ...c });
        putS(await req('/auth/v1/token?grant_type=password', js(c), 1));
        me = null;
        loc.hash = '#/';
      },
      $('er'),
    );
  };
}
const topBar = () => `<div class="top"><b>${tt('線上校稿系統')}</b><button class="btn" id="to">${tt('登出')}</button></div>`; // 成員頁目前沒有按鈕，網址加 #/members 才會開
function wireTop() {
  $('to').onclick = async () => {
    try {
      await req('/auth/v1/logout?scope=local', { method: 'POST' });
    } catch (e) {}
    putS(null);
    me = null;
    loc.hash = '#/login';
    route();
  };
}
const wipe = async (id) => {
  const f = await rpc('project_files', { p_id: id });
  for (let i = 0; i < f.length; i += 500)
    await req('/storage/v1/object/shots', { ...js({ prefixes: f.slice(i, i + 500) }), method: 'DELETE' });
  await rpc('delete_project', { p_id: id });
};
async function viewProjects(g) {
  const l = await rpc('list_projects');
  if (g !== gen) return;
  R.innerHTML =
    topBar() +
    `<div class="wrap"><div class="bar"><h1>${tt('校稿列表')}</h1><button class="btn main" id="np1">${tt('新增校稿')}</button></div>${l.length ? `<div class="grid">${l.map((p) => `<div class="pc"><button class="pj" data-id="${p.id}"><b>${h(p.name)}</b><small class="mut">${tt`${p.marks} 個標註`}<br>${p.mine ? tt`${when(p.updated_at)} 更新` : tt`${h(p.owner_name || '')} 的校稿，${when(p.updated_at)} 更新`}</small>${p.shared ? `<span class="tag">${tt('預覽連結開放中')}</span>` : ''}</button>${p.mine ? `<button class="btn ico" data-del="${p.id}" title="${tt('刪除校稿')}" aria-label="${tt('刪除校稿')} ${h(p.name)}">${ic('trash')}</button>` : ''}</div>`).join('')}</div>` : `<div class="empty"><h2>${tt('還沒有校稿')}</h2><p class="mut">${tt('新增一個校稿，再上傳要校稿的網頁截圖。')}</p></div>`}</div>`;
  wireTop();
  R.querySelectorAll('.pj').forEach((b) => (b.onclick = () => (loc.hash = '#/e/' + b.dataset.id)));
  R.querySelectorAll('[data-del]').forEach(
    (b) =>
      (b.onclick = () => {
        const p = l.find((x) => x.id === b.dataset.del);
        dlg(
          `<h2>${tt`刪除「${h(p.name)}」？`}</h2><p class="mut" style="margin-top:8px">${tt`截圖和 ${p.marks} 個標註都會刪除，不能復原。`}${p.shared ? tt('客戶的預覽連結也會打不開。') : ''}</p><p class="warn" id="de"></p><div class="acts"><button class="btn" data-x>${tt('取消')}</button><button class="btn red" id="dy">${tt('刪除校稿')}</button></div>`,
          () =>
            ($('dy').onclick = (e) =>
              run(
                e.target,
                async () => {
                  await wipe(p.id);
                  $('dlg').close();
                  await viewProjects(gen);
                  say(tt('校稿已刪除。'));
                },
                $('de'),
              )),
        );
      }),
  );
  $('np1').onclick = () =>
    dlg(
      `<form id="df"><h2>${tt('新增校稿')}</h2><label for="nn">${tt('校稿名稱')}</label><input id="nn" maxlength="120" required><p class="warn" id="de"></p><div class="acts"><button type="button" class="btn" data-x>${tt('取消')}</button><button class="btn main">${tt('建立')}</button></div></form>`,
      () =>
        ($('df').onsubmit = (e) => {
          e.preventDefault();
          run(
            e.submitter,
            async () => {
              const i = await rpc('create_project', { p_name: $('nn').value });
              loc.hash = '#/e/' + i;
            },
            $('de'),
          );
        }),
    );
  tourList(l.length);
}
async function viewMembers(g) {
  const l = await rpc('directory');
  if (g !== gen) return;
  R.innerHTML =
    topBar() +
    `<div class="wrap"><div class="bar"><button class="btn" id="bk">${tt('回校稿列表')}</button><h1>${tt('成員')}</h1><button class="btn main" id="ad">${tt('新增成員')}</button></div>${l.map((m) => `<div class="row ${m.active ? '' : 'off'}" data-id="${m.id}"><div><b>${h(m.name)}</b><br><small class="mut">${h(m.email)}${m.active ? '' : tt('，已停用')}</small></div>${m.id === me.id ? `<small class="mut">${tt('你（管理員）')}</small>` : `<select aria-label="${tt`${h(m.name)} 的角色`}"><option value="member">${tt('成員#角色')}</option><option value="admin" ${m.role === 'admin' ? 'selected' : ''}>${tt('管理員')}</option></select><button class="btn" data-a="pw">${tt('重設密碼')}</button><button class="btn ${m.active ? 'red' : ''}" data-a="on">${m.active ? tt('停用') : tt('重新啟用')}</button>`}</div>`).join('')}<p class="mut sm" style="margin-top:16px">${tt('成員只看得到自己建立的校稿，以及別人加他進去的校稿。管理員多了管理帳號的權限，但看不到沒有加入的校稿。')}</p></div>`;
  wireTop();
  $('bk').onclick = () => (loc.hash = '#/');
  const show = (n, e, p) =>
    dlg(
      `<h2>${tt`${h(n)} 的登入資料`}</h2><p class="warn" style="margin-top:8px">${tt('密碼只會顯示這一次，請現在複製給對方。')}</p><p class="src" id="cr" style="margin-top:16px">${tt`網址：${h(loc.base)}
帳號：${h(e)}
密碼：${h(p)}`}</p><div class="acts"><button class="btn" id="cp">${tt('複製')}</button><button class="btn main" data-x>${tt('完成')}</button></div>`,
      () => ($('cp').onclick = () => copy($('cr').textContent, $('cp'))),
    );
  $('ad').onclick = () =>
    dlg(
      `<form id="df"><h2>${tt('新增成員')}</h2><label for="nn">${tt('姓名')}</label><input id="nn" maxlength="60" required><label for="ne">${tt('帳號（請填 Email，系統不會寄信）')}</label><input id="ne" type="email" required><p class="warn" id="de"></p><div class="acts"><button type="button" class="btn" data-x>${tt('取消')}</button><button class="btn main">${tt('建立帳號')}</button></div></form>`,
      () =>
        ($('df').onsubmit = (e) => {
          e.preventDefault();
          run(
            e.submitter,
            async () => {
              const p = pw(),
                n = $('nn').value,
                m = $('ne').value.trim();
              await fn({ action: 'add_member', name: n, email: m, password: p }, 0);
              await viewMembers(gen);
              show(n, m, p);
            },
            $('de'),
          );
        }),
    );
  R.querySelectorAll('.row').forEach((r) => {
    const m = l.find((x) => x.id === r.dataset.id),
      up = (role, on) =>
        rpc('update_member', { p_id: m.id, p_name: m.name, p_role: role, p_active: on }).then(() => viewMembers(gen));
    const s = r.querySelector('select');
    if (!s) return;
    s.onchange = () => run(s, () => up(s.value, m.active));
    r.querySelector('[data-a=on]').onclick = (e) =>
      m.active ? sure(e.target, () => run(e.target, () => up(m.role, false))) : run(e.target, () => up(m.role, true));
    r.querySelector('[data-a=pw]').onclick = (e) =>
      sure(e.target, () =>
        run(e.target, async () => {
          const p = pw();
          await fn({ action: 'reset_password', id: m.id, password: p }, 0);
          show(m.name, m.email, p);
        }),
      );
  });
}
const copy = (t, b) =>
  navigator.clipboard.writeText(t).then(
    () => {
      const o = b.textContent;
      b.textContent = tt('已複製');
      setTimeout(() => (b.textContent = o), 2000);
    },
    () => say(tt('無法自動複製，請手動選取文字。'), 1),
  );
