import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:goplan/app/goplan_app.dart';
import 'package:goplan/core/config/app_config.dart';
import 'package:goplan/core/network/api_client.dart';
import 'package:goplan/core/network/network_providers.dart';
import 'package:goplan/features/auth/auth_api.dart';
import 'package:goplan/features/auth/auth_controller.dart';
import 'package:goplan/features/verification/verification_api.dart';

import 'profile_preview.dart';

// Test-only composition. The normal application does not import this file.
const syntheticEmail = 'alex@students.universidad-a.example';
const testOnlyOtp = '123456';
const _verificationId = 'c0000000-0000-4000-8000-000000000001';
const verificationPreviewUser = AuthUser(
  id: 'a0000000-0000-4000-8000-000000000001',
  loginEmail: 'alex@ejemplo.test',
  givenNames: 'Alex',
  familyNames: 'Ejemplo',
  birthDate: '2004-05-20',
  career: 'Ingeniería de Sistemas',
  photoRef: 'photo:e0000000-0000-4000-8000-000000000001',
  universityId: 'b0000000-0000-4000-8000-000000000001',
  universityName: 'Universidad Sintética A',
  profileComplete: true,
);

class VerificationPreviewApi extends PreviewApi implements VerificationApi {
  VerificationPreviewApi({
    VerificationSummary? university,
    DateTime? now,
    bool liveClock = false,
  }) : university =
           university ?? const VerificationSummary(status: 'not_started'),
       _serverTime = now ?? DateTime.utc(2026, 12, 18, 15),
       _elapsed = liveClock ? (Stopwatch()..start()) : null,
       super(user: verificationPreviewUser);

  VerificationSummary university;
  DateTime _serverTime;
  final Stopwatch? _elapsed;
  DateTime get serverTime =>
      _serverTime.add(_elapsed?.elapsed ?? Duration.zero);
  set serverTime(DateTime value) {
    _serverTime = value;
    _elapsed?.reset();
  }

  ApiException? readFailure;
  ApiException? issueFailure;
  ApiException? confirmFailure;
  ApiException? manualFailure;
  ApiException? cancelFailure;
  bool issueCommitsBeforeFailure = false;
  bool cancelCommitsBeforeFailure = false;
  bool manualOnConfirm = false;
  int reads = 0;
  int issues = 0;
  int confirmations = 0;
  int manualRequests = 0;
  final cancellations = <String>[];
  final expectedIds = <String?>[];
  String? lastEmail;

  OwnVerifications get summary => OwnVerifications(
    university: university,
    age: const VerificationSummary(status: 'not_started'),
    serverTime: serverTime,
  );

  @override
  Future<AuthUser> me(String token) async =>
      (await super.me(token)).withVerificationStatuses(summary);

  @override
  Future<OwnVerifications> ownVerifications(String token) async {
    await super.me(token);
    reads++;
    if (readFailure != null) throw readFailure!;
    return summary;
  }

  @override
  Future<UniversityChallengeReceipt> issueUniversityCode(
    String token,
    String institutionalEmail, {
    required String? expectedVerificationId,
  }) async {
    await super.me(token);
    issues++;
    expectedIds.add(expectedVerificationId);
    final pending = university.pending;
    if (expectedVerificationId != pending?.id) {
      throw const ApiException(
        ApiFailure.http,
        statusCode: 409,
        code: 'INVALID_TRANSITION',
      );
    }
    // Synthetic mailboxes ignore case, but dots and plus tags are significant.
    if (pending != null &&
        (pending.method != 'institutional_email' ||
            lastEmail?.toLowerCase() != institutionalEmail.toLowerCase())) {
      throw const ApiException(
        ApiFailure.http,
        statusCode: 409,
        code: 'VERIFICATION_PENDING',
      );
    }
    if (issueFailure != null && !issueCommitsBeforeFailure) throw issueFailure!;
    lastEmail = institutionalEmail;
    final serial = issues.toString().padLeft(12, '0');
    final verificationId =
        expectedVerificationId ?? 'b0000000-0000-4000-8000-$serial';
    final challengeId = 'd0000000-0000-4000-8000-$serial';
    final availableAt = serverTime.add(const Duration(seconds: 60));
    university = VerificationSummary(
      status: university.approval != null ? 'approved' : 'pending',
      approval: university.approval,
      renewalAvailableAt: university.renewalAvailableAt,
      issueAvailableAt: availableAt,
      pending: VerificationPending(
        id: verificationId,
        method: 'institutional_email',
        requestedAt: university.pending?.requestedAt ?? serverTime,
      ),
      challenge: UniversityActiveChallenge(
        id: challengeId,
        expiresAt: serverTime.add(const Duration(minutes: 10)),
        resendAvailableAt: availableAt,
        deliveryStatus: issueCommitsBeforeFailure ? 'uncertain' : 'accepted',
      ),
    );
    if (issueFailure != null) throw issueFailure!;
    return UniversityChallengeReceipt(
      verificationId: verificationId,
      challengeId: challengeId,
      expiresAt: university.challenge!.expiresAt,
      resendAfterSeconds: 60,
      serverTime: serverTime,
    );
  }

  @override
  Future<void> cancelUniversityRequest(
    String token,
    String verificationId,
  ) async {
    await super.me(token);
    cancellations.add(verificationId);
    if (cancelFailure != null && !cancelCommitsBeforeFailure) {
      throw cancelFailure!;
    }
    if (university.pending?.id != verificationId ||
        university.pending?.method != 'institutional_email') {
      throw const ApiException(
        ApiFailure.http,
        statusCode: 409,
        code: 'INVALID_TRANSITION',
      );
    }
    university = VerificationSummary(
      status: university.approval == null ? 'not_started' : 'approved',
      approval: university.approval,
      renewalAvailableAt: university.renewalAvailableAt,
      issueAvailableAt: university.issueAvailableAt,
    );
    if (cancelFailure != null) throw cancelFailure!;
  }

  @override
  Future<void> confirmUniversityCode(
    String token,
    String challengeId,
    String code,
  ) async {
    await super.me(token);
    confirmations++;
    if (confirmFailure != null) throw confirmFailure!;
    if (challengeId != university.challenge?.id) {
      throw const ApiException(
        ApiFailure.http,
        statusCode: 409,
        code: 'CHALLENGE_UNAVAILABLE',
      );
    }
    if (code != testOnlyOtp) {
      throw const ApiException(
        ApiFailure.http,
        statusCode: 400,
        code: 'INVALID_CODE',
      );
    }
    if (manualOnConfirm) {
      await requestUniversityReview(token);
      return;
    }
    final expiry = DateTime.utc(
      serverTime.year,
      serverTime.month + 6,
      serverTime.day,
      serverTime.hour,
    );
    university = VerificationSummary(
      status: 'approved',
      approval: VerificationApproval(
        id: university.pending!.id,
        method: 'institutional_email',
        decidedAt: serverTime,
        expiresAt: expiry,
      ),
      renewalAvailableAt: expiry.subtract(const Duration(days: 30)),
    );
  }

  @override
  Future<void> requestUniversityReview(String token) async {
    await super.me(token);
    manualRequests++;
    if (manualFailure != null) throw manualFailure!;
    university = VerificationSummary(
      status: university.approval != null ? 'approved' : 'pending',
      approval: university.approval,
      renewalAvailableAt: university.renewalAvailableAt,
      pending: VerificationPending(
        id: _verificationId,
        method: 'manual',
        requestedAt: serverTime,
      ),
    );
  }
}

Widget verificationPreview(
  VerificationPreviewApi api,
  PreviewStorage storage, {
  String environment = 'test',
}) => ProviderScope(
  overrides: [
    appConfigProvider.overrideWithValue(
      AppConfig.parse(appEnv: environment, apiBaseUrl: previewBackend),
    ),
    authApiProvider.overrideWithValue(api),
    profileApiProvider.overrideWithValue(api),
    sessionStorageProvider.overrideWithValue(storage),
    verificationApiProvider.overrideWithValue(api),
  ],
  child: const GoPlanApp(),
);

Future<void> main() async {
  final now = DateTime.utc(2026, 12, 18, 15);
  const scenario = String.fromEnvironment('GP_VERIFICATION_PREVIEW');
  final expiry = scenario == 'expired'
      ? now.subtract(const Duration(days: 1))
      : now.add(const Duration(days: 20));
  final seeded = switch (scenario) {
    'renewal' => VerificationSummary(
      status: 'approved',
      approval: VerificationApproval(
        id: _verificationId,
        method: 'institutional_email',
        decidedAt: DateTime.utc(2026, 7, 7, 15),
        expiresAt: expiry,
      ),
      renewalAvailableAt: expiry.subtract(const Duration(days: 30)),
    ),
    'expired' => const VerificationSummary(status: 'expired'),
    _ => const VerificationSummary(status: 'not_started'),
  };
  final api = VerificationPreviewApi(
    university: seeded,
    now: now,
    liveClock: true,
  );
  if (scenario == 'pending') {
    await api.issueUniversityCode(
      previewToken,
      syntheticEmail,
      expectedVerificationId: null,
    );
  }
  runApp(verificationPreview(api, PreviewStorage()));
}
