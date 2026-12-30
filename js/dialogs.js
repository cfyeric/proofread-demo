// 一則校稿只有一頁，在哪個分頁上傳就放進哪個分頁。（資料庫保留多頁的欄位，之後要做再用）
async function addShot(files, b, orig = E.mode === 'orig') {
  files = files || (await pickFile());
  const f = files[0];
  if (!f) return;
  if (files.length > 1) return say(tt('一次只能上傳一張截圖。'), 1);
  if (orig ? page()?.orig : page()?.path)
    return say(
      orig
        ? tt('已經有原文版截圖了。要換一張，請到「設定」按「更換原文版」。')
        : tt('已經有測試站截圖了。要換一張，請先到「設定」移除。'),
      1,
    );
  await run(b, async () => {
    const T = E;
    say(tt('上傳中…'));
    const u = await upload(T.id, f),
      a = { p_path: u.path, p_w: u.w, p_h: u.h };
    let p = T.pages[0];
    if (!p && (p = (await rpc('get_project', { p_id: T.id })).pages[0])) T.pages = [p]; /* 其他人可能剛上傳了另一種 */
    if (p) await rpc(orig ? 'set_orig' : 'set_shot', { p_id: p.id, ...a });
    else {
      const name = f.name.replace(/\.\w+$/, '') || tt('截圖');
      p = { id: await rpc('add_page', { p_project: T.id, p_name: name, ...a, p_orig: orig }), name };
      T.pages = [p];
    }
    p = T.pages[0];
    if (orig) p.orig = u;
    else Object.assign(p, { path: u.path, w: u.w, h: u.h });
    await sign([p.path, p.orig?.path]);
    if (E !== T) return;
    T.pid = p.id;
    T.sel = null;
    if (orig) T.mode = 'orig';
    else if (T.mode === 'orig') T.mode = 'after';
    draw();
    readAll();
    say(orig ? tt('原文版已上傳。') : tt('截圖已上傳。按「插入修改」，選文字或圖片，再到截圖上框出要改的地方。'));
  });
}
// 移除測試站：標註一起刪。原文版還在的話搬到新的一頁，正在讀舊截圖的文字才不會寫進來
async function dropShot(p) {
  const T = E,
    o = p.orig;
  await flush();
  const id = o && (await rpc('add_page', { p_project: T.id, p_name: p.name, p_path: o.path, p_w: o.w, p_h: o.h, p_orig: true }));
  await rpc('delete_page', { p_id: p.id });
  T.pages = id ? [{ id, name: p.name, orig: o }] : [];
  T.pid = id || undefined;
  T.sel = null;
  T.hist = [];
  for (const [k, m] of T.M) if (m.page_id === p.id) T.M.delete(k);
}
function pageDlg() {
  const p = page(),
    own = E.project.mine,
    row = (n, b) => `<label>${n}</label><div class="acts" style="justify-content:flex-start;margin-top:0">${b}</div>`;
  dlg(
    `<form id="sf"><h2>${tt('設定')}</h2><label for="jn">${tt('校稿名稱')}</label><input id="jn" maxlength="120" value="${h(E.project.name)}">${p?.path ? `<p class="mut sm" style="margin-top:8px">${NOAI ? tt('文字辨識：') : tt('AI 標註：')}<span id="ocs">${h(ocs(p))}</span></p>` : ''}${p?.orig ? row(tt('原文版截圖'), `<button type="button" class="btn" id="og">${tt('更換原文版')}</button><button type="button" class="btn red" id="ox">${tt('移除原文版')}</button>`) : ''}${p?.path ? row(tt('測試站截圖'), `<button type="button" class="btn red" id="pd">${tt('移除測試站截圖和標註')}</button>`) : ''}<div class="acts">${own ? `<button type="button" class="btn red" id="jd" style="margin-right:auto">${tt('刪除校稿')}</button>` : ''}<button type="button" class="btn" data-x>${tt('關閉')}</button><button class="btn main" id="js">${tt('儲存')}</button></div></form>`,
    () => {
      if ($('og'))
        $('og').onclick = () =>
          pickFile().then(([f]) => {
            if (f) {
              $('dlg').close();
              setOrig(null, f);
            }
          });
      if ($('ox'))
        $('ox').onclick = (e) =>
          sure(e.target, () =>
            run(e.target, async () => {
              if (p.path) await rpc('set_orig', { p_id: p.id, p_path: null, p_w: null, p_h: null });
              else {
                await rpc('delete_page', { p_id: p.id });
                E.pages = [];
                E.pid = undefined;
              }
              p.orig = null;
              $('dlg').close();
              if (p.path && E.mode === 'orig') E.mode = 'before';
              draw();
              say(tt('原文版已移除。'));
            }),
          );
      if ($('pd'))
        $('pd').onclick = (e) =>
          sure(e.target, () =>
            run(e.target, async () => {
              await dropShot(p);
              $('dlg').close();
              draw();
              say(tt('測試站截圖和標註已移除。'));
            }),
          );
      $('sf').onsubmit = (e) => {
        e.preventDefault();
        const jn = $('jn').value.trim();
        if (!jn) return say(tt('名稱不能空白。'), 1);
        run($('js'), async () => {
          if (jn !== E.project.name) {
            await rpc('rename_project', { p_id: E.id, p_name: jn });
            E.project.name = jn;
            document.title = jn + tt('｜線上校稿系統');
          }
          $('dlg').close();
          draw(1);
          say(tt('設定已儲存。'));
        });
      };
      if (own)
        $('jd').onclick = (e) =>
          sure(e.target, () =>
            run(e.target, async () => {
              clearInterval(E.poll);
              await wipe(E.id);
              dirty.clear();
              loc.hash = '#/';
            }),
          );
    },
  );
}
