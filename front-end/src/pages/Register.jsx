import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import flierLogoTitle from "../assets/flier-logo-title.svg";
import arrowBack from "../assets/arrow-back-40px-black.svg";
import { authRequest, saveToken } from "../utils/auth";

export default function Register() {
  const navigate = useNavigate();

  const [accountType, setAccountType] = useState("student");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [organizationDescription, setOrganizationDescription] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const { token } = await authRequest("register", {
        username,
        email,
        password,
        accountType,
        ...(accountType === "club" ? { organizationName, organizationDescription } : {}),
      });
      saveToken(token);
      navigate(accountType === "club" ? "/add-flyer" : "/home");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-(--paper) text-(--soft-black)">
      <div className="flex justify-center">
        <img src={flierLogoTitle} alt="Flier logo" className="h-24 w-54"/>
      </div>

      <div className="flex flex-1 flex-col items-center rounded-t-4xl bg-(--parchment) inset-shadow-sm shadow-[0px_-3px_8px_color-mix(in_srgb,var(--soft-black)_25%,transparent)] p-8 mt-3">
        <div className="flex w-full flex-1 flex-col justify-between gap-8">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h1 className="heading text-(--soft-black)">Create an Account</h1>
              <Link to="/">
                <img src={arrowBack} alt="Back arrow" className="size-8" />
              </Link>
            </div>

            <form id="register-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2 text-(--soft-black)">
                <label className="feature-copy">I am a...</label>
                <div className="flex flex-row gap-2">
                  <label className="flex w-full cursor-pointer items-center gap-2 rounded-xl bg-(--paper) px-4 py-3 body-copy">
                    <input
                      type="radio"
                      name="accountType"
                      checked={accountType === "student"}
                      onChange={() => setAccountType("student")}
                      className="accent-(--nyu-indigo)"
                    />
                    Student
                  </label>

                  <label className="flex w-full cursor-pointer items-center gap-2 rounded-xl bg-(--paper) px-4 py-3 body-copy">
                    <input
                      type="radio"
                      name="accountType"
                      checked={accountType === "club"}
                      onChange={() => setAccountType("club")}
                      className="accent-(--nyu-indigo)"
                    />
                    Club/Organization
                  </label>
                </div>
              </div>

              <label className="feature-copy flex flex-col gap-2">Username
                <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" required className="w-full rounded-xl bg-(--paper) px-4 py-3 inset-shadow-sm shadow-md body-copy" />
              </label>

              <label className="feature-copy flex flex-col gap-2">{accountType === "club" ? "Your email" : "Email"}
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nyu-student@nyu.edu" required className="w-full rounded-xl bg-(--paper) px-4 py-3 inset-shadow-sm shadow-md body-copy" />
              </label>

              {accountType === "club" ? (
                <div className="flex flex-col gap-4 rounded-xl bg-(--soft-black) p-4 inset-shadow-sm shadow-md text-(--paper)">
                  <h2 className="subheading">Organization Details</h2>
                  <label className="feature-copy flex flex-col gap-2">Organization Name
                    <input type="text" value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} placeholder="Club or organization name" required className="w-full rounded-xl bg-(--paper) px-4 py-3 inset-shadow-sm shadow-md body-copy text-(--soft-black)" />
                  </label>
                  <label className="feature-copy flex flex-col gap-2">
                    Description (optional)
                    <textarea value={organizationDescription} onChange={(e) => setOrganizationDescription(e.target.value)} rows={3} placeholder="What is your organization about?" className="w-full rounded-xl bg-(--paper) px-4 py-3 inset-shadow-sm shadow-md body-copy text-(--soft-black)" />
                  </label>
                </div>
              ) : null}

              <label className="feature-copy flex flex-col gap-2">Password
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (min 8 characters)" required minLength={8} className="w-full rounded-xl bg-(--paper) px-4 py-3 inset-shadow-sm shadow-md body-copy" />
              </label>

              <label className="feature-copy flex flex-col gap-2">Confirm Password
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm password" required className="w-full rounded-xl bg-(--paper) px-4 py-3 inset-shadow-sm shadow-md body-copy" />
              </label>

              {error && <p role="alert" className="body-copy text-red-950">{error}</p>}
            </form>
          </div>

          <div className="flex flex-col gap-4">
            <button
              type="submit"
              form="register-form"
              disabled={submitting}
              className="feature-copy text-(--paper) flex w-full py-4 items-center justify-center rounded-xl bg-(--nyu-indigo) shadow-md active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? "Creating account..." : "Register"}
            </button>
            <div className="text-center body-copy">
              Already have an account? <Link to="/login" className="text-(--nyu-indigo) underline">Log In</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
