import { useState } from "react";

/** Round organization logo that falls back to the organization's initial when it has no (working) image. */
export default function OrganizationLogo({ name = "", logo = "", className = "size-16" }) {
  const [failedLogo, setFailedLogo] = useState("");
  const failed = failedLogo === logo;

  const base = `${className} shrink-0 aspect-square overflow-hidden rounded-full`;
  if (logo && !failed) {
    return <img src={logo} alt="" onError={() => setFailedLogo(logo)} className={`${base} bg-(--paper) object-cover`} />;
  }
  return (
    <span aria-hidden="true" className={`${base} flex items-center justify-center bg-(--nyu-indigo) text-(--paper) font-semibold uppercase`}>
      {name.trim().charAt(0) || "?"}
    </span>
  );
}
