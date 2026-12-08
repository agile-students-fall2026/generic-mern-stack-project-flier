const TOKEN_KEY = "flier_token";

/** POSTs credentials to /api/auth/<path>. Resolves with the response body or throws an Error with a readable message. */
export async function authRequest(path, credentials) {
  let response;
  try {
    response = await fetch(`/api/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
    });
  } catch {
    throw new Error("Could not reach the server. Please try again.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "Something went wrong.");
  }
  return data;
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

/** Stores the JWT. localStorage survives closing the browser, sessionStorage does not. */
export function saveToken(token, remember = true) {
  clearToken();
  (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY);
}

export function updateCurrentUser(user) {
  window.dispatchEvent(new CustomEvent("flier:user-updated", { detail: user }));
}
