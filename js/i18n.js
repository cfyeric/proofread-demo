// 介面文字：程式裡寫中文，用 tt('…') 或 tt`…${值}…` 包起來；英文在 web/en.tsv（中文、Tab、英文），找不到英文時顯示中文
// {0} 是第一個值；{0:mark:marks} 會依數量用單數或複數；# 後面是備註，不會顯示
let lang = 'zh';
const tt = (s, ...v) => {
  const k = typeof s === 'string' ? s : s.map((x, i) => x + (i < v.length ? `{${i}}` : '')).join('');
  return ((lang === 'en' && EN[k]) || k.split('#')[0]).replace(
    /\{(\d)(?::([^:}]*):([^}]*))?\}/g,
    (_, i, a, b) => v[i] + (a ? ' ' + (+v[i] === 1 ? a : b) : ''),
  );
};
// 編輯畫面固定中文。客戶預覽可以切換：沒選過時依瀏覽器語言，不是中文就用英文
let langPick;
const setLang = (l, preview) => {
  lang = l;
  document.documentElement.lang = l === 'en' ? 'en' : 'zh-Hant-TW';
  const b = document.getElementById('lg');
  b.hidden = !preview;
  b.textContent = l === 'en' ? '中文' : 'English';
  window.DEMO?.lang?.();
};
const langInit = (preview) => {
  let l = langPick;
  try {
    l = localStorage.getItem('proof-view-lang') || l;
  } catch (e) {}
  setLang(preview ? l || (/^zh/i.test(navigator.language) ? 'zh' : 'en') : 'zh', preview);
};
