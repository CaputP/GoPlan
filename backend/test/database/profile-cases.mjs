import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import sharp from 'sharp';

const universityA = '00400000-0000-4000-8000-000000000001';
const universityD = '00400000-0000-4000-8000-000000000004';
const googlePicture = 'https://lh3.googleusercontent.com/a/synthetic-profile';
const required = {
  givenNames: 'Ána María',
  familyNames: 'Ñahui de la Cruz',
  universityId: universityA,
  career: 'Ingeniería sintética',
  birthDate: '2000-02-29',
};

export async function testProfileCases(
  t,
  { admin, application, request, exchange, me, logout },
) {
  const image = (background) =>
    sharp({ create: { width: 32, height: 40, channels: 3, background } })
      .withMetadata()
      .png()
      .toBuffer();
  const custom = await image('#112233');
  const google = await image('#556677');
  const auth = (token) => ({ Authorization: 'Bearer ' + token });
  const patchRaw = (token, body, headers = {}) =>
    request('/v1/me/profile', {
      method: 'PATCH',
      headers: {
        ...auth(token),
        'Content-Type': 'application/json',
        ...headers,
      },
      body,
    });
  const patch = (token, body) => patchRaw(token, JSON.stringify(body));
  const upload = (token, body = custom, type = 'image/png') =>
    request('/v1/me/profile/photo', {
      method: 'PUT',
      headers: { ...auth(token), 'Content-Type': type },
      body,
    });
  const photo = (token, query = '') =>
    request('/v1/me/profile/photo' + query, { headers: auth(token) });
  const importPhoto = (token) =>
    request('/v1/me/profile/photo/google', {
      method: 'POST',
      headers: auth(token),
    });
  const catalog = (token, query = '') =>
    request('/v1/universities' + query, { headers: auth(token) });
  const responseProfile = async (response) => {
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    return response.json();
  };
  const fail = async (response, status, code, field, fieldCode) => {
    assert.equal(response.status, status);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const { error } = await response.json();
    assert.equal(error.code, code);
    assert.match(error.requestId, /^[0-9a-f-]{36}$/);
    if (field) assert.deepEqual(error.fields, [{ field, code: fieldCode }]);
    else assert.equal(error.fields, undefined);
  };
  const profileRow = async (id) =>
    (
      await admin.query(
        'SELECT * FROM goplan_data.profiles WHERE user_id = $1',
        [id],
      )
    ).rows[0];
  const photoRow = async (id) =>
    (
      await admin.query(
        'SELECT * FROM goplan_data.profile_photos WHERE user_id = $1',
        [id],
      )
    ).rows[0];
  const activity = async (token) =>
    (
      await admin.query(
        'SELECT last_seen_at FROM goplan_data.sessions WHERE token_digest = $1',
        [createHash('sha256').update(token).digest()],
      )
    ).rows[0].last_seen_at;
  const photoBytes = async (token) => {
    const response = await photo(token);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'image/jpeg');
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    return Buffer.from(await response.arrayBuffer());
  };

  await t.test(
    'QA-M1-009 and 022 Google names prefill only missing valid fields',
    async () => {
      const absent = await exchange('profile-invalid-names', {
        name: 'Display name fixture',
        given_name: 'X'.repeat(121),
        family_name: ['Malformed fixture'],
      });
      assert.equal(absent.me.profile.givenNames, null);
      assert.equal(absent.me.profile.familyNames, null);
      assert.equal(await profileRow(absent.me.id), undefined);
      const initial = await exchange('profile-prefill-partial', {
        given_name: '  Ána María  ',
      });
      assert.equal(initial.me.profile.givenNames, 'Ána María');
      assert.equal(initial.me.profile.familyNames, null);
      assert.equal(initial.me.profileComplete, false);
      assert.equal(initial.me.capabilities.socialEligible, false);
      const stored = await profileRow(initial.me.id);
      assert.equal(stored.given_names, 'Ána María');
      assert.equal(stored.family_names, null);
      const next = await exchange('profile-prefill-partial', {
        given_name: 'Nombre distinto del proveedor',
        family_name: 'Ñahui de la Cruz',
      });
      assert.equal(next.me.id, initial.me.id);
      assert.equal(next.me.profile.givenNames, 'Ána María');
      assert.equal(next.me.profile.familyNames, 'Ñahui de la Cruz');
      assert.equal(next.me.profileComplete, false);
      assert.deepEqual(
        (await responseProfile(await me(next.accessToken))).profile,
        next.me.profile,
      );
    },
  );

  await t.test(
    'QA-M1-013 and 027 subsequent Google login preserves edited names and the rest of the profile',
    async () => {
      const initial = await exchange('profile-prefill-edited', {
        given_name: 'Nombre sintético',
        family_name: 'Apellido sintético',
      });
      assert.equal(initial.me.profile.givenNames, 'Nombre sintético');
      assert.equal(initial.me.profile.familyNames, 'Apellido sintético');
      await responseProfile(await patch(initial.accessToken, required));
      const complete = await responseProfile(await upload(initial.accessToken));
      assert.equal(complete.profileComplete, true);
      const before = await profileRow(initial.me.id);
      assert.equal((await logout(initial.accessToken)).status, 204);
      const next = await exchange('profile-prefill-edited', {
        given_name: 'Nombre actualizado en Google',
        family_name: 'Apellido actualizado en Google',
      });
      assert.equal(next.me.id, initial.me.id);
      assert.deepEqual(next.me.profile, complete.profile);
      assert.deepEqual(await profileRow(next.me.id), before);
      assert.equal(next.me.capabilities.discoverAuthorized, false);
      assert.equal(next.me.capabilities.socialEligible, false);
      assert.equal(next.me.verifications.age.effectiveStatus, 'not_started');
      assert.equal(
        next.me.verifications.university.effectiveStatus,
        'not_started',
      );
      assert.equal((await me(initial.accessToken)).status, 401);
    },
  );

  await t.test(
    'QA-M1-022 and 029 persisted partial registration, every required field and optional fields',
    async () => {
      const first = await exchange('profile-completeness');
      const token = first.accessToken;
      assert.equal(first.me.profileComplete, false);
      const partial = await responseProfile(
        await patch(token, { givenNames: required.givenNames }),
      );
      assert.equal(partial.profileComplete, false);
      assert.equal(partial.profile.givenNames, required.givenNames);
      const selected = await responseProfile(await patch(token, required));
      assert.equal(selected.profileComplete, false);
      const complete = await responseProfile(await upload(token));
      assert.equal(complete.profileComplete, true);
      assert.equal(complete.profile.universityName, 'Universidad Sintética A');
      assert.equal(complete.profile.semester, null);
      assert.equal(complete.profile.bio, null);
      assert.equal(complete.capabilities.socialEligible, false);
      assert.equal(complete.capabilities.discoverAuthorized, false);
      assert.equal(
        complete.verifications.university.effectiveStatus,
        'not_started',
      );
      assert.equal(complete.verifications.age.effectiveStatus, 'not_started');

      // A nullable field can be absent in an unfinished registration from an
      // earlier schema. Simulate that state on the isolated database, then repair
      // it via the normal PATCH operation.
      for (const [column, field] of [
        ['given_names', 'givenNames'],
        ['family_names', 'familyNames'],
        ['university_id', 'universityId'],
        ['career', 'career'],
        ['birth_date', 'birthDate'],
        ['photo_ref', 'photoRef'],
      ]) {
        await admin.query(
          `UPDATE goplan_data.profiles SET ${column} = NULL WHERE user_id = $1`,
          [first.me.id],
        );
        assert.equal(
          (await responseProfile(await me(token))).profileComplete,
          false,
        );
        assert.equal(
          (
            await responseProfile(
              await patch(token, { [field]: complete.profile[field] }),
            )
          ).profileComplete,
          true,
        );
      }
      // Google email is required by the immutable identity schema, cannot be
      // removed from a registered account and cannot be edited by this API.
      await assert.rejects(
        admin.query(
          'UPDATE goplan_data.google_identities SET login_email = NULL WHERE user_id = $1',
          [first.me.id],
        ),
        (error) => error.code === '23502',
      );
      const restored = await exchange('profile-completeness');
      assert.equal(restored.me.profileComplete, true);
      assert.deepEqual(restored.me.profile, complete.profile);
    },
  );

  await t.test(
    'QA-M1-023, 024 and 027 PATCH is strict, atomic and idempotent',
    async () => {
      const {
        accessToken: token,
        me: { id },
      } = await exchange('profile-validation');
      const valid = await responseProfile(
        await patch(token, {
          ...required,
          givenNames: '  Ána María  ',
          familyNames: 'Ñahui de la Cruz',
          semester: 7,
          bio: '  Perfil de prueba  ',
        }),
      );
      assert.equal(valid.profile.givenNames, required.givenNames);
      assert.equal(valid.profile.familyNames, required.familyNames);
      assert.equal(valid.profile.bio, 'Perfil de prueba');
      const before = await profileRow(id);
      await responseProfile(
        await patch(token, {
          ...required,
          semester: 7,
          bio: 'Perfil de prueba',
        }),
      );
      assert.deepEqual(await profileRow(id), before);
      for (const [field, value] of [
        ['givenNames', null],
        ['givenNames', ' '],
        ['givenNames', 4],
        ['familyNames', 'x'.repeat(121)],
        ['familyNames', 'A\u0000B'],
        ['career', 'x'.repeat(161)],
        ['birthDate', '2001-02-29'],
        ['birthDate', '9999-01-01'],
        ['birthDate', '0000-01-01'],
        ['birthDate', null],
        ['semester', 3.1],
        ['semester', 32768],
        ['bio', 'x'.repeat(501)],
        ['bio', false],
        ['universityId', 'undefined'],
      ]) {
        const response = await patch(token, {
          career: 'No persistir',
          [field]: value,
        });
        await fail(
          response,
          400,
          'VALIDATION_ERROR',
          field,
          field === 'birthDate' ? 'INVALID_DATE' : 'INVALID_VALUE',
        );
        assert.deepEqual(await profileRow(id), before);
      }
      for (const name of [
        'role',
        'verified',
        'status',
        'loginEmail',
        'expiresAt',
        'userId',
        'unknown',
      ]) {
        await fail(
          await patch(token, { givenNames: 'No persistir', [name]: true }),
          400,
          'VALIDATION_ERROR',
        );
      }
      for (const body of [
        '{}',
        '[]',
        '{"givenNames":"A","givenNames":"B"}',
        '{"givenNames":"A","given\\u004eames":"B"}',
        '{"__proto__":{"role":"admin"}}',
        '{"career":{"nested":"text"}}',
        '{"career":"incomplete"',
      ]) {
        await fail(await patchRaw(token, body), 400, 'VALIDATION_ERROR');
      }
      await fail(
        await patchRaw(token, '{"career":"No persistir"}', {
          'Content-Type': 'text/plain',
        }),
        415,
        'UNSUPPORTED_MEDIA_TYPE',
      );
      assert.deepEqual(await profileRow(id), before);
      const cleared = await responseProfile(
        await patch(token, { semester: null, bio: ' ' }),
      );
      assert.equal(cleared.profile.semester, null);
      assert.equal(cleared.profile.bio, null);
    },
  );

  await t.test(
    'QA-M1-026 catalogue exposes enabled universities only, stable cursor and environment isolation',
    async () => {
      const { accessToken: token, me: own } = await exchange(
        'profile-universities',
      );
      const shown = [];
      let cursor = null;
      do {
        const page = await responseProfile(
          await catalog(
            token,
            '?limit=1' + (cursor ? '&cursor=' + cursor : ''),
          ),
        );
        assert.ok(page.items.length <= 1);
        for (const row of page.items) {
          assert.deepEqual(Object.keys(row).sort(), ['id', 'name']);
          shown.push(row.id);
        }
        assert.notEqual(page.nextCursor, cursor === null ? '' : cursor);
        cursor = page.nextCursor;
      } while (cursor);
      assert.ok(shown.includes(universityA));
      assert.ok(!shown.includes(universityD));
      assert.equal(new Set(shown).size, shown.length);
      const all = await responseProfile(await catalog(token, '?limit=50'));
      assert.deepEqual(
        all.items.map((row) => row.id),
        shown,
      );
      assert.equal(all.nextCursor, null);
      for (const query of [
        '?cursor=!',
        '?cursor=bnVsbA',
        '?cursor=abc&cursor=def',
      ]) {
        await fail(await catalog(token, query), 400, 'INVALID_CURSOR');
      }
      for (const query of [
        '?limit=0',
        '?limit=51',
        '?limit=1.5',
        '?limit=1&limit=2',
        '?foo=bar',
      ]) {
        await fail(await catalog(token, query), 400, 'VALIDATION_ERROR');
      }
      for (const universityId of [randomUUID(), universityD]) {
        await fail(
          await patch(token, { universityId }),
          400,
          'VALIDATION_ERROR',
          'universityId',
          'UNIVERSITY_UNAVAILABLE',
        );
      }
      assert.equal(await profileRow(own.id), undefined);
      await responseProfile(await patch(token, { universityId: universityA }));
      const prior = process.env.NODE_ENV;
      try {
        process.env.NODE_ENV = 'production';
        const prod = await responseProfile(await catalog(token));
        assert.deepEqual(prod.items, []);
        await fail(
          await patch(token, { universityId: universityA }),
          400,
          'VALIDATION_ERROR',
          'universityId',
          'UNIVERSITY_UNAVAILABLE',
        );
        const filtered = await responseProfile(await me(token));
        assert.equal(filtered.profile.universityId, null);
        assert.equal(filtered.profile.universityName, null);
        assert.equal(filtered.profileComplete, false);
      } finally {
        process.env.NODE_ENV = prior;
      }
      assert.equal((await profileRow(own.id)).university_id, universityA);
      assert.equal(
        (await responseProfile(await me(token))).profile.universityId,
        universityA,
      );
    },
  );

  await t.test(
    'QA-M1-025 and 028 image normalization, private read, malformed, foreign and obsolete references',
    async () => {
      const { accessToken: token, me: own } =
        await exchange('profile-own-photo');
      const { accessToken: otherToken, me: other } = await exchange(
        'profile-other-photo',
      );
      await fail(await photo(token), 404, 'NOT_FOUND');
      await fail(await importPhoto(token), 404, 'NOT_FOUND');
      await fail(await photo('invalid'), 401, 'SESSION_INVALID');
      const first = await responseProfile(await upload(token));
      const firstRef = first.profile.photoRef;
      assert.match(firstRef, /^photo:[0-9a-f-]{36}$/);
      const initialBytes = await photoBytes(token);
      const metadata = await sharp(initialBytes).metadata();
      assert.equal(metadata.format, 'jpeg');
      assert.equal(metadata.exif, undefined);
      assert.equal(metadata.icc, undefined);
      const otherPhoto = await responseProfile(
        await upload(otherToken, google),
      );
      assert.notDeepEqual(await photoBytes(otherToken), initialBytes);
      await fail(
        await photo(token, '?userId=' + other.id),
        400,
        'VALIDATION_ERROR',
      );
      await fail(
        await patch(token, { photoRef: otherPhoto.profile.photoRef }),
        400,
        'VALIDATION_ERROR',
        'photoRef',
        'PHOTO_UNAVAILABLE',
      );
      for (const ref of [
        'https://example.invalid/photo',
        Buffer.from(custom).toString('base64'),
        null,
      ]) {
        await fail(
          await patch(token, { photoRef: ref }),
          400,
          'VALIDATION_ERROR',
          'photoRef',
          'PHOTO_UNAVAILABLE',
        );
      }
      const stored = await photoRow(own.id);
      const activityBefore = await activity(token);
      assert.equal(stored.source, 'custom');
      assert.deepEqual(stored.content, initialBytes);
      await fail(
        await upload(token, Buffer.from('invalid')),
        400,
        'VALIDATION_ERROR',
        'photoRef',
        'INVALID_PHOTO',
      );
      await fail(
        await upload(token, custom, 'image/jpeg'),
        400,
        'VALIDATION_ERROR',
        'photoRef',
        'INVALID_PHOTO',
      );
      await fail(
        await upload(token, custom, 'application/octet-stream'),
        415,
        'UNSUPPORTED_MEDIA_TYPE',
      );
      await fail(
        await upload(token, Buffer.alloc(3 * 1024 * 1024 + 1)),
        413,
        'PAYLOAD_TOO_LARGE',
      );
      assert.deepEqual(await photoRow(own.id), stored);
      assert.deepEqual(await activity(token), activityBefore);
      try {
        await admin.query(`
          CREATE FUNCTION goplan_data.qa_reject_photo_reference() RETURNS trigger
          LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic rollback'; END $$;
          CREATE TRIGGER qa_reject_photo_reference BEFORE UPDATE OF photo_ref
          ON goplan_data.profiles FOR EACH ROW EXECUTE FUNCTION goplan_data.qa_reject_photo_reference()
        `);
        await fail(await upload(token, google), 503, 'SERVICE_UNAVAILABLE');
        assert.deepEqual(await photoRow(own.id), stored);
        assert.equal((await profileRow(own.id)).photo_ref, firstRef);
        assert.deepEqual(await activity(token), activityBefore);
      } finally {
        await admin.query(`
          DROP TRIGGER IF EXISTS qa_reject_photo_reference ON goplan_data.profiles;
          DROP FUNCTION IF EXISTS goplan_data.qa_reject_photo_reference()
        `);
      }
      const second = await responseProfile(await upload(token, google));
      assert.ok((await activity(token)) > activityBefore);
      assert.notEqual(second.profile.photoRef, firstRef);
      await fail(
        await patch(token, { photoRef: firstRef }),
        400,
        'VALIDATION_ERROR',
        'photoRef',
        'PHOTO_UNAVAILABLE',
      );
      await responseProfile(
        await patch(token, { photoRef: second.profile.photoRef }),
      );
      const nextLogin = await exchange('profile-own-photo', {
        picture: googlePicture,
      });
      assert.equal(nextLogin.me.googlePhotoAvailable, true);
      assert.equal(nextLogin.me.profile.photoRef, second.profile.photoRef);
      assert.equal((await photoRow(own.id)).source, 'custom');
      const serialized = JSON.stringify(nextLogin.me);
      for (const privateValue of [
        googlePicture,
        'synthetic:auth:',
        'token_digest',
        other.id,
      ]) {
        assert.ok(!serialized.includes(privateValue));
      }
      await logout(token);
      await fail(await photo(token), 401, 'SESSION_INVALID');
      await admin.query(
        "UPDATE goplan_data.users SET administrative_status = 'suspended' WHERE id = $1",
        [own.id],
      );
      await fail(await me(nextLogin.accessToken), 401, 'SESSION_INVALID');
      await fail(await upload(nextLogin.accessToken), 401, 'SESSION_INVALID');
      await fail(
        await patch(nextLogin.accessToken, { career: 'No persistir' }),
        401,
        'SESSION_INVALID',
      );
      await fail(await catalog(nextLogin.accessToken), 401, 'SESSION_INVALID');
    },
  );

  await t.test(
    'QA-M1-025 Google signed photo, failure preservation, concurrent substitution and revoked session',
    async (caseTest) => {
      const { accessToken: token, me: own } = await exchange(
        'profile-google-photo',
        { picture: googlePicture },
      );
      assert.equal(own.googlePhotoAvailable, true);
      const realFetch = globalThis.fetch;
      let handlePhoto = () =>
        new Response(google, { headers: { 'Content-Type': 'image/png' } });
      caseTest.mock.method(globalThis, 'fetch', (url, options) =>
        url === googlePicture ? handlePhoto() : realFetch(url, options),
      );
      const imported = await responseProfile(await importPhoto(token));
      assert.equal((await photoRow(own.id)).source, 'google');
      const initial = await photoRow(own.id);
      const activityBefore = await activity(token);
      handlePhoto = () =>
        new Response('broken', { headers: { 'Content-Type': 'image/png' } });
      await fail(await importPhoto(token), 503, 'SERVICE_UNAVAILABLE');
      assert.deepEqual(await photoRow(own.id), initial);
      assert.deepEqual(await activity(token), activityBefore);
      const started = Promise.withResolvers();
      const gate = Promise.withResolvers();
      handlePhoto = () => {
        started.resolve();
        return gate.promise;
      };
      const importing = importPhoto(token);
      await started.promise;
      try {
        const changed = await responseProfile(await upload(token));
        assert.notEqual(changed.profile.photoRef, imported.profile.photoRef);
        gate.resolve(
          new Response(google, { headers: { 'Content-Type': 'image/png' } }),
        );
        await fail(await importing, 409, 'PROFILE_CHANGED');
        assert.equal((await photoRow(own.id)).source, 'custom');
        assert.equal(
          (await responseProfile(await me(token))).profile.photoRef,
          changed.profile.photoRef,
        );
      } finally {
        gate.resolve(new Response('', { status: 500 }));
      }
      const saving = Promise.withResolvers();
      const finish = Promise.withResolvers();
      handlePhoto = () => {
        saving.resolve();
        return finish.promise;
      };
      const revokedImport = importPhoto(token);
      await saving.promise;
      const before = await photoRow(own.id);
      try {
        assert.equal((await logout(token)).status, 204);
        finish.resolve(
          new Response(google, { headers: { 'Content-Type': 'image/png' } }),
        );
        await fail(await revokedImport, 401, 'SESSION_INVALID');
        assert.deepEqual(await photoRow(own.id), before);
      } finally {
        finish.resolve(new Response('', { status: 500 }));
      }
    },
  );

  await t.test(
    'QA-M1-070 incompatible profile photo schema fails closed with unchanged liveness/readiness',
    async () => {
      const { accessToken: token } = await exchange('profile-schema');
      const {
        rows: [privileges],
      } = await admin.query(`
        SELECT has_table_privilege('goplan_app', 'goplan_data.profile_photos', 'DELETE') AS "canDelete",
               has_table_privilege('goplan_app', 'goplan_data.profile_photos', 'TRUNCATE') AS "canTruncate",
               has_column_privilege('goplan_app', 'goplan_data.profile_photos', 'user_id', 'UPDATE') AS "canChangeOwner",
               has_table_privilege('goplan_app', 'goplan_data.universities', 'INSERT') AS "canWriteCatalog"
      `);
      assert.deepEqual(privileges, {
        canDelete: false,
        canTruncate: false,
        canChangeOwner: false,
        canWriteCatalog: false,
      });
      try {
        await admin.query(
          'ALTER TABLE goplan_data.profile_photos DROP CONSTRAINT profile_photos_content_check',
        );
        await fail(
          await patch(token, { career: 'No persistir' }),
          503,
          'SERVICE_UNAVAILABLE',
        );
        await fail(await upload(token), 503, 'SERVICE_UNAVAILABLE');
        const base = await application.getUrl();
        assert.equal((await fetch(base + '/health')).status, 200);
        assert.equal((await fetch(base + '/ready')).status, 200);
      } finally {
        await admin.query(
          'ALTER TABLE goplan_data.profile_photos ADD CONSTRAINT profile_photos_content_check CHECK (octet_length(content) >= 1 AND octet_length(content) <= 1048576)',
        );
      }
      assert.equal((await me(token)).status, 200);
    },
  );
}
