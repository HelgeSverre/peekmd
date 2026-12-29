const THEME_INIT_SCRIPT = `(function(){var m=document.querySelector('meta[name="color-scheme"]');var s=null;try{s=localStorage.getItem('dark');}catch{}var d=s!==null?s==='true':window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d);if(m)m.content=s!==null?(d?'dark':'light'):'light dark';})();`;

const LIVE_RELOAD_SCRIPT = `
  // Keep server alive on refresh
  fetch('/ping').catch(() => {});

  const notifyClose = () => {
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/close');
    } else {
      fetch('/close', { keepalive: true }).catch(() => {});
    }
  };
  window.addEventListener('pagehide', notifyClose);

  // Live reload over WebSocket with capped backoff
  let reconnectDelay = 1000;
  function connectReload() {
    let ws;
    try {
      ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    } catch {
      return;
    }
    ws.onopen = () => {
      reconnectDelay = 1000;
    };
    ws.onmessage = (event) => {
      if (event.data === 'reload') location.reload();
    };
    ws.onclose = () => {
      setTimeout(connectReload, reconnectDelay);
      reconnectDelay = Math.min(reconnectDelay * 2, 5000);
    };
  }
  connectReload();
`;

export function getThemeInitScript(): string {
  return THEME_INIT_SCRIPT;
}

export function getScripts(): string {
  return `
    ${LIVE_RELOAD_SCRIPT}

    // Dark mode (two-state override that reverts to system default when matching OS)
    const colorSchemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
    const toggle = document.getElementById('darkToggle');

    const getStoredDark = () => {
      try {
        return localStorage.getItem('dark');
      } catch {
        return null;
      }
    };

    const applyTheme = (dark, hasOverride) => {
      document.documentElement.classList.toggle('dark', dark);
      if (colorSchemeMeta) {
        colorSchemeMeta.content = hasOverride ? (dark ? 'dark' : 'light') : 'light dark';
      }
      if (window.updateMermaidTheme) window.updateMermaidTheme(dark);
    };

    const syncThemeFromStorage = () => {
      const stored = getStoredDark();
      const dark = stored !== null ? stored === 'true' : colorSchemeQuery.matches;
      applyTheme(dark, stored !== null);
    };

    if (toggle) {
      toggle.addEventListener('click', () => {
        const target = !document.documentElement.classList.contains('dark');
        const matchesSystem = target === colorSchemeQuery.matches;
        try {
          if (matchesSystem) {
            localStorage.removeItem('dark');
          } else {
            localStorage.setItem('dark', String(target));
          }
        } catch {}
        applyTheme(target, !matchesSystem);
      });
    }

    colorSchemeQuery.addEventListener('change', (e) => {
      if (getStoredDark() === null) {
        applyTheme(e.matches, false);
      }
    });

    window.addEventListener('storage', (e) => {
      if (e.key === 'dark') {
        syncThemeFromStorage();
      }
    });

    // File tree collapse state
    const fileTree = document.querySelector('details.Box-tree');
    if (fileTree) {
      try {
        const storedTree = localStorage.getItem('fileTreeOpen');
        if (storedTree !== null) {
          fileTree.open = storedTree === 'true';
        }
      } catch {}
      fileTree.addEventListener('toggle', () => {
        try {
          localStorage.setItem('fileTreeOpen', String(fileTree.open));
        } catch {}
      });
    }

    // Copy raw markdown button
    const copyBtn = document.getElementById('copyBtn');
    const toast = document.getElementById('toast');
    let toastTimer;
    const showToast = (message) => {
      if (!toast) return;
      toast.textContent = message;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), 2000);
    };

    if (copyBtn) {
      copyBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const rawContentEl = document.getElementById('raw-content');
        if (!rawContentEl) return;
        try {
          const rawContent = JSON.parse(rawContentEl.textContent || '""');
          await navigator.clipboard.writeText(rawContent);
          showToast('Copied!');
        } catch {
          showToast('Failed to copy');
        }
      });
    }
  `;
}

export function getMermaidInit(): string {
  return `
    import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';

    const getDiagrams = () => Array.from(document.querySelectorAll('pre.mermaid'));

    const preserveSources = (diagrams) => {
      for (const el of diagrams) {
        if (!el.hasAttribute('data-mermaid-src')) {
          el.setAttribute('data-mermaid-src', el.textContent || '');
        }
      }
    };

    let renderQueue = Promise.resolve();

    const renderMermaid = async (isDark) => {
      const diagrams = getDiagrams();
      if (diagrams.length === 0) return;

      preserveSources(diagrams);
      mermaid.initialize({
        startOnLoad: false,
        theme: isDark ? 'dark' : 'default'
      });

      for (const el of diagrams) {
        el.removeAttribute('data-processed');
        el.textContent = el.getAttribute('data-mermaid-src') || '';
      }
      await mermaid.run({ nodes: diagrams });
    };

    window.updateMermaidTheme = (isDark) => {
      renderQueue = renderQueue.then(() => renderMermaid(isDark)).catch(() => {});
      return renderQueue;
    };

    window.updateMermaidTheme(document.documentElement.classList.contains('dark'));
  `;
}
