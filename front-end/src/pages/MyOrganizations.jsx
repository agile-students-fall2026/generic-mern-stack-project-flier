import { useState } from "react";
import { Link } from "react-router-dom";
import arrowBack from "../assets/arrow-back-40px.svg";
import ClubCard from "../components/ClubCard";
import { useOrgs } from "../hooks/useOrgs";
import { EmptyState, ErrorState, LoadingState } from "../components/LoadingState";

export default function MyOrganizations() {
  const { organizations, loading, error, refetch } = useOrgs();
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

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
        const uploadResponse = await fetch("/api/uploads", { method: "POST", body: uploadData });
        const uploaded = await uploadResponse.json();
        if (!uploadResponse.ok || !uploaded.url) throw new Error(uploaded.error || "Could not upload logo.");
        logo = uploaded.url;
      }

      const response = await fetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          description: formData.get("description"),
          logo,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Could not create organization.");

      form.reset();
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
    <section className="flex flex-1 flex-col bg-(--parchment) p-8 pb-28 text-(--soft-black) rounded-t-4xl inset-shadow-sm shadow-[0px_-3px_8px_rgba(0,0,0,0.25)] mt-3">
      <div className="mx-auto flex w-full max-w-md flex-col">
        <div className="flex items-center gap-2 justify-between">
          <h1 className="heading">My Organizations</h1>
          <Link to="/profile" aria-label="Back to profile" className="flex size-10 shrink-0 items-center justify-center focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)">
            <img src={arrowBack} alt="" className="size-8 brightness-0" />
          </Link>
        </div>

        <button type="button" onClick={() => setFormOpen((open) => !open)} className="body-copy mt-4 self-start rounded-xl bg-(--paper) px-4 py-3 shadow-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)">
          {formOpen ? "Cancel" : "Create Organization"}
        </button>

        {formOpen ? (
          <form onSubmit={handleCreate} className="mt-4 flex flex-col gap-3 rounded-2xl bg-(--paper) p-4 shadow-sm">
            <label className="body-copy flex flex-col gap-1">Organization name<input name="name" required className="rounded-lg border border-(--soft-black)/20 px-3 py-2" /></label>
            <label className="body-copy flex flex-col gap-1">Contact email<input name="email" type="email" required className="rounded-lg border border-(--soft-black)/20 px-3 py-2" /></label>
            <label className="body-copy flex flex-col gap-1">Description<textarea name="description" rows="3" className="rounded-lg border border-(--soft-black)/20 px-3 py-2" /></label>
            <label className="body-copy flex flex-col gap-1">Logo image (optional)<input name="logo" type="file" accept="image/*" className="rounded-lg border border-(--soft-black)/20 px-3 py-2" /></label>
            {formError ? <p role="alert" className="body-copy text-red-700">{formError}</p> : null}
            <button type="submit" disabled={saving} className="body-copy rounded-xl bg-(--nyu-indigo) px-4 py-3 text-white disabled:opacity-60">{saving ? "Creating…" : "Create organization"}</button>
          </form>
        ) : null}

        {loading ? <LoadingState label="Loading organizations…" className="mt-4" /> : error ? <ErrorState className="mt-4">{error}</ErrorState> : organizations.length > 0 ? (
          <ul className="mt-4 flex flex-col gap-3">
            {organizations.map((club) => (
              <ClubCard key={club.id} club={club} />
            ))}
          </ul>
        ) : (
          <EmptyState className="mt-4">
            <p className="body-copy">No organizations have been created yet.</p>
            <Link to="/organizations" className="body-copy underline">
              Browse Organizations
            </Link>
          </EmptyState>
        )}
      </div>
    </section>
  );
}
