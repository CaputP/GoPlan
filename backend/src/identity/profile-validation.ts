export type ProfileChanges = {
  givenNames?: string | null;
  familyNames?: string | null;
  photoRef?: string | null;
  universityId?: string | null;
  career?: string | null;
  birthDate?: string | null;
  semester?: number | null;
  bio?: string | null;
};

export const profileColumns = {
  givenNames: 'given_names',
  familyNames: 'family_names',
  photoRef: 'photo_ref',
  universityId: 'university_id',
  career: 'career',
  birthDate: 'birth_date',
  semester: 'semester',
  bio: 'bio',
} satisfies Record<keyof ProfileChanges, string>;

export class ProfileValidationError extends Error {
  constructor(
    readonly field?: keyof ProfileChanges,
    readonly fieldCode = 'INVALID_VALUE',
  ) {
    super('Campos de perfil inválidos.');
  }
}

export class ProfilePhotoNotFound extends Error {}
export class ProfilePhotoConflict extends Error {}
export class InvalidUniversityCursor extends Error {}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && uuidPattern.test(value);
}

const profileNameLimit = 120;

function normalizedText(value: unknown, limit: number): string | undefined {
  if (typeof value !== 'string' || /[\p{Cc}\p{Cs}]/u.test(value))
    return undefined;
  const text = value.trim();
  return text && [...text].length <= limit ? text : undefined;
}

export function validGoogleProfileName(value: unknown): string | undefined {
  return normalizedText(value, profileNameLimit);
}

function textField(
  value: unknown,
  limit: number,
  field: keyof ProfileChanges,
): string {
  const text = normalizedText(value, limit);
  if (text === undefined) throw new ProfileValidationError(field);
  return text;
}

const limaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Lima',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function validBirthDate(
  value: unknown,
  now = new Date(),
): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !value.startsWith('0000') &&
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    value <= limaDate.format(now)
  );
}

type CompleteProfileFields = {
  givenNames: string | null;
  familyNames: string | null;
  loginEmail: string | null;
  photoRef: string | null;
  universityId: string | null;
  universityEnabled: boolean;
  career: string | null;
  birthDate: string | null;
};

export function isProfileComplete(
  profile: CompleteProfileFields,
  now = new Date(),
): boolean {
  return (
    profile.universityEnabled &&
    validBirthDate(profile.birthDate, now) &&
    [
      profile.givenNames,
      profile.familyNames,
      profile.loginEmail,
      profile.photoRef,
      profile.universityId,
      profile.career,
    ].every((field) => Boolean(field?.trim()))
  );
}

export function parseProfileChanges(body: unknown): ProfileChanges {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw new ProfileValidationError();
  const entries = Object.entries(body);
  if (!entries.length) throw new ProfileValidationError();
  const changes: ProfileChanges = {};
  for (const [key, value] of entries) {
    switch (key) {
      case 'givenNames':
      case 'familyNames':
        changes[key] = textField(value, profileNameLimit, key);
        break;
      case 'career':
        changes.career = textField(value, 160, key);
        break;
      case 'birthDate':
        if (!validBirthDate(value))
          throw new ProfileValidationError(key, 'INVALID_DATE');
        changes.birthDate = value;
        break;
      case 'universityId':
        if (!isUuid(value)) throw new ProfileValidationError(key);
        changes.universityId = value.toLowerCase();
        break;
      case 'photoRef':
        if (
          typeof value !== 'string' ||
          !value.startsWith('photo:') ||
          !isUuid(value.slice(6)) ||
          value !== value.toLowerCase()
        )
          throw new ProfileValidationError(key, 'PHOTO_UNAVAILABLE');
        changes.photoRef = value;
        break;
      case 'semester':
        if (
          value !== null &&
          (typeof value !== 'number' ||
            !Number.isInteger(value) ||
            value < 1 ||
            value > 32767)
        )
          throw new ProfileValidationError(key);
        changes.semester = value;
        break;
      case 'bio':
        if (value === null) {
          changes.bio = null;
          break;
        }
        if (
          typeof value !== 'string' ||
          /[\p{Cc}\p{Cs}]/u.test(value.replace(/[\n\t]/g, ''))
        )
          throw new ProfileValidationError(key);
        if ([...value.trim()].length > 500)
          throw new ProfileValidationError(key);
        changes.bio = value.trim() || null;
        break;
      default:
        throw new ProfileValidationError();
    }
  }
  return changes;
}

export interface UniversityPage {
  limit: number;
  after: [string, string] | null;
}

export function parseUniversityPage(
  query: Record<string, unknown>,
): UniversityPage {
  if (Object.keys(query).some((key) => key !== 'limit' && key !== 'cursor'))
    throw new ProfileValidationError();
  const { limit = '20', cursor } = query;
  if (
    typeof limit !== 'string' ||
    !/^[1-9]\d?$/.test(limit) ||
    Number(limit) > 50
  )
    throw new ProfileValidationError();
  if (cursor === undefined) return { limit: Number(limit), after: null };
  if (
    typeof cursor !== 'string' ||
    cursor.length > 2048 ||
    !/^[A-Za-z0-9_-]+$/.test(cursor)
  )
    throw new InvalidUniversityCursor();
  try {
    const decoded = Buffer.from(cursor, 'base64url');
    if (decoded.toString('base64url') !== cursor)
      throw new InvalidUniversityCursor();
    const pair: unknown = JSON.parse(decoded.toString('utf8'));
    if (
      !Array.isArray(pair) ||
      pair.length !== 2 ||
      typeof pair[0] !== 'string' ||
      !pair[0] ||
      [...pair[0]].length > 200 ||
      /[\p{Cc}\p{Cs}]/u.test(pair[0]) ||
      !isUuid(pair[1]) ||
      pair[1] !== pair[1].toLowerCase() ||
      Buffer.from(JSON.stringify(pair)).toString('base64url') !== cursor
    )
      throw new InvalidUniversityCursor();
    return { limit: Number(limit), after: [pair[0], pair[1]] };
  } catch {
    throw new InvalidUniversityCursor();
  }
}
