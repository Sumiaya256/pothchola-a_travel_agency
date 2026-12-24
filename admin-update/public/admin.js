const $ = (id) => document.getElementById(id);

// Run an action and show any error from the server.
async function run(action) {
  try { await action(); } catch (err) { alert(err.message); }
}
// Handle clicks on the buttons inside a table or grid.
function onClick(container, handlers) {
  container.addEventListener("click", (e) => {
    const button = e.target.closest("button");
    const row = button?.closest("[data-id]");
    if (!row) return;
    const name = Object.keys(handlers).find((c) => button.classList.contains(c));
    if (name) run(() => handlers[name](Number(row.dataset.id), row));
  });
}

// Buttons that open the admin's phone or mail app with the message filled in.
function contact(phone, email, message) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `88${digits}`; // Bangladesh local numbers
  const body = encodeURIComponent(message);
  const links = [];
  if (digits) links.push(
    `<a href="tel:+${digits}">Call</a>`,
    `<a href="sms:+${digits}?body=${body}">SMS</a>`,
    `<a href="https://wa.me/${digits}?text=${body}" target="_blank" rel="noopener">WhatsApp</a>`);
  if (email) links.push(`<a href="mailto:${encodeURIComponent(email)}?subject=Pothchola&body=${body}">Email</a>`);
  return `<div class="contact">${links.join("")}</div>`;
}

// ---------- tabs ----------
const tabs = document.querySelectorAll(".admin-tabs button");
function showTab(name) {
  tabs.forEach((x) => x.classList.toggle("active", x.dataset.tab === name));
  document.querySelectorAll(".section").forEach((s) => s.classList.toggle("active", s.id === `sec-${name}`));
  if (name === "overview") run(renderOverview);
}
tabs.forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));

// ---------- overview ----------
async function renderOverview() {
  const [b, u, r, f, p] = await Promise.all(["/admin/bookings", "/admin/users", "/reviews", "/admin/faqs", "/admin/partners"].map((x) => api(x)));
  const confirmed = b.filter((x) => x.status === "Confirmed");
  $("stats").innerHTML = [
    ["bookings", b.filter((x) => x.status === "Pending").length, "Bookings waiting for you"],
    ["bookings", confirmed.length, "Confirmed bookings"],
    ["bookings", `${confirmed.reduce((sum, x) => sum + x.totals.grand, 0)} Tk`, "Confirmed sales"],
    ["users", u.filter((x) => x.role !== "admin").length, "Customers"],
    ["reviews", r.filter((x) => !x.reply).length, "Reviews without a reply"],
    ["faqs", f.filter((x) => !x.answer).length, "Unanswered questions"],
    ["partners", p.filter((x) => x.status === "pending").length, "Partner applications"],
  ].map(([tab, value, label]) => `<button type="button" data-go="${tab}"><strong>${value}</strong>${label}</button>`).join("");
}
$("stats").addEventListener("click", (e) => {
  const tile = e.target.closest("[data-go]");
  if (tile) showTab(tile.dataset.go);
});

// ---------- packages ----------
let packages = [];
async function renderPackages() {
  packages = await api("/packages");
  $("pkgTbody").innerHTML = packages.map((p) => `
    <tr data-id="${p.packageID}">
      <td>${p.packageID}</td>
      <td>${escapeHtml(p.location)}</td>
      <td>${escapeHtml(p.packageName)}</td>
      <td><input class="in t" type="number" value="${p.transportCost}" /></td>
      <td><input class="in a" type="number" value="${p.accommodationCost}" /></td>
      <td><input class="in f" type="number" value="${p.fullBoardCost}" /></td>
      <td><input class="in v" type="number" value="${p.availability}" /></td>
      <td><button class="btn primary save">Save</button> <button class="btn danger del">Delete</button></td>
    </tr>`).join("");
}
onClick($("pkgTbody"), {
  save: async (id, row) => {
    const get = (c) => Number(row.querySelector(`.in.${c}`).value);
    await api(`/admin/packages/${id}`, "PUT", {
      ...packages.find((p) => p.packageID === id),
      transportCost: get("t"), accommodationCost: get("a"), fullBoardCost: get("f"), availability: get("v"),
    });
    alert("Saved.");
    await renderPackages();
  },
  del: async (id) => {
    if (!confirm("Delete this package?")) return;
    await api(`/admin/packages/${id}`, "DELETE");
    await renderPackages();
  },
});

const pkgFields = {
  location: "m_location", packageName: "m_name", image: "m_image", description: "m_desc",
  transportCost: "m_transport", accommodationCost: "m_accom", fullBoardCost: "m_full", availability: "m_avail",
};
$("btnAddPkg").addEventListener("click", () => {
  ["m_id", ...Object.values(pkgFields)].forEach((id) => ($(id).value = ""));
  $("pkgModalTitle").textContent = "Add Package";
  $("pkgModal").classList.remove("hidden");
});
$("btnCancelPkg").addEventListener("click", () => $("pkgModal").classList.add("hidden"));
// Leave ID empty to add a new package; enter an existing ID to edit it.
$("btnSavePkg").addEventListener("click", () => run(async () => {
  const pkg = Object.fromEntries(Object.entries(pkgFields).map(([key, id]) => [key, $(id).value]));
  const id = $("m_id").value;
  await api(id ? `/admin/packages/${id}` : "/admin/packages", id ? "PUT" : "POST", pkg);
  $("pkgModal").classList.add("hidden");
  await renderPackages();
}));

// ---------- bookings ----------
let bookings = [];
function showBookings() {
  const q = $("bookingSearch").value.toLowerCase().trim();
  const status = $("bookingStatus").value;
  const list = bookings.filter((b) => (!status || b.status === status) &&
    [b.customer, b.email, b.mobile, b.location, b.packageName, b.transactionId].join(" ").toLowerCase().includes(q));
  $("bookingsTbody").innerHTML = list.map((b) => `
    <tr data-id="${b.id}">
      <td><strong>${escapeHtml(b.customer)}</strong>
        <div class="small">${escapeHtml(b.mobile)}<br>${escapeHtml(b.email)}<br>${escapeHtml(b.nationality)}</div>
        ${contact(b.mobile, b.email, `Hello ${b.customer}, your Pothchola booking #${b.id} for ${b.location} (${b.packageName}) is ${b.status.toLowerCase()}. Total: ${b.totals.grand} Tk.`)}</td>
      <td><strong>${escapeHtml(b.location)}, ${escapeHtml(b.packageName)}</strong>
        <div class="small">Booking #${b.id}, ${new Date(b.time).toLocaleString()}<br>${b.people} people<br>
        Rooms: ${b.rooms.single} single, ${b.rooms.double} double, ${b.rooms.family} family</div></td>
      <td><strong>${b.totals.grand} Tk</strong><div class="small">${escapeHtml(b.paymentMethod)}<br>ID: ${escapeHtml(b.transactionId)}</div></td>
      <td><span class="status ${b.status}">${b.status}</span></td>
      <td>${b.status === "Pending" ? '<button class="btn primary ok">Confirm</button> ' : ""}${b.status !== "Cancelled" ? '<button class="btn danger cancel">Cancel</button>' : ""}</td>
    </tr>`).join("") || '<tr><td colspan="5">No bookings found.</td></tr>';
}
async function renderBookings() {
  bookings = await api("/admin/bookings");
  showBookings();
}
["bookingSearch", "bookingStatus"].forEach((id) => $(id).addEventListener("input", showBookings));
async function setBooking(id, status) {
  await api(`/admin/bookings/${id}`, "PUT", { status });
  await Promise.all([renderBookings(), renderPackages()]);
}
onClick($("bookingsTbody"), {
  ok: (id) => setBooking(id, "Confirmed"),
  cancel: (id) => confirm("Cancel this booking?") && setBooking(id, "Cancelled"),
});

// ---------- FAQs ----------
let faqs = [];
function faqTemplate(item){
  const answered = !!(item.answer && item.answer.trim());
  const pill = answered ? `<span class="pill" style="background:#e8ffe8;color:#0d6a0d;border:1px solid #b7e1b7">Answered</span>` :
                          `<span class="pill" style="background:#fff2d6;color:#7a4a00;border:1px solid #f3d39a">Pending</span>`;
  const dateStr = new Date(item.time || Date.now()).toLocaleString();
  return `
    <div class="card" data-id="${item.id}">
      <div class="row" style="justify-content:space-between">
        <div style="font-weight:800;color:#0b3d91">${escapeHtml(item.question||"")}</div>
        ${pill}
      </div>
      <div class="small">Asked by: ${escapeHtml(item.name||"Anonymous")} • ${escapeHtml(item.email||"")}</div>
      <div class="small">Asked on: ${dateStr}</div>
      ${item.answeredAt ? `<div class="small">Answered on: ${new Date(item.answeredAt).toLocaleString()} ${item.answeredBy ? "• by " + escapeHtml(item.answeredBy) : ""}</div>` : ""}
      <textarea class="faqAns" placeholder="Type your answer…">${item.answer ? escapeHtml(item.answer) : ""}</textarea>
      <div class="row">
        <button class="btn primary faqSave">Save Answer</button>
        <button class="btn ghost faqMark">${answered ? "Mark Pending" : "Mark Answered"}</button>
        <button class="btn danger faqDel">Delete</button>
      </div>
    </div>
  `;
}
function showFaqs() {
  const q = $("faqSearch").value.toLowerCase().trim();
  const status = $("faqStatus").value;
  const items = faqs.filter((f) => {
    const found = [f.question, f.answer, f.name, f.email].join(" ").toLowerCase().includes(q);
    return found && (status === "all" || (status === "answered") === Boolean(f.answer));
  });
  items.sort((a, b) => ($("faqSort").value === "new" ? b.time - a.time : a.time - b.time));
  $("faqGrid").innerHTML = items.map(faqTemplate).join("");
}
async function renderFaqs() {
  faqs = await api("/admin/faqs");
  showFaqs();
}
async function answerFaq(id, answer) {
  await api(`/admin/faqs/${id}`, "PUT", { answer, answeredBy: $("faqAdminName").value });
  await renderFaqs();
}
onClick($("faqGrid"), {
  faqSave: (id, card) => answerFaq(id, card.querySelector(".faqAns").value),
  faqMark: (id) => answerFaq(id, faqs.find((f) => f.id === id).answer ? "" : "Answered."),
  faqDel: async (id) => {
    if (!confirm("Delete this question?")) return;
    await api(`/admin/faqs/${id}`, "DELETE");
    await renderFaqs();
  },
});
["faqSearch", "faqStatus", "faqSort"].forEach((id) => $(id).addEventListener("input", showFaqs));
$("faqClear").addEventListener("click", () => {
  $("faqSearch").value = ""; $("faqStatus").value = "all"; $("faqSort").value = "new"; showFaqs();
});

// ---------- users ----------
async function renderUsers() {
  const q = $("userSearch").value.toLowerCase().trim();
  const list = (await api("/admin/users")).filter((u) => [u.fullName, u.email, u.mobileNumber, u.nationality].join(" ").toLowerCase().includes(q));
  const all = await api("/admin/bookings");
  $("usersTbody").innerHTML = list.map((u) => {
    const count = all.filter((b) => b.email === u.email).length;
    return `
    <tr data-id="${u.userID}" data-email="${escapeHtml(u.email)}">
      <td>${escapeHtml(u.fullName)}</td>
      <td>${escapeHtml(u.mobileNumber)}<div class="small">${escapeHtml(u.email)}</div>
        ${u.role === "admin" ? "" : contact(u.mobileNumber, u.email, `Hello ${u.fullName}, this is Pothchola.`)}</td>
      <td>${escapeHtml(u.nationality)}</td>
      <td>${count ? `<button class="btn viewBookings">View ${count}</button>` : "None"}</td>
      <td>${u.role === "admin" ? "Admin" : '<button class="btn danger delUser">Delete</button>'}</td>
    </tr>`;
  }).join("");
}
onClick($("usersTbody"), {
  viewBookings: (id, row) => {
    $("bookingSearch").value = row.dataset.email;
    $("bookingStatus").value = "";
    showBookings();
    showTab("bookings");
  },
  delUser: async (id) => {
    if (!confirm("Delete this user, with their bookings and review?")) return;
    await api(`/admin/users/${id}`, "DELETE");
    await Promise.all([renderUsers(), renderBookings(), renderReviews(), renderPackages()]);
  },
});
$("userSearch").addEventListener("input", () => run(renderUsers));

// ---------- reviews ----------
async function renderReviews() {
  const q = $("reviewSearch").value.toLowerCase().trim();
  const list = (await api("/reviews")).filter((r) => `${r.name} ${r.text}`.toLowerCase().includes(q));
  $("reviewsTbody").innerHTML = list.map((r) => `
    <tr data-id="${r.id}">
      <td>${r.rating} ⭐</td>
      <td>${escapeHtml(r.name)}<div class="small">${new Date(r.date).toLocaleDateString()}</div></td>
      <td>${escapeHtml(r.text)}</td>
      <td><textarea class="replyText" rows="3" maxlength="1000" aria-label="Reply to ${escapeHtml(r.name)}">${escapeHtml(r.reply)}</textarea></td>
      <td><button class="btn primary saveReply">Post reply</button> <button class="btn danger delReview">Delete</button></td>
    </tr>`).join("");
}
onClick($("reviewsTbody"), {
  saveReply: async (id, row) => {
    await api(`/admin/reviews/${id}/reply`, "PUT", { reply: row.querySelector(".replyText").value });
    alert("Reply saved.");
    await renderReviews();
  },
  delReview: async (id) => {
    if (!confirm("Delete this review?")) return;
    await api(`/reviews/${id}`, "DELETE");
    await renderReviews();
  },
});
$("reviewSearch").addEventListener("input", () => run(renderReviews));
$("btnClearReviews").addEventListener("click", () => run(async () => {
  if (!confirm("Delete ALL reviews?")) return;
  await api("/admin/reviews", "DELETE");
  await renderReviews();
}));

// ---------- partners ----------
let partners = [];
let editingPartner = null;
const partnerFields = ["company", "contact", "email", "phone", "service", "notes"];
async function renderPartners() {
  partners = await api("/admin/partners");
  $("partnersTbody").innerHTML = partners.map((p) => `
    <tr data-id="${p.id}">
      <td><strong>${escapeHtml(p.company)}</strong><div class="small">${escapeHtml(p.location)}</div></td>
      <td>${escapeHtml(p.contact)}<div class="small">${escapeHtml(p.phone)}<br>${escapeHtml(p.email)}</div>
        ${contact(p.phone, p.email, `Hello ${p.contact}, this is Pothchola about your partnership application for ${p.company}.`)}</td>
      <td>${escapeHtml(p.service)}<div class="small">${escapeHtml(p.notes)}</div></td>
      <td><span class="status ${escapeHtml(p.status)}">${escapeHtml(p.status)}</span></td>
      <td>${p.status === "pending" ? '<button class="btn primary approve">Approve</button> <button class="btn ghost reject">Reject</button> ' : ""}
        <button class="btn primary edit">Edit</button> <button class="btn danger del">Delete</button></td>
    </tr>`).join("");
}
function openPartner(partner) {
  editingPartner = partner;
  $("partnerModalTitle").textContent = partner ? "Edit Partner" : "Add Partner";
  partnerFields.forEach((k) => ($(`p_${k}`).value = partner?.[k] || ""));
  $("partnerModalMsg").textContent = "";
  $("partnerModal").classList.remove("hidden");
}
async function setPartner(id, status) {
  await api(`/admin/partners/${id}/status`, "PUT", { status });
  await renderPartners();
}
onClick($("partnersTbody"), {
  approve: (id) => setPartner(id, "approved"),
  reject: (id) => setPartner(id, "rejected"),
  edit: (id) => openPartner(partners.find((p) => p.id === id)),
  del: async (id) => {
    if (!confirm("Delete this partner?")) return;
    await api(`/admin/partners/${id}`, "DELETE");
    await renderPartners();
  },
});
$("btnAddPartner").addEventListener("click", () => openPartner(null));
$("btnCancelPartner").addEventListener("click", () => $("partnerModal").classList.add("hidden"));
$("btnSavePartner").addEventListener("click", () => run(async () => {
  const data = { location: editingPartner?.location };
  partnerFields.forEach((k) => (data[k] = $(`p_${k}`).value));
  await api(editingPartner ? `/admin/partners/${editingPartner.id}` : "/admin/partners", editingPartner ? "PUT" : "POST", data);
  $("partnerModal").classList.add("hidden");
  await renderPartners();
}));

// ---------- start ----------
session.then((user) => {
  if (user?.role !== "admin") {
    alert("Admin access only.");
    window.location.href = "user.html?mode=signin";
    return;
  }
  [renderOverview, renderPackages, renderBookings, renderFaqs, renderUsers, renderReviews, renderPartners].forEach(run);
});
