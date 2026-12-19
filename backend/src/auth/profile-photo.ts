import sharp from 'sharp';

const maxInputBytes = 3 * 1024 * 1024;
const maxOutputBytes = 1024 * 1024;
const maxInputPixels = 16 * 1024 * 1024;
const maxInputDimension = 8192;
const maxOutputDimension = 768;
const googlePhotoOrigin = 'https://lh3.googleusercontent.com';
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const imageTypes = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
} as const;
type PhotoFormat = keyof typeof imageTypes;

export class InvalidProfilePhoto extends Error {}
export class GoogleProfilePhotoUnavailable extends Error {}

export function validGooglePhotoUrl(value: unknown): string | undefined {
  if (
    typeof value !== 'string' ||
    value.length > 1024 ||
    !value.startsWith(googlePhotoOrigin + '/') ||
    /[\s\p{Cc}\\#]/u.test(value)
  ) {
    return undefined;
  }
  try {
    const url = new URL(value);
    if (
      url.origin === googlePhotoOrigin &&
      !url.username &&
      !url.password &&
      url.pathname.length > 1 &&
      url.href === value
    ) {
      return url.href;
    }
  } catch {
    return undefined;
  }
}

function assertStaticPng(bytes: Buffer) {
  // libvips can decode the default image of APNG. Check animation chunks
  // explicitly so an animated upload does not silently become a still photo.
  for (let offset = pngSignature.length; offset + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(offset);
    const chunk = bytes.toString('ascii', offset + 4, offset + 8);
    const end = offset + 12 + length;
    if (end > bytes.length || ['acTL', 'fcTL', 'fdAT'].includes(chunk)) {
      throw new InvalidProfilePhoto();
    }
    if (chunk === 'IEND') {
      if (length !== 0 || end !== bytes.length) throw new InvalidProfilePhoto();
      return;
    }
    offset = end;
  }
  throw new InvalidProfilePhoto();
}

function assertStaticWebp(bytes: Buffer) {
  if (bytes.readUInt32LE(4) + 8 !== bytes.length) {
    throw new InvalidProfilePhoto();
  }
  for (let offset = 12; offset < bytes.length;) {
    if (offset + 8 > bytes.length) throw new InvalidProfilePhoto();
    const chunk = bytes.toString('ascii', offset, offset + 4);
    const length = bytes.readUInt32LE(offset + 4);
    const end = offset + 8 + length + (length % 2);
    if (
      end > bytes.length ||
      chunk === 'ANIM' ||
      chunk === 'ANMF' ||
      (chunk === 'VP8X' && (length !== 10 || (bytes[offset + 8] & 0x02) !== 0))
    ) {
      throw new InvalidProfilePhoto();
    }
    offset = end;
  }
}

function assertSingleJpeg(bytes: Buffer) {
  // MPO photographs contain multiple JPEG images and declare MPF metadata
  // before a compressed scan. Reject MPF and require the first EOI marker to
  // end the file, including for progressive images with multiple scans.
  let seenScan = false;
  for (let offset = 2; offset + 1 < bytes.length;) {
    if (bytes[offset++] !== 0xff) throw new InvalidProfilePhoto();
    while (offset < bytes.length && bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xd9) {
      if (seenScan && offset === bytes.length) return;
      throw new InvalidProfilePhoto();
    }
    if (marker === 0 || marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) {
      throw new InvalidProfilePhoto();
    }
    if (offset + 2 > bytes.length) throw new InvalidProfilePhoto();
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length) {
      throw new InvalidProfilePhoto();
    }
    if (
      marker === 0xe2 &&
      length >= 6 &&
      bytes.subarray(offset + 2, offset + 6).equals(Buffer.from('MPF\0'))
    ) {
      throw new InvalidProfilePhoto();
    }
    offset += length;
    if (marker === 0xda) {
      seenScan = true;
      // Compressed scans escape literal 0xff bytes and may contain restart
      // markers. Other markers return to the segment parser.
      for (;;) {
        const next = bytes.indexOf(0xff, offset);
        if (next < 0) throw new InvalidProfilePhoto();
        offset = next + 1;
        while (offset < bytes.length && bytes[offset] === 0xff) offset++;
        const scanMarker = bytes[offset++];
        if (scanMarker !== 0 && !(scanMarker >= 0xd0 && scanMarker <= 0xd7)) {
          offset = next;
          break;
        }
      }
    }
  }
  throw new InvalidProfilePhoto();
}

function identifyPhoto(bytes: Buffer): PhotoFormat {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    assertSingleJpeg(bytes);
    return 'jpeg';
  }
  if (bytes.subarray(0, pngSignature.length).equals(pngSignature)) {
    assertStaticPng(bytes);
    return 'png';
  }
  if (
    bytes.length >= 12 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  ) {
    assertStaticWebp(bytes);
    return 'webp';
  }
  throw new InvalidProfilePhoto();
}

export async function normalizeProfilePhoto(
  bytes: Buffer,
  contentType?: string,
): Promise<Buffer> {
  if (
    !Buffer.isBuffer(bytes) ||
    !bytes.length ||
    bytes.length > maxInputBytes
  ) {
    throw new InvalidProfilePhoto();
  }
  const format = identifyPhoto(bytes);
  if (
    contentType !== undefined &&
    (typeof contentType !== 'string' ||
      contentType.trim().toLowerCase() !== imageTypes[format])
  ) {
    throw new InvalidProfilePhoto();
  }
  try {
    const image = sharp(bytes, {
      limitInputPixels: maxInputPixels,
      limitInputChannels: 4,
      failOn: 'warning',
    });
    const metadata = await image.metadata();
    if (
      metadata.format !== format ||
      !metadata.width ||
      !metadata.height ||
      metadata.width > maxInputDimension ||
      metadata.height > maxInputDimension ||
      metadata.width * metadata.height > maxInputPixels ||
      (metadata.pages ?? 1) !== 1
    ) {
      throw new InvalidProfilePhoto();
    }
    // Sharp drops source metadata by default. Orient pixels before discarding
    // EXIF and convert alpha/colour profiles into a conventional JPEG.
    const result = await image
      .autoOrient()
      .resize({
        width: maxOutputDimension,
        height: maxOutputDimension,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .flatten({ background: '#ffffff' })
      .toColourspace('srgb')
      .jpeg({ quality: 82 })
      .timeout({ seconds: 5 })
      .toBuffer();
    if (!result.length || result.length > maxOutputBytes) {
      throw new InvalidProfilePhoto();
    }
    return result;
  } catch {
    // Native decoder errors can include details about the submitted bytes.
    throw new InvalidProfilePhoto();
  }
}

export async function fetchGoogleProfilePhoto(url: string): Promise<Buffer> {
  const candidate = validGooglePhotoUrl(url);
  if (!candidate) throw new GoogleProfilePhotoUnavailable();

  try {
    const response = await fetch(candidate, {
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
      headers: {
        Accept: 'image/jpeg, image/png, image/webp',
        'Accept-Encoding': 'identity',
      },
    });
    try {
      const type = response.headers.get('content-type')?.trim().toLowerCase();
      const length = response.headers.get('content-length');
      const encoding = response.headers.get('content-encoding');
      if (
        response.status !== 200 ||
        !type ||
        !Object.values<string>(imageTypes).includes(type) ||
        (length !== null &&
          (!/^\d+$/.test(length) || Number(length) > maxInputBytes)) ||
        (encoding !== null && encoding.toLowerCase() !== 'identity') ||
        !response.body
      ) {
        throw new GoogleProfilePhotoUnavailable();
      }
      const reader = response.body.getReader();
      try {
        const downloaded = Buffer.alloc(maxInputBytes);
        let received = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value.byteLength > maxInputBytes - received) {
            throw new GoogleProfilePhotoUnavailable();
          }
          downloaded.set(value, received);
          received += value.byteLength;
        }
        if (length !== null && received !== Number(length)) {
          throw new GoogleProfilePhotoUnavailable();
        }
        return await normalizeProfilePhoto(
          downloaded.subarray(0, received),
          type,
        );
      } finally {
        await reader.cancel().catch(() => undefined);
        reader.releaseLock();
      }
    } finally {
      await response.body?.cancel().catch(() => undefined);
    }
  } catch {
    // Never expose the provider URL or error body.
    throw new GoogleProfilePhotoUnavailable();
  }
}
