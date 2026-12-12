const TUBES_MODULE_URL = 'https://cdn.jsdelivr.net/npm/threejs-components@0.0.19/build/cursors/tubes1.min.js';

function randomHexColors(count) {
  return Array.from({ length: count }, () => `#${Math.floor(Math.random() * 0x1000000).toString(16).padStart(6, '0')}`);
}

export function installCursorTubes() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => {};
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return () => {};

  const canvas = document.createElement('canvas');
  canvas.id = 'cursor-tubes-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);

  let active = true;
  let tubesApp = null;

  const forwardPointerMove = (event) => {
    if (typeof PointerEvent === 'function') {
      canvas.dispatchEvent(new PointerEvent('pointermove', {
        clientX: event.clientX,
        clientY: event.clientY,
        pointerId: event.pointerId,
        pointerType: event.pointerType || 'mouse',
        bubbles: false,
      }));
    }
    if (event.pointerType === 'mouse' || event.pointerType === undefined) {
      canvas.dispatchEvent(new MouseEvent('mousemove', {
        clientX: event.clientX,
        clientY: event.clientY,
        bubbles: false,
      }));
    }
  };

  const randomizeColors = () => {
    if (!tubesApp?.tubes) return;
    tubesApp.tubes.setColors(randomHexColors(3));
    tubesApp.tubes.setLightsColors(randomHexColors(4));
  };

  document.addEventListener('click', randomizeColors);
  window.addEventListener('pointermove', forwardPointerMove, { passive: true });

  import(/* @vite-ignore */ TUBES_MODULE_URL)
    .then(({ default: createTubesCursor }) => {
      if (!active || !canvas.isConnected) return;

      tubesApp = createTubesCursor(canvas, {
        tubes: {
          colors: ['#38bdf8', '#fb923c', '#a855f7'],
          lights: {
            intensity: 180,
            colors: ['#38bdf8', '#34d399', '#fb923c', '#a855f7'],
          },
        },
      });
    })
    .catch((error) => {
      if (!active) return;
      console.warn('Cursor tubes animation could not be loaded:', error);
      canvas.remove();
      document.removeEventListener('click', randomizeColors);
      window.removeEventListener('pointermove', forwardPointerMove);
    });

  return () => {
    active = false;
    document.removeEventListener('click', randomizeColors);
    window.removeEventListener('pointermove', forwardPointerMove);
    tubesApp?.destroy?.();
    canvas.remove();
  };
}
