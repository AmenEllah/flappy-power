import './ui/style.css';
import { App } from './app';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const ui = document.querySelector<HTMLElement>('#ui')!;
try {
  const app = new App(canvas, ui);
  if (import.meta.env.DEV || new URLSearchParams(location.search).has('test')) Object.assign(window, { app });
} catch (e) {
  console.error(e);
  ui.innerHTML = '<div class="veil"><div class="panel result"><h2>Flappy Power can’t start</h2><p class="sub">It needs 3D graphics (WebGL), and this browser has them switched off or doesn’t support them. Turn on hardware acceleration, or try another browser.</p></div></div>';
}

if (import.meta.env.PROD && import.meta.env.MODE !== 'single' && 'serviceWorker' in navigator) {
  addEventListener('load', () => void navigator.serviceWorker.register('./service-worker.js').catch(() => {}));
}
