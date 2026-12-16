import { getToken } from "./auth";

// Keep these in sync with back-end/middleware/upload.js.
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

/** Returns a readable error for an unusable image file, or "" when the file is fine. */
export function validateImageFile(file) {
  if (!file) { return ""; }
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return "Choose a JPEG, PNG, GIF, or WebP image.";
  }
  if (file.size > MAX_IMAGE_SIZE) {
    return "Image must be 10 MB or smaller.";
  }
  return "";
}

/** Uploads an image to /api/uploads and resolves with its public URL. */
export async function uploadImage(file, failureMessage = "Could not upload image.") {
  const formData = new FormData();
  formData.append("image", file);
  const response = await fetch("/api/uploads", {
    method: "POST",
    headers: { Authorization: `Bearer ${getToken()}` },
    body: formData,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.url) {
    throw new Error(data.error || failureMessage);
  }
  return data.url;
}
