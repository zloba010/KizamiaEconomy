/* kizamia-economy/economy-ui.js — v2
 * Виджет баланса + тосты. Поддерживает режимы:
 *   - 'fixed'  — фиксированный угол (по умолчанию)
 *   - 'inline' — вставка в указанный контейнер
 *   - 'off'    — виджет не показывать
 *
 * Конфиг (до подключения скрипта):
 *   window.KIZAMIA_ECONOMY_UI = {
 *     mode: 'fixed' | 'inline' | 'off',
 *     container: '#selector',            // для inline
 *     insertPosition: 'after' | 'before' | 'first' | 'last',
 *     position: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left',
 *     offset: { top, right, bottom, left },
 *     fallback: 'fixed' | 'off',         // если container не найден
 *     silent: false                       // true = не показывать тосты
 *   };
 */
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
    silent: false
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
      if (container.parentNode) {
        container.parentNode.insertBefore(node, container.nextSibling);
        return true;
      }
      return false;
    }
    if (pos === 'before') {
      if (container.parentNode) {
        container.parentNode.insertBefore(node, container);
        return true;
      }
      return false;
    }
    if (pos === 'first') {
      container.insertBefore(node, container.firstChild);
      return true;
    }
    if (pos === 'last') {
      container.appendChild(node);
      return true;
    }
    return false;
  }

  function mount() {
    if (mounted) return;
    if (CFG.mode === 'off') {
      mounted = true;
      // Виджет не создаём, но подписку на изменения держим (для тостов,
      // если они не запрещены). Тосты отключаются флагом silent.
      E.subscribe(function () { /* no-op */ });
      return;
    }

    el = document.createElement('div');
    el.className = 'ke-balance';
    el.title = 'Открыть магазин';
    el.innerHTML =
      '<span class="ke-coin" aria-hidden="true">🪙</span>' +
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
        // Fallback
        if (CFG.fallback === 'off') {
          el = null;
          mounted = true;
          E.subscribe(function () {});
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
    render();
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
