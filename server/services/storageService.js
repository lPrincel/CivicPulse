const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const { getEnv } = require('../config/env');
const AppError = require('../utils/AppError');

const localDiskAdapter = {
  provider: 'local',
  async upload({ buffer, mimeType, ext, size }) {
    const { uploadDirPath } = getEnv();
    await fs.mkdir(uploadDirPath, { recursive: true });

    const filename = `${crypto.randomUUID()}.${ext}`;
    const targetPath = path.join(uploadDirPath, filename);

    // Ensure resolved target stays strictly inside uploadDirPath
    if (path.dirname(targetPath) !== uploadDirPath) {
      throw new AppError(400, 'Invalid upload destination path.', { code: 'INVALID_UPLOAD_PATH' });
    }

    await fs.writeFile(targetPath, buffer, { flag: 'wx' });

    return {
      url: `/uploads/${filename}`,
      filename,
      mimeType,
      size,
      provider: 'local'
    };
  }
};

const cloudinaryAdapter = {
  provider: 'cloudinary',
  async upload({ buffer, mimeType, ext, size }) {
    const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = getEnv();
    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
      throw new AppError(500, 'Cloudinary storage credentials are not configured.', {
        code: 'STORAGE_MISCONFIGURED'
      });
    }

    const publicId = crypto.randomUUID();
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'civicpulse';
    const sigPayload = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${CLOUDINARY_API_SECRET}`;
    const signature = crypto.createHash('sha1').update(sigPayload).digest('hex');

    const form = new FormData();
    form.append('file', new Blob([buffer], { type: mimeType }), `${publicId}.${ext}`);
    form.append('api_key', CLOUDINARY_API_KEY);
    form.append('timestamp', String(timestamp));
    form.append('folder', folder);
    form.append('public_id', publicId);
    form.append('signature', signature);

    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUDINARY_CLOUD_NAME)}/image/upload`;
    const response = await fetch(endpoint, { method: 'POST', body: form });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new AppError(502, `Cloudinary upload failed (${response.status}): ${errorText.slice(0, 200)}`, {
        code: 'STORAGE_UPLOAD_FAILED'
      });
    }

    const data = await response.json();
    return {
      url: data.secure_url,
      filename: `${publicId}.${ext}`,
      mimeType,
      size,
      provider: 'cloudinary'
    };
  }
};

const s3Adapter = {
  provider: 's3',
  async upload({ buffer, mimeType, ext, size }) {
    const { AWS_REGION, S3_BUCKET, S3_PUBLIC_BASE_URL } = getEnv();
    if (!AWS_REGION || !S3_BUCKET) {
      throw new AppError(500, 'S3 storage requires AWS_REGION and S3_BUCKET.', {
        code: 'STORAGE_MISCONFIGURED'
      });
    }

    let s3Sdk;
    try {
      // Optional dependency — only loaded when STORAGE_PROVIDER=s3
      s3Sdk = require('@aws-sdk/client-s3');
    } catch {
      throw new AppError(500, 'Install @aws-sdk/client-s3 to use STORAGE_PROVIDER=s3.', {
        code: 'STORAGE_DRIVER_MISSING'
      });
    }

    const { S3Client, PutObjectCommand } = s3Sdk;
    const filename = `${crypto.randomUUID()}.${ext}`;
    const key = `issues/${filename}`;
    const client = new S3Client({ region: AWS_REGION });

    await client.send(
      new PutObjectCommand({
        Bucket: S3_BUCKET,
        Key: key,
        Body: buffer,
        ContentType: mimeType,
        CacheControl: 'public, max-age=604800, immutable'
      })
    );

    const baseUrl = S3_PUBLIC_BASE_URL
      ? S3_PUBLIC_BASE_URL.replace(/\/+$/, '')
      : `https://${S3_BUCKET}.s3.${AWS_REGION}.amazonaws.com`;

    return {
      url: `${baseUrl}/${key}`,
      filename,
      mimeType,
      size,
      provider: 's3'
    };
  }
};

const ADAPTERS = {
  local: localDiskAdapter,
  cloudinary: cloudinaryAdapter,
  s3: s3Adapter
};

const getStorageAdapter = (providerOverride) => {
  const provider = providerOverride || getEnv().STORAGE_PROVIDER;
  const adapter = ADAPTERS[provider];
  if (!adapter) {
    throw new AppError(500, `Unsupported storage provider: ${provider}`, {
      code: 'STORAGE_MISCONFIGURED'
    });
  }
  return adapter;
};

const uploadImage = async (fileMeta) => {
  const adapter = getStorageAdapter();
  return adapter.upload(fileMeta);
};

module.exports = {
  uploadImage,
  getStorageAdapter,
  localDiskAdapter,
  cloudinaryAdapter,
  s3Adapter
};
