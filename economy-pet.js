/* kizamia-economy/economy-pet.js — v3
 * Питомец в своей зоне. Собака выглядывает из будки, кошка лежит на диване.
 * Глаза следят за курсором, голова двигается с параллаксом, моргание.
 * У кошки: хвост двигается, тело дышит.
 */
(function (global) {
  'use strict';

  if (!global.KizamiaEconomy) {
    console.warn('[economy-pet] economy.js не подключён');
    return;
  }
  var E = global.KizamiaEconomy;
  if (!E.hasItem('pet')) return;
  if (window.innerWidth < 768) return;

  var STORAGE_KEY = 'kizamia_pet_v1';

  var state = null;
  var zone = null;
  var petRoot = null;
  var eyes = [];

  // === Стили (вставляются один раз) ===
  var STYLES_ID = 'kizamia-pet-styles-v3';
  function injectStyles() {
    if (document.getElementById(STYLES_ID)) return;
    var style = document.createElement('style');
    style.id = STYLES_ID;
    style.textContent = `
      .kz-pet-svg { width: 100%; height: 100%; display: block; overflow: visible; }

      /* === Моргание === */
      .kz-pet-eyelid {
        transform-origin: center;
        transform: scaleY(0);
        animation: kz-blink 4.5s ease-in-out infinite;
      }
      .kz-pet-eyelid-b {
        transform-origin: center;
        transform: scaleY(0);
        animation: kz-blink 4.5s ease-in-out infinite 0.1s;
      }
      @keyframes kz-blink {
        0%, 90%, 100% { transform: scaleY(0); }
        93% { transform: scaleY(1); }
        95% { transform: scaleY(1); }
        97% { transform: scaleY(0); }
      }

      /* === Дыхание тела === */
      .kz-pet-body-breathe {
        animation: kz-breathe 3.5s ease-in-out infinite;
        transform-origin: 50% 95%;
      }
      @keyframes kz-breathe {
        0%, 100% { transform: scale(1, 1); }
        50% { transform: scale(1.02, 1.04); }
      }

      /* === Хвост кошки === */
      .kz-pet-tail-sway {
        animation: kz-tail-sway 2.8s ease-in-out infinite;
        transform-origin: 25% 80%;
      }
      @keyframes kz-tail-sway {
        0%, 100% { transform: rotate(-4deg); }
        50% { transform: rotate(6deg); }
      }

      /* === Голова: плавный параллакс (пользовательский transform задаётся через JS) === */
      .kz-pet-head {
        transition: transform 0.15s ease-out;
        transform-origin: 50% 90%;
      }

      /* === Уши дёргаются === */
      .kz-pet-ear-left {
        animation: kz-ear-twitch 6s ease-in-out infinite;
        transform-origin: 60% 90%;
      }
      .kz-pet-ear-right {
        animation: kz-ear-twitch 6s ease-in-out infinite 3s;
        transform-origin: 40% 90%;
      }
      @keyframes kz-ear-twitch {
        0%, 88%, 100% { transform: rotate(0deg); }
        90% { transform: rotate(-6deg); }
        94% { transform: rotate(3deg); }
      }

      /* === Нос сопит === */
      .kz-pet-nose {
        animation: kz-nose-twitch 2s ease-in-out infinite;
      }
      @keyframes kz-nose-twitch {
        0%, 85%, 100% { transform: translateY(0); }
        90% { transform: translateY(-0.5px); }
      }
    `;
    document.head.appendChild(style);
  }

  // === SVG: СОБАКА В БУДКЕ ===
  function svgDogInHouse() {
    return `<svg viewBox="0 0 320 220" class="kz-pet-svg" xmlns="http://www.w3.org/2000/svg">

      <!-- Пол/трава -->
      <ellipse cx="160" cy="212" rx="150" ry="6" fill="rgba(0,0,0,0.12)"/>

      <!-- БУДКА -->
      <g class="kz-house">
        <!-- Деревянная основа -->
        <rect x="40" y="100" width="240" height="110" rx="4" fill="#8b5a2b" stroke="#5d4037" stroke-width="3"/>
        <!-- Доски на стене -->
        <line x1="40" y1="120" x2="280" y2="120" stroke="#5d4037" stroke-width="1.5" opacity="0.4"/>
        <line x1="40" y1="140" x2="280" y2="140" stroke="#5d4037" stroke-width="1.5" opacity="0.4"/>
        <line x1="40" y1="160" x2="280" y2="160" stroke="#5d4037" stroke-width="1.5" opacity="0.4"/>
        <line x1="40" y1="180" x2="280" y2="180" stroke="#5d4037" stroke-width="1.5" opacity="0.4"/>

        <!-- Крыша (треугольник) -->
        <path d="M 20 100 L 160 20 L 300 100 Z" fill="#a0522d" stroke="#5d4037" stroke-width="3" stroke-linejoin="round"/>
        <path d="M 40 100 L 160 30 L 280 100" fill="none" stroke="#6b4c1a" stroke-width="1.5" opacity="0.5"/>
        <!-- Черепица -->
        <path d="M 60 85 Q 80 80 100 85" fill="none" stroke="#6b4c1a" stroke-width="1.5"/>
        <path d="M 120 75 Q 140 70 160 75" fill="none" stroke="#6b4c1a" stroke-width="1.5"/>
        <path d="M 200 80 Q 220 75 240 80" fill="none" stroke="#6b4c1a" stroke-width="1.5"/>

        <!-- Вход (арка) -->
        <path d="M 110 210 L 110 140 Q 110 100 160 100 Q 210 100 210 140 L 210 210 Z" fill="#2b1810" stroke="#3a2820" stroke-width="2"/>
        <path d="M 115 210 L 115 142 Q 115 105 160 105 Q 205 105 205 142 L 205 210" fill="none" stroke="#1a0f08" stroke-width="2"/>

        <!-- Тень внутри будки -->
        <ellipse cx="160" cy="200" rx="50" ry="8" fill="rgba(0,0,0,0.4)"/>

        <!-- Миска перед будкой -->
        <g transform="translate(230, 190)">
          <ellipse cx="0" cy="18" rx="28" ry="4" fill="rgba(0,0,0,0.2)"/>
          <path d="M -22 0 Q -22 18 0 18 Q 22 18 22 0 Z" fill="#e0e0e0" stroke="#666" stroke-width="2"/>
          <ellipse cx="0" cy="0" rx="22" ry="5" fill="#a68013" stroke="#666" stroke-width="2"/>
          <!-- Косточка в миске -->
          <path d="M -8 0 Q -8 -4 -4 -4 Q 0 -4 0 0 Q 0 -4 4 -4 Q 8 -4 8 0 Q 8 2 4 2 L -4 2 Q -8 2 -8 0 Z" fill="#f5e6c8" stroke="#a68013" stroke-width="0.8"/>
        </g>
      </g>

      <!-- СОБАКА (голова торчит из будки) -->
      <g class="kz-pet-head" id="kz-pet-head">

        <!-- Тело/шея внутри будки (только верхняя часть видна) -->
        <ellipse cx="160" cy="185" rx="32" ry="20" fill="#daa520"/>
        <ellipse cx="160" cy="185" rx="32" ry="20" fill="none" stroke="#6b4c1a" stroke-width="2"/>

        <!-- ГОЛОВА -->
        <g class="kz-pet-head-group">

          <!-- Уши (висячие) -->
          <g class="kz-pet-ear-left">
            <path d="M 128 135 Q 115 145 118 168 Q 120 178 128 175 Q 131 165 130 145 Z" fill="#a68013" stroke="#6b4c1a" stroke-width="2" stroke-linejoin="round"/>
            <path d="M 128 142 Q 123 152 124 165" stroke="#7a5c14" stroke-width="1" fill="none" opacity="0.5"/>
          </g>
          <g class="kz-pet-ear-right">
            <path d="M 192 135 Q 205 145 202 168 Q 200 178 192 175 Q 189 165 190 145 Z" fill="#a68013" stroke="#6b4c1a" stroke-width="2" stroke-linejoin="round"/>
            <path d="M 192 142 Q 197 152 196 165" stroke="#7a5c14" stroke-width="1" fill="none" opacity="0.5"/>
          </g>

          <!-- Морда -->
          <ellipse cx="160" cy="150" rx="38" ry="34" fill="#daa520" stroke="#6b4c1a" stroke-width="2.5"/>
          <!-- Светлая часть морды -->
          <ellipse cx="160" cy="165" rx="24" ry="16" fill="#e8c158"/>
          <!-- Пятно на лбу -->
          <ellipse cx="160" cy="128" rx="8" ry="6" fill="#c09020" opacity="0.6"/>

          <!-- Брови -->
          <path d="M 135 132 Q 142 128 148 131" stroke="#6b4c1a" stroke-width="2" fill="none" stroke-linecap="round"/>
          <path d="M 172 131 Q 178 128 185 132" stroke="#6b4c1a" stroke-width="2" fill="none" stroke-linecap="round"/>

          <!-- ГЛАЗА -->
          <g class="kz-pet-eye-left">
            <ellipse cx="142" cy="147" rx="9" ry="10" fill="#fff" stroke="#6b4c1a" stroke-width="1.8"/>
            <ellipse class="kz-pet-pupil" cx="142" cy="147" rx="5" ry="6" fill="#2b2018"/>
            <circle cx="140" cy="144" r="2" fill="#fff" opacity="0.9"/>
            <circle cx="145" cy="150" r="1" fill="#fff" opacity="0.6"/>
            <ellipse class="kz-pet-eyelid" cx="142" cy="147" rx="10" ry="11" fill="#daa520"/>
          </g>
          <g class="kz-pet-eye-right">
            <ellipse cx="178" cy="147" rx="9" ry="10" fill="#fff" stroke="#6b4c1a" stroke-width="1.8"/>
            <ellipse class="kz-pet-pupil" cx="178" cy="147" rx="5" ry="6" fill="#2b2018"/>
            <circle cx="176" cy="144" r="2" fill="#fff" opacity="0.9"/>
            <circle cx="181" cy="150" r="1" fill="#fff" opacity="0.6"/>
            <ellipse class="kz-pet-eyelid-b" cx="178" cy="147" rx="10" ry="11" fill="#daa520"/>
          </g>

          <!-- Румянец -->
          <ellipse cx="128" cy="160" rx="5" ry="3" fill="#f5a3a3" opacity="0.5"/>
          <ellipse cx="192" cy="160" rx="5" ry="3" fill="#f5a3a3" opacity="0.5"/>

          <!-- Нос -->
          <ellipse class="kz-pet-nose" cx="160" cy="165" rx="9" ry="7" fill="#2b2018"/>
          <ellipse cx="158" cy="163" rx="2" ry="1.2" fill="#666" opacity="0.8"/>

          <!-- Рот -->
          <path d="M 160 172 Q 155 178 148 176" stroke="#6b4c1a" stroke-width="2" fill="none" stroke-linecap="round"/>
          <path d="M 160 172 Q 165 178 172 176" stroke="#6b4c1a" stroke-width="2" fill="none" stroke-linecap="round"/>

          <!-- Язык (высунут чуть-чуть) -->
          <ellipse cx="160" cy="180" rx="5" ry="3.5" fill="#f5a3a3" opacity="0.85"/>
          <line x1="160" y1="178" x2="160" y2="182" stroke="#e88080" stroke-width="0.8"/>
        </g>
      </g>
    </svg>`;
  }

  // === SVG: КОШКА НА ДИВАНЕ ===
  function svgCatOnSofa() {
    return `<svg viewBox="0 0 320 220" class="kz-pet-svg" xmlns="http://www.w3.org/2000/svg">

      <ellipse cx="160" cy="212" rx="150" ry="6" fill="rgba(0,0,0,0.12)"/>

      <!-- ДИВАН -->
      <g class="kz-sofa">
        <!-- Тень -->
        <ellipse cx="160" cy="205" rx="130" ry="5" fill="rgba(0,0,0,0.2)"/>

        <!-- Спинка -->
        <rect x="40" y="80" width="240" height="50" rx="10" fill="#c71585" stroke="#8b0e5f" stroke-width="3"/>
        <!-- Подушка спинки -->
        <path d="M 55 90 Q 160 85 265 90 L 265 115 Q 160 110 55 115 Z" fill="#db3a8e" opacity="0.7"/>

        <!-- Сиденье -->
        <rect x="40" y="125" width="240" height="55" rx="10" fill="#c71585" stroke="#8b0e5f" stroke-width="3"/>
        <!-- Подушки сиденья -->
        <rect x="50" y="130" width="100" height="45" rx="6" fill="#f4a460" opacity="0.5"/>
        <rect x="170" y="130" width="100" height="45" rx="6" fill="#f4a460" opacity="0.5"/>

        <!-- Подлокотники -->
        <rect x="20" y="105" width="35" height="75" rx="12" fill="#db3a8e" stroke="#8b0e5f" stroke-width="3"/>
        <rect x="265" y="105" width="35" height="75" rx="12" fill="#db3a8e" stroke="#8b0e5f" stroke-width="3"/>

        <!-- Ножки -->
        <rect x="45" y="180" width="10" height="25" rx="2" fill="#5d4037"/>
        <rect x="265" y="180" width="10" height="25" rx="2" fill="#5d4037"/>

        <!-- Миска на полу -->
        <g transform="translate(60, 200)">
          <ellipse cx="0" cy="12" rx="24" ry="3" fill="rgba(0,0,0,0.2)"/>
          <path d="M -18 0 Q -18 12 0 12 Q 18 12 18 0 Z" fill="#e0e0e0" stroke="#666" stroke-width="2"/>
          <ellipse cx="0" cy="0" rx="18" ry="4" fill="#e8a87c" stroke="#666" stroke-width="2"/>
          <!-- Рыбка -->
          <path d="M -6 -1 L 4 -1 L 8 -3 L 8 1 L 4 -1 Z" fill="#7fb8d6" stroke="#4a7a99" stroke-width="0.6"/>
        </g>
      </g>

      <!-- КОШКА (лежит на диване) -->
      <g class="kz-pet-head" id="kz-pet-head">

        <!-- Тело (сзади, лежит) -->
        <g class="kz-pet-body-breathe">
          <ellipse cx="170" cy="155" rx="70" ry="32" fill="#f4a460" stroke="#8b5a2b" stroke-width="2.5"/>
          <!-- Полоски -->
          <path d="M 130 140 Q 140 145 135 158" stroke="#c9843d" stroke-width="2.5" fill="none" stroke-linecap="round"/>
          <path d="M 150 138 Q 160 143 155 156" stroke="#c9843d" stroke-width="2.5" fill="none" stroke-linecap="round"/>
          <path d="M 180 138 Q 190 143 185 156" stroke="#c9843d" stroke-width="2.5" fill="none" stroke-linecap="round"/>
          <path d="M 205 140 Q 215 145 210 158" stroke="#c9843d" stroke-width="2.5" fill="none" stroke-linecap="round"/>
          <!-- Задние лапы (поджаты) -->
          <ellipse cx="220" cy="180" rx="22" ry="10" fill="#e6a15c" stroke="#8b5a2b" stroke-width="2"/>
          <!-- Передние лапы (вытянуты вперёд) -->
          <ellipse cx="115" cy="178" rx="20" ry="9" fill="#f4a460" stroke="#8b5a2b" stroke-width="2"/>
          <path d="M 105 178 L 125 178" stroke="#c9843d" stroke-width="1" opacity="0.5"/>
        </g>

        <!-- ХВОСТ -->
        <g class="kz-pet-tail-sway">
          <path d="M 230 160 Q 260 155 275 140 Q 285 125 275 115" stroke="#f4a460" stroke-width="8" fill="none" stroke-linecap="round"/>
          <path d="M 230 160 Q 260 155 275 140 Q 285 125 275 115" stroke="#8b5a2b" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.4"/>
          <!-- Кончик хвоста -->
          <circle cx="275" cy="115" r="5" fill="#e6a15c" stroke="#8b5a2b" stroke-width="1.5"/>
        </g>

        <!-- ГОЛОВА -->
        <g class="kz-pet-head-group">

          <!-- Уши -->
          <g class="kz-pet-ear-left">
            <path d="M 90 120 L 80 88 L 110 112 Z" fill="#f4a460" stroke="#8b5a2b" stroke-width="2.5" stroke-linejoin="round"/>
            <path d="M 92 118 L 86 98 L 105 112 Z" fill="#fbd2a8" opacity="0.7"/>
          </g>
          <g class="kz-pet-ear-right">
            <path d="M 140 120 L 150 88 L 120 112 Z" fill="#f4a460" stroke="#8b5a2b" stroke-width="2.5" stroke-linejoin="round"/>
            <path d="M 138 118 L 144 98 L 125 112 Z" fill="#fbd2a8" opacity="0.7"/>
          </g>

          <!-- Морда -->
          <ellipse cx="115" cy="145" rx="42" ry="36" fill="#f4a460" stroke="#8b5a2b" stroke-width="2.5"/>
          <!-- Светлая часть морды -->
          <ellipse cx="115" cy="158" rx="26" ry="18" fill="#fbd2a8"/>
          <!-- Полоска на лбу -->
          <path d="M 110 118 L 115 130 L 120 118" stroke="#c9843d" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>

          <!-- Брови -->
          <path d="M 90 130 Q 96 127 102 130" stroke="#8b5a2b" stroke-width="1.5" fill="none" stroke-linecap="round"/>
          <path d="M 128 130 Q 134 127 140 130" stroke="#8b5a2b" stroke-width="1.5" fill="none" stroke-linecap="round"/>

          <!-- ГЛАЗА -->
          <g class="kz-pet-eye-left">
            <ellipse cx="100" cy="143" rx="8" ry="9" fill="#7dc242" stroke="#2b2018" stroke-width="1.5"/>
            <ellipse class="kz-pet-pupil" cx="100" cy="143" rx="3" ry="7" fill="#1a1a1a"/>
            <circle cx="98" cy="140" r="1.8" fill="#fff" opacity="0.95"/>
            <circle cx="102" cy="146" r="0.8" fill="#fff" opacity="0.6"/>
            <ellipse class="kz-pet-eyelid" cx="100" cy="143" rx="9" ry="10" fill="#f4a460"/>
          </g>
          <g class="kz-pet-eye-right">
            <ellipse cx="130" cy="143" rx="8" ry="9" fill="#7dc242" stroke="#2b2018" stroke-width="1.5"/>
            <ellipse class="kz-pet-pupil" cx="130" cy="143" rx="3" ry="7" fill="#1a1a1a"/>
            <circle cx="128" cy="140" r="1.8" fill="#fff" opacity="0.95"/>
            <circle cx="132" cy="146" r="0.8" fill="#fff" opacity="0.6"/>
            <ellipse class="kz-pet-eyelid-b" cx="130" cy="143" rx="9" ry="10" fill="#f4a460"/>
          </g>

          <!-- Румянец -->
          <ellipse cx="86" cy="156" rx="6" ry="3" fill="#f5a3a3" opacity="0.55"/>
          <ellipse cx="144" cy="156" rx="6" ry="3" fill="#f5a3a3" opacity="0.55"/>

          <!-- Нос -->
          <path class="kz-pet-nose" d="M 110 160 L 120 160 L 115 164 Z" fill="#c9757d"/>
          <path d="M 110 160 L 120 160 L 115 164 Z" fill="none" stroke="#8b5a2b" stroke-width="0.8"/>

          <!-- Рот -->
          <path d="M 115 164 Q 111 170 107 168" stroke="#8b5a2b" stroke-width="1.8" fill="none" stroke-linecap="round"/>
          <path d="M 115 164 Q 119 170 123 168" stroke="#8b5a2b" stroke-width="1.8" fill="none" stroke-linecap="round"/>

          <!-- Усы -->
          <line x1="60" y1="157" x2="82" y2="159" stroke="#8b5a2b" stroke-width="1.2" stroke-linecap="round"/>
          <line x1="60" y1="165" x2="82" y2="163" stroke="#8b5a2b" stroke-width="1.2" stroke-linecap="round"/>
          <line x1="170" y1="157" x2="148" y2="159" stroke="#8b5a2b" stroke-width="1.2" stroke-linecap="round"/>
          <line x1="170" y1="165" x2="148" y2="163" stroke="#8b5a2b" stroke-width="1.2" stroke-linecap="round"/>
        </g>
      </g>
    </svg>`;
  }

  // === Загрузка ===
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
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(pet)); } catch (e) {}
  }

  // === Создание зоны ===
  function buildZone() {
    injectStyles();

    zone = document.createElement('div');
    zone.id = 'kizamia-pet-zone';
    zone.style.cssText = [
      'position: fixed', 'left: 16px', 'bottom: 16px',
      'width: 320px', 'height: 220px',
      'pointer-events: none', 'z-index: 50',
      'overflow: visible', 'user-select: none',
      'font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    ].join(';');

    petRoot = document.createElement('div');
    petRoot.style.cssText = [
      'position: absolute', 'inset: 0',
      'pointer-events: auto', 'cursor: pointer'
    ].join(';');
    petRoot.innerHTML = state.type === 'cat' ? svgCatOnSofa() : svgDogInHouse();
    petRoot.title = state.name;
    zone.appendChild(petRoot);

    document.body.appendChild(zone);

    // Собираем глаза и голову для отслеживания курсора
    eyes = petRoot.querySelectorAll('.kz-pet-pupil');
    var head = petRoot.querySelector('#kz-pet-head');

    // Слушаем движение мыши
    document.addEventListener('mousemove', function (e) {
      if (!head) return;
      var rect = petRoot.getBoundingClientRect();
      var headRect = head.getBoundingClientRect();

      // Центр головы
      var headCx = headRect.left + headRect.width / 2;
      var headCy = headRect.top + headRect.height / 2;

      // Расстояние до курсора (нормализованное -1..1)
      var dx = (e.clientX - headCx) / (window.innerWidth / 2);
      var dy = (e.clientY - headCy) / (window.innerHeight / 2);

      // Ограничиваем ±1
      dx = Math.max(-1, Math.min(1, dx));
      dy = Math.max(-1, Math.min(1, dy));

      // Голова: параллакс (сдвиг + лёгкий поворот)
      var headDx = dx * 4;      // до 4px сдвиг
      var headDy = dy * 3;      // до 3px сдвиг
      var headRot = dx * 2.5;   // до 2.5° поворот
      head.style.transform = 'translate(' + headDx + 'px, ' + headDy + 'px) rotate(' + headRot + 'deg)';

      // Зрачки: бегают сильнее (до ±3px)
      eyes.forEach(function (eye) {
        eye.style.transform = 'translate(' + (dx * 3) + 'px, ' + (dy * 3) + 'px)';
      });
    });

    // Контекстное меню
    petRoot.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      showPetMenu(e.clientX, e.clientY);
    });

    // Клик по питомцу — «погладить»
    petRoot.addEventListener('click', onPetClick);
  }

  // === Клик ===
  function onPetClick(e) {
    // Лёгкий «подскок» головы
    var head = petRoot.querySelector('#kz-pet-head');
    if (!head) return;
    var orig = head.style.transform || '';
    head.style.transition = 'transform 0.15s ease-out';
    head.style.transform = orig + ' scale(1.04)';
    setTimeout(function () {
      head.style.transform = orig;
    }, 200);

    // Сердечки
    spawnHearts(e.clientX, e.clientY);
  }

  // === Сердечки при клике ===
  function spawnHearts(x, y) {
    for (var i = 0; i < 4; i++) {
      (function (idx) {
        setTimeout(function () {
          var heart = document.createElement('div');
          heart.textContent = '❤️';
          heart.style.cssText = [
            'position: fixed',
            'left: ' + (x - 10 + (Math.random() - 0.5) * 30) + 'px',
            'top: ' + (y - 20) + 'px',
            'font-size: ' + (12 + Math.random() * 8) + 'px',
            'pointer-events: none',
            'z-index: 99999',
            'opacity: 1',
            'transition: transform 1.2s ease-out, opacity 1.2s ease-out'
          ].join(';');
          document.body.appendChild(heart);
          requestAnimationFrame(function () {
            heart.style.transform = 'translate(' + ((Math.random() - 0.5) * 40) + 'px, -80px) scale(1.4)';
            heart.style.opacity = '0';
          });
          setTimeout(function () { heart.remove(); }, 1300);
        }, idx * 100);
      })(i);
    }
  }

  // === Меню ===
  function showPetMenu(x, y) {
    var old = document.getElementById('kizamia-pet-menu');
    if (old) old.remove();

    var menu = document.createElement('div');
    menu.id = 'kizamia-pet-menu';
    menu.style.cssText = [
      'position: fixed', 'left: ' + x + 'px', 'top: ' + y + 'px',
      'background: #fff', 'border: 1px solid #ddd', 'border-radius: 10px',
      'box-shadow: 0 8px 24px rgba(0,0,0,0.15)', 'padding: 6px',
      'z-index: 99999',
      'font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      'font-size: 14px', 'min-width: 180px'
    ].join(';');

    function addItem(label, onClick) {
      var btn = document.createElement('button');
      btn.style.cssText = [
        'display: block', 'width: 100%', 'padding: 8px 12px',
        'background: transparent', 'border: none', 'text-align: left',
        'cursor: pointer', 'border-radius: 6px', 'font-size: 14px',
        'color: #222', 'font-family: inherit'
      ].join(';');
      btn.textContent = label;
      btn.addEventListener('mouseenter', function () { btn.style.background = '#f5f5f5'; });
      btn.addEventListener('mouseleave', function () { btn.style.background = 'transparent'; });
      btn.addEventListener('click', function () { menu.remove(); onClick(); });
      menu.appendChild(btn);
    }

    addItem('✏️ Переименовать', function () {
      var newName = prompt('Как зовут питомца?', state.name);
      if (newName && newName.trim()) {
        state.name = newName.trim().slice(0, 20);
        savePet(state);
        petRoot.title = state.name;
      }
    });

    addItem('🔄 Сменить питомца', function () {
      state.type = state.type === 'cat' ? 'dog' : 'cat';
      savePet(state);
      petRoot.innerHTML = state.type === 'cat' ? svgCatOnSofa() : svgDogInHouse();
      eyes = petRoot.querySelectorAll('.kz-pet-pupil');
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
    if (localStorage.getItem(STORAGE_KEY + '_hidden') === '1') return;

    buildZone();

    window.addEventListener('resize', function () {
      if (!zone) return;
      if (window.innerWidth < 768) zone.style.display = 'none';
      else zone.style.display = 'block';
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
