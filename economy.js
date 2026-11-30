/* kizamia-economy/economy.js — v1 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'kizamia_economy_v1';
  var CURRENT_VERSION = 1;

  var state = null;
  var listeners = [];
  var initialized = false;

  /* ---------- утилиты ---------- */

  function todayStr() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function now() { return Date.now(); }

  function defaultState() {
    return {
      version: CURRENT_VERSION,
      coins: 0,
      items: [],
      customCursor: null,
      activeCursor: 'default',
      userName: null,
      boosters: { x2_7days: { active: false, expires: 0 } },
      goldTheme: false,
      cooldowns: {},
      daily: { date: todayStr(), weatherVisits: 0, weatherCoins: 0 },
      reading: {},
      lastUpdated: now()
    };
  }

  function load() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      console.warn('[KizamiaEconomy] load failed:', e);
      return null;
    }
  }

  function save() {
    try {
      state.lastUpdated = now();
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('[KizamiaEconomy] save failed:', e);
    }
  }

  function notify() {
    var snap = getState();
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](snap); } catch (e) { console.warn(e); }
    }
  }

  function commit() {
    save();
    notify();
  }

  function resetDailyIfNeeded() {
    var today = todayStr();
    if (state.daily.date !== today) {
      state.daily = { date: today, weatherVisits: 0, weatherCoins: 0 };
      commit();
    }
  }

  function migrate(data) {
    // на будущее: если data.version < CURRENT_VERSION — апгрейдим
    if (!data.version) data.version = CURRENT_VERSION;
    return data;
  }

  /* ---------- init ---------- */

  function init() {
    if (initialized) return getState();
    var loaded = load();
    if (!loaded) {
      state = defaultState();
    } else {
      var base = defaultState();
      // мерж: недостающие поля из дефолта
      for (var k in base) {
        if (!(k in loaded)) loaded[k] = base[k];
      }
      state = migrate(loaded);
    }
    // нормализация типов
    state.coins = Number(state.coins) || 0;
    if (!Array.isArray(state.items)) state.items = [];
    if (!state.boosters || !state.boosters.x2_7days) {
      state.boosters = { x2_7days: { active: false, expires: 0 } };
    }
    if (!state.daily || typeof state.daily !== 'object') {
      state.daily = { date: todayStr(), weatherVisits: 0, weatherCoins: 0 };
    }
    if (!state.cooldowns || typeof state.cooldowns !== 'object') {
      state.cooldowns = {};
    }
    if (!state.reading || typeof state.reading !== 'object') {
      state.reading = {};
    }

    resetDailyIfNeeded();
    save();
    initialized = true;
    notify();
    return getState();
  }

  function getState() {
    // глубокая копия, чтобы снаружи не мутировали
    return JSON.parse(JSON.stringify(state || defaultState()));
  }

  /* ---------- бустер ---------- */

  function getBoostMultiplier() {
    init();
    var b = state.boosters.x2_7days;
    if (!b || !b.active) return 1;
    if (now() >= b.expires) {
      b.active = false;
      b.expires = 0;
      commit();
      return 1;
    }
    return 2;
  }

  /* ---------- монеты ---------- */

  function getCoins() {
    init();
    return state.coins;
  }

  function addCoins(amount, reason) {
    init();
    amount = Number(amount) || 0;
    if (amount <= 0) return state.coins;
    var mult = getBoostMultiplier();
    var total = Math.round(amount * mult);
    state.coins += total;
    commit();
    // маленький бонус — событие для UI-тоста
    try {
      global.dispatchEvent(new CustomEvent('kizamia:coins-added', {
        detail: { amount: total, base: amount, multiplier: mult, reason: reason || '' }
      }));
    } catch (e) {}
    return state.coins;
  }

  function spendCoins(amount, itemId) {
    init();
    amount = Number(amount) || 0;
    if (amount <= 0) return { ok: false, balance: state.coins, reason: 'invalid_amount' };
    if (state.coins < amount) return { ok: false, balance: state.coins, reason: 'not_enough' };
    state.coins -= amount;
    commit();
    try {
      global.dispatchEvent(new CustomEvent('kizamia:coins-spent', {
        detail: { amount: amount, item: itemId || '', balance: state.coins }
      }));
    } catch (e) {}
    return { ok: true, balance: state.coins };
  }

  /* ---------- предметы ---------- */

  function hasItem(id) {
    init();
    return state.items.indexOf(id) !== -1;
  }

  function unlockItem(id) {
    init();
    if (state.items.indexOf(id) === -1) {
      state.items.push(id);
      commit();
    }
    return true;
  }

  /* ---------- настройки ---------- */

  function getActiveCursor() { init(); return state.activeCursor || 'default'; }
  function setActiveCursor(type) {
    init();
    state.activeCursor = type || 'default';
    commit();
  }

  function getUserName() { init(); return state.userName; }
  function setUserName(name) {
    init();
    state.userName = (name && String(name).trim()) || null;
    commit();
  }

  function getCustomCursor() { init(); return state.customCursor; }
  function setCustomCursor(base64) {
    init();
    state.customCursor = base64 || null;
    commit();
  }

  function isGoldTheme() { init(); return !!state.goldTheme; }
  function setGoldTheme(on) {
    init();
    state.goldTheme = !!on;
    commit();
  }

  /* ---------- антифарм ---------- */

  function canEarn(key, cooldownMs) {
    init();
    cooldownMs = Number(cooldownMs) || 0;
    var last = state.cooldowns[key] || 0;
    if (now() - last < cooldownMs) return false;
    state.cooldowns[key] = now();
    commit();
    return true;
  }

  function checkDailyLimit(key, max) {
    init();
    resetDailyIfNeeded();
    if (key === 'weather') {
      var used = state.daily.weatherCoins || 0;
      return { allowed: used < max, used: used, max: max };
    }
    return { allowed: true, used: 0, max: max };
  }

  function bumpWeatherVisit() {
    init();
    resetDailyIfNeeded();
    state.daily.weatherVisits = (state.daily.weatherVisits || 0) + 1;
    commit();
    return state.daily.weatherVisits;
  }

  function addWeatherCoins(amount) {
    init();
    resetDailyIfNeeded();
    state.daily.weatherCoins = (state.daily.weatherCoins || 0) + (Number(amount) || 0);
    commit();
    return state.daily.weatherCoins;
  }

  /* ---------- чтение ---------- */

  function addReadingSeconds(bookId, sec) {
    init();
    if (!bookId) return 0;
    var rec = state.reading[bookId] || { seconds: 0, lastTick: 0 };
    rec.seconds = (rec.seconds || 0) + (Number(sec) || 0);
    rec.lastTick = now();
    state.reading[bookId] = rec;
    commit();
    return rec.seconds;
  }

  function getReadingSeconds(bookId) {
    init();
    var rec = state.reading[bookId];
    return rec ? (rec.seconds || 0) : 0;
  }

  /* ---------- подписки ---------- */

  function subscribe(cb) {
    if (typeof cb === 'function' && listeners.indexOf(cb) === -1) {
      listeners.push(cb);
    }
    return function () { unsubscribe(cb); };
  }

  function unsubscribe(cb) {
    var i = listeners.indexOf(cb);
    if (i !== -1) listeners.splice(i, 1);
  }

  /* ---------- экспорт/импорт ---------- */

  function exportData() {
    init();
    var data = getState();
    data.exportedAt = now();
    return data;
  }

  function importData(json) {
    init();
    var data;
    try {
      data = typeof json === 'string' ? JSON.parse(json) : json;
    } catch (e) {
      return { ok: false, reason: 'invalid_json' };
    }
    if (!data || typeof data !== 'object') {
      return { ok: false, reason: 'invalid_shape' };
    }
    // мягкая валидация: обязательные поля
    if (typeof data.coins !== 'number' || data.coins < 0) {
      return { ok: false, reason: 'invalid_coins' };
    }
    if (!Array.isArray(data.items)) {
      return { ok: false, reason: 'invalid_items' };
    }
    // нормализация через мерж с дефолтом
    var base = defaultState();
    for (var k in base) {
      if (!(k in data)) data[k] = base[k];
    }
    state = data;
    state.coins = Number(state.coins) || 0;
    save();
    notify();
    return { ok: true, state: getState() };
  }

  /* ---------- bootstrap ---------- */

  var api = {
    init: init,
    getCoins: getCoins,
    addCoins: addCoins,
    spendCoins: spendCoins,
    getBoostMultiplier: getBoostMultiplier,
    hasItem: hasItem,
    unlockItem: unlockItem,
    getActiveCursor: getActiveCursor,
    setActiveCursor: setActiveCursor,
    getUserName: getUserName,
    setUserName: setUserName,
    getCustomCursor: getCustomCursor,
    setCustomCursor: setCustomCursor,
    isGoldTheme: isGoldTheme,
    setGoldTheme: setGoldTheme,
    canEarn: canEarn,
    checkDailyLimit: checkDailyLimit,
    bumpWeatherVisit: bumpWeatherVisit,
    addWeatherCoins: addWeatherCoins,
    addReadingSeconds: addReadingSeconds,
    getReadingSeconds: getReadingSeconds,
    subscribe: subscribe,
    unsubscribe: unsubscribe,
    getState: getState,
    exportData: exportData,
    importData: importData,
    todayStr: todayStr
  };

  global.KizamiaEconomy = api;

  // авто-инициализация при загрузке
  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', function () { init(); });
  } else {
    init();
  }

})(typeof window !== 'undefined' ? window : this);
