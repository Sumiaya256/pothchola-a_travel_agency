// Shared helpers for talking to the backend.
async function api(path, method = "GET", body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed. Is the server running?");
  return data;
}

// Makes any text safe to put inside HTML.
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

// "currentUser" in localStorage is only a copy for showing the name and menu.
// The server decides who is really signed in.
function rememberUser(user) {
  if (user) localStorage.setItem("currentUser", JSON.stringify(user));
  else localStorage.removeItem("currentUser");
}


const session = api("/auth/me").then(({ user }) => {
  const before = localStorage.getItem("currentUser");
  rememberUser(user);
  // Reload once if the saved copy was wrong (for example, an expired session).
  if (Boolean(before) !== Boolean(user)) location.reload();
  return user;
});
