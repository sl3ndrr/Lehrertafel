
import type { ToolContext } from '../../app/tool-registry';
import { buttonMarkup, find, Pager } from '../../shared/ui/components';
import { icon, type IconName } from '../../shared/ui/icons';
import { formatRemaining } from '../timer/model';
import { countdown, subscribeToTimer } from '../timer/session';
import { paginateText, type TextPage } from './pagination';
import './assignment.css';

const forms = [
  { label: 'Einzelarbeit', icon: 'single' },
  { label: 'Partnerarbeit', icon: 'groups' },
  { label: 'Gruppenarbeit', icon: 'team' },
] satisfies { label: string; icon: IconName }[];

function assignmentCard(projection: boolean): string {
  return `<article class="card assignment-card">
    <div class="assignment-top">
      <span class="social-badge"></span>
      ${projection ? '<button type="button" class="button timer-pill" aria-label="Laufender Timer – Zum Timer wechseln" hidden>' +
        icon('timer', 18) + '<span class="numeric"></span></button>' : ''}
    </div>
    <h2 class="assignment-title"></h2>
    <div class="assignment-body"><div class="assignment-text"></div>${projection ?
      '<div class="assignment-text assignment-measure" aria-hidden="true"></div>' : ''}</div>
  </article>`;
}

export function mountAssignment({ editor, stage, present, openTool }: ToolContext): void {
  editor.innerHTML = `
    <div class="assignment-layout">
      <form class="card stack assignment-form" autocomplete="off">
        <h2>Auftrag vorbereiten</h2>
        <label class="field"><span>Überschrift <small>(optional)</small></span><input type="text" maxlength="110" placeholder="z. B. Lesestunde"></label>
        <label class="field">Arbeitsauftrag<textarea rows="6" required placeholder="Schreibe hier, was die Klasse tun soll."></textarea></label>
        <fieldset class="social-options">
          <legend>Sozialform</legend>
          <div>${forms.map(({ label, icon: symbol }, index) => `<label class="social-option">
            <input type="radio" name="social" value="${index}" ${index === 0 ? 'checked' : ''}>
            ${icon(symbol, 22)}<span>${label}</span>
          </label>`).join('')}</div>
        </fieldset>
        <div class="row"><button type="submit" class="button primary">${icon('fullscreen')}<span>Auftrag anzeigen</span></button></div>
      </form>
      <section class="assignment-preview" aria-labelledby="preview-title">
        <h2 id="preview-title">Live-Vorschau</h2>
        ${assignmentCard(false)}
      </section>
    </div>`;
  stage.classList.add('assignment-projection');
  stage.innerHTML = assignmentCard(true) + '<footer class="projection-footer"></footer>';

  const form = find<HTMLFormElement>(editor, 'form');
  const title = find<HTMLInputElement>(form, 'input[type="text"]');
  const text = find<HTMLTextAreaElement>(form, 'textarea');
  const trigger = find<HTMLButtonElement>(form, 'button[type="submit"]');
  const preview = find(editor, '.assignment-preview');
  const body = find(stage, '.assignment-body');
  const display = find(stage, '.assignment-body > .assignment-text');
  const probe = find(stage, '.assignment-measure');
  const timer = find<HTMLButtonElement>(stage, '.timer-pill');
  const timerTime = find(timer, 'span');
  let pages: TextPage[] = [];
  let page = 0;

  const pager = new Pager(stage, (index) => {
    page = index;
    showPage();
  });
  find(stage, '.projection-footer').append(pager.element);

  function writeHeading(container: HTMLElement, withFallback: boolean): void {
    const selected = find<HTMLInputElement>(form, 'input[name="social"]:checked');
    const social = forms[Number(selected.value)];
    find(container, '.social-badge').innerHTML = icon(social.icon) + '<span>' + social.label + '</span>';
    const heading = find(container, '.assignment-title');
    heading.textContent = title.value.trim() || (withFallback ? 'Arbeitsauftrag' : '');
    heading.hidden = !heading.textContent;
  }

  function updatePreview(): void {
    writeHeading(preview, true);
    const previewText = find(preview, '.assignment-text');
    previewText.textContent = text.value.trim() ? text.value : 'Dein Arbeitsauftrag erscheint hier.';
    previewText.classList.toggle('muted', !text.value.trim());
    text.setCustomValidity(text.value && !text.value.trim() ? 'Bitte gib einen Arbeitsauftrag ein.' : '');
  }

  function showPage(): void {
    display.textContent = pages[page]?.text ?? '';
    pager.update(page, pages.length);
  }

  function rebuildPages(): void {
    if (!body.clientWidth || !body.clientHeight) return;
    const start = pages[page]?.start ?? 0;
    pages = paginateText(text.value, (fragment) => {
      probe.textContent = fragment;
      return probe.getBoundingClientRect().height <= body.getBoundingClientRect().height;
    });
    probe.textContent = '';
    page = Math.max(0, pages.findLastIndex((item) => item.start <= start));
    showPage();
  }

  form.addEventListener('input', updatePreview);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    pages = [];
    page = 0;
    writeHeading(stage, false);
    present(trigger);
    rebuildPages();
  });
  timer.addEventListener('click', () => openTool('timer'));
  subscribeToTimer(() => {
    timer.hidden = countdown.phase !== 'running';
    const value = formatRemaining(countdown.remaining);
    if (timerTime.textContent !== value) timerTime.textContent = value;
  });
  new ResizeObserver(rebuildPages).observe(body);
  void document.fonts.ready.then(rebuildPages);
  updatePreview();
}
