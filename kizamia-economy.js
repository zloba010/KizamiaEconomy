/**
 * Kizamia Economy Module
 * Единый модуль экономики для всей экосистемы Kizamia.
 * Хранит данные локально в localStorage пользователя.
 * 
 * Версия: 1.0.0
 * Ключ localStorage: 'kizamia_economy'
 */

const KizamiaEconomy = (function() {
    'use strict';

    // =========================================================================
    // КОНСТАНТЫ И КОНФИГУРАЦИЯ
    // =========================================================================

    const STORAGE_KEY = 'kizamia_economy';
    const DATA_VERSION = '1.0.0';

    // Каталог товаров (используется магазином для отображения)
    const CATALOG = {
        name_greeting: {
            id: 'name_greeting',
            name: 'Обращение по имени',
            description: 'TroubleTab будет приветствовать вас по имени',
            price: 100,
            category: 'cheap',
            type: 'permanent', // одноразовая покупка, остается навсегда
            icon: '👋'
        },
        cursor_pack: {
            id: 'cursor_pack',
            name: 'Набор курсоров',
            description: 'Доступ к 3 уникальным курсорам: Точка, РГБ, Палец',
            price: 250,
            category: 'cheap',
            type: 'permanent',
            icon: '🖱️'
        },
        custom_cursor: {
            id: 'custom_cursor',
            name: 'Свой курсор',
            description: 'Загрузите собственный PNG-курсор (до 64×64)',
            price: 500,
            category: 'medium',
            type: 'permanent',
            icon: '🎨'
        },
        booster_x2_7days: {
            id: 'booster_x2_7days',
            name: 'Бустер x2 (7 дней)',
            description: 'Удвоенное начисление монет на 7 дней',
            price: 1500,
            category: 'medium',
            type: 'consumable', // расходуемый предмет
            duration: 7 * 24 * 60 * 60 * 1000, // 7 дней в мс
            icon: '⚡'
        },
        gold_theme: {
            id: 'gold_theme',
            name: 'Я тут Босс!',
            description: 'Золотая тема оформления для всех сайтов экосистемы',
            price: 5000,
            category: 'expensive',
            type: 'toggleable', // можно включать/выключать
            icon: '👑'
        }
    };

    // Доступные курсоры (разблокируются покупкой cursor_pack)
    const AVAILABLE_CURSORS = ['point', 'rgb', 'finger'];

    // Дефолтная структура данных
    function getDefaultData() {
        return {
            version: DATA_VERSION,
            coins: 0,
            items: [],              // массив ID купленных предметов
            activeCursor: null,     // 'point' | 'rgb' | 'finger' | 'custom' | null
            customCursor: null,     // base64 строка PNG или null
            userName: null,         // строка или null
            boosters: {
                x2: {
                    active: false,
                    expiresAt: null // timestamp в мс
                }
            },
            goldTheme: false,
            stats: {
                totalEarned: 0,     // всего заработано монет за все время
                totalSpent: 0,      // всего потрачено монет за все время
                firstVisit: Date.now()
            },
            createdAt: Date.now()
        };
    }

    // =========================================================================
    // ВНУТРЕННЕЕ СОСТОЯНИЕ
    // =========================================================================

    let data = null;
    let eventListeners = {};
    let isInitialized = false;

    // =========================================================================
    // ВНУТРЕННИЕ ФУНКЦИИ (приватные)
    // =========================================================================

    /**
     * Загрузка данных из localStorage
     */
    function _loadData() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) {
                return null;
            }
            const parsed = JSON.parse(raw);
            
            // Проверка версии данных (для будущей миграции)
            if (!parsed.version) {
                console.warn('[KizamiaEconomy] Данные без версии, применяется миграция');
                return _migrateData(parsed);
            }
            
            return parsed;
        } catch (e) {
            console.error('[KizamiaEconomy] Ошибка загрузки данных:', e);
            return null;
        }
    }

    /**
     * Сохранение данных в localStorage
     */
    function _saveData() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
            return true;
        } catch (e) {
            console.error('[KizamiaEconomy] Ошибка сохранения данных:', e);
            return false;
        }
    }

    /**
     * Миграция данных (задел на будущее)
     */
    function _migrateData(oldData) {
        const newData = getDefaultData();
        // Копируем известные поля
        if (typeof oldData.coins === 'number') newData.coins = oldData.coins;
        if (Array.isArray(oldData.items)) newData.items = oldData.items;
        if (oldData.activeCursor) newData.activeCursor = oldData.activeCursor;
        if (oldData.customCursor) newData.customCursor = oldData.customCursor;
        if (oldData.userName) newData.userName = oldData.userName;
        if (typeof oldData.goldTheme === 'boolean') newData.goldTheme = oldData.goldTheme;
        
        return newData;
    }

    /**
     * Генерация события
     */
    function _emit(eventName, eventData) {
        if (!eventListeners[eventName]) return;
        eventListeners[eventName].forEach(callback => {
            try {
                callback(eventData);
            } catch (e) {
                console.error(`[KizamiaEconomy] Ошибка в обработчике события ${eventName}:`, e);
            }
        });
    }

    /**
     * Проверка и деактивация истекшего бустера
     */
    function _checkBoosterExpiry() {
        if (!data.boosters.x2.active) return;
        
        const now = Date.now();
        if (data.boosters.x2.expiresAt && now >= data.boosters.x2.expiresAt) {
            data.boosters.x2.active = false;
            data.boosters.x2.expiresAt = null;
            _saveData();
            _emit('boosterExpired', {});
            _emit('boosterChanged', getBoosterInfo());
        }
    }

    /**
     * Валидация структуры данных при импорте
     */
    function _validateImportData(importedData) {
        if (!importedData || typeof importedData !== 'object') {
            return { valid: false, error: 'Данные должны быть объектом' };
        }
        if (typeof importedData.coins !== 'number' || importedData.coins < 0) {
            return { valid: false, error: 'Некорректное количество монет' };
        }
        if (!Array.isArray(importedData.items)) {
            return { valid: false, error: 'Некорректный список предметов' };
        }
        return { valid: true };
    }

    // =========================================================================
    // ПУБЛИЧНЫЙ API
    // =========================================================================

    /**
     * Инициализация модуля.
     * Должна быть вызвана один раз при загрузке страницы.
     */
    function init() {
        if (isInitialized) {
            console.warn('[KizamiaEconomy] Модуль уже инициализирован');
            return data;
        }

        const loaded = _loadData();
        if (loaded) {
            data = loaded;
        } else {
            data = getDefaultData();
            _saveData();
        }

        // Проверяем бустер при каждой инициализации
        _checkBoosterExpiry();

        isInitialized = true;
        _emit('initialized', { coins: data.coins });
        
        console.log('[KizamiaEconomy] Модуль инициализирован. Баланс:', data.coins);
        return data;
    }

    /**
     * Получение текущего баланса монет
     */
    function getCoins() {
        if (!isInitialized) init();
        return data.coins;
    }

    /**
     * Начисление монет
     * @param {number} amount - количество монет (до бустера)
     * @param {string} reason - причина начисления (для логов/аналитики)
     * @returns {number} - фактически начисленное количество (с учетом бустера)
     */
    function addCoins(amount, reason) {
        if (!isInitialized) init();
        
        if (typeof amount !== 'number' || amount <= 0) {
            console.warn('[KizamiaEconomy] Некорректная сумма для начисления:', amount);
            return 0;
        }

        _checkBoosterExpiry();

        const multiplier = getBoostMultiplier();
        const actualAmount = Math.floor(amount * multiplier);

        data.coins += actualAmount;
        data.stats.totalEarned += actualAmount;
        _saveData();

        _emit('coinsChanged', { 
            coins: data.coins, 
            delta: actualAmount, 
            reason: reason,
            multiplier: multiplier
        });

        return actualAmount;
    }

    /**
     * Списание монет
     * @param {number} amount - количество монет
     * @param {string} item - ID предмета (для логов)
     * @returns {boolean} - успешность операции
     */
    function spendCoins(amount, item) {
        if (!isInitialized) init();
        
        if (typeof amount !== 'number' || amount <= 0) {
            console.warn('[KizamiaEconomy] Некорректная сумма для списания:', amount);
            return false;
        }

        if (data.coins < amount) {
            _emit('insufficientFunds', { required: amount, available: data.coins });
            return false;
        }

        data.coins -= amount;
        data.stats.totalSpent += amount;
        _saveData();

        _emit('coinsChanged', { 
            coins: data.coins, 
            delta: -amount, 
            reason: 'purchase:' + item
        });

        return true;
    }

    /**
     * Получение множителя бустера
     * @returns {number} - 1 или 2
     */
    function getBoostMultiplier() {
        if (!isInitialized) init();
        _checkBoosterExpiry();
        return data.boosters.x2.active ? 2 : 1;
    }

    /**
     * Информация о текущем бустере
     */
    function getBoosterInfo() {
        if (!isInitialized) init();
        _checkBoosterExpiry();

        const booster = data.boosters.x2;
        if (!booster.active || !booster.expiresAt) {
            return { active: false, remainingMs: 0, remainingText: 'Не активен' };
        }

        const remainingMs = booster.expiresAt - Date.now();
        return {
            active: true,
            expiresAt: booster.expiresAt,
            remainingMs: remainingMs,
            remainingText: _formatDuration(remainingMs)
        };
    }

    /**
     * Форматирование оставшегося времени
     */
    function _formatDuration(ms) {
        if (ms <= 0) return 'Истек';
        
        const days = Math.floor(ms / (1000 * 60 * 60 * 24));
        const hours = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));

        const parts = [];
        if (days > 0) parts.push(`${days} дн.`);
        if (hours > 0) parts.push(`${hours} ч.`);
        if (minutes > 0 && days === 0) parts.push(`${minutes} мин.`);

        return parts.join(' ') || 'Менее минуты';
    }

    /**
     * Активация бустера x2 на 7 дней
     * @returns {boolean} - успешность активации
     */
    function activateBooster() {
        if (!isInitialized) init();

        const duration = CATALOG.booster_x2_7days.duration;
        data.boosters.x2.active = true;
        data.boosters.x2.expiresAt = Date.now() + duration;
        _saveData();

        _emit('boosterChanged', getBoosterInfo());
        return true;
    }

    /**
     * Проверка наличия предмета
     * @param {string} itemId - ID предмета из каталога
     */
    function hasItem(itemId) {
        if (!isInitialized) init();
        return data.items.includes(itemId);
    }

    /**
     * Разблокировка предмета
     * @param {string} itemId - ID предмета
     * @returns {boolean} - успешность операции
     */
    function unlockItem(itemId) {
        if (!isInitialized) init();

        if (!CATALOG[itemId]) {
            console.warn('[KizamiaEconomy] Неизвестный предмет:', itemId);
            return false;
        }

        if (data.items.includes(itemId)) {
            console.warn('[KizamiaEconomy] Предмет уже разблокирован:', itemId);
            return false;
        }

        data.items.push(itemId);
        _saveData();

        _emit('itemUnlocked', { itemId: itemId, catalog: CATALOG[itemId] });
        return true;
    }

    /**
     * Получение списка всех разблокированных предметов
     */
    function getUnlockedItems() {
        if (!isInitialized) init();
        return [...data.items];
    }

    /**
     * Получение каталога товаров
     */
    function getCatalog() {
        return JSON.parse(JSON.stringify(CATALOG));
    }

    /**
     * Получение доступных курсоров (после покупки cursor_pack)
     */
    function getAvailableCursors() {
        if (!isInitialized) init();
        
        const cursors = [];
        if (hasItem('cursor_pack')) {
            cursors.push(...AVAILABLE_CURSORS);
        }
        if (hasItem('custom_cursor') && data.customCursor) {
            cursors.push('custom');
        }
        return cursors;
    }

    /**
     * Получение активного курсора
     */
    function getActiveCursor() {
        if (!isInitialized) init();
        return data.activeCursor;
    }

    /**
     * Установка активного курсора
     * @param {string|null} cursorType - тип курсора или null для сброса
     */
    function setActiveCursor(cursorType) {
        if (!isInitialized) init();

        // Проверяем, что курсор доступен
        if (cursorType !== null) {
            const available = getAvailableCursors();
            if (!available.includes(cursorType)) {
                console.warn('[KizamiaEconomy] Курсор недоступен:', cursorType);
                return false;
            }
        }

        data.activeCursor = cursorType;
        _saveData();

        _emit('cursorChanged', { cursor: cursorType });
        return true;
    }

    /**
     * Получение имени пользователя
     */
    function getUserName() {
        if (!isInitialized) init();
        return data.userName;
    }

    /**
     * Установка имени пользователя
     * @param {string|null} name - имя или null для сброса
     */
    function setUserName(name) {
        if (!isInitialized) init();

        if (!hasItem('name_greeting')) {
            console.warn('[KizamiaEconomy] Функция не разблокирована');
            return false;
        }

        if (name !== null && (typeof name !== 'string' || name.trim().length === 0)) {
            console.warn('[KizamiaEconomy] Некорректное имя');
            return false;
        }

        data.userName = name ? name.trim() : null;
        _saveData();

        _emit('nameChanged', { name: data.userName });
        return true;
    }

    /**
     * Получение кастомного курсора (base64)
     */
    function getCustomCursor() {
        if (!isInitialized) init();
        return data.customCursor;
    }

    /**
     * Установка кастомного курсора
     * @param {string|null} base64 - base64 строка PNG или null для сброса
     */
    function setCustomCursor(base64) {
        if (!isInitialized) init();

        if (!hasItem('custom_cursor')) {
            console.warn('[KizamiaEconomy] Функция не разблокирована');
            return false;
        }

        data.customCursor = base64;
        _saveData();

        _emit('customCursorChanged', { cursor: base64 });
        return true;
    }

    /**
     * Проверка активности золотой темы
     */
    function isGoldThemeActive() {
        if (!isInitialized) init();
        return data.goldTheme;
    }

    /**
     * Установка состояния золотой темы
     * @param {boolean} active
     */
    function setGoldTheme(active) {
        if (!isInitialized) init();

        if (!hasItem('gold_theme')) {
            console.warn('[KizamiaEconomy] Тема не разблокирована');
            return false;
        }

        data.goldTheme = Boolean(active);
        _saveData();

        _emit('themeChanged', { gold: data.goldTheme });
        return true;
    }

    /**
     * Экспорт всех данных в JSON-строку
     */
    function exportData() {
        if (!isInitialized) init();
        return JSON.stringify(data, null, 2);
    }

    /**
     * Экспорт данных в файл для скачивания
     */
    function exportToFile() {
        const json = exportData();
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `kizamia-economy-backup-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    /**
     * Импорт данных из JSON-строки
     * @param {string} jsonString
     * @returns {object} - результат { success, error? }
     */
    function importData(jsonString) {
        try {
            const imported = JSON.parse(jsonString);
            const validation = _validateImportData(imported);
            
            if (!validation.valid) {
                return { success: false, error: validation.error };
            }

            // Сохраняем текущие настройки инициализации
            const wasInitialized = isInitialized;
            
            // Подменяем данные
            data = {
                ...getDefaultData(),
                ...imported,
                version: DATA_VERSION,
                createdAt: imported.createdAt || Date.now()
            };
            
            _saveData();
            isInitialized = true;

            _emit('dataImported', { coins: data.coins });
            _emit('coinsChanged', { coins: data.coins, delta: 0, reason: 'import' });

            return { success: true };
        } catch (e) {
            return { success: false, error: 'Ошибка парсинга JSON: ' + e.message };
        }
    }

    /**
     * Сброс всех данных (для тестирования)
     */
    function resetData() {
        data = getDefaultData();
        _saveData();
        _emit('dataReset', {});
        _emit('coinsChanged', { coins: 0, delta: 0, reason: 'reset' });
        return true;
    }

    /**
     * Получение статистики
     */
    function getStats() {
        if (!isInitialized) init();
        return {
            totalEarned: data.stats.totalEarned,
            totalSpent: data.stats.totalSpent,
            firstVisit: data.stats.firstVisit,
            daysSinceFirstVisit: Math.floor((Date.now() - data.stats.firstVisit) / (1000 * 60 * 60 * 24))
        };
    }

    // =========================================================================
    // СИСТЕМА СОБЫТИЙ
    // =========================================================================

    /**
     * Подписка на событие
     * @param {string} eventName
     * @param {function} callback
     */
    function on(eventName, callback) {
        if (typeof callback !== 'function') {
            console.warn('[KizamiaEconomy] Callback должен быть функцией');
            return;
        }
        if (!eventListeners[eventName]) {
            eventListeners[eventName] = [];
        }
        eventListeners[eventName].push(callback);
    }

    /**
     * Отписка от события
     */
    function off(eventName, callback) {
        if (!eventListeners[eventName]) return;
        if (!callback) {
            eventListeners[eventName] = [];
            return;
        }
        eventListeners[eventName] = eventListeners[eventName].filter(cb => cb !== callback);
    }

    /**
     * Одноразовая подписка на событие
     */
    function once(eventName, callback) {
        const wrapper = function(eventData) {
            callback(eventData);
            off(eventName, wrapper);
        };
        on(eventName, wrapper);
    }

    // =========================================================================
    // ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ДЛЯ ИНТЕГРАЦИИ
    // =========================================================================

    /**
     * Быстрая проверка: можно ли совершить покупку
     */
    function canAfford(price) {
        if (!isInitialized) init();
        return data.coins >= price;
    }

    /**
     * Покупка предмета из каталога (атомарная операция)
     * @param {string} itemId
     * @returns {object} - { success, error?, item? }
     */
    function purchase(itemId) {
        if (!isInitialized) init();

        const item = CATALOG[itemId];
        if (!item) {
            return { success: false, error: 'Предмет не найден в каталоге' };
        }

        // Проверка: не куплен ли уже (для permanent)
        if (item.type === 'permanent' && hasItem(itemId)) {
            return { success: false, error: 'Предмет уже куплен' };
        }

        // Проверка баланса
        if (!canAfford(item.price)) {
            return { success: false, error: 'Недостаточно монет' };
        }

        // Списываем монеты
        if (!spendCoins(item.price, itemId)) {
            return { success: false, error: 'Ошибка списания монет' };
        }

        // Разблокируем предмет
        if (item.type === 'permanent' || item.type === 'toggleable') {
            unlockItem(itemId);
        }

        // Активируем бустер, если это он
        if (itemId === 'booster_x2_7days') {
            activateBooster();
        }

        _emit('purchaseCompleted', { itemId: itemId, price: item.price });
        return { success: true, item: item };
    }

    // =========================================================================
    // ПУБЛИЧНЫЙ ИНТЕРФЕЙС
    // =========================================================================

    return {
        // Инициализация
        init: init,
        
        // Монеты
        getCoins: getCoins,
        addCoins: addCoins,
        spendCoins: spendCoins,
        canAfford: canAfford,
        
        // Бустер
        getBoostMultiplier: getBoostMultiplier,
        getBoosterInfo: getBoosterInfo,
        activateBooster: activateBooster,
        
        // Предметы и покупки
        getCatalog: getCatalog,
        hasItem: hasItem,
        unlockItem: unlockItem,
        getUnlockedItems: getUnlockedItems,
        purchase: purchase,
        
        // Курсоры
        getAvailableCursors: getAvailableCursors,
        getActiveCursor: getActiveCursor,
        setActiveCursor: setActiveCursor,
        getCustomCursor: getCustomCursor,
        setCustomCursor: setCustomCursor,
        
        // Имя пользователя
        getUserName: getUserName,
        setUserName: setUserName,
        
        // Золотая тема
        isGoldThemeActive: isGoldThemeActive,
        setGoldTheme: setGoldTheme,
        
        // Статистика
        getStats: getStats,
        
        // Экспорт/импорт
        exportData: exportData,
        exportToFile: exportToFile,
        importData: importData,
        resetData: resetData,
        
        // События
        on: on,
        off: off,
        once: once
    };
})();

// Автоматическая инициализация при загрузке скрипта
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => KizamiaEconomy.init());
} else {
    KizamiaEconomy.init();
}
