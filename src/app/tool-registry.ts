
import type { IconName } from '../shared/ui/icons';
import { mountTimer } from '../tools/timer/view';
import { mountAssignment } from '../tools/auftragsanzeige/view';
import { mountClassroom } from '../tools/lose-und-gruppen/view';
import { mountLinks } from '../tools/linksammlung/view';

export interface ToolContext {
  editor: HTMLElement;
  stage: HTMLElement;
  present(opener: HTMLElement): void;
  openTool(id: string): void;
}

export interface ToolDefinition {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  icon: IconName;
  accent: string;
  mount(context: ToolContext): void;
}

export const tools: readonly ToolDefinition[] = [
  {
    id: 'timer', title: 'Visueller Timer', shortTitle: 'Timer', icon: 'timer', accent: 'coral',
    description: 'Arbeitszeit einstellen und für alle sichtbar machen.', mount: mountTimer,
  },
  {
    id: 'auftragsanzeige', title: 'Auftragsanzeige', shortTitle: 'Auftrag', icon: 'task', accent: 'mint',
    description: 'Arbeitsaufträge vorbereiten und groß anzeigen.', mount: mountAssignment,
  },
  {
    id: 'lose-und-gruppen', title: 'Lose & Gruppen', shortTitle: 'Lose & Gruppen', icon: 'groups', accent: 'violet',
    description: 'Namen ziehen oder die Klasse in Gruppen einteilen.', mount: mountClassroom,
  },
  {
    id: 'linksammlung', title: 'Linksammlung', shortTitle: 'Links', icon: 'links', accent: 'gold',
    description: 'Unterrichtslinks mit einem Klick öffnen.', mount: mountLinks,
  },
];
