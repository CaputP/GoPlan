import { NodeAdapter } from '@nestjs/platform-node';

export const maxPhotoBodyBytes = 3 * 1024 * 1024;

export function photoContentType(value: string | undefined) {
  const type = value?.split(';')[0].trim().toLowerCase();
  if (type === 'image/jpeg' || type === 'image/png' || type === 'image/webp')
    return type;
  return undefined;
}

export function createHttpAdapter() {
  const adapter = new NodeAdapter();
  adapter.useBodyParser('raw', true, {
    limit: maxPhotoBodyBytes,
    inflate: false,
    type: (request) =>
      request.method === 'PUT' &&
      request.url?.split('?')[0]?.replace(/\/$/, '') ===
        '/v1/me/profile/photo' &&
      Boolean(photoContentType(request.headers['content-type'])),
  });
  return adapter;
}
