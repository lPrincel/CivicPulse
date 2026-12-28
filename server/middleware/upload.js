const multer = require('multer');
const { getEnv } = require('../config/env');
const AppError = require('../utils/AppError');

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/**
 * Inspect file header magic bytes to confirm actual image format.
 * Never trusts client-supplied Content-Type or filename extensions.
 */
const detectImageFormat = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: 'png' };
  }

  // WebP: "RIFF" <4 bytes size> "WEBP"
  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { mimeType: 'image/webp', ext: 'webp' };
  }

  return null;
};

const createMulterInstance = () => {
  const { MAX_UPLOAD_SIZE_BYTES } = getEnv();

  return multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_UPLOAD_SIZE_BYTES,
      files: 1,
      fields: 5
    },
    fileFilter: (req, file, cb) => {
      const mime = String(file.mimetype || '').toLowerCase();
      if (!ALLOWED_MIME_TYPES.has(mime)) {
        return cb(
          new AppError(415, 'Only JPEG, PNG, and WebP images are allowed. SVG files are blocked.', {
            code: 'UNSUPPORTED_MEDIA_TYPE'
          })
        );
      }
      return cb(null, true);
    }
  });
};

const uploadSingleImage = (req, res, next) => {
  const uploader = createMulterInstance().single('image');

  uploader(req, res, (err) => {
    if (err) {
      if (err instanceof AppError) {
        return next(err);
      }
      if (err.code === 'LIMIT_FILE_SIZE') {
        const maxMb = (getEnv().MAX_UPLOAD_SIZE_BYTES / (1024 * 1024)).toFixed(0);
        return next(
          new AppError(413, `Uploaded image exceeds the ${maxMb} MB size limit.`, {
            code: 'FILE_TOO_LARGE'
          })
        );
      }
      return next(
        new AppError(400, err.message || 'Invalid multipart upload.', {
          code: 'INVALID_UPLOAD'
        })
      );
    }

    if (!req.file || !req.file.buffer) {
      return next(
        new AppError(400, 'Image file is required under field name "image".', {
          code: 'FILE_REQUIRED'
        })
      );
    }

    const detected = detectImageFormat(req.file.buffer);
    if (!detected) {
      return next(
        new AppError(415, 'File content does not match a valid JPEG, PNG, or WebP image.', {
          code: 'INVALID_IMAGE_SIGNATURE'
        })
      );
    }

    if (detected.mimeType !== String(req.file.mimetype || '').toLowerCase()) {
      return next(
        new AppError(415, 'Declared Content-Type does not match the actual image file signature.', {
          code: 'MIME_MISMATCH'
        })
      );
    }

    req.uploadedImage = {
      buffer: req.file.buffer,
      mimeType: detected.mimeType,
      ext: detected.ext,
      size: req.file.buffer.length
    };

    return next();
  });
};

module.exports = {
  uploadSingleImage,
  detectImageFormat,
  ALLOWED_MIME_TYPES
};
