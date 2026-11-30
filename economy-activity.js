/* kizamia-economy/economy-activity.js — v1
 * Универсальный трекер активности. Начисляет монеты за минуты активности.
 *
 * Подключение (после economy.js и economy-ui.js):
 *   <script src=".../economy.js"></script>
 *   <script src=".../economy-ui.js"></script>
 *   <script>
 *     window.KIZAMIA_ACTIVITY_CONFIG = {
 *       rewardKey: 'notes',        // уникальный для каждого сайта
 *       coinsPerMinute: 2,         // 1..3 по плану
 *     };
 *   </script>
 *   <script src=".../economy-activity.js"></script>
 *
 * По умолчанию: coinsPerMinute = 1, idleTimeoutMs = 120000 (2 мин),
 * mouseMoveCooldownMs = 5000, tickIntervalMs = 1000.
 */
(function (global) {
  'use strict';

  if (!global.KizamiaEconomy) {
    console.warn('[economy-activity] economy.js не подключён — трекер не запущен');
    return;
  }

  var E = global.KizamiaEconomy;

  var CFG = Object.assign({
    rewardKey: 'activity',
    coinsPerMinute: 1,
    idleTimeoutMs: 120 * 1000,     // 2 минуты без событий = пауза
    mouseMoveCooldownMs: 5000,     // движение мыши считаем не чаще 1 раза в 5с
    tickIntervalMs: 1000,          // шаг накопления секунд
    minRewardIntervalMs: 55 * 1000 // защита: не чаще, чем раз в 55с
  }, global.KIZAMIA_ACTIVITY_CONFIG || {});

  // ---- внутреннее состояние ----
  var activeSeconds = 0;           // накопленные "активные" секунды
  var lastActivityAt = 0;          // timestamp последнего события
  var lastTickAt = 0;              // timestamp последнего тика
  var lastRewardAt = 0;            // timestamp последнего начисления
  var lastMouseMoveAt = 0;         // для кулдауна движения мыши
  var timerId = null;
  var started = false;

  function now() { return Date.now(); }

  function markActive() {
    lastActivityAt = now();
  }

  // ---- обработчики активности ----
  function onPointerDown() { markActive(); }
  function onKeyDown()     { markActive(); }
  function onScroll()      { markActive(); }
  function onTouchStart()  { markActive(); }
  function onWheel()       { markActive(); }
  function onInput()       { markActive(); }

  function onMouseMove() {
    var t = now();
    if (t - lastMouseMoveAt >= CFG.mouseMoveCooldownMs) {
      lastMouseMoveAt = t;
      markActive();
    }
  }

  // ---- тик раз в секунду: считаем активные секунды ----
  function tick() {
    var t = now();
    var dt = (t - lastTickAt) / 1000; // секунд с прошлого тика
    lastTickAt = t;

    // защита от скачков (вкладка была в фоне / комп уснул)
    if (dt < 0 || dt > 5) dt = 0;

    var isVisible = !document.hidden;
    var timeSinceActivity = t - lastActivityAt;
    var isActive = isVisible && lastActivityAt > 0 && timeSinceActivity <= CFG.idleTimeoutMs;

    if (isActive) {
      activeSeconds += dt;
    }

    // начисление: каждые 60 активных секунд
    var rewardInterval = 60; // секунд на 1 начисление
    if (activeSeconds >= rewardInterval) {
      var minutes = Math.floor(activeSeconds / rewardInterval);
      if (now() - lastRewardAt >= CFG.minRewardIntervalMs) {
        var amount = minutes * CFG.coinsPerMinute;
        activeSeconds -= minutes * rewardInterval;
        lastRewardAt = now();
        try {
          E.addCoins(amount, 'activity:' + CFG.rewardKey);
        } catch (e) {
          console.warn('[economy-activity] addCoins failed:', e);
        }
      }
    }
  }

  function start() {
    if (started) return;
    started = true;
    lastTickAt = now();
    lastActivityAt = 0; // первое событие запустит отсчёт
    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('keydown', onKeyDown, { passive: true });
    document.addEventListener('scroll', onScroll, { passive: true, capture: true });
    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('wheel', onWheel, { passive: true });
    document.addEventListener('input', onInput, { passive: true });
    document.addEventListener('mousemove', onMouseMove, { passive: true });
    timerId = setInterval(tick, CFG.tickIntervalMs);
  }

  function stop() {
    if (!started) return;
    started = false;
    clearInterval(timerId);
    timerId = null;
    document.removeEventListener('pointerdown', onPointerDown);
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('scroll', onScroll, true);
    document.removeEventListener('touchstart', onTouchStart);
    document.removeEventListener('wheel', onWheel);
    document.removeEventListener('input', onInput);
    document.removeEventListener('mousemove', onMouseMove);
  }

  // ---- API для отладки ----
  var api = {
    start: start,
    stop: stop,
    isStarted: function () { return started; },
    getActiveSeconds: function () { return activeSeconds; },
    getConfig: function () { return Object.assign({}, CFG); }
  };

  global.KizamiaActivity = api;

  // авто-старт
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

})(typeof window !== 'undefined' ? window : this);
