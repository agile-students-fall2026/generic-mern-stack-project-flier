import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import Organization from './models/Organization.js';
import Flyer from './models/Flyer.js';
import User from './models/User.js';
import Notification from './models/Notification.js';

dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)), override: false });

const dataDirectory = fileURLToPath(new URL('./data/', import.meta.url));
const readMockData = async (filename) =>
  JSON.parse(await readFile(path.join(dataDirectory, filename), 'utf8'));

const resolveId = (idMap, oldId, label) => {
  const newId = idMap.get(oldId);
  if (!newId) throw new Error(`Unknown ${label} (${oldId}).`);
  return newId;
};

async function seed() {
  const [organizations, flyers, users, notifications] = await Promise.all([
    readMockData('organizations.json'),
    readMockData('flyers.json'),
    readMockData('users.json'),
    readMockData('notifications.json'),
  ]);

  console.log('Clearing existing collections...');
  await Promise.all([
    Organization.deleteMany({}),
    Flyer.deleteMany({}),
    User.deleteMany({}),
    Notification.deleteMany({}),
  ]);

  console.log('Seeding organizations...');
  const insertedOrganizations = await Organization.insertMany(
    organizations.map(({ name, logo, description, email }) => ({ name, logo, description, email }))
  );
  const organizationIds = new Map(
    organizations.map((org, i) => [org.id, insertedOrganizations[i]._id])
  );

  console.log('Seeding flyers...');
  const insertedFlyers = await Flyer.insertMany(
    flyers.map(({ id, organizationId, title, categories, starts_at, location, image, description }) => ({
      title,
      categories,
      starts_at,
      location,
      image,
      description,
      organizationId: resolveId(organizationIds, organizationId, `organization for flyer ${id}`),
    }))
  );
  const flyerIds = new Map(flyers.map((flyer, i) => [flyer.id, insertedFlyers[i]._id]));

  console.log('Seeding users...');
  const password = await bcrypt.hash('flier-demo-password', 10);
  const insertedUsers = await User.insertMany(
    users.map(({ id, username, email, favoriteOrganizationIds = [], savedFlyerIds = [] }) => ({
      username,
      email,
      password,
      favoriteOrganizationIds: favoriteOrganizationIds.map((orgId) =>
        resolveId(organizationIds, orgId, `favorite organization for user ${id}`)
      ),
      savedFlyerIds: savedFlyerIds.map((flyerId) =>
        resolveId(flyerIds, flyerId, `saved flyer for user ${id}`)
      ),
    }))
  );
  const userIds = new Map(users.map((user, i) => [user.id, insertedUsers[i]._id]));

  // Populate circular Organization -> User/Flyer references
  await Promise.all(
    organizations.map((org) =>
      Organization.updateOne(
        { _id: organizationIds.get(org.id) },
        {
          $set: {
            members: (org.members ?? []).map(({ userId, role }) => ({
              userId: resolveId(userIds, userId, `member for organization ${org.id}`),
              role,
            })),
            flyers: (org.flyers ?? []).map((flyerId) =>
              resolveId(flyerIds, flyerId, `flyer for organization ${org.id}`)
            ),
          },
        }
      )
    )
  );

  console.log('Seeding notifications...');
  const insertedNotifications = await Notification.insertMany(
    notifications.map(({ id, userId, title, message, read, organizationId, flyerId, createdAt }) => ({
      userId: resolveId(userIds, userId, `user for notification ${id}`),
      title,
      message,
      read,
      ...(organizationId != null && {
        organizationId: resolveId(organizationIds, organizationId, `organization for notification ${id}`),
      }),
      ...(flyerId != null && {
        flyerId: resolveId(flyerIds, flyerId, `flyer for notification ${id}`),
      }),
      ...(createdAt && { createdAt }),
    }))
  );

  console.log(
    `Seed complete: ${insertedOrganizations.length} organizations, ${insertedFlyers.length} flyers, ` +
      `${insertedUsers.length} users, and ${insertedNotifications.length} notifications.`
  );
}

try {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is missing. Set it in the environment or in back-end/.env.');
  }
  console.log('Connecting to MongoDB...');
  await mongoose.connect(process.env.MONGODB_URI);
  await seed();
} catch (error) {
  console.error('Database seeding failed:', error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}