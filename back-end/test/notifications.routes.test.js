import { use, expect } from 'chai';
import { default as chaiHttp, request } from 'chai-http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import app from '../app.js';
import Flyer from '../models/Flyer.js';
import Notification from '../models/Notification.js';
import Organization from '../models/Organization.js';
import User from '../models/User.js';
import { notifyUsers } from '../utils/notify.js';

use(chaiHttp);

// The models are stubbed with an in-memory "database", so these tests never touch
// the real MongoDB Atlas data (same approach as routes.test.js and auth.routes.test.js).
const SECRET = 'test-jwt-secret';
const newId = () => new mongoose.Types.ObjectId().toString();

const ids = {
  alice: newId(),
  bob: newId(),
  clubAdmin: newId(),
  techClub: newId(),
};

const auth = userId => ({ Authorization: `Bearer ${jwt.sign({ sub: userId }, SECRET)}` });

let db;
let failFollowerLookup;
function resetDatabase() {
  failFollowerLookup = false;
  db = {
    users: {
      [ids.alice]: { favoriteOrganizationIds: [ids.techClub] },
      [ids.bob]: { favoriteOrganizationIds: [] },
      [ids.clubAdmin]: { favoriteOrganizationIds: [ids.techClub] },
    },
    notifications: [
      {
        _id: newId(),
        userId: ids.alice,
        type: 'flyer',
        title: 'New Flyer Posted',
        message: 'NYU Tech Club posted Fall Hackathon.',
        read: false,
        createdAt: new Date('2026-12-01T12:00:00Z'),
      },
      {
        // Saved before the type field existed, like the seeded notifications.
        _id: newId(),
        userId: ids.alice,
        title: 'Event Reminder',
        message: 'Club Fest is coming up at Kimmel Center 910.',
        read: true,
        createdAt: new Date('2026-12-07T12:00:00Z'),
      },
      {
        _id: newId(),
        userId: ids.bob,
        type: 'flyer',
        title: 'New Flyer Posted',
        message: 'Only Bob should see this.',
        read: false,
        createdAt: new Date('2026-12-05T12:00:00Z'),
      },
    ],
  };
}

const findNotification = id => db.notifications.find(n => n._id === String(id));
const toDoc = data => new Notification(data);

const organizationDoc = () =>
  new Organization({
    _id: ids.techClub,
    name: 'NYU Tech Club',
    email: 'techclub@nyu.edu',
    members: [{ userId: ids.clubAdmin, role: 'admin' }],
  });

const stubs = {
  User: {
    // requireAuth checks that the signed-in user still exists.
    exists: async ({ _id }) => (db.users[String(_id)] ? { _id } : null),
    // Followers of a club, minus the excluded poster, as notifyFollowers asks for them.
    find: filter => ({
      select: async () => {
        if (failFollowerLookup) {
          throw new Error('database unavailable');
        }
        const clubId = String(filter.favoriteOrganizationIds);
        const excluded = String(filter._id?.$ne);
        return Object.entries(db.users)
          .filter(([id, user]) => user.favoriteOrganizationIds.includes(clubId) && id !== excluded)
          .map(([id]) => ({ _id: new mongoose.Types.ObjectId(id) }));
      },
    }),
  },
  Notification: {
    find: ({ userId }) => ({
      sort: async () =>
        db.notifications
          .filter(n => n.userId === String(userId))
          .sort((a, b) => b.createdAt - a.createdAt)
          .map(toDoc),
    }),
    findOneAndUpdate: async ({ _id, userId }, update) => {
      const notification = findNotification(_id);
      if (!notification || notification.userId !== String(userId)) {
        return null;
      }
      Object.assign(notification, update);
      return toDoc(notification);
    },
    deleteMany: async ({ userId }) => {
      const before = db.notifications.length;
      db.notifications = db.notifications.filter(n => n.userId !== String(userId));
      return { deletedCount: before - db.notifications.length };
    },
    // Validate with the real schema (like Mongoose would), then store.
    insertMany: async docs => {
      const saved = docs.map(data => {
        const doc = new Notification(data);
        const error = doc.validateSync();
        if (error) {
          throw error;
        }
        return doc;
      });
      saved.forEach(doc =>
        db.notifications.push({
          ...doc.toObject(),
          _id: String(doc._id),
          userId: String(doc.userId),
        })
      );
      return saved;
    },
  },
  Organization: {
    findById: async () => organizationDoc(),
    updateOne: async () => {},
  },
  Flyer: {
    create: async fields => {
      const flyer = new Flyer(fields);
      flyer.populate = async () => {
        flyer.organizationId = organizationDoc();
        return flyer;
      };
      return flyer;
    },
  },
};

const models = { User, Notification, Organization, Flyer };
const originals = Object.fromEntries(
  Object.entries(stubs).map(([name, fns]) => [
    name,
    Object.fromEntries(Object.keys(fns).map(fn => [fn, models[name][fn]])),
  ])
);

describe('Notifications', () => {
  const { error } = console;

  before(() => {
    process.env.JWT_SECRET = SECRET;
    Object.entries(stubs).forEach(([name, fns]) => Object.assign(models[name], fns));
  });

  beforeEach(() => {
    resetDatabase();
    console.error = () => {}; // failure paths log on purpose; keep test output clean
  });

  afterEach(() => {
    console.error = error;
  });

  after(() => {
    Object.entries(originals).forEach(([name, fns]) => Object.assign(models[name], fns));
  });

  describe('GET /api/notifications', () => {
    it('returns 401 without a login token', async () => {
      const res = await request.execute(app).get('/api/notifications');

      expect(res).to.have.status(401);
      expect(res.body.message).to.equal('Authentication required.');
    });

    it("returns only the signed-in user's notifications, newest first", async () => {
      const res = await request.execute(app).get('/api/notifications').set(auth(ids.alice));

      expect(res).to.have.status(200);
      expect(res.body.success).to.equal(true);
      expect(res.body.notifications.map(n => n.title)).to.deep.equal([
        'Event Reminder',
        'New Flyer Posted',
      ]);
      expect(res.body.unreadCount).to.equal(1);
    });

    it('includes an id and a type, with "general" for older notifications', async () => {
      const res = await request.execute(app).get('/api/notifications').set(auth(ids.alice));

      const [reminder, flyer] = res.body.notifications;
      expect(reminder.id).to.be.a('string');
      expect(reminder.type).to.equal('general');
      expect(flyer.type).to.equal('flyer');
    });
  });

  describe('PATCH /api/notifications/:id/read', () => {
    it("marks the user's own notification as read", async () => {
      const unread = db.notifications.find(n => n.userId === ids.alice && !n.read);

      const res = await request
        .execute(app)
        .patch(`/api/notifications/${unread._id}/read`)
        .set(auth(ids.alice));

      expect(res).to.have.status(200);
      expect(res.body.notification).to.include({ id: unread._id, read: true });
      expect(findNotification(unread._id).read).to.equal(true);
    });

    it("returns 404 for another user's notification and leaves it unread", async () => {
      const bobs = db.notifications.find(n => n.userId === ids.bob);

      const res = await request
        .execute(app)
        .patch(`/api/notifications/${bobs._id}/read`)
        .set(auth(ids.alice));

      expect(res).to.have.status(404);
      expect(res.body.message).to.equal('Notification not found.');
      expect(findNotification(bobs._id).read).to.equal(false);
    });

    it('returns 400 for an invalid notification id', async () => {
      const res = await request
        .execute(app)
        .patch('/api/notifications/not-an-id/read')
        .set(auth(ids.alice));

      expect(res).to.have.status(400);
      expect(res.body.message).to.equal('Invalid notification ID.');
    });
  });

  describe('DELETE /api/notifications', () => {
    it("clears only the signed-in user's notifications", async () => {
      const res = await request.execute(app).delete('/api/notifications').set(auth(ids.alice));

      expect(res).to.have.status(200);
      expect(res.body).to.deep.equal({ success: true, deletedCount: 2 });
      expect(db.notifications.map(n => n.userId)).to.deep.equal([ids.bob]);
    });
  });

  describe('notifyUsers()', () => {
    it('sends one notification per user, skipping duplicates and empty ids', async () => {
      const saved = await notifyUsers([ids.bob, ids.alice, ids.bob, null, undefined], {
        type: 'flyer',
        title: 'New Flyer Posted',
        message: 'NYU Tech Club posted Club Fest.',
      });

      expect(saved.map(n => String(n.userId))).to.deep.equal([ids.bob, ids.alice]);
    });

    it('defaults the type to "general"', async () => {
      const [saved] = await notifyUsers([ids.bob], { title: 'Hello', message: 'Welcome!' });

      expect(saved.type).to.equal('general');
    });

    it('does nothing for an empty list', async () => {
      const before = db.notifications.length;

      expect(await notifyUsers([], { title: 'Hello', message: 'Welcome!' })).to.deep.equal([]);
      expect(db.notifications).to.have.lengthOf(before);
    });

    it('returns an empty list instead of throwing when saving fails', async () => {
      const saved = await notifyUsers([ids.bob], { type: 'spam', title: 'Hi', message: 'Hi' });

      expect(saved).to.deep.equal([]);
    });
  });

  describe('POST /api/flyers notifications', () => {
    const newFlyer = {
      title: 'Spring Hackathon',
      categories: ['Technical'],
      starts_at: '2027-03-01T18:00:00Z',
      location: 'Bobst Library LL1',
      image: '/static/uploads/spring.png',
      organizationId: ids.techClub,
      description: 'Build something new.',
    };
    const postFlyer = () =>
      request.execute(app).post('/api/flyers').set(auth(ids.clubAdmin)).send(newFlyer);

    it("notifies the club's followers but not the admin who posted", async () => {
      const res = await postFlyer();

      expect(res).to.have.status(201);
      const created = db.notifications.filter(n => n.title === 'New Flyer Posted' && n.flyerId);
      expect(created).to.have.lengthOf(1);
      expect(created[0]).to.include({
        userId: ids.alice,
        type: 'flyer',
        message: 'NYU Tech Club posted Spring Hackathon.',
      });
      expect(String(created[0].organizationId)).to.equal(ids.techClub);
      expect(String(created[0].flyerId)).to.equal(res.body.flyer.id);
    });

    it('still creates the flyer when the follower lookup fails', async () => {
      failFollowerLookup = true;

      const res = await postFlyer();

      expect(res).to.have.status(201);
      expect(res.body.flyer.title).to.equal('Spring Hackathon');
    });
  });
});
