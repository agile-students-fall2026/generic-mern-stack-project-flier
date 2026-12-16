import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import arrowBack from "../assets/arrow-back-40px.svg";
import editIcon from "../assets/edit-square-40px.svg";
import groupsIcon from "../assets/groups-40px-black.svg";
import FavoriteButton from "../components/FavoriteButton";
import Flyer from "../components/Flyer";
import ImagePicker from "../components/ImagePicker";
import OrganizationLogo from "../components/OrganizationLogo";
import { EmptyState, ErrorState, LoadingState } from "../components/LoadingState";
import { useCurrentUser } from "../hooks/useCurrentUser";
import { useFavorites } from "../hooks/useFavorites";
import { useFlyers } from "../hooks/useFlyers";
import { useOrgs } from "../hooks/useOrgs";
import { getToken } from "../utils/auth";
import { uploadImage } from "../utils/imageUpload";

function ClubDetailPanel({ club, canManage, onSave, onDelete, onRefresh, user }) {
  const [activeTab, setActiveTab] = useState("about");
  const [logoFile, setLogoFile] = useState(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [requests, setRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestsError, setRequestsError] = useState("");
  const [requestBusy, setRequestBusy] = useState(false);
  const {
    isFavorite,
    toggleFavorite,
    error: favoritesError,
  } = useFavorites();
  const {
    flyers,
    loading: flyersLoading,
    error: flyersError,
  } = useFlyers();
  const userId = String(user?.id ?? user?._id ?? "");
  const clubFlyers = flyers.filter((flyer) => String(flyer.organizationId) === String(club.id));
  const canDelete = canManage && user?.accountType === "club";
  const hasAdmin = club.members?.some((member) => member.role === "admin");
  const ownRequest = [...requests]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .find((request) => String(request.userId?.id ?? request.userId?._id ?? request.userId) === userId);

  async function loadRequests() {
    const token = getToken();
    if (!token) { return; }
    setRequestsLoading(true);
    setRequestsError("");
    try {
      const response = await fetch(`/api/organizations/${encodeURIComponent(club.id)}/admin-requests`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success || !Array.isArray(data.requests)) {
        throw new Error(data.message || "Could not load admin requests.");
      }
      setRequests(data.requests);
    } catch (requestError) {
      setRequestsError(requestError instanceof TypeError
        ? "We're having trouble connecting. Please try again in a moment."
        : requestError.message || "Could not load admin requests.");
    } finally {
      setRequestsLoading(false);
    }
  }

  async function openMembersTab() {
    setActiveTab("members");
    await loadRequests();
  }

  async function handleAdminRequest() {
    setRequestsError("");
    setRequestBusy(true);
    try {
      const response = await fetch(`/api/organizations/${encodeURIComponent(club.id)}/admin-requests`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not request admin access.");
      }
      await loadRequests();
    } catch (requestError) {
      setRequestsError(requestError instanceof TypeError
        ? "We're having trouble connecting. Please try again in a moment."
        : requestError.message || "Could not request admin access.");
    } finally {
      setRequestBusy(false);
    }
  }

  async function handleResolveRequest(requestId, status) {
    setRequestsError("");
    setRequestBusy(true);
    try {
      const response = await fetch(
        `/api/organizations/${encodeURIComponent(club.id)}/admin-requests/${encodeURIComponent(requestId)}`,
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
        throw new Error(data.message || "Could not update admin request.");
      }
      await Promise.all([loadRequests(), onRefresh()]);
    } catch (requestError) {
      setRequestsError(requestError instanceof TypeError
        ? "We're having trouble connecting. Please try again in a moment."
        : requestError.message || "Could not update admin request.");
    } finally {
      setRequestBusy(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setDeleteError("");
    try {
      await onDelete();
    } catch (deleteFailure) {
      setDeleteError(deleteFailure instanceof TypeError
        ? "We're having trouble connecting. Please try again in a moment."
        : deleteFailure.message || "Could not delete organization.");
      setDeleting(false);
    }
  }

  function resetLogoEdits() {
    setLogoFile(null);
    setRemoveLogo(false);
  }

  async function handleSave(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setSaving(true);
    setEditError("");
    try {
      const updates = { name: formData.get("name"), description: formData.get("description") };
      if (logoFile) {
        updates.logo = await uploadImage(logoFile, "Could not upload logo.");
      } else if (removeLogo) {
        updates.logo = "";
      }
      await onSave(updates);
      resetLogoEdits();
      setEditing(false);
    } catch (saveError) {
      setEditError(saveError instanceof TypeError
        ? "We're having trouble connecting. Please try again in a moment."
        : saveError.message || "Could not update organization.");
    } finally {
      setSaving(false);
    }
  }

  const memberContent = (
    <div className="flex flex-col gap-8">
      <section>
        <h2 className="subheading">Members</h2>
        {club.members?.length ? (
          <ul className="mt-3 flex flex-col gap-2">
            {club.members.map((member) => {
              const memberUser = member.userId;
              const memberId = memberUser?.id ?? memberUser?._id ?? memberUser;
              return (
                <li key={String(memberId)} className="flex items-center justify-between gap-3 rounded-xl bg-(--parchment) px-4 py-3">
                  <span className="body-copy min-w-0 truncate">{memberUser?.username || "Organization member"}</span>
                  <span className="body-copy shrink-0 text-sm text-(--soft-black)/70">{member.role === "admin" ? "Admin" : "Member"}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState className="mt-3"><p className="body-copy">No members yet.</p></EmptyState>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between gap-3">
          <h2 className="subheading">Admin Requests</h2>
          {canManage && requests.length > 0 ? <span className="body-copy text-sm">{requests.length} pending</span> : null}
        </div>
        {canManage ? (
          requestsLoading ? <LoadingState label="Loading requests…" className="mt-3" />
            : requestsError ? <ErrorState className="mt-3">{requestsError}</ErrorState>
              : requests.length ? (
                <ul className="mt-3 flex flex-col gap-3">
                  {requests.map((request) => (
                    <li key={String(request.id ?? request._id)} className="rounded-xl bg-(--parchment) p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="body-copy">{request.userId?.username || "Member"}</p>
                          <p className="body-copy text-sm text-(--soft-black)/60">Requested admin access</p>
                        </div>
                        <div className="flex gap-2">
                          <button type="button" disabled={requestBusy} onClick={() => handleResolveRequest(request.id ?? request._id, "rejected")} className="body-copy rounded-lg border border-(--soft-black)/20 px-3 py-2 disabled:opacity-50">Reject</button>
                          <button type="button" disabled={requestBusy} onClick={() => handleResolveRequest(request.id ?? request._id, "approved")} className="body-copy rounded-lg bg-(--nyu-indigo) px-3 py-2 text-(--paper) disabled:opacity-50">Approve</button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState className="mt-3"><p className="body-copy">No pending admin requests.</p></EmptyState>
        ) : (
          <div className="mt-3 flex flex-col gap-3">
            {requestsError ? <ErrorState>{requestsError}</ErrorState> : null}
            {ownRequest ? (
              <p className="body-copy rounded-xl bg-(--parchment) p-4">
                {ownRequest.status === "pending" ? "Your admin request is pending." : ownRequest.status === "approved" ? "Your admin request was approved." : "Your admin request was declined. Contact the organization if you need to discuss it."}
              </p>
            ) : null}
            {!hasAdmin ? (
              <p className="body-copy">This organization has no admin to review requests. Contact <a href={`mailto:${club.email}`} className="underline underline-offset-4">the organization</a>.</p>
            ) : userId && !canManage && !ownRequest ? (
              <button type="button" disabled={requestBusy || requestsLoading} onClick={handleAdminRequest} className="body-copy self-start rounded-xl bg-(--nyu-indigo) px-4 py-3 text-(--paper) disabled:opacity-50">
                {requestBusy ? "Sending request…" : "Request Admin Access"}
              </button>
            ) : !userId ? <Link to="/login" className="body-copy self-start underline underline-offset-4">Sign in to request admin access</Link> : null}
          </div>
        )}
      </section>
    </div>
  );

  return (
    <section className="flex flex-1 flex-col bg-(--parchment) p-8 pb-26 text-(--soft-black) rounded-4xl inset-shadow-sm shadow-[0px_-3px_8px_color-mix(in_srgb,var(--soft-black)_25%,transparent)] mt-3">
      <div className="mx-auto flex w-full flex-1 flex-col items-center">
        <div className="relative flex w-full items-center justify-center">
          <OrganizationLogo name={club.name} logo={club.logo} className="size-36 text-6xl" />
          <Link to="/organizations" aria-label="Back to organization list" className="absolute right-0 top-0 flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)">
            <img src={arrowBack} alt="" className="size-8 brightness-0" />
          </Link>
        </div>

        <div className="mt-6 flex w-full flex-wrap items-center justify-center gap-2">
          <h1 className="heading max-w-full text-center">{club.name}</h1>
          {canManage && !editing && activeTab === "about" ? (
            <button type="button" aria-label="Edit organization" onClick={() => setEditing(true)} className="flex size-10 items-center justify-center focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)">
              <img src={editIcon} alt="" aria-hidden="true" className="size-8 brightness-0" />
            </button>
          ) : null}
          <FavoriteButton isFavorite={isFavorite(club.id)} onToggle={() => toggleFavorite(club.id)} orgName={club.name} />
        </div>
        {favoritesError ? <p role="alert" className="body-copy mt-2 text-center">{favoritesError}</p> : null}
        <a href={`mailto:${club.email}`} className="body-copy mt-2 underline underline-offset-4">{club.email}</a>

        <div className="mt-8 w-full">
          <div role="tablist" aria-label={`${club.name} details`} className="flex border-b border-(--soft-black)/15">
            <button
              id="club-about-tab"
              type="button"
              role="tab"
              aria-selected={activeTab === "about"}
              aria-controls="club-about-panel"
              onClick={() => setActiveTab("about")}
              className={`body-copy flex-1 border-b-2 px-3 py-3 ${activeTab === "about" ? "border-(--nyu-indigo) text-(--nyu-indigo)" : "border-transparent text-(--soft-black)/70"}`}
            >
              About & Flyers
            </button>
            <button
              id="club-members-tab"
              type="button"
              role="tab"
              aria-selected={activeTab === "members"}
              aria-controls="club-members-panel"
              onClick={openMembersTab}
              className={`body-copy flex flex-1 items-center justify-center gap-2 border-b-2 px-3 py-3 ${activeTab === "members" ? "border-(--nyu-indigo) text-(--nyu-indigo)" : "border-transparent text-(--soft-black)/70"}`}
            >
              <img src={groupsIcon} alt="" aria-hidden="true" className="size-6" />
              Members
            </button>
          </div>

          <div className="min-h-72 bg-(--paper) px-6 py-6">
            <section id="club-about-panel" role="tabpanel" aria-labelledby="club-about-tab" hidden={activeTab !== "about"} className="flex flex-col gap-8">
                {editing ? (
                  <form onSubmit={handleSave} className="flex flex-col gap-3">
                    <ImagePicker
                      id="organization-logo-edit"
                      label="logo"
                      currentUrl={club.logo}
                      fallback={<OrganizationLogo name={club.name} logo="" className="size-full text-3xl" />}
                      file={logoFile}
                      removed={removeLogo}
                      disabled={saving}
                      onChange={({ file, removed }) => { setLogoFile(file); setRemoveLogo(removed); setEditError(""); }}
                    />
                    <label className="body-copy flex flex-col gap-1">Organization name<input name="name" defaultValue={club.name} required className="rounded-lg border border-(--soft-black)/20 bg-(--paper) px-3 py-2" /></label>
                    <label className="body-copy flex flex-col gap-1">Description<textarea name="description" defaultValue={club.description} rows="3" className="rounded-lg border border-(--soft-black)/20 bg-(--paper) px-3 py-2" /></label>
                    {editError ? <p role="alert" className="body-copy text-red-950">{editError}</p> : null}
                    <div className="flex gap-3">
                      <button type="submit" disabled={saving} className="body-copy rounded-xl bg-(--nyu-indigo) px-4 py-2 text-(--paper) disabled:opacity-60">{saving ? "Saving…" : "Save"}</button>
                      <button type="button" disabled={saving} onClick={() => { setEditing(false); setEditError(""); resetLogoEdits(); }} className="body-copy rounded-xl bg-(--parchment) px-4 py-2 disabled:opacity-60">Cancel</button>
                    </div>
                  </form>
                ) : (
                  <section>
                    <h2 className="subheading">Description</h2>
                    <p className="body-copy mt-2">{club.description || "No description yet."}</p>
                  </section>
                )}

                {canDelete && !editing ? (
                  <button
                    type="button"
                    onClick={() => { setDeleteError(""); setDeleteDialogOpen(true); }}
                    className="body-copy self-start rounded-xl bg-red-950 px-4 py-3 text-(--paper) focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)"
                  >
                    Delete Organization
                  </button>
                ) : null}

                <section>
                  <h2 className="subheading">Flyers</h2>
                  {flyersLoading ? <LoadingState label="Loading flyers…" className="mt-3" />
                    : flyersError ? <ErrorState className="mt-3">{flyersError}</ErrorState>
                      : clubFlyers.length ? (
                        <div className="mt-3 flex gap-3 overflow-x-auto">
                          {clubFlyers.map((flyer) => <Flyer key={flyer.id} flyer={flyer} mode="carousel" />)}
                        </div>
                      ) : <EmptyState className="mt-3"><p className="body-copy">This organization has not posted any flyers yet.</p></EmptyState>}
                </section>
            </section>
            <section id="club-members-panel" role="tabpanel" aria-labelledby="club-members-tab" hidden={activeTab !== "members"}>
              {memberContent}
            </section>
          </div>
        </div>
      </div>

      {deleteDialogOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-(--soft-black)/60 p-6">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-organization-title"
            aria-describedby="delete-organization-description"
            className="w-full max-w-md rounded-2xl bg-(--parchment) p-8 text-(--soft-black) shadow-xl"
          >
            <h2 id="delete-organization-title" className="heading">Delete Organization?</h2>
            <p id="delete-organization-description" className="body-copy mt-3">
              {club.name} and all of its flyers will be permanently deleted. This cannot be undone.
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
                {deleting ? "Deleting…" : "Delete Organization"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </section>
  );
}

export default function ClubDetails() {
  const { clubId } = useParams();
  const navigate = useNavigate();
  const { organization, loading, error, updateOrganization, deleteOrganization, refetch } = useOrgs({ id: clubId });
  const { user } = useCurrentUser();

  async function handleDelete() {
    await deleteOrganization();
    navigate("/organizations", { replace: true });
  }

  if (loading || error || !organization) {
    return (
      <section className="flex flex-1 flex-col bg-(--parchment) px-5 pt-8 pb-10 text-(--soft-black)">
        <div className="mx-auto flex w-full max-w-md flex-col gap-4">
          {loading ? <LoadingState label="Loading organization…" /> : error ? <ErrorState>{error}</ErrorState> : <EmptyState><p className="body-copy">This organization was not found.</p></EmptyState>}
          <Link to="/organizations" className="body-copy underline underline-offset-4">Back to organization list</Link>
        </div>
      </section>
    );
  }

  const userId = String(user?.id ?? user?._id ?? "");
  const canManage = organization.members?.some((member) =>
    String(member.userId?.id ?? member.userId?._id ?? member.userId) === userId
    && member.role === "admin"
  );

  return (
    <ClubDetailPanel
      key={organization.id}
      club={organization}
      canManage={canManage}
      onSave={updateOrganization}
      onDelete={handleDelete}
      onRefresh={refetch}
      user={user}
    />
  );
}
