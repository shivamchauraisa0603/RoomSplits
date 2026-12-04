const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const cloudinary = require('../config/cloudinary');
const { env } = require('../config/env');
const { AppError } = require('./appError.util');
const { ErrorCode } = require('../constants/errorCodes');

const LOCAL_UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

const isLocalStorage = () => env.NODE_ENV === 'development' && !env.CLOUDINARY_CLOUD_NAME;

const detectExtension = (buffer) => {
  if (!buffer || buffer.length < 4) return 'bin';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.slice(0, 4).toString('ascii') === '%PDF') return 'pdf';
  if (buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP') return 'webp';
  return 'bin';
};

const uploadToCloudinary = (buffer, folder, isPrivate = false) => {
  if (isLocalStorage()) {
    const safeFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, '_');
    const targetDir = path.join(LOCAL_UPLOADS_DIR, safeFolder);
    fs.mkdirSync(targetDir, { recursive: true });
    const ext = detectExtension(buffer);
    const fileName = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(targetDir, fileName), buffer);
    const relPath = `${safeFolder}/${fileName}`;
    return Promise.resolve({
      publicId: `local:${relPath}`,
      secureUrl: `/uploads/${relPath}`,
      format: ext,
      bytes: buffer.length,
    });
  }

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        type: isPrivate ? 'authenticated' : 'upload',
        resource_type: 'auto',
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'pdf'],
      },
      (error, result) => {
        if (error || !result) {
          reject(new AppError('File upload failed', 500, ErrorCode.FILE_UPLOAD_FAILED));
          return;
        }
        resolve({
          publicId: result.public_id,
          secureUrl: result.secure_url,
          format: result.format,
          bytes: result.bytes,
        });
      },
    );
    uploadStream.end(buffer);
  });
};

const deleteFromCloudinary = async (publicId) => {
  if (publicId.startsWith('local:')) {
    const filePath = path.join(LOCAL_UPLOADS_DIR, publicId.slice('local:'.length));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    return;
  }
  await cloudinary.uploader.destroy(publicId);
};

const getSignedUrl = (publicId, expiresInSeconds = 900) => {
  if (!publicId) return null;
  if (publicId.startsWith('http://') || publicId.startsWith('https://')) {
    return publicId;
  }
  if (publicId.startsWith('local:')) {
    return `/uploads/${publicId.slice('local:'.length)}`;
  }
  return cloudinary.url(publicId, {
    type: 'authenticated',
    sign_url: true,
    expires_at: Math.floor(Date.now() / 1000) + expiresInSeconds,
  });
};

module.exports = { uploadToCloudinary, deleteFromCloudinary, getSignedUrl, LOCAL_UPLOADS_DIR };
