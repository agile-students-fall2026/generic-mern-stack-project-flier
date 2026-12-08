import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import arrowBack from "../assets/arrow-back-40px.svg";
import editIcon from "../assets/edit-square-40px.svg";
import { useOrgs } from "../hooks/useOrgs";
import { useFavorites } from "../hooks/useFavorites";
import { useCurrentUser } from "../hooks/useCurrentUser";
import FavoriteButton from "../components/FavoriteButton";
import { EmptyState, ErrorState, LoadingState } from "../components/LoadingState";

function ClubDetailPanel({ club, canManage, onSave }) {
  const [adminRequested, setAdminRequested] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const {
    isFavorite,
    toggleFavorite,
    error: favoritesError,
  } = useFavorites();

  async function handleSave(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setSaving(true);
    setEditError("");
    try {
      await onSave({ name: formData.get("name"), description: formData.get("description") });
      setEditing(false);
    } catch (saveError) {
      setEditError(saveError instanceof TypeError
        ? "We're having trouble connecting. Please try again in a moment."
        : saveError.message || "Could not update organization.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="flex flex-1 flex-col bg-(--parchment) p-8 pb-26 text-(--soft-black) rounded-4xl inset-shadow-sm shadow-[0px_-3px_8px_color-mix(in_srgb,var(--soft-black)_25%,transparent)] mt-3">
      <div className="mx-auto flex w-full flex-1 flex-col items-center">
        <div className="relative flex w-full items-center justify-center">
          <img
            src={club.logo}
            alt=""
            className="size-36 rounded-full object-cover"
          />
          <Link
            to="/organizations"
            aria-label="Back to organization list"
            className="absolute right-0 top-0 flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)"
          >
            <img src={arrowBack} alt="" className="size-8 brightness-0" />
          </Link>
        </div>

        <div className="mt-6 flex w-full flex-wrap items-center justify-center gap-2">
          <h1 className="heading max-w-full text-center">{club.name}</h1>
          {canManage && !editing ? (
            <button type="button" aria-label="Edit organization" onClick={() => setEditing(true)} className="flex size-10 items-center justify-center focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)">
              <img src={editIcon} alt="" aria-hidden="true" className="size-8 brightness-0" />
            </button>
          ) : null}
          <FavoriteButton
            isFavorite={isFavorite(club.id)}
            onToggle={() => toggleFavorite(club.id)}
            orgName={club.name}
          />
        </div>
        {favoritesError ? (
          <p role="alert" className="body-copy mt-2 text-center">{favoritesError}</p>
        ) : null}
        <a
          href={`mailto:${club.email}`}
          className="body-copy mt-2 underline underline-offset-4"
        >
          {club.email}
        </a>

        <div className="mt-8 flex min-h-72 w-full flex-1 flex-col bg-(--paper) px-6 py-6">
          {editing ? (
            <form onSubmit={handleSave} className="flex flex-col gap-3">
              <label className="body-copy flex flex-col gap-1">Organization name<input name="name" defaultValue={club.name} required className="rounded-lg border border-(--soft-black)/20 bg-(--paper) px-3 py-2" /></label>
              <label className="body-copy flex flex-col gap-1">Description<textarea name="description" defaultValue={club.description} rows="3" className="rounded-lg border border-(--soft-black)/20 bg-(--paper) px-3 py-2" /></label>
              {editError ? <p role="alert" className="body-copy text-red-950">{editError}</p> : null}
              <div className="flex gap-3">
                <button type="submit" disabled={saving} className="body-copy rounded-xl bg-(--nyu-indigo) px-4 py-2 text-(--paper) disabled:opacity-60">{saving ? "Saving…" : "Save"}</button>
                <button type="button" disabled={saving} onClick={() => { setEditing(false); setEditError(""); }} className="body-copy rounded-xl bg-(--parchment) px-4 py-2 disabled:opacity-60">Cancel</button>
              </div>
            </form>
          ) : <p className="body-copy">{club.description}</p>}
          {Array.isArray(club.flyers) && club.flyers.length === 0 && <EmptyState className="mt-6"><p className="body-copy">This organization has not posted any flyers yet.</p></EmptyState>}
          <div className="mt-auto flex flex-col items-start gap-4 pt-10">
            <button
              type="button"
              onClick={() => setAdminRequested(true)}
              disabled={adminRequested}
              className="body-copy underline underline-offset-4 disabled:cursor-default focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)"
            >
              {adminRequested ? "Admin access requested" : "Request Admin Access"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function ClubDetails() {
  const { clubId } = useParams();
  const { organization, loading, error, updateOrganization } = useOrgs({ id: clubId });
  const { user } = useCurrentUser();

  if (loading || error || !organization) {
    return (
      <section className="flex flex-1 flex-col bg-(--parchment) px-5 pt-8 pb-10 text-(--soft-black)">
        <div className="mx-auto flex w-full max-w-md flex-col gap-4">
          {loading ? <LoadingState label="Loading organization…" /> : error ? <ErrorState>{error}</ErrorState> : <EmptyState><p className="body-copy">This organization was not found.</p></EmptyState>}
          <Link to="/organizations" className="body-copy underline underline-offset-4">
            Back to organization list
          </Link>
        </div>
      </section>
    );
  }

  const userId = String(user?.id ?? user?._id ?? "");
  const canManage = organization.members?.some((member) =>
    String(member.userId?.id ?? member.userId?._id ?? member.userId) === userId
    && member.role === "admin"
  );

  return <ClubDetailPanel key={organization.id} club={organization} canManage={canManage} onSave={updateOrganization} />;
}
