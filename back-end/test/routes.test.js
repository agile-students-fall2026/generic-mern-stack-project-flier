import { use, expect } from 'chai';
import { default as chaiHttp, request } from 'chai-http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import app from '../app.js';
import Flyer from '../models/Flyer.js';
import Organization from '../models/Organization.js';
import User from '../models/User.js';

use(chaiHttp);

// The Flyer, Organization, and User models are stubbed with an in-memory "database",
// so these tests never touch the real MongoDB Atlas data (same approach as auth.routes.test.js).
const SECRET = 'test-jwt-secret';
const newId = () => new mongoose.Types.ObjectId().toString();

const ids = {
  admin: newId(),
  member: newId(),
  outsider: newId(),
  techClub: newId(),
  designClub: newId(),
  hackathon: newId(),
  workshop: newId(),
  clubFest: newId(),
  missing: newId(),
};

const tokenFor = userId => jwt.sign({ sub: userId }, SECRET);
const auth = userId => ({ Authorization: `Bearer ${tokenFor(userId)}` });

let db;
function resetDatabase() {
  db = {
    organizations: {
      [ids.techClub]: {
        name: 'NYU Tech Club',
        email: 'techclub@nyu.edu',
        members: [
          { userId: ids.admin, role: 'admin' },
          { userId: ids.member, role: 'viewer' },
        ],
      },
      [ids.designClub]: {
        name: 'NYU Design Collective',
        email: 'design@nyu.edu',
        members: [{ userId: ids.admin, role: 'admin' }],
      },
    },
    flyers: {
      [ids.hackathon]: {
        title: 'Fall Hackathon',
        categories: ['Technical', 'Food'],
        starts_at: '2026-11-04T12:00:00Z',
        location: 'Bobst Library LL1',
        image: '/static/uploads/hackathon.png',
        organizationId: ids.techClub,
        description: 'Join us for a Hackathon at Bobst!',
      },
      [ids.workshop]: {
        title: 'Intro to Express Workshop',
        categories: ['Technical', 'Creative'],
        starts_at: '2026-11-12T16:00:00Z',
        location: 'Kimmel Center 804',
        image: '/static/uploads/workshop.png',
        organizationId: ids.techClub,
        description: 'Join us for a workshop at Kimmel!',
      },
      [ids.clubFest]: {
        title: 'Club Fest',
        categories: ['Creative', 'Food'],
        starts_at: '2026-12-04T13:00:00Z',
        location: 'Kimmel Center 910',
        image: '/static/uploads/clubfest.png',
        organizationId: ids.designClub,
        description: 'Meet every club at Kimmel.',
      },
    },
    users: {
      [ids.admin]: { savedFlyerIds: [] },
      [ids.member]: { savedFlyerIds: [] },
      [ids.outsider]: { savedFlyerIds: [] },
    },
  };
}

// Mongoose queries can be awaited directly or chained (.populate/.select/.sort).
// This fake query supports both, so the route code runs unchanged.
function fakeQuery(result, populated = result) {
  const query = {
    populate: () => fakeQuery(populated),
    select: () => query,
    sort: () => query,
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return query;
}

function organizationDoc(id) {
  const data = db.organizations[String(id)];
  return data ? new Organization({ _id: id, ...data }) : null;
}

function flyerDoc(id, { populate = false } = {}) {
  const data = db.flyers[String(id)];
  if (!data) {
    return null;
  }
  const doc = new Flyer({ _id: id, ...data });
  if (populate) {
    doc.organizationId = organizationDoc(data.organizationId);
  }
  return doc;
}

// Supports the filters GET /api/flyers builds: category, plus $or of regexes and $in.
function matchesFilter(flyer, filter) {
  if (filter.categories && !flyer.categories.includes(filter.categories)) {
    return false;
  }
  if (!filter.$or) {
    return true;
  }
  return filter.$or.some(condition => {
    const [field, test] = Object.entries(condition)[0];
    if (test instanceof RegExp) {
      return test.test(flyer[field]);
    }
    return test.$in.map(String).includes(String(flyer[field]));
  });
}

function userDoc(id, { populate = false } = {}) {
  const data = db.users[String(id)];
  if (!data) {
    return null;
  }
  const savedFlyerIds = populate
    ? data.savedFlyerIds.map(flyerId => flyerDoc(flyerId, { populate: true })).filter(Boolean)
    : data.savedFlyerIds.map(flyerId => new mongoose.Types.ObjectId(flyerId));
  return { _id: new mongoose.Types.ObjectId(id), savedFlyerIds };
}

const stubs = {
  Flyer: {
    find: filter => {
      const found = Object.keys(db.flyers).filter(id => matchesFilter(db.flyers[id], filter));
      return fakeQuery(
        found.map(id => flyerDoc(id)),
        found.map(id => flyerDoc(id, { populate: true }))
      );
    },
    findById: id => fakeQuery(flyerDoc(id), flyerDoc(id, { populate: true })),
    create: async fields => {
      const id = newId();
      db.flyers[id] = { ...fields };
      const doc = flyerDoc(id);
      doc.populate = async () => {
        doc.organizationId = organizationDoc(fields.organizationId);
        return doc;
      };
      return doc;
    },
    findByIdAndUpdate: (id, updates) => {
      Object.assign(db.flyers[String(id)], updates);
      return fakeQuery(flyerDoc(id), flyerDoc(id, { populate: true }));
    },
    deleteOne: async ({ _id }) => {
      delete db.flyers[String(_id)];
    },
  },
  Organization: {
    find: (filter = {}) =>
      fakeQuery(
        Object.keys(db.organizations)
          .filter(id => !filter.name || filter.name.test(db.organizations[id].name))
          .map(organizationDoc)
      ),
    findById: id => fakeQuery(organizationDoc(id)),
    updateOne: async () => {},
    findByIdAndUpdate: async () => {},
  },
  User: {
    // requireAuth checks that the signed-in user still exists.
    exists: async ({ _id }) => (db.users[String(_id)] ? { _id } : null),
    findById: id => fakeQuery(userDoc(id), userDoc(id, { populate: true })),
    updateOne: async ({ _id }, update) => {
      const user = db.users[String(_id)];
      if (update.$addToSet) {
        const flyerId = String(update.$addToSet.savedFlyerIds);
        if (!user.savedFlyerIds.includes(flyerId)) {
          user.savedFlyerIds.push(flyerId);
        }
      }
      if (update.$pull) {
        const flyerId = String(update.$pull.savedFlyerIds);
        user.savedFlyerIds = user.savedFlyerIds.filter(saved => saved !== flyerId);
      }
    },
  },
};

const models = { Flyer, Organization, User };
const originals = Object.fromEntries(
  Object.entries(stubs).map(([name, fns]) => [
    name,
    Object.fromEntries(Object.keys(fns).map(fn => [fn, models[name][fn]])),
  ])
);

const validFlyer = () => ({
  title: 'Test Event',
  categories: ['Technical'],
  starts_at: '2026-12-10T18:00:00Z',
  location: 'Kimmel Center',
  image: '/static/uploads/test.png',
  organizationId: ids.techClub,
  description: 'A test event.',
});

describe('Flier API Routes', () => {
  before(() => {
    process.env.JWT_SECRET = SECRET;
    Object.entries(stubs).forEach(([name, fns]) => Object.assign(models[name], fns));
  });

  beforeEach(resetDatabase);

  after(() => {
    Object.entries(originals).forEach(([name, fns]) => Object.assign(models[name], fns));
  });

  describe('GET /api/flyers', () => {
    it('returns the flyer list with organization names', async () => {
      const res = await request.execute(app).get('/api/flyers');

      expect(res).to.have.status(200);
      expect(res).to.be.json;
      expect(res.body.success).to.equal(true);
      expect(res.body.flyers).to.have.lengthOf(3);
      expect(res.body.flyers.every(flyer => typeof flyer.organizationName === 'string')).to.equal(
        true
      );
    });

    it('filters flyers by category', async () => {
      const res = await request.execute(app).get('/api/flyers?category=Food');

      expect(res).to.have.status(200);
      expect(res.body.flyers.map(flyer => flyer.title)).to.have.members([
        'Fall Hackathon',
        'Club Fest',
      ]);
    });

    it('searches flyer titles without caring about case', async () => {
      const res = await request.execute(app).get('/api/flyers?search=HACKATHON');

      expect(res).to.have.status(200);
      expect(res.body.flyers.map(flyer => flyer.title)).to.deep.equal(['Fall Hackathon']);
    });

    it('searches by club name', async () => {
      const res = await request.execute(app).get('/api/flyers?search=design');

      expect(res).to.have.status(200);
      expect(res.body.flyers.map(flyer => flyer.title)).to.deep.equal(['Club Fest']);
    });

    it('combines category and search filters', async () => {
      const res = await request.execute(app).get('/api/flyers?category=Technical&search=kimmel');

      expect(res).to.have.status(200);
      expect(res.body.flyers.map(flyer => flyer.title)).to.deep.equal([
        'Intro to Express Workshop',
      ]);
    });

    it('treats regex characters in the search as plain text', async () => {
      const res = await request.execute(app).get('/api/flyers?search=.*');

      expect(res).to.have.status(200);
      expect(res.body.flyers).to.be.an('array').that.is.empty;
    });

    it('returns 400 when search is sent more than once', async () => {
      const res = await request.execute(app).get('/api/flyers?search=a&search=b');

      expect(res).to.have.status(400);
      expect(res.body).to.deep.equal({
        success: false,
        message: 'search must be a single string.',
      });
    });
  });

  describe('POST /api/flyers', () => {
    it('returns 401 without a login token', async () => {
      const res = await request.execute(app).post('/api/flyers').send(validFlyer());

      expect(res).to.have.status(401);
      expect(res.body.success).to.equal(false);
    });

    it('creates a flyer when the user is a club admin', async () => {
      const res = await request
        .execute(app)
        .post('/api/flyers')
        .set(auth(ids.admin))
        .send(validFlyer());

      expect(res).to.have.status(201);
      expect(res.body.success).to.equal(true);
      expect(res.body.flyer).to.include({
        title: 'Test Event',
        organizationId: ids.techClub,
        organizationName: 'NYU Tech Club',
      });
      expect(res.body.flyer.id).to.be.a('string');
    });

    it('returns 400 when required flyer data is missing', async () => {
      const res = await request
        .execute(app)
        .post('/api/flyers')
        .set(auth(ids.admin))
        .send({ title: 'Incomplete flyer' });

      expect(res).to.have.status(400);
      expect(res.body.success).to.equal(false);
    });

    it('returns 404 when the organization does not exist', async () => {
      const res = await request
        .execute(app)
        .post('/api/flyers')
        .set(auth(ids.admin))
        .send({ ...validFlyer(), organizationId: ids.missing });

      expect(res).to.have.status(404);
      expect(res.body.message).to.equal('Organization not found.');
    });

    it('returns 403 when the user is not a club admin', async () => {
      const res = await request
        .execute(app)
        .post('/api/flyers')
        .set(auth(ids.member))
        .send(validFlyer());

      expect(res).to.have.status(403);
      expect(res.body.success).to.equal(false);
    });
  });

  describe('GET /api/flyers/:id', () => {
    it('returns a single flyer by id', async () => {
      const res = await request.execute(app).get(`/api/flyers/${ids.hackathon}`);

      expect(res).to.have.status(200);
      expect(res.body.success).to.equal(true);
      expect(res.body.flyer).to.include({
        id: ids.hackathon,
        title: 'Fall Hackathon',
        organizationName: 'NYU Tech Club',
      });
    });

    it('returns 404 when the flyer does not exist', async () => {
      const res = await request.execute(app).get(`/api/flyers/${ids.missing}`);

      expect(res).to.have.status(404);
      expect(res.body.message).to.equal('Flyer not found.');
    });

    it('returns 404 for an id that is not a valid database id', async () => {
      const res = await request.execute(app).get('/api/flyers/invalid');

      expect(res).to.have.status(404);
      expect(res.body.message).to.equal('Flyer not found.');
    });
  });

  describe('PUT /api/flyers/:id', () => {
    it('updates an existing flyer and keeps untouched fields', async () => {
      const res = await request
        .execute(app)
        .put(`/api/flyers/${ids.workshop}`)
        .set(auth(ids.admin))
        .send({ title: 'Updated Express Workshop', location: 'Kimmel Center' });

      expect(res).to.have.status(200);
      expect(res.body.flyer).to.include({
        id: ids.workshop,
        title: 'Updated Express Workshop',
        location: 'Kimmel Center',
        description: 'Join us for a workshop at Kimmel!',
      });
    });

    it('moves a flyer to another organization the admin manages', async () => {
      const res = await request
        .execute(app)
        .put(`/api/flyers/${ids.workshop}`)
        .set(auth(ids.admin))
        .send({ organizationId: ids.designClub });

      expect(res).to.have.status(200);
      expect(res.body.flyer).to.include({
        organizationId: ids.designClub,
        organizationName: 'NYU Design Collective',
      });
    });

    it('returns 400 when no flyer fields are provided', async () => {
      const res = await request
        .execute(app)
        .put(`/api/flyers/${ids.workshop}`)
        .set(auth(ids.admin))
        .send({});

      expect(res).to.have.status(400);
      expect(res.body.success).to.equal(false);
    });

    it('returns 400 when starts_at is invalid', async () => {
      const res = await request
        .execute(app)
        .put(`/api/flyers/${ids.workshop}`)
        .set(auth(ids.admin))
        .send({ starts_at: 'not-a-date' });

      expect(res).to.have.status(400);
      expect(res.body.message).to.equal('starts_at must be a valid date.');
    });

    it('returns 404 when the flyer does not exist', async () => {
      const res = await request
        .execute(app)
        .put('/api/flyers/invalid')
        .set(auth(ids.admin))
        .send({ title: 'Nope' });

      expect(res).to.have.status(404);
      expect(res.body.success).to.equal(false);
    });

    it('returns 404 when the new organization does not exist', async () => {
      const res = await request
        .execute(app)
        .put(`/api/flyers/${ids.workshop}`)
        .set(auth(ids.admin))
        .send({ organizationId: ids.missing });

      expect(res).to.have.status(404);
      expect(res.body.message).to.equal('Organization not found.');
    });

    it('returns 403 when the user is not in the flyer organization', async () => {
      const res = await request
        .execute(app)
        .put(`/api/flyers/${ids.workshop}`)
        .set(auth(ids.outsider))
        .send({ title: 'Hijacked' });

      expect(res).to.have.status(403);
      expect(db.flyers[ids.workshop].title).to.equal('Intro to Express Workshop');
    });
  });

  describe('DELETE /api/flyers/:id', () => {
    it('lets a club member delete the flyer', async () => {
      const res = await request
        .execute(app)
        .delete(`/api/flyers/${ids.hackathon}`)
        .set(auth(ids.member));

      expect(res).to.have.status(200);
      expect(res.body.success).to.equal(true);
      expect(db.flyers).to.not.have.property(ids.hackathon);
    });

    it('returns 403 when the user is not in the flyer organization', async () => {
      const res = await request
        .execute(app)
        .delete(`/api/flyers/${ids.hackathon}`)
        .set(auth(ids.outsider));

      expect(res).to.have.status(403);
      expect(db.flyers).to.have.property(ids.hackathon);
    });
  });

  describe('/api/saved-flyers', () => {
    it('returns 401 without a login token', async () => {
      const res = await request.execute(app).get('/api/saved-flyers');

      expect(res).to.have.status(401);
      expect(res.body.message).to.equal('Authentication required.');
    });

    it('saves a flyer and lists it with its organization name', async () => {
      const save = await request
        .execute(app)
        .post(`/api/saved-flyers/${ids.clubFest}`)
        .set(auth(ids.member));
      const list = await request.execute(app).get('/api/saved-flyers').set(auth(ids.member));

      expect(save).to.have.status(200);
      expect(list).to.have.status(200);
      expect(list.body.savedFlyerIds).to.deep.equal([ids.clubFest]);
      expect(list.body.flyers[0]).to.include({
        id: ids.clubFest,
        title: 'Club Fest',
        organizationName: 'NYU Design Collective',
      });
    });

    it('does not save the same flyer twice', async () => {
      const path = `/api/saved-flyers/${ids.clubFest}`;
      await request.execute(app).post(path).set(auth(ids.member));
      await request.execute(app).post(path).set(auth(ids.member));

      expect(db.users[ids.member].savedFlyerIds).to.deep.equal([ids.clubFest]);
    });

    it('removes a saved flyer', async () => {
      db.users[ids.member].savedFlyerIds = [ids.clubFest, ids.hackathon];

      const res = await request
        .execute(app)
        .delete(`/api/saved-flyers/${ids.clubFest}`)
        .set(auth(ids.member));

      expect(res).to.have.status(200);
      expect(db.users[ids.member].savedFlyerIds).to.deep.equal([ids.hackathon]);
    });

    it('returns 400 for an invalid flyer id', async () => {
      const res = await request
        .execute(app)
        .post('/api/saved-flyers/invalid')
        .set(auth(ids.member));

      expect(res).to.have.status(400);
      expect(res.body.message).to.equal('Invalid flyer ID.');
    });

    it('returns 404 when the flyer does not exist', async () => {
      const res = await request
        .execute(app)
        .post(`/api/saved-flyers/${ids.missing}`)
        .set(auth(ids.member));

      expect(res).to.have.status(404);
      expect(res.body.message).to.equal('Flyer not found.');
    });
  });

  describe('GET /api/organizations', () => {
    it('returns the organization list in the standard API response shape', async () => {
      const res = await request.execute(app).get('/api/organizations');

      expect(res).to.have.status(200);
      expect(res.body.success).to.equal(true);
      expect(res.body.organizations.map(org => org.name)).to.have.members([
        'NYU Tech Club',
        'NYU Design Collective',
      ]);
    });
  });

  describe('GET /api/organizations/:id', () => {
    it('returns organization details by id', async () => {
      const res = await request.execute(app).get(`/api/organizations/${ids.techClub}`);

      expect(res).to.have.status(200);
      expect(res.body.organization).to.include({ id: ids.techClub, name: 'NYU Tech Club' });
    });

    it('returns 404 when the organization does not exist', async () => {
      const res = await request.execute(app).get(`/api/organizations/${ids.missing}`);

      expect(res).to.have.status(404);
      expect(res.body.success).to.equal(false);
    });
  });
});
