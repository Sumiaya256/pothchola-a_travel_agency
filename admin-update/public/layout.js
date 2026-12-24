// The header and footer for every page. Edit the menu here, once.
function renderHeader() {
  let user = null;
  try { user = JSON.parse(localStorage.getItem("currentUser")); } catch {}
  const page = location.pathname.split("/").pop() || "index.html";
  const link = (href, label, cls = "") =>
    `<a href="${href}" class="${cls}" ${page === href ? 'aria-current="page"' : ""}>${label}</a>`;

  const isAdmin = user?.role === "admin";
  // The dashboard has its own header, without the traveller menu.
  const onDashboard = document.body.dataset.area === "admin";

  document.getElementById("site-header").innerHTML = onDashboard ? `
    <div class="bar">
      <a class="brand" href="admin.html"><img src="logo.png" alt="">Pothchola Admin</a>
      <div class="account">
        <a class="btn" href="index.html">View website</a>
        <button type="button" id="signOut">Sign out</button>
      </div>
    </div>` : `
    <div class="bar">
      <a class="brand" href="index.html"><img src="logo.png" alt="">Pothchola</a>
      <button class="menu-toggle" type="button" aria-expanded="false">Menu</button>
      <nav class="menu">
        ${link("travelPackages.html", "Packages")}
        ${link("revieww.html", "Reviews")}
        ${link("faqs.html", "FAQs")}
        ${link("partners.html", "Partner with us")}
        ${link("about.html", "About")}
                <div class="account">
          ${user
            ? (isAdmin ? link("admin.html", "Admin dashboard", "btn primary") : link("userProfile.html", "My profile")) + '<button type="button" id="signOut">Sign out</button>'
            : link("user.html?mode=signin", "Sign in", "btn") + link("user.html?mode=signup", "Create account", "btn primary")}
        </div>
      </nav>
    </div>`;

  const toggle = document.querySelector(".menu-toggle");
  toggle?.addEventListener("click", () => toggle.setAttribute("aria-expanded", document.querySelector(".menu").classList.toggle("open")));
  document.getElementById("signOut")?.addEventListener("click", async () => {
    await api("/auth/logout", "POST");
    rememberUser(null);
    location.href = "index.html";
  });
}
renderHeader();
document.getElementById("site-footer").innerHTML =
  `<p>Pothchola, travel packages across Bangladesh. <a href="faqs.html">Questions?</a></p>`;
