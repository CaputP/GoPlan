import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path_provider/path_provider.dart';

const maxProfilePhotoBytes = 3 * 1024 * 1024;

class PickedProfilePhoto {
  const PickedProfilePhoto(this.bytes, this.mimeType);

  final Uint8List bytes;
  final String mimeType;
}

abstract interface class ProfilePhotoPicker {
  Future<PickedProfilePhoto?> choose();
}

final profilePhotoPickerProvider = Provider<ProfilePhotoPicker>(
  (_) => GalleryPhotoPicker(ImagePicker()),
);

class GalleryPhotoPicker implements ProfilePhotoPicker {
  const GalleryPhotoPicker(this._picker);

  final ImagePicker _picker;

  @override
  Future<PickedProfilePhoto?> choose() async {
    final file = await _picker.pickImage(
      source: ImageSource.gallery,
      requestFullMetadata: false,
    );
    if (file == null) return null;
    try {
      if (await file.length() > maxProfilePhotoBytes) {
        throw const FormatException('Imagen demasiado grande.');
      }
      final bytes = await file.readAsBytes();
      final type = imageContentType(bytes);
      if (type == null || bytes.length > maxProfilePhotoBytes) {
        throw const FormatException('Imagen inválida.');
      }
      return PickedProfilePhoto(bytes, type);
    } finally {
      await _discardTemporaryCopy(file);
    }
  }
}

/// If Android recreated the activity, the picker may return a stale image.
/// Discard its temporary copy; it must never be attributed to a new session.
Future<void> discardLostAndroidPhotos() async {
  if (kIsWeb || !Platform.isAndroid) return;
  try {
    final lost = await ImagePicker().retrieveLostData();
    for (final file in lost.files ?? <XFile>[]) {
      await _discardTemporaryCopy(file);
    }
  } on Exception {
    // The picker may have no recoverable result. Do not expose paths in logs.
  }
}

Future<void> _discardTemporaryCopy(XFile selected) async {
  if (kIsWeb || (!Platform.isAndroid && !Platform.isIOS)) return;
  try {
    final root = Platform.isAndroid
        ? await getTemporaryDirectory()
        : Directory.systemTemp;
    final canonicalRoot = await root.resolveSymbolicLinks();
    final canonicalFile = await File(selected.path).resolveSymbolicLinks();
    final prefix = '$canonicalRoot${Platform.pathSeparator}';
    if (!canonicalFile.startsWith(prefix)) return;
    final parts = canonicalFile
        .substring(prefix.length)
        .split(Platform.pathSeparator);
    final isPickerCopy = Platform.isAndroid
        ? parts.length == 2 &&
              RegExp(
                r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$',
              ).hasMatch(parts.first)
        : parts.length == 1 && parts.single.startsWith('image_picker_');
    // The pinned native plugins place copies in these locations. Only delete
    // the returned regular file, never a source image or another cache entry.
    if (isPickerCopy) await File(canonicalFile).delete();
  } on Exception {
    // Cache cleanup is best effort; leave unverified paths untouched.
  }
}

String? imageContentType(Uint8List bytes) {
  bool beginsWith(List<int> signature, [int offset = 0]) =>
      bytes.length >= signature.length + offset &&
      List.generate(
        signature.length,
        (index) => bytes[offset + index] == signature[index],
      ).every((matches) => matches);

  if (beginsWith([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (beginsWith([137, 80, 78, 71, 13, 10, 26, 10])) return 'image/png';
  if (beginsWith([82, 73, 70, 70]) && beginsWith([87, 69, 66, 80], 8)) {
    return 'image/webp';
  }
  return null;
}
