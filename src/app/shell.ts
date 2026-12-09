
import { dismissOnBackdrop, find, showDialog } from '../shared/ui/components';
import { icon } from '../shared/ui/icons';
import { tools } from './tool-registry';

const themeKey = 'tafelzeit-farbschema';
type Theme = 'light' | 'dark';

function setupTheme(toggle: HTMLButtonElement): void {
  const system = matchMedia('(prefers-color-scheme: dark)');
  let choice: Theme | undefined;
  try {
    const saved = localStorage.getItem(themeKey);
    if (saved === 'light' || saved === 'dark') choice = saved;
  } catch {
    // The automatic theme also works with disabled browser storage.
  }
  const current = () => choice ?? (system.matches ? 'dark' : 'light');
  function update(): void {
    const theme = current();
    document.documentElement.dataset.theme = theme;
    toggle.setAttribute('aria-pressed', String(theme === 'dark'));
  }
  toggle.addEventListener('click', () => {
    choice = current() === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(themeKey, choice);
    } catch {
      // Keep the choice in memory for the current visit.
    }
    update();
  });
  system.addEventListener('change', update);
  update();
}

function setupClock(clock: HTMLTimeElement, date: HTMLTimeElement): void {
  const timeFormatter = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const dateFormatter = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  let timeout = 0;
  function tick(): void {
    window.clearTimeout(timeout);
    const now = new Date();
    const time = timeFormatter.format(now);
    clock.dateTime = time;
    clock.textContent = time;
    date.dateTime = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
    date.textContent = dateFormatter.format(now);
    timeout = window.setTimeout(tick, 60_020 - now.getSeconds() * 1_000 - now.getMilliseconds());
  }
  tick();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) tick();
  });
  window.addEventListener('pageshow', tick);
}

export function mountShell(root: HTMLElement): void {
  root.className = 'shell';
  root.innerHTML = `
    <header class="topbar">
      <button type="button" class="brand">${icon('board', 22)}<span class="brand-wordmark">Tafelzeit</span><span class="brand-return">Zur Uhr</span></button>
      <nav class="tool-nav" aria-label="Werkzeuge" hidden></nav>
      <div class="top-actions">
        <button type="button" class="theme-switch" aria-label="Dunkelmodus" title="Hell- oder Dunkelmodus wechseln">
          <span class="theme-thumb"></span><span>${icon('sun', 17)}</span><span>${icon('moon', 17)}</span>
        </button>
        <button type="button" class="button icon-button fullscreen" aria-label="Vollbild" title="Vollbild">${icon('fullscreen')}</button>
      </div>
    </header>
    <main>
      <section class="clock-home" aria-label="Startuhr">
        <div class="clock-board">
          <div class="clock-face">
            <time class="clock-time"></time>
            <time class="clock-date"></time>
            <button type="button" class="button primary open-tools" aria-haspopup="dialog" aria-expanded="false">
              ${icon('menu', 20)}<span>Werkzeuge öffnen</span>${icon('right', 19)}
            </button>
          </div>
        </div>
      </section>
      <div class="tools-area" hidden></div>
    </main>
    <dialog class="tool-menu" aria-labelledby="menu-title">
      <div class="dialog-heading">
        <h2 id="menu-title">Werkzeuge</h2>
        <button type="button" class="button icon-button close-menu" aria-label="Werkzeugmenü schließen">${icon('close')}</button>
      </div>
      <div class="menu-grid"></div>
    </dialog>
    <div class="sr-only fullscreen-status" role="status"></div>`;

  const home = find(root, '.clock-home');
  const area = find(root, '.tools-area');
  const navigation = find(root, '.tool-nav');
  const menu = find<HTMLDialogElement>(root, '.tool-menu');
  const opener = find<HTMLButtonElement>(root, '.open-tools');
  const brand = find<HTMLButtonElement>(root, '.brand');
  const fullscreen = find<HTMLButtonElement>(root, '.fullscreen');
  const theme = find<HTMLButtonElement>(root, '.theme-switch');
  let active: string | null = null;
  let presentationOpener: HTMLElement | null = null;
  let fullscreenFallback = false;

  setupClock(find(root, '.clock-time'), find(root, '.clock-date'));
  setupTheme(theme);
  dismissOnBackdrop(menu);

  function syncFullscreen(): void {
    const isFull = Boolean(document.fullscreenElement) || fullscreenFallback;
    const label = isFull ? 'Vollbild beenden' : 'Vollbild';
    fullscreen.innerHTML = icon(isFull ? 'shrink' : 'fullscreen');
    fullscreen.title = label;
    fullscreen.setAttribute('aria-label', label);
    fullscreen.setAttribute('aria-pressed', String(isFull));
    root.classList.toggle('fullscreen-fallback', fullscreenFallback);
  }

  fullscreen.addEventListener('click', async () => {
    const status = find(root, '.fullscreen-status');
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => undefined);
    } else if (fullscreenFallback) {
      fullscreenFallback = false;
      status.textContent = '';
    } else {
      try {
        if (!document.documentElement.requestFullscreen) throw new Error('Fullscreen API nicht verfügbar');
        await document.documentElement.requestFullscreen();
      } catch {
        fullscreenFallback = true;
        status.textContent = 'Die Ansicht nutzt das ganze Browserfenster.';
      }
    }
    syncFullscreen();
  });
  document.addEventListener('fullscreenchange', syncFullscreen);
  syncFullscreen();

  const views = new Map(tools.map((tool) => {
    const view = document.createElement('section');
    view.className = 'tool-view';
    view.dataset.accent = tool.accent;
    view.hidden = true;
    view.innerHTML = `
      <div class="tool-editor">
        <h1 class="tool-title" tabindex="-1"><span class="icon-badge">${icon(tool.icon, 27)}</span>${tool.title}</h1>
        <div class="tool-content"></div>
      </div>
      <section class="projection" aria-label="${tool.title} – Projektion" hidden>
        <header class="projection-bar">
          <button type="button" class="button exit-projection">${icon('edit', 19)}<span>Zur Bearbeitung</span></button>
          <div class="projection-actions"></div>
        </header>
        <div class="projection-content" tabindex="-1"></div>
      </section>`;
    const editor = find(view, '.tool-editor');
    const stage = find(view, '.projection');
    const body = find(view, '.projection-content');
    const bar = find(view, '.projection-actions');
    const exit = find(view, '.exit-projection');
    const menuCard = document.createElement('button');
    menuCard.type = 'button';
    menuCard.className = 'menu-card';
    menuCard.dataset.accent = tool.accent;
    menuCard.innerHTML = '<span class="icon-badge">' + icon(tool.icon, 26) +
      '</span><span class="menu-card-copy"><strong>' + tool.title + '</strong><span>' +
      tool.description + '</span></span>' + icon('right', 18);
    menuCard.addEventListener('click', () => {
      menu.close();
      openTool(tool.id);
    });
    find(menu, '.menu-grid').append(menuCard);

    const navButton = document.createElement('button');
    navButton.type = 'button';
    navButton.className = 'tool-tab';
    navButton.dataset.accent = tool.accent;
    navButton.setAttribute('aria-label', tool.title);
    navButton.title = tool.title;
    navButton.innerHTML = icon(tool.icon, 19) + '<span>' + tool.shortTitle + '</span>';
    navButton.addEventListener('click', () => openTool(tool.id));
    navigation.append(navButton);

    exit.addEventListener('click', () => closeProjection());
    area.append(view);
    const entry = { tool, view, editor, stage, body, bar, navButton, mounted: false };
    return [tool.id, entry] as const;
  }));

  function restoreTopActions(): void {
    find(root, '.top-actions').append(theme, fullscreen);
  }

  function closeProjection(restoreFocus = true): void {
    if (!active || !presentationOpener) return;
    const entry = views.get(active)!;
    entry.stage.hidden = true;
    entry.editor.hidden = false;
    root.classList.remove('is-presenting');
    restoreTopActions();
    const trigger = presentationOpener;
    presentationOpener = null;
    if (restoreFocus) {
      const target = trigger.isConnected && !trigger.closest('[hidden]') ? trigger : find(entry.editor, 'h1');
      target.focus();
    }
  }

  function openTool(id: string | null): void {
    const selected = id ? views.get(id) : undefined;
    if (id && !selected) return;
    closeProjection(false);
    active = id;
    root.classList.toggle('has-tool', Boolean(selected));
    home.hidden = Boolean(selected);
    area.hidden = !selected;
    navigation.hidden = !selected;
    for (const [viewId, view] of views) {
      view.view.hidden = viewId !== id;
      if (viewId === id) view.navButton.setAttribute('aria-current', 'page');
      else view.navButton.removeAttribute('aria-current');
    }
    if (!selected) {
      opener.focus();
      return;
    }
    if (!selected.mounted) {
      selected.tool.mount({
        editor: find(selected.editor, '.tool-content'),
        stage: selected.body,
        present(trigger) {
          if (selected.view.hidden) return;
          presentationOpener ??= trigger;
          selected.editor.hidden = true;
          selected.stage.hidden = false;
          root.classList.add('is-presenting');
          selected.bar.append(theme, fullscreen);
          selected.body.focus({ preventScroll: true });
        },
        openTool,
      });
      selected.mounted = true;
    }
    find(selected.editor, 'h1').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  opener.addEventListener('click', () => {
    opener.setAttribute('aria-expanded', 'true');
    showDialog(menu, opener);
  });
  menu.addEventListener('close', () => {
    opener.setAttribute('aria-expanded', 'false');
    if (active) find(views.get(active)!.editor, 'h1').focus({ preventScroll: true });
  });
  find(menu, '.close-menu').addEventListener('click', () => menu.close());
  brand.addEventListener('click', () => openTool(null));
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
    if (fullscreenFallback) {
      fullscreenFallback = false;
      syncFullscreen();
    } else if (presentationOpener) {
      closeProjection();
    }
  });
}
