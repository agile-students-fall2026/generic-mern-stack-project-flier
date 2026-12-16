import { use, expect } from 'chai';
import { default as chaiHttp, request } from 'chai-http';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import app from '../app.js';
import Notification from '../models/Notification.js';
import Organization from '../models/Organization.js';
import User from '../models/User.js';

use(chaiHttp);

const SECRET = 'test-jwt-secret';
const validUser = { username: 'testuser', email: 'test@example.com', password: 'password123' };

// The User model is stubbed so these tests never touch the real database.
describe('Auth API Routes', () => {
  const { findOne, findById, create, exists } = User;
  const originalOrganizationFind = Organization.find;
  const originalNotificationDeleteMany = Notification.deleteMany;
  const { error } = console;
  let createdWith;

  before(() => {
    process.env.JWT_SECRET = SECRET;
  });

  beforeEach(() => {
    createdWith = null;
    User.findOne = async () => null;
    User.create = async data => {
      createdWith = data;
      return new User(data);
    };
    console.error = () => {}; // routes log caught errors; keep test output clean
  });

  afterEach(() => {
    Object.assign(User, { findOne, findById, create, exists });
    Organization.find = originalOrganizationFind;
    Notification.deleteMany = originalNotificationDeleteMany;
    console.error = error;
  });

  describe('POST /api/auth/register', () => {
    const register = body => request.execute(app).post('/api/auth/register').send(body);

    it('creates a user and returns a token without the password', async () => {
      const res = await register(validUser);

      expect(res).to.have.status(201);
      expect(res.body.user).to.include({ username: 'testuser', email: 'test@example.com' });
      expect(res.body.user).to.not.have.property('password');
      expect(jwt.verify(res.body.token, SECRET).sub).to.equal(res.body.user.id);
    });

    it('saves a bcrypt hash and a normalized email', async () => {
      await register({ ...validUser, email: '  Test@Example.COM ' });

      expect(createdWith.email).to.equal('test@example.com');
      expect(createdWith.password).to.not.equal(validUser.password);
      expect(await bcrypt.compare(validUser.password, createdWith.password)).to.equal(true);
    });

    it('rejects a missing username', async () => {
      const res = await register({ ...validUser, username: '   ' });

      expect(res).to.have.status(400);
      expect(res.body.message).to.equal('Username is required.');
    });

    it('rejects an invalid email', async () => {
      const res = await register({ ...validUser, email: 'not-an-email' });

      expect(res).to.have.status(400);
      expect(res.body.message).to.equal('A valid email is required.');
    });

    it('rejects a password shorter than 8 characters', async () => {
      const res = await register({ ...validUser, password: 'short' });

      expect(res).to.have.status(400);
      expect(res.body.message).to.equal('Password must be at least 8 characters.');
    });

    it('returns 409 when the email is already registered', async () => {
      User.findOne = async () => new User(validUser);

      const res = await register(validUser);

      expect(res).to.have.status(409);
      expect(createdWith).to.equal(null);
    });

    it('returns 409 when the unique index rejects a concurrent duplicate', async () => {
      User.create = async () => {
        throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 });
      };

      const res = await register(validUser);

      expect(res).to.have.status(409);
    });

    it('returns 500 when something unexpected fails', async () => {
      User.create = async () => {
        throw new Error('db down');
      };

      const res = await register(validUser);

      expect(res).to.have.status(500);
    });
  });

  describe('POST /api/auth/login', () => {
    const login = body => request.execute(app).post('/api/auth/login').send(body);

    beforeEach(async () => {
      const storedUser = new User({ ...validUser, password: await bcrypt.hash('password123', 4) });
      User.findOne = async query => (query.email === storedUser.email ? storedUser : null);
    });

    it('returns a token and the user for correct credentials', async () => {
      const res = await login({ email: 'test@example.com', password: 'password123' });

      expect(res).to.have.status(200);
      expect(res.body.user).to.include({ username: 'testuser', email: 'test@example.com' });
      expect(res.body.user).to.not.have.property('password');
      expect(jwt.verify(res.body.token, SECRET).sub).to.equal(res.body.user.id);
    });

    it('returns 401 for a wrong password', async () => {
      const res = await login({ email: 'test@example.com', password: 'wrong-password' });

      expect(res).to.have.status(401);
      expect(res.body).to.not.have.property('token');
    });

    it('returns the same 401 message for an unknown email', async () => {
      const wrongPassword = await login({ email: 'test@example.com', password: 'wrong-password' });
      const unknownEmail = await login({ email: 'nobody@example.com', password: 'password123' });

      expect(unknownEmail).to.have.status(401);
      expect(unknownEmail.body).to.deep.equal(wrongPassword.body);
    });

    it('rejects an invalid email', async () => {
      const res = await login({ email: 'not-an-email', password: 'password123' });

      expect(res).to.have.status(400);
    });

    it('rejects a missing password', async () => {
      const res = await login({ email: 'test@example.com' });

      expect(res).to.have.status(400);
    });
  });

  describe('GET /api/auth/me', () => {
    const me = token => {
      const req = request.execute(app).get('/api/auth/me');
      return token ? req.set('Authorization', `Bearer ${token}`) : req;
    };
    let storedUser;

    beforeEach(() => {
      storedUser = new User(validUser);
      User.findById = async id => (id === String(storedUser._id) ? storedUser : null);
      // requireAuth checks that the signed-in user still exists.
      User.exists = async ({ _id }) => (String(_id) === String(storedUser._id) ? { _id } : null);
    });

    it('returns the signed-in user without the password', async () => {
      const token = jwt.sign({ sub: String(storedUser._id) }, SECRET);

      const res = await me(token);

      expect(res).to.have.status(200);
      expect(res.body.user).to.include({ username: 'testuser', email: 'test@example.com' });
      expect(res.body.user).to.not.have.property('password');
    });

    it('returns 401 without a token', async () => {
      const res = await me();

      expect(res).to.have.status(401);
    });

    it('returns 401 for a token signed with the wrong secret', async () => {
      const res = await me(jwt.sign({ sub: String(storedUser._id) }, 'wrong-secret'));

      expect(res).to.have.status(401);
    });

    it('returns 401 for an expired token', async () => {
      const res = await me(jwt.sign({ sub: String(storedUser._id) }, SECRET, { expiresIn: -10 }));

      expect(res).to.have.status(401);
    });

    it('returns 401 when the user no longer exists', async () => {
      const res = await me(jwt.sign({ sub: 'someone-else' }, SECRET));

      expect(res).to.have.status(401);
    });
  });

  describe('PATCH /api/auth/profile', () => {
    let storedUser;
    const updateProfile = body => request.execute(app)
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${jwt.sign({ sub: String(storedUser._id) }, SECRET)}`)
      .send(body);

    beforeEach(() => {
      storedUser = new User(validUser);
      storedUser.save = async () => storedUser;
      User.findById = async id => (String(id) === String(storedUser._id) ? storedUser : null);
      User.exists = async ({ _id }) => (String(_id) === String(storedUser._id) ? { _id } : null);
      User.findOne = async () => null;
    });

    it('updates and normalizes the signed-in user’s profile fields', async () => {
      const response = await updateProfile({
        username: '  New Name  ',
        email: '  NEW@EXAMPLE.COM ',
        profilePicture: '/static/new-avatar.png',
      });

      expect(response).to.have.status(200);
      expect(response.body.user).to.include({
        username: 'New Name',
        email: 'new@example.com',
        profilePicture: '/static/new-avatar.png',
      });
    });

    it('removes the profile picture when it is set to an empty string', async () => {
      storedUser.profilePicture = '/static/old-avatar.png';

      const response = await updateProfile({ profilePicture: '' });

      expect(response).to.have.status(200);
      expect(response.body.user.profilePicture).to.equal('');
    });

    it('rejects a profile picture that is not a string', async () => {
      const response = await updateProfile({ profilePicture: 42 });

      expect(response).to.have.status(400);
    });

    it('rejects empty profile updates', async () => {
      const response = await updateProfile({ username: '  ' });

      expect(response).to.have.status(400);
      expect(response.body.message).to.equal('Username cannot be empty.');
    });

    it('rejects invalid email addresses', async () => {
      const response = await updateProfile({ email: 'invalid' });

      expect(response).to.have.status(400);
      expect(response.body.message).to.equal('Enter a valid email address.');
    });

    it('requires at least one profile field', async () => {
      const response = await updateProfile({});

      expect(response).to.have.status(400);
      expect(response.body.message).to.equal('Provide a profile field to update.');
    });

    it('rejects a username already used by another account', async () => {
      User.findOne = async () => ({ username: 'taken-name', email: 'other@example.com' });

      const response = await updateProfile({ username: 'taken-name' });

      expect(response).to.have.status(409);
      expect(response.body.message).to.equal('That username is already taken.');
    });

    it('returns 404 when the user cannot be found', async () => {
      User.findById = async () => null;

      const response = await updateProfile({ username: 'New Name' });

      expect(response).to.have.status(404);
    });
  });

  describe('DELETE /api/auth/me', () => {
    it('cleans up memberships, admin requests, and notifications before deleting the user', async () => {
      const adminUser = new User(validUser);
      let userDeleted = false;
      adminUser.deleteOne = async () => { userDeleted = true; };
      User.findById = async () => adminUser;
      User.exists = async ({ _id }) => (String(_id) === String(adminUser._id) ? { _id } : null);

      const organizationWithRemainingMembers = new Organization({
        name: 'Club One',
        email: 'one@nyu.edu',
        members: [
          { userId: adminUser._id, role: 'admin' },
          { userId: new User(validUser)._id, role: 'viewer' },
        ],
        adminRequests: [
          { userId: adminUser._id, status: 'pending' },
          { userId: new User(validUser)._id, status: 'rejected', resolvedBy: adminUser._id },
        ],
      });
      let savedOrganization = false;
      organizationWithRemainingMembers.save = async () => { savedOrganization = true; };
      const organizationWithoutMembers = new Organization({
        name: 'Club Two',
        email: 'two@nyu.edu',
        members: [{ userId: adminUser._id, role: 'admin' }],
      });
      organizationWithoutMembers.save = async () => {};

      Organization.find = async () => [organizationWithRemainingMembers, organizationWithoutMembers];
      let notificationDeleteFilter;
      Notification.deleteMany = async filter => { notificationDeleteFilter = filter; };

      const response = await request.execute(app)
        .delete('/api/auth/me')
        .set('Authorization', `Bearer ${jwt.sign({ sub: String(adminUser._id) }, SECRET)}`);

      expect(response).to.have.status(200);
      expect(userDeleted).to.equal(true);
      expect(savedOrganization).to.equal(true);
      expect(organizationWithRemainingMembers.members[0].role).to.equal('admin');
      expect(organizationWithRemainingMembers.adminRequests).to.have.lengthOf(1);
      expect(organizationWithRemainingMembers.adminRequests[0].resolvedBy).to.equal(null);
      expect(organizationWithoutMembers.members).to.have.lengthOf(0);
      expect(String(notificationDeleteFilter.userId)).to.equal(String(adminUser._id));
    });

    it('returns 401 when the account no longer exists', async () => {
      const userId = new User(validUser)._id;
      User.exists = async ({ _id }) => (String(_id) === String(userId) ? { _id } : null);
      User.findById = async () => null;

      const response = await request.execute(app)
        .delete('/api/auth/me')
        .set('Authorization', `Bearer ${jwt.sign({ sub: String(userId) }, SECRET)}`);

      expect(response).to.have.status(401);
    });
  });
});
