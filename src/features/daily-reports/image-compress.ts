/**
 * Reduz fotografias do celular antes do envio: menos dados móveis, fila
 * offline menor e formato aceito pelo PDF (JPEG). A orientação da câmera
 * (EXIF) é aplicada pelo navegador ao decodificar, e a imagem final já sai
 * na posição correta e sem metadados de localização.
 */
const MAX_SIDE = 1920;
const QUALITY = 0.82;

export interface CompressedImage {
  blob: Blob;
  fileName: string;
  width: number;
  height: number;
}

function baseName(name: string) {
  return (name.replace(/\.[^.]+$/, "") || "foto").slice(0, 120);
}

async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // segue para o fallback com <img>
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Não foi possível ler a imagem."));
      element.src = url;
    });
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

export async function compressImage(file: File): Promise<CompressedImage> {
  const decoded = await decode(file);
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(decoded.width, decoded.height));
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Não foi possível processar a imagem.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(decoded.source, 0, 0, width, height);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((result) => (result ? resolve(result) : reject(new Error("Falha ao comprimir a imagem."))), "image/jpeg", QUALITY),
    );
    return { blob, fileName: `${baseName(file.name)}.jpg`, width, height };
  } finally {
    decoded.close();
  }
}
