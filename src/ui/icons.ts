import type { PowerId } from '../core/config';

const svg = (body: string, box = '0 0 24 24') => `<svg viewBox="${box}" aria-hidden="true" fill="currentColor">${body}</svg>`;
export const ICONS = {
  pause: svg('<rect x="5" y="4" width="5" height="16" rx="1.6"/><rect x="14" y="4" width="5" height="16" rx="1.6"/>'),
  close: svg('<path d="M5.2 5.2l13.6 13.6M18.8 5.2L5.2 18.8" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>'),
  gear: svg('<path d="M10.3 2h3.4l.6 2.7 1.7.7 2.4-1.5 2.4 2.4-1.5 2.4.7 1.7 2.7.6v3.4l-2.7.6-.7 1.7 1.5 2.4-2.4 2.4-2.4-1.5-1.7.7-.6 2.7h-3.4l-.6-2.7-1.7-.7-2.4 1.5-2.4-2.4 1.5-2.4-.7-1.7L1.3 14.4V11l2.7-.6.7-1.7-1.5-2.4 2.4-2.4L8 5.4l1.7-.7zM12 8.6a3.6 3.6 0 100 7.2 3.6 3.6 0 000-7.2z" fill-rule="evenodd"/>'),
  bird: svg('<path d="M3 13.2C3 8.4 6.7 5 11.4 5c4 0 7 2.4 7.8 5.8l3.4 1.6-3.3 1.8C18.7 18 15.5 20 11.7 20 6.7 20 3 17.3 3 13.200zM14.6 11.600a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" fill-rule="evenodd"/>'),
  trophy: svg('<path d="M7 3h10v2h4v3.500c0 2.6-1.9 4.4-4.3 4.500A5.3 5.3 0 0113.3 15.500V18H17v3H7v-3h3.700v-2.500A5.3 5.3 0 017.3 13C4.9 12.9 3 11.1 3 8.500V5h4zm0 4.500H5.300v1c0 1 .7 1.8 1.7 2zm10 3c1-.2 1.7-1 1.7-2v-1H17z" fill-rule="evenodd"/>'),
  bolt: svg('<path d="M13.8 1.500L4.5 13.600h5.700L8.6 22.5 19.5 9.700h-6.200z"/>'),
  share: svg('<path d="M12 2l5.5 5.5-2.1 2.1-1.9-1.900V15h-3V7.700L8.6 9.6 6.5 7.500zM4 13h3v5.500h10V13h3v8.500H4z"/>'),
  home: svg('<path d="M12 3l10 8.5-2 2.3-1.5-1.200V21h-5v-5.500h-3V21h-5v-8.400L4 13.800l-2-2.300z"/>'),
  lock: svg('<path d="M7 10V7.500a5 5 0 0110 0V10h1.500v11h-13V10zm3 0h4V7.500a2 2 0 00-4 0z" fill-rule="evenodd"/>'),
  heart: svg('<path d="M12 21S2.5 14.6 2.5 8.500A5.2 5.2 0 0112 5.700a5.2 5.2 0 019.5 2.800C21.5 14.6 12 21 12 21z"/>'),
  calendar: svg('<path d="M6 2h3v2h6V2h3v2h3v17H3V4h3zm0 8v8h12v-8z" fill-rule="evenodd"/>'),
  sound: svg('<path d="M3 9h4l6-5v16l-6-5H3z"/><path d="M16.5 8.500a5 5 0 010 7M19 5.500a9 9 0 010 13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
};
export const POWER_ICONS: Record<PowerId, string> = {
  shield: svg('<path d="M12 2l8 3v6.500c0 5-3.4 8.6-8 10.5-4.6-1.9-8-5.5-8-10.500V5z"/>'),
  slow: svg('<path d="M5 2h14v3l-5 7 5 7v3H5v-3l5-7-5-7z"/>'),
  bonus: svg('<path d="M12 2l3 6.6 7.2.8-5.4 4.8 1.5 7.100L12 17.700l-6.3 3.6 1.5-7.100L1.8 9.4 9 8.600z"/>'),
  shrink: svg('<path d="M13.5 10.500V3l2.6 2.600L19.7 2 22 4.300l-3.6 3.600L21 10.500zM10.5 13.500V21l-2.6-2.600L4.3 22 2 19.700l3.6-3.600L3 13.500z"/>'),
  magnet: svg('<path d="M3 3h6v9a3 3 0 006 0V3h6v9a9 9 0 01-18 0z"/>'),
  ghost: svg('<path d="M4 21V11a8 8 0 0116 0v10l-2.7-2-2.6 2-2.7-2-2.7 2-2.6-2zM9 12.500A1.5 1.5 0 109 9.500a1.5 1.5 0 000 3zm6 0a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" fill-rule="evenodd"/>'),
  double: svg('<path d="M2 8.500L4.5 6l3 3 3-3L13 8.500l-3 3 3 3L10.5 17l-3-3-3 3L2 14.500l3-3zM14.5 9c0-2.4 1.6-4 3.9-4 2.2 0 3.8 1.4 3.8 3.5 0 1.7-.9 2.7-2.3 4L18.5 14h3.800v3h-8v-2.300l3.6-3.700c.8-.8 1.1-1.3 1.1-1.9 0-.5-.3-.8-.8-.8s-.8.3-.8.900z"/>'),
  rocket: svg('<path d="M21.5 2.500c-6 0-10 2.5-12.3 6.500L5 9.5 2.5 13l4 .5 4 4 .5 4 3.5-2.5.5-4.200c4-2.3 6.5-6.3 6.5-12.300zM15.5 10.500a2 2 0 110-4 2 2 0 010 4z" fill-rule="evenodd"/>'),
};
