import 'dart:async';
import 'dart:math' show max;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/config/app_config.dart';
import '../../core/network/api_client.dart';
import '../../core/network/network_providers.dart';
import '../auth/auth_controller.dart';
import '../profile/profile_widgets.dart';
import 'verification_api.dart';

class VerificationScreen extends ConsumerStatefulWidget {
  const VerificationScreen({super.key});

  @override
  ConsumerState<VerificationScreen> createState() => _VerificationScreenState();
}

class _VerificationScreenState extends ConsumerState<VerificationScreen> {
  int _sessionCheck = 0;

  @override
  Widget build(BuildContext context) {
    // A fast /me can finish before the loading frame. Always fetch a fresh
    // verification summary after revalidation, even for the same account.
    ref.listen(authProvider.select((auth) => auth.phase), (_, phase) {
      if (phase == AuthPhase.checking) _sessionCheck++;
    });
    final user = ref.watch(authProvider).user;
    if (user == null || !user.profileComplete) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    return _VerificationContent(
      key: ValueKey((user.id, _sessionCheck)),
      userId: user.id,
      universityName: user.universityName ?? 'Tu universidad',
    );
  }
}

class _VerificationContent extends ConsumerStatefulWidget {
  const _VerificationContent({
    required this.userId,
    required this.universityName,
    super.key,
  });

  final String userId;
  final String universityName;

  @override
  ConsumerState<_VerificationContent> createState() =>
      _VerificationContentState();
}

enum _Operation { issue, confirm, manual, cancel }

// Keep only the per-operation waits when navigating back to the profile.
final _cooldownsProvider = NotifierProvider<_Cooldowns, Map<_Operation, int>>(
  _Cooldowns.new,
);

class _Cooldowns extends Notifier<Map<_Operation, int>> {
  final _timers = <_Operation, Timer>{};

  @override
  Map<_Operation, int> build() {
    var owner = ref.read(authProvider).user?.id;
    ref.listen(authProvider, (_, auth) {
      // Checking /me temporarily hides the user, even on a successful resume.
      if (auth.phase == AuthPhase.checking ||
          auth.phase == AuthPhase.restoreUnavailable) {
        return;
      }
      if (auth.phase == AuthPhase.signedOut || auth.user?.id != owner) {
        owner = auth.user?.id;
        _clearTimers();
        state = const {};
      }
    });
    ref.onDispose(_clearTimers);
    return const {};
  }

  void _clearTimers() {
    for (final timer in _timers.values) {
      timer.cancel();
    }
    _timers.clear();
  }

  void limit(_Operation operation, Duration retryAfter) {
    final seconds = retryAfter.inSeconds;
    if (seconds <= (state[operation] ?? 0)) return;
    _timers[operation]?.cancel();
    state = {...state, operation: seconds};
    _timers[operation] = Timer.periodic(const Duration(seconds: 1), (timer) {
      final remaining = seconds - timer.tick;
      if (remaining <= 0) {
        timer.cancel();
        _timers.remove(operation);
      }
      state = {...state, operation: max(0, remaining)};
    });
  }
}

class _VerificationContentState extends ConsumerState<_VerificationContent> {
  final _email = TextEditingController();
  final _code = TextEditingController();
  final _clock = Stopwatch()..start();
  OwnVerifications? _state;
  Duration _receivedAt = Duration.zero;
  Timer? _ticker;
  bool _busy = false;
  bool _needsRefresh = true;
  bool _chooseMethod = false;
  bool _emailRequestEnded = false;
  String? _notice;
  String? _emailError;
  String? _codeError;

  VerificationApi get _api => ref.read(verificationApiProvider);
  AuthController get _auth => ref.read(authProvider.notifier);

  DateTime get _serverNow =>
      _state!.serverTime.add(_clock.elapsed - _receivedAt);

  bool get _enabledForQa =>
      ref.read(appConfigProvider).environment != AppEnvironment.production;
  bool get _canAct => _enabledForQa && !_busy && !_needsRefresh;

  @override
  void initState() {
    super.initState();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted && _state != null) setState(() {});
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(_refresh());
    });
  }

  @override
  void dispose() {
    _ticker?.cancel();
    _clock.stop();
    _email.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final data = await _auth.withProfileSession(
      widget.userId,
      _api.ownVerifications,
    );
    if (!mounted) return;
    setState(() {
      final previous = _state?.university;
      final current = data.university;
      _state = data;
      _receivedAt = _clock.elapsed;
      _needsRefresh = false;
      if (previous?.challenge?.id != current.challenge?.id) {
        _code.clear();
      }
      // The same active approval can coexist with an unfinished renewal.
      final newApproval =
          current.approval != null &&
          current.approval?.id != previous?.approval?.id;
      // Reconcile even after a lost cancellation response. A different
      // pending request must never inherit the fields of the previous one.
      if (previous?.pending?.method == 'institutional_email' &&
          (current.pending?.id != previous?.pending?.id ||
              current.pending?.method != 'institutional_email')) {
        _email.clear();
        _code.clear();
        _emailError = null;
        _codeError = null;
        if (current.pending == null && !newApproval) {
          _notice = null;
          _emailRequestEnded = true;
          _chooseMethod = true;
        }
      }
      if (current.pending != null || newApproval) {
        _emailRequestEnded = false;
        _chooseMethod = false;
      }
    });
  }

  Future<void> _refresh() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _notice = null;
    });
    try {
      await _load();
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _needsRefresh = true;
        _notice = _errorText(error);
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _mutate(
    _Operation operation,
    Future<void> Function(String token) request,
  ) async {
    if (!_canAct || (ref.read(_cooldownsProvider)[operation] ?? 0) > 0) return;
    setState(() {
      _busy = true;
      _notice = null;
      _emailRequestEnded = false;
      _emailError = null;
      _codeError = null;
    });
    try {
      await _auth.withProfileSession(widget.userId, request);
    } on ApiException catch (error) {
      if (!mounted) return;
      final retryAfter = error.retryAfter;
      if (retryAfter != null) {
        ref.read(_cooldownsProvider.notifier).limit(operation, retryAfter);
        return;
      }
      setState(() {
        if (operation == _Operation.confirm && error.code == 'INVALID_CODE') {
          _codeError = 'Código incorrecto. Revisa el código recibido.';
        } else if (error.code == 'DOMAIN_NOT_ELIGIBLE') {
          _emailError = 'Este dominio no está habilitado para tu universidad.';
        } else {
          _notice = _errorText(error);
        }
      });
    } finally {
      if (mounted) {
        if (operation == _Operation.confirm) _code.clear();
        // A response can be lost after a write committed. Reconcile with GET
        // before accepting any further mutation. No POST is retried here.
        try {
          await _load();
        } on ApiException {
          if (mounted) {
            setState(() {
              _needsRefresh = true;
              _notice = 'Todavía no podemos confirmar el resultado. Consulta el estado antes de volver a intentar.';
            });
          }
        } finally {
          if (mounted) setState(() => _busy = false);
        }
      }
    }
  }

  String _errorText(ApiException error) => switch (error.code) {
    'VERIFICATION_PENDING' => 'Ya hay una solicitud en curso.',
    'CHALLENGE_UNAVAILABLE' => 'El código dejó de estar disponible.',
    'INVALID_TRANSITION' => 'La operación aún no está disponible.',
    'PROFILE_CHANGED' => 'El perfil cambió. Consulta el estado actualizado.',
    'PROFILE_INCOMPLETE' =>
      'Completa tu perfil antes de solicitar verificación.',
    'UNIVERSITY_PROOF_REQUIRES_REVIEW' =>
      'Se necesita una revisión manual para confirmar la universidad.',
    'RATE_LIMITED' =>
      'Demasiados intentos. Espera antes de intentarlo de nuevo.',
    'DOMAIN_NOT_ELIGIBLE' =>
      'El dominio del correo no permite verificar esta universidad.',
    _ when error.statusCode == 429 =>
      'Demasiados intentos. Espera antes de intentarlo de nuevo.',
    _ when error.statusCode == 403 => 'Esta operación no está disponible.',
    _ when error.statusCode == 503 => 'El servicio no pudo confirmar el resultado. Consulta el estado de tu solicitud.',
    _ when error.failure == ApiFailure.http && error.statusCode == 400 =>
      'Revisa los datos ingresados.',
    _ => 'No se pudo confirmar la operación. Consulta el estado antes de reintentar.',
  };

  Future<void> _issue(String? expectedVerificationId) async {
    final email = _email.text.trim();
    if (email.length > 254 ||
        !RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(email)) {
      setState(() => _emailError = 'Ingresa un correo institucional válido.');
      return;
    }
    if (!email.split('@').last.toLowerCase().endsWith('.example')) {
      setState(
        () => _emailError =
            'Utiliza un correo sintético de prueba con dominio .example.',
      );
      return;
    }
    await _mutate(_Operation.issue, (token) async {
      await _api.issueUniversityCode(
        token,
        email,
        expectedVerificationId: expectedVerificationId,
      );
    });
  }

  Future<void> _cancel(String verificationId) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        scrollable: true,
        title: const Text('¿Cancelar solicitud de correo?'),
        content: const Text(
          'Todos los códigos de esta solicitud dejarán de funcionar. '
          'Podrás corregir el correo o solicitar una revisión manual. '
          'Se mantienen los tiempos de espera.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Volver'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Confirmar cancelación'),
          ),
        ],
      ),
    );
    if (!mounted || confirmed != true) return;
    final pending = _state?.university.pending;
    if (pending?.id != verificationId ||
        pending?.method != 'institutional_email') {
      return;
    }
    await _mutate(
      _Operation.cancel,
      (token) => _api.cancelUniversityRequest(token, verificationId),
    );
  }

  Future<void> _confirm(UniversityActiveChallenge challenge) async {
    if (challenge.deliveryStatus == 'dispatching' ||
        _secondsUntil(challenge.expiresAt) == 0) {
      return;
    }
    final code = _code.text;
    if (!RegExp(r'^\d{6}$').hasMatch(code)) {
      setState(() => _codeError = 'Ingresa los seis dígitos.');
      return;
    }
    await _mutate(
      _Operation.confirm,
      (token) => _api.confirmUniversityCode(token, challenge.id, code),
    );
  }

  Future<void> _manual() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Solicitar revisión manual'),
        content: const Text(
          'Solicita una revisión de tu condición de estudiante activo. '
          'Tu solicitud permanecerá pendiente. No debes adjuntar documentos.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Volver'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Confirmar solicitud'),
          ),
        ],
      ),
    );
    if (confirmed == true && mounted) {
      await _mutate(_Operation.manual, _api.requestUniversityReview);
    }
  }

  int _secondsUntil(DateTime instant) {
    final milliseconds = instant.difference(_serverNow).inMilliseconds;
    return milliseconds <= 0 ? 0 : (milliseconds / 1000).ceil();
  }

  String _limaDate(DateTime instant) {
    final lima = instant.toUtc().subtract(const Duration(hours: 5));
    const months = [
      'ene.',
      'feb.',
      'mar.',
      'abr.',
      'may.',
      'jun.',
      'jul.',
      'ago.',
      'sep.',
      'oct.',
      'nov.',
      'dic.',
    ];
    return '${lima.day} ${months[lima.month - 1]} ${lima.year}';
  }

  String _statusText(String status) => switch (status) {
    'approved' => 'Aprobada',
    'pending' => 'En revisión',
    'rejected' => 'Rechazada',
    'expired' => 'Vencida',
    'revoked' => 'Revocada',
    _ => 'Sin iniciar',
  };

  Widget _statusChip(String status, {String? label}) {
    final color = switch (status) {
      'approved' => const Color(0xFF4ADE80),
      'pending' => const Color(0xFFFBBF24),
      'expired' || 'rejected' || 'revoked' => profileError,
      _ => profileSoftText,
    };
    return Align(
      alignment: Alignment.centerLeft,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(16),
        ),
        child: Text(
          label ?? _statusText(status),
          style: TextStyle(
            color: color,
            fontSize: 13,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    );
  }

  Widget _heading(
    IconData icon,
    String title,
    String subtitle,
    Widget status,
  ) => Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Container(
        width: 44,
        height: 44,
        decoration: BoxDecoration(
          color: profileSoft,
          borderRadius: BorderRadius.circular(14),
        ),
        child: Icon(icon, color: profileSoftText, size: 24),
      ),
      const SizedBox(width: 12),
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              title,
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 4),
            Text(
              subtitle,
              style: const TextStyle(color: profileMuted, fontSize: 12),
            ),
            const SizedBox(height: 6),
            status,
          ],
        ),
      ),
    ],
  );

  Widget _field(
    String label,
    TextEditingController controller, {
    String? error,
    String? hint,
    bool code = false,
  }) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text(label, style: profileLabelStyle),
      const SizedBox(height: 8),
      Semantics(
        label: label,
        child: TextField(
          key: ValueKey(label),
          controller: controller,
          keyboardType: code
              ? TextInputType.number
              : TextInputType.emailAddress,
          autocorrect: false,
          enableSuggestions: false,
          enabled: !_busy && !_needsRefresh,
          inputFormatters: [
            if (code) FilteringTextInputFormatter.digitsOnly,
            LengthLimitingTextInputFormatter(code ? 6 : 254),
          ],
          decoration: profileInputDecoration(hint: hint, error: error),
        ),
      ),
    ],
  );

  String _rejectionReason(String? code) => switch (code) {
    'NOT_ACTIVE_STUDENT' => 'No se pudo acreditar matrícula vigente.',
    'IDENTITY_MISMATCH' =>
      'No se pudo confirmar la correspondencia de la identidad.',
    'INCONSISTENT_DATA' => 'Hay datos que requieren una nueva comprobación.',
    _ => 'No se pudo acreditar la condición de estudiante activo.',
  };

  Widget _universityCard(
    VerificationSummary university,
    Map<_Operation, int> waits,
  ) {
    final approval = university.approval;
    final liveApproval =
        university.status == 'approved' &&
        approval?.expiresAt?.isAfter(_serverNow) == true;
    final status = university.status == 'approved' && !liveApproval
        ? 'expired'
        : university.status;
    final pending = university.pending;
    final challenge = university.challenge;
    final issueWait = max(
      waits[_Operation.issue] ?? 0,
      university.issueAvailableAt == null
          ? 0
          : _secondsUntil(university.issueAvailableAt!),
    );
    final resendWait = max(
      issueWait,
      challenge == null ? 0 : _secondsUntil(challenge.resendAvailableAt),
    );
    final manualWait = waits[_Operation.manual] ?? 0;
    final cancelWait = waits[_Operation.cancel] ?? 0;
    final waitingCode = pending?.method == 'institutional_email';
    final canStart =
        pending == null &&
        {
          'not_started',
          'approved',
          'expired',
          'rejected',
          'revoked',
        }.contains(status) &&
        (!liveApproval ||
            university.renewalAvailableAt != null &&
                !_serverNow.isBefore(university.renewalAvailableAt!));
    final shouldShowForm = waitingCode || (canStart && _chooseMethod);
    final renewing =
        approval != null || status == 'expired' || status == 'approved';
    return ProfilePanel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _heading(
            Icons.school_outlined,
            'Universidad',
            widget.universityName,
            _statusChip(
              status,
              label: waitingCode && !liveApproval ? 'Correo pendiente' : null,
            ),
          ),
          const SizedBox(height: 12),
          if (approval?.expiresAt != null && liveApproval)
            Text(
              'Vigencia hasta ${_limaDate(approval!.expiresAt!)}. Renovación cada seis meses.',
              style: const TextStyle(color: profileSecondary),
            )
          else if (status == 'expired')
            const Text(
              'Tu aprobación universitaria venció. Debes renovarla.',
              style: TextStyle(color: profileSecondary),
            )
          else if (status == 'rejected')
            Text(
              _rejectionReason(university.rejection?.reasonCode),
              style: const TextStyle(color: profileSecondary),
            )
          else if (status == 'revoked')
            const Text(
              'Tu aprobación fue revocada. Puedes iniciar una solicitud nueva.',
              style: TextStyle(color: profileSecondary),
            )
          else
            const Text(
              'Acredita que eres estudiante activo con tu correo institucional o solicita revisión manual.',
              style: TextStyle(color: profileSecondary),
            ),
          if (liveApproval && pending != null) ...[
            const SizedBox(height: 12),
            const ProfileNotice(
              'Renovación pendiente. Tu aprobación actual conserva su vigencia hasta vencer.',
            ),
          ],
          if (pending?.method == 'manual') ...[
            const SizedBox(height: 12),
            Text(
              'Solicitud de revisión pendiente desde ${_limaDate(pending!.requestedAt)}.',
              style: const TextStyle(color: profileSecondary),
            ),
          ],
          if (liveApproval && pending == null && !canStart) ...[
            const SizedBox(height: 12),
            OutlinedButton(
              onPressed: null,
              child: const Text('Renovar verificación'),
            ),
            if (university.renewalAvailableAt != null)
              Text(
                'Disponible desde ${_limaDate(university.renewalAvailableAt!)}.',
                style: const TextStyle(color: profileMuted, fontSize: 12),
              ),
          ],
          if (canStart && !shouldShowForm) ...[
            const SizedBox(height: 16),
            OutlinedButton(
              style: OutlinedButton.styleFrom(
                foregroundColor: profileText,
                minimumSize: const Size.fromHeight(52),
                side: const BorderSide(color: profileBorder),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
              ),
              onPressed: _canAct
                  ? () => setState(() => _chooseMethod = true)
                  : null,
              child: Text(
                renewing ? 'Renovar verificación' : 'Verificar universidad',
              ),
            ),
          ],
          if (shouldShowForm) ...[
            const SizedBox(height: 20),
            if (_emailRequestEnded) ...[
              Semantics(
                liveRegion: true,
                child: const Text(
                  'Ya no hay una solicitud de correo pendiente. Puedes corregir el correo o solicitar una revisión manual.',
                  style: TextStyle(color: profileSoftText),
                ),
              ),
              const SizedBox(height: 12),
            ],
            if (waitingCode && challenge != null)
              ..._challengeFields(challenge, waits[_Operation.confirm] ?? 0),
            if (waitingCode && challenge == null)
              const Text(
                'Solicita un nuevo código para continuar con tu solicitud.',
                style: TextStyle(color: profileSecondary),
              ),
            _field(
              'Correo institucional',
              _email,
              error: _emailError,
              hint: 'usuario@universidad.example',
            ),
            const SizedBox(height: 8),
            Text(
              waitingCode
                  ? 'Usa el mismo correo para el reenvío. Si necesitas cambiarlo, cancela la solicitud.'
                  : 'Puede ser distinto del correo de tu cuenta Google.',
              style: const TextStyle(color: profileMuted, fontSize: 12),
            ),
            const SizedBox(height: 12),
            ProfilePrimaryButton(
              label: waitingCode
                  ? (resendWait > 0
                        ? 'Reenviar en $resendWait s'
                        : 'Solicitar un nuevo código')
                  : 'Solicitar código',
              onPressed: _canAct && resendWait == 0
                  ? () => _issue(pending?.id)
                  : null,
            ),
            if (!waitingCode && issueWait > 0)
              _waitMessage('Podrás solicitar un código en $issueWait s.'),
            if (waitingCode) ...[
              if ((waits[_Operation.issue] ?? 0) > 0)
                _waitMessage('Alcanzaste el límite de envíos.'),
              const SizedBox(height: 8),
              OutlinedButton(
                onPressed: _canAct && cancelWait == 0
                    ? () => _cancel(pending!.id)
                    : null,
                child: const Text('Cancelar solicitud de correo'),
              ),
              if (cancelWait > 0)
                _waitMessage('Podrás cancelar en $cancelWait s.'),
            ],
            if (canStart && !waitingCode) ...[
              const SizedBox(height: 8),
              OutlinedButton(
                onPressed: _canAct && manualWait == 0 ? _manual : null,
                child: const Text('Solicitar revisión manual'),
              ),
              if (manualWait > 0)
                _waitMessage('Podrás solicitar la revisión en $manualWait s.'),
            ],
          ],
          const SizedBox(height: 12),
          const Text(
            'Avisos previstos 30 y 7 días antes del vencimiento.',
            style: TextStyle(color: profileMuted, fontSize: 12),
          ),
        ],
      ),
    );
  }

  Widget _waitMessage(String message) => Padding(
    padding: const EdgeInsets.only(top: 8),
    child: Text(message, style: const TextStyle(color: profileSecondary)),
  );

  List<Widget> _challengeFields(
    UniversityActiveChallenge challenge,
    int confirmWait,
  ) {
    final remaining = _secondsUntil(challenge.expiresAt);
    return [
      if (remaining > 0) ...[
        Text(
          'Código vigente durante ${remaining ~/ 60}:${(remaining % 60).toString().padLeft(2, '0')}',
          style: const TextStyle(
            color: profileSoftText,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 8),
        Text(switch (challenge.deliveryStatus) {
          'accepted' => 'La solicitud de envío fue aceptada. La recepción del correo no está garantizada.',
          'dispatching' => 'El envío sigue en trámite. Actualiza el estado antes de confirmar el código.',
          _ => 'El resultado de entrega aún no está confirmado. Si recibes el código, puedes ingresarlo.',
        }, style: const TextStyle(color: profileMuted, fontSize: 12)),
        const SizedBox(height: 12),
        _field(
          'Código de seis dígitos',
          _code,
          error: _codeError,
          hint: '000000',
          code: true,
        ),
        const SizedBox(height: 12),
        ProfilePrimaryButton(
          label: 'Confirmar código',
          onPressed:
              _canAct &&
                  confirmWait == 0 &&
                  challenge.deliveryStatus != 'dispatching'
              ? () => _confirm(challenge)
              : null,
        ),
        if (confirmWait > 0)
          _waitMessage('Confirmaciones en pausa por $confirmWait s.'),
      ] else
        const Text(
          'El código venció. Solicita uno nuevo.',
          style: TextStyle(color: profileError),
        ),
      const SizedBox(height: 16),
    ];
  }

  Widget _ageCard(VerificationSummary age) => ProfilePanel(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _heading(
          Icons.verified_user_outlined,
          'Mayoría de edad',
          '18 años cumplidos',
          _statusChip(age.status),
        ),
        const SizedBox(height: 12),
        const Text(
          'Requiere una revisión independiente por personal autorizado.',
          style: TextStyle(color: profileSecondary),
        ),
      ],
    ),
  );

  @override
  Widget build(BuildContext context) {
    final data = _state;
    final waits = ref.watch(_cooldownsProvider);
    final theme = Theme.of(context);
    return Theme(
      data: theme.copyWith(
        colorScheme: theme.colorScheme.copyWith(primary: profileAccent),
      ),
      child: Scaffold(
        body: SafeArea(
          child: LayoutBuilder(
            builder: (context, constraints) => Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 540),
                child: SingleChildScrollView(
                  padding: EdgeInsets.symmetric(
                    horizontal: constraints.maxWidth < 360 ? 20 : 24,
                    vertical: 24,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        children: [
                          IconButton(
                            onPressed: () => context.go('/cuenta'),
                            tooltip: 'Volver al perfil',
                            icon: const Icon(Icons.arrow_back_ios_new),
                            style: IconButton.styleFrom(
                              backgroundColor: profileCard,
                              side: const BorderSide(color: profileBorder),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(14),
                              ),
                              minimumSize: const Size(48, 48),
                            ),
                          ),
                          const Spacer(),
                          const Text(
                            'Identidad',
                            style: TextStyle(
                              color: profileAccent,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const SizedBox(width: 8),
                          IconButton(
                            onPressed: _busy ? null : _refresh,
                            tooltip: 'Actualizar estado',
                            icon: const Icon(Icons.refresh),
                          ),
                        ],
                      ),
                      const SizedBox(height: 20),
                      if (!_enabledForQa) ...[
                        const ProfileNotice(
                          'La verificación universitaria está disponible durante las pruebas sintéticas.',
                        ),
                        const SizedBox(height: 16),
                      ],
                      const Text(
                        'Verifica tu identidad',
                        style: TextStyle(
                          fontSize: 28,
                          height: 1.17,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 8),
                      const Text(
                        'La universidad y la mayoría de edad se verifican de forma independiente al acceso con Google.',
                        style: TextStyle(color: profileSecondary, fontSize: 16),
                      ),
                      const SizedBox(height: 20),
                      const ProfilePanel(
                        highlight: true,
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Icon(
                              Icons.verified_user_outlined,
                              color: profileSoftText,
                              size: 25,
                            ),
                            SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Perfil completo · acceso social bloqueado',
                                    style: TextStyle(
                                      fontSize: 16,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  SizedBox(height: 6),
                                  Text(
                                    'Las funciones sociales siguen restringidas hasta contar con las dos verificaciones válidas.',
                                    style: TextStyle(
                                      color: profileSecondary,
                                      fontSize: 14,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 20),
                      if (_busy) const LinearProgressIndicator(),
                      if (_notice != null) ...[
                        ProfileNotice(_notice!, error: true),
                        const SizedBox(height: 12),
                      ],
                      if (_needsRefresh && !_busy) ...[
                        ProfilePrimaryButton(
                          label: 'Consultar estado',
                          onPressed: _refresh,
                        ),
                        const SizedBox(height: 16),
                      ],
                      if (data != null) ...[
                        _universityCard(data.university, waits),
                        const SizedBox(height: 16),
                        _ageCard(data.age),
                        const SizedBox(height: 16),
                      ],
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
