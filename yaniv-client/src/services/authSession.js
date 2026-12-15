import { API_BASE_URL } from "./api";

export const releaseAuthSession = (user) => {
  if (!user?.username || !user.sessionToken || user.isGuest) return;

  const url = `${API_BASE_URL}/auth/logout`;
  const body = new Blob(
    [JSON.stringify({ username: user.username, sessionToken: user.sessionToken })],
    { type: "application/json" }
  );

  if (navigator.sendBeacon?.(url, body)) return;

  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: user.username, sessionToken: user.sessionToken }),
    keepalive: true,
  }).catch(() => {});
};
