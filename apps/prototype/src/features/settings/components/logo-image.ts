const MAX_WIDTH = 640;
const MAX_HEIGHT = 320;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("read-failed"));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("load-failed"));
    image.src = src;
  });
}

/**
 * Baca file logo, perkecil bila melebihi batas agar data URL tetap ringan
 * (localStorage) namun cukup tajam untuk cetak. Aspek rasio dipertahankan.
 */
export async function readLogoFile(file: File): Promise<string> {
  const original = await readAsDataUrl(file);
  try {
    const image = await loadImage(original);
    const { naturalWidth, naturalHeight } = image;
    if (naturalWidth <= MAX_WIDTH && naturalHeight <= MAX_HEIGHT) return original;
    const scale = Math.min(MAX_WIDTH / naturalWidth, MAX_HEIGHT / naturalHeight);
    const width = Math.max(1, Math.round(naturalWidth * scale));
    const height = Math.max(1, Math.round(naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return original;
    context.drawImage(image, 0, 0, width, height);
    return canvas.toDataURL("image/png");
  } catch {
    return original;
  }
}
