/*=============================================================================
  markdown-fixer 官網互動
  只做三件事：主題、頁首捲動狀態、複製。沒有相依，沒有動畫。
  =============================================================================*/

(function () {
  'use strict';

  var root = document.documentElement;
  var systemDark = window.matchMedia('(prefers-color-scheme: dark)');

  /* ---------- 主題 ---------- */

  var toggle = document.querySelector('[data-theme-toggle]');
  var LABEL = {
    light: '切換為深色主題',
    dark: '切換為淺色主題'
  };
  var THEME_COLOR = {
    light: '#ffffff',
    dark: '#131416'
  };

  function readStoredTheme() {
    try {
      var value = window.localStorage.getItem('mdx-theme');
      return value === 'light' || value === 'dark' ? value : null;
    } catch (error) {
      return null;
    }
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
    if (toggle) {
      toggle.setAttribute('aria-label', LABEL[value]);
    }
    syncThemeMeta(value);
  }

  applyTheme(root.dataset.theme || 'light');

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

  /* ---------- 複製 ---------- */

  var status = document.getElementById('copy-status');

  function announce(message) {
    if (status) {
      status.textContent = message;
    }
  }

  function markCopied(button) {
    if (!button.dataset.label) {
      button.dataset.label = button.textContent;
    }
    button.textContent = '已複製';
    button.dataset.copied = 'true';
    window.clearTimeout(button.copyTimer);
    button.copyTimer = window.setTimeout(function () {
      button.textContent = button.dataset.label;
      delete button.dataset.copied;
    }, 1800);
  }

  function selectText(button) {
    var host = button.closest('figure, .install, .cmd');
    var target = host ? host.querySelector('code') : null;

    if (!target) {
      announce('無法自動複製，請手動選取文字。');
      return;
    }

    var range = document.createRange();
    range.selectNodeContents(target);
    var selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);

    button.textContent = '請按 ⌘C';
    announce('無法自動複製，已選取文字，請手動複製。');
    window.setTimeout(function () {
      button.textContent = button.dataset.label || '複製';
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
      announce('已複製到剪貼簿。');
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
          announce('已複製到剪貼簿。');
        }, function () {
          fallbackCopy(button, text);
        });
      } else {
        fallbackCopy(button, text);
      }
    });
  }
})();
