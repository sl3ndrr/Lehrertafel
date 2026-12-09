
import type { ToolContext } from '../../app/tool-registry';
import { buttonMarkup, find } from '../../shared/ui/components';
import { icon } from '../../shared/ui/icons';
import gongUrl from '../../assets/gong.wav';
import { formatRemaining } from './model';
import { countdown, refreshTimer, subscribeToTimer } from './session';
import './timer.css';

const timerFace = `
  <div class="timer-face numeric">
    <div class="timer-fill" aria-hidden="true"></div>
    <div class="timer-display">
      <div class="timer-value" role="timer" aria-live="off"></div>
      <p class="timer-state" role="status" aria-atomic="true"></p>
    </div>
  </div>`;

export function mountTimer({ editor, stage, present }: ToolContext): void {
  editor.innerHTML = `
    <div class="timer-layout">
      <section class="card stack timer-controls" aria-labelledby="timer-settings">
        <h2 id="timer-settings">Zeit einstellen</h2>
        <div class="row timer-presets" aria-label="Schnellwahl">
          ${[1, 5, 10, 15].map((min) => '<button class="button" type="button" data-min="' + min + '">' + min + ' Min.</button>').join('')}
        </div>
        <div class="timer-inputs">
          ${durationField('Minuten', 'minute', 99)}
          ${durationField('Sekunden', 'second', 59)}
        </div>
        <div class="row timer-commands">
          ${buttonMarkup('Starten', 'play', 'primary timer-start')}
          ${buttonMarkup('Zurücksetzen', 'reset', 'timer-reset')}
        </div>
        <div class="timer-options row">
          ${buttonMarkup('Ton aus', 'mute', 'timer-sound')}
          ${buttonMarkup('Timer anzeigen', 'fullscreen', 'timer-present')}
        </div>
        <p class="muted sound-note" role="status" hidden></p>
      </section>
      ${timerFace}
    </div>`;
  stage.innerHTML = timerFace;
  stage.classList.add('timer-projection');

  const settings = find<HTMLDivElement>(editor, '.timer-inputs');
  const minutes = find<HTMLInputElement>(settings, '#timer-minute');
  const seconds = find<HTMLInputElement>(settings, '#timer-second');
  const start = find<HTMLButtonElement>(editor, '.timer-start');
  const reset = find<HTMLButtonElement>(editor, '.timer-reset');
  const sound = find<HTMLButtonElement>(editor, '.timer-sound');
  const soundNote = find(editor, '.sound-note');
  const show = find<HTMLButtonElement>(editor, '.timer-present');
  const presets = [...editor.querySelectorAll<HTMLButtonElement>('[data-min]')];
  const steppers = [...settings.querySelectorAll<HTMLButtonElement>('[data-step]')];
  const faces = [editor, stage].map((parent) => ({
    face: find(parent, '.timer-face'),
    value: find(parent, '.timer-value'),
    state: find(parent, '.timer-state'),
  }));

  let soundOn = false;
  let audio: AudioContext | undefined;
  let sample: Promise<AudioBuffer> | undefined;
  let renderedPhase = '';
  let renderedDuration = -1;

  function setSound(on: boolean): void {
    soundOn = on;
    sound.innerHTML = icon(on ? 'volume' : 'mute') + '<span>' + (on ? 'Ton an' : 'Ton aus') + '</span>';
    sound.setAttribute('aria-label', 'Timer-Gong');
    sound.setAttribute('aria-pressed', String(on));
  }

  function soundUnavailable(): void {
    setSound(false);
    sample = undefined;
    soundNote.textContent = 'Der Gong ist in diesem Browser gerade nicht verfügbar.';
    soundNote.hidden = false;
  }

  setSound(false);
  sound.addEventListener('click', async () => {
    soundNote.hidden = true;
    if (soundOn) {
      setSound(false);
      return;
    }
    try {
      audio ??= new AudioContext();
      setSound(true);
      const resume = audio.resume();
      sample ??= fetch(gongUrl).then(async (response) => {
        if (!response.ok) throw new Error('Laden des Gongs fehlgeschlagen');
        return audio!.decodeAudioData(await response.arrayBuffer());
      });
      await Promise.all([resume, sample]);
    } catch {
      soundUnavailable();
    }
  });

  function configureFromFields(): void {
    if (!minutes.validity.valid || !seconds.validity.valid || minutes.value === '' || seconds.value === '') return;
    countdown.configure(minutes.valueAsNumber * 60 + seconds.valueAsNumber);
    refreshTimer();
  }

  function syncFields(): void {
    const total = countdown.duration / 1_000;
    minutes.value = String(Math.floor(total / 60));
    seconds.value = String(total % 60);
  }

  syncFields();
  for (const input of [minutes, seconds]) {
    input.addEventListener('input', configureFromFields);
    input.addEventListener('change', () => {
      const typed = input.valueAsNumber;
      const previous = countdown.duration / 1_000;
      input.value = String(Number.isNaN(typed)
        ? (input === minutes ? Math.floor(previous / 60) : previous % 60)
        : Math.min(Number(input.max), Math.max(0, Math.trunc(typed))));
      configureFromFields();
    });
  }
  for (const preset of presets) {
    preset.addEventListener('click', () => {
      countdown.configure(Number(preset.dataset.min) * 60);
      syncFields();
      refreshTimer();
    });
  }
  for (const stepper of steppers) {
    stepper.addEventListener('click', () => {
      const field = stepper.dataset.field === 'minute' ? minutes : seconds;
      const next = field.valueAsNumber + Number(stepper.dataset.step);
      field.value = String(Math.min(Number(field.max), Math.max(0, Number.isNaN(next) ? 0 : next)));
      configureFromFields();
    });
  }
  start.addEventListener('click', () => {
    refreshTimer();
    if (countdown.phase === 'running') countdown.pause();
    else {
      if (countdown.phase === 'finished') countdown.reset();
      countdown.start();
    }
    refreshTimer();
  });
  reset.addEventListener('click', () => {
    countdown.reset();
    syncFields();
    refreshTimer();
  });
  show.addEventListener('click', () => present(show));

  subscribeToTimer((completed) => {
    const remaining = countdown.remaining;
    const proportion = countdown.duration ? remaining / countdown.duration : 0;
    const palette = remaining <= 10_000 ? 'end' : (proportion <= .33 ? 'middle' : 'start');
    const time = formatRemaining(remaining);
    const phase = countdown.phase;
    const status = { ready: 'Bereit', paused: 'Pausiert', running: 'Läuft', finished: 'Zeit ist um' }[phase];
    for (const { face, value, state } of faces) {
      face.style.setProperty('--remaining', String(proportion));
      face.dataset.color = phase === 'ready' ? 'start' : palette;
      face.dataset.phase = phase;
      if (value.textContent !== time) value.textContent = time;
      if (state.textContent !== status) state.textContent = status;
    }
    if (renderedPhase !== phase || renderedDuration !== countdown.duration) {
      const label = { ready: 'Starten', running: 'Pausieren', paused: 'Fortsetzen', finished: 'Erneut starten' }[phase];
      start.innerHTML = icon(phase === 'running' ? 'pause' : 'play') + '<span>' + label + '</span>';
      start.disabled = countdown.duration === 0;
      const locked = phase === 'running' || phase === 'paused';
      for (const preset of presets) {
        preset.disabled = locked;
        preset.setAttribute('aria-pressed', String(Number(preset.dataset.min) * 60_000 === countdown.duration));
      }
      for (const control of [minutes, seconds, ...steppers]) control.disabled = locked;
      renderedPhase = phase;
      renderedDuration = countdown.duration;
    }
    if (completed && soundOn && audio && sample) {
      void sample.then((buffer) => {
        if (!soundOn || !audio) return;
        const source = audio.createBufferSource();
        source.buffer = buffer;
        source.connect(audio.destination);
        source.start();
      }).catch(soundUnavailable);
    }
  });
}

function durationField(label: string, field: string, max: number): string {
  return `<div class="duration-field">
    <label for="timer-${field}">${label}</label>
    <div class="duration-stepper">
      <button type="button" class="button icon-button" data-field="${field}" data-step="-1" aria-label="${label} verringern">${icon('minus', 18)}</button>
      <input type="number" id="timer-${field}" min="0" max="${max}" step="1" inputmode="numeric">
      <button type="button" class="button icon-button" data-field="${field}" data-step="1" aria-label="${label} erhöhen">${icon('plus', 18)}</button>
    </div>
  </div>`;
}
