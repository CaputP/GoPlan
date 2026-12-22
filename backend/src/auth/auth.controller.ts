import {
  Catch,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpException,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import type { NodeRequest, NodeResponse } from '@nestjs/platform-node';
import { randomUUID } from 'node:crypto';
import { IdentityUnavailableError } from '../identity/identity-store';
import { UniversityVerificationService } from '../university-verification/university-verification.service';
import { UniversityVerificationError } from '../university-verification/verification-errors';
import { isSessionToken } from '../identity/session.repository';
import {
  InvalidUniversityCursor,
  parseProfileChanges,
  parseUniversityPage,
  ProfilePhotoConflict,
  ProfilePhotoNotFound,
  ProfileValidationError,
} from '../identity/profile-validation';
import { AuthService } from './auth.service';
import { GoogleAuthRateLimited } from './google-challenge.repository';
import { isGoogleProof } from './google-proof';
import {
  InvalidProfilePhoto,
  GoogleProfilePhotoUnavailable,
} from './profile-photo';
import { maxPhotoBodyBytes, photoContentType } from './profile-transport';
import {
  GoogleAuthDisabled,
  GoogleVerificationUnavailable,
  InvalidGoogleToken,
} from './google-token-verifier';

const maxBodyBytes = 32 * 1024;
// Count the members in the raw object so duplicate keys cannot be lost in JSON decoding.
const stringMember = String.raw`"(?:[^"\\]|\\.)*"\s*:\s*"(?:[^"\\]|\\.)*"`;
const oneMember = new RegExp(String.raw`^\s*\{\s*${stringMember}\s*\}\s*$`);
const noMembers = /^\s*\{\s*\}\s*$/;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const twoMembers = new RegExp(
  String.raw`^\s*\{\s*${stringMember}\s*,\s*${stringMember}\s*\}\s*$`,
);
const jsonString = String.raw`"(?:[^"\\]|\\.)*"`;
const primitive = String.raw`(?:${jsonString}|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|null|true|false)`;
const profileMember = String.raw`(${jsonString})\s*:\s*${primitive}`;
// A new request requires an explicit null alongside the email. Count the raw
// members before checking both decoded keys so duplicate keys cannot pass.
const universityIssueBody = new RegExp(
  String.raw`^\s*\{\s*${profileMember}\s*,\s*${profileMember}\s*\}\s*$`,
);
const profileObject = new RegExp(
  String.raw`^\s*\{\s*${profileMember}(?:\s*,\s*${profileMember})*\s*\}\s*$`,
);

function authError(
  status: number,
  code: string,
  message: string,
  fields?: readonly { field: string; code: string }[],
): HttpException {
  return new HttpException(
    {
      error: {
        code,
        message,
        requestId: randomUUID(),
        ...(fields ? { fields } : {}),
      },
    },
    status,
  );
}

function profileBody(request: NodeRequest) {
  assertNoQuery(request);
  if (
    (request.headersDistinct['content-type']?.length ?? 0) > 1 ||
    !/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] ?? '')
  )
    throw authError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Se requiere JSON.');
  const raw = request.rawBody;
  if (raw && raw.length > maxBodyBytes)
    throw authError(
      413,
      'PAYLOAD_TOO_LARGE',
      'La solicitud excede el tamaño permitido.',
    );
  const text = raw?.toString('utf8') ?? '';
  if (!profileObject.test(text)) throw invalidRequest();
  const keys = Array.from(
    text.matchAll(new RegExp(profileMember, 'g')),
    (match) => JSON.parse(match[1]) as string,
  );
  if (new Set(keys).size !== keys.length) throw invalidRequest();
  return parseProfileChanges(request.body);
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

function verificationBody(request: NodeRequest, allowedShape: RegExp) {
  if ((request.headersDistinct['content-type']?.length ?? 0) > 1)
    throw authError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Se requiere JSON.');
  return googleBody(request, allowedShape);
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
  if (error instanceof UniversityVerificationError) {
    if (error.retryAfterSeconds !== undefined)
      response?.setHeader('Retry-After', error.retryAfterSeconds.toString());
    const messages: Record<string, string> = {
      VALIDATION_ERROR: 'Revisa los datos ingresados.',
      DOMAIN_NOT_ELIGIBLE:
        'El dominio no está habilitado para esta universidad.',
      PROFILE_INCOMPLETE:
        'Completa tu perfil antes de solicitar la verificación.',
      VERIFICATION_PENDING: 'Ya tienes una solicitud pendiente.',
      INVALID_TRANSITION:
        'La operación no está disponible en el estado actual.',
      CHALLENGE_UNAVAILABLE: 'El código ya no está disponible.',
      INVALID_CODE: 'El código no es válido.',
      NOT_FOUND: 'El recurso no está disponible.',
      PROFILE_CHANGED: 'Tu perfil cambió. Actualiza los datos.',
      UNIVERSITY_PROOF_REQUIRES_REVIEW: 'La verificación requiere revisión.',
      RATE_LIMITED: 'Espera antes de volver a intentar.',
      SERVICE_UNAVAILABLE: 'El servicio no está disponible.',
    };
    return authError(
      error.status,
      error.code,
      messages[error.code] ?? 'No se pudo completar la operación.',
    );
  }
  if (error instanceof ProfileValidationError)
    return authError(
      400,
      'VALIDATION_ERROR',
      'Revisa los datos ingresados.',
      error.field ? [{ field: error.field, code: error.fieldCode }] : undefined,
    );
  if (error instanceof InvalidUniversityCursor)
    return authError(
      400,
      'INVALID_CURSOR',
      'El cursor del catálogo no es válido.',
    );
  if (error instanceof InvalidProfilePhoto)
    return authError(400, 'VALIDATION_ERROR', 'La fotografía no es válida.', [
      { field: 'photoRef', code: 'INVALID_PHOTO' },
    ]);
  if (error instanceof ProfilePhotoNotFound)
    return authError(404, 'NOT_FOUND', 'La fotografía no está disponible.');
  if (error instanceof ProfilePhotoConflict)
    return authError(
      409,
      'PROFILE_CHANGED',
      'La fotografía cambió. Vuelve a intentarlo.',
    );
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
    error instanceof GoogleVerificationUnavailable ||
    error instanceof GoogleProfilePhotoUnavailable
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
      path !== '/v1/me' &&
      path !== '/v1/me/profile' &&
      path !== '/v1/me/profile/photo' &&
      path !== '/v1/me/profile/photo/google' &&
      path !== '/v1/universities' &&
      path !== '/v1/me/verifications' &&
      path !== '/v1/verifications/university/challenges' &&
      path !== '/v1/verifications/university/manual' &&
      !/^\/v1\/verifications\/university\/requests\/[^/]+\/cancel$/.test(
        path ?? '',
      ) &&
      !/^\/v1\/verifications\/university\/challenges\/[^/]+\/confirm$/.test(
        path ?? '',
      )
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
              ? authError(
                  415,
                  'UNSUPPORTED_MEDIA_TYPE',
                  'El tipo de contenido no está admitido.',
                )
              : toHttpError(undefined);
    super.catch(failure, host);
  }
}

@Controller('v1')
export class AuthController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(UniversityVerificationService)
    private readonly verification: UniversityVerificationService,
  ) {}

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

  @Get('me/verifications')
  @Header('Cache-Control', 'no-store')
  async verifications(
    @Req() request: NodeRequest,
    @Res({ passthrough: true }) response: NodeResponse,
  ) {
    try {
      assertNoQuery(request);
      assertEmptyBody(request);
      const result = await this.verification.getSummary(bearer(request));
      if (!result) throw invalidSession();
      return result;
    } catch (error) {
      throw this.protectedError(error, response);
    }
  }

  @Post('verifications/university/challenges')
  @HttpCode(202)
  @Header('Cache-Control', 'no-store')
  async universityChallenge(
    @Req() request: NodeRequest,
    @Res({ passthrough: true }) response: NodeResponse,
  ) {
    try {
      const token = bearer(request);
      const payload = verificationBody(request, universityIssueBody);
      const expectedId = payload?.expectedVerificationId;
      if (
        typeof payload?.institutionalEmail !== 'string' ||
        (expectedId !== null &&
          (typeof expectedId !== 'string' || !uuidPattern.test(expectedId)))
      )
        throw invalidRequest();
      const result = await this.verification.issueChallenge(
        token,
        payload.institutionalEmail,
        expectedId,
        socketSource(request),
      );
      if (!result) throw invalidSession();
      return result;
    } catch (error) {
      throw this.protectedError(error, response);
    }
  }

  @Post('verifications/university/challenges/:id/confirm')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async confirmUniversityChallenge(
    @Param('id') id: string,
    @Req() request: NodeRequest,
    @Res({ passthrough: true }) response: NodeResponse,
  ) {
    try {
      const token = bearer(request);
      const payload = verificationBody(request, oneMember);
      if (typeof payload?.code !== 'string' || !/^\d{6}$/.test(payload.code))
        throw invalidRequest();
      if (!uuidPattern.test(id))
        throw authError(404, 'NOT_FOUND', 'El recurso no está disponible.');
      const result = await this.verification.confirmChallenge(
        token,
        id,
        payload.code,
        socketSource(request),
      );
      if (!result) throw invalidSession();
      return result;
    } catch (error) {
      throw this.protectedError(error, response);
    }
  }

  @Post('verifications/university/requests/:verificationId/cancel')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async cancelUniversityRequest(
    @Param('verificationId') verificationId: string,
    @Req() request: NodeRequest,
    @Res({ passthrough: true }) response: NodeResponse,
  ) {
    try {
      const token = bearer(request);
      verificationBody(request, noMembers);
      if (!uuidPattern.test(verificationId))
        throw authError(404, 'NOT_FOUND', 'El recurso no está disponible.');
      if (!(await this.verification.cancelRequest(token, verificationId)))
        throw invalidSession();
    } catch (error) {
      throw this.protectedError(error, response);
    }
  }

  @Post('verifications/university/manual')
  @HttpCode(201)
  @Header('Cache-Control', 'no-store')
  async universityManual(
    @Req() request: NodeRequest,
    @Res({ passthrough: true }) response: NodeResponse,
  ) {
    try {
      const token = bearer(request);
      verificationBody(request, noMembers);
      const result = await this.verification.manual(
        token,
        socketSource(request),
      );
      if (!result) throw invalidSession();
      return result;
    } catch (error) {
      throw this.protectedError(error, response);
    }
  }

  @Patch('me/profile')
  @Header('Cache-Control', 'no-store')
  async patchProfile(
    @Req() request: NodeRequest,
    @Res({ passthrough: true }) response: NodeResponse,
  ) {
    try {
      const token = bearer(request);
      const changes = profileBody(request);
      const profile = await this.auth.patchProfile(token, changes);
      if (!profile) throw invalidSession();
      return profile;
    } catch (error) {
      throw this.protectedError(error, response);
    }
  }

  @Get('universities')
  @Header('Cache-Control', 'no-store')
  async universities(
    @Req() request: NodeRequest,
    @Res({ passthrough: true }) response: NodeResponse,
  ) {
    try {
      assertEmptyBody(request);
      const token = bearer(request);
      const page = await this.auth.universities(
        token,
        parseUniversityPage(request.query),
      );
      if (!page) throw invalidSession();
      return page;
    } catch (error) {
      throw this.protectedError(error, response);
    }
  }

  @Put('me/profile/photo')
  @Header('Cache-Control', 'no-store')
  async uploadPhoto(
    @Req() request: NodeRequest,
    @Res({ passthrough: true }) response: NodeResponse,
  ) {
    try {
      assertNoQuery(request);
      const token = bearer(request);
      const contentType = photoContentType(request.headers['content-type']);
      if (
        !contentType ||
        (request.headersDistinct['content-type']?.length ?? 0) > 1
      )
        throw authError(
          415,
          'UNSUPPORTED_MEDIA_TYPE',
          'Se requiere una imagen JPEG, PNG o WebP.',
        );
      if (!Buffer.isBuffer(request.body) || !request.body.length)
        throw new InvalidProfilePhoto();
      if (request.body.length > maxPhotoBodyBytes)
        throw authError(
          413,
          'PAYLOAD_TOO_LARGE',
          'La fotografía excede el tamaño permitido.',
        );
      const profile = await this.auth.uploadPhoto(
        token,
        request.body,
        contentType,
      );
      if (!profile) throw invalidSession();
      return profile;
    } catch (error) {
      throw this.protectedError(error, response);
    }
  }

  @Post('me/profile/photo/google')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async googlePhoto(
    @Req() request: NodeRequest,
    @Res({ passthrough: true }) response: NodeResponse,
  ) {
    try {
      assertNoQuery(request);
      assertEmptyBody(request);
      const profile = await this.auth.useGooglePhoto(bearer(request));
      if (!profile) throw invalidSession();
      return profile;
    } catch (error) {
      throw this.protectedError(error, response);
    }
  }

  @Get('me/profile/photo')
  @Header('Cache-Control', 'no-store')
  async photo(@Req() request: NodeRequest, @Res() response: NodeResponse) {
    try {
      assertNoQuery(request);
      assertEmptyBody(request);
      const bytes = await this.auth.readPhoto(bearer(request));
      if (!bytes) throw invalidSession();
      response.setHeader('Content-Type', 'image/jpeg');
      response.setHeader('Content-Length', bytes.length);
      response.setHeader('X-Content-Type-Options', 'nosniff');
      response.end(bytes);
    } catch (error) {
      throw this.protectedError(error, response);
    }
  }

  private protectedError(error: unknown, response: NodeResponse) {
    const failure = toHttpError(error, response);
    if (failure.getStatus() === 401)
      response.setHeader('WWW-Authenticate', 'Bearer');
    return failure;
  }
}
