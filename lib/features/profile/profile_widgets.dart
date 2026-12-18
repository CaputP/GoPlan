import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_api.dart';
import '../auth/auth_controller.dart';

const profileBackground = Color(0xFF0B0D14);
const profileCard = Color(0xFF151823);
const profileBorder = Color(0xFF272B3B);
const profileAccent = Color(0xFFA78BFA);
const profileSoft = Color(0xFF211A34);
const profileSoftText = Color(0xFFC4B5FD);
const profileText = Color(0xFFF7F7FC);
const profileSecondary = Color(0xFFB7BAC8);
const profileMuted = Color(0xFFA4A8B7);
const profileError = Color(0xFFFCA5A5);

InputDecoration profileInputDecoration({String? hint, String? error}) =>
    InputDecoration(
      hintText: hint,
      hintStyle: const TextStyle(color: profileMuted, fontSize: 14),
      errorText: error,
      errorMaxLines: 3,
      errorStyle: const TextStyle(color: profileError),
      filled: true,
      fillColor: profileCard,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: profileBorder),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: profileAccent, width: 2),
      ),
      errorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: profileError),
      ),
      focusedErrorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: profileError, width: 2),
      ),
    );

const profileLabelStyle = TextStyle(
  color: profileText,
  fontSize: 13,
  fontWeight: FontWeight.w600,
);

class ProfileField extends StatelessWidget {
  const ProfileField({
    required this.label,
    required this.controller,
    this.helper,
    this.error,
    this.hint,
    this.readOnly = false,
    this.keyboardType,
    this.maxLines = 1,
    this.suffix,
    super.key,
  });

  final String label;
  final TextEditingController controller;
  final String? helper;
  final String? error;
  final String? hint;
  final bool readOnly;
  final TextInputType? keyboardType;
  final int maxLines;
  final Widget? suffix;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text(label, style: profileLabelStyle),
      const SizedBox(height: 8),
      Semantics(
        label: label,
        child: TextField(
          controller: controller,
          readOnly: readOnly,
          keyboardType: keyboardType,
          maxLines: maxLines,
          autocorrect: !readOnly,
          style: TextStyle(
            fontSize: 14,
            color: readOnly ? profileSecondary : profileText,
          ),
          decoration: profileInputDecoration(
            hint: hint,
            error: error,
          ).copyWith(suffixIcon: suffix),
        ),
      ),
      if (helper != null) ...[
        const SizedBox(height: 6),
        Text(
          helper!,
          style: const TextStyle(
            color: profileMuted,
            fontSize: 12,
            height: 1.5,
          ),
        ),
      ],
    ],
  );
}

class ProfilePanel extends StatelessWidget {
  const ProfilePanel({required this.child, this.highlight = false, super.key});

  final Widget child;
  final bool highlight;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: highlight ? profileSoft : profileCard,
      borderRadius: BorderRadius.circular(16),
      border: Border.all(
        color: highlight ? const Color(0xFF46365E) : profileBorder,
      ),
    ),
    child: child,
  );
}

class ProfilePrimaryButton extends StatelessWidget {
  const ProfilePrimaryButton({
    required this.label,
    required this.onPressed,
    this.trailing,
    super.key,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? trailing;

  @override
  Widget build(BuildContext context) => FilledButton(
    onPressed: onPressed,
    style: FilledButton.styleFrom(
      backgroundColor: profileAccent,
      foregroundColor: profileBackground,
      minimumSize: const Size.fromHeight(52),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    ),
    child: Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Flexible(child: Text(label, textAlign: TextAlign.center)),
        if (trailing != null) ...[
          const SizedBox(width: 8),
          Icon(trailing, size: 20),
        ],
      ],
    ),
  );
}

class ProfileNotice extends StatelessWidget {
  const ProfileNotice(this.message, {this.error = false, super.key});

  final String message;
  final bool error;

  @override
  Widget build(BuildContext context) => Semantics(
    liveRegion: true,
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(
          error ? Icons.error_outline : Icons.lock_outline,
          size: 18,
          color: error ? profileError : profileAccent,
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Text(
            message,
            style: TextStyle(
              fontSize: 12,
              color: error ? profileError : profileSecondary,
              height: 1.5,
            ),
          ),
        ),
      ],
    ),
  );
}

class PrivateProfileAvatar extends ConsumerStatefulWidget {
  const PrivateProfileAvatar({required this.user, this.size = 58, super.key});

  final AuthUser user;
  final double size;

  @override
  ConsumerState<PrivateProfileAvatar> createState() =>
      _PrivateProfileAvatarState();
}

class _PrivateProfileAvatarState extends ConsumerState<PrivateProfileAvatar> {
  MemoryImage? _image;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    if (widget.user.photoRef != null) {
      unawaited(_load());
    }
  }

  Future<void> _load() async {
    final userId = widget.user.id;
    final photoRef = widget.user.photoRef;
    try {
      final bytes = await ref
          .read(authProvider.notifier)
          .withProfileSession(userId, ref.read(profileApiProvider).readPhoto);
      if (!mounted) return;
      final current = ref.read(authProvider).user;
      if (current?.id != userId || current?.photoRef != photoRef) return;
      setState(() {
        _image = bytes == null ? null : MemoryImage(bytes);
        _failed = bytes == null;
      });
    } on Exception {
      if (mounted) setState(() => _failed = true);
    }
  }

  @override
  void dispose() {
    final image = _image;
    if (image != null) unawaited(image.evict());
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Semantics(
    label: _failed ? 'Fotografía no disponible' : 'Fotografía de perfil',
    child: Container(
      width: widget.size,
      height: widget.size,
      decoration: BoxDecoration(
        color: profileSoft,
        shape: BoxShape.circle,
        border: Border.all(color: const Color(0xFF514275)),
      ),
      child: ClipOval(
        child: _image == null
            ? const Icon(Icons.person_outline, color: profileSoftText)
            : Image(
                image: _image!,
                fit: BoxFit.cover,
                errorBuilder: (_, _, _) =>
                    const Icon(Icons.person_outline, color: profileSoftText),
              ),
      ),
    ),
  );
}
