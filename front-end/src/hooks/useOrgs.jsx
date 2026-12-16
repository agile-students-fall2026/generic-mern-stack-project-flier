import { useCallback, useEffect, useState } from "react";
import { getToken } from "../utils/auth";

export function useOrgs({ id = null, enabled = true } = {}) {
  // Shared request state for either the organization list or one organization.
  const [organizations, setOrganizations] = useState([]);
  const [organization, setOrganization] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState("");
  const [refetchIndex, setRefetchIndex] = useState(0);
  const refetch = useCallback(() => setRefetchIndex((index) => index + 1), []);
  const updateOrganization = useCallback(async (updates) => {
    const response = await fetch(`/api/organizations/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getToken()}`,
      },
      body: JSON.stringify(updates),
    });
    const data = await response.json();
    if (!response.ok || !data.success || !data.organization) {
      throw new Error(data.message || "Could not update organization.");
    }
    setOrganization(data.organization);
    return data.organization;
  }, [id]);

  const deleteOrganization = useCallback(async () => {
    const response = await fetch(`/api/organizations/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${getToken()}` },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) {
      throw new Error(data.message || "Could not delete organization.");
    }
  }, [id]);

  useEffect(() => {
    // Skip the request when the caller does not currently need organizations.
    if (!enabled) {
      return undefined;
    }

    // Abort the request if the hook unmounts or the caller disables it.
    const controller = new AbortController();

    async function fetchOrganizations() {
      setLoading(true);
      setError("");

      try {
        // Use the collection route for the list and the ID route for one organization.
        const endpoint = id
          ? `/api/organizations/${encodeURIComponent(id)}`
          : "/api/organizations";
        const response = await fetch(endpoint, { signal: controller.signal });
        const data = await response.json();
        const hasExpectedData = id
          ? Boolean(data.organization)
          : Array.isArray(data.organizations);
        if (!response.ok || !data.success || !hasExpectedData) {
          throw new Error(data.message || "Could not load organizations.");
        }
        if (id) {
          setOrganization(data.organization);
        } else {
          setOrganizations(data.organizations);
        }
      } catch (fetchError) {
        // Ignore the error if the request was aborted; otherwise show a useful message.
        if (fetchError.name !== "AbortError") {
          setError(fetchError instanceof TypeError
            ? "We're having trouble connecting. Please try again in a moment."
            : fetchError.message || "Could not load organizations.");
        }
      } finally {
        // Only update loading state if this request is still active.
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchOrganizations();
    // Cleanup: abort the request when the effect reruns or the component unmounts.
    return () => controller.abort();
  }, [id, enabled, refetchIndex]);

  return { organizations, organization, loading: enabled && loading, error, refetch, updateOrganization, deleteOrganization };
}
