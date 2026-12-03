/* kizamia-economy/economy-pet.js — v5.1
 * Питомец в своей зоне. Собака выглядывает из будки, кошка лежит на диване.
 * v5.1: ИСПРАВЛЕНА ТЁМНАЯ ТЕМА — кошка стала тёплой, живой, с контрастным диваном.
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
  var themeObserver = null;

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

  /* === СТИЛИ: CSS-переменные + палитры для всех тем === */
  var STYLES_ID = 'kizamia-pet-styles-v5';
  function injectStyles() {
    if (document.getElementById(STYLES_ID)) return;
    var style = document.createElement('style');
    style.id = STYLES_ID;
    style.textContent = `
      .kz-pet-svg { width: 100%; height: 100%; display: block; overflow: visible; }
      .kz-pet-zone-wrap {
        position: absolute; inset: 0;
        pointer-events: auto; cursor: pointer;
        filter: drop-shadow(0 6px 14px var(--shadow-color, rgba(0,0,0,0.1)));
        transition: filter 0.4s ease;
      }

      /* Подсветка в dark-теме: собака и кошка "освещены фонариком" */
      body[data-theme="dark"] .kz-pet-zone-wrap {
        filter: drop-shadow(0 6px 14px var(--shadow-color, rgba(0,0,0,0.4)))
                drop-shadow(0 0 10px rgba(255, 220, 130, 0.18));
      }
      body[data-theme="gold"] .kz-pet-zone-wrap {
        filter: drop-shadow(0 6px 14px var(--shadow-color, rgba(212, 175, 55, 0.25)))
                drop-shadow(0 0 10px rgba(212, 175, 55, 0.2));
      }
      body[data-theme="glass"] .kz-pet-zone-wrap {
        filter: drop-shadow(0 6px 14px var(--shadow-color, rgba(0,0,0,0.08)));
      }

      /* === Базовая палитра (через переменные сайта) === */
      .kz-pet-zone-wrap {
        --pet-primary: var(--text-color, #3e2723);
        --pet-bg: var(--bg-color, #f4ebd9);
        --pet-accent: var(--accent-color, #ff1744);
        --pet-panel: var(--panel-bg, rgba(244,235,217,0.95));
        --pet-border: var(--border-color, #3e2723);
      }

      /* === LIGHT === */
      body[data-theme="light"] .kz-pet-zone-wrap {
        --pet-wood:       #a1887f;
        --pet-wood-dark:  #6d4c41;
        --pet-fur:        #d7a86e;
        --pet-fur-dark:   #c08a5a;
        --pet-fur-light:  #f4ebd9;
        --pet-sofa:       #a1887f;
        --pet-sofa-light: #cbb29c;
        --pet-eye:        #c9843d;
      }

      /* === DARK — тёплая, живая палитра (исправлено: кошка больше не "труп") === */
      body[data-theme="dark"] .kz-pet-zone-wrap {
        --pet-wood:       #7a5542;
        --pet-wood-dark:  #4a2f20;
        /* Шерсть — насыщенная золотисто-рыжая, "в свете фонарика" */
        --pet-fur:        #e0a050;
        --pet-fur-dark:   #b87a30;
        --pet-fur-light:  #f5dcb0;
        /* Диван — контрастный бордово-кирпичный (чтобы не сливался с фоном) */
        --pet-sofa:       #8a4a3a;
        --pet-sofa-light: #a8624a;
        /* Глаза — яркий янтарь */
        --pet-eye:        #e8a847;
      }

      /* === GLASS — холодная пастель === */
      body[data-theme="glass"] .kz-pet-zone-wrap {
        --pet-wood:       #94a3b8;
        --pet-wood-dark:  #475569;
        --pet-fur:        #cbd5e1;
        --pet-fur-dark:   #94a3b8;
        --pet-fur-light:  #f1f5f9;
        --pet-sofa:       #a8b8c9;
        --pet-sofa-light: #c7d2e0;
        --pet-eye:        #64a0d4;
      }

      /* === GOLD — золото и янтарь === */
      body[data-theme="gold"] .kz-pet-zone-wrap {
        --pet-wood:       #b8860b;
        --pet-wood-dark:  #7a5a00;
        --pet-fur:        #d4af37;
        --pet-fur-dark:   #b8860b;
        --pet-fur-light:  #fff8dc;
        --pet-sofa:       #b8860b;
        --pet-sofa-light: #d4af37;
        --pet-eye:        #d4af37;
      }

      /* === Анимации === */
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

      /* === Контекстное меню === */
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
      <ellipse cx="160" cy="212" rx="140" ry="5" fill="var(--pet-primary)" opacity="0.12"/>

      <g class="kz-house">
        <rect x="40" y="100" width="240" height="110" rx="8" fill="var(--pet-wood)" stroke="var(--pet-wood-dark)" stroke-width="1.5"/>
        <line x1="40" y1="125" x2="280" y2="125" stroke="var(--pet-wood-dark)" stroke-width="0.8" opacity="0.25"/>
        <line x1="40" y1="150" x2="280" y2="150" stroke="var(--pet-wood-dark)" stroke-width="0.8" opacity="0.25"/>
        <line x1="40" y1="175" x2="280" y2="175" stroke="var(--pet-wood-dark)" stroke-width="0.8" opacity="0.25"/>

        <path d="M 20 100 L 160 25 L 300 100 Z" fill="var(--pet-wood-dark)" stroke="var(--pet-wood-dark)" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M 60 88 Q 80 82 100 88" fill="none" stroke="var(--pet-fur-light)" stroke-width="0.8" opacity="0.35"/>
        <path d="M 120 78 Q 140 72 160 78" fill="none" stroke="var(--pet-fur-light)" stroke-width="0.8" opacity="0.35"/>
        <path d="M 200 82 Q 220 76 240 82" fill="none" stroke="var(--pet-fur-light)" stroke-width="0.8" opacity="0.35"/>

        <path d="M 110 210 L 110 140 Q 110 100 160 100 Q 210 100 210 140 L 210 210 Z" fill="var(--pet-wood-dark)" opacity="0.85"/>
        <path d="M 115 210 L 115 142 Q 115 105 160 105 Q 205 105 205 142 L 205 210" fill="none" stroke="var(--pet-primary)" stroke-width="1" opacity="0.3"/>

        <g transform="translate(235, 192)">
          <ellipse cx="0" cy="16" rx="26" ry="3" fill="var(--pet-primary)" opacity="0.1"/>
          <path d="M -20 0 Q -20 16 0 16 Q 20 16 20 0 Z" fill="var(--pet-fur-light)" stroke="var(--pet-primary)" stroke-width="1.2"/>
          <ellipse cx="0" cy="0" rx="20" ry="4" fill="var(--pet-sofa)" stroke="var(--pet-primary)" stroke-width="1.2"/>
          <path d="M -7 0 Q -7 -3 -4 -3 Q 0 -3 0 0 Q 0 -3 4 -3 Q 7 -3 7 0 Q 7 2 4 2 L -4 2 Q -7 2 -7 0 Z" fill="var(--pet-fur-light)" stroke="var(--pet-sofa)" stroke-width="0.6"/>
        </g>
      </g>

      <g class="kz-pet-body-static">
        <ellipse cx="160" cy="185" rx="30" ry="18" fill="var(--pet-fur)" stroke="var(--pet-primary)" stroke-width="1.3"/>
        <ellipse cx="135" cy="202" rx="13" ry="8" fill="var(--pet-fur)" stroke="var(--pet-primary)" stroke-width="1.3"/>
        <circle cx="130" cy="204" r="1.5" fill="var(--pet-fur-dark)" opacity="0.5"/>
        <circle cx="136" cy="205" r="1.5" fill="var(--pet-fur-dark)" opacity="0.5"/>
        <circle cx="142" cy="204" r="1.5" fill="var(--pet-fur-dark)" opacity="0.5"/>
        <ellipse cx="185" cy="202" rx="13" ry="8" fill="var(--pet-fur)" stroke="var(--pet-primary)" stroke-width="1.3"/>
        <circle cx="178" cy="204" r="1.5" fill="var(--pet-fur-dark)" opacity="0.5"/>
        <circle cx="184" cy="205" r="1.5" fill="var(--pet-fur-dark)" opacity="0.5"/>
        <circle cx="190" cy="204" r="1.5" fill="var(--pet-fur-dark)" opacity="0.5"/>
      </g>

      <g class="kz-pet-head" id="kz-pet-head">
        <g class="kz-pet-head-group">
          <g class="kz-pet-ear-left">
            <path d="M 128 135 Q 115 145 118 168 Q 120 178 128 175 Q 131 165 130 145 Z" fill="var(--pet-fur-dark)" stroke="var(--pet-primary)" stroke-width="1.3" stroke-linejoin="round"/>
          </g>
          <g class="kz-pet-ear-right">
            <path d="M 192 135 Q 205 145 202 168 Q 200 178 192 175 Q 189 165 190 145 Z" fill="var(--pet-fur-dark)" stroke="var(--pet-primary)" stroke-width="1.3" stroke-linejoin="round"/>
          </g>

          <ellipse cx="160" cy="150" rx="36" ry="32" fill="var(--pet-fur)" stroke="var(--pet-primary)" stroke-width="1.5"/>
          <ellipse cx="160" cy="165" rx="22" ry="15" fill="var(--pet-fur-light)"/>
          <ellipse cx="160" cy="128" rx="7" ry="5" fill="var(--pet-fur-dark)" opacity="0.45"/>

          <path d="M 136 132 Q 142 129 148 131" stroke="var(--pet-primary)" stroke-width="1.3" fill="none" stroke-linecap="round" opacity="0.7"/>
          <path d="M 172 131 Q 178 129 184 132" stroke="var(--pet-primary)" stroke-width="1.3" fill="none" stroke-linecap="round" opacity="0.7"/>

          <g class="kz-pet-eye-left">
            <ellipse cx="142" cy="147" rx="8" ry="9" fill="var(--pet-fur-light)" stroke="var(--pet-primary)" stroke-width="1.2"/>
            <ellipse class="kz-pet-pupil" cx="142" cy="147" rx="4" ry="5.5" fill="var(--pet-primary)"/>
            <circle cx="140" cy="145" r="1.6" fill="#fff" opacity="0.95"/>
            <ellipse class="kz-pet-eyelid" cx="142" cy="147" rx="9" ry="10" fill="var(--pet-fur)"/>
          </g>
          <g class="kz-pet-eye-right">
            <ellipse cx="178" cy="147" rx="8" ry="9" fill="var(--pet-fur-light)" stroke="var(--pet-primary)" stroke-width="1.2"/>
            <ellipse class="kz-pet-pupil" cx="178" cy="147" rx="4" ry="5.5" fill="var(--pet-primary)"/>
            <circle cx="176" cy="145" r="1.6" fill="#fff" opacity="0.95"/>
            <ellipse class="kz-pet-eyelid-b" cx="178" cy="147" rx="9" ry="10" fill="var(--pet-fur)"/>
          </g>

          <ellipse cx="128" cy="160" rx="5" ry="3" fill="var(--pet-accent)" opacity="0.28"/>
          <ellipse cx="192" cy="160" rx="5" ry="3" fill="var(--pet-accent)" opacity="0.28"/>

          <ellipse class="kz-pet-nose" cx="160" cy="165" rx="8" ry="6" fill="var(--pet-primary)"/>
          <ellipse cx="158" cy="163" rx="1.8" ry="1" fill="var(--pet-fur-light)" opacity="0.5"/>

          <path d="M 160 172 Q 155 178 148 176" stroke="var(--pet-primary)" stroke-width="1.3" fill="none" stroke-linecap="round"/>
          <path d="M 160 172 Q 165 178 172 176" stroke="var(--pet-primary)" stroke-width="1.3" fill="none" stroke-linecap="round"/>

          <ellipse cx="160" cy="180" rx="4.5" ry="3" fill="var(--pet-accent)" opacity="0.7"/>
        </g>
      </g>
    </svg>`;
  }

  /* ===== КОШКА НА ДИВАНЕ ===== */
  function svgCatOnSofa() {
    return `<svg viewBox="0 0 320 220" class="kz-pet-svg" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="160" cy="212" rx="140" ry="5" fill="var(--pet-primary)" opacity="0.12"/>

      <g class="kz-sofa">
        <ellipse cx="160" cy="205" rx="125" ry="4" fill="var(--pet-primary)" opacity="0.15"/>

        <rect x="40" y="80" width="240" height="50" rx="12" fill="var(--pet-sofa)" stroke="var(--pet-primary)" stroke-width="1.3"/>
        <path d="M 55 90 Q 160 85 265 90 L 265 115 Q 160 110 55 115 Z" fill="var(--pet-sofa-light)" opacity="0.6"/>

        <rect x="40" y="125" width="240" height="55" rx="12" fill="var(--pet-sofa)" stroke="var(--pet-primary)" stroke-width="1.3"/>
        <rect x="50" y="130" width="100" height="45" rx="8" fill="var(--pet-sofa-light)" opacity="0.85"/>
        <rect x="170" y="130" width="100" height="45" rx="8" fill="var(--pet-sofa-light)" opacity="0.85"/>

        <rect x="20" y="105" width="35" height="75" rx="14" fill="var(--pet-sofa-light)" stroke="var(--pet-primary)" stroke-width="1.3"/>
        <rect x="265" y="105" width="35" height="75" rx="14" fill="var(--pet-sofa-light)" stroke="var(--pet-primary)" stroke-width="1.3"/>

        <rect x="45" y="180" width="10" height="25" rx="2" fill="var(--pet-wood-dark)"/>
        <rect x="265" y="180" width="10" height="25" rx="2" fill="var(--pet-wood-dark)"/>

        <g transform="translate(60, 200)">
          <ellipse cx="0" cy="12" rx="22" ry="2.5" fill="var(--pet-primary)" opacity="0.12"/>
          <path d="M -17 0 Q -17 12 0 12 Q 17 12 17 0 Z" fill="var(--pet-fur-light)" stroke="var(--pet-primary)" stroke-width="1.2"/>
          <ellipse cx="0" cy="0" rx="17" ry="3.5" fill="var(--pet-sofa-light)" stroke="var(--pet-primary)" stroke-width="1.2"/>
          <path d="M -5 -1 L 3 -1 L 7 -2.5 L 7 0.5 L 3 -1 Z" fill="var(--pet-sofa)" stroke="var(--pet-primary)" stroke-width="0.5"/>
        </g>
      </g>

      <g class="kz-pet-body-static">
        <ellipse cx="170" cy="135" rx="68" ry="30" fill="var(--pet-fur)" stroke="var(--pet-primary)" stroke-width="1.5"/>
        <path d="M 130 120 Q 140 125 135 138" stroke="var(--pet-fur-dark)" stroke-width="1.5" fill="none" stroke-linecap="round" opacity="0.55"/>
        <path d="M 150 118 Q 160 123 155 136" stroke="var(--pet-fur-dark)" stroke-width="1.5" fill="none" stroke-linecap="round" opacity="0.55"/>
        <path d="M 180 118 Q 190 123 185 136" stroke="var(--pet-fur-dark)" stroke-width="1.5" fill="none" stroke-linecap="round" opacity="0.55"/>
        <path d="M 205 120 Q 215 125 210 138" stroke="var(--pet-fur-dark)" stroke-width="1.5" fill="none" stroke-linecap="round" opacity="0.55"/>
        <ellipse cx="220" cy="160" rx="20" ry="9" fill="var(--pet-fur-dark)" stroke="var(--pet-primary)" stroke-width="1.2"/>
        <ellipse cx="115" cy="158" rx="18" ry="8" fill="var(--pet-fur)" stroke="var(--pet-primary)" stroke-width="1.2"/>
      </g>

      <g class="kz-pet-tail-sway">
        <path d="M 230 140 Q 260 135 275 120 Q 285 105 275 95" stroke="var(--pet-fur)" stroke-width="7" fill="none" stroke-linecap="round"/>
        <path d="M 230 140 Q 260 135 275 120 Q 285 105 275 95" stroke="var(--pet-primary)" stroke-width="1.2" fill="none" stroke-linecap="round" opacity="0.35"/>
        <circle cx="275" cy="95" r="4.5" fill="var(--pet-fur-dark)" stroke="var(--pet-primary)" stroke-width="1"/>
      </g>

      <g class="kz-pet-head" id="kz-pet-head">
        <g class="kz-pet-head-group">
          <ellipse cx="115" cy="125" rx="40" ry="36" fill="var(--pet-fur)" stroke="var(--pet-primary)" stroke-width="1.5"/>
          <ellipse cx="115" cy="138" rx="26" ry="18" fill="var(--pet-fur-light)"/>

          <g class="kz-pet-ear-left">
            <path d="M 95 95 Q 85 92 78 98 Q 72 105 75 112 Q 78 115 85 112 Q 90 108 92 102 Z" fill="var(--pet-fur)" stroke="var(--pet-primary)" stroke-width="1.3" stroke-linejoin="round"/>
            <path d="M 90 98 Q 83 96 78 101 Q 75 106 77 110 Q 80 111 84 108 Q 88 105 89 101 Z" fill="var(--pet-fur-light)" opacity="0.75"/>
            <path d="M 88 100 Q 82 102 79 107" stroke="var(--pet-primary)" stroke-width="0.7" fill="none" opacity="0.35"/>
          </g>
          <g class="kz-pet-ear-right">
            <path d="M 135 95 Q 145 92 152 98 Q 158 105 155 112 Q 152 115 145 112 Q 140 108 138 102 Z" fill="var(--pet-fur)" stroke="var(--pet-primary)" stroke-width="1.3" stroke-linejoin="round"/>
            <path d="M 140 98 Q 147 96 152 101 Q 155 106 153 110 Q 150 111 146 108 Q 142 105 141 101 Z" fill="var(--pet-fur-light)" opacity="0.75"/>
            <path d="M 142 100 Q 148 102 151 107" stroke="var(--pet-primary)" stroke-width="0.7" fill="none" opacity="0.35"/>
          </g>

          <path d="M 110 98 Q 115 105 120 98" stroke="var(--pet-fur-dark)" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.7"/>

          <g class="kz-pet-eye-left">
            <ellipse cx="100" cy="123" rx="8" ry="9" fill="var(--pet-eye)" stroke="var(--pet-primary)" stroke-width="1"/>
            <ellipse class="kz-pet-pupil" cx="100" cy="123" rx="3" ry="7" fill="var(--pet-primary)"/>
            <circle cx="98" cy="120" r="1.8" fill="#fff" opacity="0.95"/>
            <circle cx="102" cy="126" r="0.8" fill="#fff" opacity="0.6"/>
            <ellipse class="kz-pet-eyelid" cx="100" cy="123" rx="9" ry="10" fill="var(--pet-fur)"/>
          </g>
          <g class="kz-pet-eye-right">
            <ellipse cx="130" cy="123" rx="8" ry="9" fill="var(--pet-eye)" stroke="var(--pet-primary)" stroke-width="1"/>
            <ellipse class="kz-pet-pupil" cx="130" cy="123" rx="3" ry="7" fill="var(--pet-primary)"/>
            <circle cx="128" cy="120" r="1.8" fill="#fff" opacity="0.95"/>
            <circle cx="132" cy="126" r="0.8" fill="#fff" opacity="0.6"/>
            <ellipse class="kz-pet-eyelid-b" cx="130" cy="123" rx="9" ry="10" fill="var(--pet-fur)"/>
          </g>

          <ellipse cx="84" cy="136" rx="6" ry="3.5" fill="var(--pet-accent)" opacity="0.28"/>
          <ellipse cx="146" cy="136" rx="6" ry="3.5" fill="var(--pet-accent)" opacity="0.28"/>

          <path class="kz-pet-nose" d="M 111 140 L 119 140 L 115 143 Z" fill="var(--pet-accent)"/>
          <path d="M 111 140 L 119 140 L 115 143 Z" fill="none" stroke="var(--pet-primary)" stroke-width="0.7" opacity="0.4"/>

          <path d="M 115 143 Q 111 148 108 147" stroke="var(--pet-primary)" stroke-width="1.2" fill="none" stroke-linecap="round"/>
          <path d="M 115 143 Q 119 148 122 147" stroke="var(--pet-primary)" stroke-width="1.2" fill="none" stroke-linecap="round"/>

          <line x1="60" y1="137" x2="82" y2="139" stroke="var(--pet-primary)" stroke-width="0.8" stroke-linecap="round" opacity="0.45"/>
          <line x1="60" y1="145" x2="82" y2="143" stroke="var(--pet-primary)" stroke-width="0.8" stroke-linecap="round" opacity="0.45"/>
          <line x1="170" y1="137" x2="148" y2="139" stroke="var(--pet-primary)" stroke-width="0.8" stroke-linecap="round" opacity="0.45"/>
          <line x1="170" y1="145" x2="148" y2="143" stroke="var(--pet-primary)" stroke-width="0.8" stroke-linecap="round" opacity="0.45"/>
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

    if (themeObserver) { try { themeObserver.disconnect(); } catch(e){} }
    themeObserver = new MutationObserver(function(muts) {
      muts.forEach(function(m) {
        if (m.attributeName === 'data-theme') {
          if (!petRoot) return;
          petRoot.innerHTML = state.type === 'cat' ? svgCatOnSofa() : svgDogInHouse();
        }
      });
    });
    themeObserver.observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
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
          heart.textContent = '❤';
          var accent = getComputedStyle(document.body).getPropertyValue('--accent-color').trim() || '#ff1744';
          heart.style.cssText = [
            'position: fixed',
            'left: ' + (x - 10 + (Math.random() - 0.5) * 30) + 'px',
            'top: ' + (y - 20) + 'px',
            'font-size: ' + (14 + Math.random() * 8) + 'px',
            'pointer-events: none',
            'z-index: 99999',
            'color: ' + accent,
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
