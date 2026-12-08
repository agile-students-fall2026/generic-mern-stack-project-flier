import { Link, useNavigate, useParams } from "react-router-dom";
import { useState } from "react";
import Flyer from "../components/Flyer";
import { useFlyer } from "../hooks/useFlyer";
import { useFavorites } from "../hooks/useFavorites";
import { useCurrentUser } from "../hooks/useCurrentUser";
import { useOrgs } from "../hooks/useOrgs";
import { getToken } from "../utils/auth";
import { EmptyState, ErrorState, LoadingState } from "../components/LoadingState";

export default function FlyerDetails() {
  /* Grab the id from the URL params */
  const { flyerId } = useParams();
  const navigate = useNavigate();
  const { flyer, loading, error } = useFlyer(flyerId);
  const { user, loading: loadingUser } = useCurrentUser();
  const { organizations } = useOrgs({ enabled: !loadingUser && Boolean(user) });
  const [deleteError, setDeleteError] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const {
    isFavorite,
    toggleFavorite,
    error: favoritesError,
  } = useFavorites();
  const userId = String(user?.id ?? user?._id ?? "");
  const organization = organizations.find((item) => String(item.id ?? item._id) === String(flyer?.organizationId));
  const canManage = Boolean(userId && organization?.members?.some((member) =>
    String(member.userId?.id ?? member.userId?._id ?? member.userId) === userId
  ));

  async function handleDelete() {
    setDeleteError("");
    setDeleting(true);
    try {
      const response = await fetch(`/api/flyers/${encodeURIComponent(flyerId)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not delete flyer.");
      }
      navigate("/home");
    } catch (deleteFailure) {
      setDeleteError(deleteFailure instanceof TypeError
        ? "We're having trouble connecting. Please try again in a moment."
        : deleteFailure.message || "Could not delete flyer.");
    } finally {
      setDeleting(false);
    }
  }

  if (loading || error || !flyer) {
    return (
      <section className="flex flex-1 flex-col bg-(--parchment) p-8 text-(--soft-black)">
        <div className="mx-auto flex w-full max-w-md flex-col gap-4">
          {loading ? <LoadingState label="Loading flyer…" /> : error ? <ErrorState>{error}</ErrorState> : <EmptyState><p className="body-copy">This flyer was not found.</p></EmptyState>}
          <Link to="/home" className="body-copy underline underline-offset-4">Back to Main Feed</Link>
        </div>
      </section>
    );
  }

  return (
    <>
      <Flyer
        key={flyerId}
        flyer={flyer}
        mode="full"
        isFavorite={isFavorite(flyer.organizationId)}
        onToggleFavorite={() => toggleFavorite(flyer.organizationId)}
        favoriteError={favoritesError}
        canManage={canManage}
        onDelete={canManage ? () => setDeleteDialogOpen(true) : undefined}
      />
      {deleteDialogOpen && canManage ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-(--soft-black)/60 p-6">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-flyer-title"
            aria-describedby="delete-flyer-description"
            className="w-full max-w-md rounded-2xl bg-(--parchment) p-8 text-(--soft-black) shadow-xl"
          >
            <h2 id="delete-flyer-title" className="heading">Delete Flyer?</h2>
            <p id="delete-flyer-description" className="body-copy mt-3">
              This will permanently delete “{flyer.title}”. This action cannot be undone.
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
                onClick={handleDelete}
                disabled={deleting}
                className="feature-copy rounded-lg border border-red-950 bg-red-950 px-4 py-2 text-(--paper) disabled:opacity-50"
              >
                {deleting ? "Deleting…" : "Delete Flyer"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
