
let travelPackages = [];


function getCurrentUser() {
  try { return JSON.parse(localStorage.getItem("currentUser")); } catch { return null; }
}


const container = document.getElementById("locations-container");

function groupByLocation(arr) {
  const map = {};
  arr.forEach(p => (map[p.location] = map[p.location] || []).push(p));
  Object.values(map).forEach(list => {
    const order = { Basic: 1, Standard: 2, Premium: 3 };
    list.sort((a, b) => (order[a.packageName] || 99) - (order[b.packageName] || 99));
  });
  return map;
}

function renderLocations() {
  if (!container) return;
  const grouped = groupByLocation(travelPackages);
  container.innerHTML = "";

  Object.keys(grouped).forEach(location => {
    const list = grouped[location];

    const card = document.createElement("div");
    card.className = "location-card";

    card.id = location;
    const photo = document.createElement("img");
    photo.className = "photo";
    photo.src = list[0].image || "images/sundarban.jpg";
    photo.alt = location;
    const body = document.createElement("div");
    body.className = "location-body";
    const title = document.createElement("h2");
    title.textContent = location;
    card.append(photo, body);
    body.appendChild(title);

    const tabs = document.createElement("div");
    tabs.className = "package-tabs";

    const details = document.createElement("div");
    details.className = "package-details";

    list.forEach(pkg => {
      const btn = document.createElement("button");
      btn.textContent = pkg.packageName;
      btn.addEventListener("click", () => {
        tabs.querySelectorAll("button").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        renderDetails(pkg, details);
      });
      tabs.appendChild(btn);
    });

    body.append(tabs, details);
    container.appendChild(card);

    // Auto-open first package
    const firstBtn = tabs.querySelector("button");
    if (firstBtn) firstBtn.click();
  });
}

function renderDetails(pkg, el) {
  // Room rates from Single base:
  const base = pkg.accommodationCost;
  const singleRate = Math.round(base * 1.0);
  const doubleRate = Math.round(base * 1.5);
  const familyRate = Math.round(base * 2.25); // capacity 3–4

  el.innerHTML = `
    <p>${escapeHtml(pkg.description)}.
      <span class="${pkg.availability <= 5 ? "low-availability" : ""}">${pkg.availability > 0 ? `${pkg.availability} bookings left.` : "Sold out."}</span></p>
    <div class="price-line">
      <div><strong>${pkg.transportCost} Tk</strong>Transport per person</div>
      <div><strong>${pkg.fullBoardCost} Tk</strong>Meals per person</div>
    </div>
    <table>
      <tr><th>Room</th><th>Sleeps</th><th>Price per room</th></tr>
      <tr><td>Single</td><td>1</td><td>${singleRate} Tk</td></tr>
      <tr><td>Double</td><td>2</td><td>${doubleRate} Tk</td></tr>
      <tr><td>Family</td><td>3 to 4</td><td>${familyRate} Tk</td></tr>
    </table>
    <details>
      <summary>What is included</summary>
      <ul>
        <li>Seat in coach with licensed drivers, pickup and drop at the stand</li>
        <li>Standard and Premium generally include A/C transport</li>
        <li>Breakfast, lunch, dinner, snacks and tea</li>
        <li>Emergency hotline during your trip</li>
      </ul>
    </details>
    <button class="book-btn" id="book-${pkg.packageID}" ${pkg.availability > 0 ? "" : "disabled"}>Book ${escapeHtml(pkg.packageName)}</button>
  `;

  // Book → booking.html
  el.querySelector(`#book-${pkg.packageID}`).addEventListener("click", () => {
    const user = getCurrentUser();
    if (!user) {
      if (confirm("You need to sign in to book. Go to Sign In now?")) {
        window.location.href = "user.html?mode=signin";
      }
      return;
    }
    const bookingData = {
      packageID: pkg.packageID,
      location: pkg.location,
      packageName: pkg.packageName,
      transportPerPerson: pkg.transportCost,
      accommodationPerRoomSingleBase: pkg.accommodationCost,
      fullBoardPerPerson: pkg.fullBoardCost,
      image: pkg.image
    };
    localStorage.setItem("pendingBooking", JSON.stringify(bookingData));
    window.location.href = "booking.html";
  });
}

// Init
if (container) {
  api("/packages")
    .then((list) => {
      travelPackages = list;
      renderLocations();
      document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView();
    })
    .catch((err) => (container.textContent = err.message));
}



