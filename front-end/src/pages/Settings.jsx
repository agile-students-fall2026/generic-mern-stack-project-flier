import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import arrowBack from "../assets/arrow-back-40px.svg";
import { clearToken, getToken } from "../utils/auth";

export default function Settings() {
  const navigate = useNavigate();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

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

  return (
    <>
      <section className="flex flex-1 flex-col bg-(--parchment) p-8 pb-28 text-(--soft-black) rounded-4xl inset-shadow-sm shadow-[0px_-3px_8px_color-mix(in_srgb,var(--soft-black)_25%,transparent)] mt-3">
        <div className="mx-auto flex w-full max-w-md flex-col">
          <div className="flex items-center justify-between">
            <h1 className="heading">Settings</h1>
            <Link
              to="/profile"
              aria-label="Back"
              className="flex size-10 items-center justify-center rounded-full"
            >
              <img src={arrowBack} alt="" className="size-8 brightness-0" />
            </Link>
          </div>

          <div className="mt-8 flex flex-col gap-3">
            <div className="flex items-center justify-between bg-(--paper) p-4">
              <span className="body-copy">Notifications</span>
              <input type="checkbox" defaultChecked />
            </div>

            <div className="flex items-center justify-between bg-(--paper) p-4">
              <span className="body-copy">Dark Mode</span>
              <input type="checkbox" />
            </div>

            <div className="bg-(--paper) p-4">
              <button
                type="button"
                className="body-copy underline underline-offset-4 text-red-950"
              >
                Log out
              </button>
            </div>

            <div className="bg-red-950 p-4">
              <button
                type="button"
                onClick={() => { setDeleteError(""); setDeleteDialogOpen(true); }}
                className="body-copy font-semibold text-(--paper) underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)"
              >
                Delete Account
              </button>
            </div>
          </div>
        </div>
      </section>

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
    </>
  );
}
