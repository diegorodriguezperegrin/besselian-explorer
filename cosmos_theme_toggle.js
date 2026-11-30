/* =========================================================================
   COSMOS MATARÓ - CONTROLADOR COMPARTIDO DE TEMA CLARO / OSCURO
   Sincroniza data-theme="light" en localStorage('skycal_theme') y actualiza
   el botón #btn-theme-toggle en las páginas con cabecera unificada.
   ========================================================================= */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'skycal_theme';
  const LABELS = {
    light: { es: 'Oscuro', ca: 'Fosc', en: 'Dark' },
    dark: { es: 'Claro', ca: 'Clar', en: 'Light' }
  };

  let onThemeChangeCb = null;

  function getLang() {
    const l = (document.documentElement.lang || 'es').toLowerCase().slice(0, 2);
    return (l === 'ca' || l === 'en') ? l : 'es';
  }

  function updateThemeButtonLabel() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const icon = document.getElementById('theme-toggle-icon');
    const label = document.getElementById('theme-toggle-label');
    if (icon) {
      icon.className = isLight ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
    }
    if (label) {
      const lang = getLang();
      label.textContent = isLight ? LABELS.light[lang] : LABELS.dark[lang];
    }
  }

  function applyTheme(theme, persist) {
    if (theme === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    updateThemeButtonLabel();
    if (persist) {
      try { localStorage.setItem(STORAGE_KEY, theme); } catch (e) {}
    }
    if (typeof onThemeChangeCb === 'function') {
      onThemeChangeCb(theme);
    }
  }

  function toggleTheme() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    applyTheme(isLight ? 'dark' : 'light', true);
  }

  function initCosmosTheme(options) {
    onThemeChangeCb = (options && typeof options.onChange === 'function') ? options.onChange : null;
    let savedTheme = 'light';
    try { savedTheme = localStorage.getItem(STORAGE_KEY) || 'light'; } catch (e) {}
    applyTheme(savedTheme, false);
  }

  if (typeof MutationObserver === 'function') {
    const obs = new MutationObserver(updateThemeButtonLabel);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  global.CosmosTheme = {
    init: initCosmosTheme,
    apply: applyTheme,
    toggle: toggleTheme,
    updateLabel: updateThemeButtonLabel
  };
  global.toggleTheme = toggleTheme;
  global.applyTheme = applyTheme;
  global.updateThemeButtonLabel = updateThemeButtonLabel;
  global.updateThemeToggleUI = updateThemeButtonLabel;
})(window);
