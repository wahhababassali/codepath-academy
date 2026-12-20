export const MAX_PROFILE_PICTURE_BYTES = 100 * 1024;
const MAX_SOURCE_BYTES = 12 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function isProfilePictureFile(file: Pick<File, 'type' | 'size'>): boolean {
  return ACCEPTED_TYPES.has(file.type) && file.size > 0 && file.size <= MAX_SOURCE_BYTES;
}

function canvasBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('The image could not be compressed in this browser.'));
    }, 'image/jpeg', quality);
  });
}

function blobDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result)
      : reject(new Error('The compressed image could not be read.'));
    reader.onerror = () => reject(new Error('The compressed image could not be read.'));
    reader.readAsDataURL(blob);
  });
}

export async function prepareProfilePicture(file: File): Promise<string> {
  if (!isProfilePictureFile(file)) {
    throw new Error('Choose a JPEG, PNG, or WebP image smaller than 12 MB.');
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('This image could not be opened. Try a different picture.');
  }
  try {
    const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image compression is not available in this browser.');

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);

    for (const quality of [0.88, 0.76, 0.64, 0.52, 0.4]) {
      const compressed = await canvasBlob(canvas, quality);
      if (compressed.size <= MAX_PROFILE_PICTURE_BYTES) return blobDataUrl(compressed);
    }
    throw new Error('This image could not be compressed below 100 KB. Choose a simpler image.');
  } finally {
    bitmap.close();
  }
}
