import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { ErrorState, LoadingState } from "../components/LoadingState";
import { useCurrentUser } from "../hooks/useCurrentUser";
import { clearToken, getToken } from "../utils/auth";
import editIcon from "../assets/edit-40px.svg";
import groupIcon from "../assets/group-40px.svg";
import notificationsIcon from "../assets/notifications-40px-white.svg";
import logoutIcon from "../assets/logout-40px.svg";
import starIcon from "../assets/star-filled-40px-black.svg";
import PLACEHOLDER_PROFILE_PHOTO from "../assets/profile-placeholder.svg";

const accountItems = [
  { label: "Edit Profile", icon: editIcon, to: "/edit-profile" },
  { label: "My Organizations", icon: groupIcon, to: "/my-organizations" },
  { label: "My Favorites", icon: starIcon, to: "/favorites" },
  { label: "Notifications", icon: notificationsIcon, to: "/notifications" },
];

const appItems = [
  { label: "Log Out", icon: logoutIcon, to: "/", onClick: clearToken },
];

function MenuRow({ icon, label, to, onClick }) {
  return (
    <li>
      <Link to={to} onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
        <img src={icon} alt="" className="size-5 brightness-0" />
        <span className="body-copy">{label}</span>
      </Link>
    </li>
  );
}

function MenuCard({ items }) {
  return (
    <ul className="w-full overflow-hidden rounded-2xl bg-(--paper) shadow-md inset-shadow-sm">
      {items.map((item) => (
        <MenuRow key={item.label} icon={item.icon} label={item.label} to={item.to} onClick={item.onClick} />
      ))}
    </ul>
  );
}

export default function Profile() {
  const navigate = useNavigate();
  const location = useLocation();
  const [notice] = useState(location.state?.notice || "");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const { user, loading, error, signedOut } = useCurrentUser();

  async function handleDeleteAccount() {
    setDeleteError("");
    setDeleting(true);
    try {
      const response = await fetch("/api/auth/me", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not delete your account.");
      }
      clearToken();
      navigate("/", { replace: true });
    } catch (deleteFailure) {
      setDeleteError(deleteFailure instanceof TypeError
        ? "We're having trouble connecting. Please try again in a moment."
        : deleteFailure.message || "Could not delete your account.");
    } finally {
      setDeleting(false);
    }
  }

  if (signedOut) {
    return <Navigate to="/login" replace />;
  }

  return (
    <section className="flex flex-1 flex-col items-center bg-(--parchment) p-8 pb-28 text-(--soft-black) rounded-4xl inset-shadow-sm shadow-[0px_-3px_8px_color-mix(in_srgb,var(--soft-black)_25%,transparent)] mt-3">
      <div className="flex w-full max-w-md flex-col items-center py-8">
        {loading && <LoadingState label="Loading your profile…" className="w-full" />}
        {error && <ErrorState className="w-full">{error}</ErrorState>}
        {notice && <p role="status" className="body-copy mt-4 rounded-xl bg-(--paper) px-4 py-3 text-center shadow-sm">{notice}</p>}
        {user && (
          <>
            <img
              src={user.profilePicture || PLACEHOLDER_PROFILE_PHOTO}
              alt=""
              className="size-36 shrink-0 aspect-square overflow-hidden rounded-2xl bg-(--paper) object-cover shadow-md ring-4 ring-(--paper)"
            />
            <h1 className="heading mt-4 text-center">{user.username}</h1>
            <p className="body-copy text-center">{user.email}</p>
          </>
        )}
        <div className="mt-6 flex w-full flex-col gap-3">
          <MenuCard items={accountItems} className=""/>
          {user && (
            <button
              type="button"
              onClick={() => { setDeleteError(""); setDeleteDialogOpen(true); }}
              className="w-full rounded-2xl bg-red-950 p-4 text-left body-copy font-semibold text-(--paper) focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)"
            >
              Delete Account
            </button>
          )}
          <MenuCard items={appItems} />
        </div>
      </div>

      {deleteDialogOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-(--soft-black)/60 p-6">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            aria-describedby="delete-account-description"
            className="w-full max-w-md rounded-2xl bg-(--parchment) p-8 text-(--soft-black) shadow-xl"
          >
            <h2 id="delete-account-title" className="heading">Delete Account?</h2>
            <p id="delete-account-description" className="body-copy mt-3">
              Your account, favorites, notifications, and organization memberships will be permanently deleted. Organization pages and flyers will remain published. If other members remain in an organization you administer, one will become its admin.
            </p>
            {deleteError ? <p role="alert" className="body-copy mt-3 text-red-950">{deleteError}</p> : null}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteDialogOpen(false)}
                disabled={deleting}
                className="feature-copy rounded-lg border border-(--soft-black) px-4 py-2 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deleting}
                className="feature-copy rounded-lg border border-red-950 bg-red-950 px-4 py-2 text-(--paper) disabled:opacity-50"
              >
                {deleting ? "Deleting…" : "Delete Account"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </section>
  );
}
