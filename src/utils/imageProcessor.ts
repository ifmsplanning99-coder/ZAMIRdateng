/**
 * Image Enhancement, Contrast Boost, Shadow Removal & Document Alignment Utilities
 */

export interface ImageEnhanceSettings {
  contrast: number; // 0 to 200 (100 = normal, 135 = default enhanced)
  brightness: number; // -50 to 50 (0 = normal, 10 = slight boost)
  removeShadows: boolean;
  filterMode: 'enhanced' | 'bw_document' | 'blue_pen_boost' | 'original';
  rotationAngle: number; // 0, 90, 180, 270, plus fine tilt
}

export const DEFAULT_ENHANCE_SETTINGS: ImageEnhanceSettings = {
  contrast: 135,
  brightness: 10,
  removeShadows: true,
  filterMode: 'enhanced',
  rotationAngle: 0,
};

/**
 * Loads an image from a Data URL or Image URL
 */
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('Format gambar tidak dapat dibaca browser. Gunakan foto JPG atau PNG.'));
    img.src = src;
  });
}

/**
 * Processes an input image and returns a processed Data URL with contrast enhancement,
 * shadow removal, rotation, and document filtering applied.
 */
export async function processDocumentImage(
  imageSrc: string,
  settings: ImageEnhanceSettings = DEFAULT_ENHANCE_SETTINGS
): Promise<string> {
  const img = await loadImage(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return imageSrc;

  // Determine rotated dimensions
  const angleRad = (settings.rotationAngle * Math.PI) / 180;
  const sin = Math.abs(Math.sin(angleRad));
  const cos = Math.abs(Math.cos(angleRad));

  const newWidth = Math.round(img.width * cos + img.height * sin);
  const newHeight = Math.round(img.width * sin + img.height * cos);

  // Limit max dimensions for fast upload and reliable proxy payload size
  const maxDim = 1600;
  const scale = Math.min(1, maxDim / Math.max(newWidth || 1, newHeight || 1));

  canvas.width = Math.max(1, Math.round(newWidth * scale));
  canvas.height = Math.max(1, Math.round(newHeight * scale));

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(angleRad);
  ctx.scale(scale, scale);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  ctx.restore();

  if (settings.filterMode === 'original') {
    return canvas.toDataURL('image/jpeg', 0.85);
  }

  // Get pixel data for digital document enhancement
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const len = data.length;

  const contrastFactor = (259 * (settings.contrast + 255)) / (255 * (259 - settings.contrast));
  const brightnessOffset = settings.brightness * 1.5;

  // Background luminance sampling for shadow equalization
  let avgLuminance = 180;
  if (settings.removeShadows) {
    let sumLum = 0;
    let sampleCount = 0;
    const step = 4 * 20; // sample every 20th pixel
    for (let i = 0; i < len; i += step) {
      sumLum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      sampleCount++;
    }
    if (sampleCount > 0) {
      avgLuminance = sumLum / sampleCount;
    }
  }

  for (let i = 0; i < len; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    // Detect if this pixel looks like blue handwriting (pen ink)
    // Blue ink typically has b noticeably higher than r and g
    const isBlueInk = b > 90 && b > r + 25 && b > g + 10;

    if (settings.removeShadows && lum < 220) {
      // Lift darker gradient shadows while preserving dark printed text
      const shadowRatio = Math.max(0, (avgLuminance - lum) / avgLuminance);
      if (shadowRatio > 0.1 && shadowRatio < 0.65) {
        const lift = shadowRatio * 38;
        r = Math.min(255, r + lift);
        g = Math.min(255, g + lift);
        b = Math.min(255, b + lift);
      }
    }

    if (settings.filterMode === 'blue_pen_boost') {
      if (isBlueInk) {
        // Deepen and saturate handwritten blue pen
        r = Math.max(0, r - 30);
        g = Math.max(0, g - 15);
        b = Math.min(255, b + 50);
      } else {
        // Flatten background to crisp off-white or dark text
        if (lum > 140) {
          r = g = b = 250;
        } else {
          r = g = b = Math.max(0, r - 20);
        }
      }
    } else if (settings.filterMode === 'bw_document') {
      // High-contrast B&W document scan
      const threshold = 145;
      const gray = lum > threshold ? 255 : 15;
      r = g = b = gray;
    } else {
      // 'enhanced' mode: Contrast stretch + brightness boost
      r = contrastFactor * (r - 128) + 128 + brightnessOffset;
      g = contrastFactor * (g - 128) + 128 + brightnessOffset;
      b = contrastFactor * (b - 128) + 128 + brightnessOffset;

      if (isBlueInk) {
        // Preserve vivid blue ink strokes
        b = Math.min(255, b + 20);
      }
    }

    data[i] = Math.min(255, Math.max(0, r));
    data[i + 1] = Math.min(255, Math.max(0, g));
    data[i + 2] = Math.min(255, Math.max(0, b));
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.85);
}
