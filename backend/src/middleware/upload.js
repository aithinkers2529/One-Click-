const path = require('path');
const fs = require('fs');
const os = require('os');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const env = require('../config/env');
const { AppError } = require('./errorHandler');

const uploadDir = process.env.VERCEL
  ? path.join(os.tmpdir(), 'secscan-uploads')
  : path.resolve(__dirname, '../../uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname).toLowerCase() === '.zip' ? '.zip' : '';
    cb(null, `${uuidv4()}${safeExt}`);
  },
});

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  const allowedMimes = [
    'application/zip',
    'application/x-zip-compressed',
    'multipart/x-zip',
    'application/octet-stream',
  ];

  if (ext !== '.zip') {
    return cb(new AppError('Only .zip archives are accepted.', 400, 'INVALID_FILE_TYPE'));
  }

  if (file.mimetype && !allowedMimes.includes(file.mimetype)) {
    return cb(new AppError(`Unsupported MIME type: ${file.mimetype}. Expected a ZIP file.`, 400, 'INVALID_MIME_TYPE'));
  }

  cb(null, true);
}

const uploadZip = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.maxUploadSizeMb * 1024 * 1024,
    files: 1,
  },
});

module.exports = { uploadZip, uploadDir };
