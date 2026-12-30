// 逐步教學：每個帳號在每個瀏覽器第一次進來時出現一次，看完或略過就不再跳
const TK = (k) => 'proof-tour-' + k + ':' + me.id,
  TS = {},
  seen = (k) => {
    try {
      return TS[TK(k)] || localStorage.getItem(TK(k));
    } catch (e) {
      return TS[TK(k)];
    }
  },
  mark = (k) => {
    TS[TK(k)] = 1;
    try {
      localStorage.setItem(TK(k), 1);
    } catch (e) {}
  };
let place = () => {};
addEventListener('resize', () => place());
function tour(steps, end) {
  const T = $('tour'),
    L = steps.filter((s) => $(s[0])?.offsetWidth);
  if (!L.length || T.open) return;
  let i = 0;
  place = () => {
    if (!T.open) return;
    const r = $(L[i][0]).getBoundingClientRect(),
      [s, c] = T.children,
      g = 4,
      W = innerWidth,
      H = innerHeight;
    s.style.cssText = `left:${r.left - g}px;top:${r.top - g}px;width:${r.width + g * 2}px;height:${r.height + g * 2}px;border-radius:${(parseFloat(getComputedStyle($(L[i][0])).borderRadius) || 0) + g}px`;
    const up = r.top + r.height / 2 > H / 2,
      y = up ? r.top - g - 12 - c.offsetHeight : r.bottom + g + 12;
    c.style.left = Math.max(12, Math.min(W - c.offsetWidth - 12, r.left + r.width / 2 - c.offsetWidth / 2)) + 'px';
    c.style.top = Math.max(12, Math.min(H - c.offsetHeight - 12, y)) + 'px';
  };
  const show = () => {
    const [, n, x, go] = L[i],
      z = i === L.length - 1,
      c = T.lastElementChild;
    c.innerHTML = `<h2 id="tt" tabindex="-1">${n}</h2><p>${x}</p><div class="acts">${L.length > 1 ? `<small>${i + 1} / ${L.length}</small>` : ''}${z && L.length > 1 ? '' : `<button class="btn" data-t="skip">${tt('略過')}</button>`}${i ? `<button class="btn" data-t="prev">${tt('上一步')}</button>` : ''}<button class="btn main" data-t="next">${go || (z ? tt('完成') : tt('下一步'))}</button></div>`;
    place();
    $('tt').focus();
  };
  T.innerHTML = '<i></i><div></div>';
  T.onclick = (e) => {
    const a = e.target.dataset.t;
    if (!a) return;
    if (a === 'prev') {
      i--;
      return show();
    }
    if (a === 'next' && i < L.length - 1) {
      i++;
      return show();
    }
    T.close();
    end(a === 'skip');
  };
  T.oncancel = (e) => {
    e.preventDefault();
    T.close();
    end(true);
  };
  T.showModal();
  show();
}
function tourList(n) {
  if (seen('p') || seen('e')) return;
  tour(
    [
      [
        'np1',
        tt('歡迎使用線上校稿系統'),
        n
          ? tt('點卡片可以打開校稿，也可以按這裡新增一個。打開後，會再介紹工具列。')
          : tt('先新增一個校稿，再上傳要校稿的網頁截圖。打開後，會再介紹工具列。'),
        n ? tt('知道了') : tt('新增校稿'),
      ],
    ],
    (skip) => {
      mark('p');
      if (skip) mark('e');
      else if (!n) $('np1').click();
    },
  );
}
function tourEdit() {
  tour(
    [
      ['up', tt('上傳截圖'), tt('把截圖拖進來，或按這裡選檔案。在「原文版」或「測試站」上傳，就會放進那個分頁。')],
      ['in', tt('插入修改'), tt('選「文字」或「圖片」，再到截圖上拖曳，框住要改的地方。')],
      ['sg', tt('切換對照'), tt('原文版是另外上傳的原文截圖，測試站是目前的樣子，修改後是改完的樣子。')],
      ['ls', tt('修改清單'), tt('依截圖位置由上到下列出所有標註，點一下就會移到那個位置。')],
      ...(window.DEMO?.ai ? [['sai', tt('模擬 AI'), tt('貼上修改後的文案，系統會標出要改的地方，先列成草稿讓你確認。')]] : []),
      ['sh', tt('給客戶看'), tt('產生預覽連結給客戶。客戶不用登入，只能看，不能改。')],
      ['hp', tt('使用說明'), tt('忘記怎麼用時按這裡，也可以重新看一次教學。')],
    ],
    () => mark('e'),
  );
}
// 使用說明：功能有改時，這裡的文字要一起改
function helpDlg() {
  const D = !!window.DEMO,
    st = [
      [
        tt('上傳截圖'),
        tt(
          '先選「原文版」或「測試站」，再把截圖拖進畫面，或按按鈕選檔案。在哪個分頁上傳，就會放進哪個分頁。一個校稿放一頁，兩個分頁各一張。',
        ),
      ],
      [tt('框出要改的地方'), tt('按「插入修改」，選「文字」或「圖片」，再到截圖上拖曳，框住要改的範圍。')],
      [tt('填入修改後的內容'), tt('文字：框好後會自動帶入截圖上的原文，直接在框裡改。圖片：選一張新圖片，會蓋在原圖上。')],
      [tt('檢查'), tt('用「原文版」「測試站」「修改後」切換比對。「修改清單」依截圖位置由上到下排列，點一下就會移到那個位置。')],
      [tt('給客戶看'), tt('按「預覽連結」產生連結。客戶不用登入，只能看，不能改。')],
    ],
    more = [
      [
        tt('原文版和測試站'),
        [
          [tt('測試站'), tt('目前測試站的截圖，要修改的地方標在這張上面。要換一張，先到「設定」移除，標註會一起刪除。')],
          [tt('原文版'), tt('同一頁的原文截圖，只用來對照，不能標註。按「原文版」就能上傳，要更換或移除到「設定」。')],
          [tt('客戶也看得到'), tt('客戶在預覽連結也能切換「原文版」「測試站」「修改後」，一打開是英文，可以切換成中文。')],
        ],
      ],
      [
        tt('調整標註'),
        [
          [tt('移動'), tt('文字拖曳旁邊的黑色編號，圖片直接拖曳。')],
          [tt('改大小'), tt('點選標註後，拉四個角的圓點。')],
          [
            tt('文字格式'),
            tt(
              '點框裡的文字，旁邊會出現編輯工具。先選取幾個字，就只改那幾個字的字級、文字顏色、底色和粗體；沒有選取時改整段。對齊一律改整段。',
            ),
          ],
          [tt('加連結'), tt('選取文字後按連結圖示，貼上網址。客戶在預覽可以點開。')],
          [tt('刪除原文'), tt('按編輯工具的刪除線圖示，原文會顯示成紅色刪除線。')],
          [tt('加說明'), tt('按編輯工具的「說明」可以寫備註。客戶點標註時看得到。')],
          [tt('編號'), tt('編號依截圖位置由上到下排列。新增、移動或刪除標註後，會自動重新編號。')],
          [tt('儲存'), tt('修改會自動儲存，不用另外按按鈕。')],
          [tt('復原'), tt('按 Ctrl + Z（Mac 用 ⌘ + Z）一次退一步，不限步數。離開這個校稿或重新整理後，就不能再復原之前的修改。')],
        ],
      ],
      ...(NOAI
        ? []
        : [
            [
              tt('AI 標註'),
              [
                ...(D
                  ? [
                      [
                        tt('目前是模擬'),
                        tt('按「模擬 AI」，貼上修改後的文案，一段一行。系統用文字相似度找出對應的段落，還沒有接上真正的 AI。'),
                      ],
                    ]
                  : [[tt('怎麼使用'), tt('把修改後的文案交給已連接這個系統的 AI，AI 會比對截圖上的文字並標出差異。')]]),
                [
                  tt('確認草稿'),
                  tt(
                    'AI 標的是草稿，用紅色虛線表示，客戶看不到。在「修改清單」點開草稿，選「採用」或「不採用」，也可以「全部採用」。',
                  ),
                ],
                [tt('換圖片'), tt('AI 只標文字，圖片要自己換。')],
              ],
            ],
          ]),
      [
        tt('預覽連結'),
        [
          [tt('更新內容'), tt('客戶看到的是產生連結當下的內容。之後有修改，要再按「更新預覽」，連結不會變。')],
          [
            tt('密碼'),
            tt('可以不設。可自己填，或按「產生隨機密碼」，再按「儲存設定」。之後按眼睛圖示能看到密碼，按「複製密碼」能複製。'),
          ],
          [tt('停止給客戶看'), tt('按「關閉連結」會暫停，之後可以重新開放，連結不變。')],
          ...(D
            ? [[tt('流程確認版的限制'), tt('資料只存在這個瀏覽器，連結不能傳給別人。請按「開啟」看客戶會看到的畫面。')]]
            : []),
        ],
      ],
      [
        tt('鍵盤快捷鍵'),
        [
          [tt('Ctrl + Z（Mac 用 ⌘ + Z）'), tt('復原')],
          [tt('方向鍵'), tt('移動選取的標註 1 像素，加按 Shift 移動 10 像素')],
          ['Delete', tt('刪除選取的標註')],
          ['Esc', tt('取消框選')],
        ],
      ],
    ];
  dlg(
    `<div class="help"><h2 tabindex="-1" autofocus>${tt('使用說明')}</h2><ol>${st.map((s, i) => `<li><i>${i + 1}</i><b>${s[0]}</b><p>${s[1]}</p></li>`).join('')}</ol>${more.map(([n, l]) => `<details name="help"><summary>${n}</summary><dl>${l.map((x) => `<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('')}</dl></details>`).join('')}<div class="acts"><button class="btn" id="tr">${tt('重新看教學')}</button><button class="btn main" data-x>${tt('關閉')}</button></div></div>`,
    () =>
      ($('tr').onclick = () => {
        $('dlg').close();
        setTool(null);
        E.lst = false;
        pick(null);
        tourEdit();
      }),
  );
}
