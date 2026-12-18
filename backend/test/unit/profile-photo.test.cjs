const test = require('node:test');
const assert = require('node:assert/strict');
const { generateKeyPairSync, sign } = require('node:crypto');
const { crc32 } = require('node:zlib');
const sharp = require('sharp');
const {
  InvalidProfilePhoto,
  GoogleProfilePhotoUnavailable,
  validGooglePhotoUrl,
  normalizeProfilePhoto,
  fetchGoogleProfilePhoto,
} = require('../../dist/auth/profile-photo.js');
const {
  GoogleIdTokenVerifier,
  InvalidGoogleToken,
} = require('../../dist/auth/google-token-verifier.js');
const {
  parseProfileChanges,
  ProfileValidationError,
  validGoogleProfileName,
} = require('../../dist/identity/profile-validation.js');

const googlePicture =
  'https://lh3.googleusercontent.com/a/synthetic-photo=s96-c';
const fixture = (format) =>
  sharp({
    create: { width: 4, height: 6, channels: 4, background: '#6622cc80' },
  })
    .toFormat(format)
    .toBuffer();

test('Google photo candidates accept only the exact canonical HTTPS origin', () => {
  assert.equal(validGooglePhotoUrl(googlePicture), googlePicture);
  for (const invalid of [
    undefined,
    null,
    1,
    '',
    'https://lh3.googleusercontent.com/',
    'http://lh3.googleusercontent.com/a/fixture',
    'https://lh3.googleusercontent.com.evil.invalid/a/fixture',
    'https://lh3.googleusercontent.com@evil.invalid/a/fixture',
    'https://user@lh3.googleusercontent.com/a/fixture',
    'https://lh3.googleusercontent.com:443/a/fixture',
    'https://lh3.googleusercontent.com/a/fixture#fragment',
    'https://lh3.googleusercontent.com/a/fixture\\path',
    'https://lh3.googleusercontent.com/a/../fixture',
    googlePicture + ' ',
    googlePicture + '\n',
    googlePicture + 'p'.repeat(1024),
  ]) {
    assert.equal(validGooglePhotoUrl(invalid), undefined);
  }
});

for (const format of ['jpeg', 'png', 'webp']) {
  test(`normalizes a synthetic ${format} photo to metadata-free JPEG`, async () => {
    const normalized = await normalizeProfilePhoto(
      await fixture(format),
      `image/${format}`,
    );
    const metadata = await sharp(normalized).metadata();
    assert.equal(metadata.format, 'jpeg');
    assert.equal(metadata.width, 4);
    assert.equal(metadata.height, 6);
    assert.equal(metadata.hasAlpha, false);
    assert.equal(metadata.exif, undefined);
    assert.equal(metadata.orientation, undefined);
    assert.equal(metadata.icc, undefined);
    assert.equal(metadata.xmp, undefined);
    assert.ok(normalized.length <= 1024 * 1024);
  });
}

test('normalization applies EXIF orientation, downsizes and strips metadata', async () => {
  const original = await sharp({
    create: { width: 1000, height: 400, channels: 3, background: '#6600aa' },
  })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();
  assert.equal((await sharp(original).metadata()).orientation, 6);
  const normalized = await normalizeProfilePhoto(original, 'image/jpeg');
  const metadata = await sharp(normalized).metadata();
  assert.equal(metadata.height, 768);
  assert.equal(metadata.width, 307);
  assert.equal(metadata.orientation, undefined);
  assert.equal(metadata.exif, undefined);
});

test('accepts a progressive JPEG with multiple compressed scans', async () => {
  const original = await sharp({
    create: { width: 32, height: 32, channels: 3, background: '#bb66aa' },
  })
    .jpeg({ progressive: true })
    .toBuffer();
  assert.ok((await sharp(original).metadata()).isProgressive);
  const normalized = await normalizeProfilePhoto(original, 'image/jpeg');
  assert.equal((await sharp(normalized).metadata()).format, 'jpeg');
});

test('rejects unsupported, empty, mismatched, damaged and oversized images', async () => {
  const jpeg = await fixture('jpeg');
  const png = await fixture('png');
  for (const [bytes, type] of [
    [Buffer.alloc(0), 'image/png'],
    [Buffer.alloc(3 * 1024 * 1024 + 1), 'image/png'],
    [
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
      'image/png',
    ],
    [Buffer.from('GIF89a'), 'image/gif'],
    [png, 'image/jpeg'],
    [jpeg.subarray(0, jpeg.length - 10), 'image/jpeg'],
    [Buffer.concat([jpeg, jpeg]), 'image/jpeg'],
    [
      Buffer.concat([png, Buffer.from('unexpected trailing data')]),
      'image/png',
    ],
  ]) {
    await assert.rejects(
      normalizeProfilePhoto(bytes, type),
      InvalidProfilePhoto,
    );
  }
});

function pngChunk(name, contents) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(contents.length);
  const payload = Buffer.concat([Buffer.from(name), contents]);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(payload));
  return Buffer.concat([length, payload, checksum]);
}

test('rejects excessive image dimensions before decoding raster content', async () => {
  const png = await fixture('png');
  const oversizedHeader = Buffer.from(png.subarray(16, 29));
  oversizedHeader.writeUInt32BE(8193, 0);
  const wide = Buffer.concat([
    png.subarray(0, 8),
    pngChunk('IHDR', oversizedHeader),
    png.subarray(33),
  ]);
  await assert.rejects(
    normalizeProfilePhoto(wide, 'image/png'),
    InvalidProfilePhoto,
  );

  oversizedHeader.writeUInt32BE(5000, 0);
  oversizedHeader.writeUInt32BE(4000, 4);
  const tooManyPixels = Buffer.concat([
    png.subarray(0, 8),
    pngChunk('IHDR', oversizedHeader),
    png.subarray(33),
  ]);
  await assert.rejects(
    normalizeProfilePhoto(tooManyPixels, 'image/png'),
    InvalidProfilePhoto,
  );
});

test('rejects animated PNG and WebP as well as JPEG multi-picture metadata', async () => {
  const png = await fixture('png');
  const animation = Buffer.alloc(8);
  animation.writeUInt32BE(1, 0);
  const frame = Buffer.alloc(26);
  frame.writeUInt32BE(4, 4);
  frame.writeUInt32BE(6, 8);
  frame.writeUInt16BE(1, 20);
  frame.writeUInt16BE(10, 22);
  const apng = Buffer.concat([
    png.subarray(0, 33),
    pngChunk('acTL', animation),
    pngChunk('fcTL', frame),
    png.subarray(33),
  ]);
  const animatedWebp = await sharp(
    Buffer.concat([Buffer.alloc(12, 20), Buffer.alloc(12, 230)]),
    { raw: { width: 2, height: 4, channels: 3, pageHeight: 2 } },
  )
    .webp({ delay: [100, 100], loop: 0 })
    .toBuffer();
  assert.equal((await sharp(animatedWebp).metadata()).pages, 2);
  const jpeg = await fixture('jpeg');
  const mpo = Buffer.concat([
    jpeg.subarray(0, 2),
    Buffer.from([0xff, 0xe2, 0, 6, 0x4d, 0x50, 0x46, 0]),
    jpeg.subarray(2),
  ]);
  for (const [bytes, type] of [
    [apng, 'image/png'],
    [animatedWebp, 'image/webp'],
    [mpo, 'image/jpeg'],
  ]) {
    await assert.rejects(
      normalizeProfilePhoto(bytes, type),
      InvalidProfilePhoto,
    );
  }
});

test('imports a synthetic Google photo with credentials and redirects disabled', async (t) => {
  const image = await fixture('png');
  const fakeFetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, googlePicture);
    assert.equal(options.redirect, 'error');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.cache, 'no-store');
    const headers = new Headers(options.headers);
    assert.equal(headers.has('authorization'), false);
    assert.equal(headers.has('cookie'), false);
    assert.equal(headers.has('referer'), false);
    assert.equal(headers.get('accept-encoding'), 'identity');
    assert.ok(options.signal instanceof AbortSignal);
    return new Response(image, {
      headers: {
        'Content-Type': 'image/png',
        'Content-Length': String(image.length),
      },
    });
  });
  const normalized = await fetchGoogleProfilePhoto(googlePicture);
  assert.equal((await sharp(normalized).metadata()).format, 'jpeg');
  assert.equal(fakeFetch.mock.callCount(), 1);
});

test('unapproved Google URL is rejected before any outgoing request', async (t) => {
  const fakeFetch = t.mock.method(globalThis, 'fetch', () => {
    assert.fail('Unexpected network access');
  });
  await assert.rejects(
    fetchGoogleProfilePhoto('https://evil.invalid/a/fixture'),
    GoogleProfilePhotoUnavailable,
  );
  assert.equal(fakeFetch.mock.callCount(), 0);
});

test('Google imports reject redirects, unexpected types, sizes and data', async (t) => {
  const png = await fixture('png');
  const tooLarge = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(3 * 1024 * 1024));
      controller.enqueue(new Uint8Array([1]));
      controller.close();
    },
  });
  const responses = [
    new Response(null, {
      status: 302,
      headers: { Location: 'https://evil.invalid/a/fixture' },
    }),
    new Response('unexpected content', {
      headers: { 'Content-Type': 'text/html' },
    }),
    new Response(png, { headers: { 'Content-Type': 'image/jpeg' } }),
    new Response(png, {
      headers: {
        'Content-Type': 'image/png',
        'Content-Length': String(3 * 1024 * 1024 + 1),
      },
    }),
    new Response(png, {
      headers: { 'Content-Type': 'image/png', 'Content-Encoding': 'gzip' },
    }),
    new Response(png, {
      headers: { 'Content-Type': 'image/png', 'Content-Length': '10' },
    }),
    new Response(tooLarge, { headers: { 'Content-Type': 'image/png' } }),
  ];
  const fakeFetch = t.mock.method(globalThis, 'fetch', async () =>
    responses.shift(),
  );
  const attempts = responses.length;
  for (let index = 0; index < attempts; index++) {
    await assert.rejects(
      fetchGoogleProfilePhoto(googlePicture),
      GoogleProfilePhotoUnavailable,
    );
  }
  assert.equal(fakeFetch.mock.callCount(), attempts);
});

test('Google import transport failures do not expose provider URLs or diagnostics', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error(googlePicture);
  });
  await assert.rejects(fetchGoogleProfilePhoto(googlePicture), (error) => {
    assert.ok(error instanceof GoogleProfilePhotoUnavailable);
    assert.equal(error.message.includes(googlePicture), false);
    return true;
  });
});

test('Google profile names use the same normalization and limits as explicit profile edits', () => {
  for (const [value, expected] of [
    ['  Ána María  ', 'Ána María'],
    ['Ñahui de la Cruz', 'Ñahui de la Cruz'],
    ['𐐀'.repeat(120), '𐐀'.repeat(120)],
    ['X'.repeat(120), 'X'.repeat(120)],
  ]) {
    assert.equal(validGoogleProfileName(value), expected);
    assert.deepEqual(parseProfileChanges({ givenNames: value }), {
      givenNames: expected,
    });
    assert.deepEqual(parseProfileChanges({ familyNames: value }), {
      familyNames: expected,
    });
  }
  for (const value of [
    undefined,
    null,
    '',
    '  ',
    42,
    [],
    { name: 'Synthetic' },
    'X'.repeat(121),
    '𐐀'.repeat(121),
    'Name\nPart',
    'Name\u0000Part',
    'Name\ud800Part',
  ]) {
    assert.equal(validGoogleProfileName(value), undefined);
    assert.throws(
      () => parseProfileChanges({ givenNames: value }),
      ProfileValidationError,
    );
    assert.throws(
      () => parseProfileChanges({ familyNames: value }),
      ProfileValidationError,
    );
  }
});

test('only signed and admissible profile attributes become Google claims without weakening authentication', async () => {
  const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const audience = 'synthetic-web.apps.googleusercontent.com';
  const now = Math.floor(Date.now() / 1000);
  const nonce = Buffer.alloc(32, 5).toString('base64url');
  const verifier = new GoogleIdTokenVerifier(
    audience,
    'synthetic-android.apps.googleusercontent.com',
    async () => ({
      fixture: keys.publicKey.export({ format: 'pem', type: 'spki' }),
    }),
    new Set(['synthetic-subject']),
  );
  const token = (changes = {}) => {
    const encode = (data) =>
      Buffer.from(JSON.stringify(data)).toString('base64url');
    const data = [
      encode({ kid: 'fixture', typ: 'JWT', alg: 'RS256' }),
      encode({
        iss: 'https://accounts.google.com',
        aud: audience,
        iat: now - 2,
        exp: now + 600,
        sub: 'synthetic-subject',
        email: 'profile@example.invalid',
        email_verified: true,
        nonce,
        ...changes,
      }),
    ].join('.');
    return (
      data +
      '.' +
      sign('RSA-SHA256', Buffer.from(data), keys.privateKey).toString(
        'base64url',
      )
    );
  };
  assert.equal(
    (await verifier.verify(token({ picture: googlePicture }))).photoUrl,
    googlePicture,
  );
  assert.equal((await verifier.verify(token())).photoUrl, undefined);
  assert.equal(
    (await verifier.verify(token({ picture: 'https://evil.invalid/photo' })))
      .photoUrl,
    undefined,
  );
  const named = await verifier.verify(
    token({ given_name: '  Ána María  ', family_name: 'Ñahui de la Cruz' }),
  );
  assert.equal(named.givenNames, 'Ána María');
  assert.equal(named.familyNames, 'Ñahui de la Cruz');
  const partial = await verifier.verify(
    token({ given_name: 'X'.repeat(121), family_name: 'Sintético' }),
  );
  assert.equal(partial.givenNames, undefined);
  assert.equal(partial.familyNames, 'Sintético');
  const absent = await verifier.verify(
    token({ name: 'Synthetic display name' }),
  );
  assert.equal(absent.givenNames, undefined);
  assert.equal(absent.familyNames, undefined);
  await assert.rejects(
    verifier.verify(token({ picture: googlePicture, nonce: 'bad' })),
    InvalidGoogleToken,
  );
  await assert.rejects(
    verifier.verify(
      token({
        picture: googlePicture,
        aud: 'attacker.apps.googleusercontent.com',
      }),
    ),
    InvalidGoogleToken,
  );
  await assert.rejects(
    verifier.verify(
      token({ picture: googlePicture, sub: 'unapproved-subject' }),
    ),
    InvalidGoogleToken,
  );
  await assert.rejects(
    verifier.verify(
      token({ picture: googlePicture, azp: 'unapproved-client' }),
    ),
    InvalidGoogleToken,
  );
  const [header, payload, signature] = token({ picture: googlePicture }).split(
    '.',
  );
  const forgedClaims = JSON.parse(
    Buffer.from(payload, 'base64url').toString('utf8'),
  );
  forgedClaims.picture =
    'https://lh3.googleusercontent.com/a/different-synthetic-photo';
  const forged = [
    header,
    Buffer.from(JSON.stringify(forgedClaims)).toString('base64url'),
    signature,
  ].join('.');
  await assert.rejects(verifier.verify(forged), InvalidGoogleToken);
  const [namedHeader, namedPayload, namedSignature] = token({
    given_name: 'Nombre sintético',
  }).split('.');
  const forgedName = JSON.parse(
    Buffer.from(namedPayload, 'base64url').toString('utf8'),
  );
  forgedName.given_name = 'Nombre alterado';
  await assert.rejects(
    verifier.verify(
      [
        namedHeader,
        Buffer.from(JSON.stringify(forgedName)).toString('base64url'),
        namedSignature,
      ].join('.'),
    ),
    InvalidGoogleToken,
  );
});
