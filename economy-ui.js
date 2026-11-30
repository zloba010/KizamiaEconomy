/* kizamia-economy/economy-ui.js — v13 */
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

  // === Курсоры (оригинал + парный «кликабельный» вариант) ===

  // Селектор интерактивных элементов — на них подставляется парный курсор.
  // Свои кликабельные элементы можно помечать классом .ke-clickable
  var CLICKABLE = 'a, button, input, select, textarea, label, summary, ' +
    '[role="button"], [role="link"], [role="tab"], [role="menuitem"], [onclick], .ke-clickable';

  // --- Состояние RGB-анимации ---
  var _rgbTimer = null;      // id setInterval
  var _rgbCanvas = null;     // невидимый canvas для отрисовки кадров
  var _rgbCtx = null;        // 2D-контекст canvas
  var _rgbHue = 0;           // текущий оттенок (0–360)
  var _running = false;      // идёт ли анимация (для visibilitychange)
  var _rgbStyleEl = null;    // <style>, в который пишем курсоры каждый тик

  var RGB_SIZE = 32;         // размер курсора в пикселях
  var RGB_LOGICAL = 24;      // логическая система координат, в которой рисуем
  var RGB_SCALE = RGB_SIZE / RGB_LOGICAL; // масштаб canvas → логика
  var RGB_TICK_MS = 60;      // период перерисовки
  var RGB_HUE_STEP = 5;      // сдвиг оттенка/угла за тик (полный круг ≈ 4,3 с)
  var RGB_FRAMES = 72;       // кадров на полный цикл

  var _arrowFrames = new Array(RGB_FRAMES);
  var _spiralFrames = new Array(RGB_FRAMES);

  function stopRgbAnimation() {
    _running = false;
    if (_rgbTimer) {
      clearInterval(_rgbTimer);
      _rgbTimer = null;
    }
  }

  // Форма «капли-указателя»: левый верхний угол почти острый (2,5 px),
  // остальные три мягко скруглены. Рисуется в логической системе 24×24
  function buildPointerPath(c) {
    var x0 = 3, y0 = 3;
    var x1 = 21, y1 = 21;
    var rSharp = 2.5;
    var rRound = 9;

    c.beginPath();
    c.moveTo(x0 + rSharp, y0);
    c.lineTo(x1 - rRound, y0);
    c.quadraticCurveTo(x1, y0, x1, y0 + rRound);
    c.lineTo(x1, y1 - rRound);
    c.quadraticCurveTo(x1, y1, x1 - rRound, y1);
    c.lineTo(x0 + rRound, y1);
    c.quadraticCurveTo(x0, y1, x0, y1 - rRound);
    c.lineTo(x0, y0 + rSharp);
    c.quadraticCurveTo(x0, y0, x0 + rSharp, y0);
    c.closePath();
  }

  // Кадр RGB-стрелки: весь курсор залит одним оттенком, который плавно
  // проходит всю радугу; лёгкий светотеневой переход даёт объём
  function drawArrowFrame(hue) {
    var c = _rgbCtx;
    c.clearRect(0, 0, RGB_SIZE, RGB_SIZE);

    // Рисуем в логических координатах 24×24, canvas сам масштабирует до 32×32
    c.save();
    c.scale(RGB_SCALE, RGB_SCALE);

    var grad = c.createLinearGradient(0, 0, RGB_LOGICAL, RGB_LOGICAL);
    grad.addColorStop(0,   'hsl(' + hue + ', 95%, 68%)');
    grad.addColorStop(0.5, 'hsl(' + hue + ', 90%, 55%)');
    grad.addColorStop(1,   'hsl(' + hue + ', 85%, 42%)');

    buildPointerPath(c);
    c.fillStyle = grad;
    c.fill();

    c.lineWidth = 1.2;
    c.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    c.stroke();

    c.beginPath();
    c.arc(8, 8, 2.4, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255, 255, 255, 0.6)';
    c.fill();

    c.restore();
  }

  // Кадр RGB-спирали (парный курсор): закрученная линия, вращающаяся
  // «на манер гипноза», — цвет спирали проходит всю радугу
  function drawSpiralFrame(hue) {
    var c = _rgbCtx;
    c.clearRect(0, 0, RGB_SIZE, RGB_SIZE);

    c.save();
    c.scale(RGB_SCALE, RGB_SCALE);

    var cx = 12, cy = 12;
    var rot = hue * Math.PI / 180;
    var turns = 3;
    var tMax = turns * Math.PI * 2;

    // Мягкое стеклянное «дно», чтобы спираль читалась на любом фоне
    c.beginPath();
    c.arc(cx, cy, 10.5, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255, 255, 255, 0.12)';
    c.fill();

    // Тёмная подложка-эхо спирали — даёт глубину
    c.beginPath();
    for (var t1 = 0; t1 <= tMax; t1 += 0.12) {
      var r1 = 1 + (t1 / tMax) * 8.5;
      var x1 = cx + r1 * Math.cos(t1 + rot + 0.35);
      var y1 = cy + r1 * Math.sin(t1 + rot + 0.35);
      if (t1 === 0) c.moveTo(x1, y1); else c.lineTo(x1, y1);
    }
    c.lineWidth = 3;
    c.lineCap = 'round';
    c.strokeStyle = 'hsla(' + ((hue + 40) % 360) + ', 100%, 45%, 0.35)';
    c.stroke();

    // Основная спираль
    c.beginPath();
    for (var t2 = 0; t2 <= tMax; t2 += 0.12) {
      var r2 = 1 + (t2 / tMax) * 8.5;
      var x2 = cx + r2 * Math.cos(t2 + rot);
      var y2 = cy + r2 * Math.sin(t2 + rot);
      if (t2 === 0) c.moveTo(x2, y2); else c.lineTo(x2, y2);
    }
    c.lineWidth = 2.2;
    c.strokeStyle = 'hsl(' + hue + ', 100%, 60%)';
    c.stroke();

    // Тонкое светлое кольцо сверху — эффект стекла
    c.beginPath();
    c.arc(cx, cy, 10.5, 0, Math.PI * 2);
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    c.stroke();

    // Белая точка в центре — «остриё» наведения
    c.beginPath();
    c.arc(cx, cy, 1.6, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255, 255, 255, 0.9)';
    c.fill();

    c.restore();
  }

  // Возвращает data URL кадра из кэша; если кадра ещё нет — рисует и кэширует
  function frameUrl(i, cache, drawFn) {
    if (!cache[i]) {
      drawFn(i * (360 / RGB_FRAMES));
      cache[i] = _rgbCanvas.toDataURL('image/png');
    }
    return cache[i];
  }

  // Тик анимации: подставляем текущие кадры стрелки и спирали
  function rgbTick() {
    _rgbHue = (_rgbHue + RGB_HUE_STEP) % 360;
    var i = _rgbHue / RGB_HUE_STEP;

    // Горячая точка 3,3 в логических координатах → 4,4 на canvas 32×32
    document.body.style.cursor =
      'url("' + frameUrl(i, _arrowFrames, drawArrowFrame) + '") 4 4, auto';

    // Парная спираль — на всех интерактивных элементах
    if (_rgbStyleEl) {
      _rgbStyleEl.textContent =
        CLICKABLE + ', ' + CLICKABLE + ' { cursor: url("' +
        frameUrl(i, _spiralFrames, drawSpiralFrame) +
        '") 16 16, pointer !important; }\n' +
        CLICKABLE + ' * { cursor: url("' +
        frameUrl(i, _spiralFrames, drawSpiralFrame) +
        '") 16 16, pointer !important; }';
    }
  }

  function startRgbAnimation() {
    stopRgbAnimation();
    _running = true;

    if (!_rgbCanvas) {
      _rgbCanvas = document.createElement('canvas');
      _rgbCanvas.width = RGB_SIZE;
      _rgbCanvas.height = RGB_SIZE;
      _rgbCtx = _rgbCanvas.getContext('2d');
    }
    if (!_rgbStyleEl) {
      _rgbStyleEl = document.createElement('style');
      _rgbStyleEl.className = 'ke-cursor-style';
      document.head.appendChild(_rgbStyleEl);
    }

    _rgbHue = 0;
    rgbTick(); // первый кадр сразу, без мигания системным курсором
    _rgbTimer = setInterval(rgbTick, RGB_TICK_MS);
  }

  // Пауза анимации на неактивной вкладке
  function handleVisibility() {
    if (document.hidden) {
      stopRgbAnimation();
    } else if (_running) {
      startRgbAnimation();
    }
  }

  // === Статичные курсоры (inline SVG в CSS) ===
  // Важно: внутри SVG знак # пишется как %23, кавычки — только одинарные.

  // «Точка в рамке» — оригинал
  var DOT_DEFAULT =
    "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'><rect x='2' y='2' width='20' height='20' rx='4' fill='none' stroke='%23ff1744' stroke-width='2'/><circle cx='12' cy='12' r='3' fill='%23ff1744'/></svg>";

  // «Точка в рамке» — парный вариант: та же рамка, но закрашенная
  var DOT_POINTER =
    "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'><rect x='2' y='2' width='20' height='20' rx='4' fill='%23ff1744' stroke='%23b71c1c' stroke-width='1'/><circle cx='12' cy='12' r='3.5' fill='%23ffffff'/></svg>";

  // Путь классической стрелки (общий для обоих вариантов)
  var ARROW_PATH = 'M5 3 L5 21 L9.5 17 L12.3 22.5 L15.3 21 L12.5 15.6 L18.8 15.2 Z';

  // Оригинал: стрелка liquid glass — классическая форма, красно-розовый
  // градиент с прозрачностью, светлая кромка и блик.
  // Рисуем в viewBox 24×28, а отображаем в 32×36 — SVG масштабируется сам
  function glassArrowSvg() {
    return "data:image/svg+xml;utf8," +
      "<svg xmlns='http://www.w3.org/2000/svg' width='32' height='36' viewBox='0 0 24 28'>" +
      "<defs><linearGradient id='keGlass' x1='0' y1='0' x2='1' y2='1'>" +
      "<stop offset='0' stop-color='%23ff9ec1'/>" +
      "<stop offset='0.5' stop-color='%23ff4d88'/>" +
      "<stop offset='1' stop-color='%23d61f5c'/>" +
      "</linearGradient></defs>" +
      "<path d='" + ARROW_PATH + "' fill='url(%23keGlass)' fill-opacity='0.82' stroke='url(%23keGlass)' stroke-width='2.4' stroke-linejoin='round'/>" +
      "<path d='" + ARROW_PATH + "' fill='none' stroke='rgba(255,255,255,0.6)' stroke-width='0.9' stroke-linejoin='round'/>" +
      "<circle cx='7.2' cy='7.2' r='1.7' fill='rgba(255,255,255,0.55)'/>" +
      '</svg>';
  }

  // Парный курсор: та же форма, но плоская (2D), непрозрачная и полностью
  // залитая зелёным
  function greenArrowSvg() {
    return "data:image/svg+xml;utf8," +
      "<svg xmlns='http://www.w3.org/2000/svg' width='32' height='36' viewBox='0 0 24 28'>" +
      "<path d='" + ARROW_PATH + "' fill='%2300c853' stroke='%230b5e1e' stroke-width='1.6' stroke-linejoin='round'/>" +
      '</svg>';
  }

  // Собирает CSS: оригинальный курсор на body, парный — на кликабельных
  function buildStaticCursorCss(type) {
    var def, ptr, hot;
    if (type === 'dot_frame') {
      def = DOT_DEFAULT;
      ptr = DOT_POINTER;
      hot = '12 12';
    } else if (type === 'finger') {
      def = glassArrowSvg();
      ptr = greenArrowSvg();
      // Остриё (5,3) в viewBox 24×28 → (7,4) в отображении 32×36
      hot = '7 4';
    } else {
      return '';
    }
    return 'body, body * { cursor: url("' + def + '") ' + hot + ', auto !important; }\n' +
           CLICKABLE + ', ' + CLICKABLE + ' * { cursor: url("' + ptr + '") ' + hot + ', auto !important; }';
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
    _rgbStyleEl = null;

    if (type === 'default') {
      _running = false;
      return;
    }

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

    // Статичные курсоры: оригинал + парный вариант одним стилем
    var css = buildStaticCursorCss(type);
    if (css) {
      var style = document.createElement('style');
      style.className = 'ke-cursor-style';
      style.textContent = css;
      document.head.appendChild(style);
    }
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

  // Пауза RGB-анимации, когда вкладка неактивна
  document.addEventListener('visibilitychange', handleVisibility);

  global.KizamiaEconomyUI = {
    mount: mount,
    showToast: showToast,
    refresh: render,
    getConfig: function () { return Object.assign({}, CFG); }
  };
})(typeof window !== 'undefined' ? window : this);
