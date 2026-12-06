import { lazy, Suspense, useState } from 'react';

// PixiJS dimuat terpisah dan hanya bila perangkat punya GPU sungguhan.
const TitleLiveYard = lazy(() =>
  import('./TitleLiveYard').then((m) => ({ default: m.TitleLiveYard })),
);

/** Gambar diam galangan pamer yang sama (dibuat `npm run capture:title`). */
const STILL_IMAGE = '/title-yard.jpg';

/**
 * GPU emulasi CPU (SwiftShader/llvmpipe/WARP): WebGL membebani main thread, jadi layar
 * judul memakai gambar diam saja.
 */
function softwareGpu(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /swiftshader|llvmpipe|software|basic render|warp/i.test(name);
}

/** Latar layar judul: galangan hidup (GPU) atau gambar diamnya (tanpa GPU). */
export function TitleBackdrop() {
  const [lowPower] = useState(softwareGpu);
  const [loaded, setLoaded] = useState(false);
  if (!lowPower) {
    return (
      <Suspense fallback={null}>
        <TitleLiveYard />
      </Suspense>
    );
  }
  return (
    <img
      src={STILL_IMAGE}
      alt=""
      data-testid="title-backdrop"
      data-ready={loaded}
      onLoad={() => {
        setLoaded(true);
      }}
      className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-[70%_center] transition-opacity duration-700 ${loaded ? 'opacity-100' : 'opacity-0'}`}
    />
  );
}
