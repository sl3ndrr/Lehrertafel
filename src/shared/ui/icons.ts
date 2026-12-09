
const paths = {
  board: '<rect x="3" y="4" width="18" height="14" rx="3"/><path d="M12 7.5v3.8l2.7 1.7M8 21h8"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  timer: '<circle cx="12" cy="14" r="7.5"/><path d="M9 2h6m-3 0v4.5M18 7l1.5-1.5M12 10v4l2.5 1.5"/>',
  task: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4V3h6v1M8.5 10h7m-7 4h7m-7 4H12"/>',
  groups: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2m1-14.8a3 3 0 0 1 0 5.6M21 20v-2a5 5 0 0 0-3.5-4.8"/>',
  single: '<circle cx="12" cy="7" r="3.3"/><path d="M5 21v-2.5A5.5 5.5 0 0 1 10.5 13h3a5.5 5.5 0 0 1 5.5 5.5V21"/>',
  team: '<circle cx="12" cy="7" r="3"/><path d="M6.5 20v-2a5.5 5.5 0 0 1 11 0v2M5 6a2.5 2.5 0 0 0 0 5m14-5a2.5 2.5 0 0 1 0 5M3.5 13A4 4 0 0 0 2 16v2m18.5-5a4 4 0 0 1 1.5 3v2"/>',
  links: '<path d="m10 13.5 4-4M7.5 15.5l-1 1a3 3 0 0 0 4.2 4.2l3.6-3.6a3 3 0 0 0 0-4.2m2.2-4.4 1-1a3 3 0 0 0-4.2-4.2L9.7 6.9a3 3 0 0 0 0 4.2"/>',
  menu: '<rect x="3.5" y="3.5" width="6" height="6" rx="1.25"/><rect x="14.5" y="3.5" width="6" height="6" rx="1.25"/><rect x="3.5" y="14.5" width="6" height="6" rx="1.25"/><rect x="14.5" y="14.5" width="6" height="6" rx="1.25"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>',
  moon: '<path d="M20.5 15.1A8.7 8.7 0 0 1 8.9 3.5a8.8 8.8 0 1 0 11.6 11.6Z"/>',
  fullscreen: '<path d="M8 4H4v4m12-4h4v4m0 8v4h-4m-8 0H4v-4"/>',
  shrink: '<path d="M4 8h4V4m8 0v4h4m0 8h-4v4m-8 0v-4H4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  left: '<path d="m14 6-6 6 6 6"/>',
  right: '<path d="m10 6 6 6-6 6"/>',
  external: '<path d="M13 5h6v6m0-6-9 9m7-1v6H5V7h6"/>',
  play: '<path d="M8 5.5v13l10-6.5Z"/>',
  pause: '<path d="M9 5v14m6-14v14"/>',
  reset: '<path d="M4 5v5h5m-4.6-.4a8 8 0 1 1 .8 7.4"/>',
  volume: '<path d="M4 9h4l4-4v14l-4-4H4Zm11 0a4 4 0 0 1 0 6m2.5-9a8 8 0 0 1 0 12"/>',
  mute: '<path d="M4 9h4l4-4v14l-4-4H4Zm12 1 4 4m0-4-4 4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  edit: '<path d="m13 7 4 4M5 19l4.8-.9L20 7.7l-3.7-3.8L6 14.4Z"/>',
  upload: '<path d="M4 15v4h16v-4M12 15V4m-4 4 4-4 4 4"/>',
  download: '<path d="M4 15v4h16v-4M12 4v11m-4-4 4 4 4-4"/>',
  shuffle: '<path d="M4 7h3c4 0 6 10 10 10h3M4 17h3c4 0 6-10 10-10h3m-3-3 3 3-3 3m0 4 3 3-3 3"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
} as const;

export type IconName = keyof typeof paths;

export function icon(name: IconName, size = 22): string {
  return '<svg aria-hidden="true" focusable="false" width="' + size + '" height="' + size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
    paths[name] + '</svg>';
}
