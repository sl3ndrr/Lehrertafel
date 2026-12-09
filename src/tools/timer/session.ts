
import { Countdown } from './model';

export const countdown = new Countdown();
type Listener = (completed: boolean) => void;

const listeners = new Set<Listener>();
let interval: number | undefined;

export function refreshTimer(): void {
  const completed = countdown.tick();
  if (countdown.phase === 'running') interval ??= window.setInterval(refreshTimer, 125);
  else if (interval !== undefined) {
    window.clearInterval(interval);
    interval = undefined;
  }
  for (const listener of listeners) listener(completed);
}

export function subscribeToTimer(listener: Listener): void {
  listeners.add(listener);
  listener(false);
}

document.addEventListener('visibilitychange', refreshTimer);
window.addEventListener('pageshow', refreshTimer);
