/**
 * Decodes HEIC for browsers that cannot do it themselves (everything except
 * Safari). Loaded only when a HEIC photo is picked: the decoder is about 2 MB.
 */
import libheif from 'libheif-js/libheif-wasm/libheif-bundle.mjs';

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<File>) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
};

/** iPhones save Display P3 colours; the decoder returns them unconverted. */
function isDisplayP3(bytes: Uint8Array) {
  // The colour box sits in the header, before the picture data.
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 512 * 1024));
  if (head.includes('colrprof')) {
    return head.includes('Display P3') || head.includes([...'Display P3'].join('\0'));
  }
  const nclx = head.indexOf('colrnclx');
  return nclx !== -1 && head.charCodeAt(nclx + 8) * 256 + head.charCodeAt(nclx + 9) === 12;
}

/** Display P3 and sRGB share the tone curve, so only the primaries change. */
function p3ToSrgb(px: Uint8ClampedArray) {
  const toLinear = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const v = i / 255;
    toLinear[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }
  const toByte = new Uint8Array(4097);
  for (let i = 0; i <= 4096; i++) {
    const v = i / 4096;
    toByte[i] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  }
  const encode = (v: number) => toByte[v <= 0 ? 0 : v >= 1 ? 4096 : Math.round(v * 4096)];
  for (let i = 0; i < px.length; i += 4) {
    const r = toLinear[px[i]];
    const g = toLinear[px[i + 1]];
    const b = toLinear[px[i + 2]];
    px[i] = encode(1.2249402 * r - 0.2249402 * g);
    px[i + 1] = encode(-0.0420569 * r + 1.0420569 * g);
    px[i + 2] = encode(-0.0196376 * r - 0.0786361 * g + 1.0982736 * b);
  }
}

async function decode(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const decoder = new (libheif().HeifDecoder)();
  const images = decoder.decode(bytes);
  const image = images.find((i) => i.is_primary()) ?? images[0];
  if (!image) throw new Error('No image in the HEIC file');
  const out = new ImageData(image.get_width(), image.get_height());
  await new Promise<void>((resolve, reject) =>
    image.display(out, (ok) => (ok ? resolve() : reject(new Error('HEIC decoding failed')))),
  );
  if (isDisplayP3(bytes)) p3ToSrgb(out.data);
  return out;
}

scope.onmessage = async (e) => {
  try {
    const image = await decode(e.data);
    scope.postMessage({ image }, [image.data.buffer]);
  } catch (err) {
    scope.postMessage({ error: String(err) });
  }
};
