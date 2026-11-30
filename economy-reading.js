/* kizamia-economy/economy-reading.js — v1
 * Трекер чтения для читалки Kizamia (KFWR).
 * Подключать после economy.js и economy-ui.js.
 *
 * API для читалки:
 *   KizamiaReading.start(bookId, totalPages)   — в openBook()
 *   KizamiaReading.onPageChange(page, total)   — в goToPage()
 *   KizamiaReading.stop()                      — в closeBook()
 */
(function (global) {
  'use strict';

  if (!global.KizamiaEconomy) {
    console.warn('[KizamiaReading] economy.js не подключён — трекер не запущен');
    return;
  }

  var E = global.KizamiaEconomy;

  // ---- настройки ----
  var CFG = Object.assign({
    rewardKey: 'reading',
    coinsPerMinute: 2,             // 1..3
    tickIntervalMs: 1000,
    idleTimeoutMs: 25 * 1000,      // 25с без событий → секунда не считается
    mouseMoveCooldownMs: 3000,     // движение мыши = событие не чаще раза в 3с
    rewardIntervalSec: 60,         // каждые 60 активных секунд → начисление
    minRewardIntervalMs: 55 * 1000,// защита от скачков часов
    // Бонусы за завершение книги по числу страниц:
    finishBonus: {
      upTo150: 15,
      upTo300: 30,
      upTo500: 50,
      above: 50
    },
    // Сколько секунд активности на последней странице считать "дочитал":
    finishLastPageSec: 10,
    // Ключ библиотеки в localStorage — общий с читалкой
    libraryKey: 'kizami.library.v1',
    // Показывать ли конфетти при завершении
    confetti: true,
    // Easter egg «прочитано всё»
    allReadEasterEgg: true
  }, global.KIZAMIA_READING_CONFIG || {});

  // ---- внутреннее состояние ----
  var bookId = null;
  var totalPages = 1;
  var currentPage = 0;
  var activeSeconds = 0;
  var lastActivityAt = 0;
  var lastTickAt = 0;
  var lastRewardAt = 0;
  var lastMouseMoveAt = 0;
  var timerId = null;
  var started = false;
  var lastPageEnteredAt = 0;
  var lastPageActiveSeconds = 0;
  var finishAlreadyRewarded = false;

  function now() { return Date.now(); }
  function markActive() { lastActivityAt = now(); }

  // ---- загрузка/сохранение библиотеки (общая с читалкой) ----
  function loadLibrary() {
    try {
      var raw = global.localStorage.getItem(CFG.libraryKey);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function saveLibrary(lib) {
    try {
      global.localStorage.setItem(CFG.libraryKey, JSON.stringify(lib));
    } catch (e) { console.warn('[KizamiaReading] saveLibrary failed:', e); }
  }
  function findBookMeta(lib, id) {
    for (var i = 0; i < lib.length; i++) {
      if (lib[i] && lib[i].id === id) return lib[i];
    }
    return null;
  }

  // ---- конфетти ----
  function ensureConfetti(cb) {
    if (!CFG.confetti) { cb(null); return; }
    if (global.confetti) { cb(global.confetti); return; }
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.browser.min.js';
    s.onload = function () { cb(global.confetti || null); };
    s.onerror = function () { cb(null); };
    document.head.appendChild(s);
  }
  function fireConfetti(gold) {
    ensureConfetti(function (conf) {
      if (!conf) return;
      if (gold) {
        var end = Date.now() + 1500;
        (function frame() {
          conf({
            particleCount: 6,
            angle: 60,
            spread: 70,
            origin: { x: 0 },
            colors: ['#ffd700', '#ffb347', '#fff8dc']
          });
          conf({
            particleCount: 6,
            angle: 120,
            spread: 70,
            origin: { x: 1 },
            colors: ['#ffd700', '#ffb347', '#fff8dc']
          });
          if (Date.now() < end) requestAnimationFrame(frame);
        })();
      } else {
        conf({
          particleCount: 140,
          spread: 90,
          origin: { y: 0.6 },
          colors: ['#4299e1', '#ffd166', '#10b981', '#ff1744', '#e2d6ef']
        });
      }
    });
  }

  // ---- модалка «Книга прочитана» ----
  function showFinishModal(bookMeta, totalPagesValue, readSeconds, bonus, isAllRead) {
    // Удаляем предыдущую, если была
    var prev = document.getElementById('kizamia-finish-modal');
    if (prev) prev.remove();

    var overlay = document.createElement('div');
    overlay.id = 'kizamia-finish-modal';
    overlay.style.cssText = [
      'position:fixed', 'inset:0', 'z-index:999999',
      'background:rgba(0,0,0,.55)', 'display:flex',
      'align-items:center', 'justify-content:center',
      'padding:20px', 'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif'
    ].join(';');

    var minutes = Math.max(1, Math.round(readSeconds / 60));
    var title = bookMeta && bookMeta.title ? bookMeta.title : 'Книга';
    var author = bookMeta && bookMeta.author ? bookMeta.author : '';

    var card = document.createElement('div');
    card.style.cssText = [
      'max-width:420px', 'width:100%',
      'background:#fff', 'color:#222',
      'border-radius:18px', 'padding:24px 22px',
      'box-shadow:0 20px 60px rgba(0,0,0,.3)',
      'text-align:center', 'position:relative'
    ].join(';');

    var emoji = isAllRead ? '🏆' : '🎉';
    var headline = isAllRead
      ? 'Вы прочитали всё! Пора за новыми книгами!'
      : 'Поздравляем, вы прочли книгу до конца!';

    card.innerHTML =
      '<div style="font-size:44px;line-height:1;margin-bottom:8px">' + emoji + '</div>' +
      '<div style="font-size:18px;font-weight:800;margin-bottom:4px">' + headline + '</div>' +
      '<div style="font-size:15px;font-weight:700;margin-top:10px">' + escapeHtml(title) + '</div>' +
      (author ? '<div style="font-size:13px;color:#777;margin-top:2px">' + escapeHtml(author) + '</div>' : '') +
      '<div style="margin:16px 0 4px;font-size:13px;color:#555">' +
        'Страниц: <b>' + totalPagesValue + '</b><br>' +
        'Время чтения: <b>~' + minutes + ' мин</b><br>' +
        'Награда: <b style="color:#e6a400">+' + bonus + ' 🪙</b>' +
      '</div>' +
      (isAllRead
        ? '<div style="margin-top:12px;padding:10px 12px;border-radius:10px;background:#fff8dc;color:#8a6d00;font-size:12.5px;font-weight:600">Ачивка «Библиотекарь» разблокирована</div>'
        : '<div style="margin-top:12px;font-size:12px;color:#777">Спасибо за прочтение! Оставьте отзыв, если хотите помочь нам.</div>'
      ) +
      '<div style="display:flex;gap:8px;margin-top:18px">' +
        '<button id="kz-close" style="flex:1;height:42px;border:none;border-radius:12px;background:#eee;color:#333;font-weight:700;cursor:pointer">Закрыть</button>' +
      '</div>';

    overlay.appendChild(card);
    document.body.appendChild(overlay);

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) overlay.remove();
    });
    card.querySelector('#kz-close').addEventListener('click', function () {
      overlay.remove();
    });

    fireConfetti(isAllRead);
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ---- обработчики активности ----
  function onPointerDown() { markActive(); }
  function onKeyDown()     { markActive(); }
  function onScroll()      { markActive(); }
  function onTouchStart()  { markActive(); }
  function onWheel()       { markActive(); }
  function onMouseMove() {
    var t = now();
    if (t - lastMouseMoveAt >= CFG.mouseMoveCooldownMs) {
      lastMouseMoveAt = t;
      markActive();
    }
  }

  // ---- начисление и бонусы ----
  function tryRewardMinutes() {
    if (activeSeconds < CFG.rewardIntervalSec) return;
    var minutes = Math.floor(activeSeconds / CFG.rewardIntervalSec);
    if (now() - lastRewardAt < CFG.minRewardIntervalMs) return;
    var amount = minutes * CFG.coinsPerMinute;
    activeSeconds -= minutes * CFG.rewardIntervalSec;
    lastRewardAt = now();
    try {
      E.addCoins(amount, 'reading:' + CFG.rewardKey);
    } catch (e) {
      console.warn('[KizamiaReading] addCoins failed:', e);
    }
  }

  function bonusForPages(pages) {
    var b = CFG.finishBonus;
    if (pages <= 150) return b.upTo150;
    if (pages <= 300) return b.upTo300;
    if (pages <= 500) return b.upTo500;
    return b.above;
  }

  function tryFinishBook() {
    if (!bookId || finishAlreadyRewarded) return;
    if (currentPage < totalPages - 1) return;
    if (lastPageActiveSeconds < CFG.finishLastPageSec) return;

    var lib = loadLibrary();
    var meta = findBookMeta(lib, bookId);
    if (!meta) return;

    // Помечаем книгу прочитанной
    if (!meta.isFinished) {
      meta.isFinished = true;
      meta.finishedAt = now();
      saveLibrary(lib);
      finishAlreadyRewarded = true;

      var bonus = bonusForPages(totalPages);
      try { E.addCoins(bonus, 'reading:finish'); } catch (e) {}

      // Проверяем easter egg «прочитано всё»
      var unread = lib.filter(function (b) {
        return b && !b.deletedAt && !b.isFinished;
      }).length;
      var isAllRead = CFG.allReadEasterEgg && unread === 0 && lib.length > 0;

      var readSeconds = 0;
      try {
        var r = E.getState().reading && E.getState().reading[bookId];
        if (r && r.seconds) readSeconds = r.seconds;
      } catch (e) {}

      setTimeout(function () {
        showFinishModal(meta, totalPages, readSeconds, bonus, isAllRead);
      }, 200);
    }
  }

  // ---- тик раз в секунду ----
  function tick() {
    var t = now();
    var dt = (t - lastTickAt) / 1000;
    lastTickAt = t;
    if (dt < 0 || dt > 5) dt = 0;

    var isVisible = !document.hidden;
    var timeSinceActivity = t - lastActivityAt;
    var isActive = isVisible && lastActivityAt > 0 && timeSinceActivity <= CFG.idleTimeoutMs;

    if (isActive) {
      activeSeconds += dt;
      if (currentPage === totalPages - 1) {
        lastPageActiveSeconds += dt;
      }
    }

    // Накопление в общий счётчик модуля экономики (для статистики)
    if (isActive && bookId && dt > 0) {
      try { E.addReadingSeconds(bookId, dt); } catch (e) {}
    }

    tryRewardMinutes();

    if (currentPage === totalPages - 1) {
      tryFinishBook();
    }
  }

  // ---- публичное API ----
  function start(id, pages) {
    stop(); // на случай повторного открытия
    bookId = id || null;
    totalPages = Math.max(1, Number(pages) || 1);
    currentPage = 0;
    activeSeconds = 0;
    lastActivityAt = 0;
    lastTickAt = now();
    lastRewardAt = 0;
    lastPageEnteredAt = now();
    lastPageActiveSeconds = 0;
    finishAlreadyRewarded = false;

    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('keydown', onKeyDown, { passive: true });
    document.addEventListener('scroll', onScroll, { passive: true, capture: true });
    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('wheel', onWheel, { passive: true });
    document.addEventListener('mousemove', onMouseMove, { passive: true });

    timerId = setInterval(tick, CFG.tickIntervalMs);
    started = true;

    // Первое событие начнёт отсчёт
  }

  function onPageChange(page, total) {
    if (!started) return;
    page = Number(page) || 0;
    total = Math.max(1, Number(total) || totalPages);
    var wasLast = (currentPage === totalPages - 1);
    currentPage = page;
    totalPages = total;
    markActive();
    if (!wasLast && currentPage === totalPages - 1) {
      lastPageEnteredAt = now();
      lastPageActiveSeconds = 0;
    } else if (wasLast && currentPage !== totalPages - 1) {
      lastPageActiveSeconds = 0;
    }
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
    document.removeEventListener('mousemove', onMouseMove);
    bookId = null;
    totalPages = 1;
    currentPage = 0;
    activeSeconds = 0;
  }

  global.KizamiaReading = {
    start: start,
    onPageChange: onPageChange,
    stop: stop,
    isStarted: function () { return started; },
    getActiveSeconds: function () { return activeSeconds; },
    getConfig: function () { return Object.assign({}, CFG); }
  };

})(typeof window !== 'undefined' ? window : this);
