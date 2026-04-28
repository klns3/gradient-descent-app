(function () {
    const THEME_KEY = 'luft_theme';

    function getSavedTheme() {
        return localStorage.getItem(THEME_KEY) || 'light';
    }

    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);

        const buttons = document.querySelectorAll('[data-theme-toggle]');

        buttons.forEach(button => {
            button.textContent = theme === 'dark' ? '☀️ Светлая тема' : '🌙 Тёмная тема';
        });

        window.dispatchEvent(new CustomEvent('themeChanged', {
            detail: {
                theme: theme
            }
        }));
    }

    function toggleTheme() {
        const currentTheme = getSavedTheme();
        const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';

        localStorage.setItem(THEME_KEY, nextTheme);
        applyTheme(nextTheme);
    }

    document.addEventListener('DOMContentLoaded', function () {
        applyTheme(getSavedTheme());

        const buttons = document.querySelectorAll('[data-theme-toggle]');

        buttons.forEach(button => {
            button.addEventListener('click', toggleTheme);
        });
    });
})();