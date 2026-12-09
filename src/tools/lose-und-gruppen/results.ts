
import { buttonMarkup, find, Pager } from '../../shared/ui/components';
import type { Person } from './model';

interface Slot {
  person: Person;
  index: number;
}

interface ResultCard {
  group: number;
  continued: boolean;
  slots: Slot[];
}

export function mountResults(stage: HTMLElement, rerun: () => void) {
  stage.classList.add('class-projection');
  stage.innerHTML = `
    <h2 class="class-projection-title"></h2>
    <div class="result-board"></div>
    <footer class="projection-footer class-result-footer">
      ${buttonMarkup('Animation überspringen', 'right', 'skip-reveal')}
      ${buttonMarkup('Erneut auslosen', 'shuffle', 'rerun')}
    </footer>
    <div class="sr-only reveal-status" role="status"></div>`;
  const heading = find(stage, '.class-projection-title');
  const board = find(stage, '.result-board');
  const skip = find<HTMLButtonElement>(stage, '.skip-reveal');
  const again = find<HTMLButtonElement>(stage, '.rerun');
  const status = find(stage, '.reveal-status');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pager = new Pager(stage, (index) => {
    followReveal = false;
    page = index;
    renderPage();
  });
  find(stage, '.class-result-footer').prepend(pager.element);

  let groups: Person[][] = [];
  let drawn: Person[] = [];
  let mode: 'draw' | 'groups' = 'draw';
  let total = 0;
  let page = 0;
  let pages: ResultCard[][] = [];
  let dimensions = '';
  let revealed = 0;
  let followReveal = true;
  let revealInterval = 0;
  let pageSlots: { slot: Slot; element: HTMLElement }[] = [];

  function updateButtons(): void {
    const working = mode === 'groups' && revealed < total;
    skip.hidden = !working;
    again.hidden = working;
  }

  function paintNames(animate: boolean): void {
    for (const { slot, element } of pageSlots) {
      if (slot.index >= revealed || element.classList.contains('revealed')) continue;
      element.textContent = slot.person.name;
      element.title = slot.person.name;
      element.classList.add('revealed');
      if (animate) {
        element.classList.add('reveal-in');
        element.addEventListener('animationend', () => element.classList.remove('reveal-in'), { once: true });
      }
    }
  }

  function renderPage(): void {
    pager.update(page, Math.max(1, pages.length));
    board.replaceChildren();
    pageSlots = [];
    for (const card of pages[page] ?? []) {
      const tile = document.createElement('article');
      tile.className = 'card result-card';
      if (mode === 'groups') {
        const name = document.createElement('h3');
        name.textContent = 'Gruppe ' + card.group + (card.continued ? ' · Fortsetzung' : '');
        tile.append(name);
      }
      const list = document.createElement('ul');
      for (const slot of card.slots) {
        const li = document.createElement('li');
        li.className = 'result-slot';
        li.innerHTML = '<span class="sr-only">Freier Platz</span>';
        list.append(li);
        pageSlots.push({ slot, element: li });
      }
      tile.append(list);
      board.append(tile);
    }
    paintNames(false);
  }

  function rebuildPages(): void {
    const width = board.clientWidth;
    const height = board.clientHeight;
    if (width === 0 || height === 0) return;
    const newDimensions = width + '×' + height;
    if (dimensions === newDimensions) return;
    dimensions = newDimensions;
    const anchor = pages[page]?.[0]?.slots[0]?.index ?? 0;
    const gap = 12;
    const columns = Math.max(1, Math.min(4, Math.floor((width + gap) / (264 + gap))));
    let rows: number;
    let cards: ResultCard[];
    if (mode === 'groups') {
      const slotHeight = Math.max(32, Math.min(52, Math.floor(height * .067)));
      const headerAndPadding = 58;
      const preferredSlots = Math.min(5, groups.reduce((largest, group) => Math.max(largest, group.length), 1));
      rows = Math.max(1, Math.min(3, Math.floor((height + gap) / (headerAndPadding + slotHeight * preferredSlots + gap))));
      const capacity = Math.max(1, Math.floor(((height - (rows - 1) * gap) / rows - headerAndPadding) / slotHeight));
      board.style.setProperty('--slot-height', slotHeight + 'px');
      cards = [];
      let index = 0;
      for (const [group, people] of groups.entries()) {
        for (let start = 0; start < people.length; start += capacity) {
          const slots = people.slice(start, start + capacity).map((person) => ({ person, index: index++ }));
          cards.push({ group: group + 1, continued: start > 0, slots });
        }
      }
    } else {
      rows = Math.max(1, Math.min(3, Math.floor((height + gap) / (120 + gap))));
      cards = drawn.map((person, index) => ({ group: 0, continued: false, slots: [{ person, index }] }));
    }
    const displayColumns = Math.min(columns, Math.max(1, cards.length));
    const pageSize = displayColumns * rows;
    pages = [];
    for (let index = 0; index < cards.length; index += pageSize) pages.push(cards.slice(index, index + pageSize));
    page = Math.max(0, pages.findIndex((items) => items.some((item) => item.slots.some((slot) => slot.index === anchor))));
    board.style.setProperty('--result-cols', String(displayColumns));
    board.style.setProperty('--result-rows', String(Math.min(rows, Math.ceil(cards.length / displayColumns)) || 1));
    board.classList.toggle('single-result', mode === 'draw' && cards.length === 1);
    renderPage();
  }

  function finish(): void {
    if (mode !== 'groups' || revealed === total) return;
    window.clearInterval(revealInterval);
    revealed = total;
    paintNames(false);
    updateButtons();
    status.textContent = 'Auslosung abgeschlossen.';
  }

  function revealNext(): void {
    const index = revealed++;
    const target = pages.findIndex((items) => items.some((item) => item.slots.some((slot) => slot.index === index)));
    if (followReveal && target >= 0 && target !== page) {
      page = target;
      // Build the next board with empty slots before painting the current name.
      revealed--;
      renderPage();
      revealed++;
    }
    paintNames(true);
    if (revealed === total) {
      window.clearInterval(revealInterval);
      updateButtons();
      status.textContent = 'Auslosung abgeschlossen.';
    }
  }

  function prepare(nextMode: 'draw' | 'groups', animate = true): void {
    window.clearInterval(revealInterval);
    mode = nextMode;
    board.dataset.mode = mode;
    total = mode === 'groups' ? groups.reduce((sum, group) => sum + group.length, 0) : drawn.length;
    revealed = mode === 'groups' && animate && !motion.matches ? 0 : total;
    heading.textContent = mode === 'groups' ? 'Ausgeloste Gruppen' : (drawn.length === 1 ? 'Gezogener Name' : 'Gezogene Namen');
    status.textContent = '';
    page = 0;
    pages = [];
    dimensions = '';
    followReveal = true;
    rebuildPages();
    updateButtons();
    if (revealed < total) revealInterval = window.setInterval(revealNext, 250);
  }

  skip.addEventListener('click', () => {
    finish();
    again.focus();
  });
  again.addEventListener('click', rerun);
  motion.addEventListener('change', (event) => {
    if (event.matches) finish();
  });
  new ResizeObserver(rebuildPages).observe(board);

  return {
    showDraw(people: Person[]) {
      drawn = people;
      prepare('draw');
    },
    showGroups(distribution: Person[][], animate = true) {
      groups = distribution;
      prepare('groups', animate);
    },
    resume() {
      rebuildPages();
    },
    allowRerun(allowed: boolean) {
      again.disabled = !allowed;
    },
  };
}
