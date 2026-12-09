import { useEffect, useState } from "react";
import { getToken } from "../utils/auth";

const CONNECTION_ERROR = "We're having trouble connecting. Please try again in a moment.";
// Lets the header's bell dot update right away when notifications are read or cleared
// (same idea as the "flier:user-updated" event in utils/auth.js).
const UNREAD_EVENT = "flier:notifications-updated";

function readableError(error, fallback) {
  return error instanceof TypeError ? CONNECTION_ERROR : error.message || fallback;
}

export function useNotifications() {
  const token = getToken();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    // Abort the request if this page unmounts before it finishes.
    const controller = new AbortController();

    async function fetchNotifications() {
      if (!token) {
        setNotifications([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        // Load notifications belonging to the signed-in account, newest first.
        const response = await fetch("/api/notifications", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok || !data.success || !Array.isArray(data.notifications)) {
          throw new Error(data.message || "Could not load notifications.");
        }
        setNotifications(data.notifications);
      } catch (fetchError) {
        // Ignore cancelled requests and show a useful message for other failures.
        if (fetchError.name !== "AbortError") {
          setError(readableError(fetchError, "Could not load notifications."));
        }
      } finally {
        // Avoid updating state after this request has been cancelled.
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchNotifications();
    // Cancel the request when the page unmounts.
    return () => controller.abort();
  }, [token]);

  function setRead(id, read) {
    setNotifications((current) =>
      current.map((notification) => (notification.id === id ? { ...notification, read } : notification))
    );
  }

  function dismissNotification(id) {
    setNotifications((current) => current.filter((notification) => notification.id !== id));
  }

  async function markRead(id) {
    const notification = notifications.find((item) => item.id === id);
    if (!token || !notification || notification.read) {
      return;
    }

    setError("");
    // Update the UI immediately while the server saves the change.
    setRead(id, true);

    try {
      const response = await fetch(`/api/notifications/${encodeURIComponent(id)}/read`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not update the notification.");
      }
    } catch (fetchError) {
      // Put it back to unread if the server did not save it.
      setRead(id, false);
      setError(readableError(fetchError, "Could not update the notification."));
    }
  }

  async function clearAll() {
    if (!token || notifications.length === 0) {
      return;
    }

    setError("");
    // Empty the list right away, but keep a copy in case the server request fails.
    const previous = notifications;
    setNotifications([]);

    try {
      const response = await fetch("/api/notifications", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not clear notifications.");
      }
    } catch (fetchError) {
      setNotifications(previous);
      setError(readableError(fetchError, "Could not clear notifications."));
    }
  }

  const unreadCount = notifications.filter((notification) => !notification.read).length;

  // Tell the header's bell how many are unread whenever that number changes.
  useEffect(() => {
    if (!loading) {
      window.dispatchEvent(new CustomEvent(UNREAD_EVENT, { detail: { unreadCount } }));
    }
  }, [unreadCount, loading]);

  return { notifications, unreadCount, markRead, dismissNotification, clearAll, loading, error, isSignedIn: Boolean(token) };
}

// Unread count for the header's bell dot. Re-checks when the page changes (pathname),
// and follows updates from the Notifications page. Errors are ignored: the dot is only a hint.
export function useUnreadNotificationCount(pathname) {
  const token = getToken();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchUnreadCount() {
      if (!token) {
        setUnreadCount(0);
        return;
      }
      try {
        const response = await fetch("/api/notifications", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        const data = await response.json();
        if (response.ok && data.success) {
          setUnreadCount(data.unreadCount ?? 0);
        }
      } catch {
        // Leave the dot as it was if the request fails or is cancelled.
      }
    }

    fetchUnreadCount();
    return () => controller.abort();
  }, [token, pathname]);

  useEffect(() => {
    function handleUpdate(event) {
      setUnreadCount(event.detail?.unreadCount ?? 0);
    }
    window.addEventListener(UNREAD_EVENT, handleUpdate);
    return () => window.removeEventListener(UNREAD_EVENT, handleUpdate);
  }, []);

  return unreadCount;
}
