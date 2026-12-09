
import type { ToolContext } from '../../app/tool-registry';
import { icon } from '../../shared/ui/icons';
import links from '../../../data/links.json';
import './links.css';

export function mountLinks({ editor }: ToolContext): void {
  const grid = document.createElement('div');
  grid.className = 'link-grid';
  if (!links.length) {
    const empty = document.createElement('p');
    empty.className = 'card muted';
    empty.textContent = 'In der Sammlung sind noch keine Links eingetragen.';
    grid.append(empty);
  }
  for (const item of links) {
    const card = document.createElement('a');
    card.className = 'card link-card lift';
    card.href = item.url;
    card.target = '_blank';
    card.rel = 'noopener noreferrer';
    const emoji = document.createElement('span');
    emoji.className = 'link-emoji';
    emoji.setAttribute('aria-hidden', 'true');
    emoji.textContent = item.emoji;
    const heading = document.createElement('h2');
    heading.textContent = item.titel;
    const description = document.createElement('p');
    description.textContent = item.beschreibung;
    const note = document.createElement('span');
    note.className = 'sr-only';
    note.textContent = '(öffnet in einem neuen Tab)';
    const arrow = document.createElement('span');
    arrow.className = 'link-arrow';
    arrow.innerHTML = icon('external', 21);
    card.append(emoji, arrow, heading, description, note);
    grid.append(card);
  }
  editor.append(grid);
}
