import '../../core/network/api_client.dart';

final verificationIdPattern = RegExp(
  r'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$',
);

const _statuses = {
  'not_started',
  'pending',
  'approved',
  'rejected',
  'expired',
  'revoked',
};
const _methods = {'institutional_email', 'manual', 'google_workspace'};

Never _invalid() => throw const ApiException(ApiFailure.invalidResponse);

DateTime _utc(Object? value) {
  final date = value is String ? DateTime.tryParse(value) : null;
  if (date == null || !date.isUtc) return _invalid();
  return date;
}

String _id(String value) =>
    verificationIdPattern.hasMatch(value) ? value : _invalid();

class VerificationApproval {
  const VerificationApproval({
    required this.id,
    required this.method,
    required this.decidedAt,
    required this.expiresAt,
  });

  factory VerificationApproval.fromJson(Object? json) {
    if (json
        case {
          'id': final String id,
          'method': final String method,
          'decidedAt': final String decidedAt,
          'expiresAt': final String? expiresAt,
        }
        when _methods.contains(method)) {
      return VerificationApproval(
        id: _id(id),
        method: method,
        decidedAt: _utc(decidedAt),
        expiresAt: expiresAt == null ? null : _utc(expiresAt),
      );
    }
    return _invalid();
  }

  final String id;
  final String method;
  final DateTime decidedAt;
  final DateTime? expiresAt;
}

class VerificationPending {
  const VerificationPending({
    required this.id,
    required this.method,
    required this.requestedAt,
  });

  factory VerificationPending.fromJson(Object? json) {
    if (json
        case {
          'id': final String id,
          'method': final String method,
          'requestedAt': final String requestedAt,
        }
        when _methods.contains(method)) {
      return VerificationPending(
        id: _id(id),
        method: method,
        requestedAt: _utc(requestedAt),
      );
    }
    return _invalid();
  }

  final String id;
  final String method;
  final DateTime requestedAt;
}

class VerificationRejection {
  const VerificationRejection({required this.reasonCode});

  factory VerificationRejection.fromJson(Object? json) {
    if (json case {'reasonCode': final String reasonCode}
        when RegExp(r'^[A-Z][A-Z_0-9]{1,63}$').hasMatch(reasonCode)) {
      return VerificationRejection(reasonCode: reasonCode);
    }
    return _invalid();
  }

  final String reasonCode;
}

class UniversityActiveChallenge {
  const UniversityActiveChallenge({
    required this.id,
    required this.expiresAt,
    required this.resendAvailableAt,
    required this.deliveryStatus,
  });

  factory UniversityActiveChallenge.fromJson(Object? json) {
    if (json
        case {
          'challengeId': final String id,
          'expiresAt': final String expiresAt,
          'resendAvailableAt': final String resendAvailableAt,
          'deliveryStatus': final String deliveryStatus,
        }
        when {
          'dispatching',
          'accepted',
          'uncertain',
        }.contains(deliveryStatus)) {
      return UniversityActiveChallenge(
        id: _id(id),
        expiresAt: _utc(expiresAt),
        resendAvailableAt: _utc(resendAvailableAt),
        deliveryStatus: deliveryStatus,
      );
    }
    return _invalid();
  }

  final String id;
  final DateTime expiresAt;
  final DateTime resendAvailableAt;
  final String deliveryStatus;
}

class VerificationSummary {
  const VerificationSummary({
    required this.status,
    this.approval,
    this.pending,
    this.rejection,
    this.challenge,
    this.issueAvailableAt,
    this.renewalAvailableAt,
  });

  factory VerificationSummary.fromJson(
    Object? json, {
    bool university = false,
  }) {
    if (json
        case {
          'effectiveStatus': final String status,
          'activeApproval': final Object? approval,
          'pendingRequest': final Object? pending,
          'lastRejection': final Object? rejection,
        }
        when _statuses.contains(status)) {
      final parsedApproval = approval == null
          ? null
          : VerificationApproval.fromJson(approval);
      UniversityActiveChallenge? challenge;
      DateTime? issueAt;
      DateTime? renewalAt;
      if (university) {
        if (json case {
          'activeChallenge': final Object? active,
          'issueAvailableAt': final String? issue,
          'renewalAvailableAt': final String? renewal,
        }) {
          challenge = active == null
              ? null
              : UniversityActiveChallenge.fromJson(active);
          issueAt = issue == null ? null : _utc(issue);
          renewalAt = renewal == null ? null : _utc(renewal);
        } else {
          return _invalid();
        }
        if (status == 'approved' && parsedApproval?.expiresAt == null) {
          return _invalid();
        }
      }
      return VerificationSummary(
        status: status,
        approval: parsedApproval,
        pending: pending == null ? null : VerificationPending.fromJson(pending),
        rejection: rejection == null
            ? null
            : VerificationRejection.fromJson(rejection),
        challenge: challenge,
        issueAvailableAt: issueAt,
        renewalAvailableAt: renewalAt,
      );
    }
    return _invalid();
  }

  final String status;
  final VerificationApproval? approval;
  final VerificationPending? pending;
  final VerificationRejection? rejection;
  final UniversityActiveChallenge? challenge;
  final DateTime? issueAvailableAt;
  final DateTime? renewalAvailableAt;
}

class OwnVerifications {
  const OwnVerifications({
    required this.university,
    required this.age,
    required this.serverTime,
  });

  factory OwnVerifications.fromJson(Object? json) {
    if (json case {
      'university': final Object? university,
      'age': final Object? age,
      'serverTime': final String serverTime,
    }) {
      return OwnVerifications(
        university: VerificationSummary.fromJson(university, university: true),
        age: VerificationSummary.fromJson(age),
        serverTime: _utc(serverTime),
      );
    }
    return _invalid();
  }

  final VerificationSummary university;
  final VerificationSummary age;
  final DateTime serverTime;
}

class UniversityChallengeReceipt {
  const UniversityChallengeReceipt({
    required this.verificationId,
    required this.challengeId,
    required this.expiresAt,
    required this.resendAfterSeconds,
    required this.serverTime,
  });

  factory UniversityChallengeReceipt.fromJson(Object? json) {
    if (json
        case {
          'verificationId': final String verificationId,
          'challengeId': final String challengeId,
          'expiresAt': final String expiresAt,
          'resendAfterSeconds': final int seconds,
          'serverTime': final String serverTime,
        }
        when seconds >= 0 && seconds <= 600) {
      return UniversityChallengeReceipt(
        verificationId: _id(verificationId),
        challengeId: _id(challengeId),
        expiresAt: _utc(expiresAt),
        resendAfterSeconds: seconds,
        serverTime: _utc(serverTime),
      );
    }
    return _invalid();
  }

  final String verificationId;
  final String challengeId;
  final DateTime expiresAt;
  final int resendAfterSeconds;
  final DateTime serverTime;
}

abstract interface class VerificationApi {
  Future<OwnVerifications> ownVerifications(String token);
  Future<UniversityChallengeReceipt> issueUniversityCode(
    String token,
    String institutionalEmail, {
    required String? expectedVerificationId,
  });
  Future<void> confirmUniversityCode(
    String token,
    String challengeId,
    String code,
  );
  Future<void> requestUniversityReview(String token);
  Future<void> cancelUniversityRequest(String token, String verificationId);
}
