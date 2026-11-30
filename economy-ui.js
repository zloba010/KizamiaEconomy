/* kizamia-economy/economy-ui.js — v7 */
(function (global) {
  'use strict';

  if (!global.KizamiaEconomy) {
    console.warn('[economy-ui] economy.js не подключён');
    return;
  }

  var E = global.KizamiaEconomy;

  var CFG = Object.assign({
    mode: 'fixed',
    container: null,
    insertPosition: 'after',
    position: 'top-right',
    offset: { top: 16, right: 16, bottom: 16, left: 16 },
    fallback: 'fixed',
    silent: false,
    goldAccents: true
  }, global.KIZAMIA_ECONOMY_UI || {});

  var el = null;
  var numEl = null;
  var boostEl = null;
  var mounted = false;

  function fmt(n) {
    return Number(n).toLocaleString('ru-RU');
  }

  function render() {
    if (!numEl) return;
    numEl.textContent = fmt(E.getCoins());
    var mult = E.getBoostMultiplier();
    if (mult > 1) {
      if (!boostEl) {
        boostEl = document.createElement('span');
        boostEl.className = 'ke-boost';
        boostEl.textContent = '×2';
        el.appendChild(boostEl);
      }
    } else if (boostEl) {
      boostEl.remove();
      boostEl = null;
    }
  }

  // === Золотая тема (только акценты) ===
  function applyGoldAccents() {
    if (!CFG.goldAccents) return;
    var on = false;
    try { on = E.isGoldTheme(); } catch (e) {}
    var linkId = 'kizamia-gold-theme-css';
    var link = document.getElementById(linkId);
    if (on) {
      document.body.classList.add('ke-gold-theme');
      if (!link) {
        link = document.createElement('link');
        link.id = linkId;
        link.rel = 'stylesheet';
        link.href = 'https://zloba010.github.io/KizamiaEconomy/gold-theme.css';
        document.head.appendChild(link);
      }
    } else {
      document.body.classList.remove('ke-gold-theme');
      if (link) link.remove();
    }
  }

  // === Курсоры ===
  var _rgbTimer = null;
  var _rgbCanvas = null;
  var _rgbCtx = null;
  var _rgbHue = 0;

  function stopRgbAnimation() {
    if (_rgbTimer) {
      clearInterval(_rgbTimer);
      _rgbTimer = null;
    }
  }

  function startRgbAnimation() {
    stopRgbAnimation();
    if (!_rgbCanvas) {
      _rgbCanvas = document.createElement('canvas');
      _rgbCanvas.width = 24;
      _rgbCanvas.height = 24;
      _rgbCtx = _rgbCanvas.getContext('2d');
    }
    _rgbHue = 0;
    _rgbTimer = setInterval(function () {
      _rgbHue = (_rgbHue + 8) % 360;
      var c = _rgbCtx;
      c.clearRect(0, 0, 24, 24);

      // Внешний круг с радужным градиентом
      var grad;
      if (c.createConicGradient) {
        grad = c.createConicGradient(_rgbHue * Math.PI / 180, 12, 12);
        grad.addColorStop(0,    'hsl(' + _rgbHue + ', 100%, 55%)');
        grad.addColorStop(0.25, 'hsl(' + ((_rgbHue + 90) % 360) + ', 100%, 55%)');
        grad.addColorStop(0.5,  'hsl(' + ((_rgbHue + 180) % 360) + ', 100%, 55%)');
        grad.addColorStop(0.75, 'hsl(' + ((_rgbHue + 270) % 360) + ', 100%, 55%)');
        grad.addColorStop(1,    'hsl(' + _rgbHue + ', 100%, 55%)');
      } else {
        grad = c.createLinearGradient(0, 0, 24, 24);
        grad.addColorStop(0, 'hsl(' + _rgbHue + ', 100%, 55%)');
        grad.addColorStop(1, 'hsl(' + ((_rgbHue + 180) % 360) + ', 100%, 55%)');
      }
      c.beginPath();
      c.arc(12, 12, 10, 0, Math.PI * 2);
      c.fillStyle = grad;
      c.fill();

      // Белый блик
      c.beginPath();
      c.arc(9, 9, 3, 0, Math.PI * 2);
      c.fillStyle = 'rgba(255,255,255,0.7)';
      c.fill();

      // Применяем к body
      try {
        var url = _rgbCanvas.toDataURL('image/png');
        document.body.style.cursor = 'url("' + url + '") 12 12, auto';
      } catch (e) {}
    }, 80);
  }

  function applyActiveCursor() {
    var type = 'default';
    try { type = E.getActiveCursor() || 'default'; } catch (e) {}
    var body = document.body;

    // Останавливаем прежнюю анимацию и сбрасываем стили
    stopRgbAnimation();
    body.style.cursor = '';

    var old = document.querySelectorAll('.ke-cursor-style');
    for (var i = 0; i < old.length; i++) old[i].remove();

    if (type === 'default') return;

    if (type === 'custom') {
      var b64 = null;
      try { b64 = E.getCustomCursor(); } catch (e) {}
      if (b64) {
        body.style.cursor = 'url("' + b64 + '"), auto';
      }
      return;
    }

    if (type === 'rgb_flow') {
      startRgbAnimation();
      return;
    }

    // Для остальных — статичный SVG через CSS
    var style = document.createElement('style');
    style.className = 'ke-cursor-style';
    var css = '';

    if (type === 'dot_frame') {
      css = 'body, body * { cursor: url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'24\' height=\'24\' viewBox=\'0 0 24 24\'><rect x=\'2\' y=\'2\' width=\'20\' height=\'20\' rx=\'4\' fill=\'none\' stroke=\'%23ff1744\' stroke-width=\'2\'/><circle cx=\'12\' cy=\'12\' r=\'3\' fill=\'%23ff1744\'/></svg>") 12 12, auto !important; }';
    } else if (type === 'finger') {
      // Просто палец, указывающий вверх — без кисти руки
      css = 'body, body * { cursor: url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'24\' height=\'28\' viewBox=\'0 0 24 28\'><path d=\'M12 2 C14.5 2 16 3.5 16 6 L16 14 L17.5 14 C18.5 14 19 14.8 19 15.5 L19 18 C19 23 16 26 12 26 C8 26 5 23 5 18 L5 15.5 C5 14.8 5.5 14 6.5 14 L8 14 L8 6 C8 3.5 9.5 2 12 2 Z\' fill=\'%23ffd166\' stroke=\'%23333\' stroke-width=\'1.4\'/><path d=\'M9 8 L9 14 M15 8 L15 14\' stroke=\'%23cc9900\' stroke-width=\'1\' opacity=\'0.6\'/></svg>") 12 2, auto !important; }';
    }

    style.textContent = css;
    document.head.appendChild(style);
  }

  function applyUserPrefs() {
    applyGoldAccents();
    applyActiveCursor();
  }

  // === Позиционирование виджета ===
  function applyFixedPosition(node) {
    node.classList.add('ke-balance--fixed');
    var pos = CFG.position || 'top-right';
    node.classList.add('ke-pos-' + pos);
    var off = CFG.offset || {};
    if (typeof off.top === 'number')    node.style.top    = off.top + 'px';
    if (typeof off.right === 'number')  node.style.right  = off.right + 'px';
    if (typeof off.bottom === 'number') node.style.bottom = off.bottom + 'px';
    if (typeof off.left === 'number')   node.style.left   = off.left + 'px';
  }

  function applyInlineNode(node) {
    node.classList.add('ke-balance--inline');
  }

  function insertInline(node) {
    var container = CFG.container ? document.querySelector(CFG.container) : null;
    if (!container) return false;
    var pos = CFG.insertPosition || 'after';
    if (pos === 'after') {
      if (container.parentNode) { container.parentNode.insertBefore(node, container.nextSibling); return true; }
      return false;
    }
    if (pos === 'before') {
      if (container.parentNode) { container.parentNode.insertBefore(node, container); return true; }
      return false;
    }
    if (pos === 'first') { container.insertBefore(node, container.firstChild); return true; }
    if (pos === 'last') { container.appendChild(node); return true; }
    return false;
  }

  function mount() {
    if (mounted) return;

    if (CFG.mode === 'off') {
      document.body.classList.add('ke-ui-off');
      mounted = true;
      E.subscribe(applyUserPrefs);
      applyUserPrefs();
      return;
    }

    el = document.createElement('div');
    el.className = 'ke-balance';
    el.title = 'Открыть магазин';
    el.innerHTML =
      '<span class="ke-coin" aria-hidden="true">' +
        '<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" width="18" height="18">' +
          '<circle cx="20" cy="20" r="18" fill="#FFD700" stroke="#B8860B" stroke-width="2"/>' +
          '<circle cx="20" cy="20" r="14" fill="none" stroke="#FFF8DC" stroke-width="1" opacity="0.6"/>' +
          '<text x="20" y="26" font-size="16" font-weight="bold" fill="#B8860B" text-anchor="middle" font-family="Arial">₽</text>' +
        '</svg>' +
      '</span>' +
      '<span class="ke-num">0</span>';
    numEl = el.querySelector('.ke-num');

    el.addEventListener('click', function () {
      global.open('https://zloba010.github.io/KizamiaEconomy/shop/', '_blank');
    });

    var placed = false;
    if (CFG.mode === 'inline') {
      applyInlineNode(el);
      placed = insertInline(el);
      if (!placed) {
        if (CFG.fallback === 'off') {
          el = null;
          document.body.classList.add('ke-ui-off');
          mounted = true;
          E.subscribe(applyUserPrefs);
          applyUserPrefs();
          return;
        }
        applyFixedPosition(el);
        document.body.appendChild(el);
      }
    } else {
      applyFixedPosition(el);
      document.body.appendChild(el);
    }

    E.subscribe(render);
    E.subscribe(applyUserPrefs);
    render();
    applyUserPrefs();
    mounted = true;
  }

  function showToast(text) {
    if (CFG.silent) return;
    var t = document.createElement('div');
    t.className = 'ke-toast';
    t.textContent = text;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2100);
  }

  global.addEventListener('kizamia:coins-added', function (e) {
    var d = e.detail || {};
    if (d.amount > 0) {
      var txt = '+' + d.amount;
      if (d.multiplier > 1) txt += ' (×2)';
      showToast(txt);
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }

  global.KizamiaEconomyUI = {
    mount: mount,
    showToast: showToast,
    refresh: render,
    getConfig: function () { return Object.assign({}, CFG); }
  };
})(typeof window !== 'undefined' ? window : this);
