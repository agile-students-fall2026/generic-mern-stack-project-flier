import { useRef, useState } from "react";
import { ALLOWED_IMAGE_TYPES, validateImageFile } from "../utils/imageUpload";

/**
 * Round image picker shared by the profile, organization create, and organization edit forms.
 * The parent owns the state: `file` is a newly chosen image and `removed` means "clear the saved image".
 */
export default function ImagePicker({
  id,
  label = "image",
  currentUrl = "",
  fallback = null,
  file,
  removed = false,
  disabled = false,
  sizeClass = "size-24",
  onChange,
}) {
  const input = useRef(null);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState({ file: null, url: "" });
  const [failedUrl, setFailedUrl] = useState("");

  // Only show the preview that belongs to the file currently chosen.
  const previewUrl = file && preview.file === file ? preview.url : "";
  const savedUrl = removed || failedUrl === currentUrl ? "" : currentUrl;
  const shownUrl = previewUrl || savedUrl;
  const hasImage = Boolean(file || (currentUrl && !removed));

  function handleSelect(event) {
    const chosen = event.target.files?.[0] || null;
    event.target.value = "";
    if (!chosen) { return; }
    const problem = validateImageFile(chosen);
    setError(problem);
    if (problem) { return; }
    const reader = new FileReader();
    reader.onload = () => setPreview({ file: chosen, url: String(reader.result) });
    reader.readAsDataURL(chosen);
    onChange({ file: chosen, removed: false });
  }

  function handleRemove() {
    setError("");
    // Drop a newly chosen file first; otherwise mark the saved image for removal.
    onChange({ file: null, removed: !file && Boolean(currentUrl) ? true : removed });
  }

  function handleUndoRemove() {
    onChange({ file: null, removed: false });
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <div className={`${sizeClass} flex shrink-0 aspect-square items-center justify-center overflow-hidden rounded-full border border-(--soft-black)/15 bg-(--paper) shadow-sm`}>
        {shownUrl ? (
          <img
            src={shownUrl}
            alt={`${label} preview`}
            onError={() => { if (!previewUrl) { setFailedUrl(currentUrl); } }}
            className="size-full object-cover"
          />
        ) : fallback}
      </div>
      <input
        ref={input}
        id={id}
        type="file"
        accept={ALLOWED_IMAGE_TYPES.join(",")}
        disabled={disabled}
        onChange={handleSelect}
        className="sr-only"
      />
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => input.current?.click()}
          className="body-copy rounded-full px-4 py-2 text-(--nyu-indigo) underline underline-offset-4 hover:bg-(--paper) disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)"
        >
          {hasImage ? `Change ${label}` : `Add ${label}`}
        </button>
        {hasImage ? (
          <button
            type="button"
            disabled={disabled}
            onClick={handleRemove}
            className="body-copy rounded-full px-4 py-2 text-red-950 underline underline-offset-4 hover:bg-(--paper) disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)"
          >
            Remove {label}
          </button>
        ) : removed && currentUrl ? (
          <button
            type="button"
            disabled={disabled}
            onClick={handleUndoRemove}
            className="body-copy rounded-full px-4 py-2 underline underline-offset-4 hover:bg-(--paper) disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)"
          >
            Undo remove
          </button>
        ) : null}
      </div>
      <p className="body-copy text-sm text-(--soft-black)/60">JPEG, PNG, GIF, or WebP (up to 10 MB)</p>
      {error ? <p role="alert" className="body-copy text-sm text-red-950">{error}</p> : null}
    </div>
  );
}
