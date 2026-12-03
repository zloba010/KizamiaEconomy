/* kizamia-economy/economy-pet.js — v4.2
 * Питомец в своей зоне. Собака выглядывает из будки, кошка лежит на диване.
 * v4.2: Возвращена текстура досок и черепицы будки. Кошка стала ярче и живее.
 * Сердечки при клике теперь всегда красные.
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
  var TT_STORAGE_KEY = STORAGE_KEY + '_troubletab';

  var state = null;
  var zone = null;
  var petRoot = null;
  var mouseMoveHandler = null;

  function isTroubleTab() {
    if (global.KIZAMIA_PAGE === 'troubletab') return true;
    var de = document.documentElement, b = document.body;
    if (de && de.dataset && de.dataset.page === 'troubletab') return true;
    if (b && (b.classList.contains('troubletab') || b.id === 'troubletab')) return true;
    return /troubletab/i.test(location.pathname + location.hash + location.search);
  }

  function isTroubleTabVisible() {
    try { return localStorage.getItem(TT_STORAGE_KEY) !== '0'; } catch (e) { return true; }
  }

  function destroyZone() {
    if (mouseMoveHandler) {
      document.removeEventListener('mousemove', mouseMoveHandler);
      mouseMoveHandler = null;
    }
    if (zone) { zone.remove(); zone = null; }
    petRoot = null;
  }

  function applyVisibility() {
    var isHidden = false;
    try { isHidden = localStorage.getItem(STORAGE_KEY + '_hidden') === '1'; } catch (e) {}
    var shouldHide = isHidden || (isTroubleTab() && !isTroubleTabVisible());

    if (shouldHide) {
      destroyZone();
    } else {
      if (!zone) buildZone();
      else zone.style.display = window.innerWidth < 768 ? 'none' : 'block';
    }
  }

  var STYLES_ID = 'kizamia-pet-styles-v4';
  function injectStyles() {
    if (document.getElementById(STYLES_ID)) return;
    var style = document.createElement('style');
    style.id = STYLES_ID;
    style.textContent = `
      .kz-pet-svg { width: 100%; height: 100%; display: block; overflow: visible; }
      .kz-pet-zone-wrap {
        position: absolute; inset: 0;
        pointer-events: auto; cursor: pointer;
        filter: drop-shadow(0 6px 14px rgba(0,0,0,0.15));
      }

      .kz-pet-eyelid { transform-origin: center; transform: scaleY(0); animation: kz-blink 4.5s ease-in-out infinite; }
      .kz-pet-eyelid-b { transform-origin: center; transform: scaleY(0); animation: kz-blink 4.5s ease-in-out infinite 0.1s; }
      @keyframes kz-blink { 0%, 90%, 100% { transform: scaleY(0); } 93% { transform: scaleY(1); } 95% { transform: scaleY(1); } 97% { transform: scaleY(0); } }

      .kz-pet-tail-sway { animation: kz-tail-sway 4.5s ease-in-out infinite; transform-origin: 25% 80%; }
      @keyframes kz-tail-sway { 0%, 100% { transform: rotate(-2deg); } 50% { transform: rotate(3deg); } }

      .kz-pet-head { transition: transform 0.15s ease-out; transform-origin: 50% 90%; }

      .kz-pet-ear-left { animation: kz-ear-twitch 6s ease-in-out infinite; transform-origin: 50% 100%; }
      .kz-pet-ear-right { animation: kz-ear-twitch 6s ease-in-out infinite 3s; transform-origin: 50% 100%; }
      @keyframes kz-ear-twitch { 0%, 88%, 100% { transform: rotate(0deg); } 90% { transform: rotate(-2deg); } 94% { transform: rotate(1deg); } }

      .kz-pet-nose { animation: kz-nose-twitch 2s ease-in-out infinite; }
      @keyframes kz-nose-twitch { 0%, 85%, 100% { transform: translateY(0); } 90% { transform: translateY(-0.5px); } }

      .kz-pet-menu {
        position: fixed;
        background: var(--panel-bg);
        color: var(--text-color);
        border: var(--glass-border, 1px solid transparent);
        border-radius: 16px;
        padding: 6px;
        z-index: 99999;
        backdrop-filter: var(--glass-blur, blur(20px));
        -webkit-backdrop-filter: var(--glass-blur, blur(20px));
        box-shadow: 0 10px 30px var(--shadow-color);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 13px;
        min-width: 190px;
        animation: kz-pet-menu-in 0.2s ease-out;
      }
      @keyframes kz-pet-menu-in {
        from { opacity: 0; transform: scale(0.96) translateY(-4px); }
        to   { opacity: 1; transform: scale(1) translateY(0); }
      }
      .kz-pet-menu-btn {
        display: flex; align-items: center; gap: 10px;
        width: 100%; padding: 9px 12px;
        background: transparent; border: none; text-align: left;
        cursor: pointer; border-radius: 10px;
        font-size: 13px; color: inherit; font-family: inherit;
        font-weight: 500; letter-spacing: 0.2px;
        transition: background 0.15s ease;
      }
      .kz-pet-menu-btn:hover { background: rgba(128, 128, 128, 0.12); }
      body[data-theme="dark"] .kz-pet-menu-btn:hover { background: rgba(255, 255, 255, 0.08); }
      body[data-theme="glass"] .kz-pet-menu-btn:hover { background: rgba(255, 255, 255, 0.3); }
      .kz-pet-menu-icon { font-size: 15px; flex: 0 0 auto; width: 18px; text-align: center; }
    `;
    document.head.appendChild(style);
  }

  /* ===== СОБАКА В БУДКЕ ===== */
  function svgDogInHouse() {
    return `<svg viewBox="0 0 320 220" class="kz-pet-svg" xmlns="http://www.w3.org/2000/svg">
      <!-- Тень на полу -->
      <ellipse cx="160" cy="212" rx="140" ry="5" fill="#3e2723" opacity="0.12"/>

      <!-- БУДКА -->
      <g class="kz-house">
        <!-- Основание -->
        <rect x="60" y="110" width="200" height="100" rx="12" fill="#8d6e63" stroke="#6d4c41" stroke-width="1.5"/>

        <!-- Доски на стенах (выразительная текстура) -->
        <line x1="60" y1="130" x2="260" y2="130" stroke="#5d4037" stroke-width="1.2" opacity="0.35"/>
        <line x1="60" y1="150" x2="260" y2="150" stroke="#5d4037" stroke-width="1.2" opacity="0.35"/>
        <line x1="60" y1="170" x2="260" y2="170" stroke="#5d4037" stroke-width="1.2" opacity="0.35"/>
        <line x1="60" y1="190" x2="260" y2="190" stroke="#5d4037" stroke-width="1.2" opacity="0.35"/>

        <!-- Крыша -->
        <path d="M 50 110 L 160 50 L 270 110 Z" fill="#6d4c41" stroke="#5d4037" stroke-width="1.5" stroke-linejoin="round"/>
        <!-- Конёк крыши -->
        <path d="M 65 110 L 160 58 L 255 110" fill="none" stroke="#5d4037" stroke-width="1.5" opacity="0.45"/>
        <!-- Черепица (волнистые линии) -->
        <path d="M 85 100 Q 100 94 115 100" fill="none" stroke="#5d4037" stroke-width="1.2" opacity="0.4"/>
        <path d="M 135 90 Q 150 84 165 90" fill="none" stroke="#5d4037" stroke-width="1.2" opacity="0.4"/>
        <path d="M 185 95 Q 200 89 215 95" fill="none" stroke="#5d4037" stroke-width="1.2" opacity="0.4"/>

        <!-- Вход (арка) -->
        <path d="M 120 210 L 120 150 Q 120 120 160 120 Q 200 120 200 150 L 200 210 Z" fill="#3e2723" opacity="0.85"/>
        <path d="M 125 210 L 125 152 Q 125 125 160 125 Q 195 125 195 152 L 195 210" fill="none" stroke="#5d4037" stroke-width="1" opacity="0.4"/>

        <!-- Миска -->
        <g transform="translate(240, 195)">
          <ellipse cx="0" cy="14" rx="22" ry="3" fill="#3e2723" opacity="0.1"/>
          <path d="M -18 0 Q -18 14 0 14 Q 18 14 18 0 Z" fill="#f4ebd9" stroke="#8d6e63" stroke-width="1.2"/>
          <ellipse cx="0" cy="0" rx="18" ry="4" fill="#a1887f" stroke="#8d6e63" stroke-width="1.2"/>
          <!-- Косточка -->
          <path d="M -6 0 Q -6 -2.5 -3 -2.5 Q 0 -2.5 0 0 Q 0 -2.5 3 -2.5 Q 6 -2.5 6 0 Q 6 1.5 3 1.5 L -3 1.5 Q -6 1.5 -6 0 Z" fill="#f4ebd9" stroke="#a1887f" stroke-width="0.6"/>
        </g>
      </g>

      <!-- СТАТИЧНОЕ ТЕЛО + ЛАПЫ -->
      <g class="kz-pet-body-static">
        <!-- Шея -->
        <ellipse cx="160" cy="185" rx="30" ry="18" fill="#d7a86e" stroke="#8d6e63" stroke-width="1.3"/>
        <!-- Левая лапа -->
        <ellipse cx="135" cy="202" rx="13" ry="8" fill="#d7a86e" stroke="#8d6e63" stroke-width="1.3"/>
        <circle cx="130" cy="204" r="1.5" fill="#a1887f" opacity="0.5"/>
        <circle cx="136" cy="205" r="1.5" fill="#a1887f" opacity="0.5"/>
        <circle cx="142" cy="204" r="1.5" fill="#a1887f" opacity="0.5"/>
        <!-- Правая лапа -->
        <ellipse cx="185" cy="202" rx="13" ry="8" fill="#d7a86e" stroke="#8d6e63" stroke-width="1.3"/>
        <circle cx="178" cy="204" r="1.5" fill="#a1887f" opacity="0.5"/>
        <circle cx="184" cy="205" r="1.5" fill="#a1887f" opacity="0.5"/>
        <circle cx="190" cy="204" r="1.5" fill="#a1887f" opacity="0.5"/>
      </g>

      <!-- ПОДВИЖНАЯ ГОЛОВА -->
      <g class="kz-pet-head" id="kz-pet-head">
        <g class="kz-pet-head-group">
          <!-- Уши (висячие) -->
          <g class="kz-pet-ear-left">
            <path d="M 128 135 Q 115 145 118 168 Q 120 178 128 175 Q 131 165 130 145 Z" fill="#c08a5a" stroke="#8d6e63" stroke-width="1.3" stroke-linejoin="round"/>
          </g>
          <g class="kz-pet-ear-right">
            <path d="M 192 135 Q 205 145 202 168 Q 200 178 192 175 Q 189 165 190 145 Z" fill="#c08a5a" stroke="#8d6e63" stroke-width="1.3" stroke-linejoin="round"/>
          </g>

          <!-- Голова -->
          <ellipse cx="160" cy="150" rx="36" ry="32" fill="#d7a86e" stroke="#8d6e63" stroke-width="1.5"/>
          <!-- Светлая мордочка -->
          <ellipse cx="160" cy="165" rx="22" ry="15" fill="#f4ebd9"/>
          <!-- Пятно на лбу -->
          <ellipse cx="160" cy="128" rx="7" ry="5" fill="#c08a5a" opacity="0.45"/>

          <!-- Брови -->
          <path d="M 136 132 Q 142 129 148 131" stroke="#6d4c41" stroke-width="1.3" fill="none" stroke-linecap="round" opacity="0.7"/>
          <path d="M 172 131 Q 178 129 184 132" stroke="#6d4c41" stroke-width="1.3" fill="none" stroke-linecap="round" opacity="0.7"/>

          <!-- ГЛАЗА -->
          <g class="kz-pet-eye-left">
            <ellipse cx="142" cy="147" rx="8" ry="9" fill="#f4ebd9" stroke="#6d4c41" stroke-width="1.2"/>
            <ellipse class="kz-pet-pupil" cx="142" cy="147" rx="4" ry="5.5" fill="#3e2723"/>
            <circle cx="140" cy="145" r="1.6" fill="#fff" opacity="0.95"/>
            <ellipse class="kz-pet-eyelid" cx="142" cy="147" rx="9" ry="10" fill="#d7a86e"/>
          </g>
          <g class="kz-pet-eye-right">
            <ellipse cx="178" cy="147" rx="8" ry="9" fill="#f4ebd9" stroke="#6d4c41" stroke-width="1.2"/>
            <ellipse class="kz-pet-pupil" cx="178" cy="147" rx="4" ry="5.5" fill="#3e2723"/>
            <circle cx="176" cy="145" r="1.6" fill="#fff" opacity="0.95"/>
            <ellipse class="kz-pet-eyelid-b" cx="178" cy="147" rx="9" ry="10" fill="#d7a86e"/>
          </g>

          <!-- Румянец -->
          <ellipse cx="128" cy="160" rx="5" ry="3" fill="#ff1744" opacity="0.28"/>
          <ellipse cx="192" cy="160" rx="5" ry="3" fill="#ff1744" opacity="0.28"/>

          <!-- Нос -->
          <ellipse class="kz-pet-nose" cx="160" cy="165" rx="8" ry="6" fill="#3e2723"/>
          <ellipse cx="158" cy="163" rx="1.8" ry="1" fill="#f4ebd9" opacity="0.5"/>

          <!-- Рот -->
          <path d="M 160 172 Q 155 178 148 176" stroke="#3e2723" stroke-width="1.3" fill="none" stroke-linecap="round"/>
          <path d="M 160 172 Q 165 178 172 176" stroke="#3e2723" stroke-width="1.3" fill="none" stroke-linecap="round"/>

          <!-- Язычок -->
          <ellipse cx="160" cy="180" rx="4.5" ry="3" fill="#ff1744" opacity="0.7"/>
        </g>
      </g>
    </svg>`;
  }

  /* ===== КОШКА НА ДИВАНЕ (яркая, живая) ===== */
  function svgCatOnSofa() {
    return `<svg viewBox="0 0 320 220" class="kz-pet-svg" xmlns="http://www.w3.org/2000/svg">
      <!-- Тень на полу -->
      <ellipse cx="160" cy="212" rx="140" ry="5" fill="#3e2723" opacity="0.12"/>

      <!-- ДИВАН (контрастный, насыщенный) -->
      <g class="kz-sofa">
        <!-- Тень дивана -->
        <ellipse cx="160" cy="205" rx="125" ry="4" fill="#3e2723" opacity="0.15"/>

        <!-- Спинка -->
        <rect x="50" y="85" width="220" height="45" rx="14" fill="#8b6050" stroke="#6d4c41" stroke-width="1.5"/>

        <!-- Сиденье -->
        <rect x="50" y="125" width="220" height="50" rx="14" fill="#8b6050" stroke="#6d4c41" stroke-width="1.5"/>

        <!-- Подушки сиденья -->
        <rect x="60" y="130" width="95" height="40" rx="10" fill="#c8906a" opacity="0.9"/>
        <rect x="165" y="130" width="95" height="40" rx="10" fill="#c8906a" opacity="0.9"/>

        <!-- Подлокотники -->
        <rect x="30" y="110" width="30" height="65" rx="12" fill="#a87860" stroke="#6d4c41" stroke-width="1.5"/>
        <rect x="260" y="110" width="30" height="65" rx="12" fill="#a87860" stroke="#6d4c41" stroke-width="1.5"/>

        <!-- Ножки -->
        <rect x="55" y="175" width="8" height="20" rx="2" fill="#4a3020"/>
        <rect x="257" y="175" width="8" height="20" rx="2" fill="#4a3020"/>

        <!-- Миска на полу -->
        <g transform="translate(60, 200)">
          <ellipse cx="0" cy="12" rx="22" ry="2.5" fill="#3e2723" opacity="0.12"/>
          <path d="M -17 0 Q -17 12 0 12 Q 17 12 17 0 Z" fill="#f4ebd9" stroke="#8d6e63" stroke-width="1.2"/>
          <ellipse cx="0" cy="0" rx="17" ry="3.5" fill="#c8906a" stroke="#8d6e63" stroke-width="1.2"/>
          <!-- Рыбка -->
          <path d="M -5 -1 L 3 -1 L 7 -2.5 L 7 0.5 L 3 -1 Z" fill="#8b6050" stroke="#6d4c41" stroke-width="0.5"/>
        </g>
      </g>

      <!-- СТАТИЧНОЕ ТЕЛО КОШКИ (насыщенная рыжая шерсть) -->
      <g class="kz-pet-body-static">
        <!-- Туловище -->
        <ellipse cx="170" cy="135" rx="68" ry="30" fill="#f0a860" stroke="#8d6e63" stroke-width="1.5"/>
        <!-- Полоски (яркие, выразительные) -->
        <path d="M 130 120 Q 140 125 135 138" stroke="#c07030" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.7"/>
        <path d="M 150 118 Q 160 123 155 136" stroke="#c07030" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.7"/>
        <path d="M 180 118 Q 190 123 185 136" stroke="#c07030" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.7"/>
        <path d="M 205 120 Q 215 125 210 138" stroke="#c07030" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.7"/>
        <!-- Задняя лапа -->
        <ellipse cx="220" cy="160" rx="20" ry="9" fill="#d89048" stroke="#8d6e63" stroke-width="1.2"/>
        <!-- Передняя лапа -->
        <ellipse cx="115" cy="158" rx="18" ry="8" fill="#f0a860" stroke="#8d6e63" stroke-width="1.2"/>
      </g>

      <!-- ХВОСТ -->
      <g class="kz-pet-tail-sway">
        <path d="M 230 140 Q 260 135 275 120 Q 285 105 275 95" stroke="#f0a860" stroke-width="7" fill="none" stroke-linecap="round"/>
        <path d="M 230 140 Q 260 135 275 120 Q 285 105 275 95" stroke="#8d6e63" stroke-width="1.2" fill="none" stroke-linecap="round" opacity="0.35"/>
        <circle cx="275" cy="95" r="4.5" fill="#d89048" stroke="#8d6e63" stroke-width="1"/>
      </g>

      <!-- ПОДВИЖНАЯ ГОЛОВА -->
      <g class="kz-pet-head" id="kz-pet-head">
        <g class="kz-pet-head-group">
          <!-- Голова -->
          <ellipse cx="115" cy="125" rx="40" ry="36" fill="#f0a860" stroke="#8d6e63" stroke-width="1.5"/>
          <ellipse cx="115" cy="138" rx="26" ry="18" fill="#fce4c8"/>

          <!-- ВИСЯЧИЕ УШКИ (шотландская вислоухая) -->
          <g class="kz-pet-ear-left">
            <path d="M 95 95 Q 85 92 78 98 Q 72 105 75 112 Q 78 115 85 112 Q 90 108 92 102 Z" fill="#f0a860" stroke="#8d6e63" stroke-width="1.3" stroke-linejoin="round"/>
            <path d="M 90 98 Q 83 96 78 101 Q 75 106 77 110 Q 80 111 84 108 Q 88 105 89 101 Z" fill="#fce4c8" opacity="0.75"/>
            <path d="M 88 100 Q 82 102 79 107" stroke="#8d6e63" stroke-width="0.7" fill="none" opacity="0.35"/>
          </g>
          <g class="kz-pet-ear-right">
            <path d="M 135 95 Q 145 92 152 98 Q 158 105 155 112 Q 152 115 145 112 Q 140 108 138 102 Z" fill="#f0a860" stroke="#8d6e63" stroke-width="1.3" stroke-linejoin="round"/>
            <path d="M 140 98 Q 147 96 152 101 Q 155 106 153 110 Q 150 111 146 108 Q 142 105 141 101 Z" fill="#fce4c8" opacity="0.75"/>
            <path d="M 142 100 Q 148 102 151 107" stroke="#8d6e63" stroke-width="0.7" fill="none" opacity="0.35"/>
          </g>

          <!-- Полоска на лбу -->
          <path d="M 110 98 Q 115 105 120 98" stroke="#c07030" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.8"/>

          <!-- ГЛАЗА (яркие, янтарные) -->
          <g class="kz-pet-eye-left">
            <ellipse cx="100" cy="123" rx="8" ry="9" fill="#d4a030" stroke="#3e2723" stroke-width="1"/>
            <ellipse class="kz-pet-pupil" cx="100" cy="123" rx="3" ry="7" fill="#3e2723"/>
            <circle cx="98" cy="120" r="1.8" fill="#fff" opacity="0.95"/>
            <circle cx="102" cy="126" r="0.8" fill="#fff" opacity="0.6"/>
            <ellipse class="kz-pet-eyelid" cx="100" cy="123" rx="9" ry="10" fill="#f0a860"/>
          </g>
          <g class="kz-pet-eye-right">
            <ellipse cx="130" cy="123" rx="8" ry="9" fill="#d4a030" stroke="#3e2723" stroke-width="1"/>
            <ellipse class="kz-pet-pupil" cx="130" cy="123" rx="3" ry="7" fill="#3e2723"/>
            <circle cx="128" cy="120" r="1.8" fill="#fff" opacity="0.95"/>
            <circle cx="132" cy="126" r="0.8" fill="#fff" opacity="0.6"/>
            <ellipse class="kz-pet-eyelid-b" cx="130" cy="123" rx="9" ry="10" fill="#f0a860"/>
          </g>

          <!-- Румянец -->
          <ellipse cx="84" cy="136" rx="6" ry="3.5" fill="#ff1744" opacity="0.3"/>
          <ellipse cx="146" cy="136" rx="6" ry="3.5" fill="#ff1744" opacity="0.3"/>

          <!-- Носик -->
          <path class="kz-pet-nose" d="M 111 140 L 119 140 L 115 143 Z" fill="#ff1744"/>
          <path d="M 111 140 L 119 140 L 115 143 Z" fill="none" stroke="#8d6e63" stroke-width="0.7" opacity="0.4"/>

          <!-- Улыбка -->
          <path d="M 115 143 Q 111 148 108 147" stroke="#3e2723" stroke-width="1.2" fill="none" stroke-linecap="round"/>
          <path d="M 115 143 Q 119 148 122 147" stroke="#3e2723" stroke-width="1.2" fill="none" stroke-linecap="round"/>

          <!-- Усы -->
          <line x1="60" y1="137" x2="82" y2="139" stroke="#3e2723" stroke-width="0.8" stroke-linecap="round" opacity="0.45"/>
          <line x1="60" y1="145" x2="82" y2="143" stroke="#3e2723" stroke-width="0.8" stroke-linecap="round" opacity="0.45"/>
          <line x1="170" y1="137" x2="148" y2="139" stroke="#3e2723" stroke-width="0.8" stroke-linecap="round" opacity="0.45"/>
          <line x1="170" y1="145" x2="148" y2="143" stroke="#3e2723" stroke-width="0.8" stroke-linecap="round" opacity="0.45"/>
        </g>
      </g>
    </svg>`;
  }

  function loadPet() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || (data.type !== 'cat' && data.type !== 'dog')) return null;
      return { type: data.type, name: String(data.name || (data.type === 'cat' ? 'Барсик' : 'Рекс')).slice(0, 20) };
    } catch (e) { return null; }
  }

  function savePet(pet) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(pet)); } catch (e) {}
  }

  function buildZone() {
    injectStyles();
    zone = document.createElement('div');
    zone.id = 'kizamia-pet-zone';

    zone.style.cssText = [
      'position: fixed', 'left: 16px', 'bottom: 16px',
      'width: 260px', 'height: 180px',
      'pointer-events: none', 'z-index: 50',
      'overflow: visible', 'user-select: none',
      'transition: opacity 0.4s ease, transform 0.4s ease'
    ].join(';');

    petRoot = document.createElement('div');
    petRoot.className = 'kz-pet-zone-wrap';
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
      var dx = Math.max(-1, Math.min(1, (e.clientX - headCx) / (window.innerWidth / 2)));
      var dy = Math.max(-1, Math.min(1, (e.clientY - headCy) / (window.innerHeight / 2)));

      currentHead.style.transform = 'translate(' + (dx * 4) + 'px, ' + (dy * 3) + 'px) rotate(' + (dx * 2.5) + 'deg)';
      petRoot.querySelectorAll('.kz-pet-pupil').forEach(function (eye) {
        eye.style.transform = 'translate(' + (dx * 3) + 'px, ' + (dy * 3) + 'px)';
      });
    };

    document.addEventListener('mousemove', mouseMoveHandler);
    petRoot.addEventListener('contextmenu', function (e) { e.preventDefault(); showPetMenu(e.clientX, e.clientY); });
    petRoot.addEventListener('click', onPetClick);
  }

  function onPetClick(e) {
    var head = petRoot.querySelector('#kz-pet-head');
    if (!head) return;
    var orig = head.style.transform || '';
    head.style.transition = 'transform 0.15s ease-out';
    head.style.transform = orig + ' scale(1.04)';
    setTimeout(function () { head.style.transform = orig; }, 200);
    spawnHearts(e.clientX, e.clientY);
  }

  /* === Сердечки — ВСЕГДА КРАСНЫЕ === */
  function spawnHearts(x, y) {
    for (var i = 0; i < 4; i++) {
      (function (idx) {
        setTimeout(function () {
          var heart = document.createElement('div');
          heart.textContent = '❤';
          heart.style.cssText = [
            'position: fixed',
            'left: ' + (x - 10 + (Math.random() - 0.5) * 30) + 'px',
            'top: ' + (y - 20) + 'px',
            'font-size: ' + (14 + Math.random() * 8) + 'px',
            'pointer-events: none',
            'z-index: 99999',
            'color: #ff1744',
            'opacity: 1',
            'transition: transform 1.2s ease-out, opacity 1.2s ease-out',
            'filter: drop-shadow(0 2px 4px rgba(0,0,0,0.15))'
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

  function showPetMenu(x, y) {
    var old = document.getElementById('kz-pet-menu');
    if (old) old.remove();
    var menu = document.createElement('div');
    menu.id = 'kz-pet-menu';
    menu.className = 'kz-pet-menu';
    menu.style.left = x + 'px';
    menu.style.top = y + 'px';

    function addItem(icon, label, onClick) {
      var btn = document.createElement('button');
      btn.className = 'kz-pet-menu-btn';
      btn.innerHTML = '<span class="kz-pet-menu-icon">' + icon + '</span><span>' + label + '</span>';
      btn.addEventListener('click', function () { menu.remove(); onClick(); });
      menu.appendChild(btn);
    }

    addItem('✏️', 'Переименовать', function () {
      var newName = prompt('Как зовут питомца?', state.name);
      if (newName && newName.trim()) { state.name = newName.trim().slice(0, 20); savePet(state); petRoot.title = state.name; }
    });
    addItem('🔄', 'Сменить питомца', function () {
      state.type = state.type === 'cat' ? 'dog' : 'cat';
      savePet(state);
      petRoot.innerHTML = state.type === 'cat' ? svgCatOnSofa() : svgDogInHouse();
    });
    addItem('👁️', 'Убрать с экрана', function () {
      localStorage.setItem(STORAGE_KEY + '_hidden', '1');
      applyVisibility();
    });

    document.body.appendChild(menu);

    requestAnimationFrame(function() {
      var rect = menu.getBoundingClientRect();
      if (rect.right > window.innerWidth - 8) menu.style.left = (window.innerWidth - rect.width - 8) + 'px';
      if (rect.bottom > window.innerHeight - 8) menu.style.top = (window.innerHeight - rect.height - 8) + 'px';
    });

    setTimeout(function () {
      document.addEventListener('click', function hideMenu(e) {
        if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('click', hideMenu); }
      });
    }, 0);
  }

  var listenersBound = false;
  function init() {
    state = loadPet();
    if (!state) { state = { type: 'cat', name: 'Барсик' }; savePet(state); }

    if (!listenersBound) {
      listenersBound = true;
      window.addEventListener('resize', function () { if (zone) zone.style.display = window.innerWidth < 768 ? 'none' : 'block'; });

      window.addEventListener('kizamia:pet:toggle-troubletab', function (e) {
        try { localStorage.setItem(TT_STORAGE_KEY, e.detail.visible ? '1' : '0'); } catch (err) {}
        applyVisibility();
      });

      window.addEventListener('storage', function (e) {
        if (e.key === TT_STORAGE_KEY || e.key === STORAGE_KEY + '_hidden') applyVisibility();
      });
    }
    applyVisibility();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  global.KizamiaPet = {
    reload: function () { destroyZone(); init(); },
    hide: function () { localStorage.setItem(STORAGE_KEY + '_hidden', '1'); applyVisibility(); },
    show: function () { localStorage.removeItem(STORAGE_KEY + '_hidden'); applyVisibility(); },
    setTroubletabVisible: function (v) {
      localStorage.setItem(TT_STORAGE_KEY, v ? '1' : '0');
      applyVisibility();
    }
  };
})(typeof window !== 'undefined' ? window : this);
