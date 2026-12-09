import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import arrowBack from "../assets/arrow-back-40px.svg";
import ClubCard from "../components/ClubCard";
import { useCurrentUser } from "../hooks/useCurrentUser";
import { useOrgs } from "../hooks/useOrgs";
import { getToken } from "../utils/auth";
import { EmptyState, ErrorState, LoadingState } from "../components/LoadingState";

export default function MyOrganizations() {
  const { user, loading: userLoading, error: userError, signedOut } = useCurrentUser();
  const { organizations, loading: organizationsLoading, error, refetch } = useOrgs({
    enabled: !userLoading && Boolean(user),
  });
  const userId = String(user?.id ?? user?._id ?? "");
  const adminOrganizations = organizations.filter((organization) =>
    organization.members?.some((member) =>
      String(member.userId?.id ?? member.userId?._id ?? member.userId) === userId
      && member.role === "admin"
    )
  );
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [logoFileName, setLogoFileName] = useState("");
  const logoInput = useRef(null);

  async function handleCreate(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setSaving(true);
    setFormError("");

    try {
      let logo = "";
      const image = formData.get("logo");
      if (image?.size) {
        const uploadData = new FormData();
        uploadData.append("image", image);
        const uploadResponse = await fetch("/api/uploads", {
          method: "POST",
          headers: { Authorization: `Bearer ${getToken()}` },
          body: uploadData,
        });
        const uploaded = await uploadResponse.json();
        if (!uploadResponse.ok || !uploaded.url) { throw new Error(uploaded.error || "Could not upload logo."); }
        logo = uploaded.url;
      }

      const response = await fetch("/api/organizations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          description: formData.get("description"),
          logo,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) { throw new Error(data.message || "Could not create organization."); }

      form.reset();
      setLogoFileName("");
      setFormOpen(false);
      refetch();
    } catch (submissionError) {
      setFormError(submissionError instanceof TypeError
        ? "We're having trouble connecting. Please try again in a moment."
        : submissionError.message || "Could not create organization.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-3 flex flex-1 flex-col rounded-4xl bg-(--parchment) p-8 pb-28 text-(--soft-black) inset-shadow-sm shadow-[0px_-3px_8px_color-mix(in_srgb,var(--soft-black)_25%,transparent)]">
      <div className="mx-auto flex w-full max-w-md flex-col">
        <div className="flex items-center gap-2 justify-between">
          <h1 className="heading">My Organizations</h1>
          <Link to="/profile" aria-label="Back to profile" className="flex size-10 shrink-0 items-center justify-center focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)">
            <img src={arrowBack} alt="" className="size-8 brightness-0" />
          </Link>
        </div>

        {user ? (
          <button type="button" onClick={() => { setFormOpen((open) => !open); setLogoFileName(""); }} className="body-copy mt-4 self-start rounded-xl bg-(--nyu-indigo) px-4 py-3 shadow-md inset-shadow-sm underline-offset-4 focus-visible:outline-2 focus-visible:outline-(--nyu-indigo) text-(--paper)">
            {formOpen ? "Cancel" : "Create an Organization"}
          </button>
        ) : null}

        {formOpen && user ? (
          <form onSubmit={handleCreate} className="mt-4 flex flex-col gap-3 rounded-2xl bg-(--paper) p-4 shadow-md inset-shadow-sm">
            <label className="body-copy flex flex-col gap-1">Organization Name<input name="name" required className="rounded-lg border border-(--soft-black)/20 px-3 py-2" /></label>
            <label className="body-copy flex flex-col gap-1">Contact Email<input name="email" type="email" required className="rounded-lg border border-(--soft-black)/20 px-3 py-2" /></label>
            <label className="body-copy flex flex-col gap-1">Description<textarea name="description" rows="3" className="rounded-lg border border-(--soft-black)/20 px-3 py-2" /></label>
            <div className="flex flex-col gap-1">
              <label htmlFor="organization-logo" className="body-copy">Logo Image (optional)</label>
              <input
                ref={logoInput}
                id="organization-logo"
                name="logo"
                type="file"
                accept="image/*"
                onChange={(event) => setLogoFileName(event.target.files?.[0]?.name ?? "")}
                className="peer sr-only"
              />
              <div className="flex min-w-0 items-center gap-3 rounded-lg border border-(--soft-black)/20 bg-(--parchment) p-2 peer-focus-visible:outline-2 peer-focus-visible:outline-(--nyu-indigo)">
                <button type="button" onClick={() => logoInput.current?.click()} className="body-copy shrink-0 rounded-md bg-(--paper) px-3 py-2 shadow-sm focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)">
                  Choose Image
                </button>
                <span className="body-copy min-w-0 truncate text-sm text-(--soft-black)/70" aria-live="polite">
                  {logoFileName || "No image selected"}
                </span>
              </div>
            </div>
            {formError ? <p role="alert" className="body-copy text-red-950">{formError}</p> : null}
            <button type="submit" disabled={saving} className="feature-copy rounded-xl bg-(--nyu-indigo) px-4 py-3 text-(--paper) disabled:opacity-60">{saving ? "Creating…" : "Create Organization"}</button>
          </form>
        ) : null}

        {userLoading || organizationsLoading ? <LoadingState label="Loading your organizations…" className="mt-4" /> : userError ? <ErrorState className="mt-4">{userError}</ErrorState> : error ? <ErrorState className="mt-4">{error}</ErrorState> : adminOrganizations.length > 0 ? (
          <ul className="mt-4 flex flex-col gap-3">
            {adminOrganizations.map((club) => (
              <ClubCard key={club.id} club={club} />
            ))}
          </ul>
        ) : (
          <EmptyState className="mt-4">
            <p className="body-copy">{signedOut ? "Sign in to see organizations you administer." : "You aren&apos;t an admin of any organizations yet."}</p>
            {signedOut ? <Link to="/login" className="body-copy underline">Log in</Link> : null}
            <Link to="/organizations" className="body-copy underline">
              Browse Organizations
            </Link>
          </EmptyState>
        )}
      </div>
    </section>
  );
}
