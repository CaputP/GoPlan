import { syntheticVerificationAllowed } from './verification-config';

export const UNIVERSITY_MAILER = Symbol('UNIVERSITY_MAILER');

export interface UniversityMailMessage {
  institutionalEmail: string;
  code: string;
  challengeId: string;
  expiresAt: Date;
}

export type UniversityDeliveryResult = 'accepted' | 'failed' | 'uncertain';

export interface UniversityMailer {
  send(message: UniversityMailMessage): Promise<UniversityDeliveryResult>;
}

// There is no real transport, outbox, or logging in this increment. Production
// cannot dispatch even to a synthetic recipient. Tests may override the port.
export function createUniversityMailer(
  env: NodeJS.ProcessEnv,
): UniversityMailer {
  const enabled = syntheticVerificationAllowed(env);
  return {
    async send(message) {
      return enabled &&
        message.institutionalEmail.toLowerCase().endsWith('.example')
        ? 'accepted'
        : 'failed';
    },
  };
}

export async function dispatchUniversityCode(
  mailer: UniversityMailer,
  message: UniversityMailMessage,
): Promise<UniversityDeliveryResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve()
        .then(() => mailer.send(message))
        .then(
          (result): UniversityDeliveryResult =>
            result === 'accepted' || result === 'failed' ? result : 'uncertain',
          (): UniversityDeliveryResult => 'uncertain',
        ),
      new Promise<UniversityDeliveryResult>((resolve) => {
        timer = setTimeout(() => resolve('uncertain'), 3000);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
