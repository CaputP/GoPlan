import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/network/api_client.dart';
import '../auth/auth_api.dart';
import '../auth/auth_controller.dart';
import 'profile_image_picker.dart';
import 'profile_widgets.dart';

class AccountScreen extends ConsumerStatefulWidget {
  const AccountScreen({this.editing = false, super.key});

  final bool editing;

  @override
  ConsumerState<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends ConsumerState<AccountScreen> {
  final _givenNames = TextEditingController();
  final _familyNames = TextEditingController();
  final _birthDate = TextEditingController();
  final _career = TextEditingController();
  final _bio = TextEditingController();
  final _email = TextEditingController();
  final _errors = <String, String>{};
  final _universities = <UniversityOption>[];

  String? _owner;
  String? _universityId;
  String? _universityName;
  String? _nextCursor;
  bool _secondStep = false;
  bool _catalogRequested = false;
  bool _catalogLoading = false;
  bool _saving = false;
  bool _wasComplete = false;
  bool _needsRefresh = false;
  String? _catalogError;
  String? _notice;
  bool _noticeError = false;
  PickedProfilePhoto? _selectedPhoto;

  ProfileApi get _api => ref.read(profileApiProvider);
  AuthController get _auth => ref.read(authProvider.notifier);

  @override
  void dispose() {
    _givenNames.dispose();
    _familyNames.dispose();
    _birthDate.dispose();
    _career.dispose();
    _bio.dispose();
    _email.dispose();
    _selectedPhoto = null;
    super.dispose();
  }

  void _loadUser(AuthUser user) {
    _owner = user.id;
    _wasComplete = user.profileComplete;
    _givenNames.text = user.givenNames ?? '';
    _familyNames.text = user.familyNames ?? '';
    _birthDate.text = user.birthDate ?? '';
    _career.text = user.career ?? '';
    _bio.text = user.bio ?? '';
    _email.text = user.loginEmail;
    _universityId = user.universityId;
    _universityName = user.universityName;
    _universities.clear();
    _errors.clear();
    _nextCursor = null;
    _catalogRequested = false;
    _catalogLoading = false;
    _catalogError = null;
    _notice = null;
    _noticeError = false;
    _secondStep =
        !user.profileComplete &&
        user.givenNames != null &&
        user.familyNames != null &&
        user.birthDate != null &&
        user.photoRef != null;
    _saving = false;
    _needsRefresh = false;
    _selectedPhoto = null;
  }

  Future<void> _loadUniversities({bool more = false}) async {
    final userId = _owner;
    if (_catalogLoading || userId == null) return;
    setState(() {
      _catalogRequested = true;
      _catalogLoading = true;
      _catalogError = null;
    });
    try {
      final result = await _auth.withProfileSession(
        userId,
        (token) => _api.universities(token, cursor: more ? _nextCursor : null),
      );
      if (!mounted || _owner != userId) return;
      setState(() {
        if (!more) _universities.clear();
        for (final university in result.items) {
          if (!_universities.any((existing) => existing.id == university.id)) {
            _universities.add(university);
          }
        }
        // A bad or repeated cursor must not cause an endless list request.
        _nextCursor = more && result.nextCursor == _nextCursor
            ? null
            : result.nextCursor;
      });
    } on ApiException catch (error) {
      if (mounted && _owner == userId) {
        setState(() => _catalogError = _errorMessage(error));
      }
    } finally {
      if (mounted && _owner == userId) {
        setState(() => _catalogLoading = false);
      }
    }
  }

  void _setNotice(String message, {bool error = false}) {
    if (!mounted) return;
    setState(() {
      _notice = message;
      _noticeError = error;
    });
  }

  Future<AuthUser?> _mutate(
    Future<AuthUser> Function(String token) operation,
  ) async {
    final owner = _owner;
    if (owner == null || _saving || _needsRefresh) return null;
    setState(() {
      _saving = true;
      _notice = null;
    });
    try {
      final updated = await _auth.withProfileSession(owner, operation);
      if (!mounted || _owner != owner) return null;
      return updated;
    } on ApiException catch (error) {
      if (mounted && _owner == owner) {
        if (error.statusCode == 400) {
          setState(() {
            for (final field in error.fieldErrors.keys) {
              final message = switch (field) {
                'givenNames' => 'Revisa los nombres introducidos.',
                'familyNames' => 'Revisa los apellidos introducidos.',
                'birthDate' => 'Introduce una fecha de nacimiento válida.',
                'universityId' => 'Selecciona una universidad habilitada.',
                'career' => 'Introduce una carrera válida.',
                'bio' => 'Revisa la biografía introducida.',
                _ => null,
              };
              if (message != null) _errors[field] = message;
            }
          });
        }
        // A transport failure can follow a successful write. Read the current
        // server state before allowing another submission.
        if (error.statusCode == 409 ||
            error.failure == ApiFailure.timeout ||
            error.failure == ApiFailure.connection ||
            error.failure == ApiFailure.invalidResponse ||
            error.failure == ApiFailure.unknown ||
            error.failure == ApiFailure.cancelled) {
          setState(() => _needsRefresh = true);
        }
        _setNotice(_errorMessage(error), error: true);
      }
      return null;
    } finally {
      if (mounted && _owner == owner) {
        setState(() => _saving = false);
      }
    }
  }

  Future<void> _refreshProfile() async {
    final owner = _owner;
    if (owner == null || _saving) return;
    setState(() => _saving = true);
    try {
      await _auth.withProfileSession(owner, ref.read(authApiProvider).me);
      if (!mounted || _owner != owner) return;
      setState(() => _needsRefresh = false);
      _setNotice(
        'Perfil consultado. Se conservaron tus cambios sin guardar; revísalos antes de continuar.',
      );
    } on ApiException catch (error) {
      if (mounted && _owner == owner) {
        _setNotice(_errorMessage(error), error: true);
      }
    } finally {
      if (mounted && _owner == owner) setState(() => _saving = false);
    }
  }

  String _errorMessage(ApiException error) => switch (error.statusCode) {
    400 => 'Revisa los datos seleccionados y vuelve a intentar.',
    401 => 'Tu sesión ya no es válida.',
    403 => 'Tu cuenta no tiene permiso para realizar esta operación.',
    404 => 'La fotografía o recurso solicitado no está disponible.',
    409 => 'El perfil cambió. Revisa los datos y vuelve a intentar.',
    413 => 'Selecciona una imagen de hasta 3 MB.',
    415 => 'Selecciona una imagen JPEG, PNG o WebP.',
    429 => 'Espera antes de volver a intentar.',
    _ =>
      error.failure == ApiFailure.cancelled
          ? 'La sesión se está actualizando. Vuelve a intentar.'
          : 'No se pudo completar la operación. Revisa tu conexión y reintenta.',
  };

  Future<void> _choosePhoto() async {
    final owner = _owner;
    try {
      final selected = await ref.read(profilePhotoPickerProvider).choose();
      if (!mounted ||
          _owner != owner ||
          ref.read(authProvider).user?.id != owner) {
        // The system picker may return while a resume check is in progress.
        // The owner is still known to this screen; keep no photo after a
        // completed account switch.
        if (!mounted ||
            _owner != owner ||
            ref.read(authProvider).phase != AuthPhase.checking) {
          return;
        }
      }
      if (selected != null) {
        setState(() {
          _selectedPhoto = selected;
          _notice = null;
        });
      }
    } on FormatException {
      _setNotice(
        'Selecciona una imagen JPEG, PNG o WebP de hasta 3 MB.',
        error: true,
      );
    } on Exception {
      _setNotice('No se pudo seleccionar la fotografía.', error: true);
    }
  }

  Future<void> _uploadPhoto() async {
    final photo = _selectedPhoto;
    if (photo == null) return;
    final updated = await _mutate(
      (token) => _api.uploadPhoto(token, photo.bytes, photo.mimeType),
    );
    if (updated != null && mounted) {
      setState(() => _selectedPhoto = null);
      _setNotice('Fotografía guardada.');
    }
  }

  Future<void> _useGooglePhoto() async {
    final updated = await _mutate(_api.useGooglePhoto);
    if (updated != null && mounted) {
      setState(() => _selectedPhoto = null);
      _setNotice('Fotografía de Google guardada.');
    }
  }

  static bool _validDate(String value) {
    final parts = RegExp(r'^(\d{4})-(\d{2})-(\d{2})$').firstMatch(value);
    if (parts == null) return false;
    final year = int.parse(parts[1]!);
    final month = int.parse(parts[2]!);
    final day = int.parse(parts[3]!);
    if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) {
      return false;
    }
    final date = DateTime(year, month, day);
    final today = DateTime.now();
    return date.year == year &&
        date.month == month &&
        date.day == day &&
        !date.isAfter(DateTime(today.year, today.month, today.day));
  }

  Future<void> _pickBirthDate() async {
    final now = DateTime.now();
    final initial = _validDate(_birthDate.text.trim())
        ? DateTime.parse(_birthDate.text.trim())
        : DateTime(now.year - 18, now.month, now.day);
    final date = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(1),
      lastDate: DateTime(now.year, now.month, now.day),
      helpText: 'Fecha de nacimiento',
      cancelText: 'Cancelar',
      confirmText: 'Seleccionar',
    );
    if (date != null && mounted) {
      _birthDate.text = date.toIso8601String().substring(0, 10);
    }
  }

  Future<void> _save({bool partial = false}) async {
    final patch = <String, Object?>{};
    final errors = <String, String>{};
    final controls = RegExp(r'[\x00-\x1F\x7F-\x9F]');
    final user = ref.read(authProvider).user;
    if (user == null) return;

    void validateText(
      String key,
      TextEditingController controller,
      int maxLength,
    ) {
      final value = controller.text.trim();
      if (value.isEmpty) {
        if (!partial) errors[key] = 'Completa este campo.';
      } else if (value.runes.length > maxLength || controls.hasMatch(value)) {
        errors[key] = 'Usa entre 1 y $maxLength caracteres válidos.';
      } else {
        patch[key] = value;
      }
    }

    if (!_secondStep || widget.editing) {
      validateText('givenNames', _givenNames, 120);
      validateText('familyNames', _familyNames, 120);
      final birthDate = _birthDate.text.trim();
      if (birthDate.isNotEmpty && _validDate(birthDate)) {
        patch['birthDate'] = birthDate;
      } else if (birthDate.isNotEmpty || !partial) {
        errors['birthDate'] = 'Introduce una fecha válida (AAAA-MM-DD).';
      }
    }
    if (_secondStep || widget.editing) {
      if (_universityId != null) {
        patch['universityId'] = _universityId;
      } else if (!partial) {
        errors['universityId'] = 'Selecciona una universidad habilitada.';
      }
      validateText('career', _career, 160);
    }
    if (widget.editing) {
      final bio = _bio.text.trim();
      if (bio.runes.length > 500 || controls.hasMatch(bio)) {
        errors['bio'] = 'Usa hasta 500 caracteres válidos.';
      } else {
        patch['bio'] = bio.isEmpty ? null : bio;
      }
    }
    setState(() {
      _errors
        ..clear()
        ..addAll(errors);
      _notice = null;
    });
    if (errors.isNotEmpty && !partial) return;
    if (patch.isEmpty) {
      _setNotice(
        'Completa algún dato válido para guardar el avance.',
        error: true,
      );
      return;
    }
    final saved = await _mutate((token) => _api.updateProfile(token, patch));
    if (saved == null || !mounted) return;
    if (widget.editing && saved.profileComplete && !partial) {
      context.go('/cuenta');
      return;
    }
    if (partial) {
      _setNotice('Avance guardado. Puedes completar tu perfil más tarde.');
      return;
    }
    if (!_secondStep && !widget.editing && !saved.profileComplete) {
      setState(() => _secondStep = true);
      if (!_catalogRequested) unawaited(_loadUniversities());
      return;
    }
    if (!saved.profileComplete) {
      // Missing or unavailable photo can never turn the profile into a complete
      // one. Persist the other fields and offer to finish the pending step.
      setState(() => _secondStep = false);
      _setNotice(
        'Datos guardados. Completa los campos y la fotografía pendientes.',
        error: true,
      );
      return;
    }
    _setNotice('Perfil guardado.');
  }

  void _back() {
    if (widget.editing) {
      context.go('/cuenta');
    } else if (_secondStep) {
      setState(() => _secondStep = false);
    } else {
      context.go('/');
    }
  }

  Widget _formHeader(AuthUser user) {
    if (widget.editing) {
      return Row(
        children: [
          _backButton(),
          const SizedBox(width: 12),
          const Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Editar perfil',
                  style: TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w700,
                    color: profileText,
                  ),
                ),
                Text(
                  'Datos de tu propia cuenta',
                  style: TextStyle(fontSize: 12, color: profileSecondary),
                ),
              ],
            ),
          ),
        ],
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            _backButton(),
            Expanded(
              child: Text(
                'Perfil · Paso ${_secondStep ? 2 : 1} de 2',
                textAlign: TextAlign.end,
                style: const TextStyle(
                  color: profileAccent,
                  fontWeight: FontWeight.w600,
                  fontSize: 12,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 18),
        Row(
          children: [
            for (final enabled in [true, _secondStep]) ...[
              Expanded(
                child: Container(
                  height: 4,
                  decoration: BoxDecoration(
                    color: enabled ? profileAccent : profileBorder,
                    borderRadius: BorderRadius.circular(4),
                  ),
                ),
              ),
              if (enabled && !_secondStep || enabled && _secondStep)
                const SizedBox(width: 6),
            ],
          ],
        ),
        const SizedBox(height: 24),
        Text(
          _secondStep ? 'Tu vida universitaria' : 'Cuéntanos sobre ti',
          style: const TextStyle(
            color: profileText,
            fontSize: 28,
            fontWeight: FontWeight.w700,
            height: 1.17,
          ),
        ),
        const SizedBox(height: 8),
        Text(
          _secondStep
              ? 'Selecciona tu universidad y dinos qué carrera estudias.'
              : 'Completa tu identidad para formar parte de la comunidad.',
          style: const TextStyle(
            color: profileSecondary,
            fontSize: 16,
            height: 1.5,
          ),
        ),
      ],
    );
  }

  Widget _backButton() => IconButton(
    onPressed: _saving ? null : _back,
    tooltip: 'Volver',
    icon: const Icon(Icons.chevron_left, color: profileText),
    style: IconButton.styleFrom(
      backgroundColor: profileCard,
      minimumSize: const Size(44, 44),
      shape: RoundedRectangleBorder(
        side: const BorderSide(color: profileBorder),
        borderRadius: BorderRadius.circular(14),
      ),
    ),
  );

  Widget _photoCard(AuthUser user) => ProfilePanel(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            PrivateProfileAvatar(
              key: ValueKey('${user.id}:${user.photoRef}'),
              user: user,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    user.photoRef == null
                        ? 'Fotografía pendiente'
                        : 'Fotografía de perfil',
                    style: const TextStyle(
                      color: profileText,
                      fontWeight: FontWeight.w700,
                      fontSize: 14,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    _selectedPhoto != null
                        ? 'Nueva imagen seleccionada.'
                        : 'Usa una fotografía donde se te pueda reconocer.',
                    style: const TextStyle(
                      color: profileMuted,
                      fontSize: 12,
                      height: 1.5,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 4,
          children: [
            if (user.googlePhotoAvailable)
              OutlinedButton(
                onPressed: _saving || _needsRefresh ? null : _useGooglePhoto,
                child: const Text('Usar foto de Google'),
              ),
            OutlinedButton(
              onPressed: _saving ? null : _choosePhoto,
              child: const Text('Elegir fotografía'),
            ),
            if (_selectedPhoto != null)
              TextButton(
                onPressed: _saving || _needsRefresh ? null : _uploadPhoto,
                child: const Text('Guardar fotografía'),
              ),
          ],
        ),
      ],
    ),
  );

  List<Widget> _personalFields(AuthUser user) => [
    _photoCard(user),
    ProfileField(
      label: 'Nombres *',
      controller: _givenNames,
      readOnly: _saving,
      error: _errors['givenNames'],
      helper: 'Tal como te identificas.',
    ),
    ProfileField(
      label: 'Apellidos *',
      controller: _familyNames,
      readOnly: _saving,
      error: _errors['familyNames'],
    ),
    ProfileField(
      label: 'Correo de acceso',
      controller: _email,
      readOnly: true,
      helper: 'Vinculado a Google. No editable aquí.',
    ),
    ProfileField(
      label: 'Fecha de nacimiento *',
      controller: _birthDate,
      readOnly: _saving,
      error: _errors['birthDate'],
      hint: 'AAAA-MM-DD',
      keyboardType: TextInputType.datetime,
      helper: 'Declarar tu edad no equivale a verificarla.',
      suffix: IconButton(
        tooltip: 'Elegir fecha de nacimiento',
        icon: const Icon(Icons.calendar_today_outlined),
        onPressed: _saving ? null : _pickBirthDate,
      ),
    ),
    const ProfileNotice('Tu correo y fecha de nacimiento son datos privados.'),
  ];

  Widget _universityField() {
    final hasSelection = _universities.any((u) => u.id == _universityId);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text('Universidad *', style: profileLabelStyle),
        const SizedBox(height: 8),
        InputDecorator(
          decoration: profileInputDecoration(error: _errors['universityId']),
          child: DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              value: hasSelection ? _universityId : null,
              isExpanded: true,
              dropdownColor: profileCard,
              style: const TextStyle(color: profileText, fontSize: 14),
              hint: Text(
                _universityName ?? 'Selecciona tu universidad',
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(color: profileSecondary, fontSize: 14),
              ),
              items: _universities
                  .map(
                    (university) => DropdownMenuItem(
                      value: university.id,
                      child: Text(
                        university.name,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  )
                  .toList(),
              onChanged: _saving || _universities.isEmpty
                  ? null
                  : (value) => setState(() {
                      _universityId = value;
                      _universityName = _universities
                          .firstWhere((u) => u.id == value)
                          .name;
                      _errors.remove('universityId');
                    }),
            ),
          ),
        ),
        if (_catalogLoading)
          const Padding(
            padding: EdgeInsets.only(top: 8),
            child: LinearProgressIndicator(),
          ),
        if (_catalogError != null) ...[
          const SizedBox(height: 8),
          ProfileNotice(_catalogError!, error: true),
          TextButton(
            onPressed: _catalogLoading
                ? null
                : () => _loadUniversities(
                    more: _universities.isNotEmpty && _nextCursor != null,
                  ),
            child: const Text('Reintentar catálogo'),
          ),
        ] else if (_catalogRequested &&
            !_catalogLoading &&
            _universities.isEmpty)
          const Padding(
            padding: EdgeInsets.only(top: 8),
            child: Text(
              'No hay universidades habilitadas.',
              style: TextStyle(color: profileMuted, fontSize: 12),
            ),
          ),
        if (_nextCursor != null && _catalogError == null)
          TextButton(
            onPressed: _catalogLoading
                ? null
                : () => _loadUniversities(more: true),
            child: const Text('Cargar más universidades'),
          ),
      ],
    );
  }

  List<Widget> _academicFields() => [
    _universityField(),
    ProfileField(
      label: 'Carrera *',
      controller: _career,
      readOnly: _saving,
      error: _errors['career'],
    ),
    const ProfilePanel(
      highlight: true,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(Icons.school_outlined, color: profileSoftText, size: 20),
          SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Verificación después del perfil',
                  style: TextStyle(
                    color: profileText,
                    fontWeight: FontWeight.w700,
                    fontSize: 14,
                  ),
                ),
                SizedBox(height: 6),
                Text(
                  'Seleccionar una universidad no demuestra que seas estudiante activo. La verificación es independiente.',
                  style: TextStyle(
                    color: profileSecondary,
                    fontSize: 12,
                    height: 1.5,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    ),
    const ProfileNotice('No publiques datos personales innecesarios.'),
  ];

  Widget _form(AuthUser user) {
    final fields = [
      if (!_secondStep || widget.editing) ..._personalFields(user),
      if (_secondStep || widget.editing) ..._academicFields(),
      if (widget.editing)
        ProfileField(
          label: 'Biografía (opcional)',
          controller: _bio,
          readOnly: _saving,
          error: _errors['bio'],
          maxLines: 4,
          helper: 'Hasta 500 caracteres.',
        ),
    ];
    return [
      _formHeader(user),
      ...fields,
      if (_notice != null) ProfileNotice(_notice!, error: _noticeError),
      if (_needsRefresh)
        OutlinedButton(
          onPressed: _saving ? null : _refreshProfile,
          child: const Text('Consultar perfil guardado'),
        ),
      ProfilePrimaryButton(
        onPressed: _saving || _needsRefresh ? null : _save,
        label: _saving
            ? 'Guardando…'
            : widget.editing
            ? 'Guardar cambios'
            : _secondStep
            ? 'Guardar perfil'
            : 'Continuar',
        trailing: !widget.editing && !_secondStep && !_saving
            ? Icons.arrow_forward
            : null,
      ),
      if (!widget.editing)
        TextButton(
          onPressed: _saving || _needsRefresh
              ? null
              : () => _save(partial: true),
          child: const Text('Guardar avance'),
        ),
      if (_secondStep && !widget.editing)
        TextButton(
          onPressed: _saving ? null : _back,
          child: const Text('Volver'),
        ),
      if (!widget.editing)
        OutlinedButton(
          onPressed: _saving ? null : _auth.logout,
          child: const Text('Cerrar sesión'),
        ),
    ].withSpacing(20);
  }

  String _verificationLabel(String status) => switch (status) {
    'not_started' => 'Sin verificar',
    'pending' => 'Pendiente',
    'approved' => 'Aprobada',
    'rejected' => 'Rechazada',
    'expired' => 'Vencida',
    'revoked' => 'Revocada',
    _ => 'Sin información',
  };

  Widget _verificationTile(String title, String status) => Container(
    padding: const EdgeInsets.all(12),
    decoration: BoxDecoration(
      color: profileBackground,
      borderRadius: BorderRadius.circular(12),
      border: Border.all(color: profileBorder),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: const TextStyle(color: profileMuted, fontSize: 12)),
        const SizedBox(height: 4),
        Text(
          _verificationLabel(status),
          style: const TextStyle(
            color: profileText,
            fontSize: 13,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    ),
  );

  Widget _profile(AuthUser user) => [
    const Text(
      'GOPLAN',
      style: TextStyle(
        color: profileSoftText,
        fontSize: 11,
        letterSpacing: 1.1,
        fontWeight: FontWeight.w600,
      ),
    ),
    const Text(
      'Mi perfil',
      style: TextStyle(
        color: profileText,
        fontSize: 28,
        fontWeight: FontWeight.w700,
      ),
    ),
    ProfilePanel(
      highlight: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              PrivateProfileAvatar(
                key: ValueKey('${user.id}:${user.photoRef}'),
                user: user,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      user.displayName,
                      style: const TextStyle(
                        fontSize: 22,
                        color: profileText,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    if (user.universityName != null)
                      Text(
                        user.universityName!,
                        style: const TextStyle(
                          fontSize: 14,
                          color: profileSecondary,
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          const ProfileNotice(
            'La verificación universitaria y de edad es independiente.',
          ),
          const SizedBox(height: 12),
          if (user.career != null)
            Text(
              user.career!,
              style: const TextStyle(color: profileSecondary, fontSize: 14),
            ),
          if (user.bio != null && user.bio!.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              user.bio!,
              style: const TextStyle(color: profileSecondary, fontSize: 14),
            ),
          ],
          const SizedBox(height: 16),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: _verificationTile('Universidad', user.universityStatus),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _verificationTile('Mayoría de edad', user.ageStatus),
              ),
            ],
          ),
          const SizedBox(height: 16),
          OutlinedButton(
            onPressed: () => context.go('/cuenta/editar'),
            child: const Text('Editar perfil'),
          ),
          const SizedBox(height: 8),
          ProfilePrimaryButton(
            label: 'Verificaciones',
            onPressed: () => context.go('/cuenta/verificaciones'),
          ),
        ],
      ),
    ),
    const Text('MI CUENTA', style: profileLabelStyle),
    OutlinedButton.icon(
      onPressed: _auth.logout,
      icon: const Icon(Icons.logout),
      label: const Text('Cerrar sesión'),
    ),
    if (_notice != null) ProfileNotice(_notice!, error: _noticeError),
  ].withSpacing(16);

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    if (user == null) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    if (_owner != user.id ||
        (_wasComplete && !user.profileComplete && !widget.editing)) {
      _loadUser(user);
    }
    _wasComplete = user.profileComplete;
    if (widget.editing || _secondStep) {
      if (!_catalogRequested) {
        _catalogRequested = true;
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted && _owner == user.id) unawaited(_loadUniversities());
        });
      }
    }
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
                    vertical: 24,
                    horizontal: constraints.maxWidth < 360 ? 20 : 24,
                  ),
                  child: user.profileComplete && !widget.editing
                      ? _profile(user)
                      : _form(user),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

extension _SpacedProfileColumn on List<Widget> {
  Widget withSpacing(double spacing) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      for (var index = 0; index < length; index++) ...[
        if (index != 0) SizedBox(height: spacing),
        this[index],
      ],
    ],
  );
}
