// ====== Elements ======
const topMessage = document.getElementById("topMessage");
const userGreeting = document.getElementById("userGreeting");
const greetName = document.getElementById("greetName");
const greetEmail = document.getElementById("greetEmail");

// Sections
const signupSection = document.getElementById("signupSection");
const loginSection = document.getElementById("loginSection");
const recoverSection = document.getElementById("recoverSection");

// Forms & Inputs
const signupForm = document.getElementById("signupForm");
const loginForm = document.getElementById("loginForm");
const recoverForm = document.getElementById("recoverForm");
const recoverBtn = document.getElementById("recoverBtn");

// Globals
let currentUser = null;

// ====== UI Helpers ======
function showOnly(section) {
  // Hide all
  signupSection.style.display = "none";
  loginSection.style.display = "none";
  recoverSection.style.display = "none";

  // Show requested
  section.style.display = "block";
}

function updateUIForLogin() {
  if (currentUser) {
    // Logged in
    userGreeting.style.display = "block";
    greetName.textContent = `Hi, ${currentUser.fullName}!`;
    greetEmail.textContent = currentUser.email;

    // Hide forms when logged in
    signupSection.style.display = "none";
    loginSection.style.display = "none";
    recoverSection.style.display = "none";
  } else {
    // Logged out
    userGreeting.style.display = "none";
  }
}

function showFormFromURL() {
  const params = new URLSearchParams(window.location.search);
  const mode = (params.get("mode") || "").toLowerCase();

  if (currentUser) return; // already handled by updateUIForLogin

  if (mode === "signup") {
    showOnly(signupSection);
    document.getElementById("fullName").focus();
  } else if (mode === "signin") {
    showOnly(loginSection);
    document.getElementById("loginEmail").focus();
  } else {
    // default: show both? Requirement says only the requested one.
    // If no mode, show login by default:
    showOnly(loginSection);
  }
}

// ====== SIGNUP ======
function signedIn(user, message) {
  if (user.role === "admin") {
    rememberUser(user);
    location.href = "admin.html";
    return;
  }
  currentUser = user;
  rememberUser(user);
  renderHeader();
  topMessage.textContent = message;
  updateUIForLogin();
}
const value = (id) => document.getElementById(id).value.trim();
const showError = (err) => (topMessage.textContent = `❌ ${err.message}`);

signupForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const user = await api("/auth/signup", "POST", {
      fullName: value("fullName"),
      email: value("email"),
      mobileNumber: value("mobileNumber"),
      nationality: value("nationality"),
      password: document.getElementById("password").value,
    });
    signedIn(user, `${user.fullName}, your account has been created successfully! 🎉`);
  } catch (err) { showError(err); }
});

// ====== LOGIN ======
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const user = await api("/auth/login", "POST", {
      email: value("loginEmail"),
      password: document.getElementById("loginPassword").value,
    });
    signedIn(user, `✅ Logged in as ${user.fullName}`);
  } catch (err) { showError(err); }
});

// ====== RECOVER PASSWORD ======
recoverBtn.addEventListener("click", () => {
  showOnly(recoverSection);
  document.getElementById("recoverEmail").focus();
});

document.getElementById("sendCodeBtn").addEventListener("click", async () => {
  try {
    const { message } = await api("/auth/forgot", "POST", { email: value("recoverEmail") });
    topMessage.textContent = `📩 ${message}`;
  } catch (err) { showError(err); }
});

recoverForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const newPass = document.getElementById("newPassword").value;
  if (newPass !== document.getElementById("confirmPassword").value) {
    topMessage.textContent = "❌ Passwords do not match!";
    return;
  }
  try {
    await api("/auth/reset", "POST", { email: value("recoverEmail"), code: value("resetCode"), password: newPass });
    recoverForm.reset();
    topMessage.textContent = "✅ Password updated. Please sign in with your new password.";
    showOnly(loginSection);
  } catch (err) { showError(err); }
});

// ====== INIT ======
session.then((user) => {
  if (user?.role === "admin") { location.href = "admin.html"; return; }
  currentUser = user;
  updateUIForLogin();
  if (user) topMessage.textContent = `🔄 Welcome back, ${user.fullName}!`;
  else showFormFromURL();
});
