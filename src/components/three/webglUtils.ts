import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

let cachedSoftwareGl: boolean | null = null;

/**
 * Detects CPU/software WebGL (SwiftShader, llvmpipe, WARP) from the GPU renderer string.
 * Cached once so we never spin up extra probe contexts.
 */
export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

/**
 * Creates a zero-dependency procedural studio environment map via RoomEnvironment.
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  return envTex;
}

/**
 * Generates a tileable brushed-metal grayscale bump/roughness CanvasTexture.
 */
export function createBrushedMetalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y++) {
      const lum = 108 + Math.floor(Math.sin(y * 1.7) * 18 + Math.cos(y * 4.3) * 14);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.fillRect(0, y, 256, 1);
    }
    for (let i = 0; i < 420; i++) {
      const y = (i * 37) % 256;
      const x = (i * 83) % 256;
      const w = 24 + (i % 64);
      const v = i % 2 === 0 ? 158 : 88;
      ctx.fillStyle = `rgba(${v},${v},${v},0.32)`;
      ctx.fillRect(x, y, w, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp precision price-dial tick band texture (SRGBColorSpace) for the orbital ring.
 */
export function createPriceDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b1413';
    ctx.fillRect(0, 0, 1024, 128);

    // Subtle horizontal metallic sheen lines
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, 'rgba(212, 175, 55, 0.22)');
    grad.addColorStop(0.5, 'rgba(16, 185, 129, 0.14)');
    grad.addColorStop(1, 'rgba(212, 175, 55, 0.22)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 128);

    // Precision tick graduations
    const totalTicks = 96;
    for (let i = 0; i < totalTicks; i++) {
      const x = (i / totalTicks) * 1024;
      const isMajor = i % 8 === 0;
      const isMid = i % 4 === 0 && !isMajor;
      ctx.fillStyle = isMajor
        ? '#E5C77B'
        : isMid
          ? '#34D399'
          : 'rgba(148, 163, 184, 0.45)';
      const h = isMajor ? 52 : isMid ? 30 : 16;
      ctx.fillRect(x, (128 - h) / 2, isMajor ? 3 : 1.5, h);
    }

    // Center hairline rail
    ctx.fillStyle = 'rgba(52, 211, 153, 0.35)';
    ctx.fillRect(0, 63, 1024, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft radial emerald contact-glow disc beneath levitating objects.
 */
export function createRadialGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
    grad.addColorStop(0, 'rgba(16, 185, 129, 0.42)');
    grad.addColorStop(0.35, 'rgba(13, 148, 136, 0.18)');
    grad.addColorStop(0.7, 'rgba(6, 8, 8, 0.08)');
    grad.addColorStop(1, 'rgba(6, 8, 8, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Software WebGL loop pacer using WebGL2 fenceSync + 80ms cooldown so CPU rendering never starves the page.
 */
export function scheduleAfterDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  setTimer: (id: number) => void
): void {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (gl && typeof gl.fenceSync === 'function') {
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        setTimer(window.setTimeout(poll, 5));
      } else {
        if (sync) gl.deleteSync(sync);
        setTimer(window.setTimeout(cb, 80));
      }
    };
    setTimer(window.setTimeout(poll, 5));
  } else {
    setTimer(window.setTimeout(cb, 90));
  }
}
