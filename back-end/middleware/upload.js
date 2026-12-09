import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Local fallback for when Cloudinary env vars are missing (offline/dev).
// Files land in public/uploads and are served by the /static route in app.js.
export const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads');
const UPLOAD_URL_PREFIX = '/static/uploads';

// Cloudinary Free plan caps images at 10 MB; keep Multer in sync.
export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

// Give every file a unique name so two clubs uploading "flyer.png" don't overwrite each other.
export function makeFilename(originalName) {
  const extension = path.extname(originalName).toLowerCase();
  const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
  return `flyer-${unique}${extension}`;
}

// Always buffer in memory so we can choose Cloudinary vs disk at request time
// (dotenv may load after this module is first imported).
export const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: imageFileFilter,
  limits: { fileSize: MAX_FILE_SIZE },
});

// Only accept image types the front-end can preview and display.
export function imageFileFilter(req, file, cb) {
  if (ALLOWED_TYPES.includes(file.mimetype)) {
    cb(null, true);
    return;
  }
  const error = new Error('Only JPEG, PNG, GIF, or WebP images can be uploaded.');
  error.code = 'INVALID_FILE_TYPE';
  cb(error);
}

// Public URL the front-end can put in an <img src>.
export function fileUrl(file) {
  if (file?.secure_url) {
    return file.secure_url;
  }
  return `${UPLOAD_URL_PREFIX}/${file.filename}`;
}

function saveToLocalDisk(file) {
  const filename = makeFilename(file.originalname);
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), file.buffer);
  file.filename = filename;
  return file;
}

async function saveToCloudinary(file) {
  configureCloudinary();
  const publicId = path.parse(makeFilename(file.originalname)).name;
  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'flier',
        public_id: publicId,
        resource_type: 'image',
      },
      (err, uploaded) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(uploaded);
      }
    );
    stream.end(file.buffer);
  });

  file.secure_url = result.secure_url;
  file.filename = result.public_id;
  file.cloudinary = result;
  return file;
}

/**
 * Persist a Multer memory file to Cloudinary (when configured) or local disk.
 * Mutates `req.file` so route handlers can call fileUrl().
 */
export async function persistUploadedImage(req, res, next) {
  if (!req.file) {
    next();
    return;
  }

  try {
    if (isCloudinaryConfigured()) {
      await saveToCloudinary(req.file);
    } else {
      saveToLocalDisk(req.file);
    }
    next();
  } catch (err) {
    err.code = 'CLOUDINARY_UPLOAD_FAILED';
    next(err);
  }
}
