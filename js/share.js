function shareDlg(keep) {
  const s = E.share,
    l = s && loc.base + '#/p/' + s.token,
    old = s?.pw || '',
    v = keep ?? old;
  const again = async (k) => {
    const d = await rpc('get_project', { p_id: E.id });
    E.share = d.share;
    shareDlg(k);
  };
  dlg(
    `<div class="dh"><h2>${tt('預覽連結')}</h2><button class="btn ico" data-x title="${tt('關閉')}" aria-label="${tt('關閉')}">${ic('x')}</button></div><p class="mut">${tt`客戶不用登入，只能看，不能改。${s ? '' : tt('連結顯示的是產生當下的內容，之後的修改要按「更新預覽」才會給客戶看到。')}`}</p>
 ${drafts(1).length ? `<p class="warn" style="margin-top:8px">${tt`還有 ${drafts(1).length} 個 AI 草稿沒確認，不會出現在預覽裡。`}</p>` : ''}${s ? `<div class="link"><input id="lk" readonly value="${h(l)}" aria-label="${tt('預覽連結')}"><button class="btn" id="cp">${tt('複製')}</button><button class="btn main" id="ov">${tt('開啟')}</button></div>${window.DEMO ? `<p class="warn" style="margin-top:8px">${tt('這是流程確認版，連結不能傳給別人。請按「開啟」看客戶會看到的畫面。')}</p>` : ''}<div class="box sb"><div>${s.active ? tt('目前開放中。') : `<span class="warn">${tt('目前已關閉，客戶打不開。')}</span>`}${s.stale ? `<br><span class="warn">${tt('有新的修改，客戶還看不到。')}</span>` : ''}<br><small class="mut">${tt`客戶看到的是 ${when(s.published_at)} 的內容`}</small></div><button class="btn" id="tg">${s.active ? tt('關閉連結') : tt('重新開放')}</button></div>${s.stale ? `<button class="btn main" id="rf" style="margin-top:12px;width:100%">${tt('更新預覽')}</button>` : ''}` : ''}
 <label for="sp">${tt('密碼（可不設）')}</label><div class="pw"><input id="sp" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="60" value="${h(v)}"><button type="button" class="btn ico" id="ey"></button></div><div class="pb"><button type="button" class="btn" id="gp">${tt('產生隨機密碼')}</button><button type="button" class="btn" id="pc">${tt('複製密碼')}</button></div><p class="warn" id="de" role="status" style="margin-top:12px"></p>
 <div class="acts">${s ? `<button class="btn" id="ss">${tt('儲存設定')}</button>` : `<button class="btn main" id="mk" ${E.pages.length ? '' : 'disabled'}>${tt('產生預覽連結')}</button>`}</div>`,
    () => {
      const er = $('de'),
        sp = $('sp'),
        val = () => sp.value.trim(),
        dty = () => val() !== old;
      let hid = !!old && v === old;
      const set = (on, w) => rpc('set_share', { p_id: E.id, p_active: on, p_password: w }),
        see = () => {
          const b = $('ey'),
            n = hid ? tt('顯示密碼') : tt('隱藏密碼');
          sp.classList.toggle('hid', hid);
          b.innerHTML = ic(hid ? 'eye' : 'eyeoff');
          b.title = n;
          b.setAttribute('aria-label', n);
          b.hidden = $('pc').disabled = !val();
          er.textContent = s && dty() ? tt('密碼有修改，按「儲存設定」才會生效。') : '';
        };
      see();
      sp.oninput = () => {
        if (!val()) hid = false;
        see();
      };
      $('ey').onclick = () => {
        hid = !hid;
        see();
      };
      $('gp').onclick = () => {
        sp.value = pw();
        hid = false;
        see();
      };
      $('pc').onclick = () => copy(val(), $('pc'));
      if (!s) {
        $('mk').onclick = (e) =>
          run(
            e.target,
            async () => {
              const w = val();
              await flush();
              await rpc('publish', { p_id: E.id });
              await set(true, w);
              await again();
            },
            er,
          );
        return;
      }
      const k = () => (dty() ? val() : undefined);
      $('cp').onclick = () => copy(l, $('cp'));
      $('ov').onclick = () => (loc.view ? loc.view(l) : open(l, '_blank', 'noopener'));
      if ($('rf'))
        $('rf').onclick = (e) =>
          run(
            e.target,
            async () => {
              await flush();
              await rpc('publish', { p_id: E.id });
              await again(k());
              say(tt('預覽已更新，連結不變。'));
            },
            er,
          );
      $('tg').onclick = (e) =>
        run(
          e.target,
          async () => {
            await set(!s.active, null);
            await again(k());
          },
          er,
        );
      $('ss').onclick = (e) =>
        run(
          e.target,
          async () => {
            await set(s.active, val());
            await again();
            say(tt('設定已儲存。'));
          },
          er,
        );
    },
  );
}
