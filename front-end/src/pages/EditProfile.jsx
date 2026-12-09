import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ErrorState, LoadingState } from "../components/LoadingState";
import { useCurrentUser } from "../hooks/useCurrentUser";
import { getToken, updateCurrentUser } from "../utils/auth";
import arrowBack from "../assets/arrow-back-40px.svg";
import PLACEHOLDER_PROFILE_PHOTO from "../assets/profile-placeholder.svg";

const inputClass = "w-full rounded-xl bg-(--paper) px-4 py-3 body-copy text-(--soft-black) inset-shadow-sm shadow-md focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)";

function ProfileForm({ user }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState(user.username || "");
  const [email, setEmail] = useState(user.email || "");
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState("");

  const usernameChanged = username.trim() !== (user.username || "");
  const emailChanged = email.trim().toLowerCase() !== (user.email || "").toLowerCase();
  const hasChanges = Boolean(imageFile || usernameChanged || emailChanged);

  function selectImage(event) {
    const file = event.target.files?.[0] || null;
    setImageFile(file);
    setMessage("");
    setFormError("");
    if (!file) {
      setPreview("");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPreview(String(reader.result));
    reader.readAsDataURL(file);
  }

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    setMessage("");
    try {
      const updates = {};
      if (imageFile) {
        const formData = new FormData();
        formData.append("image", imageFile);
        const uploadResponse = await fetch("/api/uploads", {
          method: "POST",
          headers: { Authorization: `Bearer ${getToken()}` },
          body: formData,
        });
        const uploadData = await uploadResponse.json().catch(() => ({}));
        if (!uploadResponse.ok || !uploadData.url) {
          throw new Error(uploadData.error || "Could not upload profile picture.");
        }
        updates.profilePicture = uploadData.url;
      }
      if (usernameChanged) {
        updates.username = username.trim();
      }
      if (emailChanged) {
        updates.email = email.trim();
      }

      const response = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify(updates),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Could not save your profile.");
      }

      updateCurrentUser(data.user);
      setImageFile(null);
      setPreview("");
      setMessage("Profile updated successfully.");
    } catch (saveError) {
      setFormError(saveError instanceof TypeError
        ? "We're having trouble connecting. Please try again in a moment."
        : saveError.message || "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="mt-6 rounded-3xl bg-(--parchment) p-5 shadow-md ring-1 ring-(--soft-black)/5 sm:p-7">
      <div className="flex flex-col items-center">
        <img
          src={preview || user.profilePicture || PLACEHOLDER_PROFILE_PHOTO}
          alt="Profile preview"
          className="size-24 shrink-0 aspect-square overflow-hidden rounded-full border border-(--soft-black)/15 bg-(--paper) object-cover shadow-sm"
        />
        <label htmlFor="profile-picture" className="body-copy mt-3 cursor-pointer rounded-full px-4 py-2 text-(--nyu-indigo) underline underline-offset-4 hover:bg-(--paper)">
          Change photo
        </label>
        <input id="profile-picture" type="file" accept="image/*" className="sr-only" onChange={selectImage} />
      </div>

      <div className="mt-7 flex flex-col gap-5">
        <label className="feature-copy flex flex-col gap-2 text-(--soft-black)">
          Username
          <input className={inputClass} value={username} onChange={(event) => { setUsername(event.target.value); setFormError(""); setMessage(""); }} autoComplete="username" required />
        </label>
        <label className="feature-copy flex flex-col gap-2 text-(--soft-black)">
          Email
          <input className={inputClass} type="email" value={email} onChange={(event) => { setEmail(event.target.value); setFormError(""); setMessage(""); }} autoComplete="email" required />
        </label>
      </div>

      {(formError || message) && (
        <p role={formError ? "alert" : "status"} className={`mt-5 rounded-xl px-3 py-2 body-copy ${formError ? "bg-(--paper) text-red-950" : "bg-(--paper) text-(--nyu-indigo)"}`}>
          {formError || message}
        </p>
      )}

      <div className="mt-7 flex gap-3">
        <button type="button" onClick={() => navigate("/profile")} className="feature-copy flex flex-1 items-center justify-center rounded-xl bg-(--paper) py-3 text-(--soft-black) shadow-sm ring-1 ring-(--soft-black)/10 active:scale-[0.99]">
          Cancel
        </button>
        <button type="submit" disabled={saving || !hasChanges} className="feature-copy flex flex-1 items-center justify-center rounded-xl bg-(--nyu-indigo) py-3 text-(--paper) shadow-md active:scale-[0.99] disabled:opacity-50">
          {saving ? "Saving…" : "Save Changes"}
        </button>
      </div>
    </form>
  );
}

export default function EditProfile() {
  const { user, loading, error, signedOut } = useCurrentUser();

  if (signedOut) {
    return <Navigate to="/login" replace />;
  }

  return (
    <section className="mt-3 flex flex-1 flex-col rounded-4xl bg-(--parchment) p-8 pb-28 text-(--soft-black) inset-shadow-sm shadow-[0px_-3px_8px_color-mix(in_srgb,var(--soft-black)_25%,transparent)]">
      <div className="mx-auto flex w-full max-w-md flex-col">
        <div className="flex items-center justify-between">
          <h1 className="heading">Edit Profile</h1>
          <Link to="/profile" aria-label="Back to profile" className="flex size-10 items-center justify-center rounded-full">
            <img src={arrowBack} alt="" className="size-8 brightness-0" />
          </Link>
        </div>
        {loading ? <LoadingState label="Loading your profile…" className="mt-6" />
          : error ? <p role="alert" className="body-copy mt-6 text-red-950">{error}</p>
            : user && <ProfileForm key={user.id || user._id} user={user} />}
      </div>
    </section>
  );
}
