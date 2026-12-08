import { useState } from "react";
import { Link } from "react-router-dom";
import flierLogoTitle from "../assets/flier-logo-title.svg";
import arrowBack from "../assets/arrow-back-40px-black.svg";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    setSent(true);
  }

  return (
    <div className="flex min-h-screen flex-col bg-(--paper) text-(--soft-black)">
      <div className="flex justify-center">
        <img src={flierLogoTitle} alt="Flier logo" className="h-24 w-54" />
      </div>

      <div className="mt-3 flex flex-1 flex-col items-center rounded-t-4xl bg-(--parchment) p-8 inset-shadow-sm shadow-[0px_-3px_8px_color-mix(in_srgb,var(--soft-black)_25%,transparent)]">
        <div className="flex w-full flex-1 flex-col justify-between gap-8">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h1 className="heading text-(--soft-black)">Reset Password</h1>
              <Link to="/login" aria-label="Back to login">
                <img src={arrowBack} alt="" className="size-8" />
              </Link>
            </div>

            {sent ? (
              <div role="status" className="body-copy rounded-xl bg-(--paper) p-4 shadow-sm">
                If an account exists for <span className="font-semibold">{email}</span>,
                you&apos;ll receive instructions to reset your password.
              </div>
            ) : (
              <form id="forgot-password-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
                <p className="body-copy">
                  Enter your email and we&apos;ll send you a link to reset your password.
                </p>

                <label htmlFor="forgot-password-email" className="feature-copy">Email</label>
                <input
                  id="forgot-password-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Email"
                  autoComplete="email"
                  className="-mt-2 w-full rounded-xl bg-(--paper) px-4 py-3 body-copy inset-shadow-sm shadow-md"
                  required
                />
              </form>
            )}
          </div>

          <div className="flex flex-col gap-4">
            {sent ? (
              <Link
                to="/login"
                className="feature-copy flex w-full items-center justify-center rounded-xl bg-(--nyu-indigo) py-4 text-(--paper) shadow-md active:scale-[0.99]"
              >
                Back to Login
              </Link>
            ) : (
              <button
                type="submit"
                form="forgot-password-form"
                className="feature-copy flex w-full items-center justify-center rounded-xl bg-(--nyu-indigo) py-4 text-(--paper) shadow-md active:scale-[0.99]"
              >
                Send Reset Link
              </button>
            )}
            <div className="text-center body-copy">
              Remember your password? <Link to="/login" className="text-(--nyu-indigo) underline">Log in</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
