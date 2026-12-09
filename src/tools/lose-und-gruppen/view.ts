
import type { ToolContext } from '../../app/tool-registry';
import { buttonMarkup, dismissOnBackdrop, find, showDialog } from '../../shared/ui/components';
import { icon } from '../../shared/ui/icons';
import { allocateGroups, NameBag, parseNames, suggestSizes, validSizes, type Person } from './model';
import { mountResults } from './results';
import './classroom.css';

type Mode = 'draw' | 'groups';

export function mountClassroom({ editor, stage, present }: ToolContext): void {
  editor.innerHTML = `
    <div class="classroom-layout">
      <section class="card stack roster-card" aria-labelledby="roster-title">
        <div class="roster-heading">
          <h2 id="roster-title">Klassenliste</h2>
          <span class="roster-count" role="status"></span>
        </div>
        <p class="roster-note">${icon('info', 19)}<span>Die Liste bleibt in diesem Tab. Beim Neuladen geht sie verloren. Mit „Exportieren“ kannst du sie sichern.</span></p>
        <form class="stack add-names" autocomplete="off">
          <label class="sr-only" for="new-names">Namen hinzufügen, ein Name pro Zeile</label>
          <textarea id="new-names" rows="2" placeholder="Ein Name pro Zeile"></textarea>
          <div class="row roster-actions">
            <button type="submit" class="button soft">${icon('plus', 19)}<span>Hinzufügen</span></button>
            ${buttonMarkup('Importieren', 'upload', 'import-names')}
            ${buttonMarkup('Exportieren', 'download', 'export-names')}
            <input id="roster-file" type="file" accept=".txt,text/plain" hidden>
          </div>
        </form>
        <p class="roster-status sr-only" role="status"></p>
        <ul class="roster-list" aria-label="Namen der Klasse"></ul>
      </section>
      <section class="card stack randomizer" aria-labelledby="randomizer-title">
        <h2 id="randomizer-title">Auslosen</h2>
        <div class="mode-switch" aria-label="Auslosungsmodus">
          <button type="button" class="button" data-mode="draw">${icon('shuffle', 19)}<span>Namen ziehen</span></button>
          <button type="button" class="button" data-mode="groups">${icon('groups', 19)}<span>Gruppen bilden</span></button>
        </div>
        <div class="stack draw-controls">
          <label class="field">Anzahl der Namen
            <input type="number" class="draw-count" min="1" value="1" inputmode="numeric">
          </label>
          <label class="check-control"><input type="checkbox" class="unique-round"> Ohne Wiederholung bis Rundenende</label>
          <div class="round-info row" hidden>
            <p class="muted round-count" role="status"></p>
            ${buttonMarkup('Neue Runde starten', 'reset', 'new-round')}
          </div>
          <div class="row">
            ${buttonMarkup('Jetzt ziehen', 'shuffle', 'primary draw-start')}
            ${buttonMarkup('Ergebnis anzeigen', 'fullscreen', 'draw-resume')}
          </div>
        </div>
        <div class="stack group-controls" hidden>
          <div class="group-standard">
            <label class="field">Standardgruppengröße
              <select class="default-size">${[2, 3, 4, 5, 6, 7, 8].map((size) =>
                '<option value="' + size + '"' + (size === 4 ? ' selected' : '') + '>' + size + 'er-Gruppen</option>').join('')}</select>
            </label>
            ${buttonMarkup('Vorschlag übernehmen', 'reset', 'default-groups')}
          </div>
          <div class="group-sizing">
            <h3>Gruppengrößen</h3>
            <div class="sizes" aria-label="Gruppengrößen bearbeiten"></div>
            ${buttonMarkup('Gruppe hinzufügen', 'plus', 'add-group')}
          </div>
          <p class="group-status" role="status"></p>
          <div class="row">
            ${buttonMarkup('Gruppen auslosen', 'shuffle', 'primary group-start')}
            ${buttonMarkup('Ergebnis anzeigen', 'fullscreen', 'group-resume')}
          </div>
        </div>
      </section>
    </div>
    <dialog class="import-dialog" aria-labelledby="import-title">
      <div class="dialog-heading">
        <h2 id="import-title">Namensliste importieren</h2>
        <button type="button" class="button icon-button import-close" aria-label="Import schließen">${icon('close')}</button>
      </div>
      <div class="stack">
        <p class="import-summary"></p>
        <ol class="import-preview"></ol>
        <div class="row">
          ${buttonMarkup('Ergänzen', 'plus', 'primary import-append')}
          ${buttonMarkup('Ersetzen', 'reset', 'import-replace')}
          <button type="button" class="button import-cancel">Abbrechen</button>
        </div>
      </div>
    </dialog>`;

  const roster = find<HTMLUListElement>(editor, '.roster-list');
  const count = find(editor, '.roster-count');
  const rosterStatus = find(editor, '.roster-status');
  const add = find<HTMLFormElement>(editor, '.add-names');
  const names = find<HTMLTextAreaElement>(add, 'textarea');
  const file = find<HTMLInputElement>(editor, '#roster-file');
  const importButton = find<HTMLButtonElement>(editor, '.import-names');
  const exportButton = find<HTMLButtonElement>(editor, '.export-names');
  const dialog = find<HTMLDialogElement>(editor, '.import-dialog');
  const summary = find(dialog, '.import-summary');
  const preview = find(dialog, '.import-preview');
  const append = find<HTMLButtonElement>(dialog, '.import-append');
  const replace = find<HTMLButtonElement>(dialog, '.import-replace');
  const modeButtons = [...editor.querySelectorAll<HTMLButtonElement>('[data-mode]')];
  const drawControls = find(editor, '.draw-controls');
  const groupControls = find(editor, '.group-controls');
  const drawCount = find<HTMLInputElement>(editor, '.draw-count');
  const unique = find<HTMLInputElement>(editor, '.unique-round');
  const round = find(editor, '.round-info');
  const roundCount = find(editor, '.round-count');
  const drawStart = find<HTMLButtonElement>(editor, '.draw-start');
  const groupStart = find<HTMLButtonElement>(editor, '.group-start');
  const groupStartLabel = find(groupStart, 'span');
  const drawResume = find<HTMLButtonElement>(editor, '.draw-resume');
  const groupResume = find<HTMLButtonElement>(editor, '.group-resume');
  const defaultSize = find<HTMLSelectElement>(editor, '.default-size');
  const sizeList = find(editor, '.sizes');
  const groupStatus = find(editor, '.group-status');
  const addGroup = find<HTMLButtonElement>(editor, '.add-group');

  let id = 0;
  let people: Person[] = [];
  let pending: string[] = [];
  let mode: Mode = 'draw';
  let displayed: Mode | undefined;
  let drawn: Person[] = [];
  let groups: Person[][] = [];
  let sizes: number[] = [];
  let customSizes = false;
  const bag = new NameBag();
  const results = mountResults(stage, () => {
    if (displayed === 'groups') runGroups(groupStart);
    else runDraw(drawStart);
  });

  function useSuggestion(): void {
    customSizes = false;
    sizes = suggestSizes(people.filter((item) => item.present).length, Number(defaultSize.value));
    renderSizes();
  }

  function rosterChanged(): void {
    if (!customSizes) useSuggestion();
    updateControls();
  }

  function renderRoster(): void {
    roster.replaceChildren();
    for (const [index, person] of people.entries()) {
      const row = document.createElement('li');
      row.className = 'roster-row';
      const name = document.createElement('input');
      name.type = 'text';
      name.value = person.name;
      name.setAttribute('aria-label', 'Name ' + (index + 1));
      name.addEventListener('change', () => {
        person.name = name.value.trim() || person.name;
        name.value = person.name;
        updatePerson();
      });
      const presence = document.createElement('button');
      presence.type = 'button';
      presence.className = 'button presence';
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'button icon-button remove-name';
      remove.innerHTML = icon('close', 18);

      function updatePerson(): void {
        row.classList.toggle('is-absent', !person.present);
        presence.textContent = person.present ? 'Anwesend' : 'Abwesend';
        presence.setAttribute('aria-label', 'Abwesend: ' + person.name);
        presence.setAttribute('aria-pressed', String(!person.present));
        remove.setAttribute('aria-label', person.name + ' entfernen');
      }

      presence.addEventListener('click', () => {
        person.present = !person.present;
        updatePerson();
        rosterChanged();
      });
      remove.addEventListener('click', () => {
        people = people.filter((item) => item.id !== person.id);
        renderRoster();
        rosterChanged();
        const next = roster.querySelectorAll<HTMLButtonElement>('.remove-name')[index] ??
          roster.querySelector<HTMLButtonElement>('.roster-row:last-child .remove-name');
        (next ?? names).focus();
      });
      updatePerson();
      row.append(name, presence, remove);
      roster.append(row);
    }
    roster.hidden = people.length === 0;
  }

  function insert(entries: string[]): void {
    people.push(...entries.map((name) => ({ id: ++id, name, present: true })));
    renderRoster();
    rosterChanged();
    rosterStatus.textContent = entries.length === 1 ? 'Ein Name übernommen.' : entries.length + ' Namen übernommen.';
  }

  function renderSizes(): void {
    sizeList.replaceChildren();
    for (const [index, size] of sizes.entries()) {
      const row = document.createElement('div');
      row.className = 'size-row';
      const label = document.createElement('label');
      label.htmlFor = 'size-' + index;
      label.textContent = 'Gruppe ' + (index + 1);
      const input = document.createElement('input');
      input.id = label.htmlFor;
      input.type = 'number';
      input.inputMode = 'numeric';
      input.min = '1';
      input.step = '1';
      input.value = Number.isFinite(size) ? String(size) : '';
      input.addEventListener('input', () => {
        customSizes = true;
        sizes[index] = input.valueAsNumber;
        updateControls();
      });
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'button icon-button';
      remove.setAttribute('aria-label', 'Gruppe ' + (index + 1) + ' entfernen');
      remove.innerHTML = icon('close', 18);
      remove.addEventListener('click', () => {
        customSizes = true;
        sizes.splice(index, 1);
        renderSizes();
        updateControls();
        (sizeList.querySelectorAll('button')[index] ?? addGroup).focus();
      });
      row.append(label, input, remove);
      sizeList.append(row);
    }
    sizeList.hidden = sizes.length === 0;
  }

  function updateControls(): void {
    const active = people.filter((person) => person.present).length;
    const available = bag.available(people, unique.checked).length;
    count.textContent = active + ' von ' + people.length + ' anwesend';
    exportButton.disabled = people.length === 0;
    drawCount.max = String(Math.max(1, available));
    drawStart.disabled = available < 1 || !drawCount.validity.valid ||
      !Number.isInteger(drawCount.valueAsNumber) || drawCount.valueAsNumber > available;
    round.hidden = !unique.checked;
    roundCount.textContent = available + ' von ' + active + ' noch im Los';
    drawResume.hidden = !drawn.length;
    groupResume.hidden = !groups.length;
    groupStartLabel.textContent = groups.length ? 'Erneut auslosen' : 'Gruppen auslosen';
    groupStart.disabled = !validSizes(sizes, active);
    const difference = active - sizes.reduce((sum, size) => sum + size, 0);
    groupStatus.dataset.state = groupStart.disabled ? 'pending' : 'ready';
    if (!active) groupStatus.textContent = 'Füge anwesende Kinder zur Klassenliste hinzu.';
    else if (sizes.some((size) => !Number.isInteger(size) || size <= 0)) groupStatus.textContent = 'Jede Gruppe braucht eine positive ganze Zahl.';
    else if (difference > 0) groupStatus.textContent = difference === 1 ? 'Noch 1 Platz fehlt' : 'Noch ' + difference + ' Plätze fehlen';
    else if (difference < 0) groupStatus.textContent = -difference === 1 ? '1 Platz zu viel' : -difference + ' Plätze zu viel';
    else groupStatus.textContent = active === 1 ? '1 Kind verteilt' : 'Alle ' + active + ' Kinder verteilt';
    results.allowRerun(displayed === 'groups' ? !groupStart.disabled : !drawStart.disabled);
  }

  function runDraw(opener: HTMLElement): void {
    const result = bag.draw(people, drawCount.valueAsNumber, unique.checked);
    if (!result.length) return;
    drawn = result;
    displayed = 'draw';
    present(opener);
    results.showDraw(drawn);
    updateControls();
  }

  function runGroups(opener: HTMLElement): void {
    if (groupStart.disabled) return;
    groups = allocateGroups(people, sizes);
    displayed = 'groups';
    present(opener);
    results.showGroups(groups);
    updateControls();
  }

  function resume(next: Mode, opener: HTMLElement): void {
    present(opener);
    if (displayed !== next) {
      displayed = next;
      if (next === 'groups') results.showGroups(groups, false);
      else results.showDraw(drawn);
    } else results.resume();
    updateControls();
  }

  add.addEventListener('submit', (event) => {
    event.preventDefault();
    const entries = parseNames(names.value);
    if (!entries.length) return;
    insert(entries);
    names.value = '';
    names.focus();
  });
  importButton.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const selected = file.files?.[0];
    file.value = '';
    if (!selected) return;
    importButton.disabled = true;
    try {
      pending = parseNames(new TextDecoder('utf-8', { fatal: true }).decode(await selected.arrayBuffer()));
      summary.textContent = pending.length === 1 ? 'Ein Name erkannt.' : pending.length
        ? pending.length + ' Namen erkannt.' : 'Die Datei enthält keine Namen.';
    } catch {
      pending = [];
      summary.textContent = 'Die Datei konnte nicht gelesen werden. Bitte verwende eine UTF-8-Textdatei.';
    } finally {
      importButton.disabled = false;
    }
    preview.replaceChildren(...pending.map((name) => {
      const item = document.createElement('li');
      item.textContent = name;
      return item;
    }));
    preview.hidden = pending.length === 0;
    find(append, 'span').textContent = people.length ? 'Ergänzen' : 'Importieren';
    append.hidden = pending.length === 0;
    replace.hidden = pending.length === 0 || people.length === 0;
    if (!editor.closest('[hidden]')) showDialog(dialog, importButton);
  });

  function applyImport(replaceAll: boolean): void {
    if (!pending.length) return;
    if (replaceAll) {
      people = [];
      bag.reset();
    }
    insert(pending);
    dialog.close();
  }

  append.addEventListener('click', () => applyImport(false));
  replace.addEventListener('click', () => applyImport(true));
  dialog.addEventListener('close', () => { pending = []; });
  for (const selector of ['.import-close', '.import-cancel']) {
    find(dialog, selector).addEventListener('click', () => dialog.close());
  }
  dismissOnBackdrop(dialog);

  exportButton.addEventListener('click', () => {
    const link = document.createElement('a');
    const blob = new Blob([people.map((person) => person.name).join('\n') + '\n'], { type: 'text/plain;charset=utf-8' });
    link.href = URL.createObjectURL(blob);
    link.download = 'tafelzeit-klassenliste.txt';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1_000);
  });

  function updateMode(next: Mode): void {
    mode = next;
    for (const button of modeButtons) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    drawControls.hidden = mode !== 'draw';
    groupControls.hidden = mode !== 'groups';
  }

  for (const button of modeButtons) button.addEventListener('click', () => updateMode(button.dataset.mode === 'groups' ? 'groups' : 'draw'));
  unique.addEventListener('change', updateControls);
  drawCount.addEventListener('input', updateControls);
  find(editor, '.new-round').addEventListener('click', () => {
    bag.reset();
    updateControls();
  });
  defaultSize.addEventListener('change', () => {
    useSuggestion();
    updateControls();
  });
  find(editor, '.default-groups').addEventListener('click', () => {
    useSuggestion();
    updateControls();
  });
  addGroup.addEventListener('click', () => {
    customSizes = true;
    sizes.push(1);
    renderSizes();
    updateControls();
    find<HTMLInputElement>(sizeList, '.size-row:last-child input').focus();
  });
  drawStart.addEventListener('click', () => runDraw(drawStart));
  drawResume.addEventListener('click', () => resume('draw', drawResume));
  groupStart.addEventListener('click', () => runGroups(groupStart));
  groupResume.addEventListener('click', () => resume('groups', groupResume));

  renderRoster();
  updateMode('draw');
  rosterChanged();
}
