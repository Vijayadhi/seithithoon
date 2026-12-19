let csrfToken = "";
export function setCsrf(value) {
  csrfToken = value;
}
export async function api(path, options = {}) {
  const {
    body,
    passive = false,
    ignoreUnauthorized = false,
    ...rest
  } = options;
  const form = body instanceof FormData;
  const response = await fetch(`/api${path}`, {
    credentials: "same-origin",
    ...rest,
    headers: {
      ...(!form && body ? { "Content-Type": "application/json" } : {}),
      ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
      ...(!passive ? { "X-User-Activity": "1" } : {}),
      ...rest.headers,
    },
    ...(body ? { body: form ? body : JSON.stringify(body) } : {}),
  });
  const data = await response
    .json()
    .catch(() => ({ error: "The server is unavailable. Please try again." }));
  if (!response.ok) {
    if (
      response.status === 401 &&
      path !== "/auth/login" &&
      !ignoreUnauthorized
    )
      window.dispatchEvent(new Event("session-expired"));
    throw new Error(data.error || "Request failed.");
  }
  return data;
}
