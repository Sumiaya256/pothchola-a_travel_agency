
const askForm = document.getElementById("askForm");
const askName = document.getElementById("askName");
const askEmail = document.getElementById("askEmail");
const askText = document.getElementById("askText");
const askStatus = document.getElementById("askStatus");

const qaList = document.getElementById("qaList");
const emptyQAs = document.getElementById("emptyQAs");

async function renderQAs() {
  const items = await api("/faqs");
  if (items.length === 0) {
    emptyQAs.style.display = "block";
    qaList.innerHTML = "";
    return;
  }
  emptyQAs.style.display = "none";

  qaList.innerHTML = items.slice().reverse().map(item => {
    const hasAnswer = !!(item.answer && item.answer.trim());
    const badge = hasAnswer ? `<span class="badge answered">Answered</span>` : "";
    const expanded = "false";
    const display = "none";
    return `
      <div class="qa-item">
        <button class="qa-q" aria-expanded="${expanded}">
          ${escapeHtml(item.question)}${badge}
        </button>
        <div class="qa-a" style="display:${display}">
          <p>${(item.answer && item.answer.trim()) ? escapeHtml(item.answer) : "<em>Pending answer. We’ll respond soon.</em>"}</p>
          <div class="qa-meta">
            Asked by: ${escapeHtml(item.name || "Anonymous")} • ${new Date(item.time).toLocaleString()}
          </div>
        </div>
      </div>
    `;
  }).join("");

  
  qaList.querySelectorAll(".qa-q").forEach(btn => {
    btn.addEventListener("click", () => {
      const ans = btn.nextElementSibling;
      const expanded = ans.style.display === "block";
      ans.style.display = expanded ? "none" : "block";
      btn.setAttribute("aria-expanded", (!expanded).toString());
    });
  });
}


askForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const question = askText.value.trim();
  if (!question) return;
  try {
    await api("/faqs", "POST", { question, name: askName.value, email: askEmail.value });
    askText.value = "";
    askStatus.textContent = "Thanks! Your question has been submitted.";
    renderQAs();
  } catch (err) {
    askStatus.textContent = err.message;
  }
});

renderQAs();
