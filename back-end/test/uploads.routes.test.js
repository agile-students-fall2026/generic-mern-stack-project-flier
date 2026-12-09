import fs from 'fs';
import path from 'path';
import { use, expect } from 'chai';
import { default as chaiHttp, request } from 'chai-http';
import jwt from 'jsonwebtoken';
import app from '../app.js';
import User from '../models/User.js';
import { UPLOAD_DIR, MAX_FILE_SIZE } from '../middleware/upload.js';

use(chaiHttp);

// Uploads require a signed-in user, so each request sends a test login token.
const SECRET = 'test-jwt-secret';
const authHeader = () => ({
  Authorization: `Bearer ${jwt.sign({ sub: 'upload-test-user' }, SECRET)}`,
});

// A real 1x1 PNG, so we don't need image files checked into the repo.
const tinyPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

describe('POST /api/uploads', () => {
  const savedFiles = [];
  const { exists } = User;
  const previousCloudinary = {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  };

  before(() => {
    process.env.JWT_SECRET = SECRET;
    // Force local-disk fallback so these tests never call Cloudinary.
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;
    // requireAuth checks that the signed-in user still exists; fake it so no database is needed.
    User.exists = async () => ({ _id: 'upload-test-user' });
  });

  // Delete anything the tests uploaded so public/uploads stays clean.
  after(() => {
    User.exists = exists;
    if (previousCloudinary.cloudName === undefined) {
      delete process.env.CLOUDINARY_CLOUD_NAME;
    } else {
      process.env.CLOUDINARY_CLOUD_NAME = previousCloudinary.cloudName;
    }
    if (previousCloudinary.apiKey === undefined) {
      delete process.env.CLOUDINARY_API_KEY;
    } else {
      process.env.CLOUDINARY_API_KEY = previousCloudinary.apiKey;
    }
    if (previousCloudinary.apiSecret === undefined) {
      delete process.env.CLOUDINARY_API_SECRET;
    } else {
      process.env.CLOUDINARY_API_SECRET = previousCloudinary.apiSecret;
    }
    savedFiles
      .filter(Boolean)
      .forEach(name => fs.rmSync(path.join(UPLOAD_DIR, name), { force: true }));
  });

  it('saves an image and returns its URL', async () => {
    const res = await request
      .execute(app)
      .post('/api/uploads')
      .set(authHeader())
      .attach('image', tinyPng, { filename: 'flyer.png', contentType: 'image/png' });

    expect(res).to.have.status(201);
    expect(res.body).to.include({ originalName: 'flyer.png', mimetype: 'image/png' });
    expect(res.body.url).to.equal(`/static/uploads/${res.body.filename}`);
    expect(fs.existsSync(path.join(UPLOAD_DIR, res.body.filename))).to.equal(true);
    savedFiles.push(res.body.filename);
  });

  it('serves the uploaded image from its URL', async () => {
    const upload = await request
      .execute(app)
      .post('/api/uploads')
      .set(authHeader())
      .attach('image', tinyPng, { filename: 'flyer.png', contentType: 'image/png' });
    savedFiles.push(upload.body.filename);

    const res = await request.execute(app).get(upload.body.url);
    expect(res).to.have.status(200);
    expect(res).to.have.header('content-type', 'image/png');
  });

  it('returns 401 without a login token', async () => {
    const res = await request
      .execute(app)
      .post('/api/uploads')
      .attach('image', tinyPng, { filename: 'flyer.png', contentType: 'image/png' });

    expect(res).to.have.status(401);
    expect(res.body.message).to.equal('Authentication required.');
  });

  it('returns 400 when no image is sent', async () => {
    const res = await request.execute(app).post('/api/uploads').set(authHeader());
    expect(res).to.have.status(400);
    expect(res.body.error).to.equal('Please upload a flyer image.');
  });

  it('returns 400 for a file that is not an image', async () => {
    const res = await request
      .execute(app)
      .post('/api/uploads')
      .set(authHeader())
      .attach('image', Buffer.from('hello'), { filename: 'notes.txt', contentType: 'text/plain' });

    expect(res).to.have.status(400);
    expect(res.body.error).to.include('Only JPEG, PNG, GIF, or WebP');
  });

  it('returns 400 when the image is sent under the wrong field name', async () => {
    const res = await request
      .execute(app)
      .post('/api/uploads')
      .set(authHeader())
      .attach('photo', tinyPng, { filename: 'flyer.png', contentType: 'image/png' });

    expect(res).to.have.status(400);
  });

  it('returns 413 for an image over the size limit', async () => {
    const tooBig = Buffer.alloc(MAX_FILE_SIZE + 1);
    const res = await request
      .execute(app)
      .post('/api/uploads')
      .set(authHeader())
      .attach('image', tooBig, { filename: 'huge.png', contentType: 'image/png' });

    expect(res).to.have.status(413);
    expect(res.body.error).to.include('10 MB');
  });
});
