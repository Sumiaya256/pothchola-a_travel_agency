const reviewForm = document.getElementById('reviewForm');
const reviewsList = document.getElementById('reviewsList');
const avgRating = document.getElementById('avgRating');
const nameInput = document.getElementById("userName");
const textInput = document.getElementById("reviewText");


const submitBtn = reviewForm.querySelector("button[type='submit']");
let reviews = [];
let editingId = null;

session.then((user) => {
  if (!user) return;
  nameInput.value = user.fullName;
});
// Reviews are posted under the account name.
nameInput.readOnly = true;
nameInput.placeholder = "Sign in to write a review";

async function loadReviews() {
  reviews = await api("/reviews");
  displayReviews();
  updateAverageRating();
}

function updateAverageRating() {
  if (reviews.length === 0) {
    avgRating.textContent = 'No reviews yet';
    return;
  }
  const total = reviews.reduce((sum, r) => sum + r.rating, 0);
  const avg = (total / reviews.length).toFixed(1);
  avgRating.textContent = `${avg} out of 5, from ${reviews.length} review${reviews.length > 1 ? "s" : ""}`;
}

function displayReviews() {
  reviewsList.innerHTML = '<h2>All reviews</h2>';
  reviews.forEach((r) => {
    const div = document.createElement('div');
    div.className = 'review';
    div.innerHTML = `
      <div class="stars">${'★'.repeat(r.rating)}</div>
      <div class="user">${escapeHtml(r.name)}</div>
      <div class="date">${new Date(r.date).toLocaleString()}</div>
      <div class="text">${escapeHtml(r.text)}</div>
      ${r.reply ? `<div class="reply"><strong>Reply from Pothchola</strong><br>${escapeHtml(r.reply)}</div>` : ""}
    `;

    if (r.mine) {
      const btnContainer = document.createElement("div");
      btnContainer.style.marginTop = "10px";

      const editBtn = document.createElement("button");
      editBtn.textContent = "Edit";
      editBtn.style.marginRight = "8px";
      editBtn.onclick = () => startEditReview(r);

      const delBtn = document.createElement("button");
      delBtn.textContent = "Delete";
      delBtn.onclick = () => deleteReview(r.id);

      btnContainer.append(editBtn, delBtn);
      div.appendChild(btnContainer);
    }
    reviewsList.appendChild(div);
  });
}

function startEditReview(review) {
  editingId = review.id;
  document.querySelector(`input[name="rating"][value="${review.rating}"]`).checked = true;
  textInput.value = review.text;
  submitBtn.textContent = "Update Review";
}

async function deleteReview(id) {
  if (!confirm("Are you sure you want to delete your review?")) return;
  try { await api(`/reviews/${id}`, "DELETE"); await loadReviews(); }
  catch (err) { alert(err.message); }
}

reviewForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const rating = Number(document.querySelector('input[name="rating"]:checked')?.value);
  const text = textInput.value.trim();
  if (!rating || !text) {
    alert('Please provide a rating and a review text.');
    return;
  }
  try {
    await api(editingId ? `/reviews/${editingId}` : "/reviews", editingId ? "PUT" : "POST", { rating, text });
    editingId = null;
    submitBtn.textContent = "Submit Review";
    const name = nameInput.value;
    reviewForm.reset();
    nameInput.value = name;
    await loadReviews();
  } catch (err) { alert(err.message); }
});

loadReviews();
