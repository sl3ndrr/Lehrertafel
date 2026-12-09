
import { icon, type IconName } from './icons';

export function find<T extends Element = HTMLElement>(parent: ParentNode, selector: string): T {
  const match = parent.querySelector<T>(selector);
  if (!match) throw new Error('Element fehlt: ' + selector);
  return match;
}

export function buttonMarkup(label: string, symbol: IconName, className = ''): string {
  return '<button type="button" class="button ' + className + '">' + icon(symbol) +
    '<span>' + label + '</span></button>';
}

export function showDialog(dialog: HTMLDialogElement, opener: HTMLElement): void {
  dialog.addEventListener('close', () => opener.focus(), { once: true });
  dialog.showModal();
}

export function dismissOnBackdrop(dialog: HTMLDialogElement): void {
  let startedOutside = false;
  function outside(event: MouseEvent): boolean {
    const bounds = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom);
  }
  dialog.addEventListener('pointerdown', (event) => {
    startedOutside = outside(event);
  });
  dialog.addEventListener('click', (event) => {
    if (startedOutside && outside(event)) dialog.close();
    startedOutside = false;
  });
}

// Arrow-key events remain scoped to the current stage.
export class Pager {
  readonly element = document.createElement('nav');
  readonly previous: HTMLButtonElement;
  readonly next: HTMLButtonElement;
  private readonly label: HTMLElement;
  private index = 0;
  private total = 1;

  constructor(stage: HTMLElement, private readonly go: (index: number) => void) {
    this.element.className = 'pager';
    this.element.setAttribute('aria-label', 'Seiten');
    this.element.innerHTML =
      '<button class="button icon-button" type="button" aria-label="Vorherige Seite">' + icon('left') + '</button>' +
      '<span role="status" aria-atomic="true"></span>' +
      '<button class="button icon-button" type="button" aria-label="Nächste Seite">' + icon('right') + '</button>';
    this.previous = find(this.element, 'button:first-child');
    this.next = find(this.element, 'button:last-child');
    this.label = find(this.element, 'span');
    this.previous.addEventListener('click', () => this.move(-1));
    this.next.addEventListener('click', () => this.move(1));
    const projection = stage.closest<HTMLElement>('.projection') ?? stage;
    projection.addEventListener('keydown', (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        this.move(event.key === 'ArrowLeft' ? -1 : 1);
      }
    });
    this.update(0, 1);
  }

  update(index: number, total: number): void {
    this.index = index;
    this.total = total;
    this.element.hidden = total < 2;
    this.previous.setAttribute('aria-disabled', String(index === 0));
    this.next.setAttribute('aria-disabled', String(index >= total - 1));
    const message = 'Seite ' + (index + 1) + ' von ' + total;
    if (this.label.textContent !== message) this.label.textContent = message;
  }

  private move(offset: number): void {
    const next = this.index + offset;
    if (next >= 0 && next < this.total) this.go(next);
  }
}
