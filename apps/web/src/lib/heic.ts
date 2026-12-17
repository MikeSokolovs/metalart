/** iPhone photos (HEIC) become JPEG in the browser; the API only sees JPEG. */

/** iOS refuses canvases above this many pixels. */
const IOS_MAX_PIXELS = 4096 * 4096;

/** iPads introduce themselves as Macs, but Macs have no touch screen. */
export const isIos = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Windows often leaves the type of .heic files empty, so look inside as well. */
export async function isHeic(file: File) {
  if (/^image\/hei[cf]$/.test(file.type)) return true;
  const head = new TextDecoder('latin1').decode(await file.slice(4, 12).arrayBuffer());
  return /^ftyp(hei[cxms]|hev[cxms]|mif1|msf1)$/.test(head);
}

function decodeInWorker(file: File) {
  return new Promise<ImageData>((resolve, reject) => {
    const worker = new Worker(new URL('./heic.worker.ts', import.meta.url), { type: 'module' });
    // Ending the worker also returns the decoder's memory.
    worker.onmessage = (e: MessageEvent<{ image?: ImageData; error?: string }>) => {
      worker.terminate();
      if (e.data.image) resolve(e.data.image);
      else reject(new Error(e.data.error));
    };
    worker.onerror = () => {
      worker.terminate();
      reject(new Error('HEIC decoder did not load'));
    };
    worker.postMessage(file);
  });
}

export async function heicToJpeg(file: File): Promise<File> {
  // Safari reads HEIC natively, colours and rotation included.
  const bitmap = await createImageBitmap(file).catch(async () =>
    createImageBitmap(await decodeInWorker(file)),
  );
  const pixels = bitmap.width * bitmap.height;
  const scale = isIos() ? Math.min(1, Math.sqrt(IOS_MAX_PIXELS / pixels)) : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(bitmap.width * scale);
  canvas.height = Math.floor(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No canvas');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.95),
  );
  canvas.width = 0;
  if (!blob) throw new Error('JPEG encoding failed');
  return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' });
}
