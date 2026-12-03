/* kizamia-economy/economy-pet.js — v4.0 */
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
    `;
    document.head.appendChild(style);
  }

  /* ===== СОБАКА В БУДКЕ — палитра сайта ===== */
  function svgDogInHouse() {
    return `<svg viewBox="0 0 320 220" class="kz-pet-svg" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="160" cy="212" rx="150" ry="6" fill="var(--shadow-color, rgba(0,0,0,0.12))"/>
      <g class="kz-house">
        <rect x="40" y="100" width="240" height="110" rx="6" fill="#8d6e63" stroke="currentColor" stroke-width="2"/>
        <line x1="40" y1="120" x2="280" y2="120" stroke="currentColor" stroke-width="1.2" opacity="0.18"/>
        <line x1="40" y1="140" x2="280" y2="140" stroke="currentColor" stroke-width="1.2" opacity="0.18"/>
        <line x1="40" y1="160" x2="280" y2="160" stroke="currentColor" stroke-width="1.2" opacity="0.18"/>
        <line x1="40" y1="180" x2="280" y2="180" stroke="currentColor" stroke-width="1.2" opacity="0.18"/>
        <path d="M 20 100 L 160 20 L 300 100 Z" fill="#6d4c41" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
        <path d="M 40 100 L 160 30 L 280 100" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.25"/>
        <path d="M 60 85 Q 80 80 100 85" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.2"/>
        <path d="M 120 75 Q 140 70 160 75" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.2"/>
        <path d="M 200 80 Q 220 75 240 80" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.2"/>
        <path d="M 110 210 L 110 140 Q 110 100 160 100 Q 210 100 210 140 L 210 210 Z" fill="#3e2723" stroke="currentColor" stroke-width="1.6"/>
        <path d="M 115 210 L 115 142 Q 115 105 160 105 Q 205 105 205 142 L 205 210" fill="none" stroke="rgba(0,0,0,0.35)" stroke-width="1.5"/>
        <ellipse cx="160" cy="200" rx="50" ry="8" fill="rgba(0,0,0,0.35)"/>
        <g transform="translate(230, 190)">
          <ellipse cx="0" cy="18" rx="28" ry="4" fill="var(--shadow-color, rgba(0,0,0,0.12))"/>
          <path d="M -22 0 Q -22 18 0 18 Q 22 18 22 0 Z" fill="#d7ccc8" stroke="currentColor" stroke-width="1.6"/>
          <ellipse cx="0" cy="0" rx="22" ry="5" fill="#a1887f" stroke="currentColor" stroke-width="1.6"/>
          <path d="M -8 0 Q -8 -4 -4 -4 Q 0 -4 0 0 Q 0 -4 4 -4 Q 8 -4 8 0 Q 8 2 4 2 L -4 2 Q -8 2 -8 0 Z" fill="#f4ebd9" stroke="#a1887f" stroke-width="0.8"/>
        </g>
      </g>
      <g class="kz-pet-body-static">
        <ellipse cx="160" cy="185" rx="32" ry="20" fill="#d7a86e"/>
        <ellipse cx="160" cy="185" rx="32" ry="20" fill="none" stroke="currentColor" stroke-width="1.6"/>
        <ellipse cx="135" cy="202" rx="14" ry="9" fill="#d7a86e" stroke="currentColor" stroke-width="1.6"/>
        <ellipse cx="130" cy="204" rx="3" ry="2" fill="#a1887f" opacity="0.6"/>
        <ellipse cx="136" cy="205" rx="3" ry="2" fill="#a1887f" opacity="0.6"/>
        <ellipse cx="142" cy="204" rx="3" ry="2" fill="#a1887f" opacity="0.6"/>
        <ellipse cx="185" cy="202" rx="14" ry="9" fill="#d7a86e" stroke="currentColor" stroke-width="1.6"/>
        <ellipse cx="178" cy="204" rx="3" ry="2" fill="#a1887f" opacity="0.6"/>
        <ellipse cx="184" cy="205" rx="3" ry="2" fill="#a1887f" opacity="0.6"/>
        <ellipse cx="190" cy="204" rx="3" ry="2" fill="#a1887f" opacity="0.6"/>
      </g>
      <g class="kz-pet-head" id="kz-pet-head">
        <g class="kz-pet-head-group">
          <g class="kz-pet-ear-left">
            <path d="M 128 135 Q 115 145 118 168 Q 120 178 128 175 Q 131 165 130 145 Z" fill="#c08a5a" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
            <path d="M 128 142 Q 123 152 124 165" stroke="#a1887f" stroke-width="1" fill="none" opacity="0.5"/>
          </g>
          <g class="kz-pet-ear-right">
            <path d="M 192 135 Q 205 145 202 168 Q 200 178 192 175 Q 189 165 190 145 Z" fill="#c08a5a" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
            <path d="M 192 142 Q 197 152 196 165" stroke="#a1887f" stroke-width="1" fill="none" opacity="0.5"/>
          </g>
          <ellipse cx="160" cy="150" rx="38" ry="34" fill="#d7a86e" stroke="currentColor" stroke-width="2"/>
          <ellipse cx="160" cy="165" rx="24" ry="16" fill="#f4ebd9"/>
          <ellipse cx="160" cy="128" rx="8" ry="6" fill="#c08a5a" opacity="0.5"/>
          <path d="M 135 132 Q 142 128 148 131" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.7"/>
          <path d="M 172 131 Q 178 128 185 132" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.7"/>
          <g class="kz-pet-eye-left">
            <ellipse cx="142" cy="147" rx="9" ry="10" fill="#fdf8ef" stroke="currentColor" stroke-width="1.4"/>
            <ellipse class="kz-pet-pupil" cx="142" cy="147" rx="5" ry="6" fill="#3e2723"/>
            <circle cx="140" cy="144" r="2" fill="#fff" opacity="0.9"/>
            <circle cx="145" cy="150" r="1" fill="#fff" opacity="0.6"/>
            <ellipse class="kz-pet-eyelid" cx="142" cy="147" rx="10" ry="11" fill="#d7a86e"/>
          </g>
          <g class="kz-pet-eye-right">
            <ellipse cx="178" cy="147" rx="9" ry="10" fill="#fdf8ef" stroke="currentColor" stroke-width="1.4"/>
            <ellipse class="kz-pet-pupil" cx="178" cy="147" rx="5" ry="6" fill="#3e2723"/>
            <circle cx="176" cy="144" r="2" fill="#fff" opacity="0.9"/>
            <circle cx="181" cy="150" r="1" fill="#fff" opacity="0.6"/>
            <ellipse class="kz-pet-eyelid-b" cx="178" cy="147" rx="10" ry="11" fill="#d7a86e"/>
          </g>
          <ellipse cx="128" cy="160" rx="5" ry="3" fill="var(--accent-color, #ff1744)" opacity="0.18"/>
          <ellipse cx="192" cy="160" rx="5" ry="3" fill="var(--accent-color, #ff1744)" opacity="0.18"/>
          <ellipse class="kz-pet-nose" cx="160" cy="165" rx="9" ry="7" fill="#3e2723"/>
          <ellipse cx="158" cy="163" rx="2" ry="1.2" fill="#8d6e63" opacity="0.8"/>
          <path d="M 160 172 Q 155 178 148 176" stroke="#3e2723" stroke-width="1.6" fill="none" stroke-linecap="round"/>
          <path d="M 160 172 Q 165 178 172 176" stroke="#3e2723" stroke-width="1.6" fill="none" stroke-linecap="round"/>
          <ellipse cx="160" cy="180" rx="5" ry="3.5" fill="#d98a8a" opacity="0.85"/>
          <line x1="160" y1="178" x2="160" y2="182" stroke="#c07070" stroke-width="0.8"/>
        </g>
      </g>
    </svg>`;
  }

  /* ===== КОШКА НА ДИВАНЕ — палитра сайта ===== */
  function svgCatOnSofa() {
    return `<svg viewBox="0 0 320 220" class="kz-pet-svg" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="160" cy="212" rx="150" ry="6" fill="var(--shadow-color, rgba(0,0,0,0.12))"/>
      <g class="kz-sofa">
        <ellipse cx="160" cy="205" rx="130" ry="5" fill="var(--shadow-color, rgba(0,0,0,0.12))"/>
        <rect x="40" y="80" width="240" height="50" rx="12" fill="#9c7b6b" stroke="currentColor" stroke-width="2"/>
        <path d="M 55 90 Q 160 85 265 90 L 265 115 Q 160 110 55 115 Z" fill="#b08a7a" opacity="0.7"/>
        <rect x="40" y="125" width="240" height="55" rx="12" fill="#9c7b6b" stroke="currentColor" stroke-width="2"/>
        <rect x="50" y="130" width="100" height="45" rx="8" fill="#cbb29c" opacity="0.9"/>
        <rect x="170" y="130" width="100" height="45" rx="8" fill="#cbb29c" opacity="0.9"/>
        <rect x="20" y="105" width="35" height="75" rx="14" fill="#a1887f" stroke="currentColor" stroke-width="2"/>
        <rect x="265" y="105" width="35" height="75" rx="14" fill="#a1887f" stroke="currentColor" stroke-width="2"/>
        <rect x="45" y="180" width="10" height="25" rx="3" fill="#6d4c41"/>
        <rect x="265" y="180" width="10" height="25" rx="3" fill="#6d4c41"/>
        <g transform="translate(60, 200)">
          <ellipse cx="0" cy="12" rx="24" ry="3" fill="var(--shadow-color, rgba(0,0,0,0.12))"/>
          <path d="M -18 0 Q -18 12 0 12 Q 18 12 18 0 Z" fill="#d7ccc8" stroke="currentColor" stroke-width="1.6"/>
          <ellipse cx="0" cy="0" rx="18" ry="4" fill="#cbb29c" stroke="currentColor" stroke-width="1.6"/>
          <path d="M -6 -1 L 4 -1 L 8 -3 L 8 1 L 4 -1 Z" fill="#a8c8d8" stroke="#8d6e63" stroke-width="0.6"/>
        </g>
      </g>
      <g class="kz-pet-body-static">
        <ellipse cx="170" cy="135" rx="70" ry="32" fill="#e8c39e" stroke="currentColor" stroke-width="2"/>
        <path d="M 130 120 Q 140 125 135 138" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.22"/>
        <path d="M 150 118 Q 160 123 155 136" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.22"/>
        <path d="M 180 118 Q 190 123 185 136" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.22"/>
        <path d="M 205 120 Q 215 125 210 138" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.22"/>
        <ellipse cx="220" cy="160" rx="22" ry="10" fill="#d7a86e" stroke="currentColor" stroke-width="1.6"/>
        <ellipse cx="115" cy="158" rx="20" ry="9" fill="#e8c39e" stroke="currentColor" stroke-width="1.6"/>
        <path d="M 105 158 L 125 158" stroke="currentColor" stroke-width="1" opacity="0.25"/>
      </g>
      <g class="kz-pet-tail-sway">
        <path d="M 230 140 Q 260 135 275 120 Q 285 105 275 95" stroke="#e8c39e" stroke-width="8" fill="none" stroke-linecap="round"/>
        <path d="M 230 140 Q 260 135 275 120 Q 285 105 275 95" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.35"/>
        <circle cx="275" cy="95" r="5" fill="#d7a86e" stroke="currentColor" stroke-width="1.2"/>
      </g>
      <g class="kz-pet-head" id="kz-pet-head">
        <g class="kz-pet-head-group">
          <!-- ГОЛОВА -->
          <ellipse cx="115" cy="125" rx="42" ry="38" fill="#e8c39e" stroke="currentColor" stroke-width="2"/>
          <ellipse cx="115" cy="138" rx="28" ry="20" fill="#f4ebd9"/>

          <!-- ВИСЯЧИЕ УШКИ (шотландская вислоухая) -->
          <g class="kz-pet-ear-left">
            <path d="M 95 95 Q 85 92 78 98 Q 72 105 75 112 Q 78 115 85 112 Q 90 108 92 102 Z" fill="#e8c39e" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
            <path d="M 90 98 Q 83 96 78 101 Q 75 106 77 110 Q 80 111 84 108 Q 88 105 89 101 Z" fill="#e6d5c3" opacity="0.7"/>
            <path d="M 88 100 Q 82 102 79 107" stroke="currentColor" stroke-width="0.8" fill="none" opacity="0.3"/>
          </g>
          <g class="kz-pet-ear-right">
            <path d="M 135 95 Q 145 92 152 98 Q 158 105 155 112 Q 152 115 145 112 Q 140 108 138 102 Z" fill="#e8c39e" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
            <path d="M 140 98 Q 147 96 152 101 Q 155 106 153 110 Q 150 111 146 108 Q 142 105 141 101 Z" fill="#e6d5c3" opacity="0.7"/>
            <path d="M 142 100 Q 148 102 151 107" stroke="currentColor" stroke-width="0.8" fill="none" opacity="0.3"/>
          </g>

          <!-- Полоска на лбу -->
          <path d="M 110 98 Q 115 105 120 98" stroke="#c08a5a" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.7"/>

          <!-- ГЛАЗА (янтарные, в тон палитры) -->
          <g class="kz-pet-eye-left">
            <ellipse cx="100" cy="123" rx="9" ry="10" fill="#c9843d" stroke="#2c1e16" stroke-width="1.2"/>
            <ellipse class="kz-pet-pupil" cx="100" cy="123" rx="3.5" ry="8" fill="#2c1e16"/>
            <circle cx="98" cy="120" r="2" fill="#fff" opacity="0.95"/>
            <circle cx="102" cy="126" r="1" fill="#fff" opacity="0.6"/>
            <ellipse class="kz-pet-eyelid" cx="100" cy="123" rx="10" ry="11" fill="#e8c39e"/>
          </g>
          <g class="kz-pet-eye-right">
            <ellipse cx="130" cy="123" rx="9" ry="10" fill="#c9843d" stroke="#2c1e16" stroke-width="1.2"/>
            <ellipse class="kz-pet-pupil" cx="130" cy="123" rx="3.5" ry="8" fill="#2c1e16"/>
            <circle cx="128" cy="120" r="2" fill="#fff" opacity="0.95"/>
            <circle cx="132" cy="126" r="1" fill="#fff" opacity="0.6"/>
            <ellipse class="kz-pet-eyelid-b" cx="130" cy="123" rx="10" ry="11" fill="#e8c39e"/>
          </g>

          <!-- Румянец через акцент темы -->
          <ellipse cx="84" cy="136" rx="7" ry="4" fill="var(--accent-color, #ff1744)" opacity="0.16"/>
          <ellipse cx="146" cy="136" rx="7" ry="4" fill="var(--accent-color, #ff1744)" opacity="0.16"/>

          <!-- Носик -->
          <path class="kz-pet-nose" d="M 111 140 L 119 140 L 115 143 Z" fill="#8d6e63"/>
          <path d="M 111 140 L 119 140 L 115 143 Z" fill="none" stroke="currentColor" stroke-width="0.8" opacity="0.5"/>

          <!-- Улыбка -->
          <path d="M 115 143 Q 111 148 108 147" stroke="#3e2723" stroke-width="1.4" fill="none" stroke-linecap="round"/>
          <path d="M 115 143 Q 119 148 122 147" stroke="#3e2723" stroke-width="1.4" fill="none" stroke-linecap="round"/>

          <!-- Усы -->
          <line x1="60" y1="137" x2="82" y2="139" stroke="currentColor" stroke-width="1" stroke-linecap="round" opacity="0.45"/>
          <line x1="60" y1="145" x2="82" y2="143" stroke="currentColor" stroke-width="1" stroke-linecap="round" opacity="0.45"/>
          <line x1="170" y1="137" x2="148" y2="139" stroke="currentColor" stroke-width="1" stroke-linecap="round" opacity="0.45"/>
          <line x1="170" y1="145" x2="148" y2="143" stroke="currentColor" stroke-width="1" stroke-linecap="round" opacity="0.45"/>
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
      'font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    ].join(';');

    petRoot = document.createElement('div');
    petRoot.style.cssText = 'position: absolute; inset: 0; pointer-events: auto; cursor: pointer;';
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

  function spawnHearts(x, y) {
    for (var i = 0; i < 4; i++) {
      (function (idx) {
        setTimeout(function () {
          var heart = document.createElement('div');
          heart.textContent = '❤️';
          heart.style.cssText = 'position: fixed; left: ' + (x - 10 + (Math.random() - 0.5) * 30) + 'px; top: ' + (y - 20) + 'px; font-size: ' + (12 + Math.random() * 8) + 'px; pointer-events: none; z-index: 99999; opacity: 1; transition: transform 1.2s ease-out, opacity 1.2s ease-out;';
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
    var old = document.getElementById('kizamia-pet-menu');
    if (old) old.remove();
    var menu = document.createElement('div');
    menu.id = 'kizamia-pet-menu';
    /* Меню на переменных сайта — вписывается в любую тему */
    menu.style.cssText = [
      'position: fixed', 'left: ' + x + 'px', 'top: ' + y + 'px',
      'background: var(--panel-bg, #fff)', 'color: var(--text-color, #222)',
      'border: var(--glass-border, 1px solid #ddd)', 'border-radius: 16px',
      'box-shadow: 0 10px 30px var(--shadow-color, rgba(0,0,0,0.15))', 'padding: 6px',
      'z-index: 99999',
      'backdrop-filter: var(--glass-blur, none)', '-webkit-backdrop-filter: var(--glass-blur, none)',
      'font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      'font-size: 14px', 'min-width: 180px'
    ].join(';');

    function addItem(label, onClick) {
      var btn = document.createElement('button');
      btn.style.cssText = [
        'display: block', 'width: 100%', 'padding: 8px 12px',
        'background: transparent', 'border: none', 'text-align: left',
        'cursor: pointer', 'border-radius: 10px', 'font-size: 14px',
        'color: inherit', 'font-family: inherit'
      ].join(';');
      btn.textContent = label;
      btn.addEventListener('mouseenter', function () { btn.style.background = 'var(--shadow-color, rgba(0,0,0,0.06))'; });
      btn.addEventListener('mouseleave', function () { btn.style.background = 'transparent'; });
      btn.addEventListener('click', function () { menu.remove(); onClick(); });
      menu.appendChild(btn);
    }

    addItem('✏️ Переименовать', function () {
      var newName = prompt('Как зовут питомца?', state.name);
      if (newName && newName.trim()) { state.name = newName.trim().slice(0, 20); savePet(state); petRoot.title = state.name; }
    });
    addItem('🔄 Сменить питомца', function () {
      state.type = state.type === 'cat' ? 'dog' : 'cat';
      savePet(state);
      petRoot.innerHTML = state.type === 'cat' ? svgCatOnSofa() : svgDogInHouse();
    });
    addItem('👁️ Убрать с экрана', function () {
      localStorage.setItem(STORAGE_KEY + '_hidden', '1');
      applyVisibility();
    });

    document.body.appendChild(menu);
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
