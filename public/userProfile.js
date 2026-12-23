
const guardMessage = document.getElementById("guardMessage");


const profileForm = document.getElementById("profileForm");
const pfName = document.getElementById("pfName");
const pfEmail = document.getElementById("pfEmail");
const pfMobile = document.getElementById("pfMobile");
const pfNationality = document.getElementById("pfNationality");
const saveStatus = document.getElementById("saveStatus");

// Bookings
const bookingsList = document.getElementById("bookingsList");
const noBookings = document.getElementById("noBookings");


const myReviewsList = document.getElementById("myReviewsList");
const noMyReviews = document.getElementById("noMyReviews");
const openReviewsBtn = document.getElementById("openReviewsBtn");


let currentUser = null;

function hydrateProfile() {
  pfName.value = currentUser.fullName || "";
  pfEmail.value = currentUser.email || "";
  pfMobile.value = currentUser.mobileNumber || "";
  pfNationality.value = currentUser.nationality || "";
}

profileForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    currentUser = await api("/profile", "PUT", {
      fullName: pfName.value,
      email: pfEmail.value,
      mobileNumber: pfMobile.value,
      nationality: pfNationality.value,
    });
    rememberUser(currentUser);
    saveStatus.textContent = "Changes saved ✅";
    renderMyReviews();
  } catch (err) {
    saveStatus.textContent = err.message;
  }
});

async function renderBookings() {
  const mine = await api("/bookings/mine");
  noBookings.style.display = mine.length ? "none" : "block";
  bookingsList.innerHTML = mine.map((b) => {
    const title = `${escapeHtml(b.location)} • ${escapeHtml(b.packageName)}`;
    return `
      <div class="card-item">
        <img src="${escapeHtml(b.image)}" alt="${title}">
        <h4>${title}</h4>
        <div class="small">Total: ${b.totals.grand} Tk (${b.people} people)</div>
        <div class="small">Status: ${escapeHtml(b.status)}</div>
        <div class="small">Booked: ${new Date(b.time).toLocaleString()}</div>
      </div>
    `;
  }).join("");
}

async function renderMyReviews() {
  const mine = (await api("/reviews")).filter((r) => r.mine);
  noMyReviews.style.display = mine.length ? "none" : "block";
  myReviewsList.innerHTML = mine.map((r) => `
      <div class="card-item">
        <h4>${"⭐".repeat(r.rating)}</h4>
        <div class="small">${new Date(r.date).toLocaleString()}</div>
        <p>${escapeHtml(r.text)}</p>
      </div>
    `).join("");
}

session.then((user) => {
  if (!user) {
    guardMessage.style.display = "block";
    guardMessage.textContent = "You must be signed in to view your profile. Redirecting to Sign In…";
    setTimeout(() => (window.location.href = "user.html?mode=signin"), 900);
    return;
  }
  currentUser = user;
  hydrateProfile();
  renderBookings();
  renderMyReviews();
  if (openReviewsBtn) openReviewsBtn.href = "revieww.html";
  const tab = new URLSearchParams(location.search).get("tab");
  if (tab === "bookings") document.getElementById("bookingsCard")?.scrollIntoView({ behavior: "smooth" });
  if (tab === "reviews") document.getElementById("myReviewsCard")?.scrollIntoView({ behavior: "smooth" });
});
