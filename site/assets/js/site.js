/*=============================================================================
  markdown-fixer 官網互動
  語言、主題、頁首捲動狀態、複製、hero 批改動畫、規則格說明。沒有相依。
  =============================================================================*/

(function () {
  'use strict';

  var root = document.documentElement;

  /* ---------- 語言 ---------- */
  /* 中文寫在 HTML 裡；英文放在同一個元素的 data-en（innerHTML）與 data-en-<屬性>。
     第一次切到英文時把中文存起來，切回來時還原。 */

  var ATTRS = ['aria-label', 'content'];
  var zhHtml = new Map();
  var zhAttr = new Map();
  var langListeners = [];

  function currentLang() {
    return root.dataset.lang === 'en' ? 'en' : 'zh';
  }

  function t(zh, en) {
    return currentLang() === 'en' ? en : zh;
  }

  function applyLang(lang) {
    var en = lang === 'en';
    root.dataset.lang = en ? 'en' : 'zh';
    root.lang = en ? 'en' : 'zh-Hant-TW';

    var nodes = document.querySelectorAll('[data-en]');
    for (var i = 0; i < nodes.length; i += 1) {
      var node = nodes[i];
      if (!zhHtml.has(node)) {
        zhHtml.set(node, node.innerHTML);
      }
      node.innerHTML = en ? node.getAttribute('data-en') : zhHtml.get(node);
    }

    for (var a = 0; a < ATTRS.length; a += 1) {
      var attr = ATTRS[a];
      var withAttr = document.querySelectorAll('[data-en-' + attr + ']');
      for (var k = 0; k < withAttr.length; k += 1) {
        var el = withAttr[k];
        var key = attr;
        var saved = zhAttr.get(el) || {};
        if (!(key in saved)) {
          saved[key] = el.getAttribute(attr);
          zhAttr.set(el, saved);
        }
        el.setAttribute(attr, en ? el.getAttribute('data-en-' + attr) : saved[key]);
      }
    }

    for (var l = 0; l < langListeners.length; l += 1) {
      langListeners[l]();
    }
    root.classList.remove('i18n-pending');
  }

  function onLangChange(fn) {
    langListeners.push(fn);
  }

  var langToggle = document.querySelector('[data-lang-toggle]');
  if (langToggle) {
    langToggle.addEventListener('click', function () {
      var next = currentLang() === 'en' ? 'zh' : 'en';
      applyLang(next);
      try {
        window.localStorage.setItem('mdx-lang', next);
      } catch (error) {
        /* 儲存被封鎖時只套用本次瀏覽。 */
      }
    });
  }

  /* ---------- 主題 ---------- */

  var toggle = document.querySelector('[data-theme-toggle]');
  var systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  var THEME_COLOR = {
    light: '#f6f8f3',
    dark: '#17251e'
  };

  function readStoredTheme() {
    try {
      var value = window.localStorage.getItem('mdx-theme');
      return value === 'light' || value === 'dark' ? value : null;
    } catch (error) {
      return null;
    }
  }

  function themeLabel() {
    if (!toggle) {
      return;
    }
    var dark = root.dataset.theme === 'dark';
    toggle.setAttribute('aria-label', dark
      ? t('切換為淺色主題', 'Switch to light theme')
      : t('切換為深色主題', 'Switch to dark theme'));
  }

  function syncThemeMeta(theme) {
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i += 1) {
      metas[i].parentNode.removeChild(metas[i]);
    }
    var meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    meta.setAttribute('content', THEME_COLOR[theme] || THEME_COLOR.light);
    document.head.appendChild(meta);
  }

  function applyTheme(theme) {
    var value = theme === 'dark' ? 'dark' : 'light';
    root.dataset.theme = value;
    root.style.colorScheme = value;
    themeLabel();
    syncThemeMeta(value);
  }

  applyTheme(root.dataset.theme || 'light');
  onLangChange(themeLabel);

  if (toggle) {
    toggle.addEventListener('click', function () {
      var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try {
        window.localStorage.setItem('mdx-theme', next);
      } catch (error) {
        /* 儲存被封鎖時只套用本次瀏覽，不影響切換。 */
      }
    });
  }

  function followSystem(event) {
    if (readStoredTheme()) {
      return;
    }
    applyTheme(event.matches ? 'dark' : 'light');
  }

  if (typeof systemDark.addEventListener === 'function') {
    systemDark.addEventListener('change', followSystem);
  } else if (typeof systemDark.addListener === 'function') {
    systemDark.addListener(followSystem);
  }

  /* ---------- 頁首捲動狀態 ---------- */

  var head = document.querySelector('.masthead');

  if (head) {
    var ticking = false;

    var paintHead = function () {
      head.dataset.scrolled = window.scrollY > 8 ? 'true' : 'false';
      ticking = false;
    };

    window.addEventListener('scroll', function () {
      if (ticking) {
        return;
      }
      ticking = true;
      window.requestAnimationFrame(paintHead);
    }, { passive: true });

    paintHead();
  }

  /* ---------- hero 安裝指令：Windows 顯示 PowerShell 版本 ---------- */

  var heroInstall = document.querySelector('[data-install]');
  var isWindows = /Win/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent);

  if (heroInstall && isWindows) {
    var psCmd = 'irm https://markdown-fixer.gh.miniasp.com/install.ps1 | iex';
    var cmdText = heroInstall.querySelector('[data-install-cmd]');
    var prompt = heroInstall.querySelector('.prompt');
    var heroCopy = heroInstall.querySelector('[data-copy]');
    if (cmdText && heroCopy) {
      cmdText.textContent = psCmd;
      heroCopy.setAttribute('data-copy', psCmd);
      if (prompt) {
        prompt.textContent = 'PS> ';
      }
    }
  }

  /* ---------- 複製 ---------- */

  var status = document.getElementById('copy-status');

  function announce(message) {
    if (status) {
      status.textContent = message;
    }
  }

  function resetCopyLabel(button) {
    button.textContent = t('複製', 'Copy');
    delete button.dataset.copied;
  }

  function markCopied(button) {
    button.textContent = t('已複製', 'Copied');
    button.dataset.copied = 'true';
    window.clearTimeout(button.copyTimer);
    button.copyTimer = window.setTimeout(function () {
      resetCopyLabel(button);
    }, 1800);
  }

  function selectText(button) {
    var host = button.closest('figure, .install, .cmd');
    var target = host ? host.querySelector('code') : null;

    if (!target) {
      announce(t('無法自動複製，請手動選取文字。', 'Could not copy automatically. Select the text and copy it.'));
      return;
    }

    var range = document.createRange();
    range.selectNodeContents(target);
    var selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);

    button.textContent = t('請按 ⌘C', 'Press ⌘C');
    announce(t('無法自動複製，已選取文字，請手動複製。', 'Could not copy automatically. The text is selected; copy it manually.'));
    window.clearTimeout(button.copyTimer);
    button.copyTimer = window.setTimeout(function () {
      resetCopyLabel(button);
    }, 4000);
  }

  function fallbackCopy(button, text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();

    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (error) {
      ok = false;
    }

    document.body.removeChild(area);

    if (ok) {
      markCopied(button);
      announce(t('已複製到剪貼簿。', 'Copied to the clipboard.'));
    } else {
      selectText(button);
    }
  }

  var copyButtons = document.querySelectorAll('[data-copy]');

  for (var j = 0; j < copyButtons.length; j += 1) {
    copyButtons[j].addEventListener('click', function () {
      var text = this.getAttribute('data-copy') || '';
      var button = this;

      if (!text) {
        return;
      }

      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () {
          markCopied(button);
          announce(t('已複製到剪貼簿。', 'Copied to the clipboard.'));
        }, function () {
          fallbackCopy(button, text);
        });
      } else {
        fallbackCopy(button, text);
      }
    });
  }

  /* ---------- hero 批改動畫 ---------- */
  /* HTML 預設是批改完成的樣子；這裡先退回原稿，再畫記號、移格。
     中英各有一張稿紙，兩張一起播，隱藏的那張不影響畫面。 */

  var sheets = document.querySelectorAll('[data-manuscript]');
  var replay = document.querySelector('[data-replay]');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var timers = [];

  function setState(state) {
    for (var i = 0; i < sheets.length; i += 1) {
      sheets[i].dataset.state = state;
    }
  }

  function playCorrection(delay) {
    if (!sheets.length) {
      return;
    }
    for (var i = 0; i < timers.length; i += 1) {
      window.clearTimeout(timers[i]);
    }
    timers = [];
    setState('raw');
    void sheets[0].offsetWidth;
    var quick = reduceMotion.matches;
    timers.push(window.setTimeout(function () {
      setState('mark');
    }, quick ? 300 : delay));
    timers.push(window.setTimeout(function () {
      setState('done');
    }, quick ? 900 : delay + 750));
  }

  if (sheets.length) {
    if (!reduceMotion.matches) {
      playCorrection(900);
    }
    if (replay) {
      replay.hidden = false;
      replay.addEventListener('click', function () {
        playCorrection(500);
      });
    }
  }

  /* ---------- 規則格 ---------- */

  var detail = document.querySelector('[data-rule-detail]');
  var cells = document.querySelectorAll('button.rcell');
  var selected = null;

  var SEV_TEXT = {
    error: ['結構有誤，檢查失敗', 'broken structure, the check fails'],
    warning: ['檢查失敗', 'the check fails'],
    info: ['加 --strict 才算失敗', 'fails only with --strict']
  };

  function tag(className, content) {
    var li = document.createElement('li');
    if (className) {
      li.className = className;
    }
    if (typeof content === 'string') {
      li.textContent = content;
    } else {
      li.appendChild(content);
    }
    return li;
  }

  function sevTag(sev) {
    var wrap = document.createDocumentFragment();
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'sev sev--' + sev);
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#sev-' + sev);
    svg.appendChild(use);
    wrap.appendChild(svg);
    var text = document.createElement('span');
    var b = document.createElement('b');
    b.textContent = sev;
    text.appendChild(b);
    var words = SEV_TEXT[sev] || ['', ''];
    text.appendChild(document.createTextNode(t('：', ': ') + t(words[0], words[1])));
    wrap.appendChild(text);
    return wrap;
  }

  function showRule(cell) {
    if (!detail || !cell) {
      return;
    }
    selected = cell;
    for (var c = 0; c < cells.length; c += 1) {
      cells[c].setAttribute('aria-pressed', cells[c] === cell ? 'true' : 'false');
    }
    detail.querySelector('[data-rd-id]').textContent = cell.dataset.id;
    detail.querySelector('[data-rd-name]').textContent = cell.dataset.name;

    var tags = detail.querySelector('[data-rd-tags]');
    tags.textContent = '';
    tags.appendChild(tag('rdetail__sev', sevTag(cell.dataset.sev)));
    if (cell.hasAttribute('data-fix')) {
      tags.appendChild(tag('is-fix', t('--write 會自動修正', 'fixed by --write')));
    } else {
      tags.appendChild(tag('', t('只報告，交給人判斷', 'report only, a human decides')));
    }
    if (cell.hasAttribute('data-block')) {
      tags.appendChild(tag('', t('出現時整份檔案拒絕修正', 'the whole file refuses fixes while it is present')));
    }
    if (cell.hasAttribute('data-off')) {
      tags.appendChild(tag('', t('預設停用', 'off by default')));
    }

    var desc = detail.querySelector('[data-rd-desc]');
    desc.textContent = t(cell.dataset.descZh, cell.dataset.descEn);
    desc.lang = t('zh-Hant-TW', 'en');
  }

  if (detail && cells.length) {
    detail.hidden = false;
    detail.setAttribute('aria-live', 'polite');
    for (var r = 0; r < cells.length; r += 1) {
      cells[r].addEventListener('click', function () {
        showRule(this);
      });
    }
    showRule(document.querySelector('button.rcell[data-id="MDX042"]') || cells[0]);
    onLangChange(function () {
      showRule(selected);
    });
  }

  /* 最後才套用語言，讓上面註冊的 onLangChange 都跑到。 */
  applyLang(currentLang());
})();
