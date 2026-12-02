/* kizamia-economy/economy-pet.js — v2
 * Живые питомцы с CSS-анимациями на детализированных SVG.
 * Кошка и собака. Части тела двигаются независимо.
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

  // === Состояние ===
  var state = null;
  var zone = null;
  var petRoot = null;
  var bowlEl = null;
  var ballEl = null;
  var houseEl = null;
  var bubbleEl = null;

  var currentAction = 'idle';
  var actionTimer = null;
  var moveTimer = null;

  var petX = 150;
  var facing = 1;

  // === Стили (вставляются один раз в head) ===
  var STYLES_ID = 'kizamia-pet-styles';
  function injectStyles() {
    if (document.getElementById(STYLES_ID)) return;
    var style = document.createElement('style');
    style.id = STYLES_ID;
    style.textContent = `
      .kz-pet-svg { width: 100%; height: 100%; display: block; overflow: visible; }

      /* === Тень дышит === */
      .kz-pet-shadow {
        animation: kz-shadow 3s ease-in-out infinite;
        transform-origin: center;
      }
      @keyframes kz-shadow {
        0%, 100% { transform: scale(1, 1); opacity: 0.25; }
        50% { transform: scale(1.05, 1.05); opacity: 0.2; }
      }

      /* === Дыхание туловища === */
      .kz-pet-state-idle .kz-pet-body {
        animation: kz-breathe 3s ease-in-out infinite;
        transform-origin: 50px 92px;
      }
      @keyframes kz-breathe {
        0%, 100% { transform: scale(1, 1); }
        50% { transform: scale(1.02, 1.04); }
      }

      /* === Хвост покачивается === */
      .kz-pet-state-idle .kz-pet-tail {
        animation: kz-tail-sway 2.5s ease-in-out infinite;
        transform-origin: 68px 95px;
      }
      @keyframes kz-tail-sway {
        0%, 100% { transform: rotate(-5deg); }
        50% { transform: rotate(8deg); }
      }

      /* === Уши дёргаются === */
      .kz-pet-state-idle .kz-pet-ear-left {
        animation: kz-ear-twitch 5s ease-in-out infinite;
        transform-origin: 32px 30px;
      }
      .kz-pet-state-idle .kz-pet-ear-right {
        animation: kz-ear-twitch 5s ease-in-out infinite 2.5s;
        transform-origin: 68px 30px;
      }
      @keyframes kz-ear-twitch {
        0%, 85%, 100% { transform: rotate(0deg); }
        88% { transform: rotate(-8deg); }
        92% { transform: rotate(4deg); }
        95% { transform: rotate(0deg); }
      }

      /* === Моргание === */
      .kz-pet-eyelid {
        transform-origin: center;
        transform: scaleY(0);
        animation: kz-blink 4s ease-in-out infinite;
      }
      @keyframes kz-blink {
        0%, 92%, 100% { transform: scaleY(0); }
        94% { transform: scaleY(1); }
        96% { transform: scaleY(1); }
        98% { transform: scaleY(0); }
      }

      /* === Усы двигаются === */
      .kz-pet-whiskers {
        animation: kz-whisker 3s ease-in-out infinite;
        transform-origin: 50px 52px;
      }
      @keyframes kz-whisker {
        0%, 100% { transform: rotate(0deg); }
        50% { transform: rotate(-1.5deg); }
      }

      /* === ХОДЬБА === */
      .kz-pet-state-walk .kz-pet-leg-front-left {
        animation: kz-walk-leg 0.6s ease-in-out infinite;
        transform-origin: 42px 108px;
      }
      .kz-pet-state-walk .kz-pet-leg-front-right {
        animation: kz-walk-leg 0.6s ease-in-out infinite -0.3s;
        transform-origin: 58px 108px;
      }
      .kz-pet-state-walk .kz-pet-leg-back-left {
        animation: kz-walk-leg 0.6s ease-in-out infinite -0.3s;
        transform-origin: 38px 108px;
      }
      .kz-pet-state-walk .kz-pet-leg-back-right {
        animation: kz-walk-leg 0.6s ease-in-out infinite;
        transform-origin: 62px 108px;
      }
      @keyframes kz-walk-leg {
        0%, 100% { transform: rotate(0deg) translateY(0); }
        50% { transform: rotate(20deg) translateY(-3px); }
      }
      .kz-pet-state-walk .kz-pet-body {
        animation: kz-walk-body 0.6s ease-in-out infinite;
        transform-origin: 50px 108px;
      }
      @keyframes kz-walk-body {
        0%, 100% { transform: translateY(0) rotate(0); }
        50% { transform: translateY(-2px) rotate(-2deg); }
      }
      .kz-pet-state-walk .kz-pet-head {
        animation: kz-walk-head 0.6s ease-in-out infinite;
        transform-origin: 50px 60px;
      }
      @keyframes kz-walk-head {
        0%, 100% { transform: rotate(0); }
        50% { transform: rotate(3deg); }
      }
      .kz-pet-state-walk .kz-pet-tail {
        animation: kz-tail-wag-walk 0.6s ease-in-out infinite;
        transform-origin: 68px 95px;
      }
      @keyframes kz-tail-wag-walk {
        0%, 100% { transform: rotate(-10deg); }
        50% { transform: rotate(15deg); }
      }

      /* === ЕДА === */
      .kz-pet-state-eat .kz-pet-head {
        animation: kz-eat-head 0.8s ease-in-out infinite;
        transform-origin: 50px 60px;
      }
      @keyframes kz-eat-head {
        0%, 100% { transform: rotate(0) translateY(0); }
        50% { transform: rotate(12deg) translateY(4px); }
      }
      .kz-pet-state-eat .kz-pet-tail {
        animation: kz-tail-sway 1s ease-in-out infinite;
        transform-origin: 68px 95px;
      }
      .kz-pet-state-eat .kz-pet-tongue {
        opacity: 1;
        animation: kz-tongue-lick 0.8s ease-in-out infinite;
      }

      /* === СОН === */
      .kz-pet-state-sleep .kz-pet-head {
        transform: rotate(12deg) translateY(2px);
        transform-origin: 50px 60px;
      }
      .kz-pet-state-sleep .kz-pet-eyelid {
        transform: scaleY(1);
        animation: none;
      }
      .kz-pet-state-sleep .kz-pet-body {
        animation: kz-breathe-slow 4s ease-in-out infinite;
        transform-origin: 50px 92px;
      }
      @keyframes kz-breathe-slow {
        0%, 100% { transform: scale(1, 1); }
        50% { transform: scale(1.03, 1.06); }
      }
      .kz-pet-state-sleep .kz-pet-tail {
        animation: kz-tail-sleep 4s ease-in-out infinite;
        transform-origin: 68px 95px;
      }
      @keyframes kz-tail-sleep {
        0%, 100% { transform: rotate(0); }
        50% { transform: rotate(-3deg); }
      }

      /* === ИГРА === */
      .kz-pet-state-play .kz-pet-tail {
        animation: kz-wag-fast 0.3s ease-in-out infinite;
        transform-origin: 68px 95px;
      }
      @keyframes kz-wag-fast {
        0%, 100% { transform: rotate(-20deg); }
        50% { transform: rotate(20deg); }
      }
      .kz-pet-state-play .kz-pet-root {
        animation: kz-jump 0.6s ease-in-out infinite;
      }
      @keyframes kz-jump {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-15px); }
      }
      .kz-pet-state-play .kz-pet-eyelid {
        transform: scaleY(0);
      }
      .kz-pet-state-play .kz-pet-tongue {
        opacity: 1;
      }
    `;
    document.head.appendChild(style);
  }

  // === SVG: КОШКА ===
  function svgCat() {
    return `<svg viewBox="0 0 100 130" class="kz-pet-svg" xmlns="http://www.w3.org/2000/svg">
      <ellipse class="kz-pet-shadow" cx="50" cy="125" rx="28" ry="4" fill="rgba(0,0,0,0.25)"/>

      <g class="kz-pet-root">
        <!-- ХВОСТ (позади) -->
        <g class="kz-pet-tail">
          <path d="M 68 95 Q 85 88 88 68 Q 89 60 85 55" stroke="#e6a15c" stroke-width="6" fill="none" stroke-linecap="round"/>
          <path d="M 68 95 Q 85 88 88 68 Q 89 60 85 55" stroke="#c9843d" stroke-width="1.5" fill="none" stroke-linecap="round" opacity="0.4"/>
        </g>

        <!-- ТУЛОВИЩЕ -->
        <g class="kz-pet-body">
          <ellipse cx="50" cy="92" rx="22" ry="26" fill="#f4a460"/>
          <ellipse cx="50" cy="100" rx="14" ry="16" fill="#fbd2a8" opacity="0.7"/>
          <!-- Полоски на боках -->
          <path d="M 32 82 Q 36 85 34 92" stroke="#c9843d" stroke-width="2" fill="none" stroke-linecap="round"/>
          <path d="M 68 82 Q 64 85 66 92" stroke="#c9843d" stroke-width="2" fill="none" stroke-linecap="round"/>
          <path d="M 30 92 Q 34 94 32 100" stroke="#c9843d" stroke-width="1.5" fill="none" stroke-linecap="round"/>
          <path d="M 70 92 Q 66 94 68 100" stroke="#c9843d" stroke-width="1.5" fill="none" stroke-linecap="round"/>

          <!-- Задние лапы -->
          <g class="kz-pet-leg kz-pet-leg-back-left">
            <ellipse cx="38" cy="116" rx="6" ry="9" fill="#e6a15c"/>
            <ellipse cx="38" cy="122" rx="6" ry="3" fill="#c9843d" opacity="0.5"/>
          </g>
          <g class="kz-pet-leg kz-pet-leg-back-right">
            <ellipse cx="62" cy="116" rx="6" ry="9" fill="#e6a15c"/>
            <ellipse cx="62" cy="122" rx="6" ry="3" fill="#c9843d" opacity="0.5"/>
          </g>

          <!-- Передние лапы -->
          <g class="kz-pet-leg kz-pet-leg-front-left">
            <ellipse cx="42" cy="116" rx="7" ry="10" fill="#f4a460"/>
            <ellipse cx="42" cy="123" rx="7" ry="3" fill="#c9843d" opacity="0.5"/>
          </g>
          <g class="kz-pet-leg kz-pet-leg-front-right">
            <ellipse cx="58" cy="116" rx="7" ry="10" fill="#f4a460"/>
            <ellipse cx="58" cy="123" rx="7" ry="3" fill="#c9843d" opacity="0.5"/>
          </g>
        </g>

        <!-- ГОЛОВА -->
        <g class="kz-pet-head">
          <!-- Уши -->
          <g class="kz-pet-ear kz-pet-ear-left">
            <path d="M 32 30 L 28 8 L 42 26 Z" fill="#f4a460" stroke="#8b5a2b" stroke-width="2" stroke-linejoin="round"/>
            <path d="M 33 28 L 31 15 L 39 26 Z" fill="#fbd2a8" opacity="0.7"/>
          </g>
          <g class="kz-pet-ear kz-pet-ear-right">
            <path d="M 68 30 L 72 8 L 58 26 Z" fill="#f4a460" stroke="#8b5a2b" stroke-width="2" stroke-linejoin="round"/>
            <path d="M 67 28 L 69 15 L 61 26 Z" fill="#fbd2a8" opacity="0.7"/>
          </g>

          <!-- Морда -->
          <ellipse cx="50" cy="45" rx="24" ry="20" fill="#f4a460" stroke="#8b5a2b" stroke-width="2"/>
          <ellipse cx="50" cy="52" rx="14" ry="10" fill="#fbd2a8"/>

          <!-- Глаза -->
          <g class="kz-pet-eye kz-pet-eye-left">
            <ellipse cx="42" cy="42" rx="4" ry="5" fill="#fff" stroke="#8b5a2b" stroke-width="1"/>
            <ellipse cx="42" cy="42" rx="3" ry="4" fill="#2b2018"/>
            <circle cx="41" cy="41" r="1" fill="#fff"/>
            <ellipse class="kz-pet-eyelid" cx="42" cy="42" rx="4.5" ry="5.5" fill="#f4a460"/>
          </g>
          <g class="kz-pet-eye kz-pet-eye-right">
            <ellipse cx="58" cy="42" rx="4" ry="5" fill="#fff" stroke="#8b5a2b" stroke-width="1"/>
            <ellipse cx="58" cy="42" rx="3" ry="4" fill="#2b2018"/>
            <circle cx="57" cy="41" r="1" fill="#fff"/>
            <ellipse class="kz-pet-eyelid" cx="58" cy="42" rx="4.5" ry="5.5" fill="#f4a460"/>
          </g>

          <!-- Румянец -->
          <ellipse cx="35" cy="50" rx="3" ry="2" fill="#f5a3a3" opacity="0.5"/>
          <ellipse cx="65" cy="50" rx="3" ry="2" fill="#f5a3a3" opacity="0.5"/>

          <!-- Нос -->
          <path d="M 46 52 L 54 52 L 50 55 Z" fill="#c9757d"/>
          <path d="M 46 52 L 54 52 L 50 55 Z" fill="none" stroke="#8b5a2b" stroke-width="0.5"/>

          <!-- Рот -->
          <path d="M 50 56 Q 47 60 44 58" stroke="#8b5a2b" stroke-width="1.5" fill="none" stroke-linecap="round"/>
          <path d="M 50 56 Q 53 60 56 58" stroke="#8b5a2b" stroke-width="1.5" fill="none" stroke-linecap="round"/>

          <!-- Усы -->
          <g class="kz-pet-whiskers">
            <line x1="20" y1="52" x2="34" y2="53" stroke="#8b5a2b" stroke-width="1" stroke-linecap="round"/>
            <line x1="20" y1="57" x2="34" y2="56" stroke="#8b5a2b" stroke-width="1" stroke-linecap="round"/>
            <line x1="80" y1="52" x2="66" y2="53" stroke="#8b5a2b" stroke-width="1" stroke-linecap="round"/>
            <line x1="80" y1="57" x2="66" y2="56" stroke="#8b5a2b" stroke-width="1" stroke-linecap="round"/>
          </g>
        </g>
      </g>
    </svg>`;
  }

  // === SVG: СОБАКА ===
  function svgDog() {
    return `<svg viewBox="0 0 100 130" class="kz-pet-svg" xmlns="http://www.w3.org/2000/svg">
      <ellipse class="kz-pet-shadow" cx="50" cy="125" rx="28" ry="4" fill="rgba(0,0,0,0.25)"/>

      <g class="kz-pet-root">
        <!-- ХВОСТ -->
        <g class="kz-pet-tail">
          <path d="M 68 92 Q 82 88 82 72" stroke="#daa520" stroke-width="7" fill="none" stroke-linecap="round"/>
          <path d="M 68 92 Q 82 88 82 72" stroke="#a68013" stroke-width="1.5" fill="none" stroke-linecap="round" opacity="0.4"/>
        </g>

        <!-- ТУЛОВИЩЕ -->
        <g class="kz-pet-body">
          <ellipse cx="50" cy="92" rx="23" ry="26" fill="#daa520"/>
          <ellipse cx="50" cy="100" rx="15" ry="17" fill="#e8c158" opacity="0.7"/>
          <!-- Пятна на спине -->
          <ellipse cx="42" cy="82" rx="3" ry="2" fill="#a68013" opacity="0.5"/>
          <ellipse cx="58" cy="84" rx="3" ry="2" fill="#a68013" opacity="0.5"/>
          <ellipse cx="50" cy="88" rx="2.5" ry="2" fill="#a68013" opacity="0.5"/>

          <!-- Задние лапы -->
          <g class="kz-pet-leg kz-pet-leg-back-left">
            <ellipse cx="38" cy="116" rx="6" ry="9" fill="#c09020"/>
            <ellipse cx="38" cy="122" rx="6" ry="3" fill="#a68013" opacity="0.5"/>
          </g>
          <g class="kz-pet-leg kz-pet-leg-back-right">
            <ellipse cx="62" cy="116" rx="6" ry="9" fill="#c09020"/>
            <ellipse cx="62" cy="122" rx="6" ry="3" fill="#a68013" opacity="0.5"/>
          </g>

          <!-- Передние лапы -->
          <g class="kz-pet-leg kz-pet-leg-front-left">
            <ellipse cx="42" cy="116" rx="7" ry="10" fill="#daa520"/>
            <ellipse cx="42" cy="123" rx="7" ry="3" fill="#a68013" opacity="0.5"/>
          </g>
          <g class="kz-pet-leg kz-pet-leg-front-right">
            <ellipse cx="58" cy="116" rx="7" ry="10" fill="#daa520"/>
            <ellipse cx="58" cy="123" rx="7" ry="3" fill="#a68013" opacity="0.5"/>
          </g>
        </g>

        <!-- ГОЛОВА -->
        <g class="kz-pet-head">
          <!-- Висячие уши -->
          <g class="kz-pet-ear kz-pet-ear-left">
            <path d="M 28 32 Q 20 38 22 54 Q 24 62 30 58 Q 32 50 32 38 Z" fill="#a68013" stroke="#6b4c1a" stroke-width="2" stroke-linejoin="round"/>
            <path d="M 28 36 Q 24 44 25 52" stroke="#7a5c14" stroke-width="1" fill="none" opacity="0.5"/>
          </g>
          <g class="kz-pet-ear kz-pet-ear-right">
            <path d="M 72 32 Q 80 38 78 54 Q 76 62 70 58 Q 68 50 68 38 Z" fill="#a68013" stroke="#6b4c1a" stroke-width="2" stroke-linejoin="round"/>
            <path d="M 72 36 Q 76 44 75 52" stroke="#7a5c14" stroke-width="1" fill="none" opacity="0.5"/>
          </g>

          <!-- Морда -->
          <ellipse cx="50" cy="46" rx="24" ry="21" fill="#daa520" stroke="#6b4c1a" stroke-width="2"/>
          <ellipse cx="50" cy="54" rx="15" ry="10" fill="#e8c158"/>

          <!-- Глаза -->
          <g class="kz-pet-eye kz-pet-eye-left">
            <ellipse cx="41" cy="43" rx="4" ry="5" fill="#fff" stroke="#6b4c1a" stroke-width="1"/>
            <ellipse cx="41" cy="43" rx="3" ry="4" fill="#2b2018"/>
            <circle cx="40" cy="42" r="1" fill="#fff"/>
            <ellipse class="kz-pet-eyelid" cx="41" cy="43" rx="4.5" ry="5.5" fill="#daa520"/>
          </g>
          <g class="kz-pet-eye kz-pet-eye-right">
            <ellipse cx="59" cy="43" rx="4" ry="5" fill="#fff" stroke="#6b4c1a" stroke-width="1"/>
            <ellipse cx="59" cy="43" rx="3" ry="4" fill="#2b2018"/>
            <circle cx="58" cy="42" r="1" fill="#fff"/>
            <ellipse class="kz-pet-eyelid" cx="59" cy="43" rx="4.5" ry="5.5" fill="#daa520"/>
          </g>

          <!-- Нос -->
          <ellipse cx="50" cy="54" rx="5" ry="4" fill="#2b2018"/>
          <ellipse cx="49" cy="53" rx="1.5" ry="1" fill="#555" opacity="0.6"/>

          <!-- Рот -->
          <path d="M 50 58 Q 47 62 44 60" stroke="#6b4c1a" stroke-width="1.5" fill="none" stroke-linecap="round"/>
          <path d="M 50 58 Q 53 62 56 60" stroke="#6b4c1a" stroke-width="1.5" fill="none" stroke-linecap="round"/>

          <!-- Язык (появляется при игре/еде) -->
          <ellipse class="kz-pet-tongue" cx="50" cy="62" rx="3" ry="4" fill="#f5a3a3" opacity="0" style="transform-origin: 50px 58px;"/>
        </g>
      </g>
    </svg>`;
  }

  // === Вспомогательные SVG ===
  function svgBowl() {
    return `<svg viewBox="0 0 60 30" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="30" cy="26" rx="26" ry="3" fill="#8b5a2b" opacity="0.25"/>
      <path d="M 6 12 Q 6 28 30 28 Q 54 28 54 12 Z" fill="#e0e0e0" stroke="#666" stroke-width="2"/>
      <ellipse cx="30" cy="12" rx="24" ry="5" fill="#f4a460" stroke="#666" stroke-width="2"/>
      <ellipse cx="30" cy="12" rx="18" ry="3" fill="#c9843d" opacity="0.6"/>
    </svg>`;
  }

  function svgBall() {
    return `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="10" fill="#ff6b6b" stroke="#c92a2a" stroke-width="1.5"/>
      <path d="M 4 8 Q 12 12 20 8" stroke="#fff" stroke-width="1.5" fill="none"/>
      <path d="M 4 16 Q 12 12 20 16" stroke="#fff" stroke-width="1.5" fill="none"/>
      <ellipse cx="8" cy="7" rx="2" ry="1" fill="#fff" opacity="0.5"/>
    </svg>`;
  }

  function svgHouse() {
    return `<svg viewBox="0 0 80 60" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="40" cy="58" rx="38" ry="3" fill="rgba(0,0,0,0.15)"/>
      <path d="M 4 60 L 4 24 L 40 4 L 76 24 L 76 60 Z" fill="#a0522d" stroke="#5d4037" stroke-width="2"/>
      <path d="M 4 24 L 40 4 L 76 24" fill="none" stroke="#5d4037" stroke-width="3" stroke-linejoin="round"/>
      <path d="M 10 26 L 40 10 L 70 26" fill="none" stroke="#8b4513" stroke-width="1" opacity="0.5"/>
      <circle cx="40" cy="44" r="11" fill="#2b2018"/>
      <circle cx="40" cy="44" r="8" fill="#3a2820"/>
      <path d="M 28 60 L 28 36 Q 28 28 40 28 Q 52 28 52 36 L 52 60" fill="none" stroke="#5d4037" stroke-width="2"/>
    </svg>`;
  }

  function svgSofa() {
    return `<svg viewBox="0 0 80 60" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="40" cy="58" rx="36" ry="3" fill="rgba(0,0,0,0.15)"/>
      <rect x="8" y="28" width="64" height="28" rx="4" fill="#c71585" stroke="#8b0e5f" stroke-width="2"/>
      <rect x="8" y="16" width="64" height="16" rx="4" fill="#db3a8e" stroke="#8b0e5f" stroke-width="2"/>
      <rect x="14" y="32" width="22" height="18" rx="3" fill="#f4a460" opacity="0.6"/>
      <rect x="44" y="32" width="22" height="18" rx="3" fill="#f4a460" opacity="0.6"/>
      <path d="M 14 32 Q 25 28 36 32" stroke="#8b0e5f" stroke-width="1" fill="none" opacity="0.5"/>
      <path d="M 44 32 Q 55 28 66 32" stroke="#8b0e5f" stroke-width="1" fill="none" opacity="0.5"/>
      <rect x="2" y="34" width="10" height="20" rx="3" fill="#db3a8e" stroke="#8b0e5f" stroke-width="2"/>
      <rect x="68" y="34" width="10" height="20" rx="3" fill="#db3a8e" stroke="#8b0e5f" stroke-width="2"/>
    </svg>`;
  }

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
    } catch (e) {}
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

    // Будка/диван (сзади)
    houseEl = document.createElement('div');
    houseEl.style.cssText = [
      'position: absolute', 'left: 0', 'top: 10px',
      'width: 90px', 'height: 70px',
      'pointer-events: none', 'opacity: 0.9', 'z-index: 1'
    ].join(';');
    houseEl.innerHTML = state.type === 'cat' ? svgSofa() : svgHouse();
    zone.appendChild(houseEl);

    // Миска
    bowlEl = document.createElement('div');
    bowlEl.style.cssText = [
      'position: absolute', 'right: 15px', 'bottom: 5px',
      'width: 60px', 'height: 30px',
      'pointer-events: auto', 'cursor: pointer', 'z-index: 3',
      'transition: transform 0.2s'
    ].join(';');
    bowlEl.innerHTML = svgBowl();
    bowlEl.title = 'Покормить';
    bowlEl.addEventListener('click', function () {
      if (currentAction === 'sleep') return;
      doAction('eat');
    });
    zone.appendChild(bowlEl);

    // Мяч
    ballEl = document.createElement('div');
    ballEl.style.cssText = [
      'position: absolute', 'left: 50%', 'bottom: 15px',
      'width: 26px', 'height': 26px',
      'pointer-events: auto', 'cursor: pointer',
      'display: none', 'z-index: 3',
      'transition: transform 0.15s ease-out'
    ].join(';');
    ballEl.innerHTML = svgBall();
    ballEl.title = 'Поиграть';
    ballEl.addEventListener('click', function () {
      if (currentAction === 'sleep') return;
      doAction('play');
    });
    zone.appendChild(ballEl);

    // Питомец
    petRoot = document.createElement('div');
    petRoot.style.cssText = [
      'position: absolute', 'left: 160px', 'bottom: 10px',
      'width: 100px', 'height: 130px',
      'pointer-events: auto', 'cursor: pointer',
      'transition: left 2s ease-in-out',
      'z-index: 2',
      'transform-origin: center bottom'
    ].join(';');
    petRoot.innerHTML = state.type === 'cat' ? svgCat() : svgDog();
    petRoot.title = state.name;
    petRoot.addEventListener('click', onPetClick);
    zone.appendChild(petRoot);

    // "Z z z"
    bubbleEl = document.createElement('div');
    bubbleEl.style.cssText = [
      'position: absolute', 'left: 180px', 'bottom: 115px',
      'font-size: 18px', 'font-weight: 700',
      'color: #4a2a00', 'opacity: 0',
      'transition: opacity 0.3s',
      'pointer-events: none', 'z-index: 4',
      'text-shadow: 0 1px 3px rgba(255,255,255,0.8)'
    ].join(';');
    bubbleEl.textContent = 'z z z';
    zone.appendChild(bubbleEl);

    document.body.appendChild(zone);

    zone.addEventListener('contextmenu', function (e) {
      if (petRoot.contains(e.target) || e.target === houseEl || e.target === bowlEl || e.target === ballEl) {
        e.preventDefault();
        showPetMenu(e.clientX, e.clientY);
      }
    });
  }

  // === Действия ===
  function setStateClass(newClass) {
    if (!petRoot) return;
    petRoot.classList.remove('kz-pet-state-idle', 'kz-pet-state-walk', 'kz-pet-state-eat', 'kz-pet-state-play', 'kz-pet-state-sleep');
    petRoot.classList.add('kz-pet-state-' + newClass);
  }

  function onPetClick(e) {
    e.stopPropagation();
    if (currentAction === 'sleep') {
      bubbleEl.style.opacity = '0';
      doAction('idle');
      return;
    }
    // Прыжок
    var orig = petRoot.style.transform || '';
    petRoot.style.transform = orig + ' translateY(-15px)';
    setTimeout(function () { petRoot.style.transform = orig; }, 250);
  }

  function moveTo(targetX, callback) {
    if (!petRoot) return;
    targetX = Math.max(80, Math.min(260, targetX));
    facing = targetX > petX ? 1 : -1;
    petX = targetX;
    petRoot.style.left = targetX + 'px';
    // Отражаем питомца по направлению (scaleX)
    var svg = petRoot.querySelector('.kz-pet-svg');
    if (svg) svg.style.transform = facing === 1 ? 'scaleX(1)' : 'scaleX(-1)';
    if (callback) {
      clearTimeout(moveTimer);
      moveTimer = setTimeout(callback, 2100);
    }
  }

  function doAction(action, callback) {
    if (!petRoot) return;
    currentAction = action;
    clearTimeout(actionTimer);

    if (action === 'idle') {
      setStateClass('idle');
      ballEl.style.display = 'none';
      bubbleEl.style.opacity = '0';
      actionTimer = setTimeout(scheduleNext, 3000 + Math.random() * 4000);
      if (callback) callback();
    }

    else if (action === 'walk') {
      setStateClass('walk');
      var targetX = 80 + Math.random() * 180;
      moveTo(targetX, function () {
        doAction('idle');
      });
    }

    else if (action === 'eat') {
      setStateClass('eat');
      moveTo(240, function () {
        actionTimer = setTimeout(function () {
          doAction('idle');
        }, 6000);
      });
    }

    else if (action === 'play') {
      setStateClass('play');
      ballEl.style.display = 'block';
      ballEl.style.left = (90 + Math.random() * 130) + 'px';
      ballEl.style.bottom = (15 + Math.random() * 20) + 'px';
      ballEl.style.transform = 'translateY(0)';

      var ballX = parseInt(ballEl.style.left, 10) + 13;
      moveTo(ballX - 50, function () {
        // Пинает мяч
        ballEl.style.transform = 'translateY(-30px) rotate(180deg)';
        setTimeout(function () {
          ballEl.style.transform = 'translateY(0) rotate(360deg)';
        }, 300);
        setTimeout(function () {
          ballEl.style.transform = 'translateY(-25px) rotate(180deg)';
          setTimeout(function () {
            ballEl.style.transform = 'translateY(0) rotate(360deg)';
          }, 300);
        }, 700);
        setTimeout(function () {
          ballEl.style.display = 'none';
          doAction('idle');
        }, 3500);
      });
    }

    else if (action === 'sleep') {
      setStateClass('sleep');
      moveTo(70, function () {
        bubbleEl.style.opacity = '1';
        actionTimer = setTimeout(function () {
          bubbleEl.style.opacity = '0';
          doAction('idle');
        }, 20000 + Math.random() * 10000);
      });
    }
  }

  function scheduleNext() {
    var r = Math.random();
    if (r < 0.35) doAction('idle');
    else if (r < 0.6) doAction('walk');
    else if (r < 0.78) doAction('eat');
    else if (r < 0.92) doAction('play');
    else doAction('sleep');
  }

  // === Контекстное меню ===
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
        petRoot.title = state.name;
      }
    });

    addItem('🔄 Сменить питомца', function () {
      state.type = state.type === 'cat' ? 'dog' : 'cat';
      savePet(state);
      petRoot.innerHTML = state.type === 'cat' ? svgCat() : svgDog();
      houseEl.innerHTML = state.type === 'cat' ? svgSofa() : svgHouse();
      doAction('idle');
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
    doAction('idle');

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
