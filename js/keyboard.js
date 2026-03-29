/**
 * 键盘快捷键管理器
 */
class KeyboardManager {
    constructor() {
        this.shortcuts = new Map();
        this.isEnabled = true;

        // 绑定键盘事件
        this.handleKeyDown = this.handleKeyDown.bind(this);
        document.addEventListener('keydown', this.handleKeyDown);
    }

    /**
     * 注册快捷键
     * @param {string} key - 按键 (如 '1', 'Ctrl+s')
     * @param {Function} callback - 回调函数
     * @param {Object} options - 选项
     * @param {boolean} options.preventDefault - 是否阻止默认行为
     * @param {string} options.description - 快捷键描述
     */
    register(key, callback, options = {}) {
        const normalizedKey = this.normalizeKey(key);
        this.shortcuts.set(normalizedKey, {
            callback,
            preventDefault: options.preventDefault !== false,
            description: options.description || ''
        });
    }

    /**
     * 注销快捷键
     * @param {string} key
     */
    unregister(key) {
        const normalizedKey = this.normalizeKey(key);
        this.shortcuts.delete(normalizedKey);
    }

    /**
     * 处理键盘按下事件
     * @param {KeyboardEvent} e
     */
    handleKeyDown(e) {
        if (!this.isEnabled) return;

        // 如果焦点在输入框中，不处理快捷键（除了 Esc）
        const activeElement = document.activeElement;
        const isInputFocused = activeElement && (
            activeElement.tagName === 'INPUT' ||
            activeElement.tagName === 'TEXTAREA' ||
            activeElement.isContentEditable
        );

        if (isInputFocused && e.key !== 'Escape') {
            return;
        }

        // 构建快捷键字符串
        const keyCombo = this.buildKeyCombo(e);
        const normalizedKey = this.normalizeKey(keyCombo);
        const shortcut = this.shortcuts.get(normalizedKey);

        if (shortcut) {
            if (shortcut.preventDefault) {
                e.preventDefault();
            }
            shortcut.callback(e);
        }
    }

    /**
     * 构建快捷键组合字符串
     * @param {KeyboardEvent} e
     * @returns {string}
     */
    buildKeyCombo(e) {
        const parts = [];

        if (e.ctrlKey) parts.push('Ctrl');
        if (e.altKey) parts.push('Alt');
        if (e.shiftKey) parts.push('Shift');
        if (e.metaKey) parts.push('Cmd');

        // 处理特殊键
        let key = e.key;
        if (key === ' ') key = 'Space';
        if (key === 'ArrowLeft') key = 'Left';
        if (key === 'ArrowRight') key = 'Right';
        if (key === 'ArrowUp') key = 'Up';
        if (key === 'ArrowDown') key = 'Down';

        parts.push(key);

        return parts.join('+');
    }

    /**
     * 规范化快捷键字符串
     * @param {string} key
     * @returns {string}
     */
    normalizeKey(key) {
        return key
            .replace(/\s+/g, '')
            .replace(/control/gi, 'Ctrl')
            .replace(/command/gi, 'Cmd')
            .replace(/option/gi, 'Alt')
            .toLowerCase();
    }

    /**
     * 启用/禁用快捷键
     * @param {boolean} enabled
     */
    setEnabled(enabled) {
        this.isEnabled = enabled;
    }

    /**
     * 获取所有快捷键列表
     * @returns {Array}
     */
    getAllShortcuts() {
        const result = [];
        this.shortcuts.forEach((value, key) => {
            result.push({
                key,
                description: value.description
            });
        });
        return result;
    }

    /**
     * 销毁
     */
    destroy() {
        document.removeEventListener('keydown', this.handleKeyDown);
        this.shortcuts.clear();
    }
}

// 导出
if (typeof module !== 'undefined' && module.exports) {
    module.exports = KeyboardManager;
}
