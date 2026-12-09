
export type TimerPhase = 'ready' | 'running' | 'paused' | 'finished';

export const maxSeconds = 99 * 60 + 59;

export class Countdown {
  duration = 300_000;
  phase: TimerPhase = 'ready';
  private remainingTime = this.duration;
  private deadline = 0;
  private readonly now: () => number;

  constructor(now = Date.now) {
    this.now = now;
  }

  get remaining(): number {
    return this.phase === 'running' ? Math.max(0, this.deadline - this.now()) : this.remainingTime;
  }

  configure(seconds: number): void {
    this.duration = Math.max(0, Math.min(maxSeconds, Math.trunc(seconds))) * 1_000;
    this.reset();
  }

  start(): void {
    if (this.phase !== 'ready' && this.phase !== 'paused') return;
    if (this.remainingTime <= 0) return;
    this.deadline = this.now() + this.remainingTime;
    this.phase = 'running';
  }

  pause(): void {
    if (this.phase !== 'running') return;
    const remaining = this.remaining;
    if (!remaining) return;
    this.remainingTime = remaining;
    this.phase = 'paused';
  }

  reset(): void {
    this.phase = 'ready';
    this.remainingTime = this.duration;
  }

  tick(): boolean {
    if (this.phase !== 'running' || this.remaining > 0) return false;
    this.remainingTime = 0;
    this.phase = 'finished';
    return true;
  }
}

export function formatRemaining(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1_000));
  return [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
}
