import {
  Catch,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpException,
  Inject,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import type { NodeRequest, NodeResponse } from '@nestjs/platform-node';
import { randomUUID } from 'node:crypto';
import { IdentityUnavailableError } from '../identity/identity-store';
import { isSessionToken } from '../identity/session.repository';
import { AuthService } from './auth.service';
import { GoogleAuthRateLimited } from './google-challenge.repository';
import { isGoogleProof } from './google-proof';
import {
  GoogleAuthDisabled,
  GoogleVerificationUnavailable,
  InvalidGoogleToken,
} from './google-token-verifier';

const maxBodyBytes = 32 * 1024;
// Count the members in the raw object so duplicate keys cannot be lost in JSON decoding.
const stringMember = String.raw`"(?:[^"\\]|\\.)*"\s*:\s*"(?:[^"\\]|\\.)*"`;
const oneMember = new RegExp(String.raw`^\s*\{\s*${stringMember}\s*\}\s*$`);
const twoMembers = new RegExp(
  String.raw`^\s*\{\s*${stringMember}\s*,\s*${stringMember}\s*\}\s*$`,
);

function authError(
  status: number,
  code: string,
  message: string,
): HttpException {
  return new HttpException(
    { error: { code, message, requestId: randomUUID() } },
    status,
  );
}

function invalidRequest() {
  return authError(400, 'VALIDATION_ERROR', 'Revisa los datos ingresados.');
}

function assertNoQuery(request: NodeRequest) {
  if (Object.keys(request.query).length > 0) throw invalidRequest();
}

function assertEmptyBody(request: NodeRequest) {
  if (
    request.rawBody?.length ||
    Number(request.headers['content-length'] ?? 0) > 0 ||
    request.headers['transfer-encoding']
  )
    throw invalidRequest();
}

function googleBody(request: NodeRequest, allowedShape: RegExp) {
  assertNoQuery(request);
  if (
    !/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] ?? '')
  ) {
    throw authError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Se requiere JSON.');
  }
  const raw = request.rawBody;
  if (raw && raw.length > maxBodyBytes) {
    throw authError(
      413,
      'PAYLOAD_TOO_LARGE',
      'La solicitud excede el tamaño permitido.',
    );
  }
  if (!raw || !allowedShape.test(raw.toString('utf8'))) throw invalidRequest();
  return request.body as Record<string, unknown> | undefined;
}

function socketSource(request: NodeRequest): string {
  const address = request.socket.remoteAddress;
  return address?.replace(/^::ffff:/, '') ?? '';
}

function bearer(request: NodeRequest): string {
  const value = request.headers.authorization;
  if (!value)
    throw authError(401, 'AUTH_REQUIRED', 'Se requiere autenticación.');
  const token = /^Bearer ([^ ]+)$/i.exec(value)?.[1];
  if (
    !token ||
    !isSessionToken(token) ||
    (request.headersDistinct.authorization?.length ?? 0) > 1
  ) {
    throw invalidSession();
  }
  return token;
}

function invalidSession() {
  return authError(401, 'SESSION_INVALID', 'La sesión no es válida.');
}

function toHttpError(error: unknown, response?: NodeResponse): HttpException {
  if (error instanceof HttpException) return error;
  if (error instanceof GoogleAuthRateLimited) {
    response?.setHeader('Retry-After', error.retryAfterSeconds.toString());
    return authError(
      429,
      'GOOGLE_AUTH_RATE_LIMITED',
      'Espera antes de volver a intentar.',
    );
  }
  if (error instanceof GoogleAuthDisabled) {
    return authError(
      503,
      'GOOGLE_AUTH_DISABLED',
      'El acceso con Google no está disponible.',
    );
  }
  if (error instanceof InvalidGoogleToken) {
    return authError(
      401,
      'GOOGLE_TOKEN_INVALID',
      'La credencial de Google no es válida.',
    );
  }
  if (
    error instanceof IdentityUnavailableError ||
    error instanceof GoogleVerificationUnavailable
  ) {
    return authError(
      503,
      'SERVICE_UNAVAILABLE',
      'El servicio no está disponible.',
    );
  }
  return authError(500, 'INTERNAL_ERROR', 'Ocurrió un error interno.');
}

@Catch()
export class AuthTransportFilter extends BaseExceptionFilter {
  override catch(error: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<NodeRequest>();
    const path = request.url?.split('?')[0]?.replace(/\/$/, '');
    if (
      path !== '/v1/auth/google' &&
      path !== '/v1/auth/google/challenge' &&
      path !== '/v1/auth/logout' &&
      path !== '/v1/me'
    ) {
      super.catch(error, host);
      return;
    }
    context.getResponse<NodeResponse>().setHeader('Cache-Control', 'no-store');
    if (error instanceof HttpException) {
      const body = error.getResponse();
      if (
        typeof body === 'object' &&
        body !== null &&
        'error' in body &&
        typeof body.error === 'object'
      ) {
        super.catch(error, host);
        return;
      }
    }
    // The transport parser can include a fragment of the incoming body in its
    // error. Translate it to the public contract before it reaches the client.
    const status =
      error instanceof HttpException
        ? error.getStatus()
        : error instanceof Error && 'statusCode' in error
          ? error.statusCode
          : undefined;
    const failure =
      status === 404
        ? authError(404, 'NOT_FOUND', 'El recurso no está disponible.')
        : status === 400
          ? invalidRequest()
          : status === 413
            ? authError(
                413,
                'PAYLOAD_TOO_LARGE',
                'La solicitud excede el tamaño permitido.',
              )
            : status === 415
              ? authError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Se requiere JSON.')
              : toHttpError(undefined);
    super.catch(failure, host);
  }
}

@Controller('v1')
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  @Post('auth/google/challenge')
  @HttpCode(201)
  @Header('Cache-Control', 'no-store')
  async challenge(
    @Req() request: NodeRequest,
    @Res({ passthrough: true }) response: NodeResponse,
  ) {
    try {
      const payload = googleBody(request, oneMember);
      if (!isGoogleProof(payload?.verifierDigest)) throw invalidRequest();
      return await this.auth.challenge(
        payload.verifierDigest,
        socketSource(request),
      );
    } catch (error) {
      throw toHttpError(error, response);
    }
  }

  @Post('auth/google')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async google(
    @Req() request: NodeRequest,
    @Res({ passthrough: true }) response: NodeResponse,
  ) {
    try {
      const payload = googleBody(request, twoMembers);
      if (
        typeof payload?.idToken !== 'string' ||
        typeof payload.verifier !== 'string' ||
        !payload.idToken.trim()
      ) {
        throw invalidRequest();
      }
      const result = await this.auth.exchange(
        payload.idToken,
        payload.verifier,
        socketSource(request),
      );
      if (!result)
        throw authError(
          409,
          'ACCOUNT_UNAVAILABLE',
          'La cuenta no está disponible.',
        );
      return result;
    } catch (error) {
      throw toHttpError(error, response);
    }
  }

  @Post('auth/logout')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async logout(
    @Req() request: NodeRequest,
    @Res({ passthrough: true }) response: NodeResponse,
  ) {
    try {
      assertNoQuery(request);
      assertEmptyBody(request);
      await this.auth.logout(bearer(request));
    } catch (error) {
      const failure = toHttpError(error);
      if (failure.getStatus() === 401)
        response.setHeader('WWW-Authenticate', 'Bearer');
      throw failure;
    }
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  async me(
    @Req() request: NodeRequest,
    @Res({ passthrough: true }) response: NodeResponse,
  ) {
    try {
      assertNoQuery(request);
      assertEmptyBody(request);
      const profile = await this.auth.me(bearer(request));
      if (!profile) throw invalidSession();
      return profile;
    } catch (error) {
      const failure = toHttpError(error);
      if (failure.getStatus() === 401)
        response.setHeader('WWW-Authenticate', 'Bearer');
      throw failure;
    }
  }
}
