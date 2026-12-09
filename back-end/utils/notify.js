import Notification from '../models/Notification.js';

/**
 * Creates the same notification for each user in userIds and returns the saved notifications.
 *
 * Example (a followed club posted a flyer):
 *   await notifyUsers(followerIds, {
 *     type: 'flyer',
 *     title: 'New Flyer Posted',
 *     message: 'NYU Tech Club posted Fall Hackathon.',
 *     organizationId,
 *     flyerId,
 *   });
 *
 * type must be one of NOTIFICATION_TYPES in models/Notification.js.
 * Notifications are a side effect of another action (posting a flyer, answering an admin
 * request), so a failure here is logged and never thrown: the main action still succeeds.
 */
export async function notifyUsers(
  userIds,
  { type = 'general', title, message, organizationId, flyerId, adminRequestId } = {}
) {
  // Skip empty ids and send each user only one copy.
  const uniqueUserIds = [...new Set((userIds ?? []).filter(Boolean).map(String))];
  if (uniqueUserIds.length === 0) {
    return [];
  }

  try {
    return await Notification.insertMany(
      uniqueUserIds.map(userId => ({ userId, type, title, message, organizationId, flyerId, adminRequestId }))
    );
  } catch (err) {
    console.error('notifyUsers failed:', err);
    return [];
  }
}
