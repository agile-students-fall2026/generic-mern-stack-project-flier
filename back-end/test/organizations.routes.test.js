import { use, expect } from 'chai';
import { default as chaiHttp, request } from 'chai-http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import app from '../app.js';
import Notification from '../models/Notification.js';
import Flyer from '../models/Flyer.js';
import Organization from '../models/Organization.js';
import User from '../models/User.js';

use(chaiHttp);

const SECRET = 'test-jwt-secret';
const newId = () => new mongoose.Types.ObjectId().toString();
const ids = {
  admin: newId(),
  member: newId(),
  otherAdmin: newId(),
  outsider: newId(),
  studentAdmin: newId(),
  organization: newId(),
  request: newId(),
  flyer: newId(),
};

const auth = userId => ({
  Authorization: `Bearer ${jwt.sign({ sub: userId }, SECRET)}`,
});

const originals = {
  organizationFindById: Organization.findById,
  organizationCreate: Organization.create,
  organizationDeleteOne: Organization.deleteOne,
  flyerFind: Flyer.find,
  flyerDeleteMany: Flyer.deleteMany,
  userExists: User.exists,
  userFindById: User.findById,
  userUpdateMany: User.updateMany,
  notificationInsertMany: Notification.insertMany,
  notificationDeleteMany: Notification.deleteMany,
  consoleError: console.error,
};

let organizations;
let notifications;
let clearedNotificationFilter;
let deletedOrganizationFilter;
let deletedFlyerFilter;
let cleanedUserUpdate;
let failSave;
let failNotification;

function makeOrganization({
  id = ids.organization,
  name = 'NYU Tech Club',
  members = [
    { userId: ids.admin, role: 'admin' },
    { userId: ids.otherAdmin, role: 'admin' },
    { userId: ids.member, role: 'viewer' },
  ],
  requests = [],
} = {}) {
  const organization = new Organization({
    _id: id,
    name,
    email: 'techclub@nyu.edu',
    members,
    adminRequests: requests,
  });
  organization.save = async () => {
    if (failSave) throw new Error('database unavailable');
    return organization;
  };
  organization.populate = async () => organization;
  return organization;
}

function resetDatabase() {
  failSave = false;
  failNotification = false;
  notifications = [];
  clearedNotificationFilter = null;
  deletedOrganizationFilter = null;
  deletedFlyerFilter = null;
  cleanedUserUpdate = null;
  organizations = {
    [ids.organization]: makeOrganization({
      requests: [{
        _id: ids.request,
        userId: ids.member,
        status: 'pending',
        createdAt: new Date('2026-12-01T12:00:00Z'),
      }],
    }),
  };

  Organization.findById = async id => organizations[String(id)] ?? null;
  Organization.create = async fields => makeOrganization({ ...fields, id: newId() });
  User.exists = async ({ _id }) => ([ids.admin, ids.otherAdmin, ids.member, ids.outsider, ids.studentAdmin].includes(String(_id)) ? { _id } : null);
  User.findById = async id => (String(id) === ids.outsider
    ? null
    : { _id: id, accountType: [ids.member, ids.studentAdmin].includes(String(id)) ? 'student' : 'club' });
  Organization.deleteOne = async filter => {
    deletedOrganizationFilter = filter;
    delete organizations[String(filter._id)];
    return { deletedCount: 1 };
  };
  Flyer.find = () => ({ select: async () => [{ _id: ids.flyer }] });
  Flyer.deleteMany = async filter => {
    deletedFlyerFilter = filter;
    return { deletedCount: 1 };
  };
  User.updateMany = async (filter, update) => {
    cleanedUserUpdate = { filter, update };
    return { modifiedCount: 1 };
  };
  Notification.insertMany = async notificationDocs => {
    if (failNotification) throw new Error('database unavailable');
    notifications.push(...notificationDocs);
    return notificationDocs;
  };
  Notification.deleteMany = async filter => {
    clearedNotificationFilter = filter;
    const before = notifications.length;
    notifications = notifications.filter(notification =>
      String(notification.organizationId) !== String(filter.organizationId)
      || String(notification.adminRequestId) !== String(filter.adminRequestId)
      || notification.type !== filter.type
    );
    return { deletedCount: before - notifications.length };
  };
  console.error = () => {};
}

describe('Organization API Routes', () => {
  before(() => {
    process.env.JWT_SECRET = SECRET;
  });

  beforeEach(resetDatabase);

  afterEach(() => {
    Organization.findById = originals.organizationFindById;
    Organization.create = originals.organizationCreate;
    User.exists = originals.userExists;
    User.findById = originals.userFindById;
    User.updateMany = originals.userUpdateMany;
    Organization.deleteOne = originals.organizationDeleteOne;
    Flyer.find = originals.flyerFind;
    Flyer.deleteMany = originals.flyerDeleteMany;
    Notification.insertMany = originals.notificationInsertMany;
    Notification.deleteMany = originals.notificationDeleteMany;
    console.error = originals.consoleError;
  });

  describe('POST /api/organizations', () => {
    it('creates an organization with its creator as admin', async () => {
      const response = await request.execute(app)
        .post('/api/organizations')
        .set(auth(ids.admin))
        .send({ name: ' New Club ', email: 'new@nyu.edu' });

      expect(response).to.have.status(201);
      expect(response.body.organization.members[0]).to.include({ role: 'admin' });
      expect(String(response.body.organization.members[0].userId)).to.equal(ids.admin);
    });

    it('rejects missing organization name or email', async () => {
      const response = await request.execute(app)
        .post('/api/organizations')
        .set(auth(ids.admin))
        .send({ name: 'Club' });

      expect(response).to.have.status(400);
    });

    it('rejects a creator account that no longer exists', async () => {
      const response = await request.execute(app)
        .post('/api/organizations')
        .set(auth(ids.outsider))
        .send({ name: 'Club', email: 'club@nyu.edu' });

      expect(response).to.have.status(401);
    });
  });

  describe('POST /api/organizations/:id/admin-requests', () => {
    it('creates one request for a non-admin member', async () => {
      organizations[ids.organization].adminRequests.splice(0);

      const response = await request.execute(app)
        .post(`/api/organizations/${ids.organization}/admin-requests`)
        .set(auth(ids.member));

      expect(response).to.have.status(201);
      expect(response.body.request.status).to.equal('pending');
      expect(String(response.body.request.userId)).to.equal(ids.member);
      expect(notifications).to.have.lengthOf(2);
      expect(notifications.map(notification => String(notification.userId))).to.have.members([ids.admin, ids.otherAdmin]);
      expect(notifications.every(notification => notification.type === 'admin_request')).to.equal(true);
      const savedRequestId = response.body.request.id ?? response.body.request._id;
      expect(notifications.every(notification => String(notification.adminRequestId) === String(savedRequestId))).to.equal(true);
    });

    it('returns an existing request instead of creating a duplicate', async () => {
      const response = await request.execute(app)
        .post(`/api/organizations/${ids.organization}/admin-requests`)
        .set(auth(ids.member));

      expect(response).to.have.status(200);
      expect(response.body.request._id).to.equal(ids.request);
    });

    it('rejects requests from an organization admin', async () => {
      const response = await request.execute(app)
        .post(`/api/organizations/${ids.organization}/admin-requests`)
        .set(auth(ids.admin));

      expect(response).to.have.status(409);
    });

    it('returns 400 for an invalid organization ID', async () => {
      const response = await request.execute(app)
        .post('/api/organizations/not-an-id/admin-requests')
        .set(auth(ids.member));

      expect(response).to.have.status(400);
    });
  });

  describe('GET /api/organizations/:id/admin-requests', () => {
    it('returns only pending requests to an admin', async () => {
      organizations[ids.organization].adminRequests.push({
        userId: ids.outsider,
        status: 'rejected',
      });

      const response = await request.execute(app)
        .get(`/api/organizations/${ids.organization}/admin-requests`)
        .set(auth(ids.admin));

      expect(response).to.have.status(200);
      expect(response.body.requests).to.have.lengthOf(1);
      expect(response.body.requests[0].status).to.equal('pending');
    });

    it('returns only the signed-in user’s requests to non-admins', async () => {
      const response = await request.execute(app)
        .get(`/api/organizations/${ids.organization}/admin-requests`)
        .set(auth(ids.member));

      expect(response).to.have.status(200);
      expect(response.body.requests).to.have.lengthOf(1);
      expect(String(response.body.requests[0].userId)).to.equal(ids.member);
    });
  });

  describe('PATCH /api/organizations/:id/admin-requests/:requestId', () => {
    it('approves a request, grants admin access, and notifies the requester', async () => {
      const response = await request.execute(app)
        .patch(`/api/organizations/${ids.organization}/admin-requests/${ids.request}`)
        .set(auth(ids.admin))
        .send({ status: 'approved' });

      expect(response).to.have.status(200);
      expect(response.body.status).to.equal('approved');
      expect(organizations[ids.organization].members.find(member => String(member.userId) === ids.member).role)
        .to.equal('admin');
      expect(notifications[0].title).to.equal('Admin Request Approved');
      expect(notifications[0].type).to.equal('admin_response');
      expect(String(notifications[0].userId)).to.equal(ids.member);
      expect(clearedNotificationFilter).to.include({ type: 'admin_request' });
      expect(String(clearedNotificationFilter.adminRequestId)).to.equal(ids.request);
    });

    it('rejects a request and sends the requester a notification', async () => {
      const response = await request.execute(app)
        .patch(`/api/organizations/${ids.organization}/admin-requests/${ids.request}`)
        .set(auth(ids.admin))
        .send({ status: 'rejected' });

      expect(response).to.have.status(200);
      expect(response.body.status).to.equal('rejected');
      expect(notifications[0].title).to.equal('Admin Request Rejected');
    });

    it('allows only an organization admin to resolve requests', async () => {
      const response = await request.execute(app)
        .patch(`/api/organizations/${ids.organization}/admin-requests/${ids.request}`)
        .set(auth(ids.member))
        .send({ status: 'approved' });

      expect(response).to.have.status(403);
    });

    it('rejects invalid resolution statuses', async () => {
      const response = await request.execute(app)
        .patch(`/api/organizations/${ids.organization}/admin-requests/${ids.request}`)
        .set(auth(ids.admin))
        .send({ status: 'pending' });

      expect(response).to.have.status(400);
    });
  });

  describe('PATCH /api/organizations/:id', () => {
    it('updates an organization for an admin', async () => {
      const response = await request.execute(app)
        .patch(`/api/organizations/${ids.organization}`)
        .set(auth(ids.admin))
        .send({ name: '  New Club Name  ', description: 'Updated description' });

      expect(response).to.have.status(200);
      expect(response.body.organization.name).to.equal('New Club Name');
      expect(response.body.organization.description).to.equal('Updated description');
    });

    it('denies updates from non-admin members', async () => {
      const response = await request.execute(app)
        .patch(`/api/organizations/${ids.organization}`)
        .set(auth(ids.member))
        .send({ name: 'New Club Name' });

      expect(response).to.have.status(403);
    });

    it('rejects an empty organization name', async () => {
      const response = await request.execute(app)
        .patch(`/api/organizations/${ids.organization}`)
        .set(auth(ids.admin))
        .send({ name: ' ' });

      expect(response).to.have.status(400);
    });

    it('updates only the logo for an admin', async () => {
      const response = await request.execute(app)
        .patch(`/api/organizations/${ids.organization}`)
        .set(auth(ids.admin))
        .send({ logo: ' /static/uploads/new-logo.png ' });

      expect(response).to.have.status(200);
      expect(response.body.organization.logo).to.equal('/static/uploads/new-logo.png');
      expect(response.body.organization.name).to.equal('NYU Tech Club');
    });

    it('removes the logo when it is set to an empty string', async () => {
      organizations[ids.organization].logo = '/static/uploads/old-logo.png';

      const response = await request.execute(app)
        .patch(`/api/organizations/${ids.organization}`)
        .set(auth(ids.admin))
        .send({ logo: '' });

      expect(response).to.have.status(200);
      expect(response.body.organization.logo).to.equal('');
    });

    it('denies logo changes from non-admin members', async () => {
      const response = await request.execute(app)
        .patch(`/api/organizations/${ids.organization}`)
        .set(auth(ids.member))
        .send({ logo: '/static/uploads/new-logo.png' });

      expect(response).to.have.status(403);
    });

    it('rejects a logo that is not a string', async () => {
      const response = await request.execute(app)
        .patch(`/api/organizations/${ids.organization}`)
        .set(auth(ids.admin))
        .send({ logo: 42 });

      expect(response).to.have.status(400);
    });

    it('requires at least one field to update', async () => {
      const response = await request.execute(app)
        .patch(`/api/organizations/${ids.organization}`)
        .set(auth(ids.admin))
        .send({});

      expect(response).to.have.status(400);
    });
  });

  describe('DELETE /api/organizations/:id', () => {
    it('deletes the organization, its flyers, and references to them for an admin club account', async () => {
      const response = await request.execute(app)
        .delete(`/api/organizations/${ids.organization}`)
        .set(auth(ids.admin));

      expect(response).to.have.status(200);
      expect(response.body.success).to.equal(true);
      expect(organizations[ids.organization]).to.equal(undefined);
      expect(String(deletedOrganizationFilter._id)).to.equal(ids.organization);
      expect(String(deletedFlyerFilter.organizationId)).to.equal(ids.organization);
      expect(String(cleanedUserUpdate.update.$pull.favoriteOrganizationIds)).to.equal(ids.organization);
      expect(clearedNotificationFilter.$or).to.have.lengthOf(2);
    });

    it('requires authentication', async () => {
      const response = await request.execute(app).delete(`/api/organizations/${ids.organization}`);

      expect(response).to.have.status(401);
      expect(organizations[ids.organization]).to.not.equal(undefined);
    });

    it('denies student accounts even when they are organization admins', async () => {
      organizations[ids.organization].members.push({ userId: ids.studentAdmin, role: 'admin' });

      const response = await request.execute(app)
        .delete(`/api/organizations/${ids.organization}`)
        .set(auth(ids.studentAdmin));

      expect(response).to.have.status(403);
      expect(organizations[ids.organization]).to.not.equal(undefined);
    });

    it('denies club accounts that are not admins of the organization', async () => {
      organizations[ids.organization] = makeOrganization({ members: [{ userId: ids.admin, role: 'admin' }] });

      const response = await request.execute(app)
        .delete(`/api/organizations/${ids.organization}`)
        .set(auth(ids.otherAdmin));

      expect(response).to.have.status(403);
      expect(organizations[ids.organization]).to.not.equal(undefined);
    });

    it('returns 404 for an organization that does not exist', async () => {
      const response = await request.execute(app)
        .delete(`/api/organizations/${newId()}`)
        .set(auth(ids.admin));

      expect(response).to.have.status(404);
    });

    it('returns 400 for an invalid organization ID', async () => {
      const response = await request.execute(app)
        .delete('/api/organizations/not-an-id')
        .set(auth(ids.admin));

      expect(response).to.have.status(400);
    });
  });
});
