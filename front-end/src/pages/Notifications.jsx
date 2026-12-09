import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import arrowBack from "../assets/arrow-back-40px.svg";
import { EmptyState, ErrorState, LoadingState } from "../components/LoadingState";
import { useNotifications } from "../hooks/useNotifications";
import { getToken } from "../utils/auth";
import { timeAgo } from "../utils/timeAgo";

export default function Notifications() {
  const navigate = useNavigate();
  const { notifications, unreadCount, markRead, dismissNotification, clearAll, loading, error, isSignedIn } =
    useNotifications();
  const [requestBusy, setRequestBusy] = useState("");
  const [requestError, setRequestError] = useState("");

  function goBack() {
    if (window.history.state && window.history.state.idx > 0) {
      navigate(-1);
      return;
    }
    navigate("/organizations");
  }

  // Tapping a card marks it read; a flyer notification also opens that flyer.
  function openNotification(item) {
    markRead(item.id);
    if (item.flyerId) {
      navigate(`/flyer/${item.flyerId}`);
    }
  }

  async function resolveAdminRequest(item, status) {
    const requestKey = `${item.organizationId}:${item.adminRequestId}`;
    setRequestError("");
    setRequestBusy(requestKey);
    try {
      const response = await fetch(
        `/api/organizations/${encodeURIComponent(item.organizationId)}/admin-requests/${encodeURIComponent(item.adminRequestId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getToken()}`,
          },
          body: JSON.stringify({ status }),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not update the admin request.");
      }
      dismissNotification(item.id);
    } catch (resolveError) {
      setRequestError(resolveError instanceof TypeError
        ? "We're having trouble connecting. Please try again in a moment."
        : resolveError.message || "Could not update the admin request.");
    } finally {
      setRequestBusy("");
    }
  }

  function renderContent() {
    if (!isSignedIn) {
      return (
        <EmptyState className="mt-6">
          <p className="body-copy">Log in to see your notifications.</p>
          <Link to="/login" className="body-copy mt-4 inline-block underline underline-offset-4">
            Go to login
          </Link>
        </EmptyState>
      );
    }

    if (loading) {
      return <LoadingState label="Loading notifications…" className="mt-6" />;
    }

    if (error && notifications.length === 0) {
      return <ErrorState className="mt-6">{error}</ErrorState>;
    }

    if (notifications.length === 0) {
      return (
        <EmptyState className="mt-6">
          <p className="body-copy">No notifications.</p>
          <Link
            to="/organizations"
            className="body-copy mt-4 inline-block underline underline-offset-4"
          >
            Back to organizations
          </Link>
        </EmptyState>
      );
    }

    return (
      <>
        {error ? <ErrorState className="mt-6">{error}</ErrorState> : null}
        {requestError ? <ErrorState className="mt-6">{requestError}</ErrorState> : null}
        <ul className="mt-6 flex flex-col gap-3 text-(--soft-black)">
          {notifications.map((item) => (
            <li key={item.id} className="bg-(--paper) inset-shadow-sm shadow-sm">
              <button
                type="button"
                onClick={() => openNotification(item)}
                aria-label={`${item.read ? "" : "Unread: "}${item.title}. ${item.message}`}
                className="w-full p-6 text-left focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)"
              >
                <div className="flex justify-between gap-3">
                  <p className="feature-copy flex items-center gap-2">
                    {item.read ? null : (
                      <span className="size-2 shrink-0 rounded-full bg-(--nyu-indigo)" aria-hidden="true" />
                    )}
                    {item.title}
                  </p>
                  <span className="body-copy shrink-0 opacity-60">{timeAgo(item.createdAt)}</span>
                </div>
                <p className={`body-copy mt-1 ${item.read ? "opacity-70" : ""}`}>{item.message}</p>
              </button>
              {item.type === "admin_request" && item.organizationId && item.adminRequestId ? (
                <div className="flex justify-end gap-2 px-6 pb-5">
                  <button
                    type="button"
                    disabled={requestBusy !== ""}
                    onClick={() => resolveAdminRequest(item, "rejected")}
                    className="body-copy rounded-lg border border-(--soft-black)/20 px-3 py-2 disabled:opacity-50"
                  >
                    {requestBusy === `${item.organizationId}:${item.adminRequestId}` ? "Saving…" : "Reject"}
                  </button>
                  <button
                    type="button"
                    disabled={requestBusy !== ""}
                    onClick={() => resolveAdminRequest(item, "approved")}
                    className="body-copy rounded-lg bg-(--nyu-indigo) px-3 py-2 text-(--paper) disabled:opacity-50"
                  >
                    {requestBusy === `${item.organizationId}:${item.adminRequestId}` ? "Saving…" : "Approve"}
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <section className="flex flex-1 flex-col bg-(--parchment) p-8 pb-26 text-(--soft-black) rounded-4xl inset-shadow-sm shadow-[0px_-3px_8px_color-mix(in_srgb,var(--soft-black)_25%,transparent)] mt-3">
      <div className="mx-auto flex w-full max-w-md flex-col">
        <div className="flex items-center justify-between gap-3">
          <h1 className="heading">Notifications</h1>
          <button
            type="button"
            onClick={goBack}
            aria-label="Back"
            className="flex size-10 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)"
          >
            <img src={arrowBack} alt="" className="size-8 brightness-0" />
          </button>
        </div>

        <div className="mt-2 flex items-center justify-between">
          {unreadCount > 0 ? (
            <p className="body-copy opacity-70">{unreadCount} unread</p>
          ) : (
            <span />
          )}
          {notifications.length > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="body-copy underline underline-offset-4"
            >
              Clear All
            </button>
          )}
        </div>

        {renderContent()}
      </div>
    </section>
  );
}
