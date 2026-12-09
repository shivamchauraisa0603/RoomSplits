const multer = require('multer');
const { AppError } = require('../utils/appError.util');
const { ErrorCode } = require('../constants/errorCodes');

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

const storage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new AppError(`File type ${file.mimetype} not allowed`, 400, ErrorCode.FILE_TYPE_NOT_ALLOWED));
  }
};

// For property photos — max 10MB (frontend auto-compresses large camera images)
const photoUpload = multer({ storage, fileFilter, limits: { fileSize: 10 * 1024 * 1024 } });

// For documents (ID, agreements, evidence) — max 10MB
const documentUpload = multer({ storage, fileFilter, limits: { fileSize: 10 * 1024 * 1024 } });

module.exports = { photoUpload, documentUpload };
