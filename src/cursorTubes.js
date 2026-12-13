const TUBES_MODULE_URL = 'https://cdn.jsdelivr.net/npm/threejs-components@0.0.19/build/cursors/tubes1.min.js';
const TRAIL_SCALE = 0.5;

function randomVividHexColors(count) {
  return Array.from({ length: count }, () => {
    const hue = Math.floor(Math.random() * 360);
    const saturation = 0.9;
    const lightness = 0.62;
    const chroma = saturation * Math.min(lightness, 1 - lightness);
    const channel = (offset) => {
      const k = (offset + hue / 30) % 12;
      const value = lightness - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(value * 255).toString(16).padStart(2, '0');
    };

    return `#${channel(0)}${channel(8)}${channel(4)}`;
  });
}

export function installCursorTubes() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => {};
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return () => {};

  const canvas = document.createElement('canvas');
  canvas.id = 'cursor-tubes-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  for (const [property, value] of Object.entries({
    position: 'fixed',
    inset: '0',
    width: '100vw',
    height: '100vh',
    display: 'block',
    'z-index': '2147483647',
    opacity: '1',
    'mix-blend-mode': 'screen',
    filter: 'brightness(1.3) saturate(1.35)',
    'mask-image': 'radial-gradient(ellipse at center, #000 58%, rgba(0, 0, 0, 0.82) 74%, transparent 100%)',
    '-webkit-mask-image': 'radial-gradient(ellipse at center, #000 58%, rgba(0, 0, 0, 0.82) 74%, transparent 100%)',
    'transform-origin': '0 0',
    transform: `translate3d(50vw, 50vh, 0) scale(${TRAIL_SCALE})`,
    'pointer-events': 'none',
    'touch-action': 'none',
  })) {
    canvas.style.setProperty(property, value, 'important');
  }
  document.body.appendChild(canvas);

  let active = true;
  let tubesApp = null;

  const forwardPointerMove = (event) => {
    // Compress the trail around the live pointer so its head stays anchored while
    // the full trail footprint occupies half the width and height.
    const offsetX = event.clientX * (1 - TRAIL_SCALE);
    const offsetY = event.clientY * (1 - TRAIL_SCALE);
    const forwardedX = event.clientX + offsetX;
    const forwardedY = event.clientY + offsetY;

    canvas.style.setProperty(
      'transform',
      `translate3d(${offsetX}px, ${offsetY}px, 0) scale(${TRAIL_SCALE})`,
      'important',
    );

    if (typeof PointerEvent === 'function') {
      canvas.dispatchEvent(new PointerEvent('pointermove', {
        clientX: forwardedX,
        clientY: forwardedY,
        pointerId: event.pointerId,
        pointerType: event.pointerType || 'mouse',
        bubbles: false,
      }));
    }
    if (event.pointerType === 'mouse' || event.pointerType === undefined) {
      canvas.dispatchEvent(new MouseEvent('mousemove', {
        clientX: forwardedX,
        clientY: forwardedY,
        bubbles: false,
      }));
    }
  };

  const randomizeColors = () => {
    if (!tubesApp?.tubes) return;
    tubesApp.tubes.setColors(randomVividHexColors(3));
    tubesApp.tubes.setLightsColors(randomVividHexColors(4));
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
