/* kizamia-economy/economy-pet.js — v3.4
 * Питомец в своей зоне. Собака выглядывает из будки, кошка лежит на диване.
 * Глаза следят за курсором, голова двигается с параллаксом, моргание.
 * У кошки: хвост двигается плавно и с малой амплитудой.
 * У собаки: добавлены передние лапы.
 * ИСПРАВЛЕНО: Кот поднят ещё выше, теперь лежит прямо на подушке дивана.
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
  var mouseMoveHandler = null;

  // === Стили (вставляются один раз) ===
  var STYLES_ID = 'kizamia-pet-styles-v3';
  function injectStyles() {
    if (document.getElementById(STYLES_ID)) return;
    var style = document.createElement('style');
    style.id = STYLES_ID;
    style.textContent = `
      .kz-pet-svg { width: 100%; height: 100%; display: block; overflow: visible; }

      /* === Моргание === */
      .kz-pet-eyelid { transform-origin: center; transform: scaleY(0); animation: kz-blink 4.5s ease-in-out infinite; }
      .kz-pet-eyelid-b { transform-origin: center; transform: scaleY(0); animation: kz-blink 4.5s ease-in-out infinite 0.1s; }
      @keyframes kz-blink {
        0%, 90%, 100% { transform: scaleY(0); }
        93% { transform: scaleY(1); }
        95% { transform: scaleY(1); }
        97% { transform: scaleY(0); }
      }

      /* === Хвост кошки (замедлен и уменьшена амплитуда) === */
      .kz-pet-tail-sway { 
        animation: kz-tail-sway 4.5s ease-in-out infinite; 
        transform-origin: 25% 80%; 
      }
      @keyframes kz-tail-sway {
        0%, 100% { transform: rotate(-2deg); }
        50% { transform: rotate(3deg); }
      }

      /* === Голова: плавный параллакс === */
      .kz-pet-head { transition: transform 0.15s ease-out; transform-origin: 50% 90%; }

      /* === Уши дёргаются === */
      .kz-pet-ear-left { animation: kz-ear-twitch 6s ease-in-out infinite; transform-origin: 60% 90%; }
      .kz-pet-ear-right { animation: kz-ear-twitch 6s ease-in-out infinite 3s; transform-origin: 40% 90%; }
      @keyframes kz-ear-twitch {
        0%, 88%, 100% { transform: rotate(0deg); }
        90% { transform: rotate(-6deg); }
        94% { transform: rotate(3deg); }
      }

      /* === Нос сопит === */
      .kz-pet-nose { animation: kz-nose-twitch 2s ease-in-out infinite; }
      @keyframes kz-nose-twitch {
        0%, 85%, 100% { transform: translateY(0); }
        90% { transform: translateY(-0.5px); }
      }
    `;
    document.head.appendChild(style);
  }

  // === SVG: СОБАКА В БУДКЕ (с добавленными лапами) ===
  function svgDogInHouse() {
    return `<svg viewBox="0 0 320 220" class="kz-pet-svg" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="160" cy="212" rx="150" ry="6" fill="rgba(0,0,0,0.12)"/>
      <g class="kz-house">
        <rect x="40" y="100" width="240" height="110" rx="4" fill="#8b5a2b" stroke="#5d4037" stroke-width="3"/>
        <line x1="40" y1="120" x2="280" y2="120" stroke="#5d4037" stroke-width="1.5" opacity="0.4"/>
        <line x1="40" y1="140" x2="280" y2="140" stroke="#5d4037" stroke-width="1.5" opacity="0.4"/>
        <line x1="40" y1="160" x2="280" y2="160" stroke="#5d4037" stroke-width="1.5" opacity="0.4"/>
        <line x1="40" y1="180" x2="280" y2="180" stroke="#5d4037" stroke-width="1.5" opacity="0.4"/>
        <path d="M 20 100 L 160 20 L 300 100 Z" fill="#a0522d" stroke="#5d4037" stroke-width="3" stroke-linejoin="round"/>
        <path d="M 40 100 L 160 30 L 280 100" fill="none" stroke="#6b4c1a" stroke-width="1.5" opacity="0.5"/>
        <path d="M 60 85 Q 80 80 100 85" fill="none" stroke="#6b4c1a" stroke-width="1.5"/>
        <path d="M 120 75 Q 140 70 160 75" fill="none" stroke="#6b4c1a" stroke-width="1.5"/>
        <path d="M 200 80 Q 220 75 240 80" fill="none" stroke="#6b4c1a" stroke-width="1.5"/>
        <path d="M 110 210 L 110 140 Q 110 100 160 100 Q 210 100 210 140 L 210 210 Z" fill="#2b1810" stroke="#3a2820" stroke-width="2"/>
        <path d="M 115 210 L 115 142 Q 115 105 160 105 Q 205 105 205 142 L 205 210" fill="none" stroke="#1a0f08" stroke-width="2"/>
        <ellipse cx="160" cy="200" rx="50" ry="8" fill="rgba(0,0,0,0.4)"/>
        <g transform="translate(230, 190)">
          <ellipse cx="0" cy="18" rx="28" ry="4" fill="rgba(0,0,0,0.2)"/>
          <path d="M -22 0 Q -22 18 0 18 Q 22 18 22 0 Z" fill="#e0e0e0" stroke="#666" stroke-width="2"/>
          <ellipse cx="0" cy="0" rx="22" ry="5" fill="#a68013" stroke="#666" stroke-width="2"/>
          <path d="M -8 0 Q -8 -4 -4 -4 Q 0 -4 0 0 Q 0 -4 4 -4 Q 8 -4 8 0 Q 8 2 4 2 L -4 2 Q -8 2 -8 0 Z" fill="#f5e6c8" stroke="#a68013" stroke-width="0.8"/>
        </g>
      </g>
      
      <!-- СТАТИЧНОЕ ТЕЛО/ШЕЯ И ЛАПЫ (не двигаются) -->
      <g class="kz-pet-body-static">
        <!-- Шея/плечи -->
        <ellipse cx="160" cy="185" rx="32" ry="20" fill="#daa520"/>
        <ellipse cx="160" cy="185" rx="32" ry="20" fill="none" stroke="#6b4c1a" stroke-width="2"/>
        
        <!-- ЛЕВАЯ ЛАПА -->
        <ellipse cx="135" cy="202" rx="14" ry="9" fill="#daa520" stroke="#6b4c1a" stroke-width="2"/>
        <!-- Подушечки на левой лапе -->
        <ellipse cx="130" cy="204" rx="3" ry="2" fill="#c9843d" opacity="0.6"/>
        <ellipse cx="136" cy="205" rx="3" ry="2" fill="#c9843d" opacity="0.6"/>
        <ellipse cx="142" cy="204" rx="3" ry="2" fill="#c9843d" opacity="0.6"/>
        
        <!-- ПРАВАЯ ЛАПА -->
        <ellipse cx="185" cy="202" rx="14" ry="9" fill="#daa520" stroke="#6b4c1a" stroke-width="2"/>
        <!-- Подушечки на правой лапе -->
        <ellipse cx="178" cy="204" rx="3" ry="2" fill="#c9843d" opacity="0.6"/>
        <ellipse cx="184" cy="205" rx="3" ry="2" fill="#c9843d" opacity="0.6"/>
        <ellipse cx="190" cy="204" rx="3" ry="2" fill="#c9843d" opacity="0.6"/>
      </g>

      <!-- ПОДВИЖНАЯ ГОЛОВА -->
      <g class="kz-pet-head" id="kz-pet-head">
        <g class="kz-pet-head-group">
          <g class="kz-pet-ear-left">
            <path d="M 128 135 Q 115 145 118 168 Q 120 178 128 175 Q 131 165 130 145 Z" fill="#a68013" stroke="#6b4c1a" stroke-width="2" stroke-linejoin="round"/>
            <path d="M 128 142 Q 123 152 124 165" stroke="#7a5c14" stroke-width="1" fill="none" opacity="0.5"/>
          </g>
          <g class="kz-pet-ear-right">
            <path d="M 192 135 Q 205 145 202 168 Q 200 178 192 175 Q 189 165 190 145 Z" fill="#a68013" stroke="#6b4c1a" stroke-width="2" stroke-linejoin="round"/>
            <path d="M 192 142 Q 197 152 196 165" stroke="#7a5c14" stroke-width="1" fill="none" opacity="0.5"/>
          </g>
          <ellipse cx="160" cy="150" rx="38" ry="34" fill="#daa520" stroke="#6b4c1a" stroke-width="2.5"/>
          <ellipse cx="160" cy="165" rx="24" ry="16" fill="#e8c158"/>
          <ellipse cx="160" cy="128" rx="8" ry="6" fill="#c09020" opacity="0.6"/>
          <path d="M 135 132 Q 142 128 148 131" stroke="#6b4c1a" stroke-width="2" fill="none" stroke-linecap="round"/>
          <path d="M 172 131 Q 178 128 185 132" stroke="#6b4c1a" stroke-width="2" fill="none" stroke-linecap="round"/>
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
          <ellipse cx="128" cy="160" rx="5" ry="3" fill="#f5a3a3" opacity="0.5"/>
          <ellipse cx="192" cy="160" rx="5" ry="3" fill="#f5a3a3" opacity="0.5"/>
          <ellipse class="kz-pet-nose" cx="160" cy="165" rx="9" ry="7" fill="#2b2018"/>
          <ellipse cx="158" cy="163" rx="2" ry="1.2" fill="#666" opacity="0.8"/>
          <path d="M 160 172 Q 155 178 148 176" stroke="#6b4c1a" stroke-width="2" fill="none" stroke-linecap="round"/>
          <path d="M 160 172 Q 165 178 172 176" stroke="#6b4c1a" stroke-width="2" fill="none" stroke-linecap="round"/>
          <ellipse cx="160" cy="180" rx="5" ry="3.5" fill="#f5a3a3" opacity="0.85"/>
          <line x1="160" y1="178" x2="160" y2="182" stroke="#e88080" stroke-width="0.8"/>
        </g>
      </g>
    </svg>`;
  }

  // === SVG: КОШКА НА ДИВАНЕ (поднята ещё на 8px выше) ===
  function svgCatOnSofa() {
    return `<svg viewBox="0 0 320 220" class="kz-pet-svg" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="160" cy="212" rx="150" ry="6" fill="rgba(0,0,0,0.12)"/>
      <g class="kz-sofa">
        <ellipse cx="160" cy="205" rx="130" ry="5" fill="rgba(0,0,0,0.2)"/>
        <rect x="40" y="80" width="240" height="50" rx="10" fill="#c71585" stroke="#8b0e5f" stroke-width="3"/>
        <path d="M 55 90 Q 160 85 265 90 L 265 115 Q 160 110 55 115 Z" fill="#db3a8e" opacity="0.7"/>
        <rect x="40" y="125" width="240" height="55" rx="10" fill="#c71585" stroke="#8b0e5f" stroke-width="3"/>
        <rect x="50" y="130" width="100" height="45" rx="6" fill="#f4a460" opacity="0.5"/>
        <rect x="170" y="130" width="100" height="45" rx="6" fill="#f4a460" opacity="0.5"/>
        <rect x="20" y="105" width="35" height="75" rx="12" fill="#db3a8e" stroke="#8b0e5f" stroke-width="3"/>
        <rect x="265" y="105" width="35" height="75" rx="12" fill="#db3a8e" stroke="#8b0e5f" stroke-width="3"/>
        <rect x="45" y="180" width="10" height="25" rx="2" fill="#5d4037"/>
        <rect x="265" y="180" width="10" height="25" rx="2" fill="#5d4037"/>
        <g transform="translate(60, 200)">
          <ellipse cx="0" cy="12" rx="24" ry="3" fill="rgba(0,0,0,0.2)"/>
          <path d="M -18 0 Q -18 12 0 12 Q 18 12 18 0 Z" fill="#e0e0e0" stroke="#666" stroke-width="2"/>
          <ellipse cx="0" cy="0" rx="18" ry="4" fill="#e8a87c" stroke="#666" stroke-width="2"/>
          <path d="M -6 -1 L 4 -1 L 8 -3 L 8 1 L 4 -1 Z" fill="#7fb8d6" stroke="#4a7a99" stroke-width="0.6"/>
        </g>
      </g>

      <!-- СТАТИЧНОЕ ТЕЛО (поднято ещё на 8px) -->
      <g class="kz-pet-body-static">
        <ellipse cx="170" cy="135" rx="70" ry="32" fill="#f4a460" stroke="#8b5a2b" stroke-width="2.5"/>
        <path d="M 130 120 Q 140 125 135 138" stroke="#c9843d" stroke-width="2.5" fill="none" stroke-linecap="round"/>
        <path d="M 150 118 Q 160 123 155 136" stroke="#c9843d" stroke-width="2.5" fill="none" stroke-linecap="round"/>
        <path d="M 180 118 Q 190 123 185 136" stroke="#c9843d" stroke-width="2.5" fill="none" stroke-linecap="round"/>
        <path d="M 205 120 Q 215 125 210 138" stroke="#c9843d" stroke-width="2.5" fill="none" stroke-linecap="round"/>
        <ellipse cx="220" cy="160" rx="22" ry="10" fill="#e6a15c" stroke="#8b5a2b" stroke-width="2"/>
        <ellipse cx="115" cy="158" rx="20" ry="9" fill="#f4a460" stroke="#8b5a2b" stroke-width="2"/>
        <path d="M 105 158 L 125 158" stroke="#c9843d" stroke-width="1" opacity="0.5"/>
      </g>

      <!-- ХВОСТ (поднят на 8px) -->
      <g class="kz-pet-tail-sway">
        <path d="M 230 140 Q 260 135 275 120 Q 285 105 275 95" stroke="#f4a460" stroke-width="8" fill="none" stroke-linecap="round"/>
        <path d="M 230 140 Q 260 135 275 120 Q 285 105 275 95" stroke="#8b5a2b" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.4"/>
        <circle cx="275" cy="95" r="5" fill="#e6a15c" stroke="#8b5a2b" stroke-width="1.5"/>
      </g>

      <!-- ПОДВИЖНАЯ ГОЛОВА (поднята на 8px) -->
      <g class="kz-pet-head" id="kz-pet-head">
        <g class="kz-pet-head-group">
          <g class="kz-pet-ear-left">
            <path d="M 90 100 L 80 68 L 110 92 Z" fill="#f4a460" stroke="#8b5a2b" stroke-width="2.5" stroke-linejoin="round"/>
            <path d="M 92 98 L 86 78 L 105 92 Z" fill="#fbd2a8" opacity="0.7"/>
          </g>
          <g class="kz-pet-ear-right">
            <path d="M 140 100 L 150 68 L 120 92 Z" fill="#f4a460" stroke="#8b5a2b" stroke-width="2.5" stroke-linejoin="round"/>
            <path d="M 138 98 L 144 78 L 125 92 Z" fill="#fbd2a8" opacity="0.7"/>
          </g>
          <ellipse cx="115" cy="125" rx="42" ry="36" fill="#f4a460" stroke="#8b5a2b" stroke-width="2.5"/>
          <ellipse cx="115" cy="138" rx="26" ry="18" fill="#fbd2a8"/>
          <path d="M 110 98 L 115 110 L 120 98" stroke="#c9843d" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M 90 110 Q 96 107 102 110" stroke="#8b5a2b" stroke-width="1.5" fill="none" stroke-linecap="round"/>
          <path d="M 128 110 Q 134 107 140 110" stroke="#8b5a2b" stroke-width="1.5" fill="none" stroke-linecap="round"/>
          <g class="kz-pet-eye-left">
            <ellipse cx="100" cy="123" rx="8" ry="9" fill="#7dc242" stroke="#2b2018" stroke-width="1.5"/>
            <ellipse class="kz-pet-pupil" cx="100" cy="123" rx="3" ry="7" fill="#1a1a1a"/>
            <circle cx="98" cy="120" r="1.8" fill="#fff" opacity="0.95"/>
            <circle cx="102" cy="126" r="0.8" fill="#fff" opacity="0.6"/>
            <ellipse class="kz-pet-eyelid" cx="100" cy="123" rx="9" ry="10" fill="#f4a460"/>
          </g>
          <g class="kz-pet-eye-right">
            <ellipse cx="130" cy="123" rx="8" ry="9" fill="#7dc242" stroke="#2b2018" stroke-width="1.5"/>
            <ellipse class="kz-pet-pupil" cx="130" cy="123" rx="3" ry="7" fill="#1a1a1a"/>
            <circle cx="128" cy="120" r="1.8" fill="#fff" opacity="0.95"/>
            <circle cx="132" cy="126" r="0.8" fill="#fff" opacity="0.6"/>
            <ellipse class="kz-pet-eyelid-b" cx="130" cy="123" rx="9" ry="10" fill="#f4a460"/>
          </g>
          <ellipse cx="86" cy="136" rx="6" ry="3" fill="#f5a3a3" opacity="0.55"/>
          <ellipse cx="144" cy="136" rx="6" ry="3" fill="#f5a3a3" opacity="0.55"/>
          <path class="kz-pet-nose" d="M 110 140 L 120 140 L 115 144 Z" fill="#c9757d"/>
          <path d="M 110 140 L 120 140 L 115 144 Z" fill="none" stroke="#8b5a2b" stroke-width="0.8"/>
          <path d="M 115 144 Q 111 150 107 148" stroke="#8b5a2b" stroke-width="1.8" fill="none" stroke-linecap="round"/>
          <path d="M 115 144 Q 119 150 123 148" stroke="#8b5a2b" stroke-width="1.8" fill="none" stroke-linecap="round"/>
          <line x1="60" y1="137" x2="82" y2="139" stroke="#8b5a2b" stroke-width="1.2" stroke-linecap="round"/>
          <line x1="60" y1="145" x2="82" y2="143" stroke="#8b5a2b" stroke-width="1.2" stroke-linecap="round"/>
          <line x1="170" y1="137" x2="148" y2="139" stroke="#8b5a2b" stroke-width="1.2" stroke-linecap="round"/>
          <line x1="170" y1="145" x2="148" y2="143" stroke="#8b5a2b" stroke-width="1.2" stroke-linecap="round"/>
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

    mouseMoveHandler = function (e) {
      var currentHead = petRoot.querySelector('#kz-pet-head');
      if (!currentHead) return;
      
      var rect = petRoot.getBoundingClientRect();
      var headCx = rect.left + rect.width * 0.5;
      var headCy = rect.top + rect.height * 0.6;

      var dx = (e.clientX - headCx) / (window.innerWidth / 2);
      var dy = (e.clientY - headCy) / (window.innerHeight / 2);

      dx = Math.max(-1, Math.min(1, dx));
      dy = Math.max(-1, Math.min(1, dy));

      var headDx = dx * 4;
      var headDy = dy * 3;
      var headRot = dx * 2.5;
      
      currentHead.style.transform = 'translate(' + headDx + 'px, ' + headDy + 'px) rotate(' + headRot + 'deg)';

      var currentEyes = petRoot.querySelectorAll('.kz-pet-pupil');
      currentEyes.forEach(function (eye) {
        eye.style.transform = 'translate(' + (dx * 3) + 'px, ' + (dy * 3) + 'px)';
      });
    };

    document.addEventListener('mousemove', mouseMoveHandler);

    petRoot.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      showPetMenu(e.clientX, e.clientY);
    });

    petRoot.addEventListener('click', onPetClick);
  }

  // === Клик ===
  function onPetClick(e) {
    var head = petRoot.querySelector('#kz-pet-head');
    if (!head) return;
    var orig = head.style.transform || '';
    head.style.transition = 'transform 0.15s ease-out';
    head.style.transform = orig + ' scale(1.04)';
    setTimeout(function () {
      head.style.transform = orig;
    }, 200);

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
      state = { type: 'cat', name: 'Барсик' };
      savePet(state);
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
      if (mouseMoveHandler) {
        document.removeEventListener('mousemove', mouseMoveHandler);
      }
      if (zone) {
        zone.remove();
      }
      zone = null;
      petRoot = null;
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
