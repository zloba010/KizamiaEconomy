/* kizamia-economy/economy-pet.js — v1
 * Питомец для TroubleTab. Купленный в магазине, живёт в левом нижнем углу.
 * На мобильных (<768px) не запускается.
 * Подключается только на TroubleTab, после economy.js и economy-ui.js.
 */
(function (global) {
  'use strict';

  if (!global.KizamiaEconomy) {
    console.warn('[economy-pet] economy.js не подключён');
    return;
  }
  var E = global.KizamiaEconomy;
  if (!E.hasItem('pet')) return;       // не куплено — не запускаемся
  if (window.innerWidth < 768) return; // мобильные — не запускаемся

  var STORAGE_KEY = 'kizamia_pet_v1';

  // === Состояние ===
  var state = null;      // { type, name }
  var zone = null;       // контейнер #kizamia-pet-zone
  var petEl = null;      // сам питомец (SVG-контейнер)
  var bowlEl = null;     // миска
  var ballEl = null;     // мяч
  var houseEl = null;    // будка/диван
  var bubbleEl = null;   // облачко "Z-z-z" при сне

  var currentAction = 'idle';
  var actionTimer = null;
  var moveTimer = null;
  var actionQueue = [];  // очередь: что делать дальше

  var petX = 150;        // текущая позиция питомца по X (центр зоны)
  var petY = 150;        // Y-позиция (низ зоны)
  var facing = 1;        // 1 — вправо, -1 — влево

  // === Загрузка/сохранение ===
  function loadPet() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || (data.type !== 'cat' && data.type !== 'dog')) return null;
      return {
        type: data.type,
        name: String(data.name || (data.type === 'cat' ? 'Барсик' : 'Рекс')).slice(0, 20)
      };
    } catch (e) { return null; }
  }

  function savePet(pet) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(pet));
    } catch (e) { console.warn('[economy-pet] save failed:', e); }
  }

  // === SVG-спрайты ===
  // Кошечка: сидит/стоит, круглая голова, уши-треугольники, хвост трубой.
  // Собачка: стоит, круглая голова, висячие уши, хвост-виляет.
  // Размер viewBox 80×100, чтобы хватало места для анимации.
  function svgCat() {
    return `<svg viewBox="0 0 80 100" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;overflow:visible;">
      <g class="pet-body">
        <!-- Хвост -->
        <path class="pet-tail" d="M 60 70 Q 75 60 72 45 Q 71 40 68 42" stroke="#e6a15c" stroke-width="6" fill="none" stroke-linecap="round"/>
        <!-- Туловище -->
        <ellipse cx="40" cy="72" rx="22" ry="24" fill="#f4a460" stroke="#8b5a2b" stroke-width="2"/>
        <!-- Голова -->
        <circle cx="40" cy="42" r="22" fill="#f4a460" stroke="#8b5a2b" stroke-width="2"/>
        <!-- Уши -->
        <path d="M 22 28 L 28 12 L 36 26 Z" fill="#f4a460" stroke="#8b5a2b" stroke-width="2" stroke-linejoin="round"/>
        <path d="M 58 28 L 52 12 L 44 26 Z" fill="#f4a460" stroke="#8b5a2b" stroke-width="2" stroke-linejoin="round"/>
        <!-- Глаза -->
        <circle cx="32" cy="42" r="3" fill="#2b2018"/>
        <circle cx="48" cy="42" r="3" fill="#2b2018"/>
        <!-- Нос -->
        <path d="M 37 50 L 43 50 L 40 53 Z" fill="#e6a15c"/>
        <!-- Рот -->
        <path d="M 40 53 Q 36 58 33 55" stroke="#8b5a2b" stroke-width="1.5" fill="none"/>
        <path d="M 40 53 Q 44 58 47 55" stroke="#8b5a2b" stroke-width="1.5" fill="none"/>
        <!-- Усы -->
        <line x1="18" y1="50" x2="28" y2="52" stroke="#8b5a2b" stroke-width="1.2"/>
        <line x1="18" y1="55" x2="28" y2="55" stroke="#8b5a2b" stroke-width="1.2"/>
        <line x1="62" y1="50" x2="52" y2="52" stroke="#8b5a2b" stroke-width="1.2"/>
        <line x1="62" y1="55" x2="52" y2="55" stroke="#8b5a2b" stroke-width="1.2"/>
        <!-- Лапки -->
        <ellipse cx="30" cy="94" rx="8" ry="5" fill="#f4a460" stroke="#8b5a2b" stroke-width="2"/>
        <ellipse cx="50" cy="94" rx="8" ry="5" fill="#f4a460" stroke="#8b5a2b" stroke-width="2"/>
      </g>
    </svg>`;
  }

  function svgDog() {
    return `<svg viewBox="0 0 80 100" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;overflow:visible;">
      <g class="pet-body">
        <!-- Хвост -->
        <path class="pet-tail" d="M 60 70 Q 75 68 74 55" stroke="#b8860b" stroke-width="6" fill="none" stroke-linecap="round"/>
        <!-- Туловище -->
        <ellipse cx="40" cy="72" rx="22" ry="24" fill="#daa520" stroke="#6b4c1a" stroke-width="2"/>
        <!-- Голова -->
        <circle cx="40" cy="42" r="22" fill="#daa520" stroke="#6b4c1a" stroke-width="2"/>
        <!-- Висячие уши -->
        <path d="M 20 38 Q 14 30 16 50 Q 18 60 24 56 Q 26 50 24 38 Z" fill="#8b6914" stroke="#6b4c1a" stroke-width="2"/>
        <path d="M 60 38 Q 66 30 64 50 Q 62 60 56 56 Q 54 50 56 38 Z" fill="#8b6914" stroke="#6b4c1a" stroke-width="2"/>
        <!-- Глаза -->
        <circle cx="32" cy="42" r="3" fill="#2b2018"/>
        <circle cx="48" cy="42" r="3" fill="#2b2018"/>
        <!-- Нос -->
        <ellipse cx="40" cy="52" rx="5" ry="4" fill="#2b2018"/>
        <!-- Рот -->
        <path d="M 40 56 Q 36 62 33 58" stroke="#6b4c1a" stroke-width="1.5" fill="none"/>
        <path d="M 40 56 Q 44 62 47 58" stroke="#6b4c1a" stroke-width="1.5" fill="none"/>
        <!-- Лапки -->
        <ellipse cx="30" cy="94" rx="8" ry="5" fill="#daa520" stroke="#6b4c1a" stroke-width="2"/>
        <ellipse cx="50" cy="94" rx="8" ry="5" fill="#daa520" stroke="#6b4c1a" stroke-width="2"/>
      </g>
    </svg>`;
  }

  function svgBowl() {
    return `<svg viewBox="0 0 60 30" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="30" cy="24" rx="26" ry="6" fill="#8b5a2b" opacity="0.25"/>
      <path d="M 6 12 Q 6 28 30 28 Q 54 28 54 12 Z" fill="#e0e0e0" stroke="#666" stroke-width="2"/>
      <ellipse cx="30" cy="12" rx="24" ry="5" fill="#f4a460" stroke="#666" stroke-width="2"/>
    </svg>`;
  }

  function svgBall() {
    return `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="10" fill="#ff6b6b" stroke="#c92a2a" stroke-width="1.5"/>
      <path d="M 4 8 Q 12 12 20 8" stroke="#fff" stroke-width="1.5" fill="none"/>
      <path d="M 4 16 Q 12 12 20 16" stroke="#fff" stroke-width="1.5" fill="none"/>
    </svg>`;
  }

  function svgHouse() {
    return `<svg viewBox="0 0 80 60" xmlns="http://www.w3.org/2000/svg">
      <path d="M 4 60 L 4 24 L 40 4 L 76 24 L 76 60 Z" fill="#a0522d" stroke="#5d4037" stroke-width="2"/>
      <path d="M 4 24 L 40 4 L 76 24" fill="none" stroke="#5d4037" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="40" cy="44" r="10" fill="#2b2018"/>
      <path d="M 30 60 L 30 38 Q 30 30 40 30 Q 50 30 50 38 L 50 60" fill="none" stroke="#5d4037" stroke-width="2"/>
    </svg>`;
  }

  function svgSofa() {
    return `<svg viewBox="0 0 80 60" xmlns="http://www.w3.org/2000/svg">
      <rect x="6" y="20" width="68" height="34" rx="8" fill="#c71585" stroke="#8b0e5f" stroke-width="2"/>
      <rect x="6" y="8" width="68" height="18" rx="6" fill="#db3a8e" stroke="#8b0e5f" stroke-width="2"/>
      <rect x="12" y="26" width="26" height="22" rx="5" fill="#f4a460" opacity="0.5"/>
      <rect x="42" y="26" width="26" height="22" rx="5" fill="#f4a460" opacity="0.5"/>
      <rect x="2" y="30" width="10" height="20" rx="4" fill="#db3a8e" stroke="#8b0e5f" stroke-width="2"/>
      <rect x="68" y="30" width="10" height="20" rx="4" fill="#db3a8e" stroke="#8b0e5f" stroke-width="2"/>
    </svg>`;
  }

  // === Создание DOM ===
  function buildZone() {
    zone = document.createElement('div');
    zone.id = 'kizamia-pet-zone';
    zone.style.cssText = [
      'position: fixed',
      'left: 16px',
      'bottom: 16px',
      'width: 300px',
      'height: 200px',
      'pointer-events: none',
      'z-index: 50',
      'overflow: visible',
      'user-select: none',
      'font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    ].join(';');

    // Будка/диван (в левом верхнем углу зоны)
    houseEl = document.createElement('div');
    houseEl.style.cssText = [
      'position: absolute',
      'left: 0',
      'top: 0',
      'width: 80px',
      'height: 60px',
      'pointer-events: none',
      'opacity: 0.85'
    ].join(';');
    houseEl.innerHTML = state.type === 'cat' ? svgSofa() : svgHouse();
    zone.appendChild(houseEl);

    // Миска (в правом нижнем углу)
    bowlEl = document.createElement('div');
    bowlEl.style.cssText = [
      'position: absolute',
      'right: 10px',
      'bottom: 0',
      'width: 60px',
      'height: 30px',
      'pointer-events: auto',
      'cursor: pointer',
      'transition: transform 0.2s'
    ].join(';');
    bowlEl.innerHTML = svgBowl();
    bowlEl.title = 'Покормить';
    bowlEl.addEventListener('click', () => {
      if (currentAction === 'sleep') return;
      doAction('eat');
    });
    zone.appendChild(bowlEl);

    // Мяч (появляется при игре, посередине зоны)
    ballEl = document.createElement('div');
    ballEl.style.cssText = [
      'position: absolute',
      'left: 50%',
      'bottom: 10px',
      'width: 24px',
      'height: 24px',
      'pointer-events: auto',
      'cursor: pointer',
      'display: none',
      'transition: transform 0.15s ease-out'
    ].join(';');
    ballEl.innerHTML = svgBall();
    ballEl.title = 'Поиграть';
    ballEl.addEventListener('click', () => {
      if (currentAction === 'sleep') return;
      doAction('play');
    });
    zone.appendChild(ballEl);

    // Питомец
    petEl = document.createElement('div');
    petEl.style.cssText = [
      'position: absolute',
      'left: 150px',
      'bottom: 20px',
      'width: 80px',
      'height: 100px',
      'pointer-events: auto',
      'cursor: pointer',
      'transform-origin: center bottom',
      'transition: left 2s ease-in-out, transform 0.3s ease'
    ].join(';');
    petEl.innerHTML = state.type === 'cat' ? svgCat() : svgDog();
    petEl.title = state.name;
    petEl.addEventListener('click', onPetClick);
    petEl.addEventListener('mouseenter', () => {
      // При наведении — повернуть голову в сторону курсора (упрощённо: лёгкий наклон)
      if (currentAction === 'idle' || currentAction === 'walk') {
        petEl.style.transform = 'scaleX(' + facing + ') rotate(-5deg)';
      }
    });
    petEl.addEventListener('mouseleave', () => {
      if (currentAction === 'idle' || currentAction === 'walk') {
        petEl.style.transform = 'scaleX(' + facing + ')';
      }
    });
    zone.appendChild(petEl);

    // Облачко "Z-z-z" при сне
    bubbleEl = document.createElement('div');
    bubbleEl.style.cssText = [
      'position: absolute',
      'left: 170px',
      'bottom: 100px',
      'font-size: 18px',
      'font-weight: 700',
      'color: #4a2a00',
      'opacity: 0',
      'transition: opacity 0.3s',
      'pointer-events: none',
      'text-shadow: 0 1px 3px rgba(255,255,255,0.8)'
    ].join(';');
    bubbleEl.textContent = 'z z z';
    zone.appendChild(bubbleEl);

    document.body.appendChild(zone);

    // Правый клик по зоне — контекстное меню
    zone.addEventListener('contextmenu', function (e) {
      if (e.target === petEl || petEl.contains(e.target) || e.target === houseEl || e.target === bowlEl || e.target === ballEl) {
        e.preventDefault();
        showPetMenu(e.clientX, e.clientY);
      }
    });
  }

  // === Клик по питомцу ===
  function onPetClick(e) {
    e.stopPropagation();
    if (currentAction === 'sleep') {
      // Разбудить
      bubbleEl.style.opacity = '0';
      doAction('idle');
      return;
    }
    // Подпрыгнуть
    var origTransform = petEl.style.transform || ('scaleX(' + facing + ')');
    petEl.style.transform = origTransform + ' translateY(-20px)';
    setTimeout(function () {
      petEl.style.transform = origTransform;
    }, 250);
  }

  // === Движение к точке ===
  function moveTo(targetX, callback) {
    if (!petEl) return;
    targetX = Math.max(40, Math.min(260, targetX));
    facing = targetX > petX ? 1 : -1;
    petX = targetX;
    petEl.style.left = targetX + 'px';
    petEl.style.transform = 'scaleX(' + facing + ')';
    if (callback) {
      clearTimeout(moveTimer);
      moveTimer = setTimeout(callback, 2100);
    }
  }

  // === Действия ===
  function doAction(action, callback) {
    if (!petEl) return;
    currentAction = action;
    clearTimeout(actionTimer);

    if (action === 'idle') {
      petEl.style.transform = 'scaleX(' + facing + ')';
      petEl.style.bottom = '20px';
      ballEl.style.display = 'none';
      bubbleEl.style.opacity = '0';
      actionTimer = setTimeout(function () {
        // Случайно выбрать следующее действие
        scheduleNextAction();
      }, 3000 + Math.random() * 4000);
      if (callback) callback();
    }

    else if (action === 'walk') {
      var targetX = 60 + Math.random() * 180;
      moveTo(targetX, function () {
        scheduleNextAction();
      });
    }

    else if (action === 'eat') {
      // Идём к миске
      moveTo(230, function () {
        // Наклон к миске
        petEl.style.transform = 'scaleX(' + facing + ') rotate(-25deg) translateY(-5px)';
        actionTimer = setTimeout(function () {
          petEl.style.transform = 'scaleX(' + facing + ')';
          // Немного постоять
          actionTimer = setTimeout(function () {
            doAction('idle');
          }, 2000);
        }, 6000);
      });
    }

    else if (action === 'play') {
      // Показать мяч
      ballEl.style.display = 'block';
      ballEl.style.left = (80 + Math.random() * 140) + 'px';
      ballEl.style.bottom = (20 + Math.random() * 30) + 'px';
      ballEl.style.transform = 'translateY(0)';

      // Питомец бежит к мячу
      var ballX = parseInt(ballEl.style.left, 10) + 12;
      moveTo(ballX - 20, function () {
        // Питомец "пинает" мяч
        ballEl.style.transform = 'translateY(-30px) rotate(180deg)';
        setTimeout(function () {
          ballEl.style.transform = 'translateY(0) rotate(360deg)';
        }, 300);
        setTimeout(function () {
          // Ещё раз
          ballEl.style.transform = 'translateY(-25px) rotate(180deg)';
          setTimeout(function () {
            ballEl.style.transform = 'translateY(0) rotate(360deg)';
          }, 300);
        }, 700);
        setTimeout(function () {
          ballEl.style.display = 'none';
          doAction('idle');
        }, 3000);
      });
    }

    else if (action === 'sleep') {
      // Идём к будке/дивану
      moveTo(40, function () {
        petEl.style.transform = 'scaleX(' + facing + ') rotate(-90deg) translateY(10px)';
        bubbleEl.style.opacity = '1';
        // Проснуться через 20–30 секунд
        actionTimer = setTimeout(function () {
          bubbleEl.style.opacity = '0';
          petEl.style.transform = 'scaleX(' + facing + ')';
          doAction('idle');
        }, 20000 + Math.random() * 10000);
      });
    }
  }

  // === Планировщик: случайно выбираем действие ===
  function scheduleNextAction() {
    var r = Math.random();
    if (r < 0.35) {
      // idle
      doAction('idle');
    } else if (r < 0.6) {
      // walk
      doAction('walk');
    } else if (r < 0.78) {
      // eat
      doAction('eat');
    } else if (r < 0.92) {
      // play
      doAction('play');
    } else {
      // sleep
      doAction('sleep');
    }
  }

  // === Контекстное меню ===
  function showPetMenu(x, y) {
    var old = document.getElementById('kizamia-pet-menu');
    if (old) old.remove();

    var menu = document.createElement('div');
    menu.id = 'kizamia-pet-menu';
    menu.style.cssText = [
      'position: fixed',
      'left: ' + x + 'px',
      'top: ' + y + 'px',
      'background: #fff',
      'border: 1px solid #ddd',
      'border-radius: 10px',
      'box-shadow: 0 8px 24px rgba(0,0,0,0.15)',
      'padding: 6px',
      'z-index: 99999',
      'font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      'font-size: 14px',
      'min-width: 180px'
    ].join(';');

    function addItem(label, onClick) {
      var btn = document.createElement('button');
      btn.style.cssText = [
        'display: block',
        'width: 100%',
        'padding: 8px 12px',
        'background: transparent',
        'border: none',
        'text-align: left',
        'cursor: pointer',
        'border-radius: 6px',
        'font-size: 14px',
        'color: #222',
        'font-family: inherit'
      ].join(';');
      btn.textContent = label;
      btn.addEventListener('mouseenter', function () { btn.style.background = '#f5f5f5'; });
      btn.addEventListener('mouseleave', function () { btn.style.background = 'transparent'; });
      btn.addEventListener('click', function () {
        menu.remove();
        onClick();
      });
      menu.appendChild(btn);
    }

    addItem('👋 Погладить', function () {
      if (currentAction === 'sleep') {
        bubbleEl.style.opacity = '0';
        doAction('idle');
        return;
      }
      onPetClick({ stopPropagation: function () {} });
    });

    addItem('✏️ Переименовать', function () {
      var newName = prompt('Как зовут питомца?', state.name);
      if (newName && newName.trim()) {
        state.name = newName.trim().slice(0, 20);
        savePet(state);
        petEl.title = state.name;
      }
    });

    addItem('🔄 Сменить питомца', function () {
      state.type = state.type === 'cat' ? 'dog' : 'cat';
      savePet(state);
      // Перерисовать
      petEl.innerHTML = state.type === 'cat' ? svgCat() : svgDog();
      houseEl.innerHTML = state.type === 'cat' ? svgSofa() : svgHouse();
    });

    addItem('👁️ Убрать с экрана', function () {
      zone.style.display = 'none';
      localStorage.setItem(STORAGE_KEY + '_hidden', '1');
    });

    document.body.appendChild(menu);

    setTimeout(function () {
      document.addEventListener('click', function hideMenu(e) {
        if (!menu.contains(e.target)) {
          menu.remove();
          document.removeEventListener('click', hideMenu);
        }
      });
    }, 0);
  }

  // === Запуск ===
  function init() {
    state = loadPet();
    if (!state) {
      console.warn('[economy-pet] питомец не найден в localStorage');
      return;
    }

    // Если пользователь скрыл питомца — не показываем, но оставляем возможность вернуть
    if (localStorage.getItem(STORAGE_KEY + '_hidden') === '1') {
      return;
    }

    buildZone();
    doAction('idle');

    // Если окно ресайзится и стало <768 — скрываем
    window.addEventListener('resize', function () {
      if (window.innerWidth < 768) {
        if (zone) zone.style.display = 'none';
      } else {
        if (zone) zone.style.display = 'block';
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  global.KizamiaPet = {
    reload: function () {
      if (zone) zone.remove();
      zone = null;
      init();
    },
    hide: function () {
      if (zone) zone.style.display = 'none';
      localStorage.setItem(STORAGE_KEY + '_hidden', '1');
    },
    show: function () {
      localStorage.removeItem(STORAGE_KEY + '_hidden');
      if (!zone) init();
      else zone.style.display = 'block';
    }
  };
})(typeof window !== 'undefined' ? window : this);
