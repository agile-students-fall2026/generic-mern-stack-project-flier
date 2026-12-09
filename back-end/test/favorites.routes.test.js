import { use, expect } from 'chai';
import { default as chaiHttp, request } from 'chai-http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import app from '../app.js';
import Organization from '../models/Organization.js';
import User from '../models/User.js';

use(chaiHttp);

const SECRET = 'test-jwt-secret';
const ids = {
  alice: new mongoose.Types.ObjectId().toString(),
  bob: new mongoose.Types.ObjectId().toString(),
  techClub: new mongoose.Types.ObjectId().toString(),
  designClub: new mongoose.Types.ObjectId().toString(),
};
const auth = userId => ({ Authorization: `Bearer ${jwt.sign({ sub: userId }, SECRET)}` });

const originals = {
  userExists: User.exists,
  userFindById: User.findById,
  userUpdateOne: User.updateOne,
  organizationFindById: Organization.findById,
  consoleError: console.error,
};

let users;
let organizations;

function resetDatabase() {
  users = {
    [ids.alice]: {
      _id: new mongoose.Types.ObjectId(ids.alice),
      favoriteOrganizationIds: [new mongoose.Types.ObjectId(ids.techClub)],
    },
    [ids.bob]: {
      _id: new mongoose.Types.ObjectId(ids.bob),
      favoriteOrganizationIds: [],
    },
  };
  organizations = {
    [ids.techClub]: new Organization({ _id: ids.techClub, name: 'NYU Tech Club', email: 'tech@nyu.edu' }),
    [ids.designClub]: new Organization({ _id: ids.designClub, name: 'NYU Design Club', email: 'design@nyu.edu' }),
  };

  User.exists = async ({ _id }) => users[String(_id)] ? { _id } : null;
  User.findById = id => {
    const user = users[String(id)];
    return {
      populate: async () => user
        ? { ...user, favoriteOrganizationIds: user.favoriteOrganizationIds.map(orgId => organizations[String(orgId)]).filter(Boolean) }
        : null,
      then: (resolve, reject) => Promise.resolve(user ?? null).then(resolve, reject),
    };
  };
  User.updateOne = async ({ _id }, update) => {
    const user = users[String(_id)];
    if (update.$addToSet) {
      const orgId = String(update.$addToSet.favoriteOrganizationIds);
      if (!user.favoriteOrganizationIds.some(id => String(id) === orgId)) {
        user.favoriteOrganizationIds.push(new mongoose.Types.ObjectId(orgId));
      }
    }
    if (update.$pull) {
      const orgId = String(update.$pull.favoriteOrganizationIds);
      user.favoriteOrganizationIds = user.favoriteOrganizationIds.filter(id => String(id) !== orgId);
    }
    return { acknowledged: true };
  };
  Organization.findById = async id => organizations[String(id)] ?? null;
  console.error = () => {};
}

describe('Favorites API Routes', () => {
  before(() => {
    process.env.JWT_SECRET = SECRET;
  });

  beforeEach(resetDatabase);

  afterEach(() => {
    User.exists = originals.userExists;
    User.findById = originals.userFindById;
    User.updateOne = originals.userUpdateOne;
    Organization.findById = originals.organizationFindById;
    console.error = originals.consoleError;
  });

  it('requires authentication to load favorites', async () => {
    const response = await request.execute(app).get('/api/favorites');

    expect(response).to.have.status(401);
  });

  it('returns only the signed-in user’s favorite organizations', async () => {
    const response = await request.execute(app)
      .get('/api/favorites')
      .set(auth(ids.alice));

    expect(response).to.have.status(200);
    expect(response.body.favoriteOrganizationIds).to.deep.equal([ids.techClub]);
    expect(response.body.organizations.map(organization => organization.name)).to.deep.equal(['NYU Tech Club']);
  });

  it('adds an organization to the signed-in user’s favorites', async () => {
    const response = await request.execute(app)
      .post(`/api/favorites/${ids.designClub}`)
      .set(auth(ids.alice));

    expect(response).to.have.status(200);
    expect(users[ids.alice].favoriteOrganizationIds.map(String)).to.include(ids.designClub);
  });

  it('returns 400 for an invalid organization ID', async () => {
    const response = await request.execute(app)
      .post('/api/favorites/not-an-id')
      .set(auth(ids.alice));

    expect(response).to.have.status(400);
  });

  it('returns 404 when the organization to favorite does not exist', async () => {
    const missingId = new mongoose.Types.ObjectId().toString();
    const response = await request.execute(app)
      .post(`/api/favorites/${missingId}`)
      .set(auth(ids.alice));

    expect(response).to.have.status(404);
  });

  it('removes an organization from the signed-in user’s favorites', async () => {
    const response = await request.execute(app)
      .delete(`/api/favorites/${ids.techClub}`)
      .set(auth(ids.alice));

    expect(response).to.have.status(200);
    expect(users[ids.alice].favoriteOrganizationIds.map(String)).to.not.include(ids.techClub);
  });
});
