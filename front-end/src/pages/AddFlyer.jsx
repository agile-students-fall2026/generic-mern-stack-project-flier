import { Link, useNavigate } from "react-router-dom";
import AddFlyerForm from "../components/AddFlyerForm";
import { useCurrentUser } from "../hooks/useCurrentUser";
import { useFlyers } from "../hooks/useFlyers";
import { useOrgs } from "../hooks/useOrgs";
import { getToken } from "../utils/auth";

const primaryButton = "feature-copy flex h-fit w-full p-6 items-center justify-center rounded-xl border border-(--soft-black)/10 bg-(--paper) text-base font-semibold shadow-sm active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)";

function NotAnAdmin() {
  return (
    <div className="flex flex-col">
      <h1 className="heading">Oops!</h1>
      <p className="feature-copy mt-2">
        Looks like you aren&apos;t registered as an admin of an organization yet...
      </p>
      <div className="mt-8 flex flex-col gap-4">
        <Link to="/organizations" className={primaryButton}>
          Find an Organization
        </Link>
        <Link to="/home" className={primaryButton}>
          Back to Main Feed
        </Link>
      </div>
    </div>
  );
}

export default function AddFlyer() {
  const navigate = useNavigate();
  const { addFlyer } = useFlyers();
  const { user, loading: loadingUser, error: userError, signedOut } = useCurrentUser();
  const {
    organizations,
    loading: loadingOrganizations,
    error: organizationError,
  } = useOrgs({ enabled: !loadingUser && Boolean(user) });
  const userId = String(user?.id ?? user?._id ?? "");
  const adminOrganizations = organizations.filter((organization) =>
    organization.members?.some((member) =>
      String(member.userId?.id ?? member.userId?._id ?? member.userId) === userId
      && member.role === "admin"
    )
  );

  async function handlePost(values) {
    const formData = new FormData();
    formData.append("image", values.imageFile);
    const uploadResponse = await fetch("/api/uploads", {
      method: "POST",
      headers: { Authorization: `Bearer ${getToken()}` },
      body: formData,
    });
    const uploadData = await uploadResponse.json();
    if (!uploadResponse.ok || !uploadData.url) {
      throw new Error(uploadData.error || "Could not upload flyer file.");
    }

    const flyer = { ...values };
    delete flyer.imageFile;
    const createdFlyer = await addFlyer({ ...flyer, image: uploadData.url });
    navigate(`/flyer/${createdFlyer.id}`);
  }

  return (
    <div className="relative mt-3 flex flex-1 flex-col rounded-4xl bg-(--parchment) inset-shadow-sm shadow-[0px_-3px_8px_color-mix(in_srgb,var(--soft-black)_25%,transparent)]">
      {loadingUser ? (
        <p className="body-copy p-8">Loading your account…</p>
      ) : userError ? (
        <p role="alert" className="body-copy p-8">{userError}</p>
      ) : signedOut ? (
        <section className="flex flex-1 flex-col justify-center p-8 text-(--soft-black)">
          <div className="mx-auto w-full max-w-md">
            <h1 className="heading">Sign in to post a flyer</h1>
            <p className="feature-copy mt-2">Organization admins can post flyers after signing in.</p>
            <div className="mt-8 flex flex-col gap-4">
              <Link to="/login" className={primaryButton}>Log in</Link>
              <Link to="/register" className={primaryButton}>Create an account</Link>
            </div>
          </div>
        </section>
      ) : user ? (
        loadingOrganizations ? (
          <p className="body-copy p-8">Loading organizations…</p>
        ) : organizationError ? (
          <p role="alert" className="body-copy p-8">{organizationError}</p>
        ) : (
          adminOrganizations.length > 0
            ? <AddFlyerForm mode="add" organizations={adminOrganizations} onSubmit={handlePost} />
            : <section className="flex flex-1 flex-col p-8 text-(--soft-black) justify-center"><div className="mx-auto w-full max-w-md"><NotAnAdmin /></div></section>
        )
      ) : (
        <section className="flex flex-1 flex-col p-8 text-(--soft-black) justify-center">
          <div className="mx-auto w-full max-w-md">
            <NotAnAdmin />
          </div>
        </section>
      )}
    </div>
  );
}
