import { useEffect, useState } from "react";
import { clearToken, getToken } from "../utils/auth";

/** Loads the signed-in user from /api/auth/me. `signedOut` is true when there is no valid token. */
export function useCurrentUser() {
  const token = getToken();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState("");
  const [rejected, setRejected] = useState(false);

  useEffect(() => {
    function handleUserUpdate(event) {
      if (event.detail) {
        setUser(event.detail);
      }
    }
    window.addEventListener("flier:user-updated", handleUserUpdate);
    return () => window.removeEventListener("flier:user-updated", handleUserUpdate);
  }, []);

  useEffect(() => {
    if (!token) {
      return undefined;
    }

    const controller = new AbortController();

    async function fetchUser() {
      try {
        const response = await fetch("/api/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        const data = await response.json().catch(() => ({}));

        // The token is expired, invalid, or belongs to a deleted account.
        if (response.status === 401) {
          clearToken();
          setRejected(true);
          return;
        }
        if (!response.ok || !data.user) {
          throw new Error(data.message || "Could not load your profile.");
        }
        setUser(data.user);
      } catch (fetchError) {
        if (fetchError.name !== "AbortError") {
          setError(fetchError instanceof TypeError
            ? "We're having trouble connecting. Please try again in a moment."
            : fetchError.message || "Could not load your profile.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchUser();
    return () => controller.abort();
  }, [token]);

  return { user, loading, error, signedOut: !token || rejected };
}
